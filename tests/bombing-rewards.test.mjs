import test from 'node:test';
import assert from 'node:assert/strict';
import { bombingRewardProfile, calculateBombingReward, customOptionBattleZone, maximumBombingReward } from '../tools/bombing-rewards.mjs';

const zone = (damage, reward = damage, estimated = false, damaging = damage > 0 || reward > 0) => ({
  battle_zone_damage: damage, battle_zone_complete: damage != null, battle_zone_estimated: estimated,
  battle_zone_damaging: damaging,
  battle_zone_reward_damage: reward, battle_zone_reward_complete: reward != null,
});

const warpoints = { BombingRewardMultipliers: {
  presetDmgMin: 18000, presetDmgMax: 97500, bombingRewardModifier: 2,
  fighterBombingRewardMul: 0.8, premBombingRewardMul: 1.2,
  piecewiseLinearTable: { v: [[200000, 0.3], [1200000, 0.17], [50000000, 0.017]] },
} };
const bomber = bombingRewardProfile(warpoints, { unitClass: 'exp_bomber' });
const fighter = bombingRewardProfile(warpoints, { unitClass: 'exp_fighter' });
const premiumFighter = bombingRewardProfile(warpoints, { unitClass: 'exp_fighter', costGold: 0 });

test('base reward uses current damage curve, applies premium before cap and fighter after cap', () => {
  assert.equal(calculateBombingReward(bomber, 1000), 10);
  assert.equal(calculateBombingReward(fighter, 18000), 8);
  assert.equal(calculateBombingReward(premiumFighter, 18000), 8);
  // At max reference damage the unmodified multiplier is exactly 2*18000/97500.
  assert.equal(calculateBombingReward(bomber, 97500), 360000 / 97500);
  assert.equal(calculateBombingReward(fighter, 97500).toFixed(1), '3.0');
  assert.equal(calculateBombingReward(premiumFighter, 97500).toFixed(1), '3.5');
  assert.equal(premiumFighter.isPremium, true); // game tests presence, not nonzero cost
  assert.equal(bombingRewardProfile(warpoints, { unitClass: 'exp_assault' }).isFighter, false);
});

test('large damage branch interpolates and returns before premium/fighter modifiers', () => {
  for (const profile of [bomber, fighter, premiumFighter]) {
    assert.equal(calculateBombingReward(profile, 200000), 3);
    assert.ok(Math.abs(calculateBombingReward(profile, 700000) - 2.35) < 1e-12);
    assert.ok(Math.abs(calculateBombingReward(profile, 1200000) - 1.7) < 1e-12);
    assert.ok(Math.abs(calculateBombingReward(profile, 50000000) - 0.17) < 1e-12);
    assert.ok(Math.abs(calculateBombingReward(profile, 60000000) - 0.17) < 1e-12);
  }
  assert.notEqual(calculateBombingReward(fighter, 199999), 3);
});

test('unknown or zero damage and incomplete configurations never invent a coefficient', () => {
  for (const damage of [0, -1, null, NaN, Infinity]) assert.equal(calculateBombingReward(bomber, damage), null);
  assert.equal(calculateBombingReward({ ...bomber, piecewiseLinearTable: undefined }, 10000), null);
  assert.equal(bombingRewardProfile(warpoints, {}), null);
  assert.equal(bombingRewardProfile({}, { unitClass: 'exp_fighter' }), null);
});

test('custom options use exact economic slot count, not internal rack projectile count', () => {
  const costs = {
    custom_presets: { slot: [{ index: 7, rack: { containers_pair: 2 }, single: { bombguns_bomb: 1 } }] },
    containers_pair: { weaponDamage: 12613 }, bombguns_bomb: { weaponDamage: 6307 },
  };
  assert.deepEqual(customOptionBattleZone(7, 'rack', costs, ['containers_pair']), zone(25226));
  assert.equal(customOptionBattleZone(7, 'single', costs, ['bombguns_bomb']).battle_zone_damage, 6307);
  assert.equal(customOptionBattleZone(8, 'single', costs, ['bombguns_bomb']).battle_zone_complete, false);
});

test('mixed maps sum display damage while preserving the independent first scalar reward input', () => {
  const costs = {
    custom_presets: { slot: { index: 9, mixed: { drop_tank: 1, bombguns_bomb: 2 }, bomb: { bombguns_new: 1 }, tank: { drop_tank: 1 }, known: { bombguns_bomb: 1, DependentWeaponPreset: { pod: 2 } } } },
    drop_tank: {}, bombguns_bomb: { weaponDamage: 6307 }, bombguns_new: {},
  };
  assert.deepEqual(customOptionBattleZone(9, 'mixed', costs, ['bombguns_bomb']),
    zone(12614, 0));
  assert.deepEqual(customOptionBattleZone(9, 'bomb', costs, ['bombguns_new']),
    zone(null));
  assert.deepEqual(customOptionBattleZone(9, 'tank', costs), zone(0));
  assert.equal(customOptionBattleZone(9, 'known', costs, ['bombguns_bomb']).battle_zone_damage, 6307);
});

test('exact cost aliases win over raw weapon paths and known inert rockets use the client zero', () => {
  const costs = {
    custom_presets: { slot: { index: 1,
      blu1: { _mer_us_blu_1_x2_left: 1 }, ap: { rockets_ap: 4 },
      pair: { rockets_ap: 1, rockets_ap2: 1 }, missing: { rockets_missing: 1 },
    } },
    _mer_us_blu_1_x2_left: { weaponDamage: 25886, totalBombCount: 2 },
    rockets_ap: {}, rockets_ap2: { weaponDamage: 0 },
  };
  assert.deepEqual(customOptionBattleZone(1, 'blu1', costs, ['containers_mer_us_blu_1_x2_left'], true),
    zone(25886));
  const payloads = new Map([['rockets_ap', { damage: 0, complete: true, ground: true, estimated: false }]]);
  for (const preset of ['ap', 'pair']) assert.deepEqual(customOptionBattleZone(1, preset, costs, ['rockets_ap'], false, payloads),
    zone(0));
  assert.equal(customOptionBattleZone(1, 'missing', costs, [], false).battle_zone_complete, false);
  costs.rockets_ap2.weaponDamage = 100;
  assert.deepEqual(customOptionBattleZone(1, 'pair', costs, ['rockets_ap'], false, payloads), zone(100, 0));
});

test('real F-15E fuel plus two GBU-62s displays both bombs but retains zero reward input', () => {
  const mapping = {
    drop_tank_us_750_gal_fastpack_f_15c_left: 1,
    bombguns_us_500lb_gbu_62_jdam_er: 2,
    BannedWeaponPreset: { aim_7m_slot4: 4 },
  };
  const costs = {
    custom_presets: { slot: { index: 5, us_gbu_62_slot5_fuel_tank: mapping } },
    drop_tank_us_750_gal_fastpack_f_15c_left: { weaponmask: 0 },
    bombguns_us_500lb_gbu_62_jdam_er: { totalBombCount: 1, weaponDamage: 2464 },
  };
  assert.deepEqual(customOptionBattleZone(5, 'us_gbu_62_slot5_fuel_tank', costs, [], true),
    zone(4928, 0));
});

test('mixed racks and defensive equipment preserve rack rounding and count racks once', () => {
  const costs = {
    custom_presets: { slot: { index: 3, ter_mk82_pids: {
      containers_ter_us_500lb_mk_82: 1,
      rocketguns_countermeasure_split_launcher_jet_add_pod: 90,
      DependentWeaponPreset: { pod: 4 },
    } } },
    containers_ter_us_500lb_mk_82: { totalBombCount: 3, weaponDamage: 7391 },
    rocketguns_countermeasure_split_launcher_jet_add_pod: { hasCountermeasures: true },
  };
  assert.deepEqual(customOptionBattleZone(3, 'ter_mk82_pids', costs, [], true),
    zone(7391));
  costs.custom_presets.slot.ter_mk82_pids.containers_ter_us_500lb_mk_82 = 2;
  assert.equal(customOptionBattleZone(3, 'ter_mk82_pids', costs, [], true).battle_zone_damage, 14782);
});

test('mixed rockets sum display values, retain first reward input, and reject invalid values', () => {
  const mapping = { rocketguns_uk_rp3_4b: 4, rocketguns_uk_rp3_3: 4 };
  const costs = {
    custom_presets: { slot: { index: 1, x2_rp3_slot1: mapping } },
    rocketguns_uk_rp3_4b: { weaponDamage: 417 },
    rocketguns_uk_rp3_3: { weaponDamage: 417 },
  };
  assert.deepEqual(customOptionBattleZone(1, 'x2_rp3_slot1', costs, [], false),
    zone(3336, 1668));
  for (const count of [-1, 0.5, NaN, Infinity, '4', null, Number.MAX_SAFE_INTEGER + 1]) {
    mapping.rocketguns_uk_rp3_4b = count;
    assert.equal(customOptionBattleZone(1, 'x2_rp3_slot1', costs, [], false).battle_zone_complete, false);
  }
  mapping.rocketguns_uk_rp3_4b = 4;
  for (const damage of [-1, NaN, Infinity, '417']) {
    costs.rocketguns_uk_rp3_4b.weaponDamage = damage;
    assert.equal(customOptionBattleZone(1, 'x2_rp3_slot1', costs, [], false).battle_zone_complete, false);
  }
  delete costs.rocketguns_uk_rp3_4b;
  assert.equal(customOptionBattleZone(1, 'x2_rp3_slot1', costs, [], false).battle_zone_complete, false);
});

test('child blocks before weapons and later scalar parameters do not change the client first scalar', () => {
  const mapping = {
    DependentWeaponPreset: { companion: 2 },
    BannedWeaponPreset: { incompatible: 3 },
    first: 2, later: 99,
  };
  const costs = { custom_presets: { slot: { index: 1, mixed: mapping } }, first: { weaponDamage: 6307 } };
  // The missing later cost blocks display damage, but cannot change reward input.
  assert.deepEqual(customOptionBattleZone(1, 'mixed', costs),
    zone(null, 12614));
  mapping.later = 'invalid';
  assert.deepEqual(customOptionBattleZone(1, 'mixed', costs), zone(null, 12614));
  delete mapping.first;
  delete mapping.later;
  assert.equal(customOptionBattleZone(1, 'mixed', costs).battle_zone_complete, false);
});

test('duplicate preset names use the first mapping across slots after validating the requested slot', () => {
  const costs = {
    custom_presets: { slot: [
      { index: 2, shared: { first: 2 } },
      { index: 5, shared: { second: 3 } },
    ] },
    first: { weaponDamage: 6307 }, second: { weaponDamage: 7391 },
  };
  assert.deepEqual(customOptionBattleZone(2, 'shared', costs), zone(12614));
  assert.deepEqual(customOptionBattleZone(5, 'shared', costs), zone(22173, 12614));
  assert.equal(customOptionBattleZone(9, 'shared', costs).battle_zone_complete, false);
  costs.custom_presets.slot.push({ index: 5, shared: { first: 1 } });
  assert.equal(customOptionBattleZone(5, 'shared', costs).battle_zone_complete, false);
});

test('physical fallbacks use resolved option counts once and never replace known economic damage', () => {
  const costs = { custom_presets: { slot: { index: 1, missiles: { containers_missiles: 2 } } },
    containers_missiles: { atgmVisibilityType: 'infraRed' } };
  const payloads = new Map([['containers_missiles', { damage: 10983 * 6, complete: true, ground: true, damaging: true, estimated: true }]]);
  assert.deepEqual(customOptionBattleZone(1, 'missiles', costs, ['containers_missiles'], false, payloads), zone(65898, 0, true));
  payloads.get('containers_missiles').damage = 10982.625 * 6;
  assert.deepEqual(customOptionBattleZone(1, 'missiles', costs, ['containers_missiles'], false, payloads), zone(65896, 0, true));
  costs.containers_missiles.weaponDamage = 100;
  assert.deepEqual(customOptionBattleZone(1, 'missiles', costs, ['containers_missiles'], false, payloads), zone(200));
  delete costs.containers_missiles.weaponDamage;
  payloads.get('containers_missiles').complete = false;
  assert.deepEqual(customOptionBattleZone(1, 'missiles', costs, ['containers_missiles'], false, payloads), zone(null, 0, false, true));
  payloads.delete('containers_missiles');
  payloads.set('containers_another_path', { damage: 10983, complete: true, ground: true, damaging: true, estimated: true });
  assert.deepEqual(customOptionBattleZone(1, 'missiles', costs, ['containers_another_path'], false, payloads), zone(null, 0, false, true));
});

test('default maximum reward uses aircraft class and still rejects incomplete profiles', () => {
  assert.equal(maximumBombingReward(bomber), 10);
  assert.equal(maximumBombingReward(fighter), 8);
  assert.equal(maximumBombingReward(premiumFighter), 8);
  assert.equal(maximumBombingReward({ ...fighter, fighterBombingRewardMul: NaN }), null);
});
