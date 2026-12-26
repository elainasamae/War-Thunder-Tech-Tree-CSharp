// Server job (wt-datamine-update.timer, every 30 minutes): when the game-file commit changes,
// rebuild /gamedata/ (ammunition, vehicles, ERA) with the normal update scripts in a
// work folder, check it, and publish it as a new release (copy of `current` + the new snapshot,
// atomic symlink switch), like a manual deploy. Anything unexpected stops before publishing and
// the site keeps the old data. The site's other datamine data (SITE_DATA: ballistics, radars, APS,
// loadout overlays, maps, shot simulator…) is rebuilt from the same pinned snapshot too.
// Any failed step prevents the entire release. Game facts override official Wiki fallback values.
// The launcher's version is needed only for the map pictures: while it lags behind the game's hot patches
// everything else goes on and the maps keep the pictures they have (MAP_IMAGES_KEEP).
//   node datamine-auto-update.mjs            check and publish
//   DRY_RUN=1 node datamine-auto-update.mjs  build and check, but do not publish
//   FORCE=1                                  also when the game version did not change or was published just now
//   UPDATE_MIN_HOURS=3                       hours between two rebuilds within one game update
//   SKIP_SITE_DATA=1                         only /gamedata/, no SITE_DATA steps
//   SITE_DATA_ONLY=1                         only SITE_DATA, from the snapshot the site already has
//   SITE_DATA_STEPS=x.mjs,y.mjs              with SITE_DATA_ONLY: just these steps
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detailSources, prepareVehicleDetails } from './prepare-vehicle-details.mjs';
import { TREE_FILES } from './update-tech-trees.mjs';
import { getOfficialGameVersion, probeMapTexturePack } from './sync-map-texture-pack.mjs';
import { needsUpdate, refreshCompressed, writeSyncManifest, pruneReleases, pruneCustomLoadouts, sha256 } from './game-sync-publication.mjs';

const run = promisify(execFile);
const ROOT = process.env.SITE_ROOT || '/var/www/war-thunder-tech-tree';
const WORK = process.env.WORK_DIR || '/var/lib/wt-datamine-update';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const REPO = 'gszabi99/War-Thunder-Datamine';
const KINDS = ['ammunition', 'vehicles', 'era'];
// A new snapshot must keep at least this share of the records and files of the current one.
const MIN_SHARE = 0.9;
const log = (...args) => console.log(new Date().toISOString(), ...args);
// The game patches its data up to nine times a day and a rebuild takes the server about half an hour.
const MIN_HOURS = Number(process.env.UPDATE_MIN_HOURS ?? 3);
/** Milliseconds until the next rebuild may start; a new game update (2.63 → 2.65) starts at once. */
export function updateDelay(manifest, version, now = Date.now(), hours = MIN_HOURS) {
  const major = (value) => String(value).split('.').slice(0, 2).join('.');
  const last = Date.parse(manifest?.published_at ?? '');
  if (!Number.isFinite(last) || major(manifest.version) !== major(version)) return 0;
  return Math.max(0, last + hours * 3600000 - now);
}

const has = (key) => (d) => Object.values(d.vehicles).filter((v) => v[key]).length;
/**
 * Site data built from the datamine, in order (later steps read earlier outputs). Outputs are paths
 * in the release. Each step runs in the work folder on copies of the live files and must keep
 * MIN_SHARE of what `measure` counts there (default: the main collection), and a file that names
 * its commit must name the new one. Not here: refreshing the wiki data (specifications, the loadout
 * and ammunition tables themselves) and what needs the game geometry (shot geometry). Map textures use the version-pinned official launcher manifest.
 * The trees are the wiki's, kept in step with the game by
 * the first step (new and moved vehicles, prices; vehicle-names-zh.json gains missing names and replaces English placeholders);
 * the second gives the vehicles it added their wiki details.
 */
const NAME_LANGUAGES = ['en', 'de', 'es', 'fr', 'ja', 'ko', 'pl', 'pt', 'ru'];
export const SITE_DATA = [
  { script: 'update-tech-trees.mjs', outputs: [...TREE_FILES, 'countries.json', 'vehicle-names-zh.json'],
    measure: (d) => Object.keys(d.vehicles ?? d.countries ?? {}).length },
  // The game's basic vehicle roles, including light/medium tanks and accurate aircraft/ship classes.
  { script: 'update-vehicle-classes.mjs', outputs: [...TREE_FILES] },
  // The class symbols of new vehicle classes (submarines, 2.63) from the wiki.
  { script: 'update-class-icons.mjs', outputs: ['vehicle-class-icons/manifest.json'], assets: ['vehicle-class-icons'], optional: true,
    measure: (d) => Object.keys(d.assets ?? {}).length },
  // The aircraft's ground battle ratings (TRB, TSB) of the game, for every tree aircraft.
  { script: 'update-aircraft-ground-ratings.mjs', outputs: ['aircraft-ground-battle-ratings.json'] },
  // The wiki details of the vehicles that step added (once their wiki pages exist).
  { script: 'update-new-vehicles-wiki.mjs',
    outputs: ['vehicle-specifications.json', 'vehicle-ammunition.json', 'aircraft-loadouts.json', 'modification-dependencies.json', ...TREE_FILES.map((file) => file.replace('.json', '-mods.json'))] },
  // Every ground vehicle's ammunition (all its weapons, stat-card penetration) and the ships the wiki has
  // no page for, from the game files.
  { script: 'update-ground-ammunition.mjs', outputs: ['vehicle-ammunition.json'] },
  // Modification layout, tiers and costs as the game has them; whole trees for vehicles without a wiki page.
  { script: 'update-modifications.mjs', outputs: [...TREE_FILES.map((file) => file.replace('.json', '-mods.json')), 'modification-dependencies.json'] },
  // Every tree vehicle's auxiliary equipment from the game files (before the countermeasure cartridges).
  { script: 'update-auxiliary-equipment.mjs', outputs: ['vehicle-auxiliary-equipment.json'] },
  // Specifications of the vehicles without a wiki page (reads their thermal sights from the step above).
  { script: 'update-missing-specifications.mjs', outputs: ['vehicle-specifications.json'] },
  // Aircraft figures of the game's own statcard and of the flight model, over the wiki's.
  { script: 'update-aircraft-specifications.mjs', outputs: ['vehicle-specifications.json'] },
  { script: 'update-vehicle-aps.mjs', args: ['Data', 'Data/vehicle-aps.json'], outputs: ['vehicle-aps.json'] },
  { script: 'update-air-to-air-ballistics.mjs', outputs: ['air-to-air-ballistics.json', 'air-to-ground-ballistics.json', 'surface-to-air-ballistics.json'] },
  { script: 'update-aircraft-radars.mjs', outputs: ['aircraft-radars.json', 'aircraft-radar-details.json'],
    measure: (d, file) => file === 'aircraft-radar-details.json'
      ? Object.values(d.vehicles ?? {}).filter((vehicle) => vehicle.radars?.length).length
      : (d.aircraft ?? []).length },
  { script: 'update-modification-tier-requirements.mjs', outputs: ['modification-tier-requirements.json'] },
  { script: 'update-ground-maps.mjs', outputs: ['maps/ground.json'] },
  { script: 'update-air-sim-maps.mjs', outputs: ['maps/air-sim.json'] },
  // optional: these steps download from the game's CDN; when they fail (seeds down, 2026-12-16) the live
  // release's files of the step stay and the rest of the update is still published.
  { script: 'build-ground-map-images.mjs', outputs: ['maps/ground.json', 'maps/air-sim.json', 'maps/air-replay.json', 'maps/images.json'],
    assets: ['maps/ground', 'maps/air'], optional: true, measure: (d, file) => file === 'maps/images.json'
      ? Object.values(d.images ?? {}).filter(image => image.url && image.sha256).length : d.maps?.length },
  // Overlays on the wiki loadout and ammunition tables, measured by what they add.
  { script: 'update-preset-loadouts.mjs', outputs: ['aircraft-loadouts.json'], measure: has('presets') },
  { script: 'update-fixed-loadouts.mjs', outputs: ['aircraft-loadouts.json'], measure: has('slot_emitters'), assets: ['weapon-icons'] },
  { script: 'update-loadout-game-presets.mjs', outputs: ['aircraft-loadouts.json'], measure: has('game_presets') },
  // Editable per-aircraft presets, exact slot dependencies and carried-mass limits.
  { script: 'update-custom-loadouts.mjs', outputs: ['custom-loadouts/index.json'], assets: ['custom-loadouts'] },
  // Add current game options missing from successful but outdated Wiki grids.
  { script: 'update-loadout-grid.mjs', outputs: ['aircraft-loadouts.json'] },
  // The heaviest preset of aircraft without custom loadouts (they state no limit), and its lines' weights.
  { script: 'update-preset-maximum-load.mjs', outputs: ['aircraft-loadouts.json'], measure: has('maximum_load') },
  // Exact current projectile facts for game-backed rows, after their grids are rebuilt.
  { script: 'update-loadout-parameters.mjs', outputs: ['aircraft-loadouts.json'], measure: (d) => Object.values(d.vehicles ?? {}).flatMap((v) => v.weapons ?? []).filter((w) => w.game_parameter_source?.parameters?.length).length },
  // Reads the weapon names the preset step cached.
  { script: 'update-countermeasure-calibers.mjs', outputs: ['vehicle-auxiliary-equipment.json', 'aircraft-loadouts.json'],
    measure: (d, file) => has(file === 'aircraft-loadouts.json' ? 'countermeasure_calibres' : 'countermeasures')(d) },
  { script: 'update-loadout-release-limits.mjs', outputs: ['aircraft-loadouts.json'], measure: (d) => d.release_limits?.slots },
  { script: 'update-loadout-seeker-ranges.mjs', outputs: ['aircraft-loadouts.json', 'vehicle-ammunition.json'], measure: (d) => d.seeker_ranges?.weapons },
  { script: 'update-loadout-man-in-the-loop.mjs', outputs: ['aircraft-loadouts.json'], measure: (d) => d.man_in_the_loop?.weapons },
  // Every band a radar seeker takes (the wiki names only the lowest: anti-radiation missiles).
  { script: 'update-loadout-seeker-bands.mjs', outputs: ['aircraft-loadouts.json'], measure: (d) => d.seeker_bands?.weapons },
  // Icons for weapons the wiki's preset setups list without one (the same weapon elsewhere, else its kind).
  { script: 'update-loadout-icons.mjs', outputs: ['aircraft-loadouts.json'],
    measure: (d) => Object.values(d.vehicles).flatMap((v) => v.weapons ?? []).filter((w) => w.icon_url).length },
  { script: 'update-missile-thrust-vectoring.mjs', outputs: ['vehicle-ammunition.json', 'aircraft-loadouts.json'],
    measure: (d, file) => (file === 'aircraft-loadouts.json'
      ? Object.values(d.vehicles).flatMap((v) => v.weapons ?? []).flatMap((w) => w.parameters ?? [])
      : Object.values(d.vehicles).flatMap((v) => v.ammunition ?? []).flatMap((r) => r.characteristics ?? [])
    ).filter((p) => p.label === 'Thrust vectoring' && p.value === true).length },
  { script: 'update-ground-missile-irccm.mjs', outputs: ['vehicle-ammunition.json'],
    measure: (d) => Object.values(d.vehicles).flatMap((v) => v.ammunition ?? []).filter((r) => r.irccm_source).length },
  { script: 'update-loadout-names.mjs', outputs: ['loadout-names-zh.json'] },
  // The game's names of the modifications in every page language (after update-modifications.mjs).
  { script: 'build-mod-names.mjs', outputs: ['zh', 'zh-TW', ...NAME_LANGUAGES].map((code) => `mod-names-${code}.json`), optional: true,
    measure: (d) => Object.keys(d.mods ?? {}).length + Object.keys(d.terms ?? {}).length },
  // Keyed by the ammunition index ids of this snapshot, so it is rebuilt with every update.
  { script: 'build-weapon-usage.mjs', outputs: ['weapon-usage.json'], measure: (d) => Object.keys(d.weapons ?? {}).length },
  // The overload limits of command-guided and beam-riding missiles, which the wiki does not give.
  { script: 'build-missile-overload.mjs', outputs: ['missile-overload.json'], measure: (d) => Object.keys(d.rounds ?? {}).length },
  // Vehicle classes, nations, weapon and mission names and missile launchers of the replay, player and win-rate code.
  { script: 'update-replay-tables.mjs', outputs: ['replay-tables.json', 'replay-weapons.json'],
    measure: (d) => Object.keys(d.classes ?? d.names ?? {}).length },
  // The game's Traditional Chinese names of the vehicles and weapons for the pages in that language. A failure keeps the
  // live table; a name it lacks shows in Simplified Chinese.
  { script: 'build-traditional-names.mjs', outputs: ['names-zh-TW.json'], optional: true, measure: (d) => Object.keys(d.names ?? {}).length },
  // The game's names of vehicles, weapons, rounds and maps for the pages in every other language, in the same way.
  { script: 'build-language-names.mjs', outputs: NAME_LANGUAGES.map((code) => `names-${code}.json`), optional: true, measure: (d) => Object.keys(d.names ?? {}).length },
  // Which aircraft carry each missile (the index and weapon-usage.json above), for the 3D page's launch-aircraft list.
  { script: 'build-missile-carriers.mjs', outputs: ['missile-carriers.json'] },
  // The shot simulator's targets, rounds (with their game parameters) and the game's damage-model tables.
  { script: 'build-shot-data.mjs', outputs: ['shot/targets.json', 'shot/attackers.json', 'shot/damage-model.json'],
    measure: (d) => (d.ricochet ? Object.keys(d.ricochet).length : size(d)) },
  // Missing or updated tank damage-model meshes from the official YUP CDN, mirrored to /shot/rollback-20261111/.
  { script: 'sync-shot-models.mjs', optional: true,
    outputs: ['shot/geometry/index.json', 'shot/rollback-20261111/targets.json', 'shot/rollback-20261111/attackers.json',
      'shot/rollback-20261111/damage-model.json', 'shot/rollback-20261111/geometry/index.json'],
    assets: ['shot/geometry', 'shot/mesh', 'shot/rollback-20261111/geometry', 'shot/rollback-20261111/mesh', 'shot/rollback-20261111/datamine'],
    measure: (d) => (d.ricochet ? Object.keys(d.ricochet).length : size(d)) },
  // The game's own in-flight models of new rounds (missiles, rockets, gun shells) for /models/ (user 2026-12-16);
  // incremental, and a failure keeps the live index.
  { script: 'sync-round-models.mjs', outputs: ['shot/rounds/index.json'], assets: ['shot/rounds'],
    measure: (d) => Object.keys(d).length },
  // The game's x-ray meshes of the internal parts for /models/ (user 2026-12-16); new or changed packs only.
  { script: 'sync-xray-models.mjs', outputs: ['shot/xray/index.json'], assets: ['shot/xray'], optional: true,
    measure: (d) => Object.keys(d).length },
];
const LIBRARIES = ['aircraft-radars.mjs', 'dynamic-battle-ratings.mjs', 'missing-ground-naval-specs.mjs', 'datamine-ammunition.mjs', 'datamine-vehicles.mjs', 'missile-catalog.mjs', 'update-missile-ballistics.mjs', 'loadout-release-limits.mjs', 'loadout-seeker-ranges.mjs', 'radar-bands.mjs', 'wt-collision.mjs', 'build-shot-geometry.mjs',
  // The wiki page parsers.
  'game-data-priority.mjs', 'bombing-rewards.mjs', 'physical-explosion.mjs', 'bombing-zone-targets.mjs', 'fixed-loadout-presets.mjs', 'update-ground-specs-wiki.mjs', 'update-aircraft-specs-wiki.mjs', 'update-aircraft-loadouts-wiki.mjs', 'update-missing-mods-wiki.mjs', 'update-naval-wiki.mjs', 'official-ammunition-tables.mjs', 'build-mod-names.mjs'];
export const SCRIPTS = ['update-datamine-ammunition.mjs', 'update-datamine-vehicles.mjs',
  'traditional-characters.json', 'ground-map-spawns.mjs', 'ground-map-captures.mjs', 'air-replay-maps.mjs', 'air-map-objects.mjs', 'map-textures.mjs', 'sync-map-texture-pack.mjs', 'oodle.mjs', ...LIBRARIES, ...SITE_DATA.map((s) => s.script)];

const MAIN = ['vehicles', 'missiles', 'aircraft', 'maps', 'targets', 'attackers', 'names'];
const size = (d) => Object.keys(d[MAIN.find((key) => d[key])] ?? {}).length;
const commitOf = (d) => d.commit ?? d.source?.commit ?? d.revision ?? d.datamine;
const reasonOf = (error) => [String(error.stderr ?? '').match(/^\w*Error\b.*$/m)?.[0] ?? error.message.trim().split('\n')[0], error.killed ? 'killed=true (timeout or termination)' : '', error.signal ? `signal=${error.signal}` : '', error.code ? `code=${error.code}` : ''].filter(Boolean).join('; ');

/** Runs one SITE_DATA step in the work folder; on failure its outputs are put back as they were. */
export async function runStep(work, step, sha, env = process.env) {
  const files = step.outputs.map((file) => path.join(work, 'Data', file));
  // Disk rollback copies avoid retaining large JSON buffers while child scripts run.
  const backup = await fs.mkdtemp(path.join(work, '.step-backup-'));
  const before = [];
  let discardBackup = false;
  for (const [i, file] of files.entries()) {
    const target = path.join(backup, String(i));
    try { await fs.copyFile(file, target); before.push(target); }
    catch (error) { if (error.code !== 'ENOENT') throw error; before.push(null); }
  }
  try {
    const { stdout } = await run(process.execPath, [path.join('tools', step.script), ...(step.args ?? [])], { cwd: work, env, timeout: 1800000, maxBuffer: 64 * 1048576 });
    const measure = step.measure ?? size;
    const counts = [];
    for (const [i, file] of step.outputs.entries()) {
      const data = await readJson(files[i]);
      const commit = commitOf(data);
      if (commit !== undefined && commit !== sha) throw Error(`${file}: commit ${commit}`);
      const count = measure(data, file) ?? 0, was = before[i] ? (measure(await readJson(before[i]), file) ?? 0) : 0;
      if (!(count > 0) || count < was * MIN_SHARE) throw Error(`${file}: ${count}, was ${was}`);
      counts.push(`${file} ${count} (was ${was})`);
    }
    discardBackup = true;
    log(`${step.script}: ${counts.join(', ')}; ${stdout.trim().split('\n')[0].slice(0, 200)}`);
    return true;
  } catch (error) {
    await Promise.all(files.map((file, i) => (before[i] ? fs.copyFile(before[i], file) : fs.rm(file, { force: true }))));
    discardBackup = true;
    log(`${step.script} failed, keeping the old ${step.outputs.join(', ')}: ${reasonOf(error)}`);
    return false;
  } finally {
    // If rollback itself fails, retain the only original copy for recovery.
    if (discardBackup) await fs.rm(backup, { recursive: true, force: true });
  }
}

/** Release each validation heap before starting the next memory-heavy script. */
export async function runIsolatedStep(work, step, sha, env) {
  const index = SITE_DATA.indexOf(step);
  if (index < 0) return runStep(work, step, sha, env); // custom in-process test steps
  const { stdout } = await run(process.execPath, [fileURLToPath(import.meta.url), '--site-step', String(index), work, sha], { env, timeout: 1860000, maxBuffer: 4 * 1048576 });
  const lines = stdout.trimEnd().split('\n');
  const result = lines.pop();
  if (lines.length) console.log(lines.join('\n'));
  if (!['STEP_OK', 'STEP_FAILED'].includes(result)) throw Error('Missing isolated step result');
  return result === 'STEP_OK';
}

/**
 * The model store (publish-models.py) takes a whole set. When a run changes one of the simulator's files, the others go
 * into the release with it, as they were seeded; without attackers.json the set cannot be published.
 */
export function wholeModelSet(files, data) {
  if (![...files].some((file) => file.startsWith('shot/'))) return [...files];
  const set = SITE_DATA.flatMap((step) => step.outputs).filter((file) => file.startsWith('shot/') && existsSync(path.join(data, file)));
  return [...new Set([...files, ...set])];
}

/**
 * Runs SITE_DATA on copies of the live release's data (`current`) in the work folder, where the
 * new snapshot already is. Returns the outputs and asset folders of the steps that passed.
 */
export async function buildSiteData(work, current, sha, steps = SITE_DATA, { keepMapImages = false } = {}) {
  const data = path.join(work, 'Data');
  if (existsSync(path.join(current, 'shot/.wtwiki-model-set')) && steps.some(step => step.outputs.some(file => file.startsWith('shot/'))))
    await run('/usr/bin/python3', ['-I', '/usr/local/libexec/wtwiki-models/publish-models.py', 'seed', current, data]);
  for (const entry of await fs.readdir(current))
    if (entry.endsWith('.json')) await fs.copyFile(path.join(current, entry), path.join(data, entry));
  for (const file of new Set(steps.flatMap((s) => s.outputs)))
    if (file.includes('/') && existsSync(path.join(current, file))) {
      await fs.mkdir(path.dirname(path.join(data, file)), { recursive: true });
      await fs.copyFile(path.join(current, file), path.join(data, file));
    }
  const env = { ...process.env, GAME_FIRST: '1', DATAMINE_COMMIT: sha, MISSILE_COMMIT: sha, MAP_IMAGE_ROOT: current,
    MAP_CANVAS_MODULE: process.env.MAP_CANVAS_MODULE || path.join(TOOLS, '../node_modules/@napi-rs/canvas/index.js'),
    MAP_TEXTURE_CACHE: process.env.MAP_TEXTURE_CACHE || path.join(WORK, 'map-textures'),
    SHOT_MODEL_CACHE: process.env.SHOT_MODEL_CACHE || path.join(WORK, 'shot-models') };
  if (keepMapImages) env.MAP_IMAGES_KEEP = '1';
  const files = new Set(), assets = new Set(), skipped = [];
  for (const step of steps) {
    log(`starting ${step.script}`);
    if (await runIsolatedStep(work, step, sha, env)) {
      for (const file of step.outputs) files.add(file);
      for (const dir of step.assets ?? []) assets.add(dir);
    } else if (step.optional) {
      // The live release keeps every file this step writes (also what earlier steps wrote to them, e.g.
      // maps/ground.json without its images), so nothing half-built is published.
      for (const file of step.outputs) files.delete(file);
      for (const dir of step.assets ?? []) assets.delete(dir);
      for (const file of step.outputs) {
        const live = path.join(current, file), copy = path.join(work, 'Data', file);
        if (existsSync(live)) { await fs.mkdir(path.dirname(copy), { recursive: true }); await fs.copyFile(live, copy); }
      }
      skipped.push(step.script);
      log(`${step.script} failed; the live ${step.outputs.join(', ')} stay and the update goes on`);
    } else throw Error(`SITE_DATA_FAILED ${step.script}; the entire release remains unpublished`);
  }
  const modelSet = existsSync(path.join(current, 'shot/.wtwiki-model-set'));
  const all = modelSet ? wholeModelSet(files, data) : [...files];
  // What only completes the set is the live release's own; its game version may be older (writeSyncManifest).
  return { files: all, assets: [...assets], skipped, kept: all.filter((file) => !files.has(file)) };
}

/**
 * Puts what buildSiteData built into a release folder; new asset files are added, existing ones
 * kept. When a vehicle detail source changed the detail bundles are rebuilt, keeping the previous
 * revisions so pages opened before the switch still load.
 */
export async function installSiteData(work, release, { files, assets }) {
  const mapFiles = ['maps/ground.json', 'maps/air-sim.json', 'maps/air-replay.json'];
  const mapsChanged = mapFiles.some(file => files.includes(file));
  const oldMapImages = mapsChanged ? (await Promise.all(mapFiles.map(async file =>
    existsSync(path.join(release, file)) ? mapImageUrls(await readJson(path.join(release, file))) : []))).flat() : [];
  const customIndex = path.join(release, 'custom-loadouts/index.json');
  const previousCustom = files.includes('custom-loadouts/index.json') && existsSync(customIndex) ? await readJson(customIndex) : null;
  for (const file of files) {
    const target = path.join(release, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.copyFile(path.join(work, 'Data', file), `${target}.tmp`);
    await fs.rename(`${target}.tmp`, target);
    await refreshCompressed(target);
  }
  for (const dir of assets) {
    const source = path.join(work, 'Data', dir);
    if (!existsSync(source)) continue;
    await fs.mkdir(path.join(release, dir), { recursive: true });
    for (const entry of await fs.readdir(source, { withFileTypes: true }))
      if (entry.isFile() && !existsSync(path.join(release, dir, entry.name))) await fs.copyFile(path.join(source, entry.name), path.join(release, dir, entry.name));
  }
  if (files.includes('custom-loadouts/index.json'))
    await pruneCustomLoadouts(path.dirname(customIndex), [previousCustom, await readJson(customIndex)]);
  if (mapsChanged) {
    const keep = new Set([...oldMapImages, ...(await Promise.all(mapFiles.map(async file =>
      existsSync(path.join(release, file)) ? mapImageUrls(await readJson(path.join(release, file))) : []))).flat()]);
    for (const dir of ['maps/ground', 'maps/air']) {
      const folder = path.join(release, dir);
      if (!existsSync(folder)) continue;
      const canonical = await fs.realpath(folder);
      if (canonical !== path.join(await fs.realpath(release), dir) || (await fs.lstat(folder)).isSymbolicLink()) throw Error('Unsafe map image directory');
      for (const entry of await fs.readdir(folder, { withFileTypes: true })) {
        if (!entry.isFile() || !/^(?:[\w-]+\.webp|[\w-]+-objects-[a-f0-9]{16}\.json)$/.test(entry.name) || keep.has(`/${dir}/${entry.name}`)) continue;
        await fs.unlink(path.join(folder, entry.name));
      }
    }
  }
  if (!files.some((file) => Object.values(detailSources).includes(file))) return null;
  const details = path.join(release, 'vehicle-details');
  const old = existsSync(`${details}/index.json`) ? await readJson(`${details}/index.json`) : { tabs: {} };
  const manifest = await prepareVehicleDetails(release);
  await refreshCompressed(`${details}/index.json`);
  const keep = new Set([...Object.entries(old.tabs), ...Object.entries(manifest.tabs)].map(([tab, revision]) => `${tab}-${revision}`));
  for (const entry of await fs.readdir(details))
    if (/^[a-z]+-[0-9a-f]{16}$/.test(entry) && !keep.has(entry)) await fs.rm(path.join(details, entry), { recursive: true, force: true });
  return manifest;
}

export function mapImageUrls(value) {
  if (typeof value === 'string') return /^\/maps\/(?:ground|air)\/(?:[\w-]+\.webp|[\w-]+-objects-[a-f0-9]{16}\.json)$/.test(value) ? [value] : [];
  if (!value || typeof value !== 'object') return [];
  return Object.values(value).flatMap(mapImageUrls);
}

async function getText(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'WTWIKI-datamine-update', Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error(`${response.status} ${url}`);
  return response.text();
}
const readJson = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));
/** Every /datamine/… path an index refers to. */
function referenced(value, out = new Set()) {
  if (typeof value === 'string') {
    if (value.startsWith('/datamine/')) out.add(value);
  } else if (Array.isArray(value)) for (const v of value) referenced(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) referenced(v, out);
  return out;
}

/** A clean work folder for one commit with the update scripts and the folders they write to. */
async function workFolder(sha) {
  const work = path.join(WORK, `run-${sha}`);
  if (!work.startsWith(WORK + path.sep)) throw Error('BAD_WORK_DIR');
  // Folders of earlier runs that stopped (a failed check keeps its folder for inspection until then).
  await fs.mkdir(WORK, { recursive: true });
  // A failed attempt may reuse immutable downloads for this exact commit. Recreate all
  // generated data and scripts; official Wiki pages are fetched again rather than cached forever.
  const cache = path.join(WORK, `retry-cache-${sha}`);
  await fs.rm(cache, { recursive: true, force: true });
  if (existsSync(path.join(work, 'artifacts'))) await fs.rename(path.join(work, 'artifacts'), cache);
  for (const entry of await fs.readdir(WORK))
    if (/^run-[0-9a-f]{40}$/.test(entry) || (/^retry-cache-[0-9a-f]{40}$/.test(entry) && entry !== path.basename(cache)))
      await fs.rm(path.join(WORK, entry), { recursive: true, force: true });
  await fs.mkdir(path.join(work, 'tools'), { recursive: true });
  if (existsSync(cache)) {
    await fs.rm(path.join(cache, 'wiki-units'), { recursive: true, force: true });
    await fs.rename(cache, path.join(work, 'artifacts'));
  }
  for (const script of SCRIPTS) await fs.copyFile(path.join(TOOLS, script), path.join(work, 'tools', script));
  // The name tables read the site's own strings; on the server they lie beside the tools.
  for (const code of ['zh-TW', ...NAME_LANGUAGES]) {
    const strings = ['.', '../src/shared'].map((dir) => path.join(TOOLS, dir, `site-messages.${code}.json`)).find((file) => existsSync(file));
    if (strings) await fs.copyFile(strings, path.join(work, `tools/site-messages.${code}.json`));
  }
  return work;
}

/**
 * Publishes a copy of the live release (reflinks where the file system has them) after `fill`
 * changed it, with an atomic switch of `current`.
 */
async function publish(current, label, fill) {
  // Named by the CET day (the site's day, user 2026-11-07).
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date()).filter((p) => p.type !== 'literal').map((p) => p.value).join('');
  let name = `${day}-${label}`;
  for (let n = 2; existsSync(`${ROOT}/releases/${name}`); n++) name = `${day}-${label}-${n}`;
  const release = `${ROOT}/releases/${name}`, partial = `${release}.partial`;
  await fs.rm(partial, { recursive: true, force: true });
  await run('cp', ['-a', '--reflink=auto', current, partial]);
  await fill(partial);
  if (existsSync(path.join(current, 'shot/.wtwiki-model-set')))
    await run('/usr/bin/python3', ['-I', '/usr/local/libexec/wtwiki-models/publish-models.py', 'publish', partial], { timeout: 3600000 });
  if (existsSync(path.join(current, '.wtwiki-vehicle-data')))
    await run('/usr/bin/python3', ['-I', '/usr/local/libexec/wtwiki-models/publish-vehicle-data.py', partial], { timeout: 3600000 });
  await fs.rename(partial, release);
  if ((await fs.realpath(`${ROOT}/current`)) !== current) throw Error('CURRENT_CHANGED (a deploy happened meanwhile); the new release is left unpublished');
  await fs.rm(`${ROOT}/current.tmp`, { force: true });
  await fs.symlink(release, `${ROOT}/current.tmp`);
  await fs.rename(`${ROOT}/current.tmp`, `${ROOT}/current`);
  try {
    // Ask the site's own virtual host, including its compressed-data route. Since the move to 34 (2026-12-07)
    // public traffic comes through the Cloudflare tunnel to the main nginx at 127.0.0.1:11444 (port 443 on
    // this host is not the site), so the old https://…:443 check timed out and rolled every update back.
    const origin = process.env.SITE_ORIGIN || 'http://127.0.0.1:11444';
    for (const file of ['game-data-sync.json', 'vehicle-details/index.json', 'datamine/vehicles/index.json']) {
      const { stdout } = await run('curl', ['--fail', '--silent', '--show-error', '--compressed', '--max-time', '30',
        '-H', 'Host: wtwiki.pw', `${origin}/${file}?sync=${Date.now()}`], { maxBuffer: 32 * 1048576 });
      if (sha256(Buffer.from(stdout)) !== sha256(await fs.readFile(path.join(release, file)))) throw Error(`HTTPS verification mismatch: ${file}`);
    }
  } catch (error) {
    if (await fs.realpath(`${ROOT}/current`) === release) {
      await fs.symlink(current, `${ROOT}/current.tmp`);
      await fs.rename(`${ROOT}/current.tmp`, `${ROOT}/current`);
    }
    if (await fs.realpath(`${ROOT}/current`) === current) await fs.rm(release, { recursive: true, force: true });
    throw Error(`Publication rolled back: ${error.message}`);
  }
  log('verified HTTPS; removed old releases:', (await pruneReleases(ROOT, release, current)).join(', ') || 'none');
  return name;
}

// Both endpoints can change independently during a game rollout. Compare them
// before the build; the map step still verifies the pack it uses.
export async function matchingMapTextureSource(version, fetcher = fetch) {
  const launcher = await getOfficialGameVersion({ fetcher });
  if (launcher !== version) {
    log(`map pictures wait for matching versions: game data ${version}, launcher ${launcher}`);
    return null;
  }
  const source = await probeMapTexturePack({ fetcher });
  if (source.version !== version) {
    log(`map pictures wait for matching versions: game data ${version}, map manifest ${source.version}`);
    return null;
  }
  return source;
}

/** SITE_DATA_ONLY=1: rebuild the site data from the snapshot the live release already has. */
async function siteDataOnly(current, old) {
  const { commit: sha, version } = old.vehicles;
  if (KINDS.some((kind) => old[kind].commit !== sha)) throw Error('MIXED_SNAPSHOTS');
  // SITE_DATA_STEPS=a.mjs,b.mjs: only these steps (in their usual order), the rest stays as it is.
  const only = process.env.SITE_DATA_STEPS?.split(',').map((s) => s.trim()).filter(Boolean);
  const steps = only ? SITE_DATA.filter((s) => only.includes(s.script)) : SITE_DATA;
  if (only && steps.length !== only.length) throw Error(`UNKNOWN_STEP ${only.filter((s) => !SITE_DATA.some((d) => d.script === s)).join(',')}`);
  const keepMapImages = steps.some(step => step.script === 'build-ground-map-images.mjs') && !await matchingMapTextureSource(version);
  const work = await workFolder(sha);
  // The steps only read the snapshot.
  await fs.mkdir(path.join(work, 'Data'), { recursive: true });
  await fs.symlink(path.join(current, 'datamine'), path.join(work, 'Data/datamine'));
  const site = await buildSiteData(work, current, sha, steps, { keepMapImages });
  if (process.env.DRY_RUN) {
    log(`dry run: site data ${site.files.join(', ') || 'unchanged'}, not published (${work})`);
    return 'DRY_RUN';
  }
  if (!site.files.length) {
    await fs.rm(work, { recursive: true, force: true });
    log('site data: every step failed, nothing published');
    return 'UNCHANGED';
  }
  if (only) throw Error('Partial site builds are diagnostic only; use DRY_RUN=1 or publish the full dataset');
  const name = await publish(current, `site-data-${version}`, async (partial) => {
    await installSiteData(work, partial, site);
    await writeSyncManifest(partial, { commit: sha, version, files: site.files, steps: steps.map(s => s.script), kept: site.kept });
  });
  await fs.rm(work, { recursive: true, force: true });
  log(`published ${name}: site data ${site.files.join(', ')} from datamine ${version} (${sha.slice(0, 8)})`);
  return 'PUBLISHED';
}

export async function main() {
  const current = await fs.realpath(`${ROOT}/current`);
  const old = Object.fromEntries(await Promise.all(KINDS.map(async (k) => [k, await readJson(`${current}/datamine/${k}/index.json`)])));
  if (process.env.SITE_DATA_ONLY) return siteDataOnly(current, old);
  const head = JSON.parse(await getText(`https://api.github.com/repos/${REPO}/commits/master`));
  const sha = head?.sha;
  if (!/^[0-9a-f]{40}$/.test(sha ?? '')) throw Error('UNEXPECTED_COMMIT');
  const version = (await getText(`https://raw.githubusercontent.com/${REPO}/${sha}/version`)).trim();
  if (!/^\d+(\.\d+){1,4}$/.test(version)) throw Error(`UNEXPECTED_VERSION ${version.slice(0, 40)}`);
  const manifest = await readJson(`${current}/game-data-sync.json`).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
  if (!needsUpdate(Object.values(old), sha, manifest, Boolean(process.env.FORCE))) {
    // Map textures can be republished independently of mission-file commits.
    // Wait for matching mission data if the official client is already a newer version.
    const source = await matchingMapTextureSource(version);
    if (!source) return 'WAITING_FOR_MAP_VERSION';
    const images = await readJson(path.join(current, 'maps/images.json')).catch(error => {
      if (error.code === 'ENOENT') return null; throw error;
    });
    if (images?.source?.fingerprint !== source.fingerprint || images?.commit !== sha) {
      const work = await workFolder(sha);
      await fs.mkdir(path.join(work, 'Data'), { recursive: true });
      await fs.symlink(path.join(current, 'datamine'), path.join(work, 'Data/datamine'));
      // After a time without the launcher's version the models of new vehicles are due as well.
      const steps = SITE_DATA.filter(step => ['update-ground-maps.mjs', 'update-air-sim-maps.mjs', 'build-ground-map-images.mjs',
        ...(images?.source?.kept ? ['sync-shot-models.mjs', 'sync-round-models.mjs', 'sync-xray-models.mjs'] : [])].includes(step.script));
      const site = await buildSiteData(work, current, sha, steps);
      if (site.skipped.includes('build-ground-map-images.mjs')) throw Error(`MAP_IMAGES_FAILED ${site.skipped.join(', ')}; nothing published`);
      if (process.env.DRY_RUN) return 'DRY_RUN';
      const name = await publish(current, `map-textures-${version}`, async partial => {
        await installSiteData(work, partial, site);
        await writeSyncManifest(partial, { commit: sha, version,
          files: [...new Set([...Object.keys(manifest.outputs), ...site.files])],
          steps: [...new Set([...manifest.steps, ...steps.map(step => step.script)])],
          // Still older after a run in which their step was skipped again.
          kept: [...new Set([...site.kept, ...(manifest.kept ?? []).filter(file => !site.files.includes(file))])] });
      });
      await fs.rm(work, { recursive: true, force: true });
      log(`published ${name}: official map textures${images?.source?.kept ? ' and vehicle models' : ''} changed`);
      return 'PUBLISHED';
    }
    log(`up to date: site ${old.ammunition.version} (${old.ammunition.commit.slice(0, 8)}), datamine ${version} (${sha.slice(0, 8)})`);
    return 'UP_TO_DATE';
  }
  if (KINDS.every(kind => old[kind].commit === sha)) return siteDataOnly(current, old);
  if (process.env.SKIP_SITE_DATA) throw Error('SKIP_SITE_DATA cannot publish a mixed game-data version');
  const delay = process.env.FORCE ? 0 : updateDelay(manifest, version);
  if (delay) {
    log(`new datamine ${version} (${sha.slice(0, 8)}); the last rebuild is recent, next one in ${Math.ceil(delay / 60000)} min`);
    return 'WAITING_FOR_INTERVAL';
  }
  const keepMapImages = !await matchingMapTextureSource(version);
  if (keepMapImages) log('the maps keep their pictures until the launcher has this version');
  log(`new datamine ${version} (${sha.slice(0, 8)}); site has ${old.ammunition.version}`);

  const work = await workFolder(sha);
  for (const kind of KINDS) await fs.mkdir(path.join(work, 'Data/datamine', kind), { recursive: true });
  // The ammunition script reads its default commit here; DATAMINE_COMMIT overrides it.
  await fs.writeFile(path.join(work, 'Data/air-to-air-ballistics.json'), JSON.stringify({ commit: sha }));
  const env = { ...process.env, DATAMINE_COMMIT: sha };
  for (const script of ['update-datamine-ammunition.mjs', 'update-datamine-vehicles.mjs']) {
    log(`running ${script}`);
    const { stdout } = await run(process.execPath, [path.join('tools', script)], { cwd: work, env, timeout: 3600000, maxBuffer: 64 * 1048576 });
    log(stdout.trim().split('\n').at(-1));
  }

  // Checks: right commit, about as many records and files as before, every referenced file there.
  for (const kind of KINDS) {
    const index = await readJson(path.join(work, 'Data/datamine', kind, 'index.json'));
    if (index.commit !== sha) throw Error(`${kind}: index commit ${index.commit}`);
    if (index.entries.length < old[kind].entries.length * MIN_SHARE || index.fileCount < old[kind].fileCount * MIN_SHARE)
      throw Error(`${kind}: ${index.entries.length} records / ${index.fileCount} files, was ${old[kind].entries.length} / ${old[kind].fileCount}`);
    const missing = [...referenced(index.entries)].filter((url) => !existsSync(path.join(work, 'Data', url)));
    if (missing.length) throw Error(`${kind}: ${missing.length} referenced files missing, e.g. ${missing[0]}`);
    log(`${kind}: ${index.entries.length} records, ${index.fileCount} files (was ${old[kind].entries.length}, ${old[kind].fileCount})`);
  }
  const site = process.env.SKIP_SITE_DATA ? { files: [], assets: [], kept: [] } : await buildSiteData(work, current, sha, SITE_DATA, { keepMapImages });
  if (process.env.DRY_RUN) {
    log(`dry run: checks passed, site data ${site.files.join(', ') || 'unchanged'}, not published (${work})`);
    return 'DRY_RUN';
  }

  // The new snapshot folders and indexes; older snapshots are dropped except the one being
  // replaced, so pages opened before the switch can still load details.
  const name = await publish(current, `datamine-${version}`, async (partial) => {
    for (const kind of KINDS) {
      const dir = `${partial}/datamine/${kind}`;
      await run('cp', ['-a', path.join(work, 'Data/datamine', kind, sha), `${dir}/${sha}`]);
      await fs.copyFile(path.join(work, 'Data/datamine', kind, 'index.json'), `${dir}/index.json.tmp`);
      await fs.rename(`${dir}/index.json.tmp`, `${dir}/index.json`);
      await refreshCompressed(`${dir}/index.json`);
      for (const entry of await fs.readdir(dir))
        if (/^[0-9a-f]{40}$/.test(entry) && entry !== sha && entry !== old[kind].commit) await fs.rm(`${dir}/${entry}`, { recursive: true, force: true });
    }
    await installSiteData(work, partial, site);
    await writeSyncManifest(partial, { commit: sha, version, files: [...site.files, ...KINDS.map(kind => `datamine/${kind}/index.json`)], steps: SITE_DATA.map(s => s.script), kept: site.kept });
  });
  await fs.rm(work, { recursive: true, force: true });
  log(`published ${name}: datamine ${version} (${sha.slice(0, 8)}), site data: ${site.files.join(', ') || 'unchanged'}`);
  return 'PUBLISHED';
}

async function trackedMain() {
  await fs.mkdir(WORK, { recursive: true });
  const started_at = new Date().toISOString();
  const record = async fields => {
    await fs.writeFile(path.join(WORK, 'status.json.tmp'), JSON.stringify({ started_at, checked_at: new Date().toISOString(), ...fields }, null, 2) + '\n');
    await fs.rename(path.join(WORK, 'status.json.tmp'), path.join(WORK, 'status.json'));
  };
  await record({ status: 'running' });
  try {
    const result = await main();
    await record({ status: result.toLowerCase(), release: await fs.realpath(`${ROOT}/current`) });
  } catch (error) {
    await record({ status: 'failed', error: error.message, release: await fs.realpath(`${ROOT}/current`).catch(() => null) });
    throw error;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]))
  (process.argv[2] === '--site-step'
    ? (async () => {
        const step = SITE_DATA[Number(process.argv[3])];
        if (!step) throw Error('Unknown isolated step');
        console.log(await runStep(process.argv[4], step, process.argv[5]) ? 'STEP_OK' : 'STEP_FAILED');
      })()
    : trackedMain()).catch((error) => {
    log(`failed: ${error.message}`);
    process.exitCode = 1;
  });
