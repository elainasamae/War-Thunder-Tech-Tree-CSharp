import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import type { Surface } from '../src/paint/brush';
import { findAgain, findParts, otherOnes } from '../src/paint/parts';
import { cutOff, dotsOf } from '../src/paint/fit';

test('a welded fuselage lock follows UV seams and can still open a pre-split project', () => {
  // All five triangles meet the body at the same physical vertices but have distinct UVs.
  const surface = {
    partOf: new Int16Array(5),
    places: new Float32Array([
      -8, 0, -1, -8, 0, 1, 5, 0, 0, -8, 0, -1, -8, 0, -4, -7, 0, -1, -8, 0, 1, -7, 0, 1, -8, 0, 4,
      -8, 0, -1, 3, 0, -10, 2, 0, -1, -8, 0, 1, 2, 0, 1, 3, 0, 10,
    ]),
    texels: Float32Array.from({ length: 30 }, (_, i) => i),
  } as Surface;
  const old = findParts(surface),
    now = findParts(surface, true);
  assert.equal(new Set(old.group).size, 1);
  const [body, left, right, wing, opposite] = now.group;
  assert.equal(new Set(now.group).size, 5);
  assert.equal(now.block(left).wing, '平尾');
  assert.equal(now.block(wing).wing, '机翼');
  assert.equal(otherOnes(now)(left), right);
  assert.equal(otherOnes(now)(wing), opposite);
  assert.equal(findAgain(now, body, old.block(body)), body);
  assert.equal(findAgain(now, left, now.block(left)), left);
});

test('a transparent image keeps single-pixel lines and clipping at both ends', () => {
  const image = createCanvas(1536, 512),
    ctx = image.getContext('2d');
  ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
  ctx.fillRect(0, 277, 1536, 1);
  const { quick, detail } = dotsOf(image as unknown as HTMLCanvasElement);
  const good = new Uint8Array(100).fill(1),
    ground = { cols: 100, rows: 1, width: 1, height: 1, good };
  for (const dots of [quick, detail]) {
    good.fill(1);
    assert.equal(cutOff(ground, dots, [1, 1]), 0);
    good.fill(0, 0, 5);
    good.fill(0, 95);
    const lost = cutOff(ground, dots, [1, 1]);
    assert(lost > 0.07 && lost < 0.13, String(lost));
  }
});
