import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { classify, coverSurfaces, EDGE, MANY, RIVAL, USED } from '../src/paint/coverage';
import { surfaceBrush, type Dab, type Ink, type Layer } from '../src/paint/brush';
import { extent, middles, otherSide, turned } from '../src/paint/sides';

/** A plate one metre square facing +z, its texture filling the given field (in parts of the texture). */
function plate(name: string, x: number, z: number, [u, v, w, h]: number[]) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3),
  );
  geometry.setAttribute(
    'uv',
    new T.Float32BufferAttribute([u, v, u + w, v, u + w, v + h, u, v + h], 2),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const material = new T.MeshStandardMaterial({ map: new T.Texture() });
  material.name = name;
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, 0, z);
  mesh.updateMatrixWorld(true);
  return mesh;
}
const kinds = (mask: Uint8Array) => new Set([...mask].map(classify));

test('a texel is independent, mirrored on the other side or repeated elsewhere, by its place on the vehicle', () => {
  const mask = new Uint8Array(64);
  const all = [0, 0, 1, 1];
  coverSurfaces(mask, 8, [plate('a', 0, 1, all)]);
  assert.deepEqual(kinds(mask), new Set(['single']));
  // The back of the same plate is the same place, whatever its winding.
  const back = plate('a', 0, 1.01, all);
  back.geometry.setIndex([2, 1, 0, 3, 2, 0]);
  coverSurfaces(mask, 8, [plate('a', 0, 1, all), back]);
  assert.deepEqual(kinds(mask), new Set(['single']));
  coverSurfaces(mask, 8, [plate('a', 0, 1, all), plate('a', 0, -1, all)]);
  assert.deepEqual(kinds(mask), new Set(['mirror']));
  // Opposite winding alone does not make a mirrored side.
  const other = plate('a', 3, -1, all);
  other.geometry.setIndex([2, 1, 0, 3, 2, 0]);
  coverSurfaces(mask, 8, [plate('a', 0, 1, all), other]);
  assert.deepEqual(kinds(mask), new Set(['shared']));
});
test('a face that nobody sees takes no place away from another one', () => {
  const mask = new Uint8Array(64),
    wall = plate('a', 3, 1, [0, 0, 1, 1]),
    outer = plate('a', 0, 1, [0, 0, 0.5, 1]),
    hidden = new Map([[wall, new Uint8Array([1, 1])]]),
    alone = new Uint8Array(64);
  coverSurfaces(alone, 8, [outer]);
  coverSurfaces(mask, 8, [outer, wall]);
  assert(mask.some((n) => classify(n) === 'shared'));
  coverSurfaces(mask, 8, [outer, wall], undefined, hidden);
  // The wall keeps what is left of the texture, but for the border of the other one.
  const column = (n: number) => (n < 4 ? 'outer' : n === 4 || n === 7 ? 'border' : 'wall');
  const now = (names: Record<string, string>) =>
    mask.every((n, i) => classify(n) === names[column(i % 8)]);
  assert(now({ outer: 'single', border: 'unknown', wall: 'single' }));
  assert(mask.every((n, i) => n === alone[i] || column(i % 8) === 'wall'));
  // Two hidden faces still share theirs with each other.
  const other = plate('a', 6, 1, [0.5, 0, 0.5, 1]);
  hidden.set(other, new Uint8Array([1, 1]));
  coverSurfaces(mask, 8, [outer, wall, other], undefined, hidden);
  assert(now({ outer: 'single', border: 'unknown', wall: 'shared' }));
});
test('texture coordinates beyond the first tile wrap before they are compared', () => {
  const mask = new Uint8Array(64);
  coverSurfaces(mask, 8, [
    plate('a', 0, 1, [-0.25, 0, 0.5, 1]),
    plate('a', 0, -1, [0.75, 1, 0.5, 1]),
  ]);
  assert(
    mask.every((n, i) => classify(n) === ([0, 1, 6, 7].includes(i % 8) ? 'mirror' : 'unknown')),
  );
});

const SIZE = 128;
function workshop(meshes: T.Mesh[]) {
  const model = new T.Group();
  model.add(...meshes);
  const layer: Layer = { width: SIZE, height: SIZE, data: new Uint8ClampedArray(SIZE * SIZE * 4) };
  const mask = new Uint8Array(SIZE * SIZE);
  coverSurfaces(mask, SIZE, meshes);
  const brush = surfaceBrush(
    model,
    { a: 'part' },
    new Map([['part', layer]]),
    new Map([['part', mask]]),
  );
  const alpha = (u: number, v: number) =>
    layer.data[(Math.floor(v * SIZE) * SIZE + Math.floor(u * SIZE)) * 4 + 3];
  const ink = (erase = false): Ink => ({ color: '#ff8000', erase, cover: new Map() });
  const line = (stroke: Ink, from: number[], to: number[], protect = true, radius = 0.08) => {
    brush.begin(stroke);
    const result = brush.paint({
      from: new T.Vector3(...from),
      to: new T.Vector3(...to),
      normal: new T.Vector3(0, 0, 1),
      radius,
      setup: 15,
      avoid: protect ? 4 : 0,
    });
    brush.finish();
    return result;
  };
  return { brush, layer, alpha, ink, line };
}
test('a stroke goes on over a seam and leaves the neighbour in the texture alone', () => {
  // The two plates touch on the vehicle and lie apart in the texture; the third lies between them there.
  const { alpha, ink, line, layer, brush } = workshop([
    plate('a', 0, 1, [0, 0, 0.3, 0.3]),
    plate('a', 1, 1, [0.6, 0, 0.3, 0.3]),
    plate('a', 5, 1, [0.3, 0, 0.3, 0.3]),
  ]);
  const stroke = ink();
  line(stroke, [0.5, 0.5, 1], [1.5, 0.5, 1]);
  assert.equal(alpha(0.29, 0.15), 255, 'up to the seam');
  assert.equal(alpha(0.61, 0.15), 255, 'and on behind it');
  assert.equal(alpha(0.32, 0.15), 0, 'not on the far plate beside it in the texture');
  assert.equal(alpha(0.2, 0.25), 0, 'no wider than the brush');
  const drawn = layer.data.slice();
  brush.replay([stroke]);
  assert.deepEqual(layer.data, drawn);
  const rubber = ink(true);
  line(rubber, [0.5, 0.5, 1], [1.5, 0.5, 1]);
  assert.equal(alpha(0.29, 0.15), 0);
  brush.replay([stroke, rubber]);
  assert.equal(alpha(0.61, 0.15), 0);
});
test('the protection leaves out repeated fittings and allows the mirrored side', () => {
  const field = [0.1, 0.1, 0.5, 0.5];
  const sides = workshop([plate('a', 0, 1, field), plate('a', 0, -1, field)]);
  assert(sides.line(sides.ink(), [0.4, 0.5, 1], [0.6, 0.5, 1]).painted > 0);
  const twice = workshop([plate('a', 0, 1, field), plate('a', 4, 1, field)]);
  const blocked = twice.line(twice.ink(), [0.4, 0.5, 1], [0.6, 0.5, 1]);
  assert.equal(blocked.painted, 0);
  assert(blocked.kept > 0);
  assert(twice.line(twice.ink(), [0.4, 0.5, 1], [0.6, 0.5, 1], false).painted > 0);
});
test('a plate well below the painted one stays clean', () => {
  const { alpha, ink, line } = workshop([
    plate('a', 0, 1, [0, 0, 0.4, 0.4]),
    plate('a', 0, 0.7, [0.5, 0, 0.4, 0.4]),
  ]);
  line(ink(), [0.5, 0.5, 1], [0.5, 0.5, 1], true, 0.3);
  assert.equal(alpha(0.2, 0.2), 255);
  assert.equal(alpha(0.7, 0.2), 0);
});

const reach = (left: number, right: number, side = 1, erase = false) => ({
  left,
  right,
  low: 0,
  high: 0.4,
  side,
  top: false,
  erase,
});
test('strokes near each other turn about one middle, others about their own', () => {
  // Two letters of a word, then a drawing two metres away.
  assert.deepEqual(middles([reach(0, 0.4), reach(0.5, 1), reach(3, 4)]), [0.5, 0.5, 3.5]);
  // A rubber follows the drawing below it and does not shift it.
  assert.deepEqual(middles([reach(0, 1), reach(0.8, 1.2, 1, true)]), [0.5, 0.5]);
  // Continued from the other side: there the drawing stands at 0 … 1 as well, and its middle stays.
  assert.deepEqual(middles([reach(0, 1), reach(0.9, 1.3, -1), reach(1, 2)]), [0.5, 0.5, 0.5]);
  // Two wheels, each painted while it was locked.
  const locked = [
    { ...reach(0, 0.6), lock: 4 },
    { ...reach(0.7, 1.3), lock: 7 },
  ];
  assert.deepEqual(middles([...locked, locked[0]]), [0.3, 1, 0.3]);
});
test('a text turned to the other side runs to the right of whoever stands there, and rises as here', () => {
  const near = (v: T.Vector3, x: number, y: number, z: number) =>
    assert(v.distanceTo(new T.Vector3(x, y, z)) < 1e-6, v.toArray().join(' '));
  const out = new T.Vector3(0, 0, 1),
    other = new T.Vector3(0, 0, -1);
  near(turned(new T.Vector3(1, 0, 0), out, other), -1, 0, 0);
  near(turned(new T.Vector3(0.8, 0.6, 0), out, other), -0.8, 0.6, 0);
  near(turned(new T.Vector3(-1, 0, 0), other, out), 1, 0, 0);
});
test('a stroke is repeated upright on the other side, in its own texture', () => {
  // Two plates with textures of their own, back to back; the second one faces the other way.
  const left = plate('a', 0, 1, [0, 0, 0.4, 0.4]);
  const right = plate('a', 0, -1, [0.5, 0, 0.4, 0.4]);
  right.geometry.setIndex([2, 1, 0, 3, 2, 0]);
  const { brush, ink, layer, alpha } = workshop([left, right]);
  const sides = otherSide(brush.find);
  const at = new T.Vector3(0.7, 0.8, 1),
    front = new T.Vector3(0, 0, 1);
  assert.equal(
    sides.mostly({ point: at, normal: front }, new T.Vector3(1, 0, 0), [0.3, 0.1], 15),
    'single',
  );
  const twin = sides.twin(at, front, 15)!;
  assert(twin.point.distanceTo(new T.Vector3(0.7, 0.8, -1)) < 1e-6);
  assert(twin.normal.z < -0.99);
  // A hook: along the bottom, then up at its right end.
  const dab = (from: number[], to: number[]): Dab => ({
    from: new T.Vector3(...from),
    to: new T.Vector3(...to),
    normal: front,
    radius: 0.05,
    setup: 15,
    avoid: 6,
  });
  const path = [dab([0.2, 0.2, 1], [0.6, 0.2, 1]), dab([0.6, 0.2, 1], [0.6, 0.7, 1])];
  const [middle] = middles([extent(path, false)]);
  assert(Math.abs(middle - 0.4) < 1e-6);
  const copy = { ...ink(), cover: brush.trace(sides.across(path, middle)) };
  assert(
    layer.data.every((v) => !v),
    'tracing alone paints nothing',
  );
  brush.replay([copy]);
  // Seen from behind, x runs to the left: the upright of the hook must stand at x = 0.2 there, its right for that viewer.
  const there = (x: number, y: number) => alpha(0.5 + 0.4 * x, 0.4 * y);
  assert.equal(there(0.2, 0.6), 255, 'upright at the right of that viewer');
  assert.equal(there(0.6, 0.6), 0, 'and not mirrored');
  assert.equal(there(0.5, 0.2), 255);
  assert.equal(alpha(0.4 * 0.5, 0.4 * 0.2), 0, 'the first side is not touched');
});
test('from a place that both sides share the way to one that they do not is known', () => {
  const shared = [0, 0, 0.2, 0.2];
  const { brush } = workshop(
    [
      plate('a', 0, 1, shared),
      plate('a', 0, -1, shared),
      plate('a', 1, 1, [0.3, 0, 0.2, 0.2]),
      plate('a', 1, -1, [0.6, 0, 0.2, 0.2]),
    ].map((mesh) => {
      if (mesh.position.z < 0) mesh.geometry.setIndex([2, 1, 0, 3, 2, 0]);
      return mesh;
    }),
  );
  const found = otherSide(brush.find).nearest(
    new T.Vector3(0.5, 0.5, 1),
    new T.Vector3(0, 0, 1),
    15,
  )!;
  assert.equal(found.toward, 1);
  assert(found.metres > 0.4 && found.metres < 0.7, String(found.metres));
});
/** A strip far from the plates, too narrow in the texture to reach the centre of any texel. */
function sliver(name: string, x: number, u: number) {
  const mesh = plate(name, x, 1, [u, 0.1, 0.1 / SIZE, 0.5]);
  mesh.scale.x = 0.002;
  mesh.updateMatrixWorld(true);
  return mesh;
}
test('a face too thin for a texel of its own is not coloured from far away', () => {
  // The strip lies right beside the plate in the texture, and five metres away on the vehicle.
  const column = 0.4 * SIZE,
    beside = Math.ceil(column) + 0.1;
  const meshes = [plate('a', 0, 1, [0, 0, 0.4, 0.4]), sliver('a', 5, beside / SIZE)];
  const mask = new Uint8Array(SIZE * SIZE);
  coverSurfaces(mask, SIZE, meshes);
  const texel = Math.floor(0.2 * SIZE) * SIZE + Math.floor(beside);
  assert(mask[texel] & USED, 'the strip owns the texels it lies in');
  const { ink, line, layer } = workshop(meshes);
  line(ink(), [0.95, 0.5, 1], [0.95, 0.5, 1], true, 0.2);
  assert.equal(layer.data[(texel - Math.floor(beside) + Math.floor(column) - 1) * 4 + 3], 255);
  assert.equal(layer.data[texel * 4 + 3], 0, 'the border of the plate ends before it');
  // Its own strokes reach it all the same.
  line(ink(), [5, 0.2, 1], [5, 0.2, 1], true, 0.2);
  assert(
    layer.data.some((v, i) => i % 4 === 3 && v && Math.floor(i / 4) % SIZE === Math.floor(beside)),
  );
});
test('borders that two places read, and fittings at many places, are told apart', () => {
  const mask = new Uint8Array(SIZE * SIZE);
  const field = [0.1, 0.1, 0.2, 0.2];
  coverSurfaces(mask, SIZE, [plate('a', 0, 1, field)]);
  assert(mask.includes(EDGE) && !mask.some((v) => v & RIVAL));
  const at = Math.floor(0.2 * SIZE) * SIZE + Math.floor(0.2 * SIZE);
  // Three places on each side are still few, a fourth one is not.
  const row = [0, 3, 6].flatMap((x) => [plate('a', x, 1, field), plate('a', x, -1, field)]);
  coverSurfaces(mask, SIZE, row);
  assert.equal(classify(mask[at]), 'shared');
  assert(!(mask[at] & MANY));
  coverSurfaces(mask, SIZE, [...row, plate('a', 9, 1, field)]);
  assert(mask[at] & MANY);
});
test('the sides of a turret that stands beside the middle still are mirrored, two bolts in a row are not', () => {
  const mask = new Uint8Array(64),
    all = [0, 0, 1, 1];
  coverSurfaces(mask, 8, [plate('a', 0, 1.1, all), plate('a', 0, -0.9, all)]);
  assert.deepEqual(kinds(mask), new Set(['mirror']));
  coverSurfaces(mask, 8, [plate('a', 0, 0.1, all), plate('a', 0, -0.3, all)]);
  assert.deepEqual(kinds(mask), new Set(['shared']));
});
test('a broad brush stops at the outer plate, but goes below a handle', () => {
  const { ink, line, alpha } = workshop([
    plate('a', 0, 1, [0, 0, 0.3, 0.3]),
    plate('a', 0, 0.92, [0.5, 0, 0.3, 0.3]),
  ]);
  line(ink(), [0.5, 0.5, 1], [0.5, 0.5, 1], true, 0.3);
  assert.equal(alpha(0.15, 0.15), 255);
  assert.equal(alpha(0.65, 0.15), 0, 'eight centimetres behind it');
  const bar = plate('a', 0.49, 1.06, [0.7, 0.7, 0.02, 0.2]);
  bar.scale.set(0.02, 1, 1);
  bar.updateMatrixWorld(true);
  const second = workshop([plate('a', 0, 1, [0, 0, 0.3, 0.3]), bar]);
  second.line(second.ink(), [0.5, 0.5, 1.06], [0.5, 0.5, 1.06], true, 0.3);
  assert.equal(second.alpha(0.15, 0.15), 255, 'no shadow of the handle');
});

test('a face with its texture on it many times over marks all of it at once', () => {
  const mask = new Uint8Array(SIZE * SIZE),
    start = performance.now();
  coverSurfaces(mask, SIZE, [plate('a', 0, 1, [0, 0, 4000, 4000])]);
  assert.deepEqual(kinds(mask), new Set(['shared']));
  assert(performance.now() - start < 500);
});
test('a stroke is reflected to the other side place by place, or turned about its middle', () => {
  const at = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  // A flat box two metres wide: whatever is looked for is there.
  const { across } = otherSide((near, normal) => ({
      point: near.clone(),
      normal: normal.clone(),
      part: 'body',
      kind: 'single',
    })),
    dab = {
      from: at(1, 1, 1),
      to: at(2, 0.8, 1),
      normal: at(0.2, 0, 0.98),
      radius: 0.1,
      setup: 1,
      avoid: 6,
    } as Dab;
  const [turned] = across([dab], 1.5),
    [reflected] = across([dab], 1.5, undefined, true);
  assert.deepEqual(turned.from.toArray(), [2, 1, -1]);
  assert.deepEqual(turned.to.toArray(), [1, 0.8, -1]);
  assert.deepEqual(reflected.from.toArray(), [1, 1, -1]);
  assert.deepEqual(reflected.to.toArray(), [2, 0.8, -1]);
  assert.deepEqual(reflected.normal.toArray(), [0.2, 0, -0.98]);
  // Upon a wing the way from the middle takes the place of the height.
  const wing = extent([{ ...dab, normal: at(0, 1, 0) }], false);
  assert(wing.top && wing.side === 1);
  assert.deepEqual([wing.low, wing.high], [0.9, 1.1]);
  assert.equal(extent([dab], false).top, false);
});
