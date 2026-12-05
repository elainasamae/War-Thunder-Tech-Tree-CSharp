import test from 'node:test';
import assert from 'node:assert/strict';
import { customLoadoutBase } from '../src/tree/customLoadoutBase';
import type { BattleZoneTargets } from '../src/tree/customLoadoutTypes';

const targets: BattleZoneTargets = {
  mode: 'air_realistic', burnout_remaining_fraction: 0.05,
  variants: [{ id: 'room-low', label: '较低血量战区', health: 10000, room_br_min: 1, room_br_max: 2 }],
};

test('the requested five percent allowance is inclusive and never rounds insufficient damage up', () => {
  assert.equal(customLoadoutBase(targets, 9500, true)?.status, 'sufficient');
  assert.equal(customLoadoutBase(targets, 9499.999999, true)?.status, 'insufficient');
  assert.equal(customLoadoutBase(targets, 10000, true)?.status, 'sufficient');
  assert.equal(customLoadoutBase(targets, 0, true)?.status, 'insufficient');
  assert.equal(customLoadoutBase(targets, 9500, true)?.variants[0].requiredDamage, 9500);
});

test('every room is compared independently while the highest health controls the main color', () => {
  const rooms: BattleZoneTargets = { ...targets, variants: [...targets.variants,
    { id: 'room-high', label: '较高血量战区', health: 20000 },
    { id: 'room-middle', label: '中等血量战区', health: 15000 }], note: '不同房间的战区血量可能不同。' };
  const before = structuredClone(rooms);
  const mixed = customLoadoutBase(rooms, 15000, true)!;
  assert.equal(mixed.status, 'insufficient');
  assert.equal(mixed.partial, true);
  assert.equal(mixed.highestHealth, 20000);
  assert.deepEqual(mixed.variants.map(row => [row.id, row.status]), [
    ['room-high', 'insufficient'], ['room-middle', 'sufficient'], ['room-low', 'sufficient'],
  ]);
  assert.equal(mixed.note, rooms.note);
  assert.equal(customLoadoutBase(rooms, 19000, true)?.status, 'sufficient');
  assert.equal(customLoadoutBase(rooms, 19000, true)?.partial, false);
  assert.deepEqual(rooms, before, 'render ordering must not mutate downloaded data');
});

test('unknown or incomplete damage cannot turn any room green, even if a partial sum is large', () => {
  for (const damage of [null, Number.NaN, Infinity, -1]) {
    const result = customLoadoutBase(targets, damage, true)!;
    assert.equal(result.status, 'unknown');
    assert.equal(result.variants[0].status, 'unknown');
    assert.equal(result.partial, false);
  }
  assert.equal(customLoadoutBase(targets, 999999, false)?.status, 'unknown');
});

test('legacy files without a target profile do not acquire an invented HP or red/green status', () => {
  assert.equal(customLoadoutBase(undefined, 1000000, true), null);
  assert.equal(customLoadoutBase(undefined, 0, true), null);
});

test('legacy cached high-tier profiles preserve the inclusive five percent estimate', () => {
  const normal: BattleZoneTargets = { ...targets, variants: [{ id: 'hp_25900', label: '重生战区', health: 25900 }] };
  for (const damage of [0, 14784, 20556, 24604.999999]) {
    const result = customLoadoutBase(normal, damage, true)!;
    assert.equal(result.status, 'insufficient');
    assert.equal(result.partial, false);
    assert.equal(result.variants.length, 1);
  }
  for (const damage of [24605, 25767, 44350]) assert.equal(customLoadoutBase(normal, damage, true)?.status, 'sufficient');
});

test('native burnout requires strictly less than ten percent HP while a direct kill always succeeds', () => {
  const normal: BattleZoneTargets = { ...targets, burnout_remaining_fraction: 0.1, burnout_requires_strictly_below: true,
    variants: [{ id: 'hp_25900', label: '重生战区', health: 25900 }] };
  for (const damage of [0, 12188, 14784, 20556, 23309.999999, 23310]) {
    const result = customLoadoutBase(normal, damage, true)!;
    assert.equal(result.status, 'insufficient', String(damage));
    assert.equal(result.variants[0].requiredDamage, 23310);
  }
  for (const damage of [23310.01, 23311, 24376, 25767, 25900, 44350]) {
    assert.equal(customLoadoutBase(normal, damage, true)?.status, 'sufficient', String(damage));
  }
  const old = { ...normal, burnout_remaining_fraction: 0.05 as const, burnout_requires_strictly_below: undefined };
  assert.equal(customLoadoutBase(old, 24376, true)?.status, 'insufficient', 'old metadata must not silently acquire the native threshold');
  assert.equal(customLoadoutBase(old, 24605, true)?.status, 'sufficient');
});

test('native alternate HP values retain independent strict colors and incomplete damage stays gray', () => {
  const normal: BattleZoneTargets = { ...targets, burnout_remaining_fraction: 0.1, burnout_requires_strictly_below: true,
    variants: [{ id: 'hp_4000', label: '重生战区', health: 4000 }, { id: 'hp_6000', label: '重生战区', health: 6000 }] };
  const colors = (damage: number) => customLoadoutBase(normal, damage, true)!.variants.map(v => [v.health, v.status]);
  assert.deepEqual(colors(3600), [[6000, 'insufficient'], [4000, 'insufficient']]);
  assert.deepEqual(colors(3600.01), [[6000, 'insufficient'], [4000, 'sufficient']]);
  assert.deepEqual(colors(4544), [[6000, 'insufficient'], [4000, 'sufficient']]);
  assert.deepEqual(colors(5400), [[6000, 'insufficient'], [4000, 'sufficient']]);
  assert.deepEqual(colors(5400.01), [[6000, 'sufficient'], [4000, 'sufficient']]);
  assert.equal(customLoadoutBase(normal, 4544, true)?.status, 'insufficient');
  assert.equal(customLoadoutBase(normal, 5400.01, true)?.status, 'sufficient');
  for (const [damage, complete] of [[null, true], [NaN, true], [Infinity, true], [-1, true], [100000, false]] as const) {
    const result = customLoadoutBase(normal, damage, complete)!;
    assert.equal(result.status, 'unknown');
    assert.ok(result.variants.every(v => v.status === 'unknown'));
  }
});

test('unsupported burnout metadata combinations cannot report a confirmed color', () => {
  for (const [fraction, strict] of [[0.1, undefined], [0.1, false], [0.05, false], [0, true], [-0.1, true], [1, true], [1.1, true], [Infinity, true], [null, true], [NaN, true], ['0.1', true], [0.1, 'true']]) {
    const result = customLoadoutBase({ ...targets, burnout_remaining_fraction: fraction, burnout_requires_strictly_below: strict } as BattleZoneTargets, 100000, true)!;
    assert.equal(result.status, 'unknown');
    assert.equal(result.highestHealth, null);
    assert.deepEqual(result.variants, []);
  }
});

test('a changed native fraction updates the strict boundary without changing legacy interpretation', () => {
  const native: BattleZoneTargets = { ...targets, burnout_remaining_fraction: 0.08, burnout_requires_strictly_below: true };
  assert.equal(customLoadoutBase(native, 9200, true)?.status, 'insufficient');
  assert.equal(customLoadoutBase(native, 9200.01, true)?.status, 'sufficient');
  assert.equal(customLoadoutBase(native, 10000, true)?.status, 'sufficient');
  native.burnout_remaining_fraction = 0.05;
  assert.equal(customLoadoutBase(native, 9500, true)?.status, 'insufficient', 'an explicit native flag retains the strict trigger');
  assert.equal(customLoadoutBase(native, 9500.01, true)?.status, 'sufficient');
  assert.equal(customLoadoutBase(targets, 9500, true)?.status, 'sufficient', 'an old cached estimate remains inclusive');
});

test('compact alternate HP values have independent colors while the main damage follows the highest HP', () => {
  const normal: BattleZoneTargets = { ...targets, variants: [
    { id: 'hp_6000', label: '重生战区', health: 6000 },
    { id: 'hp_10000', label: '重生战区', health: 10000 },
  ] };
  const mixed = customLoadoutBase(normal, 5700, true)!;
  assert.equal(mixed.status, 'insufficient');
  assert.deepEqual(mixed.variants.map(v => [v.health, v.status]), [[10000, 'insufficient'], [6000, 'sufficient']]);
  assert.equal(customLoadoutBase(normal, 9500, true)?.status, 'sufficient');
  const incomplete = customLoadoutBase(normal, 100000, false)!;
  assert.equal(incomplete.status, 'unknown');
  assert.ok(incomplete.variants.every(v => v.status === 'unknown'));
});

test('one to four reachable health variants use only their own highest HP and retain room maximum BR ranges', () => {
  const available: BattleZoneTargets['variants'] = [
    { id: 'hp_4000', label: '重生战区', health: 4000, room_br_min: 1, room_br_max: 1.7 },
    { id: 'hp_6000', label: '常规战区', health: 6000, room_br_min: 2, room_br_max: 2 },
    { id: 'hp_8000', label: '常规战区', health: 8000, room_br_min: 2.3, room_br_max: 3.3 },
    { id: 'hp_12000', label: '常规战区', health: 12000, room_br_min: 4, room_br_max: 5 },
  ];
  for (let count = 1; count <= 4; count++) {
    const selected: BattleZoneTargets = { ...targets, variants: available.slice(0, count) };
    const highest = available[count - 1].health;
    const result = customLoadoutBase(selected, highest * 0.95, true)!;
    assert.equal(result.variants.length, count, 'no padding or unrelated global HP variants');
    assert.equal(result.highestHealth, highest);
    assert.equal(result.status, 'sufficient');
    assert.equal(result.partial, false);
    for (const row of result.variants) {
      const original = selected.variants.find(variant => variant.id === row.id)!;
      assert.equal(row.room_br_min, original.room_br_min);
      assert.equal(row.room_br_max, original.room_br_max);
    }
    const below = customLoadoutBase(selected, highest * 0.95 - 1, true)!;
    assert.equal(below.status, 'insufficient');
    assert.equal(below.partial, count > 1);
  }
});

test('changing aircraft profiles cannot retain the previous aircraft higher health or room range', () => {
  const high: BattleZoneTargets = { ...targets, variants: [
    { id: 'hp_25900', label: '重生战区', health: 25900, room_br_min: 13.3, room_br_max: 14.3 },
  ] };
  const low: BattleZoneTargets = { ...targets, variants: [
    { id: 'hp_6000', label: '常规战区', health: 6000, room_br_min: 1, room_br_max: 2 },
  ] };
  assert.equal(customLoadoutBase(high, 8000, true)?.status, 'insufficient');
  const next = customLoadoutBase(low, 8000, true)!;
  assert.equal(next.status, 'sufficient');
  assert.deepEqual(next.variants.map(row => [row.health, row.room_br_min, row.room_br_max]), [[6000, 1, 2]]);
});

test('malformed profiles cannot silently discard a harder room and report success', () => {
  for (const bad of [
    null,
    { ...targets, mode: 'arcade' },
    { ...targets, burnout_remaining_fraction: 0.1 },
    { ...targets, variants: [] },
    { ...targets, variants: [...targets.variants, { id: 'bad', label: '未知', health: null }] },
    { ...targets, variants: [...targets.variants, targets.variants[0]] },
    { ...targets, variants: [{ id: 'bad', label: '逆序分房', health: 20000, room_br_min: 5, room_br_max: 3 }] },
    { ...targets, variants: [{ id: 'bad', label: '异常血量', health: Infinity }] },
  ]) {
    const result = customLoadoutBase(bad as BattleZoneTargets, 1000000, true)!;
    assert.equal(result.status, 'unknown');
    assert.equal(result.highestHealth, null);
    assert.deepEqual(result.variants, []);
  }
});
