import assert from 'node:assert/strict';
import test from 'node:test';
import { compareSkin, type Views } from '../src/paint/seen';

const SIDE = 8;
const root = (share: number) => Math.round(Math.sqrt(share) * 255);
/** Four bytes as one number, the first one lowest. */
const word = (a: number, b: number, c: number, d: number) =>
  ((d << 24) | (c << 16) | (b << 8) | a) >>> 0;
const layer = (width: number, colour: number[]) => ({
  width,
  height: width,
  data: new Uint8ClampedArray(width * width * 4).map((_, i) => colour[i % 4]),
});
/** One view of 8 × 8 pixels, each on a texel of its own; the workshop shows red paint or the bare camouflage. */
function views(painted: (x: number, y: number) => boolean, sheer = false): Views {
  const at = Uint32Array.from({ length: SIDE * SIDE }, (_, i) => i),
    // The middle of each texel, 16 bits for each way.
    spots = at.map((i) => {
      const [x, y] = [i % SIDE, Math.floor(i / SIDE)].map((n) => ((n + 0.5) / SIDE) * 65536);
      return ((y << 16) | x) >>> 0;
    });
  return {
    width: SIDE,
    height: SIDE,
    pixel: 2,
    wideSize: SIDE,
    sheer,
    kinds: [{ part: 3, size: SIDE, neutral: [0.5, 0.5, 0.5], cloth: true }],
    list: [
      {
        at,
        own: spots,
        wide: spots,
        here: at.map((i) =>
          painted(i % SIDE, Math.floor(i / SIDE))
            ? word(255, 0, 0, 1)
            : word(root(0.2), root(0.2), root(0.2), 1),
        ),
        // Leaves the camouflage as it is, and takes all of it.
        base: at.map(() => word(root(0.5), root(0.5), root(0.5), 255)),
        usual: at.map(() => word(root(0.2), root(0.2), root(0.2), 0)),
      },
    ],
  };
}

test('a skin that shows what the workshop shows has no differences', () => {
  const bare = views(() => false),
    red = views(() => true);
  assert.equal(compareSkin(bare, new Map(), layer(SIDE, [0, 0, 0, 0])).area.size, 0);
  assert.equal(compareSkin(red, new Map(), layer(SIDE, [255, 0, 0, 255])).area.size, 0);
  // The part's own texture lies over the camouflage.
  const skins = new Map([[3, layer(SIDE, [255, 0, 0, 255])]]);
  assert.equal(compareSkin(red, skins, layer(SIDE, [0, 0, 255, 255])).area.size, 0);
});
test('missing paint is found with its size and its texels, but not the edge of a stroke', () => {
  // A red field of five by five pixels that the skin does not have: its outermost ones do not count.
  const lost = compareSkin(
    views((x, y) => x > 0 && x < 6 && y > 0 && y < 6),
    new Map(),
    undefined,
  );
  assert.equal(lost.area.get(3), 9 * 2);
  assert.equal(lost.spots.get(3)!.size, 9);
  assert(lost.wide.has(2 * SIDE + 2) && !lost.wide.has(SIDE + 1));
  const line = compareSkin(
    views((x) => x === 3),
    new Map(),
    undefined,
  );
  assert.equal(line.area.size, 0);
});
test('half of the light and half of the colour are not the same', () => {
  // Sheer paint is mixed as on the screen: white over grey by half.
  const grey = layer(SIDE, [255, 255, 255, 128]),
    seen = views(() => false, true);
  // 0.2 is step 0.485, with white by half 0.7425, and that is 0.511 as light.
  seen.list[0].here.fill(word(root(0.511), root(0.511), root(0.511), 1));
  assert.equal(compareSkin(seen, new Map(), grey).area.size, 0);
  const light = views(() => false);
  light.list[0].here.fill(word(root(0.602), root(0.602), root(0.602), 1));
  assert.equal(compareSkin(light, new Map(), grey).area.size, 0);
});
