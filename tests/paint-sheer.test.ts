import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { surfaceBrush, type Ink, type Layer } from '../src/paint/brush';
import { coverSurfaces } from '../src/paint/coverage';
import { border, isPartlySheer, settle, together, widest } from '../src/paint/sheer';

const SIZE = 128;
/** A plate one metre square that fills its texture, and a brush for it. */
function workshop() {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3),
  );
  geometry.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const material = new T.MeshStandardMaterial({ map: new T.Texture() });
  material.name = 'a';
  const mesh = new T.Mesh(geometry, material),
    model = new T.Group().add(mesh),
    layer: Layer = { width: SIZE, height: SIZE, data: new Uint8ClampedArray(SIZE * SIZE * 4) },
    mask = new Uint8Array(SIZE * SIZE);
  model.updateMatrixWorld(true);
  coverSurfaces(mask, SIZE, [mesh]);
  const brush = surfaceBrush(
    model,
    { a: 'part' },
    new Map([['part', layer]]),
    new Map([['part', mask]]),
  );
  /** Draws from place to place at one stroke. */
  function draw(way: number[][], ink: Partial<Ink> = {}) {
    const stroke: Ink = { color: '#ff8000', erase: false, cover: new Map(), ...ink };
    brush.begin(stroke);
    way.forEach(([x, y], i) => {
      const [a, b] = way[Math.max(0, i - 1)];
      brush.paint({
        from: new T.Vector3(a, b, 0),
        to: new T.Vector3(x, y, 0),
        normal: new T.Vector3(0, 0, 1),
        radius: 0.1,
        setup: 15,
        avoid: 6,
      });
    });
    brush.finish();
    return stroke;
  }
  const at = (u: number, v: number) => {
    const i = (Math.floor(v * SIZE) * SIZE + Math.floor(u * SIZE)) * 4;
    return [...layer.data.slice(i, i + 4)];
  };
  return { brush, layer, draw, at };
}
const there = [0.2, 0.5],
  back = [0.8, 0.5];

test('a stroke that passes a place again and again covers it no more than once', () => {
  const once = workshop(),
    often = workshop();
  once.draw([there, back], { opacity: 0.4 });
  often.draw([there, back, there, back, back, there], { opacity: 0.4 });
  assert.deepEqual(once.at(0.5, 0.5), [255, 128, 0, 102]);
  assert.deepEqual(often.layer.data, once.layer.data);
  // Its soft edge as well: the same share of it everywhere.
  const full = workshop();
  full.draw([there, back]);
  full.layer.data.forEach((value, i) => {
    if ((i & 3) === 3) assert(Math.abs(value * 0.4 - once.layer.data[i]) <= 0.51);
  });
});
test('strokes one over the other add up, and the rubber takes a share away', () => {
  const { draw, at } = workshop();
  draw([there, back], { opacity: 0.5, color: '#ff0000' });
  draw([there, back], { opacity: 0.5, color: '#0000ff' });
  // Three quarters are covered, two thirds of them by the second one.
  const [r, g, b, a] = at(0.5, 0.5);
  assert(Math.abs(a - 191) <= 1 && Math.abs(r - 85) <= 1 && !g && Math.abs(b - 170) <= 1);
  draw([there, back, there], { erase: true, opacity: 0.5 });
  assert(Math.abs(at(0.5, 0.5)[3] - 96) <= 1);
  draw([there, back], { erase: true });
  assert.equal(at(0.5, 0.5)[3], 0);
});
test('left out, 1 and what was there before are the same', () => {
  const [one, other] = [workshop(), workshop()];
  one.draw([there, back]);
  other.draw([there, back], { opacity: 1 });
  assert.deepEqual(one.layer.data, other.layer.data);
  assert.equal(one.at(0.5, 0.5)[3], 255);
});
test('drawn again after an undo it is the same to the last byte', () => {
  const { brush, layer, draw } = workshop(),
    strokes = [
      draw([there, back, there], { opacity: 0.35 }),
      draw([[0.5, 0.2], [0.5, 0.8], [0.4, 0.4]], { opacity: 0.05, color: '#102030' }), // prettier-ignore
      draw([[0.4, 0.3], [0.6, 0.6]], { opacity: 0.6, erase: true }), // prettier-ignore
      draw([[0.3, 0.7], [0.7, 0.3]], { opacity: 0.8, color: '#ffffff' }), // prettier-ignore
    ],
    live = layer.data.slice();
  brush.replay(strokes.slice(0, 2));
  assert.notDeepEqual(layer.data, live);
  brush.replay(strokes);
  assert.deepEqual(layer.data, live);
});
test('a stroke and its copy on the other side are one where they meet', () => {
  const cover = (texels: number[], amount: number[], owner: number[]): Ink['cover'] =>
    new Map([['part', { texels, amount, owner }]]);
  const own = cover([1, 2, 3], [255, 200, 40], [0x20200f0f, 0x20200f0f, 0]),
    copy = cover([3, 2, 9], [90, 100, 255], [0, 0x30100e1f, 0x01010101]),
    both = together(own, copy).get('part')!;
  assert.deepEqual(both, {
    texels: [1, 2, 3, 9],
    amount: [255, 200, 90, 255],
    owner: [0x20200f0f, 0x30200e0f, 0, 0x01010101],
  });
  assert.equal(own.get('part')!.texels.length, 3, 'the stroke itself stays as it is');
  assert.equal(widest(0xff010203, 0x01ff0302), 0xffff0202);
  assert.deepEqual([...together(own, new Map([['other', both]])).keys()], ['part', 'other']);
});

const linear = (x: number) =>
    x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4,
  steps = (x: number) => 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);
/** What the game makes of one texel of a part's texture over what lies below. */
const game = (skin: ArrayLike<number>, below: number[]) =>
  below.map((x, k) => steps((linear(skin[k]) * skin[3] + linear(x) * (255 - skin[3])) / 255));
/** What the workshop shows: mixed in the steps of the screen. */
const wanted = (paint: number[], below: number[]) =>
  below.map((x, k) => (paint[k] * paint[3] + x * (255 - paint[3])) / 255);
function texel(paint: number[], low: number[], high: number[]) {
  const data = new Uint8ClampedArray(paint);
  settle(data, { low: new Uint8Array([...low, 255]), high: new Uint8Array([...high, 255]) });
  return data;
}
test('the exported texture holds the finished colour of sheer paint', () => {
  for (const paint of [
    [255, 255, 255, 128],
    [20, 10, 0, 13],
    [200, 40, 30, 240],
  ]) {
    const below = [80, 90, 60],
      skin = texel(paint, below, below);
    assert.equal(skin[3], 255);
    game(skin, below).forEach((x, k) => assert(Math.abs(x - wanted(paint, below)[k]) <= 1));
  }
  // What covers all or nothing stays as it is.
  assert.deepEqual([...texel([1, 2, 3, 255], [9, 9, 9], [9, 9, 9])], [1, 2, 3, 255]);
  assert.deepEqual([...texel([0, 0, 0, 0], [9, 9, 9], [9, 9, 9])], [0, 0, 0, 0]);
});
test('over places with different camouflage it lets each of them through', () => {
  const low = [50, 60, 40],
    high = [140, 150, 110];
  for (const paint of [
    [255, 255, 255, 128],
    [120, 60, 30, 128],
    [0, 0, 0, 100],
  ]) {
    const skin = texel(paint, low, high);
    assert(skin[3] < 255);
    for (const below of [low, high])
      game(skin, below).forEach((x, k) =>
        assert(Math.abs(x - wanted(paint, below)[k]) < 12, `${paint} ${below}: ${x}`),
      );
  }
});
test('the border beyond the edges takes what lies beside it', () => {
  // One row of four texels: the vehicle shows the first one only.
  const data = new Uint8ClampedArray(64);
  assert(!isPartlySheer(data));
  for (const i of [0, 1, 2]) data.set([200, 200, 200, 128], i * 4);
  assert(isPartlySheer(data));
  const below = { low: new Uint8Array(64), high: new Uint8Array(64) };
  for (const side of [below.low, below.high]) side.set([100, 100, 100, 255]);
  border(data, below, 4);
  settle(data, below);
  assert.deepEqual([...data.slice(0, 12)], [150, 150, 150, 255, 150, 150, 150, 255, 150, 150, 150, 255]); // prettier-ignore
  assert.equal(data[15], 0);
});
