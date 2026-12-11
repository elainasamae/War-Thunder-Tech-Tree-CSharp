import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { needsGameLoadout, weaponSlotDefinitions, expandWeapons, armamentItems, customLoadoutGrid, gameLoadout, mergeGameLoadout, main } from '../tools/update-preset-loadouts.mjs';
import { TREE_FILES } from '../tools/update-tech-trees.mjs';

const commit = 'a'.repeat(40);
const cannon = { blk: 'gamedata/weapons/cannon_m61.blk', trigger: 'cannon', bullets: 512 };
const missile = { blk: 'gamedata/weapons/rocketguns/aim_test.blk', trigger: 'aam', bullets: 1 };
const docs = {
  'gamedata/weapons/cannon_m61.blk': { bullet: { mass: 0.1 } },
  'gamedata/weapons/rocketguns/aim_test.blk': { rocketGun: true, rocket: { mass: 152 } },
  'gamedata/flightmodels/weaponpresets/test_default.blk': { Weapon: { slot: 0, preset: 'gun' } },
  'gamedata/flightmodels/weaponpresets/test_aam.blk': { Weapon: [{ slot: 1, preset: 'aim' }, { slot: 2, preset: 'aim' }] },
};
const read = async (path) => structuredClone(docs[path.replace(/^aces\.vromfs\.bin_u\//, '').replace(/\.blkx$/, '.blk')]);
const locales = new Map([
  ['weapons/cannon_m61', { en: 'M61A1 cannon', zh: 'M61A1 机炮' }],
  ['weapons/aim_test', { en: 'AIM test', zh: 'AIM 测试' }],
]);
const context = { commit, read, locales };
const model = {
  commonWeapons: { Weapon: { slot: 0, preset: 'gun' } },
  WeaponSlots: { weaponsSlotCount: 15, maxloadMass: 1000, maxDisbalance: 300, WeaponSlot: [
    { index: 0, WeaponPreset: { name: 'gun', Weapon: cannon } },
    { index: 1, tier: 14, WeaponPreset: { name: 'aim', reqModification: 'unlock', Weapon: missile } },
    { index: 2, tier: 0, WeaponPreset: { name: 'aim', reqModification: 'unlock', Weapon: missile } },
  ] },
  weapon_presets: { preset: [
    { name: 'test_default', blk: 'gamedata/flightmodels/weaponpresets/test_default.blk' },
    { name: 'test_aam', blk: 'gamedata/flightmodels/weaponpresets/test_aam.blk' },
  ] },
};

test('modern common armament and preset references are resolved rather than labelled empty', async () => {
  const actual = await gameLoadout('test', model, context);
  assert.deepEqual(actual.fixed_armament, [{ kind: 'gun', id: 'cannon_m61', name: 'M61A1 cannon', name_zh: 'M61A1 机炮', count: 1, ammo: 512 }]);
  assert.equal(actual.presets[0].name, '1 × M61A1 cannon');
  assert.equal(actual.presets[1].name, '2 × AIM test');
  assert.equal(actual.presets[1].items[0].count, 2);
  assert.equal(actual.presets[1].required_mod, 'unlock');
  assert.equal(actual.slot_count, 15);
  assert.deepEqual(actual.weapons[0].available_slots, [1, 15]);
  assert.deepEqual(actual.weapons[0].game_options, [{ slot: 1, option: 'aim', display_slot: 15 }, { slot: 2, option: 'aim', display_slot: 1 }]);
  assert.equal(actual.weapons[0].weight, '152 kg');
  assert.match(actual.preset_source, new RegExp(commit));
});

test('legacy direct guns, containers and ammo overrides retain exact counts', async () => {
  const extra = {
    'aces.vromfs.bin_u/gamedata/weapons/containers/rack.blkx': { container: true, blk: 'gamedata/weapons/containers/pod.blk', bullets: 3 },
    'aces.vromfs.bin_u/gamedata/weapons/containers/pod.blkx': { container: true, blk: missile.blk, bullets: 7 },
  };
  const ctx = { ...context, read: async (path) => extra[path] ?? read(path) };
  const rack = { blk: 'gamedata/weapons/containers/rack.blk', trigger: 'aam' };
  assert.equal((await armamentItems([rack], ctx))[0].count, 21);
  assert.equal((await armamentItems([{ ...rack, bullets: 2 }], ctx))[0].count, 2);
  assert.equal((await armamentItems([cannon, cannon], ctx))[0].ammo, 1024);
  const legacy = await gameLoadout('legacy', { commonWeapons: { Weapon: cannon } }, ctx);
  assert.equal(legacy.slot_count, 0);
  assert.deepEqual(legacy.weapons, []);
  assert.equal(legacy.fixed_armament[0].ammo, 512);
});

test('genuinely empty preset stays empty but missing files and unresolved references fail closed', async () => {
  const basic = { weapon_presets: { preset: { name: 'empty', blk: 'gamedata/flightmodels/weaponpresets/empty.blk' } } };
  const empty = await gameLoadout('test', basic, { ...context, read: async () => ({ Weapon: [] }) });
  assert.equal(empty.presets[0].name, 'Without load');
  await assert.rejects(gameLoadout('test', basic, context), /Missing weapon preset/);
  await assert.rejects(gameLoadout('test', { commonWeapons: { Weapon: { slot: 9, preset: 'missing' } } }, context), /Missing weapon option/);
  await assert.rejects(gameLoadout('test', { commonWeapons: { Weapon: {} } }, context), /neither a blk/);
  await assert.rejects(gameLoadout('test', { commonWeapons: { Weapon: { ...missile, blk: 'gamedata/weapons/missing.blk' } } }, context), /Missing game weapon/);
});

test('identical repeated options do not duplicate guns; conflicts and cycles are rejected', () => {
  const slots = weaponSlotDefinitions({ WeaponSlots: { WeaponSlot: { index: 0, WeaponPreset: [{ name: 'gun', Weapon: cannon }, { name: 'gun', Weapon: cannon }] } } });
  assert.equal(expandWeapons({ slot: 0, preset: 'gun' }, slots).length, 1);
  assert.throws(() => weaponSlotDefinitions({ WeaponSlots: { WeaponSlot: { index: 0, WeaponPreset: [{ name: 'gun', Weapon: cannon }, { name: 'gun', Weapon: missile }] } } }), /Conflicting option/);
  assert.throws(() => expandWeapons({ slot: 1, preset: 'cycle' }, new Map([[1, new Map([['cycle', { Weapon: { slot: 1, preset: 'cycle' } }]])]])), /Cyclic/);
});

test('matching existing custom data is reused, while stale snapshot data is rejected', async () => {
  const custom = { unit_id: 'test', commit, slot_count: 15, limits: { max_mass_kg: 1000, max_left_mass_kg: 500, max_right_mass_kg: 500, max_imbalance_kg: 100 }, slots: [{ id: 4, tier: 12, options: [{ id: 'aam', name: '2 × AIM test', name_zh: '2 × AIM 测试', stores: [{ id: 'aim_test', count: 2 }], mass_kg: 304 }] }] };
  const actual = await gameLoadout('test', {}, { ...context, custom, read: async () => { throw Error('must reuse'); } });
  assert.deepEqual(actual.weapons[0].available_slots, [13]);
  assert.equal(actual.wing_load_maximum, '500 kg');
  await assert.rejects(gameLoadout('test', {}, { ...context, custom: { ...custom, commit: 'b'.repeat(40) } }), /Mismatched/);
  assert.throws(() => customLoadoutGrid({ ...custom, slots: [{ ...custom.slots[0], tier: 15 }] }), /Invalid custom slot tier/);
});

test('real Wiki grids and Wiki preset tables always take precedence over fallback', () => {
  assert.equal(needsGameLoadout({ weapons: [{ name: 'Wiki' }], fetch_status: 'OK' }), false);
  assert.equal(needsGameLoadout({ weapons: [{ name: 'Wiki' }], fetch_status: 'OK（官网预设方案）', game_loadout_fallback: true }), false);
  assert.equal(needsGameLoadout({ weapons: [{ name: 'Game' }], fetch_status: '游戏文件数据', game_loadout_fallback: true }), true);
  assert.equal(needsGameLoadout({ weapons: [] }), true);
});

test('one malformed source prevents partial writes and preserves Wiki and existing user fields', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'wt-loadout-test-'));
  try {
    await mkdir(join(directory, 'datamine/vehicles'), { recursive: true });
    const airFiles = TREE_FILES.filter((file) => /-(aviation|helicopter)\.json$/.test(file));
    for (const file of airFiles) await writeFile(join(directory, file), JSON.stringify({ vehicles: file === airFiles[0] ? [{ unit_id: 'broken', vehicle: 'Broken' }, { unit_id: 'wiki', vehicle: 'Wiki' }] : [] }));
    await writeFile(join(directory, 'datamine/vehicles/index.json'), JSON.stringify({ commit, entries: [{ id: 'broken', group: 'aircraft', detailUrl: '/absent.json', file: 'model' }] }));
    const original = JSON.stringify({ vehicles: { broken: { weapons: [], presets: [{ id: 'old' }], user_field: true }, wiki: { fetch_status: 'OK', weapons: [{ name: 'Do not change' }] } } });
    const output = join(directory, 'aircraft-loadouts.json');
    await writeFile(output, original);
    await assert.rejects(main({ dataDirectory: directory, readSource: { text: async () => '"key";"<English>";"<Chinese>"\n', json: async () => ({ commonWeapons: { Weapon: { slot: 99, preset: 'missing' } } }) } }), /output unchanged/);
    assert.equal(await readFile(output, 'utf8'), original);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('legacy gun belt blocks are not mistaken for container ammunition counts', async () => {
  const ctx = { ...context, read: async (path) => ({ ...await read(path), bullets: [{ name: 'default' }, { name: 'tracer' }] }) };
  const actual = await armamentItems([cannon], ctx);
  assert.equal(actual[0].count, 1);
  assert.equal(actual[0].ammo, 512);
});

test('refresh keeps existing supplementary data and weapon overlays only for an unchanged load', () => {
  const weapon = { name: 'AIM', weight: '100 kg', available_slots: [1], parameters: [{ label: 'Seeker', value: 'IR' }], seeker_source: 'existing' };
  const before = { vehicle: 'Test', user_note: 'keep', game_presets: [{ id: 'old' }], weapons: [weapon] };
  const generated = { weapons: [{ name: 'AIM', weight: '100 kg', available_slots: [1], parameters: [], game_options: [] }] };
  const output = mergeGameLoadout(before, generated);
  assert.deepEqual(output.game_presets, before.game_presets);
  assert.equal(output.user_note, 'keep');
  assert.deepEqual(output.weapons[0].parameters, weapon.parameters);
  assert.equal(output.weapons[0].seeker_source, 'existing');
  const changed = mergeGameLoadout(before, { weapons: [{ ...generated.weapons[0], weight: '200 kg' }] });
  assert.deepEqual(changed.weapons[0].parameters, []);
  assert.equal(changed.weapons[0].seeker_source, undefined);
});

test('legacy gun negative sentinel is valid only with explicit aircraft ammunition override', async () => {
  const ctx = { ...context, read: async (path) => ({ ...await read(path), bullets: -1 }) };
  assert.equal((await armamentItems([cannon], ctx))[0].ammo, 512);
  await assert.rejects(armamentItems([{ ...cannon, bullets: undefined }], ctx), /Invalid bullets count/);
});
