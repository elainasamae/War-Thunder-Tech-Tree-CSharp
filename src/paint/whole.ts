import * as T from 'three';
import { fillTriangle, MIRRORED, MIRRORED_EDGE, REPEATED, RIVAL, USED } from './coverage';

/**
 * The layer over the whole vehicle. The game lays its camouflage through a second set of texture coordinates: one square
 * in which each place has a spot of its own, every wheel and both sides included. What shares its part's texture with
 * other places is therefore painted there instead.
 */
export const WHOLE = '*';
/** Per mesh, for each of its triangles: 1 if its paint goes to the layer over the whole vehicle. */
export type Homes = Map<T.Mesh, Uint8Array>;

/**
 * Things that stand behind each other, like a wheel and the arm before it, have one spot on the layer. Each painted texel
 * therefore remembers where on the vehicle its paint belongs, to some two centimetres: how far along the vehicle, and
 * how far from the middle of the camouflage's cloth. One stroke or picture may lie over two things with one spot, like a
 * plate and the bottom of a recess in it; so it keeps the greatest and the least of both.
 */
export type Frame = {
  middle: T.Vector3;
  /** Where the vehicle begins, and the steps per metre along it and away from the middle. */
  steps: T.Vector3;
};
const STEPS = 253;
/** In metres: the head of a rivet takes the paint of its plate. */
const RELIEF = 0.015;
export function frameOf(model: T.Object3D): Frame {
  const { min, max } = new T.Box3().setFromObject(model),
    middle = new T.Vector3(0, min.y - 0.3, 0),
    corner = new T.Vector3();
  // The corner that is furthest away, not that of the box: every centimetre counts between a wheel and its arm.
  let reach = 0;
  model.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return;
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      corner.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      reach = Math.max(reach, corner.distanceToSquared(middle));
    }
  });
  return {
    middle,
    steps: new T.Vector3(min.x, STEPS / (max.x - min.x), STEPS / Math.sqrt(reach)),
  };
}
/** How far from the usual start, as a share of the whole. */
const shiftOf = (refits: number) => (!refits ? 0 : refits & 1 ? 0.5 : refits & 2 ? 0.25 : 0.75);
const least = (value: number) => 1 + Math.min(STEPS, Math.max(0, Math.floor(value))),
  greatest = (value: number) => 1 + Math.min(STEPS, Math.max(0, Math.ceil(value)));
/**
 * The numbers around a place, 1 … 254 each, in one: the greatest along the vehicle and away from the middle, then the
 * least. `spanX` and `spanAway` are how far a texel of the layer goes there, in metres. The bricks of a modification may
 * lie right on the plate below them; so what a modification brings along (`refits`, armor.ts) counts from elsewhere, each
 * one from a place of its own. Both numbers do: where one of them starts anew it holds for everything.
 */
export function ownersOf(
  place: T.Vector3,
  spanX: number,
  spanAway: number,
  { middle, steps }: Frame,
  refits = 0,
) {
  const shift = shiftOf(refits),
    turn = (value: number, by: number) => (value + by * STEPS) % (STEPS + 1e-3);
  const along = turn((place.x - steps.x) * steps.y, shift),
    away = turn(place.distanceTo(middle) * steps.z, shift && 0.5),
    x = (spanX + RELIEF) * steps.y,
    r = (spanAway + RELIEF) * steps.z;
  return (
    ((greatest(along + x) << 24) |
      (greatest(away + r) << 16) |
      (least(along - x) << 8) |
      least(away - r)) >>>
    0
  );
}
/**
 * The same for shaders. `strange` says whether the paint at a spot of the layer belongs somewhere else than to a place.
 * The least numbers are kept as what is missing to 255.
 */
export const STRANGE = `
vec2 ownerOf(vec3 place, vec3 middle, vec3 steps, float refits) {
  vec2 own = 1. + clamp(vec2((place.x - steps.x) * steps.y, distance(place, middle) * steps.z), 0., ${STEPS}.);
  int kind = int(refits + .5);
  if (kind == 0) return own;
  float by = (kind & 1) != 0 ? .5 : (kind & 2) != 0 ? .25 : .75;
  return 1. + mod(own - 1. + vec2(by, .5) * ${STEPS}., ${STEPS}.001);
}
/** The same as ownersOf, where a pixel is a texel of the layer. */
vec4 ownersOf(vec3 place, vec3 middle, vec3 steps, float refits) {
  vec2 own = ownerOf(place, middle, steps, refits), span = fwidth(ownerOf(place, middle, steps, 0.)) + ${RELIEF} * steps.yz;
  return vec4(min(ceil(own + span), 254.), 255. - max(floor(own - span), 1.)) / 255.;
}
bool strange(sampler2D owner, vec2 at, vec3 place, vec3 middle, vec3 steps, float refits) {
  ivec2 size = textureSize(owner, 0), low = ivec2(floor(fract(at) * vec2(size) - .5));
  vec2 here = ownerOf(place, middle, steps, refits);
  bool any = false;
  // The four texels that filtering mixes; at the edge of the paint some have no owner.
  for (int k = 0; k < 4; k++) {
    vec4 own = floor(texelFetch(owner, (low + ivec2(k & 1, k >> 1)) & (size - 1), 0) * 255. + .5);
    if (own.x < .5) continue;
    any = true;
    if (all(lessThan(here, own.xy + .2)) && all(greaterThan(here, 254.8 - own.zw))) return false;
  }
  return any;
}`;

/** Metres that a texel of the layer may be long, were it 4096 texels wide; beyond that a drawing falls into blocks. */
const COARSE = 0.1;
/** How much of the camouflage shows on dirty paint, 0 … 255. Rubber and bare metal show less. */
export const BARE = 25;

/** How much of the camouflage a part's own texture lets through, 0 … 255, in a small square. */
export type Cloth = { size: number; alpha: Uint8ClampedArray };
export function readCloth(image: CanvasImageSource, size = 512): Cloth {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size),
    alpha = new Uint8ClampedArray(size * size);
  // Bare metal and rubber have 128 there, untouched paint has 255.
  for (let i = 0; i < alpha.length; i++) alpha[i] = (data[i * 4 + 3] - 128) * 2;
  return { size, alpha };
}

const wrapped = (x: number, size: number) => Math.floor((x - Math.floor(x)) * size) % size;
export const clothAt = ({ size, alpha }: Cloth, x: number, y: number) =>
  alpha[wrapped(y, size) * size + wrapped(x, size)];

/** Cells along a side of the plan below. */
export const PLAN = 256;
/** Two places of one spot this close together (in metres) are one thing, like the two discs of a wheel. */
const APART = 0.4;
/** Seen from the middle below the vehicle, two places in one direction (as a cosine, some 15°) lie one behind the other. */
const BEHIND = 0.966;
/** Share of a face that may lie over another place in the plan. */
const CROWDED = 0.5;
/**
 * Marks where the second coordinates bring two visible places together. Around a point below the vehicle the camouflage
 * lies like a cloth, so a wheel and the hull behind it share a spot, of which only one is seen. A few older models have the
 * same spot for both sides, or for the turret and the hull; there a drawing would show twice.
 */
export function crowdedPlaces(
  renderer: T.WebGLRenderer,
  model: T.Object3D,
  /** The meshes that take camouflage, with the marks of their parts' textures. */
  able: Map<T.Mesh, T.Texture>,
) {
  const crowded = new Uint8Array(PLAN * PLAN);
  if (!renderer.extensions.has('EXT_color_buffer_float')) return crowded;
  const width = 420,
    height = 280,
    target = new T.WebGLRenderTarget(width, height, {
      type: T.FloatType,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    }),
    where = { value: false },
    probes = new Map<T.Material, T.ShaderMaterial>(),
    before = new Map<T.Mesh, T.Material>(),
    box = new T.Box3().setFromObject(model),
    middle = box.getCenter(new T.Vector3()),
    reach = box.getSize(new T.Vector3()).length() / 2,
    camera = new T.OrthographicCamera(
      -reach,
      reach,
      (reach * height) / width,
      (-reach * height) / width,
      0,
      reach * 4,
    ),
    scene = new T.Scene();
  function probe(mat: T.MeshStandardMaterial, marks?: T.Texture) {
    const own = !!marks;
    let ready = probes.get(mat);
    if (!ready) {
      ready = new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: {
          where,
          map: { value: mat.map },
          marks: { value: marks ?? null },
          place: { value: mat.map?.matrix ?? new T.Matrix3() },
        },
        vertexShader: `
          ${own ? 'attribute vec2 uv1;' : ''}
          uniform mat3 place;
          varying vec2 a, b;
          varying vec3 world;
          void main() {
            a = (place * vec3(uv, 1.)).xy;
            b = ${own ? '(place * vec3(uv1, 1.)).xy' : 'a'};
            vec4 at = modelMatrix * vec4(position, 1.);
            world = at.xyz;
            gl_Position = projectionMatrix * viewMatrix * at;
          }`,
        fragmentShader: `
          uniform sampler2D map, marks;
          uniform bool where;
          varying vec2 a, b;
          varying vec3 world;
          void main() {
            // Only what takes the camouflage shows its paint; what has a texture of its own can be put right (restore.ts).
            float takes = ${own ? 'step(.65, texture2D(map, a).a) * float((int(texture2D(marks, a).r * 255. + .5) & 6) != 0)' : '0.'};
            gl_FragColor = where ? vec4(world, takes) : vec4(fract(b), 0., takes);
          }`,
      });
      probes.set(mat, ready);
    }
    return ready;
  }
  model.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return;
    before.set(mesh, mesh.material);
    mesh.material = probe(mesh.material, able.get(mesh));
  });
  const parent = model.parent,
    auto = renderer.autoClear,
    old = renderer.getRenderTarget(),
    clear = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha();
  /** Whether the places noted for a cell and for a pixel are two different things side by side. */
  function apart(f: number, i: number) {
    const [x, y, z] = [first[f], first[f + 1], first[f + 2]],
      [u, v, w] = [places[i], places[i + 1], places[i + 2]];
    if (Math.hypot(x - u, y - v, z - w) < APART) return false;
    const low = box.min.y - 0.3;
    return (
      x * u + (y - low) * (v - low) + z * w <
      BEHIND * Math.hypot(x, y - low, z) * Math.hypot(u, v - low, w)
    );
  }
  const spots = new Float32Array(width * height * 4),
    places = new Float32Array(width * height * 4),
    first = new Float32Array(PLAN * PLAN * 3).fill(NaN);
  try {
    scene.add(model);
    renderer.autoClear = true;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(target);
    for (const [turn, rise] of [
      [0, 0.1],
      [2, 0.1],
      [4, 0.1],
      [6, 0.1],
      [1, 0.6],
      [3, 0.6],
      [5, 0.6],
      [7, 0.6],
      [0, 20],
    ]) {
      const angle = (turn * Math.PI) / 4;
      camera.position
        .set(Math.cos(angle), rise, Math.sin(angle))
        .setLength(reach * 2)
        .add(middle);
      camera.lookAt(middle);
      for (const [mode, data] of [
        [false, spots],
        [true, places],
      ] as const) {
        where.value = mode;
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(target, 0, 0, width, height, data);
      }
      for (let i = 0; i < spots.length; i += 4) {
        if (spots[i + 3] < 0.5) continue;
        const id = Math.floor(spots[i + 1] * PLAN) * PLAN + Math.floor(spots[i] * PLAN),
          f = id * 3;
        if (Number.isNaN(first[f])) first.set(places.subarray(i, i + 3), f);
        else if (apart(f, i)) crowded[id] = 1;
      }
    }
  } finally {
    for (const [mesh, material] of before) mesh.material = material;
    for (const material of probes.values()) material.dispose();
    if (parent) parent.add(model);
    else scene.remove(model);
    renderer.setRenderTarget(old);
    renderer.autoClear = auto;
    renderer.setClearColor(clear, alpha);
    target.dispose();
  }
  return crowded;
}

/**
 * Which triangles of a mesh go to the layer over the whole vehicle: those whose texture shows elsewhere too, if more of
 * them can be painted there. One triangle may reach from a wheel's hub over its paint into the rubber.
 */
export function chooseHomes(
  mesh: T.Mesh,
  marks: Uint8Array,
  marksSize: number,
  cloth: Cloth,
  crowded: Uint8Array,
): Uint8Array | undefined {
  const { position, uv, uv1 } = mesh.geometry.attributes,
    order = mesh.geometry.index,
    { matrix } = (mesh.material as T.MeshStandardMaterial).map!;
  if (!uv1) return;
  const homes = new Uint8Array(Math.floor((order?.count ?? position.count) / 3)),
    own = [new T.Vector2(), new T.Vector2(), new T.Vector2()],
    whole = own.map((v) => v.clone()),
    place = own.map(() => new T.Vector3()),
    e = new T.Vector3(),
    f = new T.Vector3(),
    side = new T.Vector3();
  let any = false;
  for (let i = 0; i < homes.length; i++) {
    for (let k = 0; k < 3; k++) {
      const n = order ? order.getX(i * 3 + k) : i * 3 + k;
      own[k].set(uv.getX(n), uv.getY(n)).applyMatrix3(matrix);
      whole[k].set(uv1.getX(n), uv1.getY(n)).applyMatrix3(matrix);
      place[k].fromBufferAttribute(position, n).applyMatrix4(mesh.matrixWorld);
    }
    const ux = own[1].x - own[0].x,
      uy = own[1].y - own[0].y,
      vx = own[2].x - own[0].x,
      vy = own[2].y - own[0].y;
    // Places over the triangle, close enough to each other to meet a shared patch within a large plate.
    const steps = T.MathUtils.clamp(
      Math.ceil((Math.max(Math.hypot(ux, uy), Math.hypot(vx, vy)) * marksSize) / 12),
      3,
      14,
    );
    let shared = 0,
      full = 0,
      takes = 0,
      seen = 0;
    for (let a = 0; a < steps; a++)
      for (let b = 0; a + b < steps; b++) {
        const s = (a + 1 / 3) / steps,
          t = (b + 1 / 3) / steps,
          x = own[0].x + ux * s + vx * t,
          y = own[0].y + uy * s + vy * t,
          mark = marks[wrapped(y, marksSize) * marksSize + wrapped(x, marksSize)];
        seen++;
        // A thin edge lies in texels that are only marked as the border of others.
        if (mark & (mark & USED ? REPEATED | MIRRORED : RIVAL | MIRRORED_EDGE)) shared++;
        const wide = whole[0].x + (whole[1].x - whole[0].x) * s + (whole[2].x - whole[0].x) * t,
          high = whole[0].y + (whole[1].y - whole[0].y) * s + (whole[2].y - whole[0].y) * t;
        full += crowded[wrapped(high, PLAN) * PLAN + wrapped(wide, PLAN)];
        if (clothAt(cloth, x, y) >= BARE) takes++;
      }
    if (!shared || takes <= seen - shared || full > seen * CROWDED) continue;
    // The longer side of a texel of the layer on this face, in metres.
    const px = whole[1].x - whole[0].x,
      py = whole[1].y - whole[0].y,
      qx = whole[2].x - whole[0].x,
      qy = whole[2].y - whole[0].y,
      turn = px * qy - py * qx;
    // A face over half of the layer or more is not laid out for it; some fittings have coordinates of another kind there.
    if (Math.abs(turn) < 1e-12 || Math.max(...[px, py, qx, qy].map(Math.abs)) > 0.5) continue;
    e.subVectors(place[1], place[0]);
    f.subVectors(place[2], place[0]);
    const along = side
      .copy(e)
      .multiplyScalar(qy / turn)
      .addScaledVector(f, -py / turn)
      .length();
    const across = side
      .copy(f)
      .multiplyScalar(px / turn)
      .addScaledVector(e, -qx / turn)
      .length();
    if (Math.max(along, across) / 4096 > COARSE) continue;
    homes[i] = 1;
    any = true;
  }
  return any ? homes : undefined;
}

/**
 * Cuts a mesh in two: the faces painted on the layer over the whole vehicle, which is given back, and the others, which it
 * keeps. Both halves share their corners.
 */
export function splitMesh(mesh: T.Mesh, own: Uint8Array) {
  const { geometry } = mesh,
    { index } = geometry,
    halves: number[][] = [[], []];
  for (let i = 0; i < own.length * 3; i++)
    halves[own[Math.floor(i / 3)]].push(index ? index.getX(i) : i);
  if (!halves[0].length) return mesh;
  const [rest, far] = halves.map((corners) => {
    const half = new T.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes))
      half.setAttribute(name, attribute);
    half.setIndex(new T.BufferAttribute(new Uint32Array(corners), 1));
    return half;
  });
  const twin = mesh.clone(false);
  mesh.geometry = rest;
  twin.geometry = far;
  mesh.parent!.add(twin);
  twin.updateMatrixWorld(true);
  return twin;
}

/** Marks the texels of the layer that its triangles lie in; the border around them may be painted as well. */
export function markWhole(
  mask: Uint8Array,
  size: number,
  homes: Homes,
  shown: (mesh: T.Mesh) => boolean,
) {
  mask.fill(0);
  const at = [new T.Vector2(), new T.Vector2(), new T.Vector2()];
  for (const [mesh, own] of homes) {
    if (!shown(mesh)) continue;
    const { uv1 } = mesh.geometry.attributes,
      order = mesh.geometry.index,
      { matrix } = (mesh.material as T.MeshStandardMaterial).map!;
    for (let i = 0; i < own.length; i++) {
      if (!own[i]) continue;
      for (let k = 0; k < 3; k++) {
        const n = order ? order.getX(i * 3 + k) : i * 3 + k;
        const edit = mesh.geometry.attributes.editUV;
        if (edit) at[k].set(edit.getX(n), edit.getY(n)).multiplyScalar(size);
        else at[k].set(uv1.getX(n), uv1.getY(n)).applyMatrix3(matrix).multiplyScalar(size);
      }
      const [a, b, c] = at;
      fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y, (y, from, to) => {
        const row = (y & (size - 1)) * size;
        for (let x = from; x < to; x++) mask[row + (x & (size - 1))] = USED;
      });
    }
  }
}

/**
 * How well the faces show (0 to 2, see seen.ts) that have a texel of the layer (`own`), and the best that shows at a spot of
 * the game's camouflage (`cloth`). With the texels around them that filtering mixes in.
 */
export function sightMaps(homes: Homes, seen: Map<T.Mesh, Uint8Array>, size: number) {
  const own = new Uint8Array(size * size).fill(2),
    cloth = new Uint8Array(size * size),
    at = [new T.Vector2(), new T.Vector2(), new T.Vector2()];
  function fill(map: Uint8Array, value: number, around: number) {
    const [a, b, c] = at;
    fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y, (y, from, to) => {
      for (let v = y - around; v <= y + around; v++) {
        const row = (v & (size - 1)) * size;
        for (let x = from - around; x < to + around; x++) map[row + (x & (size - 1))] = value;
      }
    });
  }
  // What shows best goes last, over the edges of the others.
  for (const level of [0, 1, 2])
    for (const mesh of homes.keys()) {
      const { index, attributes } = mesh.geometry,
        editUV = attributes.editUV as T.BufferAttribute,
        uv1 = attributes.uv1 as T.BufferAttribute,
        faces = seen.get(mesh),
        { matrix } = (mesh.material as T.MeshStandardMaterial).map!;
      if (!faces) continue;
      for (let i = 0; i < faces.length; i++) {
        if (faces[i] !== level) continue;
        for (let k = 0; k < 3; k++)
          at[k].fromBufferAttribute(editUV, index!.getX(i * 3 + k)).multiplyScalar(size);
        fill(own, level, 2);
        if (!level) continue;
        for (let k = 0; k < 3; k++)
          at[k]
            .fromBufferAttribute(uv1, index!.getX(i * 3 + k))
            .applyMatrix3(matrix)
            .multiplyScalar(size);
        fill(cloth, level, 1);
      }
    }
  return { own, cloth };
}
export type Sight = ReturnType<typeof sightMaps>;
