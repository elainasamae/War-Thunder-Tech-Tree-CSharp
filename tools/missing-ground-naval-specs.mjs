// Positive, directly stated game-file details for vehicles without a real Wiki specification.
// Do not infer absent equipment from an absent field. Do not confuse ShipPhys.mass.Empty
// with the Wiki's loaded displacement, or shipCover.cover with every Wiki hull section.
const list = (value) => value == null ? [] : Array.isArray(value) ? value : [value];
const positive = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;
const object = (value) => value && typeof value === 'object' && !Array.isArray(value);
const layers = (doc) => [doc, ...Object.values(doc.modifications ?? {}).flatMap(list).map((m) => m?.effects ?? {})];
const knownFeatures = (existing, added = []) => {
  const values = [...new Set([...list(existing), ...added].filter((v) => typeof v === 'string' && v))];
  return values.length ? values : null;
};
const decimal = (number) => String(Number(number.toFixed(3)));
const dmParts = (group) => Object.entries(group ?? {}).filter(([key]) => key.endsWith('_dm'));

/** BLK repeated keys are arrays; never silently omit those crew members. */
export function navalCrew(doc) {
  const members = Object.values(doc.tank_crew ?? {}).flatMap(list).filter((m) => object(m) && m.dmPart);
  if (!members.length || members.some((m) => !Number.isInteger(m.crew) || m.crew < 0)) return null;
  const crew = members.reduce((sum, m) => sum + m.crew, 0);
  return crew || null;
}

/** Only uniform, explicitly modelled armour. Never invent a front / side / rear triplet. */
export function uniformNavalArmour(group) {
  const parts = dmParts(group).flatMap(([, values]) => list(values));
  if (!parts.length || parts.some((part) => !object(part))) return null;
  const resolved = parts.map((part) => ({ thickness: part.armorThickness ?? group.armorThickness, material: part.armorClass ?? group.armorClass }));
  if (resolved.some((part) => !positive(part.thickness) || !part.material)) return null;
  if (!resolved.every((part) => part.thickness === resolved[0].thickness && part.material === resolved[0].material)) return null;
  const materials = { ship_structural_steel: 'steel', ship_wood: 'wood' };
  const material = materials[resolved[0].material];
  return material ? `${decimal(resolved[0].thickness)} mm (${material})` : null;
}

export function enrichNavalSpecifications(spec, doc = {}) {
  if (spec?.source !== 'datamine') return spec;
  const result = { ...spec, features: knownFeatures(spec.features), armour: spec.armour?.length ? [...spec.armour] : null };
  const crew = navalCrew(doc);
  if (result.crew == null && crew) result.crew = crew;
  const covers = list(doc.shipCover?.cover);
  if (result.sections == null && covers.length && covers.every((cover) => typeof cover?.part === 'string' && cover.part)) {
    result.sections = new Set(covers.map((cover) => cover.part)).size;
    result.sections_source = 'shipCover.cover';
  }
  const empty = doc.ShipPhys?.mass?.Empty;
  if (result.model_empty_mass == null && positive(empty)) result.model_empty_mass = `${decimal(empty / 1000)} t`;
  const reverse = doc.ShipPhys?.engines?.maxReverseSpeed;
  if (result.reverse_speed == null && positive(reverse)) result.reverse_speed = { rb: Math.round(reverse * 3.6), sb: Math.round(reverse * 3.6), unit: 'km/h' };
  if (positive(doc.supportPlane?.count) && typeof doc.supportPlane?.supportPlaneClass === 'string')
    result.features = knownFeatures(result.features, ['Scout plane']);
  const damage = doc.DamageParts ?? {};
  for (const [part, group] of [['Hull', damage.cover ?? damage.compartments], ['Superstructure', damage.superstructures]]) {
    const value = uniformNavalArmour(group);
    if (value && !result.armour?.some((entry) => entry.part === part)) result.armour = [...(result.armour ?? []), { part, value }];
  }
  return result;
}

/** "front / side / rear" in whole millimetres, cut off as on the official card (38.1 is 38). */
const plates = (values) => Array.isArray(values) && values.length === 3 && values.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)
  ? values.map((v) => Math.floor(v + 1e-9)).join(' / ') : null;
// Materials the official card does not count as armour (sheet metal, wood, screens …).
const NOT_ARMOUR = /structural|wood|glass|rubber|screen|nera|special|composite|textolite/i;

/** One part's armour from the damage model, only where every side has plates and those of a side agree; else null. */
export function damageModelArmour(doc, part) {
  const damage = doc?.DamageParts ?? {};
  const thickness = (side) => {
    const name = new RegExp(`^(?:${part})(?:_\\d+)?_${side}(?:_\\d+)?_dm$`);
    const found = [];
    for (const group of Object.values(damage).filter(object))
      for (const [, values] of dmParts(group).filter(([key]) => name.test(key)))
        for (const plate of list(values).filter(object)) {
          const mm = plate.armorThickness ?? group.armorThickness ?? damage.armorThickness;
          if (typeof mm === 'number' && Number.isFinite(mm)) found.push({ mm: Math.floor(mm), material: plate.armorClass ?? group.armorClass ?? damage.armorClass ?? '' });
        }
    if (!found.length) return null;
    const armour = new Set(found.filter((plate) => !NOT_ARMOUR.test(plate.material)).map((plate) => plate.mm));
    return armour.size > 1 ? null : [...armour][0] ?? 0;
  };
  const sides = ['front', 'side', 'back'].map(thickness);
  return sides.includes(null) ? null : sides.join(' / ');
}

/**
 * Hull and turret armour as the official card shows it. `shop` is the vehicle's unittags Shop block, the
 * game's own source of these figures (equal on all 2093 cards compared 2026-12-22). Vehicles without one
 * (trucks, sleds) are read from the damage model where it leaves no doubt.
 */
export function groundArmour(doc, shop) {
  const hull = plates(shop?.armorThicknessHull), turret = plates(shop?.armorThicknessTurret);
  if (hull || turret) return { hull, turret };
  return { hull: damageModelArmour(doc, 'body|superstructure'), turret: damageModelArmour(doc, 'turret') };
}

/**
 * Reload of a single-shot main gun: the interval of its fire rate (`weapon`, the vehicle's own, else its
 * `gun` file's), taken only when the shop's reload time (wpcost reloadTime_cannon) is the same. That leaves
 * out launchers and belt-fed guns, whose interval is not their reload. A basic crew takes 1.3 times as long
 * as an ace crew (single precision, as the card rounds it); an autoloader is as fast with any crew.
 */
export function gunReload(weapon, gun, shopReload) {
  const rate = weapon?.shotFreq ?? gun?.shotFreq;
  if (!positive(rate) || !positive(shopReload) || positive(gun?.bulletsCartridge)) return null;
  const seconds = 1 / rate, tenths = (n) => Math.round(n * 10) / 10;
  if (Math.abs(seconds - shopReload) > 0.06) return null;
  return { basic: tenths(weapon?.autoLoader === true ? seconds : seconds * Math.fround(1.3)), aces: tenths(seconds), unit: 's' };
}

export function enrichGroundSpecifications(spec, doc = {}, equipment = {}) {
  if (spec?.source !== 'datamine') return spec;
  const all = layers(doc);
  const mods = Object.keys(doc.modifications ?? {});
  const weapons = all.flatMap((layer) => list(layer.commonWeapons?.Weapon)).filter((weapon) => object(weapon) && !weapon.dummy && !/dummy_weapon/i.test(weapon.blk ?? ''));
  const has = (id) => list(equipment?.equipment).some((item) => item?.id === id && item.present === true);
  const support = [];
  if (has('smoke-grenades') || weapons.some((weapon) => weapon.triggerGroup === 'smoke' && positive(weapon.bullets))) support.push('Smoke grenades');
  if (has('ess') || mods.includes('tank_engine_smoke_screen_system')) support.push('ESS');
  if (has('commander-weapon-control') || weapons.some((weapon) => weapon.turret?.secondGunnerDm === 'commander_dm')) support.push('Dual control');
  const features = [];
  if (has('active-protection-system') || all.some((layer) => object(layer.ActiveProtectionSystem))) features.push('APS');
  if (has('laser-warning-system')) features.push('LWS');
  const optical = [];
  if (has('laser-rangefinder') || mods.some((name) => /laser_rangefinder/i.test(name))) optical.push('Laser rangefinder');
  if (mods.includes('tank_support_ucav')) optical.push('Scout UAV');
  const protection = { ...(spec.protection ?? {}), features: knownFeatures(spec.protection?.features, features), support: knownFeatures(spec.protection?.support, support) };
  const optics = { ...(spec.optics ?? {}), features: knownFeatures(spec.optics?.features, optical), zoom: { ...(spec.optics?.zoom ?? {}) }, device: { ...(spec.optics?.device ?? {}) }, resolution: { ...(spec.optics?.resolution ?? {}) } };
  const night = Object.assign({}, ...all.map((layer) => layer.nightVision ?? {}));
  for (const [station, thermal, ir] of [['gunner', 'gunnerThermal', 'gunnerIr'], ['commander', 'commanderViewThermal', 'commanderViewIr'], ['driver', 'driverThermal', 'driverIr']]) {
    const resolution = night[thermal]?.resolution;
    if (Array.isArray(resolution) && resolution.length === 2 && resolution.every(positive)) {
      optics.device[station] = 'Thermal imager';
      optics.resolution[station] = resolution.join('x');
    } else if (object(night[ir]) && Object.keys(night[ir]).length && !optics.device[station]) {
      optics.device[station] = 'Night vision device';
    }
  }
  // Preserve existing validated magnifications. The gunner's approximate FOV formula does not
  // reproduce commander optics reliably, so missing commander zoom remains unknown.
  const result = { ...spec, protection, optics };
  if (spec.main_gun) result.main_gun = { ...spec.main_gun, features: knownFeatures(spec.main_gun.features) };
  return result;
}
