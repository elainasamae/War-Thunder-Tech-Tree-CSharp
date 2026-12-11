import test from 'node:test';
import assert from 'node:assert/strict';
import { customLoadoutBattleZone } from '../src/tree/customLoadoutBattleZone';
import { calculateBombingReward } from '../tools/bombing-rewards.mjs';
import type { CustomLoadoutData, CustomLoadoutOption, CustomLoadoutSelection, BattleZoneReward } from '../src/tree/customLoadoutTypes';

const profile: BattleZoneReward = {
  presetDmgMin: 18000, presetDmgMax: 97500, bombingRewardModifier: 2,
  fighterBombingRewardMul: 0.8, premBombingRewardMul: 1.2,
  piecewiseLinearTable: { v: [[200000, 0.3], [1200000, 0.17], [50000000, 0.017]] },
  isFighter: false, isPremium: false,
};
const option = (id: string, damage: number, reward: number, estimated = false): CustomLoadoutOption => ({
  id, name: id, name_zh: null, stores: [], mass_kg: 0, weight_complete: true,
  requires: [], excludes: [], required_mods: [],
  battle_zone_damage: damage, battle_zone_complete: true, battle_zone_estimated: estimated,
  battle_zone_damaging: damage > 0,
  battle_zone_reward_damage: reward, battle_zone_reward_complete: true,
});
const data: CustomLoadoutData = {
  schema: 1, unit_id: 'f_15ex', commit: 'ecbd610ff9aa0248bee3095db0cf28bde9ea5aee', slot_count: 16,
  limits: { max_mass_kg: null, max_left_mass_kg: null, max_right_mass_kg: null, max_imbalance_kg: null },
  battle_zone_reward: profile,
  slots: [
    { id: 3, tier: 12, order: 3, not_for_imbalance: false, options: [option('agm_130', 10983, 0, true)] },
    { id: 6, tier: 9, order: 6, not_for_imbalance: false, options: [option('fuel_mk82_x6', 14784, 0), option('fuel', 0, 0)] },
  ],
};

test('F-15EX bomb/fuel, AGM-130 and their combination display damage with the requested maximum default', () => {
  for (const [selection, damage, estimated] of [
    [{ 6: 'fuel_mk82_x6' }, 14784, false],
    [{ 3: 'agm_130' }, 10983, true],
    [{ 3: 'agm_130', 6: 'fuel_mk82_x6' }, 25767, true],
  ] as const) {
    const result = customLoadoutBattleZone(data, selection);
    assert.equal(result.damage, damage);
    assert.equal(result.rewardDamage, 0);
    assert.equal(result.multiplier, 10);
    assert.equal(result.estimated, estimated);
    assert.equal(result.complete, true);
  }
});

test('reward curves use the separate GUI damage while empty or fuel-only selections have no multiplier', () => {
  const changed = structuredClone(data);
  changed.battle_zone_reward!.isFighter = true;
  assert.equal(customLoadoutBattleZone(changed, { 3: 'agm_130' }).multiplier, 8);
  const mixed = changed.slots[1].options[0];
  mixed.battle_zone_damage = 200000;
  mixed.battle_zone_reward_damage = 30000;
  assert.equal(customLoadoutBattleZone(changed, { 6: mixed.id }).multiplier, calculateBombingReward(changed.battle_zone_reward!, 30000));
  for (const selection of [{}, { 6: 'fuel' }] as CustomLoadoutSelection[]) {
    assert.equal(customLoadoutBattleZone(changed, selection).damage, 0);
    assert.equal(customLoadoutBattleZone(changed, selection).multiplier, null);
  }
});

test('legacy immutable data falls back only for undefined reward fields, never explicit null or false', () => {
  const legacy = structuredClone(data);
  const old = legacy.slots[1].options[0];
  old.battle_zone_damage = 30000;
  delete old.battle_zone_reward_damage;
  delete old.battle_zone_reward_complete;
  delete old.battle_zone_damaging;
  assert.equal(customLoadoutBattleZone(legacy, { 6: old.id }).multiplier, calculateBombingReward(profile, 30000));
  old.battle_zone_reward_damage = null;
  old.battle_zone_reward_complete = false;
  const unknown = customLoadoutBattleZone(legacy, { 6: old.id });
  assert.equal(unknown.multiplier, null);
  assert.equal(unknown.rewardComplete, false);
  assert.equal(unknown.damage, 30000);
});

test('unidentified damage and missing selections do not acquire a default multiplier or numeric damage', () => {
  const unknown = structuredClone(data);
  unknown.slots[0].options[0].battle_zone_damage = null;
  unknown.slots[0].options[0].battle_zone_complete = false;
  unknown.slots[0].options[0].battle_zone_damaging = false;
  assert.equal(customLoadoutBattleZone(unknown, { 3: 'agm_130' }).multiplier, null);
  unknown.slots[0].options[0].battle_zone_reward_damage = 30000;
  assert.equal(customLoadoutBattleZone(unknown, { 3: 'agm_130' }).multiplier, calculateBombingReward(profile, 30000),
    'known GUI reward remains available independently of unknown physical damage');
  assert.equal(customLoadoutBattleZone(data, { 99: 'missing' }).complete, false);
  for (const slot of unknown.slots) {
    slot.options[0].battle_zone_damage = Number.MAX_VALUE;
    slot.options[0].battle_zone_complete = true;
  }
  assert.equal(customLoadoutBattleZone(unknown, { 3: 'agm_130', 6: 'fuel_mk82_x6' }).damage, null);
});

test('an identified explosive warhead with unknown damage still uses the requested class maximum', () => {
  const shaped = structuredClone(data);
  const missile = shaped.slots[0].options[0];
  missile.battle_zone_damage = null;
  missile.battle_zone_complete = false;
  missile.battle_zone_estimated = false;
  missile.battle_zone_damaging = true;
  for (const fighter of [false, true]) {
    shaped.battle_zone_reward!.isFighter = fighter;
    const result = customLoadoutBattleZone(shaped, { 3: 'agm_130' });
    assert.equal(result.damage, null);
    assert.equal(result.complete, false);
    assert.equal(result.multiplier, fighter ? 8 : 10);
  }
});
