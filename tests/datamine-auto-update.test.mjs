import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { SCRIPTS, SITE_DATA, buildSiteData, installSiteData, runStep, runIsolatedStep, updateDelay, wholeModelSet } from '../tools/datamine-auto-update.mjs';

const sha = 'a'.repeat(40);
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const write = (file, value) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
};
/** A work folder as the auto update leaves it: scripts and a vehicles snapshot. */
function workFolder(units = {}, scripts = {}) {
  const work = mkdtempSync(join(tmpdir(), 'wt-auto-update-'));
  mkdirSync(join(work, 'tools'));
  copyFileSync('tools/update-vehicle-aps.mjs', join(work, 'tools/update-vehicle-aps.mjs'));
  for (const [name, source] of Object.entries(scripts)) write(join(work, 'tools', name), source);
  const entries = Object.entries(units).map(([id, unit]) => {
    const detailUrl = `/datamine/vehicles/${sha}/${id}.json`;
    write(join(work, 'Data', detailUrl), unit);
    return { id, group: 'tankModels', detailUrl };
  });
  write(join(work, 'Data/datamine/vehicles/index.json'), { repository: 'gszabi99/War-Thunder-Datamine', commit: sha, version: '2.60.0.1', entries });
  return work;
}
// A step script that writes `vehicles` entries (and a commit) into Data/x.json.
const writer = (count, commit = 'process.env.DATAMINE_COMMIT') =>
  `import fs from 'node:fs'; fs.writeFileSync('Data/x.json', JSON.stringify({ commit: ${commit}, vehicles: Object.fromEntries(Array.from({ length: ${count} }, (_, i) => ['v' + i, {}])) })); console.log('wrote ${count}');`;
const trophy = { ActiveProtectionSystem: { model: 'trophy_hv', horAngles: [-180, 180], Left: { mountNode: 'root', shotCount: 3 } } };
const apsStep = SITE_DATA.find((step) => step.script === 'update-vehicle-aps.mjs');

test('every site data step and the modules it imports are copied into the work folder', () => {
  for (const script of SCRIPTS) {
    assert.ok(existsSync(`tools/${script}`), script);
    for (const [, dependency] of readFileSync(`tools/${script}`, 'utf8').matchAll(/(?:from |import\()'\.\/([\w.-]+)'/g))
      assert.ok(SCRIPTS.includes(dependency), `${script} imports ${dependency}`);
  }
  // Pinned scripts follow the snapshot the update passes.
  for (const script of ['update-preset-loadouts.mjs', 'update-fixed-loadouts.mjs', 'update-loadout-names.mjs', 'update-modification-tier-requirements.mjs'])
    assert.match(readFileSync(`tools/${script}`, 'utf8'), /process\.env\.DATAMINE_COMMIT \|\|/, script);
});

test('the checks of every site data step accept the published data', () => {
  for (const step of SITE_DATA)
    for (const file of step.outputs) {
      // The historical fixture predates automatic official texture acquisition.
      if (file === 'maps/images.json' && !existsSync(`Data/${file}`)) {
        assert.equal(step.measure({ images: {} }, file), 0);
        continue;
      }
      const data = json(`Data/${file}`);
      // The checked-in historical fixture predates game-backed parameter cards.
      // Keep the new step strict: old input measures zero, then validate actual
      // generated cards in its dedicated test rather than fabricating metadata.
      if (step.script === 'update-loadout-parameters.mjs' && !data.game_parameters) {
        assert.equal(step.measure(data, file), 0);
        continue;
      }
      const count = step.measure ? step.measure(data, file) : Object.keys(data.vehicles ?? data.missiles ?? data.aircraft ?? data.maps ?? data.targets ?? data.attackers ?? data.names).length;
      assert.ok(count > 0, `${step.script}: ${file}`);
    }
});

test('the APS step rebuilds vehicle-aps.json from the new snapshot', async () => {
  const work = workFolder({ il_merkava_mk_4m: trophy, us_m1a2_abrams: {} });
  try {
    write(join(work, 'Data/vehicle-aps.json'), { commit: 'b'.repeat(40), vehicles: { il_merkava_mk_4m: {} } });
    assert.equal(await runStep(work, apsStep, sha), true);
    const aps = json(join(work, 'Data/vehicle-aps.json'));
    assert.deepEqual([aps.commit, aps.version, Object.keys(aps.vehicles)], [sha, '2.60.0.1', ['il_merkava_mk_4m']]);
    assert.equal(aps.vehicles.il_merkava_mk_4m.modules[0].mount, 'hull');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('a failed, stale or much smaller step puts its files back as they were', async () => {
  const scripts = { 'small.mjs': writer(5), 'stale.mjs': writer(20, `'${'c'.repeat(40)}'`), 'fail.mjs': `${writer(20)} process.exit(1);` };
  const work = workFolder({ il_merkava_mk_4m: trophy }, scripts);
  try {
    const before = JSON.stringify({ commit: 'b'.repeat(40), vehicles: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`old${i}`, {}])) });
    write(join(work, 'Data/x.json'), before);
    const env = { ...process.env, DATAMINE_COMMIT: sha };
    for (const script of Object.keys(scripts)) {
      assert.equal(await runStep(work, { script, outputs: ['x.json'] }, sha, env), false, script);
      assert.equal(readFileSync(join(work, 'Data/x.json'), 'utf8'), before, script);
    }
    // A new file that fails is removed again; a broken snapshot makes the APS script fail.
    write(join(work, 'Data/datamine/vehicles', sha, 'il_merkava_mk_4m.json'), '{');
    assert.equal(await runStep(work, apsStep, sha), false);
    assert.ok(!existsSync(join(work, 'Data/vehicle-aps.json')));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('site data steps run on copies of the live files and later steps keep earlier results', async () => {
  const scripts = {
    'grow.mjs': `import fs from 'node:fs'; const d = JSON.parse(fs.readFileSync('Data/y.json', 'utf8')); d.vehicles.extra = {}; fs.writeFileSync('Data/y.json', JSON.stringify(d));`,
    'break.mjs': `import fs from 'node:fs'; fs.writeFileSync('Data/y.json', '{'); process.exit(1);`,
    'nested.mjs': `import fs from 'node:fs'; fs.writeFileSync('Data/shot/z.json', JSON.stringify({ datamine: process.env.DATAMINE_COMMIT, targets: [1, 2] }));`,
  };
  const work = workFolder({}, scripts);
  const live = mkdtempSync(join(tmpdir(), 'wt-live-'));
  try {
    write(join(live, 'y.json'), { vehicles: { a: {}, b: {} } });
    write(join(live, 'shot/z.json'), { datamine: 'b'.repeat(40), targets: [1] });
    const steps = [{ script: 'grow.mjs', outputs: ['y.json'] }, { script: 'break.mjs', outputs: ['y.json'] }, { script: 'nested.mjs', outputs: ['shot/z.json'], assets: ['icons'] }];
    await assert.rejects(buildSiteData(work, live, sha, steps), /SITE_DATA_FAILED break.mjs/);
    assert.equal(json(join(work, 'Data/shot/z.json')).datamine, 'b'.repeat(40));
    const built = await buildSiteData(work, live, sha, steps.filter(step => step.script !== 'break.mjs'));
    assert.deepEqual(built, { files: ['y.json', 'shot/z.json'], assets: ['icons'], skipped: [], kept: [] });
    assert.deepEqual(Object.keys(json(join(work, 'Data/y.json')).vehicles), ['a', 'b', 'extra']);
    assert.deepEqual(json(join(live, 'y.json')).vehicles, { a: {}, b: {} });
  } finally {
    rmSync(work, { recursive: true, force: true });
    rmSync(live, { recursive: true, force: true });
  }
});

test('installing site data rebuilds the vehicle detail bundles and keeps the previous revision', async () => {
  const work = mkdtempSync(join(tmpdir(), 'wt-work-'));
  const release = mkdtempSync(join(tmpdir(), 'wt-release-'));
  try {
    write(join(release, 'countries.json'), { countries: [{ code: 'usa' }] });
    for (const type of ['ground', 'aviation', 'helicopter']) write(join(release, `usa-${type}.json`), { vehicles: type === 'aviation' ? [{ unit_id: 'f_15a' }] : [] });
    for (const file of ['vehicle-auxiliary-equipment.json', 'vehicle-specifications.json', 'vehicle-ammunition.json', 'aircraft-loadouts.json'])
      write(join(release, file), { vehicles: { f_15a: { old: true } } });
    write(join(release, 'vehicle-details/index.json'), { version: 1, tabs: { loadouts: '1111111111111111' } });
    write(join(release, 'vehicle-details/loadouts-1111111111111111/f_15a.json'), 'null');
    write(join(release, 'vehicle-details/loadouts-2222222222222222/f_15a.json'), 'null');
    write(join(release, 'weapon-icons/kept.png'), 'live');
    write(join(work, 'Data/aircraft-loadouts.json'), { vehicles: { f_15a: { weapons: [] } } });
    write(join(work, 'Data/weapon-icons/kept.png'), 'new');
    write(join(work, 'Data/weapon-icons/added.png'), 'new');
    const manifest = await installSiteData(work, release, { files: ['aircraft-loadouts.json'], assets: ['weapon-icons'] });
    assert.deepEqual(json(join(release, 'aircraft-loadouts.json')), { vehicles: { f_15a: { weapons: [] } } });
    assert.deepEqual(json(join(release, `vehicle-details/loadouts-${manifest.tabs.loadouts}/f_15a.json`)), { weapons: [] });
    assert.deepEqual(json(join(release, 'vehicle-details/index.json')), manifest);
    const revisions = readdirSync(join(release, 'vehicle-details')).filter((entry) => entry.startsWith('loadouts-'));
    assert.deepEqual(revisions.sort(), ['loadouts-1111111111111111', `loadouts-${manifest.tabs.loadouts}`].sort());
    assert.deepEqual(['kept', 'added'].map((name) => readFileSync(join(release, `weapon-icons/${name}.png`), 'utf8')), ['live', 'new']);
    // Data outside the vehicle details leaves the bundles alone.
    write(join(work, 'Data/aircraft-radars.json'), { aircraft: [] });
    assert.equal(await installSiteData(work, release, { files: ['aircraft-radars.json'], assets: [] }), null);
  } finally {
    rmSync(work, { recursive: true, force: true });
    rmSync(release, { recursive: true, force: true });
  }
});

test('custom loadout publication installs the new catalog and retains immutable files for open pages', async () => {
  const work = mkdtempSync(join(tmpdir(), 'wt-custom-work-'));
  const release = mkdtempSync(join(tmpdir(), 'wt-custom-live-'));
  try {
    const oldFile = 'custom-loadouts/f_15e-1111111111111111.json';
    const newFile = 'custom-loadouts/f_15e-2222222222222222.json';
    const index = { version: 1, commit: sha, vehicles: { f_15e: { url: `/${newFile}` } } };
    write(join(release, oldFile), { old: true });
    write(join(release, 'custom-loadouts/f_15e-0000000000000000.json'), { obsolete: true });
    write(join(release, 'custom-loadouts/f_15e-0000000000000000.json.gz'), 'obsolete gzip');
    write(join(release, 'custom-loadouts/manual-notes.json'), { preserved: true });
    write(join(release, 'custom-loadouts/index.json'), { vehicles: { f_15e: { url: `/${oldFile}` } } });
    write(join(work, 'Data/custom-loadouts/index.json'), index);
    write(join(work, 'Data', newFile), { schema: 1, unit_id: 'f_15e', slots: [] });
    await installSiteData(work, release, { files: ['custom-loadouts/index.json'], assets: ['custom-loadouts'] });
    assert.deepEqual(json(join(release, 'custom-loadouts/index.json')), index);
    assert.equal(json(join(release, newFile)).unit_id, 'f_15e');
    assert.deepEqual(json(join(release, oldFile)), { old: true });
    assert.equal(existsSync(join(release, 'custom-loadouts/f_15e-0000000000000000.json')), false);
    assert.equal(existsSync(join(release, 'custom-loadouts/f_15e-0000000000000000.json.gz')), false);
    assert.equal(existsSync(join(release, 'custom-loadouts/manual-notes.json')), true);
  } finally {
    rmSync(work, { recursive: true, force: true });
    rmSync(release, { recursive: true, force: true });
  }
});


test('weapon parameter output checks count real generated rows, not metadata alone', () => {
  const step=SITE_DATA.find(s=>s.script==='update-loadout-parameters.mjs');
  assert.equal(step.measure({vehicles:{a:{weapons:[]}},game_parameters:{weapons:99}}),0);
  assert.equal(step.measure({vehicles:{a:{weapons:[{parameters:[],game_parameter_source:{parameters:[]}}]}}}),0);
  assert.equal(step.measure({vehicles:{a:{weapons:[{game_parameter_source:{parameters:[{label:'Caliber',value:'273 mm'}]}}]}}}),1);
});


test('radar publication measures equipped aircraft rather than empty entries', () => {
  const step = SITE_DATA.find((entry) => entry.script === 'update-aircraft-radars.mjs');
  assert.deepEqual(step.outputs, ['aircraft-radars.json', 'aircraft-radar-details.json']);
  assert.equal(step.measure({ vehicles: { empty: { radars: [] }, equipped: { radars: [{ model: 'Test' }] } } }, 'aircraft-radar-details.json'), 1);
  assert.equal(step.measure({ aircraft: [{ id: 'legacy' }] }, 'aircraft-radars.json'), 1);
});


test('a failed radar extraction rolls both radar datasets back', async () => {
  const work = workFolder({}, { 'broken-radar.mjs': "import fs from 'node:fs'; fs.writeFileSync('Data/aircraft-radars.json', JSON.stringify({aircraft:[{id:'new'}]})); fs.writeFileSync('Data/aircraft-radar-details.json', JSON.stringify({vehicles:{new:{radars:[]}}}));" });
  try {
    const legacy = { aircraft: [{ id: 'old' }] };
    const details = { vehicles: { old: { radars: [{ model: 'Existing' }] } } };
    write(join(work, 'Data/aircraft-radars.json'), legacy);
    write(join(work, 'Data/aircraft-radar-details.json'), details);
    const radar = SITE_DATA.find((step) => step.script === 'update-aircraft-radars.mjs');
    assert.equal(await runStep(work, { ...radar, script: 'broken-radar.mjs' }, sha), false);
    assert.deepEqual(json(join(work, 'Data/aircraft-radars.json')), legacy);
    assert.deepEqual(json(join(work, 'Data/aircraft-radar-details.json')), details);
  } finally { rmSync(work, { recursive: true, force: true }); }
});


test('production steps validate in a separate process and clean disk rollback copies', async () => {
  const work = workFolder({ il_merkava_mk_4m: trophy });
  try {
    write(join(work, 'Data/vehicle-aps.json'), { commit: 'b'.repeat(40), vehicles: { il_merkava_mk_4m: {} } });
    assert.equal(await runIsolatedStep(work, apsStep, sha, { ...process.env, DATAMINE_COMMIT: sha }), true);
    assert.equal(json(join(work, 'Data/vehicle-aps.json')).commit, sha);
    assert.deepEqual(readdirSync(work).filter(x => x.startsWith('.step-backup-')), []);
    write(join(work, 'Data/datamine/vehicles', sha, 'il_merkava_mk_4m.json'), '{');
    const before = readFileSync(join(work, 'Data/vehicle-aps.json'), 'utf8');
    assert.equal(await runIsolatedStep(work, apsStep, sha, { ...process.env, DATAMINE_COMMIT: sha }), false);
    assert.equal(readFileSync(join(work, 'Data/vehicle-aps.json'), 'utf8'), before);
    assert.deepEqual(readdirSync(work).filter(x => x.startsWith('.step-backup-')), []);
  } finally { rmSync(work, { recursive: true, force: true }); }
});


test('a failed rollback retains its disk copy instead of destroying the original', async () => {
  const work = workFolder({}, { 'block-restore.mjs': "import fs from 'node:fs'; fs.rmSync('Data/x.json'); fs.mkdirSync('Data/x.json'); process.exit(1);" });
  try {
    write(join(work, 'Data/x.json'), { vehicles: { original: {} } });
    await assert.rejects(runStep(work, { script: 'block-restore.mjs', outputs: ['x.json'] }, sha));
    const backups = readdirSync(work).filter(x => x.startsWith('.step-backup-'));
    assert.equal(backups.length, 1);
    assert.deepEqual(json(join(work, backups[0], '0')), { vehicles: { original: {} } });
  } finally { rmSync(work, { recursive: true, force: true }); }
});

test('hot patches are rebuilt at most every few hours, a new game update at once', () => {
  const at = Date.parse('2026-12-24T12:00:00Z'), hour = 3600000;
  const manifest = { version: '2.63.0.32', published_at: '2026-12-24T11:00:00Z' };
  assert.equal(updateDelay(manifest, '2.63.0.41', at, 3), 2 * hour);
  assert.equal(updateDelay(manifest, '2.63.0.41', at + 2 * hour, 3), 0);
  assert.equal(updateDelay(manifest, '2.65.0.3', at, 3), 0);
  assert.equal(updateDelay(null, '2.63.0.41', at, 3), 0);
  assert.equal(updateDelay({ version: '2.63.0.32' }, '2.63.0.41', at, 3), 0);
});

test('the map step learns that it has to keep the pictures while the launcher lags behind', async () => {
  const source = "import fs from 'node:fs'; fs.writeFileSync('Data/x.json', JSON.stringify({ commit: process.env.DATAMINE_COMMIT, keep: process.env.MAP_IMAGES_KEEP ?? '', vehicles: { a: {} } })); console.log('ok');";
  for (const keepMapImages of [true, false]) {
    const work = workFolder({}, { 'x.mjs': source }), current = mkdtempSync(join(tmpdir(), 'wt-auto-current-'));
    try {
      write(join(current, 'x.json'), { commit: 'old', vehicles: { a: {} } });
      await buildSiteData(work, current, sha, [{ script: 'x.mjs', outputs: ['x.json'] }], { keepMapImages });
      assert.equal(json(join(work, 'Data/x.json')).keep, keepMapImages ? '1' : '');
    } finally { rmSync(work, { recursive: true, force: true }); rmSync(current, { recursive: true, force: true }); }
  }
});

test('a run that changes one file of the shot simulator publishes the whole model set', () => {
  const data = mkdtempSync(join(tmpdir(), 'wt-model-set-'));
  try {
    for (const file of ['shot/targets.json', 'shot/attackers.json', 'shot/damage-model.json', 'shot/rounds/index.json']) {
      mkdirSync(dirname(join(data, file)), { recursive: true });
      writeFileSync(join(data, file), '{}');
    }
    const files = wholeModelSet(new Set(['maps/ground.json', 'shot/rounds/index.json']), data);
    assert.deepEqual(files, ['maps/ground.json', 'shot/rounds/index.json', 'shot/targets.json', 'shot/attackers.json', 'shot/damage-model.json']);
    assert.deepEqual(wholeModelSet(new Set(['maps/ground.json']), data), ['maps/ground.json']);
  } finally {
    rmSync(data, { recursive: true, force: true });
  }
});
