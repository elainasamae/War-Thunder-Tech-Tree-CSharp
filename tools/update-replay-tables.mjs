// The game tables the replay, player and win-rate code reads (vehicle classes, nations and roles, weapon names,
// mission names, missile launchers), rebuilt from the datamine snapshot with every update. The same tables are
// built into the bundles (src/replays/*.json); src/replays/game-tables.ts puts these newer ones over them.
//   Data/replay-tables.json   { commit, version, classes, countries, missions: { labels, modes } }
// Both files are public: the ground roles behind the battle PR stay out of them (the server works them out itself).
//   Data/replay-weapons.json  { commit, version, names, launchers: { aircraft, names, sensors } }  (server only)
//   node tools/update-replay-tables.mjs            nightly step (after update-air-to-air-ballistics.mjs)
//   node tools/update-replay-tables.mjs --bundle   also rewrites src/replays/*.json for the next build
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseCsv } from './missile-catalog.mjs';
import { createPresetReader, mapConcurrent } from './update-loadout-game-presets.mjs';

const list = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);
const clean = (text = '') => text.replace(/[\u200b-\u200d\ufeff]/g, '').trim();
const chinese = /[\u3400-\u9fff]/u;
const sorted = (entries) => Object.fromEntries([...entries].sort(([a], [b]) => a.localeCompare(b, 'en')));
const NATIONS = new Set(['usa', 'germany', 'ussr', 'britain', 'japan', 'china', 'italy', 'france', 'sweden', 'israel']);

/** Unit id → the game's class (exp_fighter, exp_SPAA …) and nation, from wpcost.blkx. */
export function unitTables(wpcost) {
  const units = Object.entries(wpcost).filter(([, unit]) => unit && typeof unit === 'object');
  return {
    classes: sorted(units.filter(([, unit]) => typeof unit.unitClass === 'string').map(([id, unit]) => [id, unit.unitClass])),
    countries: sorted(units.map(([id, unit]) => [id, /^country_(\w+)$/.exec(unit.country ?? '')?.[1]]).filter(([, nation]) => NATIONS.has(nation))),
  };
}

/** Ground roles for the battle PR (src/replays/battle-pr.ts) from the game's unit tags, unittags.blkx. */
export function unitRoles(unittags) {
  const role = (id, unit) => {
    const tags = unit?.tags ?? {};
    // Scout drones (ucav_recon_*) carry no drone tag.
    if (tags.type_drone || id.startsWith('uav_') || id.startsWith('ucav_recon_')) return 'drone';
    if (unit?.type !== 'tank') return undefined;
    if (tags.type_spaa) return 'spaa';
    if (tags.type_medium_tank || tags.type_heavy_tank) return 'mbt';
    if (tags.type_light_tank || tags.type_tank_destroyer || tags.type_missile_tank) return 'light';
    return undefined;
  };
  return sorted(Object.entries(unittags).map(([id, unit]) => [id, role(id, unit)]).filter(([, value]) => value));
}

function columns(csv) {
  const [header, ...rows] = parseCsv(csv);
  const en = header.indexOf('<English>'), zh = header.indexOf('<Chinese>');
  if (en < 0 || zh < 0) throw Error('Missing game locale columns');
  return rows.map((row) => ({ id: row[0], en: clean(row[en]), zh: clean(row[zh]) }));
}

/** Weapon and round names by their id in a replay ("weapons/us_aim9l", "120mm_m829a2"); Chinese, else English. */
export const replayWeaponNames = (csv) =>
  Object.fromEntries(columns(csv).filter(({ id }) => id && id.replace(/^weapons\//, '') && !id.replace(/^weapons\//, '').includes('/'))
    .map(({ id, en, zh }) => [id, zh || en]).filter(([, name]) => name));

/** Chinese names of the missions as the replay list writes them, in English: "[Domination] Poland". */
export function missionNames(csvs) {
  const labels = {}, modes = {}, ambiguous = new Set();
  for (const csv of csvs)
    for (const { id, en, zh } of columns(csv)) {
      if (!en || !chinese.test(zh)) continue;
      const key = en.normalize('NFC').replace(/\s+/g, ' ').toLowerCase();
      if (id.startsWith('location/') || id.endsWith('/name')) labels[key] ??= zh;
      if (/^\[[^\]]+\]/.test(en) && en.length < 180 && !en.includes('\n') && zh.startsWith('【')) {
        if (/^\[[^\]]+\]$/.test(en)) modes[key] ??= zh;
        else if (!ambiguous.has(key)) {
          // Some mission variants share an English name but describe different Chinese sectors. Without a
          // mission id the generic mode and map are put together instead.
          if (labels[key] && labels[key] !== zh) { delete labels[key]; ambiguous.add(key); } else labels[key] = zh;
        }
      }
      if (id === 'missions/_AfD') modes.airDomination = zh;
    }
  return { labels: sorted(Object.entries(labels)), modes: sorted(Object.entries(modes)) };
}

const stem = (file) => file.split('/').at(-1).split('.')[0].toLowerCase();
const weaponsOf = (block) => [...list(block?.Weapon), ...list(block?.weapon)];
const GUIDED = { aam: 8, agm: 7, atgm: 7 };
const launchersOf = (weapons) => weapons.filter((weapon) => GUIDED[weapon.trigger]).map((weapon) => [GUIDED[weapon.trigger], stem(weapon.blk ?? '')]);

/**
 * One aircraft's guided launchers: per slot option and per fixed preset, in the order the replay numbers
 * them. `presets(blk)` returns a fixed preset's document. Undefined for an aircraft without any.
 */
export async function aircraftLaunchers(model, presets) {
  const options = {};
  for (const station of list(model.WeaponSlots?.WeaponSlot))
    for (const option of list(station.WeaponPreset))
      options[`${station.index}/${option.name}`] = [station.order ?? -1, launchersOf(weaponsOf(option))];
  const common = weaponsOf(model.commonWeapons);
  const sequence = (weapons) => {
    const selected = [];
    for (const weapon of weapons) {
      if (!('slot' in weapon)) { selected.push([-1, launchersOf([weapon])]); continue; }
      const option = options[`${weapon.slot}/${weapon.preset ?? ''}`];
      if (!option) return undefined;
      selected.push(option);
    }
    return selected.sort((a, b) => a[0] - b[0]).flatMap(([, launchers]) => launchers);
  };
  const fixed = {};
  for (const preset of list(model.weapon_presets?.preset)) {
    const document = preset.blk && await presets(preset.blk);
    const launchers = document && sequence([...weaponsOf(document), ...common]);
    if (launchers?.length) fixed[preset.name] = launchers;
  }
  if (!Object.keys(fixed).length && !Object.values(options).some(([, launchers]) => launchers.length)) return undefined;
  return { options, fixed, common: common.filter((weapon) => 'slot' in weapon && 'preset' in weapon).map((weapon) => `${weapon.slot}/${weapon.preset}`) };
}

/** Missile names by every id a launcher can have, and each missile's seeker. A missile's own id comes before the
 *  round name of another one ("spike_nlos_wo_mitl" fires a round called spike_er). */
export function missileTables(catalogs) {
  const missiles = catalogs.flatMap((catalog) => catalog.missiles), names = {}, sensors = {};
  for (const alias of [(m) => m.rocket.bulletName, (m) => stem(m.file), (m) => m.id])
    for (const missile of missiles) if (alias(missile)) names[alias(missile).toLowerCase()] = missile.name;
  for (const missile of missiles) sensors[missile.name] = missile.rocket.guidanceType ?? null;
  return { names, sensors };
}

/** The game's short English names ("Kh-69"), for guided weapons the ballistics tables leave out. */
export const shortWeaponNames = (csv) => new Map(columns(csv).flatMap(({ id, en }) => {
  const weapon = /^weapons\/([^/]+)\/short$/.exec(id ?? '')?.[1];
  return weapon && en ? [[weapon.toLowerCase(), en]] : [];
}));

/** Racks and variants ("lau_88a_agm_65d_x_3") get the name of the missile they hold. */
export async function nameLaunchers(names, files, read, short = new Map()) {
  for (const [id, file] of files) {
    if (names[id]) continue;
    const chain = [id];
    let document = await read(file);
    while (document?.container && typeof document.blk === 'string' && chain.length < 8) {
      chain.push(stem(document.blk));
      document = await read(document.blk);
    }
    const bullet = document?.rocket?.bulletName ?? document?.bomb?.bulletName;
    if (typeof bullet === 'string') chain.push(bullet.toLowerCase());
    const plain = (key) => key.replace(/_default$/, '');
    const found = chain.map((key) => names[key] ?? names[plain(key)]).find(Boolean)
      ?? chain.map((key) => short.get(key) ?? short.get(plain(key))).find(Boolean);
    if (found) names[id] = found;
  }
  return names;
}

async function main() {
  const readJson = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));
  const index = await readJson('Data/datamine/vehicles/index.json');
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  const reader = createPresetReader(commit, { concurrency: 8 });
  const blk = (file) => reader.json(`aces.vromfs.bin_u/${file.toLowerCase().replace(/\.blk$/, '.blkx')}`).catch(() => null);
  const config = async (file) => {
    // The tech tree step has already loaded the big ones.
    const known = await fs.readFile(`artifacts/tech-trees/${commit}/${file}`, 'utf8').catch(() => null);
    return known ? JSON.parse(known) : reader.json(`char.vromfs.bin_u/config/${file}`);
  };
  const { classes, countries } = unitTables(await config('wpcost.blkx'));
  const roles = unitRoles(await config('unittags.blkx'));
  const lang = (file) => reader.text(`lang.vromfs.bin_u/lang/${file}`);
  const missions = missionNames(await Promise.all(['missions_locations.csv', 'missions_versus.csv'].map(lang)));
  const weaponry = await lang('units_weaponry.csv');
  const weapons = replayWeaponNames(weaponry);

  const files = new Map(), aircraft = [];
  await mapConcurrent(index.entries.filter((entry) => entry.group === 'aircraft'), 6, async (entry) => {
    const model = await fs.readFile(`Data${entry.detailUrl}`, 'utf8').then(JSON.parse, () => reader.json(entry.file));
    if (!model) return;
    for (const [, file] of JSON.stringify(model).matchAll(/"blk":"([^"]+)"/g)) if (!/weaponpresets/i.test(file)) files.set(stem(file), file);
    const launchers = await aircraftLaunchers(model, async (file) => {
      const preset = await blk(file);
      for (const weapon of weaponsOf(preset)) if (weapon.blk) files.set(stem(weapon.blk), weapon.blk);
      return preset;
    });
    if (launchers) aircraft.push([entry.id, launchers]);
  });
  const used = new Set(aircraft.flatMap(([, { options, fixed }]) => [...Object.values(options).map(([, launchers]) => launchers), ...Object.values(fixed)]).flat().map(([, id]) => id));
  const { names, sensors } = missileTables(await Promise.all(['air-to-air', 'air-to-ground'].map((kind) => readJson(`Data/${kind}-ballistics.json`))));
  await nameLaunchers(names, [...files].filter(([id]) => used.has(id)), blk, shortWeaponNames(weaponry));
  const launchers = { aircraft: sorted(aircraft), names, sensors };

  if (classes.f_15a !== 'exp_fighter' || classes.ah_64d !== 'exp_helicopter' || countries.us_m1a2_sep2_abrams !== 'usa'
    || roles.us_m1a2_sep2_abrams !== 'mbt' || roles.us_m247 !== 'spaa' || !weapons['weapons/us_aim9l_sidewinder']
    || !missions.modes['[domination]'] || !launchers.aircraft.f_15e) throw Error('Unexpected replay table contents');
  const head = { commit, version: index.version };
  await fs.writeFile('Data/replay-tables.json', JSON.stringify({ ...head, classes, countries, missions }) + '\n');
  await fs.writeFile('Data/replay-weapons.json', JSON.stringify({ ...head, names: weapons, launchers }) + '\n');
  if (process.argv.includes('--bundle')) {
    const raw = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/`;
    const write = (file, value, indent) => fs.writeFile(`src/replays/${file}.json`, JSON.stringify(value, null, indent) + '\n');
    const source = `${raw}char.vromfs.bin_u/config/wpcost.blkx`;
    await write('unit-classes', { commit, source, units: classes });
    await write('unit-countries', { commit, source, units: countries }, 2);
    await write('unit-roles', { commit, source: `${raw}char.vromfs.bin_u/config/unittags.blkx`, units: roles });
    await write('mission-translations', { commit, sources: ['missions_locations.csv', 'missions_versus.csv'].map((file) => `${raw}lang.vromfs.bin_u/lang/${file}`), ...missions }, 2);
    await write('weapon-names-zh', { source: `https://github.com/gszabi99/War-Thunder-Datamine/blob/${commit}/lang.vromfs.bin_u/lang/units_weaponry.csv`, names: weapons });
    await write('replay-launchers', launchers);
  }
  const unnamed = [...used].filter((id) => !names[id] && !names[id.replace(/_default$/, '')]);
  console.log(`${Object.keys(classes).length} unit classes, ${Object.keys(roles).length} roles, ${Object.keys(weapons).length} weapon names, ${Object.keys(missions.labels).length} missions, ${aircraft.length} aircraft with guided launchers (${unnamed.length} launchers unnamed: ${unnamed.slice(0, 8).join(' ')})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
