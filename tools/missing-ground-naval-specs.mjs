// What the cards of ground vehicles and ships take from the game files: the figures of the official card, each
// with stock modules and with all modifications (stateRules … navalFigures), and the equipment labels.
// Do not infer absent equipment from an absent field. ShipPhys.mass.Empty is not the displacement of the card
// (that is unittags Shop.displacement).
const list = (value) => value == null ? [] : Array.isArray(value) ? value : [value];
const positive = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;
const object = (value) => value && typeof value === 'object' && !Array.isArray(value);
const layers = (doc) => [doc, ...Object.values(doc.modifications ?? {}).flatMap(list).map((m) => m?.effects ?? {})];
const knownFeatures = (existing, added = []) => {
  const values = [...new Set([...list(existing), ...added].filter((v) => typeof v === 'string' && v))];
  return values.length ? values : null;
};
const decimal = (number) => String(Number(number.toFixed(3)));
/** Halves go up, whatever their binary form (62.05 is 62.1 on the card). */
const tenths = (n) => Math.round(n * 10 + 1e-7) / 10;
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
  if (result.displacement == null && result.model_empty_mass == null && positive(empty)) result.model_empty_mass = `${decimal(empty / 1000)} t`;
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

/** Seconds with one decimal; a basic crew takes 1.3 times as long (single precision, as the card rounds it). */
const crewTimes = (seconds, sameForAll = false) => ({ basic: tenths(sameForAll ? seconds : seconds * Math.fround(1.3)), aces: seconds < 0.3 ? Math.round(seconds * 100) / 100 : tenths(seconds), unit: 's' });

/**
 * Reload of the main gun as the official card shows it (equal on all 1168 cards compared 2026-12-24): the
 * shop's time (wpcost reloadTime_cannon) for an ace crew, 1.3 times that for a basic one, the same for both
 * with an autoloader. The files' own time (reloadTime, else the interval of the fire rate) only gives more
 * digits. null: the card gives none (one magazine is all it carries, a salvo rocket launcher); undefined: unknown.
 */
export function groundReload(weapon, gun, shopReload, autoLoader = weapon?.autoLoader === true) {
  if (!gun || !positive(shopReload)) return undefined;
  const magazine = weapon?.bulletsCartridge ?? gun.bulletsCartridge;
  if (positive(magazine) && magazine === weapon?.bullets) return null;
  const rate = weapon?.shotFreq ?? gun.shotFreq, own = weapon?.reloadTime ?? gun.reloadTime;
  if (!positive(magazine) && positive(own) && rate > 1 && own * rate > 2) return null;
  const exact = positive(own) ? own : positive(rate) ? 1 / rate : shopReload;
  return crewTimes(Math.abs(exact - shopReload) <= 0.06 ? exact : shopReload, autoLoader);
}

/** Reactive armour: a plate of one of the game's ERA materials (exact on all 1225 cards compared). */
function hasReactiveArmour(doc) {
  const era = (material) => typeof material === 'string' && /^ERA_|_era_/i.test(material);
  return Object.values(doc.DamageParts ?? {}).filter(object).some((group) => dmParts(group).some(([, plates]) =>
    list(plates).filter(object).some((plate) => era(plate.armorClass ?? group.armorClass))));
}

export function enrichGroundSpecifications(spec, doc = {}, equipment = {}) {
  if (spec?.source !== 'datamine') return spec;
  const all = layers(doc);
  const mods = Object.keys(doc.modifications ?? {});
  const weapons = all.flatMap((layer) => list(layer.commonWeapons?.Weapon)).filter((weapon) => object(weapon) && !weapon.dummy && !/dummy_weapon/i.test(weapon.blk ?? ''));
  const has = (id) => list(equipment?.equipment).some((item) => item?.id === id && item.present === true);
  const support = [];
  // The card's "Dual control": a commander who also drives or aims (exact on all 1225 cards compared).
  const commanders = Object.entries(doc.tank_crew ?? {}).filter(([key]) => key === 'commander').flatMap(([, member]) => list(member)).filter(object);
  const dual = object(doc.tank_crew) ? commanders.some((member) => list(member.role).some((role) => role !== 'commander' && role !== 'loader'))
    : has('commander-weapon-control') || weapons.some((weapon) => weapon.turret?.secondGunnerDm === 'commander_dm');
  if (has('smoke-grenades') || weapons.some((weapon) => weapon.triggerGroup === 'smoke' && positive(weapon.bullets))) support.push('Smoke grenades');
  if (has('ess') || mods.includes('tank_engine_smoke_screen_system')) support.push('ESS');
  if (dual) support.push('Dual control');
  if (mods.some((name) => /^tank_bulldozer_blade/.test(name)) || all.some((layer) => layer.diggingAvailable === true)) support.push('Self-entrenching equipment');
  if (has('laser-warning-system') || mods.some((name) => /laser_warning|_lws/i.test(name))) support.push('LWS');
  const features = [];
  if (hasReactiveArmour(doc)) features.push('ERA');
  // A system without shots only jams (Puma's MUSS): that is the card's electro-optical one.
  const systems = all.map((layer) => layer.ActiveProtectionSystem).filter(object);
  if (systems.length ? systems.some((system) => system.shotCount !== 0) : has('active-protection-system')) features.push('APS');
  if (object(doc.counterMeasures)) features.push('Electro-optical APS');
  const optical = [];
  if (has('laser-rangefinder') || mods.some((name) => /laser_rangefinder/i.test(name))) optical.push('Laser rangefinder');
  else if (mods.some((name) => /rangefinder/i.test(name))) optical.push('Rangefinder');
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
  const result = { ...spec, protection, optics };
  if (spec.main_gun) result.main_gun = { ...spec.main_gun, features: knownFeatures(spec.main_gun.features) };
  return result;
}

// ---- Stock and fully modified figures ----
// The official card gives a figure four times: realistic and arcade, each with stock modules ("basic") and with
// all modifications ("reference"). The unit files hold the modified vehicle; the modules of the research tree
// (invertEnableLogic) are penalties for a vehicle that lacks them. With m the penalty, e.g. 0.85 of the turret
// drive, and boost the arcade bonus of the vehicle's class (gameparams.blkx):
//   realistic  all modifications: the file's value;      stock: value x m
//   arcade     all modifications: value x boost / m;     stock: value x boost x m
// Engine power feels only a share e of its three penalties (modificationsEffect x wholeModificationsEffect: 0.6
// realistic, 0.5 arcade): 1 - e(1 - m) and 1 + e(1 / m - 1). Other modifications (add-on armour, a new engine or
// turret) apply when they are researched. Checked 2026-12-24 against 1800 official pages of ground vehicles and
// ships, 27 of them read that day: apart from 1 km/h on a few ships the rest are vehicles the game changed since and
// two cards that add up what excludes itself (C1 Ariete Certezza) or skip a new turret's drive (Type 86).
// In every range `minimum` is the stock vehicle and `maximum` the one with all modifications, also where that is
// the smaller number (power to weight under heavy add-on armour). Turret speeds are those of an ace crew.

const need = (value, name) => { if (!positive(value)) throw Error(`gameparams.blkx: no ${name}`); return value; };
/** The figures of config/gameparams.blkx and config/modifications.blkx the rules above need. */
export function stateRules(gameParams, modificationsFile) {
  const settings = gameParams?.difficulty_settings ?? {};
  const easy = settings.baseDifficulty?.easy ?? {}, arcade = settings.noArcadeBoost?.off ?? {}, realistic = settings.noArcadeBoost?.on ?? {};
  const of = (block, key) => need(block[key], key);
  if (!object(modificationsFile?.modifications)) throw Error('modifications.blkx: no modifications');
  return {
    modifications: modificationsFile.modifications,
    power: of(arcade, 'arcadePowerMult'), yaw: of(arcade, 'arcadeTurretBoostHorz'), pitch: of(arcade, 'arcadeTurretBoostVert'),
    gear: of(easy, 'tankMainGearRatioMult'),
    share: { ab: of(arcade, 'modificationsEffect') * of(arcade, 'wholeModificationsEffect'), rb: of(realistic, 'modificationsEffect') * of(realistic, 'wholeModificationsEffect') },
    influence: { exp_tank: of(easy, 'mediumTankArcadeBoostInfluence'), exp_heavy_tank: of(easy, 'heavyTankArcadeBoostInfluence'),
      exp_tank_destroyer: of(easy, 'tankDestroyerArcadeBoostInfluence'), exp_SPAA: of(easy, 'spaaArcadeBoostInfluence') },
    thrust: { exp_cruiser: of(arcade, 'shipThrustMultShip'), exp_destroyer: of(arcade, 'shipThrustMultDestroyer'), exp_torpedo_boat: of(arcade, 'shipThrustMultTorpedoBoat'),
      exp_gun_boat: of(arcade, 'shipThrustMultGunBoat'), exp_torpedo_gun_boat: of(arcade, 'shipThrustMultTorpedoGunBoat'),
      exp_submarine_chaser: of(arcade, 'shipThrustMultSubmarineChaser'), exp_naval_ferry_barge: of(arcade, 'shipThrustMultFerryBarge') },
  };
}

/** The vehicle's modifications with their effects: its own ones over the shared ones. */
export function modificationsOf(doc, rules) {
  return Object.entries(doc?.modifications ?? {}).flatMap(([id, value]) => list(value).filter(object).map((own) => {
    const shared = rules.modifications[id] ?? {};
    return { id, group: own.group ?? shared.group, needs: own.reqModification ?? shared.reqModification, penalty: (own.invertEnableLogic ?? shared.invertEnableLogic) === true, effects: { ...shared.effects, ...own.effects } };
  }));
}
const penalties = (mods, effect) => mods.filter((mod) => mod.penalty && positive(mod.effects[effect])).map((mod) => mod.effects[effect]);
const product = (values, of) => values.reduce((result, m) => result * of(m), 1);
/** Of the modifications that exclude each other (one group) a vehicle carries one: the end of the research line. */
function researched(mods) {
  const active = mods.filter((mod) => !mod.penalty), rivals = (mod) => active.filter((other) => other !== mod && other.group === mod.group);
  const ends = active.filter((mod) => mod.group == null || !rivals(mod).some((other) => other.needs === mod.id));
  return ends.filter((mod, i) => mod.group == null || !ends.slice(i + 1).some((later) => later.group === mod.group));
}

/** [stock, all modifications] of a value, per mode; `base` is the stock value before the penalties. */
function states(value, base, m, boost, share = { ab: 1, rb: 1 }) {
  const less = (e) => product(m, (v) => 1 - e * (1 - v));
  return { ab: [base * boost * less(share.ab), value * boost * product(m, (v) => 1 + share.ab * (1 / v - 1))], rb: [base * less(share.rb), value] };
}
/** The card's field: a range where modifications change the figure, else one number. */
function field(modes, round, unit, always = false) {
  const of = ([stock, best]) => (always || stock !== best ? { minimum: round(stock), maximum: round(best) } : round(best));
  return { ab: of(modes.ab), rb: of(modes.rb), sb: of(modes.rb), unit };
}

const placeholder = (weapon) => !weapon?.blk || weapon.dummy || /dummy_weapon/i.test(weapon.blk);
/** The weapons of a ground vehicle in the order of the card, smoke launchers left out. */
export const groundWeapons = (doc) => list(doc?.commonWeapons?.Weapon).filter((weapon) => !placeholder(weapon) && weapon.triggerGroup !== 'smoke');

/** The ground vehicle with its improvements researched: engine, sights, and the weapons of a new turret. */
export function improvedDocument(doc, mods) {
  const result = { ...doc };
  for (const { effects } of researched(mods)) {
    if (object(effects.engine)) result.VehiclePhys = { ...result.VehiclePhys, engine: { ...result.VehiclePhys?.engine, ...effects.engine } };
    if (object(effects.cockpit)) result.cockpit = { ...result.cockpit, ...effects.cockpit };
    const added = list(effects.commonWeapons?.Weapon).filter((weapon) => !placeholder(weapon) && weapon.triggerGroup !== 'smoke');
    if (!added.length) continue;
    // They replace what the same trigger fired.
    const triggers = new Set(added.map((weapon) => weapon.trigger)), placed = new Set(), weapons = [];
    const place = (trigger) => { if (!placed.has(trigger)) { placed.add(trigger); weapons.push(...added.filter((weapon) => weapon.trigger === trigger)); } };
    for (const weapon of list(result.commonWeapons?.Weapon)) if (triggers.has(weapon?.trigger) && !placeholder(weapon) && weapon.triggerGroup !== 'smoke') place(weapon.trigger); else weapons.push(weapon);
    triggers.forEach(place);
    result.commonWeapons = { ...result.commonWeapons, Weapon: weapons };
  }
  return result;
}

/** Top speed (km/h) in a gear: engine at its maximum RPM through the gearbox to the drive sprocket. */
export function gearSpeed(physics, ratio) {
  const m = physics.mechanics ?? {}, rpm = physics.engine?.maxRPM;
  if (!rpm || !m.mainGearRatio || !ratio || !m.driveGearRadius) return null;
  return (rpm / (m.mainGearRatio * Math.abs(ratio) * (m.sideGearRatio ?? 1))) * 2 * Math.PI * m.driveGearRadius * 0.06;
}

/** Weight, power, speeds, gun drives and elevation. A figure the vehicle has not (a fixed gun's traverse) is null. */
export function groundFigures(doc, rules) {
  const mods = modificationsOf(doc, rules), best = improvedDocument(doc, mods), out = {};
  const physics = best.VehiclePhys ?? {}, influence = rules.influence[list(doc.expClass)[0]] ?? 1;
  const boost = (mult) => 1 + influence * (mult - 1);
  const whole = Math.round;
  // The card weighs the empty vehicle with its fuel; the files' TakeOff is another figure on 60 vehicles.
  const { Empty, Fuel, TakeOff } = physics.Mass ?? {};
  const ready = positive(Empty) ? Empty + (positive(Fuel) ? Fuel : 0) : TakeOff;
  let weight = null;
  if (positive(ready)) {
    const mass = (chosen) => chosen.flatMap((mod) => list(mod.effects.changeMass)).filter(Number.isFinite).reduce((sum, kg) => sum + kg, 0);
    weight = [ready + mass(mods.filter((mod) => mod.penalty)), ready + mass(researched(mods))].map((kg) => tenths(kg / 1000));
    out.weight = field({ ab: weight, rb: weight }, (t) => t, 't', true);
  }
  const power = physics.engine?.horsePowers, stockPower = doc.VehiclePhys?.engine?.horsePowers;
  if (positive(power) && positive(stockPower)) {
    const m = [...penalties(mods, 'mulHorsePowers'), ...penalties(mods, 'mulTransmissionEfficiency')];
    const modes = states(power, stockPower, m, boost(doc.arcadePowerMult ?? rules.power), rules.share);
    out.engine_power = field(modes, whole, 'hp');
    const perTonne = ([stock, full]) => [whole(stock) / weight[0], whole(full) / weight[1]];
    if (weight) out.power_to_weight = field({ ab: perTonne(modes.ab), rb: perTonne(modes.rb) }, tenths, 'hp/t');
  }
  const ratios = list(physics.mechanics?.gearRatios?.ratio).filter((r) => typeof r === 'number' && r !== 0);
  const gear = 1 - influence * (1 - rules.gear);
  for (const [key, gears] of [['forward_speed', ratios.filter((r) => r > 0)], ['reverse_speed', ratios.filter((r) => r < 0).map(Math.abs)]]) {
    const top = gears.length ? gearSpeed(physics, Math.min(...gears)) : null;
    if (positive(top)) out[key] = { ab: whole(top / gear), rb: whole(top), sb: whole(top), unit: 'km/h' };
  }
  const main = groundWeapons(best)[0], base = groundWeapons(doc)[0];
  if (main) {
    const fixed = (limits) => Array.isArray(limits) && limits[0] === 0 && limits[1] === 0;
    for (const [key, speed, limits, mult, effect] of [['turret_horizontal', 'speedYaw', main.limits?.yaw, rules.yaw, 'mulSpeedYaw'], ['turret_vertical', 'speedPitch', main.limits?.pitch, rules.pitch, 'mulSpeedPitch']])
      out[key] = positive(main[speed]) && !fixed(limits) ? field(states(main[speed], positive(base?.[speed]) ? base[speed] : main[speed], penalties(mods, effect), boost(mult)), tenths, '°/s') : null;
    const pitch = main.limits?.pitch;
    if (Array.isArray(pitch)) out.vertical_guidance = fixed(pitch) ? null : { minimum: pitch[0], maximum: pitch[1], unit: '°' };
  }
  return { figures: out, best };
}

/** A sight's magnification as the game client works it out (globalscripts/modexraylib.nut, getOpticsParams). */
export function sightZoom(zoomOutFov, zoomInFov) {
  const half = (fov) => Math.sin((fov / 2) * (Math.PI / 180));
  // Several sights: the first.
  const zoom = [zoomOutFov, zoomInFov].map((fov) => list(fov)[0]).filter(positive).map((fov) => half(80) / half(fov));
  if (zoom.length === 2 && Math.abs(zoom[0] - zoom[1]) < 0.1) zoom.shift();
  return zoom.length ? zoom.map((value) => `${tenths(value).toFixed(1)}x`).join('–') : null;
}

/** Rounds of the main gun that load faster (ready rack, autoloader); null when the rack has no such stage. */
export function firstOrderRounds(doc, trigger) {
  const rack = Object.entries(doc?.ammoStowages ?? {}).filter(([key]) => /^ammo\d+$/.test(key)).flatMap(([, value]) => list(value)).find((value) => object(value) && list(value.weaponTrigger).includes(trigger));
  const count = (stage) => Object.values(stage).flatMap(list).filter(object).reduce((sum, place) => sum + (positive(place.count) ? place.count : 0), 0);
  const stages = list(rack?.shells).length ? list(rack.shells) : list(rack?.charges);
  return stages.filter((stage) => object(stage) && (stage.firstStage || stage.autoLoad)).reduce((sum, stage) => sum + count(stage), 0) || null;
}

/** What the card says of the main gun's mounting. A free gun is held by the gunner's shoulder. */
export function gunFeatures(weapon, autoLoader = weapon?.autoLoader === true) {
  const stabilizer = weapon?.gunStabilizer, features = [];
  if (stabilizer?.hasVertical) features.push(stabilizer.hasHorizontal ? 'Two-plane stabilizer' : stabilizer.hasVerticalGunFreeMode ? 'Shoulder stabilizer' : 'Vertical stabilizer');
  if (autoLoader) features.push('Autoloader');
  return features;
}

const MATERIALS = { steel: 'steel', ship_structural_steel: 'steel', ship_STS: 'armor', ship_wood: 'wood', aluminium: 'aluminum' };
// Trigger groups of the card's gun tables, with the modification that speeds their turrets up. Torpedoes, depth charges
// and mines are the card's additional armament (setups), which these files do not name.
const NAVAL_ROLES = {
  primary: ['primary', 'Primary armament', 'mainSpeedYawK', 'mainSpeedPitchK'],
  secondary: ['secondary', 'Secondary armament', 'auxSpeedYawK', 'auxSpeedPitchK'],
  machinegun: ['anti_aircraft', 'Anti-aircraft armament', 'aaSpeedYawK', 'aaSpeedPitchK'],
  rockets: ['special_armament', 'Special armament'], mortar: ['special_armament', 'Special armament'],
};

/** Speeds, displacement, crew, water sections and armour of a ship: `shop` is its unittags Shop, `cost` its wpcost entry. */
export function navalFigures(doc, rules, shop = {}, cost = {}) {
  const mods = modificationsOf(doc, rules), out = {}, engines = doc?.ShipPhys?.engines ?? {};
  // By class; the VS-10 hydrofoil, a minelayer among the torpedo boats, gets no bonus on its card.
  const [shipClass] = list(doc.expClass);
  const thrust = shipClass === 'exp_torpedo_boat' && doc.type === 'typeMinelayer' ? 1 : rules.thrust[shipClass] ?? 1;
  // The card's top speed is the shop's; it differs from the physics on a few ships, astern in the same proportion.
  const ahead = shop?.maxSpeed ?? engines.maxSpeed;
  for (const [key, speed, effect] of [['forward_speed', ahead, 'mulMaxSpeed'], ['reverse_speed', positive(engines.maxSpeed) ? engines.maxReverseSpeed * (ahead / engines.maxSpeed) : engines.maxReverseSpeed, 'mulMaxReverseSpeed']])
    if (positive(speed)) out[key] = field(states(speed * 3.6, speed * 3.6, penalties(mods, effect), thrust), Math.round, 'km/h');
  if (positive(shop?.displacement)) out.displacement = `${Math.round(shop.displacement / 1000).toLocaleString('en-US')} t`;
  const crew = cost?.crewTotalCount ?? navalCrew(doc);
  if (positive(crew)) out.crew = crew;
  const covers = list(doc.shipCover?.cover);
  if (covers.length && covers.every((cover) => typeof cover?.part === 'string' && cover.part)) out.sections = new Set(covers.map((cover) => cover.part)).size;
  const armour = [];
  for (const [part, values] of [['Citadel', shop?.armorThicknessCitadel], ['Main fire tower', shop?.armorThicknessTurretMainCaliber]])
    if (plates(values)) armour.push({ part, value: `${plates(values)} mm` });
  for (const [part, key] of [['Hull', 'hull'], ['Superstructure', 'superstructure']]) {
    const mm = cost?.Shop?.[`${key}Thickness`], material = cost?.Shop?.[`${key}Material`];
    if (positive(mm) && material) armour.push({ part, value: `${Math.round(mm)} mm (${MATERIALS[material] ?? material})` });
  }
  if (armour.length) out.armour = armour;
  return out;
}

/**
 * The guns of a ship as the card lists them: one line per gun, role and number of barrels in a mount. `gunOf` gives
 * a weapon file's shotFreq, reloadTime and bulletsCartridge, `nameOf` its names. The reload is the shop's time for an
 * ace crew (wpcost ship…CaliberReloadTime_<weapon>), 1.3 times that for a basic one.
 */
export function navalArmament(doc, rules, cost, gunOf, nameOf) {
  const mods = modificationsOf(doc, rules);
  const linesBy = (headOf) => {
    const mounts = [], result = [];
    for (const weapon of list(doc?.commonWeapons?.Weapon)) {
      const role = NAVAL_ROLES[weapon?.triggerGroup];
      if (!role || placeholder(weapon)) continue;
      const head = headOf(weapon), blk = weapon.blk.toLowerCase();
      const mount = mounts.find((m) => m.role[0] === role[0] && m.blk === blk && m.head === head);
      if (mount) mount.weapons.push(weapon); else mounts.push({ role, blk, head, weapons: [weapon] });
    }
    for (const mount of mounts) {
      const line = result.find((l) => l.role[0] === mount.role[0] && l.blk === mount.blk && l.mounts[0].weapons.length === mount.weapons.length);
      if (line) line.mounts.push(mount); else result.push({ role: mount.role, blk: mount.blk, mounts: [mount] });
    }
    return result;
  };
  // A barrel belongs to the turret it names; two ships name a neighbour's for one barrel, and there the trigger tells.
  const byTurret = linesBy((weapon) => weapon.turret?.head ?? weapon.trigger), byTrigger = linesBy((weapon) => weapon.trigger);
  const lines = byTrigger.length < byTurret.length ? byTrigger : byTurret;
  const times = Object.fromEntries(Object.entries(cost ?? {}).filter(([key]) => /^ship\w+?ReloadTime_/.test(key)).map(([key, value]) => [key.replace(/^ship\w+?ReloadTime_/, '').toLowerCase(), value]));
  const order = ['primary', 'secondary', 'anti_aircraft', 'special_armament'];
  const caliber = (blk) => parseFloat(blk.split('/').at(-1).match(/^(\d+(?:_\d+)?)mm/)?.[1].replace('_', '.') ?? 0);
  lines.sort((a, b) => order.indexOf(a.role[0]) - order.indexOf(b.role[0]) || caliber(b.blk) - caliber(a.blk));
  return lines.map(({ role, blk, mounts: same }) => {
    const weapons = same.flatMap((mount) => mount.weapons), [first] = weapons, barrels = same[0].weapons.length;
    const gun = gunOf(first.blk) ?? {}, name = nameOf(first.blk), rounds = (guns) => guns.reduce((sum, w) => sum + (w.bullets > 0 ? w.bullets : 0), 0);
    const out = { role: role[0], role_name: role[1], name: name.en, name_zh: name.zh, mount: same.length > 1 ? `${same.length} × Turret` : null, mounts: same.length, per_mount: barrels, ammunition: rounds(weapons) || null };
    const magazine = first.bulletsCartridge ?? gun.bulletsCartridge, rate = first.shotFreq ?? gun.shotFreq, own = first.reloadTime ?? gun.reloadTime;
    if (magazine > 1 && magazine < rounds(same[0].weapons)) out.belt_capacity = magazine;
    const time = times[blk.split('/').at(-1).replace(/\.blkx?$/, '')];
    if (positive(time) && !(magazine > 1 && magazine === first.bullets)) {
      const exact = positive(own) ? own : positive(rate) ? 1 / rate : time;
      out.reload = crewTimes(Math.abs(exact - time) <= 0.06 ? exact : time);
    }
    if (magazine > 1 && positive(own) && positive(rate)) out.fire_rate = Math.round(rate * 60);
    const moves = (limits) => Array.isArray(limits) && (limits[0] !== 0 || limits[1] !== 0);
    if (moves(first.limits?.pitch)) out.vertical_guidance = { minimum: first.limits.pitch[0], maximum: first.limits.pitch[1], unit: '°' };
    // Arcade does not turn ship turrets faster on the card.
    const speed = (value, effect) => { const m = effect ? penalties(mods, effect) : []; const both = [value * product(m, (v) => v), value]; return field({ ab: both, rb: both }, tenths, '°/s'); };
    const [yaw] = list(first.speedYaw), [pitch] = list(first.speedPitch);
    if (positive(yaw)) out.turret_horizontal = speed(yaw, role[2]);
    if (positive(pitch)) out.turret_vertical = speed(pitch, role[3]);
    return out;
  });
}
