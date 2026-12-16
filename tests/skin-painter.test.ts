import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeNormals, connectedPieces, falloff, rasterTriangle, triangleSet, TriangleGrid } from '../src/paint/raster';
import { Painter, parseColour, colourHex, type Layer } from '../src/paint/painter';
import { crc32, readZip, writeZip } from '../src/paint/zip';
import { readSkin } from '../src/paint/export';

// A 2 m × 2 m square in the XZ plane, facing up, mapped onto the whole of a 64 × 64 layer.
function square(size = 64) {
  const set = triangleSet(2);
  set.positions.set([0, 0, 0, 2, 0, 0, 2, 0, 2, 0, 0, 0, 2, 0, 2, 0, 0, 2]);
  set.pixels.set([0, 0, size, 0, size, size, 0, 0, size, size, 0, size]);
  computeNormals(set);
  // Counter-clockwise from above gives a downward normal; flip the winding's sign for the test's brush.
  for (let i = 0; i < 6; i++) set.normals[i] = -set.normals[i];
  return set;
}

function layer(size = 64, mask?: Uint8Array): Layer {
  return { width: size, height: size, data: new Uint8Array(size * size * 4), mask };
}

test('face normals are unit length', () => {
  const set = square();
  assert.deepEqual([...set.normals.slice(0, 3)].map(Math.abs), [0, 1, 0]);
});

test('a whole triangle covers its half of the layer, with no pixel left out at the shared edge', () => {
  const set = square();
  const hits = new Uint8Array(64 * 64);
  rasterTriangle(set, 0, 64, 64, undefined, index => { hits[index]++; });
  rasterTriangle(set, 1, 64, 64, undefined, index => { hits[index]++; });
  assert.ok(hits.every(count => count > 0), 'every pixel is covered');
  // Away from the layer's border (where the widened edge wraps round), only the diagonal is shared.
  let twice = 0;
  for (let y = 2; y < 62; y++) for (let x = 2; x < 62; x++) if (hits[y * 64 + x] > 1) {
    twice++;
    assert.ok(Math.abs(x - y) <= 2, `pixel ${x},${y} is next to the diagonal`);
  }
  assert.ok(twice > 0);
});

test('a brush sphere only reaches pixels within its radius', () => {
  const set = square();
  let count = 0, furthest = 0;
  rasterTriangle(set, 0, 64, 64, { center: [1, 0, 1], radius: 0.25 }, (_index, _x, _y, _z, distance) => {
    count++;
    furthest = Math.max(furthest, distance);
  });
  rasterTriangle(set, 1, 64, 64, { center: [1, 0, 1], radius: 0.25 }, () => { count++; });
  // 0.25 m is 8 pixels here: a disc of about 200 pixels.
  assert.ok(count > 150 && count < 280, `disc area ${count}`);
  assert.ok(furthest <= 0.25);
});

test('tiled texture coordinates wrap onto the layer', () => {
  const set = square(16);
  set.pixels.set([16, 16, 32, 16, 32, 32], 0);
  const indices = new Set<number>();
  rasterTriangle(set, 0, 16, 16, undefined, index => { indices.add(index); });
  assert.ok([...indices].every(index => index >= 0 && index < 256));
  assert.ok(indices.size > 100);
});

test('the grid finds the triangles near a point and nothing far away', () => {
  const set = square();
  const grid = new TriangleGrid(set);
  assert.deepEqual(grid.near([1, 0, 1], 0.1).sort(), [0, 1]);
  assert.deepEqual(grid.near([10, 10, 10], 0.1), []);
});

test('triangles sharing vertices form one piece; separate parts stay apart', () => {
  const set = triangleSet(3);
  set.positions.set([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 5, 5, 5, 6, 5, 5, 5, 6, 5]);
  const pieces = connectedPieces(set);
  assert.equal(pieces[0], pieces[1]);
  assert.notEqual(pieces[0], pieces[2]);
});

test('brush falloff is full inside the hard core and zero at the edge', () => {
  assert.equal(falloff(0, 1, 0.5), 1);
  assert.equal(falloff(0.5, 1, 0.5), 1);
  assert.equal(falloff(1, 1, 0.5), 0);
  assert.ok(falloff(0.75, 1, 0.5) > 0 && falloff(0.75, 1, 0.5) < 1);
});

test('overlapping dabs in one stroke keep the stroke opacity instead of building up', () => {
  const set = square();
  const painter = new Painter([layer()], set, new Set());
  for (let i = 0; i < 5; i++) painter.brush([1 + i * 0.02, 0, 1], [0, 1, 0], 0.3, [200, 0, 0], 0.5, 1);
  painter.commit();
  const centre = (32 * 64 + 32) * 4;
  const data = painter.layers[0].data;
  assert.equal(data[centre], 200);
  assert.ok(Math.abs(data[centre + 3] - 128) <= 1, `alpha ${data[centre + 3]}`);
});

test('undo and redo restore the layer exactly', () => {
  const set = square();
  const painter = new Painter([layer()], set, new Set());
  painter.brush([1, 0, 1], [0, 1, 0], 0.4, [10, 20, 30], 1, 0.8);
  painter.commit();
  const painted = painter.layers[0].data.slice();
  painter.fillAll([1, 2, 3], 1);
  painter.commit();
  assert.equal(painter.undo(), true);
  assert.deepEqual(painter.layers[0].data, painted);
  assert.equal(painter.undo(), true);
  assert.ok(painter.layers[0].data.every(value => value === 0));
  assert.equal(painter.redo(), true);
  assert.deepEqual(painter.layers[0].data, painted);
  assert.equal(painter.canRedo, true);
});

test('brushes facing away from a surface do not paint it', () => {
  const painter = new Painter([layer()], square(), new Set());
  painter.brush([1, 0, 1], [0, -1, 0], 0.4, [255, 255, 255], 1, 1);
  assert.equal(painter.commit(), false);
});

test('paint stays inside the paint mask when limited to the hull', () => {
  const mask = new Uint8Array(64 * 64);
  mask.fill(255, 0, 32 * 64); // top half paintable
  const painter = new Painter([layer(64, mask)], square(), new Set([0]));
  painter.fillAll([0, 255, 0], 1);
  painter.commit();
  const data = painter.layers[0].data;
  assert.equal(data[(10 * 64 + 10) * 4 + 3], 255);
  assert.equal(data[(50 * 64 + 10) * 4 + 3], 0);
  painter.maskOnly = false;
  painter.fillAll([0, 255, 0], 1);
  assert.equal(painter.layers[0].data[(50 * 64 + 10) * 4 + 3], 255);
});

test('erasing removes paint', () => {
  const painter = new Painter([layer()], square(), new Set());
  painter.fillAll([9, 9, 9], 1);
  painter.commit();
  painter.brush([1, 0, 1], [0, 1, 0], 0.3, undefined, 1, 1);
  painter.commit();
  assert.equal(painter.layers[0].data[(32 * 64 + 32) * 4 + 3], 0);
  assert.equal(painter.layers[0].data[3], 255);
});

test('erasing and clearing remove paint everywhere, even outside the paint mask', () => {
  const mask = new Uint8Array(64 * 64);
  mask.fill(255, 0, 32 * 64); // top half paintable
  mask.fill(128, 32 * 64, 40 * 64); // a half-strength edge
  const painter = new Painter([layer(64, mask)], square(), new Set([0]));
  // Paint laid with the limit off reaches the unmasked half too.
  painter.maskOnly = false;
  painter.fillAll([200, 0, 0], 1);
  painter.commit();
  painter.maskOnly = true;
  const alpha = (x: number, y: number) => painter.layers[0].data[(y * 64 + x) * 4 + 3];
  assert.equal(alpha(10, 50), 255);
  // The eraser takes it off the unmasked half and the half-strength edge completely.
  painter.brush([1, 0, 1.15], [0, 1, 0], 0.3, undefined, 1, 1);
  painter.commit();
  assert.equal(alpha(32, 36), 0);
  // Clearing the vehicle leaves nothing anywhere.
  painter.fillAll(undefined, 1);
  painter.commit();
  assert.ok(painter.layers[0].data.every((value, index) => index % 4 !== 3 || value === 0));
  // Undo brings the paint back.
  painter.undo();
  assert.equal(alpha(10, 50), 255);
});

test('cancelling a stroke puts its pixels back and leaves nothing to undo', () => {
  const painter = new Painter([layer()], square(), new Set());
  painter.brush([1, 0, 1], [0, 1, 0], 0.3, [255, 0, 0], 1, 1);
  painter.commit();
  const kept = painter.layers[0].data.slice();
  painter.brush([0.5, 0, 0.5], [0, 1, 0], 0.3, [0, 0, 255], 1, 1);
  assert.notDeepEqual(painter.layers[0].data, kept);
  painter.cancel();
  assert.deepEqual(painter.layers[0].data, kept);
  assert.equal(painter.commit(), false);
  painter.undo();
  assert.ok(painter.layers[0].data.every(value => value === 0));
});

test('a decal stamps its own pixels, upright, at the given size', () => {
  const painter = new Painter([layer()], square(), new Set());
  // 2 × 2 decal: top row red, bottom row blue.
  const image = { width: 2, height: 2, data: new Uint8Array([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255, 0, 0, 255, 255]) };
  // On the floor, "up" along -Z: smaller z is the top of the decal.
  painter.decal([1, 0, 1], [0, 1, 0], [1, 0, 0], [0, 0, -1], 1, image, 1);
  painter.commit();
  const data = painter.layers[0].data;
  const at = (x: number, z: number) => (Math.floor(z * 32) * 64 + Math.floor(x * 32)) * 4;
  assert.equal(data[at(1, 0.7)], 255, 'top half red');
  assert.equal(data[at(1, 1.3) + 2], 255, 'bottom half blue');
  assert.equal(data[at(0.2, 0.2) + 3], 0, 'outside the decal untouched');
});

test('fill paints the clicked piece only', () => {
  const set = triangleSet(2);
  // Two separate triangles side by side.
  set.positions.set([0, 0, 0, 1, 0, 0, 0, 0, 1, 3, 0, 0, 4, 0, 0, 3, 0, 1]);
  set.pixels.set([0, 0, 30, 0, 0, 30, 34, 0, 64, 0, 34, 30]);
  computeNormals(set);
  const painter = new Painter([layer()], set, new Set());
  painter.fillPiece(1, [5, 6, 7], 1);
  painter.commit();
  const data = painter.layers[0].data;
  assert.equal(data[(2 * 64 + 2) * 4 + 3], 0);
  assert.equal(data[(2 * 64 + 40) * 4 + 3], 255);
});

test('colours convert between hex and RGB', () => {
  assert.deepEqual(parseColour('#4b5320'), [0x4b, 0x53, 0x20]);
  assert.equal(colourHex([0x4b, 0x53, 0x20]), '#4b5320');
});

test('ZIP files round-trip and carry correct checksums', async () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const entries = [
    { name: 'skin.json', data: new TextEncoder().encode('{"a":1}') },
    { name: 'paint/图层.png', data: new Uint8Array([1, 2, 3, 4, 5]) },
  ];
  const zip = writeZip(entries);
  const back = await readZip(zip);
  assert.deepEqual(back.map(entry => entry.name), entries.map(entry => entry.name));
  assert.deepEqual([...back[1].data], [1, 2, 3, 4, 5]);
});

test('a file that is not a skin package is refused with one readable message', async () => {
  for (const data of [new TextEncoder().encode('not a zip'), writeZip([{ name: 'skin.json', data: new TextEncoder().encode('{oops') }]), writeZip([{ name: 'other.txt', data: new Uint8Array(3) }])])
    await assert.rejects(readSkin(new Blob([data as BlobPart])), { message: '不是 WTWIKI 涂装包' });
});
