import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { pickSurface, refitMask, setupMask, setupOf, toggled } from '../src/paint/armor';
/** Of a vehicle with a side kit that replaces panels, and with a mine plate. */
function hit(group: string, distance: number): T.Intersection {
  const parent = new T.Group(),
    object = new T.Mesh();
  parent.userData.paintGroup = group;
  parent.add(object);
  return { object, distance, point: new T.Vector3() };
}
const plain = setupOf([false, false]),
  kit = setupOf([true, false]),
  mine = setupOf([false, true]),
  both = setupOf([true, true]);
test('a hidden kit cannot take a paint hit but is known to cover the original part', () => {
  const hits = [hit('20', 1), hit('00', 2)];
  const stock = pickSurface(hits, mine)!;
  assert.equal(stock.hit, hits[1]);
  assert.equal(stock.surface.visibleIn & (plain | kit | mine | both), plain | mine);
  assert.equal(stock.surface.mountedIn & (plain | kit | mine | both), plain | kit | mine | both);
  assert.equal(pickSurface(hits, kit)?.hit, hits[0]);
});
test('replacement panels and mine protection have independent visibility', () => {
  const hits = [hit('10', 1), hit('02', 2), hit('20', 3)];
  assert.equal(pickSurface(hits, both)?.hit, hits[1]);
  assert.equal(pickSurface(hits, kit)?.hit, hits[2]);
  assert.equal(pickSurface([hits[0]], mine)?.hit, hits[0]);
  assert.equal(pickSurface([hits[0]], kit), undefined);
});
test('a piece that two modifications rule needs both of them', () => {
  const { object } = hit('21', 1);
  assert.deepEqual(
    [plain, kit, mine, both].map((setup) => !!(setupMask(object) & setup)),
    [false, true, false, false],
  );
  assert.equal(refitMask(object), 1);
  assert.equal(refitMask(hit('22', 1).object), 3);
});
test('one modification can be changed without the others', () => {
  assert.equal(toggled(kit, 0), plain);
  assert.equal(toggled(kit, 1), both);
  assert.equal(toggled(setupOf([true, true, true]), 2), setupOf([true, true, false]));
});
