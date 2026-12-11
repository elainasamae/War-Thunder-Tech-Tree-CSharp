import test from 'node:test';
import assert from 'node:assert/strict';
import { fixedPresetLoadout } from '../tools/fixed-loadout-presets.mjs';
import { customOption } from '../tools/update-custom-loadouts.mjs';
import { bombingRewardProfile, calculateBombingReward } from '../tools/bombing-rewards.mjs';

// Minimal retained fields from game 2.61.0.17 / ecbd610ff9aa0248bee3095db0cf28bde9ea5aee.
// Preset names intentionally differ from file names and projectile economic keys.
const commit = 'ecbd610ff9aa0248bee3095db0cf28bde9ea5aee';
const prefix = 'aces.vromfs.bin_u/';
const presetPath = name => `${prefix}gamedata/flightmodels/weaponpresets/${name}.blkx`;
const weaponPath = name => `${prefix}gamedata/weapons/${name}.blkx`;
const definitions = [
  { name: 'f3d_default', blk: 'gamedata/flightModels/weaponPresets/f3d_default.blk' },
  { name: 'f3d_500lb_bombs', blk: 'gamedata/flightModels/weaponPresets/f3d_2x500lb_bombs.blk', reqModification: 'btd_sbc' },
  { name: 'f3d_1_tiny_tim', blk: 'gamedata/flightModels/weaponPresets/f3d_tiny_tim.blk', reqModification: 'frc_mk3' },
  { name: 'f3d_1000lb_bombs', blk: 'gamedata/flightModels/weaponPresets/f3d_2x1000lb_bombs.blk', reqModification: 'btd_mbc' },
  { name: 'f3d_2000lb_bombs', blk: 'gamedata/flightModels/weaponPresets/f3d_2x2000lb_bombs.blk', reqModification: 'btd_lbc',
    weaponConfig: { Weapon: { blk: 'gamedata/weapons/bombguns/us_2000lbs_anm66.blk', amountPerTier: 1, iconType: 'bombs_heavy' } } },
];
const hideNodes = { node: ['pylon_rocket5', 'pylon_rocket6'] };
function pair(blk, trigger, emitter) {
  return [1, 2].map(index => ({ trigger, blk: `gamedata/weapons/${blk}.blk`, emitter: `${emitter}${index}`,
    bullets: 1, external: true, separate: true }));
}
function fixture() {
  const documents = {
    [presetPath('f3d_default')]: { hideNodes },
    [presetPath('f3d_2x500lb_bombs')]: { hideNodes, Weapon: pair('bombguns/us_500lb_anm64a1', 'bombs', 'bomb_m64_') },
    [presetPath('f3d_tiny_tim')]: { Weapon: pair('rocketGuns/us_11_75_in_tiny_tim', 'rockets', 'rocket') },
    [presetPath('f3d_2x1000lb_bombs')]: { hideNodes, Weapon: pair('bombguns/us_1000lb_anm65a1', 'bombs', 'bomb_m65_') },
    [presetPath('f3d_2x2000lb_bombs')]: { hideNodes, Weapon: pair('bombguns/us_2000lbs_anm66', 'bombs', 'bomb_m66_') },
    [weaponPath('bombguns/us_500lb_anm64a1')]: { bombGun: true, bomb: { mass: 242.6, iconType: 'bombs_middle' } },
    [weaponPath('rocketguns/us_11_75_in_tiny_tim')]: { rocketGun: true, bullets: 1, rocket: { mass: 534.15, iconType: 'rockets_he_large' } },
    [weaponPath('bombguns/us_1000lb_anm65a1')]: { bombGun: true, bomb: { mass: 500.76, iconType: 'bombs_special' } },
    [weaponPath('bombguns/us_2000lbs_anm66')]: { bombGun: true, bullets: 1, bomb: { mass: 996.3, iconType: 'bombs_heavy_middle' } },
  };
  const model = { weapon_presets: { preset: structuredClone(definitions) },
    commonWeapons: { Weapon: [1, 2, 3, 4].map(index => ({ trigger: 'cannon',
      blk: 'gamedata/weapons/cannonAN_M3.blk', emitter: `flare${index}`, bullets: 200 })) } };
  const unitCosts = { unitClass: 'exp_assault', economicRankHistorical: 18, weapons: {
    f3d_default: {}, f3d_500lb_bombs: { weaponDamage: 6120, totalBombCount: 2 },
    f3d_1_tiny_tim: { weaponDamage: 3548 }, f3d_1000lb_bombs: { weaponDamage: 11578, totalBombCount: 2 },
    f3d_2000lb_bombs: { weaponDamage: 23300, totalBombCount: 2 },
  } };
  const battleZoneReward = bombingRewardProfile({ BombingRewardMultipliers: {
    presetDmgMin: 18000, presetDmgMax: 97500, bombingRewardModifier: 2, multiroleAircraftMinRank: 6,
    fighterBombingRewardMul: 0.8, premBombingRewardMul: 1.2,
    piecewiseLinearTable: { v: [[200000, 0.3], [1200000, 0.17], [50000000, 0.017]] },
  } }, unitCosts);
  const skips = [];
  const reads = [];
  const context = { commit, unitCosts, battleZoneReward, locales: new Map(),
    iconUrl: icon => `/weapon-icons/${icon}.png`,
    read: async path => { reads.push(path); assert.ok(path in documents, `Unexpected source read: ${path}`); return documents[path]; },
    onFixedPresetSkipped: event => skips.push(event),
  };
  return { documents, model, context, skips, reads };
}

test('F3D-1 exposes four whole presets, preserving source identity and the actual empty preset', async () => {
  const { model, context, skips, reads } = fixture();
  const result = await fixedPresetLoadout('f3d_1', model, context, customOption);
  assert.equal(result.mode, 'fixed-presets');
  assert.equal(result.slot_count, 1);
  assert.equal(result.slots.length, 1);
  assert.deepEqual([result.slots[0].id, result.slots[0].tier, result.slots[0].not_for_imbalance], [0, 0, true]);
  assert.equal(result.empty_preset_id, 'f3d_default');
  assert.deepEqual(result.empty_presets, [{ id: 'f3d_default', file: presetPath('f3d_default') }]);
  assert.deepEqual(result.slots[0].options.map(option => option.id), definitions.slice(1).map(preset => preset.name));
  assert.deepEqual(result.slots[0].options.map(option => option.preset_id), definitions.slice(1).map(preset => preset.name));
  assert.deepEqual(result.slots[0].options.map(option => option.preset_file), [
    'f3d_2x500lb_bombs', 'f3d_tiny_tim', 'f3d_2x1000lb_bombs', 'f3d_2x2000lb_bombs',
  ].map(presetPath));
  assert.ok(result.slots[0].options.every(option => option.stores.length === 1 && option.stores[0].count === 2));
  assert.deepEqual(result.slots[0].options.map(option => option.mass_kg), [485.2, 1068.3, 1001.52, 1992.6]);
  assert.deepEqual(result.slots[0].options.map(option => option.bomb_count), [2, 0, 2, 2]);
  assert.deepEqual(result.slots[0].options.map(option => option.required_mods), [['btd_sbc'], ['frc_mk3'], ['btd_mbc'], ['btd_lbc']]);
  assert.deepEqual(result.slots[0].options.map(option => option.icon_url),
    ['bombs_middle', 'rockets_he_large', 'bombs_special', 'bombs_heavy'].map(icon => `/weapon-icons/${icon}.png`));
  assert.ok(!reads.some(path => path.toLowerCase().includes('cannonan_m3')));
  assert.deepEqual(skips, []);
});

test('whole-preset damage and reward are never multiplied by the two projectiles again', async () => {
  const { model, context } = fixture();
  // Deliberately conflicting custom-slot values must not leak into fixed presets.
  context.unitCosts.weapons.custom_presets = { slot: { index: 0, f3d_500lb_bombs: { wrong_key: 99 } } };
  context.unitCosts.weapons.wrong_key = { weaponDamage: 77777 };
  const result = await fixedPresetLoadout('f3d_1', model, context, customOption);
  const options = result.slots[0].options;
  assert.deepEqual(options.map(option => option.battle_zone_damage), [6120, 3548, 11578, 23300]);
  assert.deepEqual(options.map(option => option.battle_zone_reward_damage), [6120, 3548, 11578, 23300]);
  assert.deepEqual(options.map(option => Number(calculateBombingReward(result.battle_zone_reward, option.battle_zone_reward_damage).toFixed(1))),
    [10, 10, 10, 8.2]);
  assert.ok(options.every(option => option.battle_zone_complete && option.battle_zone_reward_complete
    && option.battle_zone_damaging && option.battle_zone_estimated === false));
});

test('a mixed preset remains one indivisible option with the exact whole-preset economic input', async () => {
  const { model, context, documents } = fixture();
  documents[presetPath('f3d_2x500lb_bombs')].Weapon.push(...pair('rocketGuns/us_11_75_in_tiny_tim', 'rockets', 'rocket'));
  context.unitCosts.weapons.f3d_500lb_bombs.weaponDamage = 9001;
  const result = await fixedPresetLoadout('f3d_1', model, context, customOption);
  const mixed = result.slots[0].options[0];
  assert.equal(result.slots.length, 1);
  assert.equal(mixed.stores.length, 2);
  assert.equal(mixed.mass_kg, 1553.5);
  assert.equal(mixed.battle_zone_damage, 9001);
  assert.equal(mixed.battle_zone_reward_damage, 9001);
  assert.equal(mixed.icon, undefined);
});

test('bombs without explicit icons use current game size thresholds and grouped mounts', async () => {
  const { model, context, documents } = fixture();
  delete documents[weaponPath('bombguns/us_500lb_anm64a1')].bomb.iconType;
  documents['aces.vromfs.bin_u/config/gui.blkx'] = { weaponrySizes: { size: [
    {id:'large',max:500},{id:'small',max:99},{id:'middle',max:250},
  ] } };
  let result = await fixedPresetLoadout('f3d_1', model, context, customOption);
  assert.equal(result.slots[0].options[0].icon, 'bombs_middle_group');
  documents['aces.vromfs.bin_u/config/gui.blkx'].weaponrySizes.size.find(size => size.id === 'middle').max = 200;
  result = await fixedPresetLoadout('f3d_1', model, context, customOption);
  assert.equal(result.slots[0].options[0].icon, 'bombs_large_group');
  assert.equal(result.slots[0].options[3].icon, 'bombs_heavy');
});

test('fixed presets retain the synchronized per-aircraft Air RB target profile', async () => {
  const { model, context } = fixture();
  context.battleZoneTargetCatalog = { rankCeiling: 42, bands: [
    { min: 0, max: 20, health: 22000, label: '重生战区' },
    { min: 21, max: Infinity, health: 25900, label: '重生战区' },
  ] };
  const result = await fixedPresetLoadout('f3d_1', model, context, customOption);
  assert.deepEqual(result.battle_zone_targets.variants.map(variant => variant.health), [22000, 25900]);
});

test('unsupported source structures skip the whole unit with a reason, never a partial preset menu', async t => {
  const cases = [
    ['no empty preset', ({ model }) => model.weapon_presets.preset.shift(), 'no_empty_preset'],
    ['armed default', ({ documents }) => { documents[presetPath('f3d_default')].Weapon = pair('bombguns/us_500lb_anm64a1', 'bombs', 'bomb'); }, 'no_empty_preset'],
    ['locked empty', ({ model }) => { model.weapon_presets.preset[0].reqModification = 'research'; }, 'no_unrestricted_empty_preset'],
    ['baseline external weapons', ({ model }) => { model.commonWeapons.Weapon[0].external = true; }, 'external_common_weapons'],
    ['internal common bombs', ({ model }) => { model.commonWeapons.Weapon[0].trigger = 'bombs'; }, 'unsupported_common_weapons'],
    ['nonzero default damage', ({ context }) => { context.unitCosts.weapons.f3d_default.weaponDamage = 100; }, 'nonzero_empty_preset_damage'],
    ['internal weapon override', ({ documents }) => { documents[presetPath('f3d_tiny_tim')].Weapon[0].external = false; }, 'unsupported_weapon_record:f3d_1_tiny_tim'],
    ['inheritance', ({ documents }) => { documents[presetPath('f3d_2x500lb_bombs')].include = 'another.blk'; }, 'unsupported_preset_fields:f3d_500lb_bombs'],
    ['duplicate emitter', ({ documents }) => { documents[presetPath('f3d_tiny_tim')].Weapon[1].emitter = 'rocket1'; }, 'duplicate_emitter:f3d_1_tiny_tim'],
    ['missing count', ({ documents }) => { delete documents[presetPath('f3d_tiny_tim')].Weapon[0].bullets; }, 'unsupported_weapon_record:f3d_1_tiny_tim'],
    ['missing whole damage', ({ context }) => { delete context.unitCosts.weapons.f3d_1000lb_bombs.weaponDamage; }, 'missing_whole_preset_damage:f3d_1000lb_bombs'],
    ['unsafe preset path', ({ model }) => { model.weapon_presets.preset[1].blk = 'gamedata/flightmodels/weaponpresets/../a.blk'; }, 'invalid_preset_path:f3d_500lb_bombs'],
  ];
  for (const [name, change, reason] of cases) await t.test(name, async () => {
    const data = fixture();
    change(data);
    assert.equal(await fixedPresetLoadout('f3d_1', data.model, data.context, customOption), null);
    assert.deepEqual(data.skips, [{ unit_id: 'f3d_1', reason }]);
  });
});

test('native editable aircraft and aircraft without presets are left to their existing paths', async () => {
  const { context, reads, skips } = fixture();
  assert.equal(await fixedPresetLoadout('editable', { WeaponSlots: {}, weapon_presets: { preset: definitions } }, context, customOption), null);
  assert.equal(await fixedPresetLoadout('plain', {}, context, customOption), null);
  assert.deepEqual(reads, []);
  assert.deepEqual(skips, []);
});

test('source download failures propagate instead of silently publishing a partial export', async () => {
  const { model, context } = fixture();
  context.read = async () => { throw Error('source unavailable'); };
  await assert.rejects(fixedPresetLoadout('f3d_1', model, context, customOption), /source unavailable/);
});
