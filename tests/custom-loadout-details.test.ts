import test from 'node:test';
import assert from 'node:assert/strict';
import { customLoadoutDetail } from '../src/tree/customLoadoutDetails';
import { releaseSpeedDetails } from '../src/tree/releaseLimits';
import type { CustomLoadoutData, CustomLoadoutOption, CustomLoadoutSlot } from '../src/tree/customLoadoutTypes';

const commit = 'ecbd610ff9aa0248bee3095db0cf28bde9ea5aee';
// Pinned live F-15EX: physical slot 6 is displayed as pylon 10. The fuel-tank
// preset's visible store is six Mk 82s; no inferred hidden fuel equipment.
const option: CustomLoadoutOption = {
  id: 'us_mk82_x6_tank_slot6_fuel_tank', name: '6 × 500 lb LDGP Mk 82 bomb', name_zh: null,
  stores: [{ id: 'us_500lb_mk_82_ldgp', name: '500 lb LDGP Mk 82 bomb', name_zh: null, count: 6 }],
  mass_kg: 1445.4, weight_complete: true, battle_zone_damage: 14784, battle_zone_complete: true,
  requires: [], excludes: [], required_mods: [],
};
const slot: CustomLoadoutSlot = { id: 6, tier: 9, order: 11, not_for_imbalance: false, options: [option] };
const data: CustomLoadoutData = { schema: 1, unit_id: 'f_15ex', commit, slot_count: 15, slots: [slot],
  limits: { max_mass_kg: null, max_left_mass_kg: null, max_right_mass_kg: null, max_imbalance_kg: null } };
const row = () => ({ name: option.name, loadout_commit: commit,
  game_options: [{ slot: 6, option: option.id, display_slot: 10 }],
  parameters: [{ label: 'Projectile Mass', value: '240.9 kg' }, { label: 'Explosive Mass', value: '87.1 kg' }],
  game_parameter_source: { commit, scope: 'per_projectile' },
  // Synthetic different limits catch accidentally using the physical ID as a display position.
  release_limit_by_slot: { 10: { mach: 1.01 }, 3: { mach: 1 } },
});

test('exact physical slot and preset select the current immutable detail without altering quantities', () => {
  const expected = row(); const before = structuredClone({ data, expected });
  const actual = customLoadoutDetail(data, slot, option, { loadout_commit: commit, weapons: [expected] });
  assert.strictEqual(actual, expected);
  assert.equal(releaseSpeedDetails(actual!, slot.tier + 1), 'Mach 1.01');
  assert.equal(releaseSpeedDetails(actual!, slot.id), '—');
  assert.deepEqual({ data, expected }, before);
  assert.equal(option.battle_zone_damage, 14784);
  assert.equal(option.stores[0].count, 6);
  assert.deepEqual(actual!.parameters, expected.parameters, 'single-projectile values are never multiplied by six');
});

test('names, another physical slot and another preset never substitute for the exact mapping', () => {
  const wrongSlot = row(); wrongSlot.game_options[0].slot = 10;
  const wrongPreset = row(); wrongPreset.game_options[0].option = 'us_mk82_x6_tank_slot6';
  assert.equal(customLoadoutDetail(data, slot, option, { loadout_commit: commit, weapons: [wrongSlot, wrongPreset] }), null);
  assert.equal(customLoadoutDetail(data, slot, option, { loadout_commit: commit, weapons: [{ name: option.name, parameters: row().parameters }] }), null);
});

test('ambiguous rows or a stale display position fail closed', () => {
  assert.equal(customLoadoutDetail(data, slot, option, { loadout_commit: commit, weapons: [row(), row()] }), null);
  const moved = row(); moved.game_options[0].display_slot = 6;
  assert.equal(customLoadoutDetail(data, slot, option, { loadout_commit: commit, weapons: [moved] }), null);
  const duplicate = row(); duplicate.game_options.push({ ...duplicate.game_options[0] });
  assert.equal(customLoadoutDetail(data, slot, option, { loadout_commit: commit, weapons: [duplicate] }), null);
});

test('missing or mismatched vehicle, row or projectile snapshots do not show stale parameters', () => {
  for (const reference of [null, {}, { weapons: [row()] }, { loadout_commit: 'old', weapons: [row()] },
    { loadout_commit: commit, weapons: [{ ...row(), loadout_commit: 'old' }] },
    { loadout_commit: commit, weapons: [{ ...row(), game_parameter_source: { commit: 'old' } }] }])
    assert.equal(customLoadoutDetail(data, slot, option, reference), null);
});

test('non-projectile rows still expose their real empty parameters without invented ammunition', () => {
  const empty = { name: 'Targeting pod', game_options: row().game_options, parameters: [] };
  assert.strictEqual(customLoadoutDetail(data, slot, option, { loadout_commit: commit, weapons: [empty] }), empty);
});
