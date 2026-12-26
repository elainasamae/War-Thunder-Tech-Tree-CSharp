import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveConflicts } from '../src/paint/restore';
import { inspectPart, linkedInk, overlayIntent } from '../src/paint/preflight';
import type { Stroke } from '../src/paint/project';
import { USED, MIRRORED, REPEATED } from '../src/paint/coverage';

test('A shared texel keeps the drawing unless all its places want the same look', () => {
  const look = new Uint8Array(16).fill(255);
  // Paint is wanted at the first three texels.
  const receivers = new Uint8Array([255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 0, 255]);
  const opaque = (pixels: Uint8Array) => [...pixels].filter((_, i) => i % 4 === 3);
  const plain = look.slice();
  resolveConflicts(plain, receivers);
  assert.deepEqual(opaque(plain), [0, 0, 0, 255]);
  const low = new Uint8Array([200, 20, 20, 255, 60, 60, 40, 255, 90, 90, 90, 255, 0, 0, 0, 255]),
    high = new Uint8Array([210, 30, 25, 255, 200, 60, 40, 255, 90, 90, 200, 255, 255, 0, 0, 255]);
  resolveConflicts(look, receivers, [low, high]);
  assert.deepEqual(opaque(look), [255, 0, 0, 255]);
});
test('Opaque fixed colour masks camouflage; only actual ink on reused pixels counts', () => {
  const data = new Uint8ClampedArray(24);
  data[11] = 255;
  data[15] = 100;
  data[19] = 255;
  const marks = new Uint8Array([
    USED,
    USED,
    USED | MIRRORED,
    USED | REPEATED,
    USED,
    USED | REPEATED,
  ]);
  const actual = inspectPart(data, marks, new Uint8Array([2, 1, 2, 0, 2, 0]));
  assert.deepEqual(actual, {
    direct: 1,
    edge: 1,
    shared: 2,
    linked: 0,
    pixels: new Uint8Array([255, 80, 160, 160, 0, 0]),
  });
  assert.equal(inspectPart(new Uint8ClampedArray(24), marks).pixels, undefined);
});

const stroke = (linked: boolean, texels: number[], opacity = 1, erase = false): Stroke => ({
  linked,
  erase,
  color: '#123456',
  opacity,
  cover: new Map([['body', { texels, amount: texels.map(() => 255), owner: texels.map(() => 0) }]]),
});

test('only visibly linked pixels are exempt, even when other ink uses the same texture', () => {
  const marks = new Uint8Array([REPEATED, MIRRORED, REPEATED, REPEATED, REPEATED, USED]);
  const rgba = new Uint8ClampedArray(24).fill(255);
  const sequence = [
    stroke(false, [1, 2, 3]),
    stroke(true, [0, 1, 2, 4, 5], 0.5),
    stroke(true, [2]),
    stroke(true, [4], 1, true),
    stroke(false, [4]),
  ];
  const mask = linkedInk(sequence, () => marks).get('body');
  const report = inspectPart(rgba, marks, undefined, mask);
  assert.equal(report.linked, 2);
  assert.equal(report.shared, 3);
  assert.deepEqual(report.pixels, new Uint8Array([0, 160, 0, 160, 160, 0]));
  assert.equal(inspectPart(rgba, marks).shared, 5);
  assert.equal(linkedInk([stroke(false, [1])], () => marks).size, 0);
});

test('linked paint cannot mask an independent bake difference or a non-linked decal', () => {
  const marks = new Uint8Array([REPEATED, REPEATED, REPEATED]);
  const mask = linkedInk([stroke(true, [0, 1, 2])], () => marks).get('body')!;
  const rgba = new Uint8ClampedArray(12).fill(120);
  const risk = inspectPart(rgba, marks, new Uint8Array([2, 1, 0]), mask);
  assert.deepEqual(risk.pixels, new Uint8Array([255, 80, 0]));
  mask[0] = overlayIntent(mask[0], 120, 0, 0);
  mask[1] = overlayIntent(mask[1], 120, 128, 10);
  mask[2] = overlayIntent(0, 120, 128, 0);
  assert.deepEqual(inspectPart(rgba, marks, undefined, mask).pixels, new Uint8Array([0, 160, 160]));
  mask[1] = overlayIntent(mask[1], 120, 255, 0);
  mask[2] = overlayIntent(0, 0, 128, 0);
  assert.equal(inspectPart(rgba, marks, undefined, mask).pixels, undefined);
});
