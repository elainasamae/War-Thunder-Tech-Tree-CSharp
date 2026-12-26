import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { unwrap, bake } from '../src/paint/atlas';
import { sightMaps } from '../src/paint/whole';
function twin() {
  const g = new T.BufferGeometry();
  const coords = [0, 0, 0.25, 0, 0, 0.25];
  g.setAttribute('uv1', new T.Float32BufferAttribute([...coords, ...coords], 2));
  g.setIndex([0, 1, 2, 3, 4, 5]);
  const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ map: new T.Texture() }));
  return { mesh, homes: new Map([[mesh, new Uint8Array([1, 1])]]) };
}
test('Disconnected parts get disjoint edit pixels even with identical game UVs', () => {
  const { mesh, homes } = twin(),
    original = mesh.geometry.attributes.uv1;
  const atlas = unwrap(homes, 64)!;
  assert.equal(atlas.patches.length, 2);
  const uv = mesh.geometry.attributes.editUV;
  const pixel = (i: number) =>
    Math.round(uv.getY(i) * 64 + 1) * 64 + Math.round(uv.getX(i) * 64 + 1);
  const a = pixel(0),
    b = pixel(3);
  assert.notEqual(a, b);
  assert.equal(mesh.geometry.attributes.uv1, original);
  const data = new Uint8ClampedArray(64 * 64 * 4),
    mask = new Uint8Array(64 * 64);
  const input = { data, width: 64, height: 64 };
  data.set([255, 0, 0, 150], 4 * a);
  data.set([0, 0, 255, 255], 4 * b);
  mask[a] = mask[b] = 1;
  const out = bake(atlas, input, mask);
  assert.equal(out.collisions, 1);
  assert.deepEqual([...out.layer.data.slice(260, 264)], [0, 0, 255, 255]);
  assert.equal(input.data[4 * a], 255);
  mask[b] = 0;
  assert.equal(bake(atlas, input, mask).layer.data[260], 255);
});
test('Packing failure leaves geometry unchanged', () => {
  const { mesh, homes } = twin(),
    original = mesh.geometry;
  assert.equal(unwrap(homes, 8), undefined);
  assert.equal(mesh.geometry, original);
  assert.equal(mesh.geometry.attributes.editUV, undefined);
});
test('Reduced density charts bake into the original tile, also for negative UV', () => {
  const { mesh, homes } = twin();
  const uv = mesh.geometry.attributes.uv1;
  for (let i = 0; i < 6; i++) uv.setXY(i, uv.getX(i) * 3 - 1, uv.getY(i) * 3);
  const atlas = unwrap(homes, 64)!;
  assert(atlas.scale < 1);
  const data = new Uint8ClampedArray(64 * 64 * 4);
  const p = atlas.patches[0];
  const x = p.x + Math.floor((-64 + 10.5) * atlas.scale) - p.left;
  const y = p.y + Math.floor(10.5 * atlas.scale) - p.top;
  data[(y * 64 + x) * 4 + 3] = 255;
  assert.equal(
    bake(atlas, { data, width: 64, height: 64 }, new Uint8Array(4096)).layer.data[
      (10 * 64 + 10) * 4 + 3
    ],
    255,
  );
});
/** A frame of four thin strips around a hole, and a square for each entry of `squares`. */
function framed(squares: [number, number, number][]) {
  const uv: number[] = [],
    index: number[] = [];
  const at = (x: number, y: number) => uv.push(x / 256, y / 256) / 2 - 1;
  const ring = [
    [0, 0, 200, 200],
    [8, 8, 192, 192],
  ].map(([l, t, r, b]) => [at(l, t), at(r, t), at(r, b), at(l, b)]);
  for (let k = 0; k < 4; k++) {
    const n = (k + 1) % 4;
    index.push(ring[0][k], ring[0][n], ring[1][k], ring[1][k], ring[0][n], ring[1][n]);
  }
  for (const [x, y, side] of squares) {
    const [a, b, c, d] = [at(x, y), at(x + side, y), at(x + side, y + side), at(x, y + side)];
    index.push(a, b, c, a, c, d);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('uv1', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ map: new T.Texture() }));
  return { mesh, homes: new Map([[mesh, new Uint8Array(index.length / 3).fill(1)]]) };
}
test('Islands lie in the holes of others and never share a cell', () => {
  const { homes } = framed([
    [0, 0, 110],
    [10, 40, 50],
    [300, 20, 40],
  ]);
  const atlas = unwrap(homes, 256)!;
  assert.equal(atlas.scale, 1);
  const taken = new Set<string>();
  for (const p of atlas.patches)
    for (let r = 0; r < p.runs.length; r += 3)
      for (let c = p.runs[r + 1]; c < p.runs[r + 2]; c++) {
        const cell = [p.x / 4 + c, p.y / 4 + p.runs[r]].join();
        assert(!taken.has(cell), cell);
        taken.add(cell);
      }
});
test('Paint on a hidden face does not take a spot that shows elsewhere', () => {
  const { mesh, homes } = twin(),
    atlas = unwrap(homes, 64)!,
    uv = mesh.geometry.attributes.editUV;
  const pixel = (i: number) =>
    Math.round(uv.getY(i) * 64 + 1) * 64 + Math.round(uv.getX(i) * 64 + 1);
  const data = new Uint8ClampedArray(64 * 64 * 4),
    mask = new Uint8Array(64 * 64).fill(1),
    layer = { data, width: 64, height: 64 };
  // Only the hidden one is painted.
  data.set([255, 0, 0, 255], 4 * pixel(0));
  const baked = (faces: number[]) =>
    bake(atlas, layer, mask, sightMaps(homes, new Map([[mesh, new Uint8Array(faces)]]), 64)).layer
      .data[4 * 65 + 3];
  assert.equal(baked([0, 2]), 0);
  assert.equal(baked([1, 2]), 0);
  assert.equal(baked([2, 2]), 255);
  assert.equal(baked([0, 0]), 255);
});
