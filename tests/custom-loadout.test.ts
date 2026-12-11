import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { previewCustomLoadoutSelection, validateCustomLoadout } from '../src/tree/customLoadout';
import type { CustomLoadoutData, CustomLoadoutSelection } from '../src/tree/customLoadoutTypes';

// Trimmed real game-model options, generated from the fixed commit recorded in each fixture.
// Keep original physical slot IDs, display tiers, masses, dependencies, and exclusions.
const fixture = (name: string): CustomLoadoutData => JSON.parse(readFileSync(new URL(`./fixtures/custom-loadouts/${name}.json`, import.meta.url), 'utf8'));
const f15 = fixture('f_15e');
const jh7 = fixture('jh_7a');
const codes = (data: CustomLoadoutData, selection: CustomLoadoutSelection) => validateCustomLoadout(data, selection).issues.map((issue) => issue.code);

test('F-15E guided bomb adds Sniper to an empty required tier without confirmation', () => {
  const before = Object.freeze({});
  const proposal = previewCustomLoadoutSelection(f15, before, 12, 'us_gbu_12_slot12');
  assert.deepEqual(proposal.after, { 6: 'sniper', 12: 'us_gbu_12_slot12' });
  assert.equal(proposal.requiresConfirmation, false);
  assert.equal(proposal.validation.valid, true);
  assert.deepEqual(before, {});
  assert.deepEqual(proposal.validation.totals, {
    mass_kg: 479.14, left_mass_kg: 277.14, right_mass_kg: 0, center_mass_kg: 202,
    imbalance_kg: 277.14, known_mass_kg: 479.14, complete: true,
  });
});

test('F-15E conflicting adjacent missiles are removed only in a confirmable proposal', () => {
  const before = Object.freeze({ 11: 'aim_9l_slot11', 13: 'aim_9l_default' });
  const proposal = previewCustomLoadoutSelection(f15, before, 12, 'us_gbu_12_slot12');
  assert.deepEqual(before, { 11: 'aim_9l_slot11', 13: 'aim_9l_default' });
  assert.deepEqual(proposal.before, before);
  assert.deepEqual(proposal.after, { 6: 'sniper', 12: 'us_gbu_12_slot12' });
  assert.equal(proposal.requiresConfirmation, true);
  assert.equal(proposal.validation.valid, true);
  assert.deepEqual([...proposal.changedSlots].sort((a, b) => a - b), [6, 11, 12, 13]);
  assert.ok(proposal.reasons.length >= 2);
  assert.ok(proposal.changes.some((change) => change.slot === 11 && change.before === 'aim_9l_slot11' && change.after === null));
});

test('one-way game exclusions also work when selecting the missile after the bomb', () => {
  const proposal = previewCustomLoadoutSelection(f15, { 6: 'sniper', 12: 'us_gbu_12_slot12' }, 11, 'aim_9l_slot11');
  assert.deepEqual(proposal.after, { 6: 'sniper', 11: 'aim_9l_slot11' });
  assert.equal(proposal.requiresConfirmation, true);
  assert.equal(proposal.validation.valid, true);
  const issues = validateCustomLoadout(f15, { 6: 'sniper', 11: 'aim_9l_slot11', 12: 'us_gbu_12_slot12' }).issues;
  assert.deepEqual(issues.filter((issue) => issue.code === 'excluded-option').map((issue) => [...issue.slots].sort((a, b) => a - b)), [[11, 12]]);
});

test('replacing countermeasures with required Sniper needs confirmation', () => {
  const proposal = previewCustomLoadoutSelection(f15, { 6: 'ltc_left' }, 12, 'us_gbu_12_slot12');
  assert.equal(proposal.after[6], 'sniper');
  assert.equal(proposal.requiresConfirmation, true);
  assert.match(proposal.reasons.join('\n'), /替换/);
  assert.ok(codes(f15, { 6: 'ltc_left', 12: 'us_gbu_12_slot12' }).includes('dependency-conflict'));
});

test('JH-7A removing K/ADC03A removes every selected bomb requiring it', () => {
  const before = { 2: 'ls250', 4: 'ls250', 5: 'k_adc03a', 7: 'ls250', 9: 'ls250' };
  const proposal = previewCustomLoadoutSelection(jh7, before, 5, null);
  assert.deepEqual(proposal.after, {});
  assert.equal(proposal.requiresConfirmation, true);
  assert.equal(proposal.validation.valid, true);
  assert.equal(Object.keys(before).length, 5);
  assert.equal(proposal.reasons.length, 4);
  const missing = validateCustomLoadout(jh7, { 2: 'ls250' });
  assert.equal(missing.valid, false);
  assert.ok(missing.issues.some((issue) => issue.code === 'missing-dependency' && issue.slots.includes(2) && issue.slots.includes(5)));
});

test('JH-7A mutually dependent wing tanks are installed and removed as a pair', () => {
  const added = previewCustomLoadoutSelection(jh7, {}, 3, 'ptb_slot3');
  assert.deepEqual(added.after, { 3: 'ptb_slot3', 8: 'ptb_slot8' });
  assert.equal(added.requiresConfirmation, false);
  assert.equal(added.validation.valid, true);
  assert.equal(added.validation.totals.imbalance_kg, 0);
  const removed = previewCustomLoadoutSelection(jh7, added.after, 8, null);
  assert.deepEqual(removed.after, {});
  assert.equal(removed.requiresConfirmation, true);
  const again = previewCustomLoadoutSelection(jh7, added.after, 3, 'ptb_slot3');
  assert.deepEqual(again.after, added.after);
  assert.deepEqual(again.changedSlots, []);
  assert.equal(again.requiresConfirmation, false);
});

test('display-tier replacement clears another physical slot without treating it as another pylon', () => {
  const data = structuredClone(f15);
  const podSlot = data.slots.find((slot) => slot.id === 6)!;
  data.slots.push({ ...structuredClone(podSlot), id: 60 });
  const proposal = previewCustomLoadoutSelection(data, { 6: 'sniper' }, 60, 'ltc_left');
  assert.deepEqual(proposal.after, { 60: 'ltc_left' });
  assert.equal(proposal.requiresConfirmation, false);
  assert.equal(proposal.validation.valid, true);
  assert.deepEqual(proposal.changedSlots.sort((a, b) => a - b), [6, 60]);
  assert.ok(codes(data, { 6: 'sniper', 60: 'ltc_left' }).includes('tier-conflict'));
});

test('real JH-7A heavy symmetric selection reports total and both wing limits, not imbalance', () => {
  const selection = { 1: 'pl5b_wing', 2: 'ls250', 3: 'ls1000', 4: '250_4_x6', 5: 'k_adc03a', 6: 'ptb_slot6', 7: '250_4_x6', 8: 'ls1000', 9: 'ls250', 10: 'pl5b_wing' };
  const result = validateCustomLoadout(jh7, selection);
  assert.equal(result.totals.mass_kg, 6080);
  assert.equal(result.totals.left_mass_kg, 2874.5);
  assert.equal(result.totals.right_mass_kg, 2874.5);
  assert.equal(result.totals.center_mass_kg, 331);
  assert.equal(result.totals.imbalance_kg, 0);
  assert.deepEqual(result.issues.map((issue) => issue.code), ['over-total-mass', 'over-left-mass', 'over-right-mass']);
  assert.ok(result.issues.every((issue) => issue.message && issue.slots.length && issue.value! > issue.limit!));
});

test('the game center-mass flag applies to the whole display tier, including alternate physical slots', () => {
  const data = structuredClone(f15);
  const podSlot = data.slots.find((slot) => slot.id === 6)!;
  data.slots.push({ ...structuredClone(podSlot), id: 60, not_for_imbalance: false });
  const result = validateCustomLoadout(data, { 60: 'sniper' });
  assert.equal(result.totals.center_mass_kg, 202);
  assert.equal(result.totals.right_mass_kg, 0);
  assert.equal(result.totals.imbalance_kg, 0);
});

test('real JH-7A asymmetric load remains editable while invalid for saving', () => {
  const before = { 3: 'ls1000', 5: 'k_adc03a' };
  const proposal = previewCustomLoadoutSelection(jh7, before, 4, '250_4_x6');
  assert.equal(proposal.after[4], '250_4_x6');
  assert.equal(proposal.requiresConfirmation, false);
  assert.equal(proposal.validation.valid, false);
  assert.equal(proposal.validation.totals.imbalance_kg, 2530);
  assert.deepEqual(proposal.validation.issues.map((issue) => issue.code), ['over-imbalance']);
});

test('unknown mass is never treated as zero or accepted for saving', () => {
  const data = structuredClone(jh7);
  const option = data.slots.find((slot) => slot.id === 2)!.options.find((option) => option.id === 'ls250')!;
  option.mass_kg = null;
  option.weight_complete = false;
  const result = validateCustomLoadout(data, { 2: 'ls250', 5: 'k_adc03a' });
  assert.equal(result.valid, false);
  assert.equal(result.totals.complete, false);
  assert.equal(result.totals.mass_kg, null);
  assert.equal(result.totals.right_mass_kg, null);
  assert.equal(result.totals.center_mass_kg, 227);
  assert.equal(result.totals.known_mass_kg, 227);
  assert.equal(result.totals.imbalance_kg, null);
  assert.deepEqual(result.issues.map((issue) => issue.code), ['unknown-mass']);
});

test('missing limits are unrestricted, equal limits pass, and invalid IDs cannot be saved', () => {
  const data = structuredClone(jh7);
  data.limits = { max_mass_kg: 487, max_left_mass_kg: null, max_right_mass_kg: 260, max_imbalance_kg: 260 };
  assert.equal(validateCustomLoadout(data, { 2: 'ls250', 5: 'k_adc03a' }).valid, true);
  assert.ok(codes(data, { 2: 'not_a_game_preset' }).includes('unknown-option'));
  assert.ok(codes(data, { 999: 'ls250' }).includes('unknown-slot'));
  assert.equal(validateCustomLoadout(data, {}).valid, true);
});


test('visual conflict pairs preserve forward and reverse game references without mutating the selection', () => {
  const forward = previewCustomLoadoutSelection(f15, { 11: 'aim_9l_slot11' }, 12, 'us_gbu_12_slot12');
  const reverse = previewCustomLoadoutSelection(f15, { 6: 'sniper', 12: 'us_gbu_12_slot12' }, 11, 'aim_9l_slot11');
  for (const proposal of [forward, reverse]) {
    assert.equal(proposal.conflicts.length, 1);
    assert.deepEqual(proposal.conflicts[0].source, { slot: 12, option: 'us_gbu_12_slot12' });
    assert.deepEqual(proposal.conflicts[0].target, { slot: 11, option: 'aim_9l_slot11' });
    assert.ok(proposal.conflictReasons.includes(proposal.conflicts[0].reason));
  }
});

test('visual conflicts deduplicate symmetric bans and never label dependency removal as a conflict', () => {
  const data = structuredClone(f15);
  data.slots.find((slot) => slot.id === 11)!.options.find((option) => option.id === 'aim_9l_slot11')!.excludes.push({ slot: 12, option: 'us_gbu_12_slot12' });
  const proposal = previewCustomLoadoutSelection(data, { 11: 'aim_9l_slot11' }, 12, 'us_gbu_12_slot12');
  assert.equal(proposal.conflicts.length, 1);
  assert.equal(proposal.conflictReasons.length, 2);
  assert.deepEqual(proposal.after, { 6: 'sniper', 12: 'us_gbu_12_slot12' });
  const dependency = previewCustomLoadoutSelection(jh7, { 2: 'ls250', 5: 'k_adc03a' }, 5, null);
  assert.deepEqual(dependency.conflicts, []);
  assert.deepEqual(dependency.conflictReasons, []);
  assert.equal(dependency.reasons.length, 1);
  const unknown = previewCustomLoadoutSelection(f15, {}, 999, 'unknown');
  assert.deepEqual(unknown.conflicts, []);
});
