import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLayout, pageCards } from '../src/tree/layout';
import { countText } from '../src/tree/count-text';
import type { TreeData } from '../src/tree/types';

const at = (width: number) => { Object.assign(globalThis, { innerWidth: width }); return pageCards(); };

test('seven columns fit beside the open sidebar from 1280 pixels', () => {
  for (const width of [1280, 1300, 1363, 1366, 1440]) {
    const cards = at(width);
    const tree = cards.left + 7 * cards.width + 6 * cards.gap + cards.sectionGap + cards.right;
    assert.ok(tree <= width - 238, `${width}: ${tree}`);
  }
  assert.equal(at(1024).width, 146);
});

test("a group's tag stands at the right where the connector turns left", () => {
  const card = (unit_id: string, tree_column: number, tree_row: number, more = {}) => ({
    unit_id, name: unit_id, rank: 'V', rank_number: 5, tree_section: 'regular', tree_column, tree_row,
    group_id: null, requirement_id: null, battle_ratings: {}, ...more,
  });
  const tree = {
    country: 'france', vehicle_type: 'helicopter', vehicles: [
      card('lead', 2, 1, { group_id: 'g' }), card('second', 2, 1, { group_id: 'g', group_order: 1 }),
      card('left', 1, 2, { requirement_id: 'lead' }), card('below', 2, 2, { requirement_id: 'lead' }),
    ],
  } as unknown as TreeData;
  const lead = (data: TreeData) => buildLayout(data, 1200, at(1440)).cards.find((item) => item.groupLead && item.groupCount > 1)!;
  assert.equal(lead(tree).tagRight, true);
  const right = structuredClone(tree);
  right.vehicles.find((vehicle) => vehicle.unit_id === 'left')!.tree_column = 3;
  assert.equal(lead(right).tagRight, false);
});

test('ships and boats are counted with their own word', () => {
  assert.equal(countText('ship', '解锁下一级需 4 辆'), '解锁下一级需 4 艘');
  assert.equal(countText('boat', ' 輛'), ' 艘');
  assert.equal(countText('ship', ' 両'), ' 隻');
  assert.equal(countText('ship', ' vehicles'), ' vehicles');
  assert.equal(countText('ground', '2 辆'), '2 辆');
});
