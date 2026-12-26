import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { SQUARE, surfaceBrush, type Dab, type Ink, type Layer } from '../src/paint/brush';
import { coverSurfaces } from '../src/paint/coverage';
import { pickSurface } from '../src/paint/armor';
import { largeOnly } from '../src/paint/sight';
import { markWhole, WHOLE, type Homes } from '../src/paint/whole';

const SIZE = 256;
type Field = [u: number, v: number, w: number, h: number];
/** A plate `wide` by `high` metres, facing z before it is turned, with its place in the texture. */
function plate(at: [number, number, number], [u, v, w, h]: Field, wide = 1, high = 1, turn = 0) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 0, 0, wide, 0, 0, wide, high, 0, 0, high, 0], 3),
  );
  const uv = [u, v, u + w, v, u + w, v + h, u, v + h];
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('uv1', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const material = new T.MeshStandardMaterial({ map: new T.Texture() });
  material.name = 'a';
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.x = turn;
  mesh.updateMatrixWorld(true);
  return mesh;
}
const sheet = (owner = false): Layer => ({
  width: SIZE,
  height: SIZE,
  data: new Uint8ClampedArray(SIZE * SIZE * 4),
  owner: owner ? new Uint8Array(SIZE * SIZE * 4) : undefined,
});
function workshop(meshes: T.Mesh[]) {
  const layer = sheet(),
    mask = new Uint8Array(SIZE * SIZE);
  coverSurfaces(mask, SIZE, meshes);
  const model = new T.Group().add(...meshes),
    brush = surfaceBrush(
      model,
      { a: 'part' },
      new Map([['part', layer]]),
      new Map([['part', mask]]),
    );
  const alpha = (u: number, v: number) =>
    layer.data[(Math.floor(v * SIZE) * SIZE + Math.floor(u * SIZE)) * 4 + 3];
  return { model, brush, layer, alpha };
}
const ink = (): Ink => ({ color: '#ff0000', erase: false, cover: new Map() });
const eye = new T.Vector3(1, 0.5, 8);
const dab = (from: number[], to: number[], radius = 0.1, more: Partial<Dab> = {}): Dab => ({
  from: new T.Vector3(...from),
  to: new T.Vector3(...to),
  normal: new T.Vector3(0, 0, 1),
  eye,
  radius,
  setup: 255,
  avoid: 6,
  ...more,
});

test('a stroke from a near thing to a far one covers both up to their edges, as the painter sees them', () => {
  // The right plate stands 0.8 m further back; in the picture its left edge lies right beside the left plate.
  const { brush, alpha } = workshop([
    plate([0, 0, 1], [0, 0, 0.3, 0.3]),
    plate([1, 0, 0.2], [0.5, 0, 0.3, 0.3]),
  ]);
  const stroke = ink();
  brush.begin(stroke);
  brush.paint(dab([0.9, 0.5, 1], [1.1, 0.5, 0.2]));
  brush.finish();
  const near = (y: number) => alpha(0.3 * 0.99, 0.3 * y),
    far = (y: number) => alpha(0.5 + 0.3 * 0.02, 0.3 * y);
  for (const y of [0.42, 0.5, 0.58]) {
    assert.equal(near(y), 255, 'the near plate at ' + y);
    assert.equal(far(y), 255, 'the far plate at ' + y);
  }
  for (const y of [0.35, 0.65]) assert.equal(near(y) + far(y), 0, 'no wider than the brush');
});
test('what lies well behind the touched thing stays clean, what the way met between two touches does not', () => {
  const meshes = () => [
    plate([0, 0, 1], [0, 0, 0.3, 0.3]),
    plate([1, 0, 0.2], [0.35, 0, 0.3, 0.3], 0.2),
    plate([1.2, 0, 1], [0.7, 0, 0.3, 0.3]),
  ];
  const gap = (met?: T.Vector3[]) => {
    const { brush, alpha } = workshop(meshes());
    brush.begin(ink());
    brush.paint(dab([0.9, 0.5, 1], [1.3, 0.5, 1], 0.1, { met }));
    assert.equal(alpha(0.285, 0.15), 255);
    assert.equal(alpha(0.715, 0.15), 255);
    return alpha(0.5, 0.15);
  };
  assert.equal(gap(), 0, 'seen through the gap');
  assert.equal(gap([new T.Vector3(1.1, 0.5, 0.2)]), 255, 'touched on the way');
});
test('a roof seen from the side is only painted as wide as the brush, and only if that is meant', () => {
  // Three metres deep, five degrees below the eye; the wall below its near edge faces the eye.
  const eye = new T.Vector3(0.5, 0.8, 8),
    paint = (y: number, z: number, along?: boolean) => {
      const roof = plate([0, 0, 0], [0, 0, 0.3, 0.9], 1, 3, -Math.PI / 2),
        wall = plate([0, -1, 0], [0.5, 0, 0.3, 0.3]),
        { brush, alpha } = workshop([roof, wall]);
      brush.begin(ink());
      brush.paint(dab([0.5, y, z], [0.5, y, z], 0.1, { eye, along }));
      return { roof: (metres: number) => alpha(0.15, metres * 0.3), wall: alpha(0.65, 0.29) };
    };
  const upon = paint(0, -1.5, true);
  assert.equal(upon.roof(1.5), 255);
  assert.equal(upon.roof(1.58) + upon.roof(1.42), 510, 'as wide as the brush');
  assert.equal(upon.roof(1.68) + upon.roof(1.32), 0, 'and no wider');
  // A stroke along the wall's upper edge.
  const beside = paint(-0.02, 0);
  assert.equal(beside.wall, 255);
  assert.equal(beside.roof(0.012), 255, 'the edge belongs to it');
  assert.equal(beside.roof(0.1) + beside.roof(1) + beside.roof(1.5), 0, 'not the roof');
  // The way that comes over the roof's far end by the way.
  assert.equal(paint(0, -1.5).roof(1.5), 0);
});
test('a ray meets the same as in three.js, also on a mirrored mesh and with parts that are not fitted', () => {
  const mirrored = plate([0, 0, 0.5], [0, 0, 0.2, 0.2]);
  mirrored.scale.z = -1;
  const kit = plate([0.2, 0.2, 1.5], [0.5, 0, 0.2, 0.2], 0.4, 0.4);
  kit.userData.paintGroup = '2';
  const model = new T.Group().add(
    mirrored,
    kit,
    plate([0, 0, 0], [0.5, 0.5, 0.2, 0.2], 1.2, 1.2, 0.4),
    new T.Mesh(new T.SphereGeometry(0.3), new T.MeshBasicMaterial({ side: T.DoubleSide })),
  );
  model.updateMatrixWorld(true);
  const { cast } = surfaceBrush(
    model,
    { a: 'part' },
    new Map([['part', sheet()]]),
    new Map([['part', new Uint8Array(SIZE * SIZE)]]),
  );
  let met = 0;
  for (const setup of [1, 2])
    for (let i = 0; i < 400; i++) {
      const from = new T.Vector3().setFromSphericalCoords(4, 0.3 + (i % 20) * 0.12, i * 0.7),
        // Not along the very edges, where rounding decides.
        to = new T.Vector3((i % 7) / 7.3 + 0.013, (i % 11) / 11.3 + 0.017, (i % 3) / 2),
        ray = new T.Raycaster(from, to.sub(from).normalize()),
        a = pickSurface(ray.intersectObject(model, true), setup),
        b = pickSurface(cast(ray.ray, setup), setup);
      assert.equal(!a, !b);
      if (!a || !b) continue;
      met++;
      assert(Math.abs(a.hit.distance - b.hit.distance) < 1e-4);
      assert.equal(a.surface.visibleIn, b.surface.visibleIn);
      assert(a.hit.object !== b.hit.object || a.hit.uv!.distanceTo(b.hit.uv!) < 1e-4);
      assert(
        a.hit.object !== b.hit.object || a.hit.face!.normal.angleTo(b.hit.face!.normal) < 0.01,
      );
    }
  assert(met > 200);
});
test('a spot of two things reaches the graphics card again when the second one is painted there', () => {
  // Both plates have one spot on the layer over the whole vehicle; the second one stands half a metre further back.
  const meshes = [
      plate([0, 0, 1], [0.1, 0.1, 0.5, 0.5]),
      plate([1.1, 0, 0.5], [0.1, 0.1, 0.5, 0.5]),
    ],
    layers = new Map([
      ['part', sheet()],
      [WHOLE, sheet(true)],
    ]),
    marks = new Map([
      ['part', new Uint8Array(SIZE * SIZE)],
      [WHOLE, new Uint8Array(SIZE * SIZE)],
    ]),
    homes: Homes = new Map(meshes.map((mesh) => [mesh, new Uint8Array(2).fill(1)]));
  markWhole(marks.get(WHOLE)!, SIZE, homes, () => true);
  const brush = surfaceBrush(new T.Group().add(...meshes), { a: 'part' }, layers, marks, homes),
    { owner } = layers.get(WHOLE)!;
  const stroke = ink();
  brush.begin(stroke);
  brush.paint(dab([0.5, 0.5, 1], [0.5, 0.5, 1]));
  assert(brush.changes().get(WHOLE)!.size > 0);
  const before = owner!.slice();
  brush.paint(dab([1.6, 0.5, 0.5], [1.6, 0.5, 0.5]));
  const squares = brush.changes().get(WHOLE);
  let widened = 0;
  for (let i = 0; i < owner!.length; i++)
    if (owner![i] !== before[i]) {
      widened++;
      const x = Math.floor(((i / 4) % SIZE) / SQUARE),
        y = Math.floor(i / 4 / SIZE / SQUARE);
      assert(squares?.has(y * (SIZE / SQUARE) + x), 'square ' + x + ', ' + y);
    }
  assert(widened > 0);
  // Drawn again after an undo it is the same.
  const drawn = [layers.get(WHOLE)!.data.slice(), owner!.slice()];
  brush.replay([]);
  assert(owner!.every((v) => !v));
  brush.replay([stroke]);
  assert.deepEqual([layers.get(WHOLE)!.data, owner], drawn);
});
test('only what is broad enough counts as a wall behind which a deck may take colour', () => {
  const cols = 30,
    rows = 20,
    cells = new Float32Array(cols * rows).fill(-Infinity),
    fill = (left: number, low: number, width: number, height: number) => {
      for (let y = low; y < low + height; y++)
        for (let x = left; x < left + width; x++) cells[y * cols + x] = 2;
    };
  // A wall, a small box, and the upper rim of a wall that goes on below the picture.
  fill(2, 8, 10, 10);
  fill(18, 12, 4, 4);
  fill(15, 0, 15, 5);
  const left = largeOnly(cells, cols, rows, 4),
    at = (x: number, y: number) => left[y * cols + x] > 0;
  assert(at(2, 8) && at(11, 17));
  assert(!at(19, 13));
  assert(at(20, 0) && at(20, 4));
  assert(!at(0, 0));
});
test('a soft brush fades towards its edge, however often it passes', () => {
  const { brush, alpha } = workshop([plate([0, 0, 0], [0, 0, 1, 1])]);
  const stroke = { ...ink(), soft: 0.5 };
  brush.begin(stroke);
  for (let k = 0; k < 3; k++)
    brush.paint(dab([0.3, 0.5, 0], [0.7, 0.5, 0], 0.2, { eye: undefined, soft: 0.5 }));
  brush.finish();
  const down = [0.5, 0.57, 0.62, 0.65, 0.68, 0.72].map((v) => alpha(0.5, v));
  assert.equal(down[0], 255);
  assert.equal(down[1], 255);
  assert(down[2] < 245 && down[2] > down[3] && down[3] > down[4] && down[4] > 0, String(down));
  assert.equal(down[5], 0);
});
test('a ragged edge lies inside the brush, differs from place to place and is alike on both sides', () => {
  const edges = (z: number, turn: boolean) => {
    const wall = plate([turn ? 1 : 0, 0, z], [0, 0, 1, 1]);
    // The other side of the vehicle, seen from there.
    if (turn) wall.rotation.set(0, Math.PI, 0);
    wall.updateMatrixWorld(true);
    const { brush, alpha } = workshop([wall]),
      stroke = { ...ink(), rough: 1 };
    brush.begin(stroke);
    brush.paint(
      dab([0.1, 0.5, z], [0.9, 0.5, z], 0.2, {
        eye: undefined,
        normal: new T.Vector3(0, 0, turn ? -1 : 1),
        rough: 1,
      }),
    );
    brush.finish();
    return Array.from({ length: 31 }, (_, k) => {
      const x = 0.2 + k * 0.02;
      let high = 0;
      for (let v = 0.5; v < 1; v += 1 / SIZE) if (alpha(turn ? 1 - x : x, v) > 127) high = v - 0.5;
      return high;
    });
  };
  const here = edges(0.5, false),
    there = edges(-0.5, true);
  assert(Math.max(...here) <= 0.205 && Math.min(...here) < Math.max(...here) - 0.05, String(here));
  here.forEach((high, k) => assert(Math.abs(high - there[k]) < 0.012, `${k}: ${high} ${there[k]}`));
});
