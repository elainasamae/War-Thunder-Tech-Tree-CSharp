import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { kinOf } from '../src/paint/kin';

const SIZE = 1024,
  SECTORS = 12;
/** `turn`: how far the model is turned about its axle, `texture`: which of three places of the texture it shows. */
type Wheel = { at: number[]; radius?: number; turn?: number; texture?: number; flip?: boolean };
/** Discs of triangles, each with a place of its own in the texture. */
function vehicle(wheels: Wheel[]) {
  const places: number[] = [],
    texels: number[] = [],
    group: number[] = [];
  wheels.forEach(({ at, radius = 0.4, turn = 0, texture = 0, flip }, id) => {
    for (let k = 0; k < SECTORS; k++) {
      const corner = (step: number) => {
        const angle = ((step / SECTORS) * 2 * Math.PI + turn) * (flip ? -1 : 1);
        return [at[0] + Math.cos(angle) * radius, at[1] + Math.sin(angle) * radius, at[2]];
      };
      places.push(...at, ...corner(k), ...corner(k + 1));
      const u = 20 + k * 40,
        v = 20 + texture * 100;
      texels.push(u, v, u + 30, v, u, v + 30);
      group.push(id);
    }
  });
  const block = (id: number) => {
    const { at, radius = 0.4 } = wheels[id];
    return {
      min: [at[0] - radius, at[1] - radius, at[2] - 0.1],
      max: [at[0] + radius, at[1] + radius, at[2] + 0.1],
      disc: true,
    };
  };
  return kinOf(
    {
      places: Float32Array.from(places),
      texels: Float32Array.from(texels),
      partOf: new Int16Array(group.length),
      width: () => SIZE,
    },
    { group: Int32Array.from(group), block, core: block },
  );
}
const lands = (way: T.Matrix4, from: number[], to: number[]) =>
  assert(
    new T.Vector3(...from).applyMatrix4(way).distanceTo(new T.Vector3(...to)) < 1e-4,
    new T.Vector3(...from).applyMatrix4(way).toArray().join(),
  );

test('wheels of one size are of one kind, whatever texture they show', () => {
  const kin = vehicle([
    { at: [2, 0.5, 1] },
    { at: [1, 0.5, 1], texture: 1 },
    { at: [2, 0.5, -1], texture: 1 },
    // A return roller, and an idler that merely is as large.
    { at: [0, 1, 1], radius: 0.15, texture: 2 },
    { at: [-3, 0.9, 1], texture: 2 },
  ]).of(0);
  assert.deepEqual(
    kin.map(({ id, shares }) => [id, shares]),
    [
      [1, 0],
      [2, 0],
    ],
  );
  lands(kin[0].way, [2.1, 0.8, 1], [1.1, 0.8, 1]);
  // The other side sees it as this one does.
  lands(kin[1].way, [2.1, 0.8, 1], [1.9, 0.8, -1]);
});
test('a texture that two wheels share says how one is turned against the other', () => {
  const turn = 0.7,
    kin = vehicle([
      { at: [2, 0.5, 1] },
      { at: [1, 0.5, 1], turn },
      { at: [2, 0.5, -1], flip: true },
    ]);
  const [near, far] = kin.of(0);
  assert(near.shares === 1 && far.shares === 1);
  lands(near.way, [2.4, 0.5, 1], [1 + 0.4 * Math.cos(turn), 0.5 + 0.4 * Math.sin(turn), 1]);
  lands(far.way, [2.1, 0.8, 1], [2.1, 0.2, -1]);
});
test('a spare wheel at another height counts if it shares the texture, for all of them', () => {
  const kin = vehicle([
    { at: [2, 0.5, 1] },
    { at: [-1, 0.5, 1], texture: 1 },
    { at: [0.5, 0.9, 1] },
  ]);
  assert.deepEqual(
    kin.of(1).map(({ id }) => id),
    [0, 2],
  );
});
test('a brush meets the wheels of its own side only', () => {
  const kin = vehicle([{ at: [2, 0.5, 1] }, { at: [1, 0.5, 1] }, { at: [2, 0.5, -1] }]),
    outwards = new T.Vector3(0, 0, 1),
    at = (x: number) => new T.Vector3(x, 0.5, 1);
  assert.deepEqual(kin.near(at(2.3), at(2.2), outwards, 0.05), [0]);
  assert.deepEqual(kin.near(at(2.3), at(1.2), outwards, 0.05), [0, 1]);
  assert.deepEqual(kin.near(at(3), at(3.1), outwards, 0.05), []);
});
