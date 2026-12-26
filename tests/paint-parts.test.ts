import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { surfaceBrush, type Ink, type Layer } from '../src/paint/brush';
import { coverSurfaces } from '../src/paint/coverage';
import { findParts, nameOf, otherOnes } from '../src/paint/parts';
import {
  chooseHomes,
  frameOf,
  markWhole,
  ownersOf,
  PLAN,
  splitMesh,
  WHOLE,
  type Homes,
} from '../src/paint/whole';

const SIZE = 64;
/** A square metre facing z, with its place in the part's texture and in the layer over the whole vehicle. */
function plate(x: number, own: number[], whole: number[]) {
  const geometry = new T.BufferGeometry(),
    corners = [0, 0, 1, 0, 1, 1, 0, 1],
    at = ([u, v, w]: number[]) => corners.map((c, i) => (i % 2 ? v : u) + c * w);
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3),
  );
  geometry.setAttribute('uv', new T.Float32BufferAttribute(at(own), 2));
  geometry.setAttribute('uv1', new T.Float32BufferAttribute(at(whole), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const material = new T.MeshStandardMaterial({ map: new T.Texture() });
  material.name = 'a';
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, 0, 1);
  mesh.updateMatrixWorld(true);
  return mesh;
}
const cloth = (alpha: number) => ({ size: 2, alpha: new Uint8ClampedArray(4).fill(alpha) });
const free = new Uint8Array(PLAN * PLAN);
function marksOf(meshes: T.Mesh[]) {
  const marks = new Uint8Array(SIZE * SIZE);
  coverSurfaces(marks, SIZE, meshes);
  return marks;
}

test('what shares its texture goes to the layer over the whole vehicle, if it takes camouflage and has a spot there', () => {
  const twins = [plate(0, [0, 0, 0.4], [0, 0, 0.2]), plate(3, [0, 0, 0.4], [0.5, 0, 0.2])],
    alone = plate(6, [0.5, 0.5, 0.4], [0, 0.5, 0.2]),
    marks = marksOf([...twins, alone]);
  assert.deepEqual([...chooseHomes(twins[0], marks, SIZE, cloth(255), free)!], [1, 1]);
  assert.equal(chooseHomes(alone, marks, SIZE, cloth(255), free), undefined);
  assert.equal(chooseHomes(twins[0], marks, SIZE, cloth(20), free), undefined, 'rubber');
  const full = new Uint8Array(PLAN * PLAN).fill(1);
  assert.equal(chooseHomes(twins[0], marks, SIZE, cloth(255), full), undefined, 'two in one spot');
});
test('a face from the hub over worn paint into the rubber is painted for itself all the same', () => {
  const twins = [plate(0, [0, 0, 1], [0, 0, 0.2]), plate(3, [0, 0, 1], [0.5, 0, 0.2])],
    // One quarter takes camouflage, too little for the faces' average.
    worn = { size: 2, alpha: Uint8ClampedArray.from([0, 160, 0, 0]) };
  assert.deepEqual([...chooseHomes(twins[0], marksOf(twins), SIZE, worn, free)!], [1, 0]);
});
test('paint for a wheel is told apart from the arm five centimetres before it, not from its bolts', () => {
  const model = new T.Group().add(new T.Mesh(new T.BoxGeometry(9.7, 3, 3))),
    frame = frameOf(model),
    // The same direction from the middle below the vehicle, so the same spot on the layer.
    from = (metres: number, x = 0.3) => {
      const wheel = new T.Vector3(x, -1.1, 1.4),
        way = wheel.clone().sub(frame.middle).normalize();
      return wheel.addScaledVector(way, metres);
    },
    numbers = (place: T.Vector3, span = 0.004) => {
      const all = ownersOf(place, span, span, frame);
      return [all >>> 24, (all >>> 16) & 255, (all >>> 8) & 255, all & 255];
    };
  for (const x of [0.3, 1.7, 3.4]) {
    const [, greatest, , least] = numbers(from(0, x));
    // What `strange` compares: the exact number of a place, which lies in the middle of its own.
    const exact = (metres: number) => 1 + from(metres, x).distanceTo(frame.middle) * frame.steps.z;
    assert(exact(0.01) < greatest + 0.2 && exact(-0.01) > least - 0.2, 'a bolt');
    assert(exact(0.05) > greatest + 0.2 || exact(-0.05) < least - 0.2, 'the arm');
    assert(numbers(from(0, x), 0.1)[1] > greatest + 3, 'a long texel reaches further');
  }
});
test('of two wheels with one texture only the touched one takes paint, and both when they are linked', () => {
  const meshes = [plate(0, [0, 0, 0.4], [0, 0, 0.2]), plate(3, [0, 0, 0.4], [0.5, 0, 0.2])],
    model = new T.Group().add(...meshes),
    layer = (): Layer => ({
      width: SIZE,
      height: SIZE,
      data: new Uint8ClampedArray(SIZE * SIZE * 4),
    }),
    layers = new Map([
      ['part', layer()],
      [WHOLE, layer()],
    ]),
    marks = new Map([
      ['part', marksOf(meshes)],
      [WHOLE, new Uint8Array(SIZE * SIZE)],
    ]),
    homes: Homes = new Map(meshes.map((mesh) => [mesh, new Uint8Array(2).fill(1)]));
  markWhole(marks.get(WHOLE)!, SIZE, homes, () => true);
  const alpha = (part: string, u: number, v: number) =>
    layers.get(part)!.data[(Math.floor(v * SIZE) * SIZE + Math.floor(u * SIZE)) * 4 + 3];
  const ink = (): Ink => ({ color: '#ff0000', erase: false, cover: new Map() });
  const dab = (brush: ReturnType<typeof surfaceBrush>, only?: number) => {
    const stroke = ink(),
      at = new T.Vector3(0.5, 0.5, 1);
    brush.begin(stroke);
    const { painted } = brush.paint({
      from: at,
      to: at,
      normal: new T.Vector3(0, 0, 1),
      radius: 0.3,
      setup: 15,
      avoid: 4,
      only,
    });
    brush.finish();
    return { stroke, painted };
  };
  const single = surfaceBrush(model, { a: 'part' }, layers, marks, homes);
  dab(single);
  assert.equal(alpha(WHOLE, 0.1, 0.1), 255);
  assert.equal(alpha(WHOLE, 0.6, 0.1), 0, 'the other wheel has its own spot');
  assert.equal(alpha('part', 0.2, 0.2), 0, 'the shared texture stays clean');
  single.replay([]);
  assert.equal(alpha(WHOLE, 0.1, 0.1), 0);
  assert.equal(single.touched(meshes[0], 0, new T.Vector3(0.5, 0.4, 1)).kind, 'single');
  const linked = surfaceBrush(model, { a: 'part' }, layers, marks);
  assert.equal(linked.touched(meshes[0], 0, new T.Vector3(0.5, 0.4, 1)).kind, 'shared');
  assert.equal(dab(linked).painted, 0, 'the shared texture is asked for first');
  // The lock: the touched plate is not the locked one.
  const { group } = findParts(single.surface);
  assert.notEqual(group[0], group[2]);
  single.surface.group = group;
  assert.equal(dab(single, group[2]).painted, 0);
  assert(dab(single, group[0]).painted > 0);
});
test('a mesh is cut where the layer begins, without losing a face', () => {
  const mesh = plate(0, [0, 0, 0.4], [0, 0, 0.2]);
  new T.Group().add(mesh);
  const far = splitMesh(mesh, Uint8Array.from([0, 1]));
  assert.notEqual(far, mesh);
  assert.deepEqual([...mesh.geometry.index!.array], [0, 1, 2]);
  assert.deepEqual([...far.geometry.index!.array], [0, 2, 3]);
  assert.equal(far.parent, mesh.parent);
  assert.equal(splitMesh(far, Uint8Array.from([1])), far);
});
test('a wheel takes its bolts, a hull does not take its wheels', () => {
  const model = new T.Group(),
    material = new T.MeshStandardMaterial(),
    add = (geometry: T.BufferGeometry, x: number, y: number, z: number) => {
      const mesh = new T.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      model.add(mesh);
      return mesh;
    };
  const hull = add(new T.BoxGeometry(6, 1, 2.4), 0, 1.2, 0),
    disc = () => new T.CylinderGeometry(0.35, 0.35, 0.2, 24).rotateX(Math.PI / 2),
    wheels = [-1, 0.5].map((x) => add(disc(), x, 0.36, 1.45)),
    bolt = add(new T.BoxGeometry(0.04, 0.04, 0.05), 0.6, 0.4, 1.56),
    // The wheels of the other side stand a little further back.
    others = [-1.1, 0.4].map((x) => add(disc(), x, 0.36, -1.45)),
    tank = add(new T.BoxGeometry(0.9, 0.7, 0.5), 2, 2.1, 0.9),
    hatch = add(new T.BoxGeometry(0.4, 0.05, 0.4), 1, 1.73, 0);
  const { starts, surface } = surfaceBrush(model, {}, new Map(), new Map()),
    found = findParts(surface),
    { group, block } = found,
    of = (mesh: T.Mesh) => group[starts.get(mesh)!];
  assert.equal(of(bolt), of(wheels[1]));
  assert.notEqual(of(wheels[0]), of(wheels[1]));
  assert.notEqual(of(wheels[1]), of(hull));
  assert.equal(of(hatch), of(hull));
  assert.equal(nameOf(block(of(wheels[0]))), '车轮');
  assert.equal(nameOf(block(of(hull))), undefined);
  const counterpart = otherOnes(found);
  assert.deepEqual([...wheels, ...others].map(of).map(counterpart), [...others, ...wheels].map(of));
  assert.equal(counterpart(of(hull)), of(hull));
  assert.equal(counterpart(of(tank)), undefined);
});
