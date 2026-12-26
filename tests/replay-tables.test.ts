import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
// @ts-expect-error plain JavaScript build script
import { aircraftLaunchers, missileTables, missionNames, nameLaunchers, replayWeaponNames, shortWeaponNames, unitRoles, unitTables } from '../tools/update-replay-tables.mjs';
import { applyReplayTables, replayTablesCommit } from '../src/replays/game-tables';
import { applyReplayWeapons, applyVehicleRoles, createReplayTableFiles, fetchReplayTables } from '../src/self-host/game-tables';
import roles from '../src/replays/unit-roles.json';
import { vehicleCountry, vehicleKind } from '../src/replays/player-profile';
import { targetClass } from '../src/replays/vehicle-statistics';
import { missionLabel } from '../src/replays/mission-label';
import { missileLoadout, missileName } from '../src/replays/missile-loadout';
import classes from '../src/replays/unit-classes.json';

const csv = (...rows: string[][]) => [['<ID|readonly|noverify>', '<English>', '<Chinese>'], ...rows].map((row) => row.map((cell) => `"${cell}"`).join(';')).join('\n');

test('unit classes, nations and roles come from the economy table and the unit tags', () => {
  const { classes, countries } = unitTables({
    economicRankMax: 39, f_35a: { unitClass: 'exp_fighter', country: 'country_usa' },
    event_unit: { unitClass: 'exp_tank', country: 'country_nobody' }, no_class: { country: 'country_japan' },
  });
  assert.deepEqual(classes, { event_unit: 'exp_tank', f_35a: 'exp_fighter' });
  assert.deepEqual(countries, { f_35a: 'usa', no_class: 'japan' });
  assert.deepEqual(unitRoles({
    a_mbt: { type: 'tank', tags: { type_medium_tank: true } }, a_ifv: { type: 'tank', tags: { type_light_tank: true } },
    a_spaa: { type: 'tank', tags: { type_spaa: true, type_light_tank: true } }, ucav_recon_x: { type: 'aircraft' }, a_plane: { type: 'aircraft', tags: {} },
  }), { a_ifv: 'light', a_mbt: 'mbt', a_spaa: 'spaa', ucav_recon_x: 'drone' });
});

test('weapon and mission names keep the ids replays use', () => {
  assert.deepEqual(replayWeaponNames(csv(['weapons/us_aim9l', 'AIM-9L missiles', 'AIM-9L 空对空导弹'], ['weapons/us_aim9l/short', 'AIM-9L', 'AIM-9L'],
    ['120mm_m829a2', 'M829A2', ''])), { 'weapons/us_aim9l': 'AIM-9L 空对空导弹', '120mm_m829a2': 'M829A2' });
  const { labels, modes } = missionNames([csv(['location/poland', 'Poland', '波兰']), csv(['missions/_Dom', '[Domination]', '【战区控制】'], ['missions/_AfD', '[Air Domination]', '【空域控制】'],
    ['a', '[Operation] Ruhr', '【军事行动】鲁尔（南）'], ['b', '[Operation] Ruhr', '【军事行动】鲁尔（北）'])]);
  assert.deepEqual(labels, { poland: '波兰' });
  assert.deepEqual(modes, { '[domination]': '【战区控制】', '[air domination]': '【空域控制】', airDomination: '【空域控制】' });
});

test('launchers follow the station order, and racks take the name of their missile', async () => {
  const model = {
    WeaponSlots: { WeaponSlot: [
      { index: 1, order: 5, WeaponPreset: { name: 'aim', Weapon: { trigger: 'aam', blk: 'gameData/Weapons/us_aim_120b.blk' } } },
      { index: 2, order: 1, WeaponPreset: [{ name: 'rack', Weapon: [{ trigger: 'agm', blk: 'gameData/Weapons/lau_x3.blk' }, { trigger: 'bombs', blk: 'x.blk' }] }] },
    ] },
    commonWeapons: { Weapon: { slot: 2, preset: 'rack' } },
    weapon_presets: { preset: [{ name: 'default', blk: 'gameData/p.blk' }, { name: 'gone', blk: 'gameData/missing.blk' }] },
  };
  const plane = await aircraftLaunchers(model, async (file: string) => (file.endsWith('p.blk') ? { Weapon: { slot: 1, preset: 'aim' } } : null));
  assert.deepEqual(plane, { options: { '1/aim': [5, [[8, 'us_aim_120b']]], '2/rack': [1, [[7, 'lau_x3']]] }, fixed: { default: [[7, 'lau_x3'], [8, 'us_aim_120b']] }, common: ['2/rack'] });
  assert.equal(await aircraftLaunchers({ commonWeapons: { Weapon: { trigger: 'gunner0', blk: 'x.blk' } } }, async () => null), undefined);

  const { names, sensors } = missileTables([{ missiles: [
    { id: 'spike_er', file: 'a/spike_er.blkx', name: 'Spike ER', rocket: { bulletName: 'spike_er', guidanceType: 'optical' } },
    { id: 'spike_nlos', file: 'a/spike_nlos.blkx', name: 'Spike NLOS', rocket: { bulletName: 'spike_er' } }] }]);
  assert.deepEqual(names, { spike_er: 'Spike ER', spike_nlos: 'Spike NLOS' });
  assert.deepEqual(sensors, { 'Spike ER': 'optical', 'Spike NLOS': null });
  const documents: Record<string, unknown> = { 'lau_x3.blk': { container: true, blk: 'w/spike_nlos.blk' }, 'w/spike_nlos.blk': { rocket: {} }, 'kh_69.blk': { rocket: { bulletName: 'su_kh_69' } } };
  await nameLaunchers(names, [['lau_x3', 'lau_x3.blk'], ['kh_69_default', 'kh_69.blk']], async (file: string) => documents[file] ?? null,
    shortWeaponNames(csv(['weapons/su_kh_69/short', 'Kh-69', 'Kh-69'])));
  assert.equal((names as Record<string, string>).lau_x3, 'Spike NLOS');
  assert.equal((names as Record<string, string>).kh_69_default, 'Kh-69');
});

const tables = () => ({ commit: 'f'.repeat(40), classes: { ...classes.units, zz_new_heli: 'exp_helicopter' }, countries: { zz_new_heli: 'sweden' },
  missions: { labels: { 'zz map': '新地图' }, modes: { '[zz]': '【新模式】' } } });

test('newer tables reach the modules that read the built-in ones', () => {
  assert.equal(vehicleKind('zz_new_heli'), 'other');
  assert.equal(applyReplayTables({ ...tables(), classes: { zz_new_heli: 'exp_helicopter' } }), false, 'a cut-off table is refused');
  assert.equal(applyReplayTables(null), false);
  assert.equal(vehicleKind('zz_new_heli'), 'other');
  assert.equal(replayTablesCommit(), '');
  assert.equal(applyReplayTables(tables()), true);
  assert.equal(replayTablesCommit(), 'f'.repeat(40));
  assert.equal(vehicleKind('zz_new_heli'), 'helicopter');
  assert.equal(targetClass('zz_new_heli'), 'helicopter');
  assert.equal(vehicleCountry('zz_new_heli'), 'sweden');
  assert.equal(missionLabel('[ZZ] zz map'), '【新模式】新地图');
  assert.equal(vehicleCountry('us_m1a2_sep2_abrams'), 'usa', 'the rest stays');
});

test('roles of new ground vehicles come from their tree and never change known ones', () => {
  const known = roles.units as Record<string, string>;
  assert.equal(applyVehicleRoles({ vehicles: [{ unit_id: 'zz_new_tank', classification: { icon: 'medium_tank' } }, { unit_id: 'zz_new_aa', classification: { icon: 'spaa' } },
    { unit_id: 'us_m1a2_sep2_abrams', classification: { icon: 'spaa' } }, { unit_id: 'zz_boat', classification: { icon: 'boat' } }] }), true);
  assert.deepEqual([known.zz_new_tank, known.zz_new_aa, known.us_m1a2_sep2_abrams, known.zz_boat], ['mbt', 'spaa', 'mbt', undefined]);
  assert.equal(applyVehicleRoles(null), false);
});

test('newer launchers join the older presets of an aircraft', () => {
  const preset = (name: string) => Uint8Array.from([name.length, ...new TextEncoder().encode(name)]);
  const weapons = (fixed: string) => ({ names: { 'weapons/zz': '新导弹' }, launchers: { names: { zz_missile: 'ZZ-1' }, sensors: { 'ZZ-1': 'radar' },
    aircraft: { zz_plane: { options: { [`1/${fixed}`]: [0, []] }, fixed: { [fixed]: [[8, 'zz_missile']] }, common: [] } } } });
  assert.equal(applyReplayWeapons({ names: { a: 'b' } }), false);
  assert.equal(applyReplayWeapons(weapons('old')), true);
  assert.equal(applyReplayWeapons(weapons('new')), true);
  for (const name of ['old', 'new']) assert.deepEqual(missileLoadout('zz_plane', preset(name))?.[8], ['zz_missile']);
  assert.equal(missileName('zz_missile_default'), 'ZZ-1');
});

test('the server reads a table again only when its file changed, and ignores a broken one', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'wt-replay-tables-'));
  try {
    const refresh = createReplayTableFiles(dir);
    assert.deepEqual(refresh(), []);
    await fs.writeFile(path.join(dir, 'replay-tables.json'), JSON.stringify(tables()));
    assert.deepEqual(refresh(), ['replay-tables.json']);
    assert.deepEqual(refresh(), []);
    await fs.writeFile(path.join(dir, 'replay-tables.json'), '{"commit":');
    assert.deepEqual(refresh(), []);
    await fs.writeFile(path.join(dir, 'replay-tables.json'), JSON.stringify({ ...tables(), commit: 'e'.repeat(40) }));
    assert.deepEqual(refresh(), ['replay-tables.json']);
    assert.equal(replayTablesCommit(), 'e'.repeat(40));
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
  const asked: string[] = [];
  const read = await fetchReplayTables('https://example.test', (async (url: string) => {
    asked.push(url);
    return url.endsWith('/replay-tables.json') ? Response.json(tables()) : new Response('', { status: 404 });
  }) as typeof fetch);
  assert.deepEqual(read, ['replay-tables.json']);
  assert.equal(asked.length, 3);
});
