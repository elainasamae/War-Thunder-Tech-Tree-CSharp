import { enrichGroundSpecifications, enrichNavalSpecifications, groundArmour, gunReload } from './missing-ground-naval-specs.mjs';
// Specifications (载具性能) of the tree vehicles the official wiki has no page for (gift, event and pack
// vehicles, vehicles of a coming update), from the game files of the datamine snapshot:
//   - a vehicle with the same flight model or physics as one that has wiki specifications performs the
//     same: it gets that vehicle's specifications (performance_from names it);
//   - otherwise only explicit game configuration or directly derived mechanical limits:
//       ground    weight, full engine power, top speeds (from the gearbox), turret drives, gun elevation,
//                 crew, gunner sight zoom, thermal sights, main gun; and where the wiki gives none, the
//                 armour of the game's shop table and the reload of a single-shot main gun;
//       aircraft  crew, dimensions, internal fuel, control surfaces and structural IAS/Mach limits;
//       ships     top speed, armament.
//     Ground/ship speeds and powers are realistic-mode figures with all modifications; aircraft
//     structural limits are not maximum flight speeds. Stock/arcade aircraft performance requires
//     more than these static configuration values, so it is deliberately not inferred.
// A missing engine name can also be filled from the exact same flight model. In wiki-fallback
// mode, update-new-vehicles-wiki.mjs replaces datamine-only records once the wiki has the page.
// Runs in the nightly datamine update after update-auxiliary-equipment.mjs (SITE_DATA):
//   node tools/update-missing-specifications.mjs
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { weaponLocales } from './missile-catalog.mjs';
import { TREE_FILES } from './update-tech-trees.mjs';
import { mergeGameRecord } from './game-data-priority.mjs';

const REPO = 'gszabi99/War-Thunder-Datamine';
const list = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);
const round1 = (n) => Math.round(n * 10) / 10;
const trim = (n, digits) => String(Number(n.toFixed(digits)));
const realistic = (value, unit) => ({ rb: value, sb: value, unit });
// The file values are the fully upgraded ones (the wiki's best realistic values equal them; stock is lower).
// Arcade adds a boost no file gives (difficulty_presets only switch it: noArcadeBoost), so arcade values are
// estimated by the game's vehicle class (expClass) from the wiki's best arcade values — fit 2026-12-16 on ~1200
// tanks: [engine power, turret traverse, gun elevation speed]; engine exact for 91 %, traverse 95–97 %
// (exceptions: Leopard 2 / M1A2T ×1.668, some pre-war tanks ×1.333). Speeds ×1.1 (63–74 % within 1 km/h).
const ARCADE = { exp_tank: [1.908, 1.883, 3.5], exp_SPAA: [1.75, 1.74, 3.05], exp_tank_destroyer: [1.75, 1.74, 3.05], exp_heavy_tank: [1.59, 1.6, 2.6] };
/** The gunner's sight: 74° of view is 1×; the game shows one decimal, cut off. */
export const zoomText = (fov) => `${(Math.floor((74 / fov) * 10 + 1e-9) / 10).toFixed(1)}x`;
/** Top speed (km/h) in a gear: engine at its maximum RPM through the gearbox to the drive sprocket. */
export function gearSpeed(physics, ratio) {
  const m = physics.mechanics ?? {}, rpm = physics.engine?.maxRPM;
  if (!rpm || !m.mainGearRatio || !ratio || !m.driveGearRadius) return null;
  return (rpm / (m.mainGearRatio * Math.abs(ratio) * (m.sideGearRatio ?? 1))) * 2 * Math.PI * m.driveGearRadius * 0.06;
}
const hash = (value) => createHash('sha256').update(JSON.stringify(value ?? null)).digest('hex');

const positive = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;
const speedText = (value) => `${Math.round(value).toLocaleString('en-US')} km/h`;

// A variant may use the same complete flight model as a vehicle whose engine is named.
// Keep inferred names traceable and recheck them when the game's model assignments change.
export function fillSharedAircraftEngines(specs, entries) {
  for (const [id, inherited] of Object.entries(specs.shared_engine_sources ?? {})) {
    const spec = specs.vehicles[id];
    if (spec?.engine === inherited.engine) delete spec.engine;
  }
  const sources = {};
  const byModel = new Map();
  const pending = [];
  for (const entry of entries) {
    const spec = specs.vehicles[entry.id];
    if (entry.group !== 'aircraft' || !spec?.aircraft) continue;
    const model = entry.related?.find(ref => ref.file?.startsWith('aces.vromfs.bin_u/gamedata/flightmodels/fm/'))?.file;
    if (!model) continue;
    if (!spec.engine) pending.push({ id: entry.id, model });
    else if (typeof spec.engine === 'string' && spec.engine.trim() && !spec.performance_from) {
      const names = byModel.get(model) ?? new Map();
      if (!names.has(spec.engine)) names.set(spec.engine, entry.id);
      byModel.set(model, names);
    }
  }
  for (const { id, model } of pending) {
    const names = byModel.get(model);
    if (names?.size !== 1) continue;
    const [engine, from] = names.entries().next().value;
    specs.vehicles[id].engine = engine;
    sources[id] = { engine, from, model };
  }
  if (Object.keys(sources).length) specs.shared_engine_sources = sources;
  else delete specs.shared_engine_sources;
}

/** Interpolate only inside the explicit flap-position/IAS curve, never extrapolate a limit. */
export function flapLimitAt(mass, position) {
  if (!positive(position) || position > 1) return null;
  const entries = Object.entries(mass ?? {}).filter(([key]) => /^FlapsDestructionIndSpeedP\d*$/.test(key));
  const points = [];
  for (const [, values] of entries) {
    if (!Array.isArray(values) || !values.length || values.length % 2) return null;
    for (let i = 0; i < values.length; i += 2) {
      const [x, speed] = values.slice(i, i + 2);
      if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 1 || !positive(speed)) return null;
      points.push([x, speed]);
    }
  }
  points.sort((a, b) => a[0] - b[0]);
  // Conflicting knots are ambiguous. Negative/sentinel speeds must not become real limits.
  for (let i = 1; i < points.length; i++)
    if (points[i][0] === points[i - 1][0] && points[i][1] !== points[i - 1][1]) return null;
  const lower = points.findLast(([x]) => x <= position);
  const upper = points.find(([x]) => x >= position);
  if (!lower || !upper) return null;
  return lower[0] === upper[0] ? lower[1] : lower[1] + ((upper[1] - lower[1]) * (position - lower[0])) / (upper[0] - lower[0]);
}

/** Internal fuel only. MaxFuelMass can include drop tanks and must not be used as main-tank fuel. */
export function internalFuelMass(mass = {}) {
  const parts = mass.Parts ?? {};
  const capacities = Object.entries(parts).filter(([key]) => /^tank\d+_capacity$/.test(key));
  if (capacities.length) {
    if (!capacities.every(([key, value]) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && typeof parts[key.replace('_capacity', '_external')] === 'boolean')) return null;
    const total = capacities.filter(([key]) => parts[key.replace('_capacity', '_external')] === false).reduce((sum, [, value]) => sum + value, 0);
    return positive(total) ? total : null;
  }
  // Older non-separated fuel systems give only their aggregate capacity. Do not assume that
  // an unspecified tank layout is internal, or ignore an explicitly external tank.
  if (mass.SeparateFuelTanks !== false || Object.entries(parts).some(([key, value]) => /^tank\d+_external$/.test(key) && value !== false)) return null;
  const systems = Object.entries(mass).filter(([key]) => /^MaxFuelMass\d+$/.test(key));
  if (!systems.length || !systems.every(([, value]) => typeof value === 'number' && Number.isFinite(value) && value >= 0)) return null;
  const total = systems.reduce((sum, [, value]) => sum + value, 0);
  return positive(total) ? total : null;
}

/**
 * Facts stated by the flight model, in the existing wiki-compatible display schema.
 * No Passport or MaxSpeed* values: these are not a trustworthy stock/upgraded performance card.
 * EmptyMass is not the wiki's modified base weight, CritOverload is a force rather than G,
 * and Sound.Engine is an audio preset rather than the installed engine's name.
 */
export function aircraftSpecificationsFromGame(fm = {}, { helicopter = false } = {}) {
  const spec = { aircraft: true };
  const controls = fm.AvailableControls ?? {};
  const mass = fm.Mass ?? {};
  const aero = fm.Aerodynamics ?? {};
  const span = aero.WingPlane?.Span ?? fm.Wingspan;
  if (positive(fm.Crew) && Number.isInteger(fm.Crew)) spec.crew = fm.Crew;
  if (positive(fm.Length)) spec.length = `${trim(fm.Length, 1)} m`;
  if (positive(span)) spec.wingspan = `${trim(span, 1)} m`;
  const fuel = internalFuelMass(mass);
  if (fuel != null) spec.fuel = `${trim(fuel / 1000, 3)} t`;
  // Helicopter stub-wing strengths/flap curves often contain fixed-wing defaults. Do not show
  // them as helicopter performance; a cyclic-controlled rotor's diameter is explicit instead.
  if (helicopter) {
    // Legacy rotorcraft models specify whole-aircraft limits at the root. WingPlane.Strength
    // describes a component; VneControl describes handling, not a structural speed limit.
    if (positive(fm.Vne)) spec.speed_limit = speedText(fm.Vne);
    if (positive(fm.VneMach)) spec.mach_limit = `${trim(fm.VneMach, 3)} M`;
    const diameters = Object.entries(fm)
      .filter(([key, prop]) => /^PropellerType\d+$/.test(key) && prop?.Controls?.HasCyclicPitchControl === true)
      .map(([, prop]) => prop.Mass?.Diameter ?? (positive(prop.Geometry?.Radius) ? prop.Geometry.Radius * 2 : null))
      .filter(positive);
    if (diameters.length) spec.rotor_diameter = `${trim(Math.max(...diameters), 1)} m`;
    return spec;
  }
  // Handle both current WingPlane.Strength and legacy top-level Vne/VneMach formats. Sweep-
  // dependent limits are deliberately omitted rather than choosing an unstated wing position.
  const vne = aero.WingPlane?.Strength?.VNE ?? fm.Vne;
  const mne = aero.WingPlane?.Strength?.MNE ?? fm.VneMach;
  if (positive(vne)) spec.speed_limit = speedText(vne);
  if (positive(mne)) spec.mach_limit = `${trim(mne, 3)} M`;
  if (controls.hasGearControl === true && positive(mass.GearDestructionIndSpeed)) spec.gear_speed_limit = speedText(mass.GearDestructionIndSpeed);
  const flaps = {};
  const positions = [], limits = [];
  for (const [name, label, code] of [['Landing', 'Landing flaps', 'L'], ['Takeoff', 'Take-off flaps', 'T'], ['Combat', 'Combat flaps', 'C']]) {
    const axis = aero.FlapsAxis?.[name];
    if (controls.hasFlapsControl === false) flaps[label] = false;
    else if (controls.hasFlapsControl === true && typeof axis?.Presents === 'boolean') {
      flaps[label] = axis.Presents;
      if (axis.Presents) {
        const limit = flapLimitAt(mass, axis.Flaps);
        if (limit != null) { positions.push(code); limits.push(Math.round(limit).toLocaleString('en-US')); }
      }
    }
  }
  if (typeof controls.hasAirbrake === 'boolean') flaps['Air brake'] = controls.hasAirbrake;
  if (Object.keys(flaps).length) spec.flaps = flaps;
  if (limits.length) {
    spec.flap_speed_limit = `${limits.join(' / ')} km/h`;
    spec.flap_speed_positions = positions;
  }
  return spec;
}


export async function main() {
  const gameFirst = process.env.GAME_FIRST === '1';
  const read = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));
  const index = await read('Data/datamine/vehicles/index.json');
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  if (index.commit !== commit) throw Error(`snapshot mismatch: ${index.commit}, wanted ${commit}`);
  const cache = `artifacts/missing-specifications/${commit}`;
  await fs.mkdir(cache, { recursive: true });
  // A file of the snapshot's repository; what update-ground-ammunition.mjs downloaded in this run is used again.
  const raw = async (path) => {
    const own = `${cache}/${path.split('/').at(-1)}`;
    for (const file of [own, `artifacts/ground-ammunition/${commit}/${path.replaceAll('/', '__')}`])
      try { return await fs.readFile(file, 'utf8'); } catch {}
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/${path}`, { headers: { 'User-Agent': 'WTWIKI-specifications' }, signal: AbortSignal.timeout(120000) });
        if (!response.ok) throw Error(`${path}: HTTP ${response.status}`);
        const text = await response.text();
        await fs.writeFile(own, text);
        return text;
      } catch (error) {
        if (attempt >= 3) throw error;
        await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
      }
    }
  };
  const locales = weaponLocales(await raw('lang.vromfs.bin_u/lang/units_weaponry.csv'));
  const weaponName = (blk) => {
    const stem = blk.split('/').at(-1).replace(/\.blkx?$/i, '');
    const found = locales.get(`weapons/${stem}`) ?? locales.get(`weapons/${stem.toLowerCase()}`);
    return { en: found?.en || stem, zh: found?.zh || found?.en || stem };
  };
  const specs = await read('Data/vehicle-specifications.json');
  const equipment = (await read('Data/vehicle-auxiliary-equipment.json').catch(() => ({ vehicles: {} }))).vehicles;
  const entries = new Map(index.entries.map((entry) => [entry.id, entry]));
  const documents = new Map();
  const documentOf = async (url) => gameFirst ? read('Data' + url) : documents.get(url) ?? documents.set(url, await read('Data' + url)).get(url);
  const overrides = gameFirst ? (specs.game_overrides ??= {}) : null;
  const assign = (id, generated, doc, type, gaps = []) => {
    if (!gameFirst) { specs.vehicles[id] = gaps.length ? mergeGameRecord(generated, {}, [], gaps).value : generated; return; }
    const merged = mergeGameRecord(specs.vehicles[id], generated, overrides[id], gaps);
    if (type === 'ground') merged.value = enrichGroundSpecifications(merged.value, doc, equipment[id]);
    specs.vehicles[id] = merged.value;
    overrides[id] = merged.overrides;
  };

  // Flight models and physics, to find the vehicles that perform the same (read without keeping them).
  const signatureOf = async (entry) => {
    if (entry.group === 'aircraft') {
      const fm = entry.related?.[0] && (await read('Data' + entry.related[0].detailUrl));
      return fm ? hash({ mass: fm.Mass, aerodynamics: fm.Aerodynamics, engine: fm.Engine0, engineType: fm.EngineType0 }) : null;
    }
    const doc = await read('Data' + entry.detailUrl);
    return hash(entry.group === 'ground' ? doc.VehiclePhys : doc.ShipPhys);
  };
  const missing = [];
  for (const file of TREE_FILES) {
    const type = file.replace('.json', '').split('-')[1];
    for (const vehicle of (await read(`Data/${file}`)).vehicles) {
      const current = specs.vehicles[vehicle.unit_id];
      if (!gameFirst && current && current.source !== 'datamine') continue;
      if (entries.has(vehicle.unit_id)) missing.push({ vehicle, type });
    }
  }
  const twins = new Map();
  if (!gameFirst && missing.length) {
    const wanted = new Map();
    for (const { vehicle } of missing) {
      const signature = await signatureOf(entries.get(vehicle.unit_id));
      if (signature) wanted.set(signature, null);
    }
    const groups = new Set(missing.map(({ vehicle }) => entries.get(vehicle.unit_id).group));
    for (const [id, spec] of Object.entries(specs.vehicles)) {
      if (spec.source === 'datamine' || !entries.has(id) || !groups.has(entries.get(id).group)) continue;
      const signature = await signatureOf(entries.get(id)).catch(() => null);
      if (signature && wanted.has(signature) && !wanted.get(signature)) wanted.set(signature, id);
    }
    for (const { vehicle } of missing) {
      const signature = await signatureOf(entries.get(vehicle.unit_id));
      const twin = signature && wanted.get(signature);
      if (twin && twin !== vehicle.unit_id) twins.set(vehicle.unit_id, twin);
    }
  }

  // What the ground cards take from the shop tables, by lower-case unit id (their spelling differs), and
  // each weapon file (lower case) with its document in the ammunition snapshot.
  const shop = new Map(), guns = new Map();
  if (missing.some(({ type }) => type === 'ground')) {
    for (const [id, unit] of Object.entries(JSON.parse(await raw('char.vromfs.bin_u/config/unittags.blkx'))))
      if (unit?.type === 'tank' && unit.Shop) shop.set(id.toLowerCase(), { armour: unit.Shop });
    for (const [id, unit] of Object.entries(JSON.parse(await raw('char.vromfs.bin_u/config/wpcost.blkx'))))
      if (unit?.unitMoveType === 'tank' && unit.reloadTime_cannon) shop.set(id.toLowerCase(), { ...shop.get(id.toLowerCase()), reload: unit.reloadTime_cannon });
    for (const entry of (await read('Data/datamine/ammunition/index.json')).entries) {
      guns.set(entry.file.toLowerCase(), entry.detailUrl);
      for (const use of entry.usedBy ?? []) if (!guns.has(use.file.toLowerCase())) guns.set(use.file.toLowerCase(), `/datamine/ammunition/${commit}/${use.id.replace(/-\d+$/, '')}.json`);
    }
  }
  const gunOf = async (weapon) => {
    const file = weapon && `aces.vromfs.bin_u/${weapon.blk.toLowerCase().replace(/\.blk$/, '.blkx')}`;
    if (typeof guns.get(file) === 'string') {
      const { shotFreq, bulletsCartridge } = await read('Data' + guns.get(file));
      guns.set(file, { shotFreq, bulletsCartridge });
    }
    return guns.get(file);
  };

  const stats = { copied: 0, ground: 0, aircraft: 0, naval: 0 };
  for (const { vehicle, type } of missing) {
    const id = vehicle.unit_id;
    const entry = entries.get(id);
    const base = { vehicle: vehicle.vehicle, source_url: `https://wiki.warthunder.com/unit/${id}`, fetch_status: `Game data ${index.version}`, source: 'datamine' };
    const twin = twins.get(id);
    if (twin) {
      const { vehicle: _name, source_url: _url, fetch_status: _status, ...spec } = structuredClone(specs.vehicles[twin]);
      specs.vehicles[id] = { ...base, ...spec, performance_from: twin, performance_from_name: specs.vehicles[twin].vehicle };
      stats.copied++;
      continue;
    }
    const doc = await documentOf(entry.detailUrl);
    if (type === 'ground') {
      const physics = doc.VehiclePhys ?? {};
      const spec = { ...base };
      const tonnes = physics.Mass?.TakeOff ? round1(physics.Mass.TakeOff / 1000) : null;
      if (tonnes) {
        const range = { minimum: tonnes, maximum: tonnes };
        spec.weight = { ab: range, rb: { ...range }, sb: { ...range }, unit: 't' };
      }
      const power = physics.engine?.horsePowers;
      if (power) spec.engine_power = realistic(Math.round(power), 'hp');
      if (power && tonnes) spec.power_to_weight = realistic(round1(power / tonnes), 'hp/t');
      const ratios = list(physics.mechanics?.gearRatios?.ratio).filter((r) => typeof r === 'number' && r !== 0);
      const forward = ratios.filter((r) => r > 0), reverse = ratios.filter((r) => r < 0).map(Math.abs);
      const top = forward.length && gearSpeed(physics, Math.min(...forward));
      const back = reverse.length && gearSpeed(physics, Math.min(...reverse));
      if (top) spec.forward_speed = realistic(Math.round(top), 'km/h');
      if (back) spec.reverse_speed = realistic(Math.round(back), 'km/h');
      const weapons = list(doc.commonWeapons?.Weapon).filter((w) => w?.blk && !w.dummy && !/dummy_weapon/i.test(w.blk) && w.triggerGroup !== 'smoke');
      const main = weapons[0];
      if (main?.speedYaw) spec.turret_horizontal = realistic(main.speedYaw, '°/s');
      if (main?.speedPitch) spec.turret_vertical = realistic(main.speedPitch, '°/s');
      const boost = ARCADE[doc.expClass];
      if (boost) {
        // Never over the wiki's measured arcade value; an earlier estimate is renewed.
        const prior = specs.vehicles[id] ?? {};
        const estimate = (field, value) => {
          const known = prior[field]?.ab != null && !prior[field]?.ab_estimated;
          if (spec[field] && Number.isFinite(value) && !known) Object.assign(spec[field], { ab: value, ab_estimated: true });
        };
        if (power) estimate('engine_power', Math.round(power * boost[0]));
        if (power && tonnes) estimate('power_to_weight', round1(power * boost[0] / tonnes));
        if (top) estimate('forward_speed', Math.round(top * 1.1));
        if (back) estimate('reverse_speed', Math.round(back * 1.1));
        if (main?.speedYaw) estimate('turret_horizontal', round1(main.speedYaw * boost[1]));
        if (main?.speedPitch) estimate('turret_vertical', round1(main.speedPitch * boost[2]));
      }
      const pitch = main?.limits?.pitch;
      if (Array.isArray(pitch)) spec.vertical_guidance = { minimum: pitch[0], maximum: pitch[1], unit: '°' };
      const crew = Object.values(doc.tank_crew ?? {}).filter((member) => member && typeof member === 'object' && member.dmPart).length;
      spec.protection = { crew: crew || null, features: [], support: [] };
      // Sights: the gunner's zoom; thermal imagers as the auxiliary equipment tab reads them; night vision.
      const zoom = {}, device = {}, resolution = {};
      if (doc.cockpit?.zoomOutFov && doc.cockpit?.zoomInFov)
        zoom.gunner = doc.cockpit.zoomOutFov === doc.cockpit.zoomInFov ? zoomText(doc.cockpit.zoomInFov) : `${zoomText(doc.cockpit.zoomOutFov)}–${zoomText(doc.cockpit.zoomInFov)}`;
      for (const station of equipment[id]?.thermal_imaging ?? []) {
        device[station.station] = 'Thermal imager';
        if (station.resolution) resolution[station.station] = String(station.resolution).replace('×', 'x');
      }
      for (const [key, who] of [['gunnerIr', 'gunner'], ['commanderViewIr', 'commander'], ['driverIr', 'driver']])
        if (doc.nightVision?.[key] && !device[who]) device[who] = 'Night vision device';
      spec.optics = { features: [], zoom, device, resolution };
      if (main) {
        const name = weaponName(main.blk);
        const stabilizer = main.gunStabilizer;
        const features = stabilizer?.hasVertical && stabilizer?.hasHorizontal ? ['Two-plane stabilizer'] : stabilizer?.hasVertical ? ['Vertical stabilizer'] : [];
        if (main.autoLoader === true) features.push('Autoloader');
        const same = weapons.filter((w) => w.blk === main.blk && w.triggerGroup === main.triggerGroup);
        const rounds = same.reduce((sum, w) => sum + (w.bullets > 0 ? w.bullets : 0), 0);
        spec.main_gun = { name: name.en, features, ammunition: rounds || null, first_order: null, name_zh: name.zh };
      }
      const tables = shop.get(id.toLowerCase());
      const armour = groundArmour(doc, tables?.armour);
      assign(id, enrichGroundSpecifications(spec, doc, equipment[id]), doc, type, [
        { path: ['protection', 'hull'], value: armour.hull },
        { path: ['protection', 'turret'], value: armour.turret },
        { path: ['reload'], value: gunReload(main, await gunOf(main), tables?.reload) },
      ]);
      stats.ground++;
    } else if (type === 'aviation' || type === 'helicopter') {
      const fm = entry.related?.[0] ? await documentOf(entry.related[0].detailUrl) : {};
      assign(id, { ...base, ...aircraftSpecificationsFromGame(fm, { helicopter: type === 'helicopter' }) }, doc, type);
      stats.aircraft++;
    } else {
      const ship = doc.ShipPhys ?? {};
      const spec = { ...base, naval: true, features: [], armour: [] };
      if (ship.engines?.maxSpeed) spec.forward_speed = realistic(Math.round(ship.engines.maxSpeed * 3.6), 'km/h');
      // Armament: each gun type with how many the ship carries.
      const roles = { primary: 'primary', secondary: 'secondary', machinegun: 'anti_aircraft' };
      const armament = [];
      for (const w of list(doc.commonWeapons?.Weapon)) {
        if (!w?.blk || w.dummy || /dummy_weapon/i.test(w.blk)) continue;
        const role = roles[w.triggerGroup] ?? 'additional';
        const known = armament.find((gun) => gun.blk === w.blk && gun.role === role);
        if (known) {
          known.per_mount++;
          if (w.bullets > 0) known.ammunition += w.bullets;
          continue;
        }
        const name = weaponName(w.blk);
        armament.push({ blk: w.blk, role, name: name.en, name_zh: name.zh, per_mount: 1, ammunition: w.bullets > 0 ? w.bullets : 0 });
      }
      spec.armament = armament.map(({ blk, ammunition, ...gun }) => ({ ...gun, ammunition: ammunition || null }));
      assign(id, enrichNavalSpecifications(spec, doc), doc, type);
      stats.naval++;
    }
  }
  fillSharedAircraftEngines(specs, index.entries);
  if (gameFirst) specs.game_source = { repository: REPO, commit, version: index.version, policy: 'game-first-wiki-fallback', vehicles: missing.length };
  await fs.writeFile('Data/vehicle-specifications.json', JSON.stringify(specs, null, 2) + '\n');
  console.log(`specifications from the game files for vehicles without a wiki page: ${missing.length} (${stats.copied} from a vehicle with the same model, ${stats.ground} ground, ${stats.aircraft} aircraft, ${stats.naval} ships)`);
  return stats;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
