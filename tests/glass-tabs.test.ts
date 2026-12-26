import assert from 'node:assert/strict';
import test from 'node:test';
import { dragged, glide } from '../src/shared/glass-tabs.ts';

const near = { left: 3, right: 113 }, far = { left: 200, right: 340 };
const ways = [[near, far], [far, near], [{ left: 3, right: 33 }, { left: 35, right: 65 }]] as const;

test('the mark starts on the old button, ends exactly on the new one and shows no glass at both ends', () => {
  for (const [from, to] of ways) {
    const way = glide(from, to);
    assert.deepEqual(way[0], { ...from, done: 0, glass: 0 });
    assert.deepEqual(way.at(-1), { ...to, done: 1, glass: 0 });
    assert.ok(Math.max(...way.map(({ glass }) => glass)) > 0.95);
  }
});

test('the mark slides: always onwards, never past its end, no sudden step', () => {
  for (const [from, to] of ways) {
    const way = glide(from, to), sign = Math.sign(to.left - from.left);
    for (let frame = 1; frame < way.length; frame++) for (const edge of ['left', 'right'] as const) {
      const step = (way[frame][edge] - way[frame - 1][edge]) * sign, whole = Math.abs(to[edge] - from[edge]);
      assert.ok(step >= 0, `${edge} goes back in frame ${frame}`);
      assert.ok(step < whole * 0.09, `${edge} jumps in frame ${frame}`);
      assert.ok((to[edge] - way[frame][edge]) * sign >= 0, `${edge} overshoots`);
    }
  }
});

test('the edge in front runs a little ahead, so the drop stretches on the way', () => {
  for (const [from, to] of ways) {
    const widest = Math.max(...glide(from, to).map(({ left, right }) => right - left)), rest = Math.max(from.right - from.left, to.right - to.left);
    assert.ok(widest > rest + 2 && widest < rest * 1.5);
  }
});

test('a dragged mark is as wide as the buttons under it and never leaves the control', () => {
  const places = [{ left: 4, right: 94 }, { left: 96, right: 132 }, { left: 134, right: 170 }];
  assert.deepEqual(dragged(places, 49), places[0]);
  assert.deepEqual(dragged(places, 114), places[1]);
  assert.deepEqual(dragged(places, 152), places[2]);
  const between = dragged(places, 81.5);
  assert.equal(between.right - between.left, 63, 'half way between 90 and 36');
  assert.deepEqual(dragged(places, -500), places[0]);
  assert.deepEqual(dragged(places, 500), places[2]);
});
