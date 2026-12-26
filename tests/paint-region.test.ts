import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { coverSurfaces } from '../src/paint/coverage';
import { surfaceBrush, type Layer } from '../src/paint/brush';
import { layOut, plateNormal, wallsBeside, type Rule } from '../src/paint/region';

const SIZE = 256;
type Panel = {
  part?: string;
  at: number[];
  size: number[];
  uv: number[];
  turn?: number;
  lean?: number;
};
/** Flat panels facing +z, in metres; `uv` in parts of the texture of their part. */
function vehicle(panels: Panel[]) {
  const model = new T.Group(),
    bindings: Record<string, string> = {};
  for (const { part, at, size, uv, turn, lean } of panels) {
    const geometry = new T.PlaneGeometry(size[0], size[1]);
    const [u, v, w, h] = uv,
      old = geometry.attributes.uv;
    for (let i = 0; i < old.count; i++) old.setXY(i, u + old.getX(i) * w, v + old.getY(i) * h);
    const material = new T.MeshStandardMaterial({ map: new T.Texture() });
    material.name = part ? 'mat_' + part : 'track';
    if (part) bindings[material.name] = part;
    const mesh = new T.Mesh(geometry, material);
    mesh.position.fromArray(at);
    mesh.rotation.set(-(lean ?? 0), turn ?? 0, 0);
    model.add(mesh);
  }
  model.updateMatrixWorld(true);
  const layers = new Map<string, Layer>(),
    masks = new Map<string, Uint8Array>();
  for (const part of new Set(Object.values(bindings))) {
    layers.set(part, {
      width: SIZE,
      height: SIZE,
      data: new Uint8ClampedArray(SIZE * SIZE * 4),
    });
    const mask = new Uint8Array(SIZE * SIZE);
    masks.set(part, mask);
    coverSurfaces(
      mask,
      SIZE,
      (model.children as T.Mesh[]).filter(
        (mesh) => bindings[(mesh.material as T.Material).name] === part,
      ),
    );
  }
  const { surface } = surfaceBrush(model, bindings, layers, masks);
  const rule: Rule = { protect: true, cover: true, paired: false };
  /** A picture of 1 × 0.7 m at the origin, looked at from +z. */
  const lay = (change: Partial<Rule> = {}) => {
    const { region, patches } = layOut(
      surface,
      {
        origin: new T.Vector3(0, 0, 0),
        right: new T.Vector3(1, 0, 0),
        up: new T.Vector3(0, 1, 0),
        normal: new T.Vector3(0, 0, 1),
        width: 1,
        height: 0.7,
      },
      15,
      { ...rule, ...change },
      new T.Box3(),
    );
    /** Whether the picture reaches a place on the vehicle. */
    const on = (x: number, y: number, z: number) => {
      const i =
        (Math.floor((y / 0.7 + 0.5) * region.rows) * region.cols +
          Math.floor((x + 0.5) * region.cols)) *
        4;
      return !!region.cells[i + 3] && z <= region.cells[i] && z >= region.cells[i + 1];
    };
    return { on, parts: [...patches.keys()].sort(), finding: region.finding };
  };
  return { surface, lay };
}
const side: Panel = { part: 'hull', at: [0, 0, 0], size: [4, 2], uv: [0, 0, 0.5, 0.25] };

test('a picture goes on over a hatch, a box and a plate with other textures', () => {
  const { lay } = vehicle([
    side,
    { part: 'gun', at: [0.2, 0, 0.02], size: [0.3, 0.3], uv: [0, 0, 0.3, 0.3] },
    // Stands out much further than one step, but all around it is the picture.
    { part: 'box', at: [-0.2, 0, 0.35], size: [0.2, 0.2], uv: [0, 0, 0.3, 0.3] },
  ]);
  const { on, parts, finding } = lay();
  assert.deepEqual(parts, ['box', 'gun', 'hull']);
  assert(on(0, 0, 0) && on(0.2, 0, 0.02) && on(-0.2, 0, 0.35));
  assert.deepEqual(finding, { covered: 0, left: 0, unpaintable: 0, beyond: 0 });
});
test('a gun barrel before the picture stays as it is, and so does the hull behind a skirt', () => {
  const { lay } = vehicle([
    side,
    { part: 'gun', at: [0.6, 0.1, 0.35], size: [1.6, 0.08], uv: [0, 0, 0.9, 0.05] },
    { part: 'inner', at: [0, 0, -0.15], size: [4, 2], uv: [0, 0, 0.5, 0.25] },
  ]);
  const { on, parts } = lay();
  assert(!on(0.3, 0.1, 0.35), 'the barrel');
  assert(on(0.3, 0.1, 0) || on(0.3, 0.16, 0), 'the side below it');
  assert(!on(-0.3, -0.1, -0.15), 'the inner hull');
  assert(parts.includes('hull') && !parts.includes('inner'));
});
test('a small flush fitting that exists a few times is covered, unless that is switched off', () => {
  const cap = (x: number, z = 0.005): Panel => ({
    part: 'cap',
    at: [x, 0, z],
    size: [0.12, 0.12],
    uv: [0.1, 0.1, 0.2, 0.2],
  });
  const { lay } = vehicle([side, cap(0.1), cap(1.5)]);
  assert(lay().finding.covered > 0.005 && lay().finding.left === 0);
  assert(lay({ cover: false }).finding.left > 0.005);
  // Protection off: everything is covered in any case.
  assert.equal(lay({ protect: false, cover: false }).finding.left, 0);
  // At many places it stays, like the wheels.
  assert(vehicle([side, ...[0.1, 1.5, -1.5, -0.9].map((x) => cap(x))]).lay().finding.left > 0.005);
  // Equipment that stands out is no hole in the picture.
  assert.equal(vehicle([side, cap(0.1, 0.12), cap(1.5, 0.12)]).lay().finding.covered, 0);
});
test('a small face with the texture of a large part elsewhere never takes the picture', () => {
  const { lay } = vehicle([
    side,
    { part: 'fender', at: [0.1, 0, 0.005], size: [0.1, 0.1], uv: [0.1, 0.1, 0.4, 0.4] },
    { part: 'fender', at: [2.5, 3, 0], size: [1.5, 0.6], uv: [0.1, 0.1, 0.4, 0.4] },
  ]);
  const { finding } = lay();
  assert.equal(finding.covered, 0);
  assert(finding.left > 0);
});
test('a bolt below the pointer does not tilt a picture, the face of a plate does', () => {
  const tilted = Math.PI / 4;
  const { surface } = vehicle([
    side,
    { part: 'bolt', at: [0, 0, 0.02], size: [0.04, 0.04], uv: [0, 0, 0.1, 0.1], turn: tilted },
  ]);
  const bolt = new T.Vector3(Math.sin(tilted), 0, Math.cos(tilted)),
    front = new T.Vector3(0, 0, 1),
    at = new T.Vector3(0, 0, 0.02);
  assert(plateNormal(surface, at, bolt, front, 1, 15).dot(front) > 0.999);
  // A tiny picture is meant for the bolt itself.
  assert(plateNormal(surface, at, bolt, front, 0.04, 15).dot(bolt) > 0.999);
  const wall = vehicle([{ ...side, turn: tilted }]).surface;
  assert(plateNormal(wall, new T.Vector3(), bolt, front, 1, 15).dot(bolt) > 0.999);
});

test('beside a bevel that only shows as a thin line the plates that look at the viewer are found', () => {
  // A side one metre high, on it a roof that rises by 14 degrees from the vertical line of sight, and a wall far behind.
  const steep = (76 * Math.PI) / 180,
    { surface } = vehicle([
      { part: 'hull', at: [0, -0.5, 0], size: [4, 1], uv: [0, 0, 0.4, 0.4] },
      {
        part: 'hull',
        at: [0, 0.3 * Math.cos(steep), -0.3 * Math.sin(steep)],
        size: [4, 0.6],
        uv: [0.5, 0, 0.4, 0.4],
        lean: steep,
      },
      { part: 'hull', at: [0, 1.2, -3], size: [4, 2], uv: [0, 0.5, 0.4, 0.4] },
    ]),
    front = new T.Vector3(0, 0, 1),
    touched = new T.Vector3(0, 0.05, -0.2);
  const [wall, ...others] = wallsBeside(surface, touched, front, 0.8, 15);
  assert(wall.normal.dot(front) > 0.999);
  assert(Math.abs(wall.middle.z) < 0.001 && wall.middle.y < 0, wall.middle.toArray().join());
  assert.equal(others.length, 0, 'what stands three metres behind is no neighbour');
  // In the middle of a wide roof there is none.
  assert.deepEqual(wallsBeside(surface, new T.Vector3(0, 1.2, -9), front, 0.8, 15), []);
});
