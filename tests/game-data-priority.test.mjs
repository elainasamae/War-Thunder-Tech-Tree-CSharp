import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeGameRecord } from '../tools/game-data-priority.mjs';

test('game facts win while unsupported Wiki performance stays available', () => {
  const wiki = { source_url: 'https://wiki.warthunder.com/unit/test', crew: 1, maximum_speed: { rb: 900 }, flaps: { 'Air brake': true } };
  const game = { source: 'datamine', fetch_status: 'Game data 2.61', crew: 2, flaps: { 'Air brake': false } };
  const first = mergeGameRecord(wiki, game);
  assert.equal(first.value.crew, 2);
  assert.equal(first.value.flaps['Air brake'], false);
  assert.equal(first.value.maximum_speed.rb, 900);
  assert.equal(first.value.source, 'game+wiki');
  assert.deepEqual(mergeGameRecord(first.value, game, first.overrides), first);
  const second = mergeGameRecord(first.value, { crew: 3 }, first.overrides);
  assert.equal(second.value.crew, 3);
  assert.equal(second.value.flaps['Air brake'], true);
  const gone = mergeGameRecord(second.value, {}, second.overrides);
  assert.equal(gone.value.crew, 1);
});
test('new Wiki refresh replaces the fallback and generated-only fields disappear', () => {
  const old = mergeGameRecord({ crew: 1 }, { crew: 2, length: '5 m' });
  const fresh = mergeGameRecord({ crew: 4 }, { crew: 3 }, old.overrides);
  assert.equal(fresh.overrides[0].previous, 4);
  assert.equal(mergeGameRecord(old.value, {}, old.overrides).value.length, undefined);
  assert.equal(mergeGameRecord({}, { crew: 2 }).value.source, 'datamine');
});
test('removed game equipment overrides stale Wiki features but retains unrelated descriptions', () => {
  const old = {protection:{features:['Composite armour','APS'],support:['Dual control','ESS']}};
  const result = mergeGameRecord(old,{protection:{features:null,support:['ESS']}});
  assert.deepEqual(result.value.protection.features,['Composite armour']);
  assert.deepEqual(result.value.protection.support,['ESS']);
  assert.deepEqual(mergeGameRecord(result.value,{protection:{features:null,support:['ESS']}},result.overrides),result);
});
test('gaps are filled only while nothing else gives the field', () => {
  const gaps = [{ path: ['protection', 'hull'], value: '105 / 80 / 50' }, { path: ['reload'], value: { basic: 6, aces: 6, unit: 's' } }, { path: ['protection', 'turret'], value: null }];
  const game = { source: 'datamine', protection: { crew: 3 } };
  const first = mergeGameRecord({}, game, [], gaps);
  assert.equal(first.value.protection.hull, '105 / 80 / 50');
  assert.deepEqual(first.value.reload, { basic: 6, aces: 6, unit: 's' });
  assert.equal('turret' in first.value.protection, false);
  // The same input again gives the same record, and a value that is gone leaves with it.
  assert.deepEqual(mergeGameRecord(first.value, game, first.overrides, gaps), first);
  assert.equal(mergeGameRecord(first.value, game, first.overrides).value.reload, undefined);
  // Once the Wiki has the page its values stand, also over an empty field of the older record.
  const wiki = mergeGameRecord({ protection: { hull: '100 / 80 / 50' }, reload: null }, game, first.overrides, gaps);
  assert.equal(wiki.value.protection.hull, '100 / 80 / 50');
  assert.deepEqual(wiki.value.reload, { basic: 6, aces: 6, unit: 's' });
  assert.equal(mergeGameRecord(wiki.value, game, wiki.overrides).value.reload, null);
});
test('a field the game says is absent hides the Wiki value and gives it back when that changes', () => {
  const wiki = { reload: { basic: 13, aces: 10, unit: 's' }, main_gun: { first_order: 30 } };
  const first = mergeGameRecord(wiki, { crew: 4 }, [], [], [['reload'], ['main_gun', 'first_order'], ['turret_vertical']]);
  assert.equal(first.value.reload, null);
  assert.equal(first.value.main_gun.first_order, null);
  assert.equal('turret_vertical' in first.value, false);
  assert.deepEqual(mergeGameRecord(first.value, { crew: 4 }, first.overrides, [], [['reload'], ['main_gun', 'first_order'], ['turret_vertical']]), first);
  assert.deepEqual(mergeGameRecord(first.value, { crew: 4 }, first.overrides).value.reload, wiki.reload);
});
