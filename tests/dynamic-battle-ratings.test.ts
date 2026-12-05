import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error The update tools are plain JavaScript modules.
import { dynamicBattleRating } from '../tools/dynamic-battle-ratings.mjs';
// @ts-expect-error The update tools are plain JavaScript modules.
import { syncTree } from '../tools/update-tech-trees.mjs';
import { battleRatingLabel, modificationBattleRating } from '../src/tree/battleRatings';
import type { Vehicle } from '../src/tree/types';
const cost = { economicRankArcade: 24, economicRankHistorical: 24, economicRankSimulation: 24, economicRankTankHistorical: 25, economicRankTankSimulation: 25, modifications: { bomb: { addMrank: 4 }, missile: { addMrank: 6 }, advanced: { addMrank: 7 }, engine: {} } };
const vehicle = { unit_id: 'test', battle_rating_rb: '9.0', dynamic_battle_rating: dynamicBattleRating(cost) } as Vehicle;
test('custom battle ratings use the highest distinct rank offset, never add modification offsets', () => {
  assert.equal(battleRatingLabel(vehicle, 'rb'), '9.0–11.3');
  assert.equal(battleRatingLabel(vehicle, 'trb'), '9.3–11.7');
  assert.equal(modificationBattleRating(vehicle, 'bomb', 'trb'), '10.7');
  assert.equal(modificationBattleRating(vehicle, 'missile', 'trb'), '11.3');
  assert.equal(modificationBattleRating(vehicle, 'advanced', 'trb'), '11.7');
  assert.equal(modificationBattleRating(vehicle, 'engine', 'rb'), null);
});
test('air and ground modes retain their own base ranks and fallback exactly before rounding', () => {
  const d = dynamicBattleRating({ ...cost, economicRankTankHistorical: undefined, economicRankTankSimulation: 0 });
  assert.equal(d.base_ranks.trb, 24);
  assert.equal(d.base_ranks.tsb, 0);
  assert.equal(battleRatingLabel({ ...vehicle, dynamic_battle_rating: d }, 'tsb'), '1.0–3.3');
  const su = { ...vehicle, dynamic_battle_rating: dynamicBattleRating({ ...cost, economicRankHistorical: 29, economicRankTankHistorical: 33, modifications: { kh38mt: { addMrank: 3 }, kh38ml: { addMrank: 3 } } }) };
  assert.equal(battleRatingLabel(su, 'rb'), '10.7–11.7');
  assert.equal(battleRatingLabel(su, 'trb'), '12.0–13.0');
});
test('non-dynamic vehicles and absent modes preserve their existing single rating', () => {
  assert.equal(dynamicBattleRating({ ...cost, modifications: {} }), null);
  assert.equal(battleRatingLabel({ ...vehicle, dynamic_battle_rating: undefined }, 'rb'), '9.0');
  assert.equal(battleRatingLabel({ ...vehicle, dynamic_battle_rating: undefined }, 'sb'), '—');
  assert.equal(dynamicBattleRating({ ...cost, modifications: { x: { addMrank: 0 } } }), null);
});
test('unrecognized dynamic rank schema fails rather than manufacturing ratings', () => {
  for (const addMrank of [-1, 0.3, '3', [3], NaN]) assert.throws(() => dynamicBattleRating({ ...cost, modifications: { x: { addMrank } } }));
  assert.throws(() => dynamicBattleRating({ ...cost, economicRankHistorical: undefined }));
});
test('tree synchronization refreshes and removes outdated rules without changing ordinary BR fields', () => {
  const tree = { vehicles: [{ ...vehicle, rank: 'I', rank_number: 1, tree_section: 'researchable', tree_row: 1, tree_column: 1, tree_order: 0 }], groups: {} };
  const branch = { range: [{ test: { rank: 1 } }] };
  syncTree(tree, branch, new Map([['test', cost]]), new Map(), 'test');
  assert.deepEqual(tree.vehicles[0].dynamic_battle_rating, dynamicBattleRating(cost));
  assert.equal(tree.vehicles[0].battle_rating_rb, '9.0');
  syncTree(tree, branch, new Map([['test', { ...cost, modifications: {} }]]), new Map(), 'test');
  assert.equal(tree.vehicles[0].dynamic_battle_rating, undefined);
});
