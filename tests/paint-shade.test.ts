import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { shaded } from '../src/paint/shade';

/** One texel of paint over one texel of a part's texture. */
function shown(paint: number[], own: number[], neutral = new T.Color('#808080')) {
  const layer = { width: 1, height: 1, data: new Uint8ClampedArray(paint) },
    result = shaded(layer, new Uint8ClampedArray(own), neutral);
  assert.deepEqual([...layer.data], paint, 'the drawing itself stays as it is');
  return [...result.data];
}
const near = (found: number[], wanted: number[], by = 2) =>
  assert(
    found.every((value, k) => Math.abs(value - wanted[k]) <= by),
    `${found} instead of ${wanted}`,
  );

test('paint on a part has the shade that the camouflage has there', () => {
  near(shown([255, 80, 67, 255], [128, 128, 128, 255]), [255, 80, 67, 255]);
  // Half as much light on dirt, which are 188 of 255 steps.
  const half = Math.round(255 * (1.055 * (0.21586 / 2) ** (1 / 2.4) - 0.055));
  near(shown([255, 255, 255, 200], [half, half, half, 255]), [188, 188, 188, 200]);
  near(shown([255, 0, 0, 255], [255, 255, 255, 255]), [255, 0, 0, 255]);
});
test('rubber and bare metal of a part that takes no camouflage take the colour as it is', () => {
  near(shown([255, 80, 67, 255], [20, 20, 20, 128]), [255, 80, 67, 255], 0);
  assert.deepEqual(shown([9, 9, 9, 0], [20, 20, 20, 255]), [9, 9, 9, 0]);
});
