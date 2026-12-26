// Ammunition, missile lists, carriers and overloads built from the game files (2026-12-24).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mountedWeapons, presetWeapons, researchedWeapons } from '../tools/update-ground-ammunition.mjs';
import { firedBy } from '../tools/build-weapon-usage.mjs';
import { projectileBlocks } from '../tools/datamine-ammunition.mjs';
import { boostedBomb, missileCategory, uniqueMissiles, weaponNames } from '../tools/missile-catalog.mjs';
import { treeShipWeapons } from '../tools/update-missile-ballistics.mjs';
import { buildMissileOverload, commandGuided, requestedOverload } from '../tools/build-missile-overload.mjs';

const torpedo = 'gamedata/weapons/torpedoes/uk_533mm_21in_mk4_torpedo.blk', charge = 'gamedata/weapons/bombguns/depth_charge_mk_vii.blk';
const file = (blk) => `aces.vromfs.bin_u/${blk}x`;

test('a ship shows each store of its presets once, as the preset with most of it carries it', () => {
  const tubes = [{ blk: torpedo, bullets: 4, triggerGroup: 'torpedoes' }, { blk: torpedo.toUpperCase().replace('.BLK', '.blk'), bullets: [4, 2], triggerGroup: 'torpedoes' }];
  const stores = presetWeapons([undefined, tubes, [...tubes, { blk: charge, bullets: 1 }], { blk: charge, bullets: 8 },
    [{ blk: 'gamedata/weapons/dummy_weapon.blk' }, { blk: torpedo, dummy: true }, { blk: 'gamedata/weapons/bombguns/bomb_mark36_srboc_launcher.blk', bullets: 6 }]]);
  assert.deepEqual(stores.map(({ file: path, count, bullets }) => [path, count, bullets]), [[file(torpedo), 2, 8], [file(charge), 1, 8]]);
  // Weapons the unit file lists itself are not repeated.
  assert.deepEqual(presetWeapons([tubes], [file(torpedo)]), []);
});

test('weapons brought by a modification join the card; the one they replace stays usable and follows', () => {
  const list = (...weapons) => mountedWeapons(weapons.map(([name, triggerGroup, bullets]) => ({ blk: `gamedata/weapons/${name}.blk`, triggerGroup, bullets })));
  const names = (weapons) => weapons.map((w) => `${w.file.split('/').at(-1).slice(0, -5)}${w.beside ? ' beside' : ''} ${w.bullets}`);
  const stock = list(['73mm', undefined, 40], ['pkt', 'coaxial', 2000], ['9m14', 'special', 4], ['smoke', 'smoke', 6]);
  assert.deepEqual(names(stock), ['73mm 40', 'pkt 2000', '9m14 4']);
  assert.deepEqual(names(researchedWeapons(stock, [{ optional: false, weapons: list(['73mm', undefined, 40], ['pkt', 'coaxial', 2400], ['9m113', 'special', 4]) }])),
    ['73mm 40', 'pkt 2400', '9m113 4', '9m14 beside 4']);
  // An armament the player chooses comes after the stock one; a weapon without a counterpart at the end.
  assert.deepEqual(names(researchedWeapons(stock, [{ optional: true, weapons: list(['40mm', undefined, 100], ['pkt', 'coaxial', 2000], ['9m14', 'special', 4], ['hydra', 'secondary', 19]) }])),
    ['73mm 40', '40mm beside 100', 'pkt 2000', '9m14 4', 'hydra 19']);
  assert.deepEqual(researchedWeapons(stock, []), stock);
});

test('naval mines (mass, no calibre) are projectiles of the ammunition index', () => {
  assert.equal(projectileBlocks({ bombGun: true, bomb: { mass: 1100, explosiveMass: 300, bombType: 'he_bomb' } }).length, 1);
  assert.equal(projectileBlocks({ bomb: { sound: 'x' } }).length, 0);
});

test('a round counts only for vehicles with its ammunition item', () => {
  const uses = [[['bullet'], 'default'], [['100mm_ussr_ATGM', 'bullet'], '9M117'], [['100mm_HE', 'bullet', 0], 'HE']];
  assert.deepEqual(firedBy(uses, new Set(['100mm_he'])), ['default', 'HE']);
  assert.deepEqual(firedBy(uses, new Set(['100mm_ussr_atgm', '100mm_he']), true), ['9M117', 'HE']);
  // A hidden default round is still the only one of a gun without items.
  assert.deepEqual(firedBy(uses, new Set(), true), ['default']);
});

test('every guided weapon of the aircraft folder is listed, tank launchers and event copies are not', () => {
  const guided = { guidance: {} };
  for (const name of ['su_kh_59mk2', 'su_kh_69_cluster', 'ch_gb6a_penetration', 'su_9m14m', 'swd_rb55b', 'us_agm_65d', 'a_missile_of_tomorrow'])
    assert.equal(missileCategory(`${name}.blkx`, guided), 'air-to-ground', name);
  assert.equal(missileCategory('us_starstreak.blkx', { ...guided, bulletType: 'sam_tank' }), 'air-to-air');
  for (const name of ['su_9m133_kornet', 'cn_hj_9', '130mm_9m120_rocket_launcher', 'jp_ki_148_i_go_1b_event', 'fr_mm_38_exocet'])
    assert.equal(missileCategory(`${name}.blkx`, guided), null, name);
  assert.equal(missileCategory('us_hydra_70.blkx', { mass: 10 }), null);
  assert.equal(boostedBomb({ ...guided, force: 1670 }), true);
  assert.equal(boostedBomb({ ...guided, propulsion1: {} }), true);
  assert.equal(boostedBomb(guided), false);
  assert.equal(boostedBomb(undefined), false);
});

test('rack variants belong to the record with the same motor, and warheads get Chinese names', () => {
  const missile = (name, rocket = {}) => ({ id: 'spike_er', name, file: `${name}.blkx`, rocket: { mass: 34, caliber: 0.17, ...rocket } });
  const records = uniqueMissiles([missile('spike_er'), missile('spike_er_default'), missile('spike_nlos', { mass: 50 }), missile('spike_nlos_wo_mitl', { mass: 50 })]);
  assert.deepEqual(records.map((m) => [m.file, m.files ?? []]), [['spike_er.blkx', ['spike_er_default.blkx']], ['spike_nlos_wo_mitl.blkx', ['spike_nlos.blkx']]]);
  const locales = new Map([['weapons/su_kh_69', { en: 'Kh-69 penetrating warhead missile', zh: 'Kh-69 penetrating warhead missile' }]]);
  assert.equal(weaponNames(locales, 'su_kh_69.blkx', 'su_kh_69').nameZh, 'Kh-69 侵彻弹头');
});

async function folder(files) {
  const root = await mkdtemp(join(tmpdir(), 'ammunition-sync-'));
  for (const [name, value] of Object.entries(files)) {
    await mkdir(join(root, name, '..'), { recursive: true });
    await writeFile(join(root, name), JSON.stringify(value));
  }
  return root;
}

test('only launchers of tree ships count, from the snapshot of the same commit', async () => {
  const root = await folder({ 'datamine/vehicles/index.json': { commit: 'c', entries: [{ id: 'ship', detailUrl: '/ship.json' }, { id: 'ai', detailUrl: '/ai.json' }] },
    'usa-ship.json': { vehicles: [{ unit_id: 'ship' }] }, 'usa-ground.json': { vehicles: [{ unit_id: 'ai' }] },
    'ship.json': { commonWeapons: { Weapon: { blk: 'gameData/weapons/navalModels_weapons/Rocket_Mk13_naval.blk' } } }, 'ai.json': { blk: 'gamedata/weapons/navalmodels_weapons/rocket_hhq9.blk' } });
  try {
    assert.deepEqual([...(await treeShipWeapons('c', root))], ['rocket_mk13_naval.blkx']);
    assert.equal(await treeShipWeapons('other', root), null);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('carriers include the aircraft of every rack variant and of files with the same projectile', async () => {
  const path = (name) => `aces.vromfs.bin_u/gamedata/weapons/rocketguns/${name}.blkx`;
  const root = await folder({
    'index.json': { entries: [{ id: 'a-0', file: path('aim_120'), usedBy: [{ id: 'a-0', file: path('aim_120') }] },
      { id: 'b-0', file: path('aim_120_ejection'), usedBy: [{ id: 'b-0', file: path('aim_120_ejection') }, { id: 'c-0', file: path('aim_120_same') }] }] },
    'weapon-usage.json': { version: '1', commit: 'c', weapons: { 'a-0': { vehicles: ['f_16'] }, 'b-0': { vehicles: ['f_15', 'f_16'] } } },
    'catalog.json': { missiles: [{ file: 'aim_120.blkx', files: ['aim_120_ejection.blkx'] }, { file: 'other.blkx' }] } });
  try {
    execFileSync(process.execPath, ['tools/build-missile-carriers.mjs', ...['index.json', 'weapon-usage.json', 'out.json', 'catalog.json'].map((name) => join(root, name))]);
    assert.deepEqual(JSON.parse(await readFile(join(root, 'out.json'), 'utf8')).missiles, { 'aim_120.blkx': ['f_15', 'f_16'], 'other.blkx': [] });
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('overloads of command-guided missiles come from their autopilot and airframe limit', async () => {
  const rb70 = { guidanceType: 'saclos', loadFactorMax: 17, guidance: { lineOfSightAutopilot: { accelControl: { reqAccelMax: 15 } } } };
  assert.equal(requestedOverload(rb70), 15);
  assert.equal(requestedOverload({}), undefined);
  assert.equal(commandGuided({ guidanceType: 'optical' }), false);
  const entry = (id, nameEn, group = 'ground') => ({ id, nameEn, group, bulletName: id, file: `w/${id}.blkx`, path: ['bullet'], detailUrl: `/${id}.json` });
  const root = await folder({ 'datamine/ammunition/index.json': { repository: 'r', commit: 'c', version: '1', entries: [entry('rb70', 'RB 70 Mk.2'), entry('unused', 'Unused'), entry('stinger', 'FIM-92E')] },
    'weapon-usage.json': { commit: 'c', weapons: { rb70: { vehicles: ['x'] }, stinger: { vehicles: ['x'] } } },
    'rb70.json': { bullet: { rocket: rb70 } }, 'unused.json': { bullet: { rocket: rb70 } }, 'stinger.json': { bullet: { rocket: { guidanceType: 'optical', loadFactorMax: 13 } } } });
  try {
    const table = await buildMissileOverload(root);
    assert.deepEqual(table.rounds, { 'RB 70 Mk.2': { overload_g: 15, load_factor_max_g: 17, datamine_name: 'rb70', source_file: 'w/rb70.blkx' } });
    assert.equal(JSON.parse(await readFile(join(root, 'missile-overload.json'), 'utf8')).commit, 'c');
  } finally { await rm(root, { recursive: true, force: true }); }
});
