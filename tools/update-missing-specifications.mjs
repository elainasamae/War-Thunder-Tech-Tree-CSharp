import { enrichGroundSpecifications, enrichNavalSpecifications, firstOrderRounds, gearSpeed, groundArmour, groundFigures, groundReload, groundWeapons, gunFeatures, navalArmament, navalFigures, sightZoom, stateRules } from './missing-ground-naval-specs.mjs';
// Specifications (载具性能) of the tree vehicles from the game files of the datamine snapshot. In the nightly update
// (GAME_FIRST) they replace the wiki's figures of every vehicle; without it only vehicles that have no wiki page get
// them. What the files do not hold (a tank's visibility, the composite armour and radar labels, a ship's torpedo setups)
// stays the wiki's.
//   - without GAME_FIRST a vehicle with the same flight model or physics as one that has wiki specifications
//     gets that vehicle's specifications (performance_from names it);
//   - otherwise only explicit game configuration or directly derived mechanical limits:
//       ground    weight, engine power, top speeds (from the gearbox), turret drives, gun elevation, crew, armour of the
//                 shop table, sights, reload, main gun with its rounds, equipment labels;
//       aircraft  crew, dimensions, internal fuel, control surfaces and structural IAS/Mach limits;
//       ships     speeds, displacement, crew, sections, armour, every gun with rounds, reload, fire rate and drives.
//     Ground and ship figures that modifications change are ranges per mode: minimum = stock modules, maximum = all
//     modifications (rules and proof: missing-ground-naval-specs.mjs). Aircraft structural limits are not maximum
//     flight speeds. Stock/arcade aircraft performance requires more than these static configuration values, so it is
//     deliberately not inferred.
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
const trim = (n, digits) => String(Number(n.toFixed(digits)));
/** The gunner's sight at one field of view. */
export const zoomText = (fov) => sightZoom(fov);
export { gearSpeed };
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

/** The limit at a flap position: between the curve's knots interpolated, beyond its ends the end value (as the official cards). */
export function flapLimitAt(mass, position) {
  if (!positive(position) || position > 1) return null;
  // The knots P0 (or P1), P2 … end at the first number that is missing, as on the official cards (Su-25: P0, P2).
  const entries = Object.entries(mass ?? {}).map(([key, values]) => [key.match(/^FlapsDestructionIndSpeedP(\d*)$/)?.[1], values])
    .filter(([key]) => key !== undefined).sort((a, b) => a[0] - b[0]).filter(([key], i, all) => Number(key) === Number(all[0][0]) + i);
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
  if (!points.length) return null;
  if (!lower || !upper) return (lower ?? upper)[1];
  return lower[0] === upper[0] ? lower[1] : lower[1] + ((upper[1] - lower[1]) * (position - lower[0])) / (upper[0] - lower[0]);
}

/**
 * Fuel of the main tanks, as the official cards state it: the first fuel system (a second one feeds rocket engines) without
 * external tanks. Only separate tanks count one by one; otherwise the game uses the system's total and ignores the tanks.
 */
export function internalFuelMass(mass = {}) {
  const parts = mass.Parts ?? {};
  const amount = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  // A value given twice in the file reads as a list; the game takes the first.
  const one = (value) => (Array.isArray(value) ? value[0] : value);
  if (mass.SeparateFuelTanks === false) {
    const external = mass.MaxFuelMassExternal0;
    if (!amount(mass.MaxFuelMass0) || (external == null ? Object.entries(parts).some(([key, value]) => /^tank\d+_external$/.test(key) && one(value) !== false) : !amount(external))) return null;
    const total = mass.MaxFuelMass0 - (external ?? 0);
    return positive(total) ? total : null;
  }
  const tanks = Object.keys(parts).filter((key) => /^tank\d+_capacity$/.test(key)).map((key) => {
    const own = (name) => one(parts[key.replace('_capacity', name)]);
    return { capacity: one(parts[key]), external: own('_external') ?? (mass.SeparateFuelTanks === true ? false : undefined), system: own('_system') ?? 0 };
  });
  if (!tanks.length || !tanks.every((tank) => amount(tank.capacity) && typeof tank.external === 'boolean')) return null;
  const total = tanks.filter((tank) => !tank.external && tank.system === 0).reduce((sum, tank) => sum + tank.capacity, 0);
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
  // Swing wings: the range over the sweep positions, as the official cards write it.
  const sweeps = Object.entries(aero).filter(([key]) => /^WingPlaneSweep\d+$/.test(key)).map(([, wing]) => wing);
  const range = (values, text) => (values.length && values.every(positive)
    ? [...new Set([Math.min(...values), Math.max(...values)].map(text))].join(' — ') : null);
  // The cards round the single-precision value (12.65 m is 12.6 m).
  const metres = (value) => trim(Math.fround(value), 1);
  const span = range(aero.WingPlane || !sweeps.length ? [aero.WingPlane?.Span ?? fm.Wingspan] : sweeps.map((wing) => wing?.Span), metres);
  if (positive(fm.Crew) && Number.isInteger(fm.Crew)) spec.crew = fm.Crew;
  if (positive(fm.Length)) spec.length = `${metres(fm.Length)} m`;
  if (span) spec.wingspan = `${span} m`;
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
    // Older models describe each rotor itself, without a type; the main rotor is the widest.
    if (!Object.keys(fm).some((key) => /^PropellerType\d+$/.test(key)))
      diameters.push(...Object.entries(fm).filter(([key]) => /^Propeller\d+$/.test(key)).map(([, rotor]) => rotor?.Mass?.Diameter).filter(positive));
    if (diameters.length) spec.rotor_diameter = `${trim(Math.max(...diameters), 1)} m`;
    return spec;
  }
  // Both current WingPlane.Strength and legacy top-level Vne/VneMach formats.
  const limit = (own, legacy) => (sweeps.length && !aero.WingPlane ? sweeps.map((wing) => wing?.Strength?.[own]) : [aero.WingPlane?.Strength?.[own] ?? legacy]);
  const vne = range(limit('VNE', fm.Vne), (value) => Math.round(value).toLocaleString('en-US'));
  const mne = range(limit('MNE', fm.VneMach), (value) => trim(value, 3));
  if (vne) spec.speed_limit = `${vne} km/h`;
  if (mne) spec.mach_limit = `${mne} M`;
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

/** JSON.stringify(data, null, 2) and a line end, written record by record: as one text it takes 100 MB more memory. */
export async function writeJson(file, data) {
  const text = (value, depth) => JSON.stringify(value, null, 2).replaceAll('\n', `\n${'  '.repeat(depth)}`);
  const entries = (value) => Object.entries(value).filter(([, v]) => v !== undefined);
  const out = await fs.open(file, 'w');
  try {
    let part = '{', first = true;
    for (const [key, value] of entries(data)) {
      part += `${first ? '' : ','}\n  ${JSON.stringify(key)}: `;
      first = false;
      if (!value || typeof value !== 'object' || Array.isArray(value) || !entries(value).length) { part += text(value, 1); continue; }
      let start = '{';
      for (const [id, record] of entries(value)) {
        part += `${start}\n    ${JSON.stringify(id)}: ${text(record, 2)}`;
        start = ',';
        if (part.length > 1e6) { await out.write(part); part = ''; }
      }
      part += '\n  }';
    }
    await out.write(`${part}${first ? '}' : '\n}'}\n`);
  } finally { await out.close(); }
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
  const assign = (id, generated, doc, type, gaps = [], absent = []) => {
    if (!gameFirst) { specs.vehicles[id] = gaps.length ? mergeGameRecord(generated, {}, [], gaps).value : generated; return; }
    const merged = mergeGameRecord(specs.vehicles[id], generated, overrides[id], gaps, absent);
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

  // What the ground and ship cards take from the shop tables, by lower-case unit id (their spelling differs), and
  // each weapon file (lower case) with its document in the ammunition snapshot.
  const shop = new Map(), guns = new Map();
  let rules = null;
  const surface = new Set(missing.filter(({ type }) => !['aviation', 'helicopter'].includes(type)).map(({ vehicle }) => vehicle.unit_id.toLowerCase()));
  if (surface.size) {
    rules = stateRules(JSON.parse(await raw('aces.vromfs.bin_u/config/gameparams.blkx')), JSON.parse(await raw('char.vromfs.bin_u/config/modifications.blkx')));
    for (const [id, unit] of Object.entries(JSON.parse(await raw('char.vromfs.bin_u/config/unittags.blkx'))))
      if (surface.has(id.toLowerCase()) && unit.Shop) shop.set(id.toLowerCase(), { card: unit.Shop });
    for (const [id, unit] of Object.entries(JSON.parse(await raw('char.vromfs.bin_u/config/wpcost.blkx'))))
      if (surface.has(id.toLowerCase()) && unit.unitMoveType !== 'air')
        shop.set(id.toLowerCase(), { ...shop.get(id.toLowerCase()), reload: unit.reloadTime_cannon, autoLoader: unit.primaryWeaponAutoLoader === true,
          cost: Object.fromEntries(Object.entries(unit).filter(([key]) => ['crewTotalCount', 'Shop'].includes(key) || /^ship\w+?ReloadTime_/.test(key))) });
    for (const entry of (await read('Data/datamine/ammunition/index.json')).entries) {
      guns.set(entry.file.toLowerCase(), entry.detailUrl);
      for (const use of entry.usedBy ?? []) if (!guns.has(use.file.toLowerCase())) guns.set(use.file.toLowerCase(), `/datamine/ammunition/${commit}/${use.id.replace(/-\d+$/, '')}.json`);
    }
  }
  const gunFile = (blk) => `aces.vromfs.bin_u/${blk.toLowerCase().replace(/\.blk$/, '.blkx')}`;
  const gunOf = async (weapon) => {
    const file = weapon && gunFile(weapon.blk);
    if (typeof guns.get(file) === 'string') {
      const { shotFreq, reloadTime, bulletsCartridge } = await read('Data' + guns.get(file));
      guns.set(file, { shotFreq, reloadTime, bulletsCartridge });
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
      // `best` is the vehicle with its improvements researched (a new engine, turret or sight).
      const { figures, best } = groundFigures(doc, rules);
      const spec = { ...base }, absent = [];
      for (const [key, value] of Object.entries(figures)) if (value) spec[key] = value; else absent.push([key]);
      const weapons = groundWeapons(best), main = weapons[0], tables = shop.get(id.toLowerCase());
      // The shop's autoloader flag is the original gun's; a new turret states its own.
      const autoLoader = main?.autoLoader === true || (tables?.autoLoader === true && main === groundWeapons(doc)[0]);
      const reload = main && groundReload(main, await gunOf(main), tables?.reload, autoLoader);
      if (reload) spec.reload = reload; else if (reload === null) absent.push(['reload']);
      const crew = Object.values(doc.tank_crew ?? {}).filter((member) => member && typeof member === 'object' && member.dmPart).length;
      const armour = groundArmour(doc, tables?.card);
      // The shop's plates are the card's; the damage model only fills a gap.
      const plates = tables?.card?.armorThicknessHull || tables?.card?.armorThicknessTurret ? armour : {};
      spec.protection = { crew: crew || null, hull: plates.hull ?? null, turret: plates.turret ?? null, features: [], support: [] };
      // Sights: magnifications; thermal imagers as the auxiliary equipment tab reads them; night vision.
      const zoom = {}, device = {}, resolution = {};
      for (const [who, sight] of [['gunner', best.cockpit], ['commander', best.commanderView]]) {
        zoom[who] = sightZoom(sight?.zoomOutFov, sight?.zoomInFov);
        if (!zoom[who]) absent.push(['optics', 'zoom', who]);
      }
      for (const station of equipment[id]?.thermal_imaging ?? []) {
        device[station.station] = 'Thermal imager';
        if (station.resolution) resolution[station.station] = String(station.resolution).replace('×', 'x');
      }
      for (const [key, who] of [['gunnerIr', 'gunner'], ['commanderViewIr', 'commander'], ['driverIr', 'driver']])
        if (doc.nightVision?.[key] && !device[who]) device[who] = 'Night vision device';
      spec.optics = { features: [], zoom, device, resolution };
      if (main) {
        const name = weaponName(main.blk);
        const same = weapons.filter((w) => w.blk === main.blk && w.triggerGroup === main.triggerGroup);
        const rounds = same.reduce((sum, w) => sum + (w.bullets > 0 ? w.bullets : 0), 0);
        const firstOrder = firstOrderRounds(doc, main.trigger), count = same.length;
        spec.main_gun = { name: count > 1 ? `${count} x ${name.en}` : name.en, features: gunFeatures(main, autoLoader), ammunition: rounds || null, first_order: firstOrder, name_zh: count > 1 ? `${count} × ${name.zh}` : name.zh };
        if (!firstOrder) absent.push(['main_gun', 'first_order']);
      }
      assign(id, enrichGroundSpecifications(spec, doc, equipment[id]), doc, type, [
        { path: ['protection', 'hull'], value: armour.hull },
        { path: ['protection', 'turret'], value: armour.turret },
      ], absent);
      stats.ground++;
    } else if (type === 'aviation' || type === 'helicopter') {
      const fm = entry.related?.[0] ? await documentOf(entry.related[0].detailUrl) : {};
      assign(id, { ...base, ...aircraftSpecificationsFromGame(fm, { helicopter: type === 'helicopter' }) }, doc, type);
      stats.aircraft++;
    } else {
      const tables = shop.get(id.toLowerCase()), known = new Map();
      for (const weapon of list(doc.commonWeapons?.Weapon)) if (weapon?.blk) known.set(weapon.blk, await gunOf(weapon));
      const spec = { ...base, naval: true, features: [], armour: [], ...navalFigures(doc, rules, tables?.card, tables?.cost) };
      spec.armament = navalArmament(doc, rules, tables?.cost, (blk) => known.get(blk), weaponName);
      assign(id, enrichNavalSpecifications(spec, doc), doc, type);
      stats.naval++;
    }
  }
  fillSharedAircraftEngines(specs, index.entries);
  if (gameFirst) specs.game_source = { repository: REPO, commit, version: index.version, policy: 'game-first-wiki-fallback', vehicles: missing.length };
  await writeJson('Data/vehicle-specifications.json', specs);
  console.log(`specifications from the game files for vehicles without a wiki page: ${missing.length} (${stats.copied} from a vehicle with the same model, ${stats.ground} ground, ${stats.aircraft} aircraft, ${stats.naval} ships)`);
  return stats;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
