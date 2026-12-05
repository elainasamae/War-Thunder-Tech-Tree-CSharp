import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { equipmentCards } from '../src/tree/equipmentCards';
import type { JsonObject } from '../src/tree/types';

test('countermeasure capability and dispenser share one card while keeping the total and details', () => {
  const capability = { id: 'countermeasures', label: '红外干扰弹/箔条', present: true };
  const radar = { id: 'radar-warning-receiver', label: '雷达告警接收机', present: true };
  const dispenser = { id: 'countermeasure-dispenser', label: '干扰弹投放器（共 270）', present: true };
  const original = [capability, radar, dispenser];
  const before = structuredClone(original);
  const cards = equipmentCards(original);
  assert.equal(cards.length, 2);
  assert.equal(cards[0].id, 'countermeasure-dispenser');
  assert.equal(cards[0].label, capability.label);
  assert.equal(cards[0].detailLabel, dispenser.label);
  assert.equal(cards[0].present, true);
  assert.equal(cards[1], radar);
  assert.deepEqual(original, before);
});

test('a lone capability or dispenser and unrelated equipment stay unchanged', () => {
  for (const equipment of [
    [],
    [{ id: 'countermeasures', label: '红外干扰弹/箔条', present: true }],
    [{ id: 'countermeasure-dispenser', label: '干扰弹投放器（2×30）', present: true }],
    [{ id: 'night-vision', label: '夜视仪', present: true }],
  ]) assert.equal(equipmentCards(equipment), equipment);
});

test('merging preserves modes, specifications and dispenser quantities, including reversed order', () => {
  const rows = [{ name: 'receiver', rows: [['range', '12 km']] }];
  const cards = equipmentCards([
    { id: 'countermeasure-dispenser', label: '干扰弹投放器（2×30）', present: false,
      modes: ['自动'], specs: rows, quantity: { perSalvo: 2, total: 60 } },
    { id: 'countermeasures', label: '红外干扰弹/箔条', present: true,
      modes: ['自动', '手动'], specs: [...rows, { name: 'extra', rows: [['type', 'chaff']] }] },
  ]);
  assert.equal(cards.length, 1);
  assert.equal(cards[0].present, true);
  assert.deepEqual(cards[0].quantity, { perSalvo: 2, total: 60 });
  assert.deepEqual(cards[0].modes, ['自动', '手动']);
  assert.equal((cards[0].specs as unknown[]).length, 2);
});

test('all shipped vehicles retain every unrelated equipment card and source data', () => {
  const source = JSON.parse(readFileSync('Data/vehicle-auxiliary-equipment.json', 'utf8'));
  let merged = 0;
  for (const vehicle of Object.values(source.vehicles) as JsonObject[]) {
    const equipment = vehicle.equipment as JsonObject[];
    const before = JSON.stringify(vehicle);
    const cards = equipmentCards(equipment);
    const pair = equipment.some((entry) => entry.id === 'countermeasures') &&
      equipment.some((entry) => entry.id === 'countermeasure-dispenser');
    assert.equal(cards.length, equipment.length - (pair ? 1 : 0));
    assert.equal(JSON.stringify(vehicle), before);
    for (const entry of equipment.filter((entry) =>
      entry.id !== 'countermeasures' && entry.id !== 'countermeasure-dispenser')) {
      assert.ok(cards.includes(entry));
    }
    if (pair) {
      merged++;
      assert.equal(cards.filter((entry) => entry.id === 'countermeasure-dispenser').length, 1);
      assert.equal(cards.find((entry) => entry.id === 'countermeasure-dispenser')!.detailLabel,
        equipment.find((entry) => entry.id === 'countermeasure-dispenser')!.label);
    }
  }
  assert.ok(merged > 100);
});
