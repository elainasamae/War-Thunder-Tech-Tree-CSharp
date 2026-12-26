import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { widen } from '../src/paint/brush';
import { fieldOf } from '../src/paint/pace';
import { joined } from '../src/paint/sheets';

/** Numbers that look random and are the same each time. */
function dice(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

test('changed squares go to the graphics card once each, in rectangles', () => {
  const next = dice(7),
    across = 16;
  for (let round = 0; round < 40; round++) {
    const squares = new Set<number>();
    for (let k = 0; k < 90; k++) squares.add(Math.floor(next() * across * across));
    const sent: number[] = [];
    for (const [x, y, w, h] of joined(squares, across)) {
      assert(x + w <= across);
      for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) sent.push(v * across + u);
    }
    assert.deepEqual(
      sent.sort((a, b) => a - b),
      [...squares].sort((a, b) => a - b),
    );
  }
  assert.deepEqual(joined([0, 1, 2, 16, 17, 18, 32, 33, 34], across), [[0, 0, 3, 3]]);
});

test('the greatest and the least value around each cell', () => {
  const next = dice(11),
    [cols, rows] = [23, 17];
  const values = Float32Array.from({ length: cols * rows }, () => {
    const value = next();
    return value < 0.2 ? -Infinity : value > 0.9 ? Infinity : Math.round(value * 9) - 4;
  });
  for (const [reachX, reachY] of [
    [0, 0],
    [1, 3],
    [5, 2],
    [40, 40],
  ])
    for (const least of [false, true]) {
      const found = widen(values, cols, rows, reachX, reachY, least);
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          let best = values[y * cols + x];
          for (let v = Math.max(0, y - reachY); v <= Math.min(rows - 1, y + reachY); v++)
            for (let u = Math.max(0, x - reachX); u <= Math.min(cols - 1, x + reachX); u++)
              best = (least ? Math.min : Math.max)(best, values[v * cols + u]);
          assert.equal(found[y * cols + x], best);
        }
    }
});

test('where something in space shows in a view', () => {
  const camera = new T.PerspectiveCamera(90, 2, 0.1, 100);
  camera.position.set(0, 0, 10);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const view = { camera, x: 100, y: 50, width: 400, height: 200 },
    box = (...at: number[]) =>
      new T.Box3(new T.Vector3(...at.slice(0, 3)), new T.Vector3(...at.slice(3)));
  // Ten metres away the view is 40 by 20 metres large.
  const field = fieldOf(box(-1, -1, 0, 1, 1, 0), view)!;
  assert.deepEqual(field, { left: 288, low: 138, right: 312, top: 162 });
  assert.equal(fieldOf(box(60, 0, 0, 61, 1, 0), view), undefined);
  assert.equal(fieldOf(new T.Box3(), view), undefined);
  // Around the eye it can be anywhere.
  assert.deepEqual(fieldOf(box(-1, -1, 0, 1, 1, 12), view), {
    left: 100,
    low: 50,
    right: 500,
    top: 250,
  });
});
