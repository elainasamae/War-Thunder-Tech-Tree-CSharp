import * as T from 'three';

/**
 * The marks of a texel. USED, MIRRORED (z and -z) and REPEATED (at another place altogether) are about texels that lie in
 * a surface. EDGE, RIVAL and MIRRORED_EDGE are about the border around it: filtering shows those texels too, so painting
 * one that another surface reads would colour that surface as well.
 */
export const USED = 1,
  MIRRORED = 2,
  REPEATED = 4,
  EDGE = 8,
  RIVAL = 16,
  MIRRORED_EDGE = 32,
  /** Repeated at more than three places of the same side, like a wheel, a bolt or a tile of reactive armour. */
  MANY = 64;

/** What else shows a texel: nothing, the same place on the other side of the vehicle, or another place altogether. */
export type Kind = 'shared' | 'mirror' | 'single' | 'unknown';
export function classify(value: number): Kind {
  if (value & REPEATED) return 'shared';
  if (value & MIRRORED) return 'mirror';
  return value & USED ? 'single' : 'unknown';
}

/** Runs over the cells of a grid whose centres lie in a triangle; half-open edges, so that neighbours share none. */
export function fillTriangle(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  row: (y: number, from: number, to: number) => boolean | void,
) {
  const end = Math.max(ay, by, cy);
  for (let y = Math.ceil(Math.min(ay, by, cy) - 0.5); y + 0.5 < end; y++) {
    const at = y + 0.5;
    let left = Infinity,
      right = -Infinity;
    for (let j = 0; j < 3; j++) {
      const px = j ? (j === 1 ? bx : cx) : ax,
        py = j ? (j === 1 ? by : cy) : ay,
        qx = j ? (j === 1 ? cx : ax) : bx,
        qy = j ? (j === 1 ? cy : ay) : by;
      if (py > at === qy > at) continue;
      const x = px + (qx - px) * ((at - py) / (qy - py));
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
    const from = Math.ceil(left - 0.5),
      to = Math.ceil(right - 0.5);
    if (from < to && row(y, from, to)) return;
  }
}
/** A sliver or a tiny face between the texel centres: it has no texel of its own by the rule above. */
export function isThin(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  let thin = true;
  fillTriangle(ax, ay, bx, by, cx, cy, () => !(thin = false));
  return thin;
}

// Two surfaces this close (in millimetres) are one place: both faces of a plate, or the halves of a mirrored hull.
const SAME = 50;
/** Places this close belong to one fitting, such as the two halves of a hatch. */
const FITTING = 250;
const PLACES = 3;
/** A texture that lies this many times over its faces, like that of a wire netting, shows everywhere at several places. */
const TILED = 12;
/** Thin faces from this size on (in square millimetres) count as much as any other. */
const LARGE = 200;

export const coverScratch = (size: number) => new Int16Array(size * size * 3 * PLACES);
/**
 * Marks how the surfaces of one part use its texture. Looks at where a texel lies on the vehicle, not at the winding of
 * its triangles; two unrelated fittings may well be wound against each other. Wrapped after rasterization.
 */
export function coverSurfaces(
  mask: Uint8Array,
  size: number,
  meshes: T.Mesh[],
  // Large; whoever marks several textures in a row hands over the same one.
  scratch = coverScratch(size),
  /** The faces that nobody sees (outside.ts): what they show is no reason to leave a place clean. */
  hidden?: Map<T.Mesh, Uint8Array>,
) {
  mask.fill(0);
  const wrap = size - 1,
    first = scratch,
    // The other places of a repeated texel follow the first ones, as many as are told apart.
    others = new Uint8Array(size * size);
  // Per triangle: three corners in texels, then in millimetres.
  let total = 0;
  for (const { geometry } of meshes)
    total += Math.floor((geometry.index?.count ?? geometry.attributes.position.count) / 3);
  const at = new Float32Array(total * 6),
    place = new Float32Array(total * 9),
    unseen = new Uint8Array(total);
  const uv = new T.Vector2(),
    corner = new T.Vector3();
  let n = 0;
  for (const mesh of meshes) {
    const { index, attributes } = mesh.geometry,
      map = (mesh.material as T.MeshStandardMaterial).map!,
      count = Math.floor((index?.count ?? attributes.position.count) / 3) * 3;
    map.updateMatrix();
    const own = hidden?.get(mesh);
    if (own) unseen.set(own, n / 3);
    for (let i = 0; i < count; i++, n++) {
      const k = index ? index.getX(i) : i;
      uv.set(attributes.uv.getX(k), attributes.uv.getY(k)).applyMatrix3(map.matrix);
      at[n * 2] = uv.x * size;
      at[n * 2 + 1] = uv.y * size;
      corner
        .fromBufferAttribute(attributes.position, k)
        .applyMatrix4(mesh.matrixWorld)
        .multiplyScalar(1000);
      place[n * 3] = corner.x;
      place[n * 3 + 1] = corner.y;
      place[n * 3 + 2] = corner.z;
    }
  }
  // Visiting each texel a hundred times would take many seconds.
  let repeats = 0;
  for (let t = 0; t < at.length; t += 6)
    repeats +=
      Math.abs(
        (at[t + 2] - at[t]) * (at[t + 5] - at[t + 1]) -
          (at[t + 4] - at[t]) * (at[t + 3] - at[t + 1]),
      ) / 2;
  if (repeats > TILED * size * size) {
    mask.fill(USED | REPEATED | MANY);
    return;
  }
  /** Is a place the one noted first for this texel (0), the same on the other side (1) or another one (2)? */
  function compare(id: number, x: number, y: number, z: number) {
    const f = id * 3,
      z0 = first[f + 2];
    if (Math.abs(x - first[f]) >= SAME || Math.abs(y - first[f + 1]) >= SAME) return 2;
    if (Math.abs(z - z0) < SAME) return 0;
    // A turret may stand a little beside the middle of the vehicle; its sides are still each other's mirror image.
    const aside = z * z0 < 0 ? Math.min(300, Math.abs(z - z0) * 0.2) : 0;
    return Math.abs(z + z0) < Math.max(SAME, aside) ? 1 : 2;
  }
  function keep(id: number, x: number, y: number, z: number) {
    first[id * 3] = x;
    first[id * 3 + 1] = y;
    first[id * 3 + 2] = z;
  }
  function use(id: number, x: number, y: number, z: number) {
    if (!(mask[id] & USED)) {
      mask[id] = USED;
      keep(id, x, y, z);
      return;
    }
    const other = compare(id, x, y, z);
    if (!other) return;
    mask[id] |= other === 1 ? MIRRORED : REPEATED;
    if (other === 1 || mask[id] & MANY) return;
    // Another fitting, or only another face of one that is known? The two sides of the vehicle count once.
    z = Math.abs(z);
    for (let k = 0; k <= others[id]; k++) {
      const f = (k * size * size + id) * 3;
      if (
        Math.abs(x - scratch[f]) < FITTING &&
        Math.abs(y - scratch[f + 1]) < FITTING &&
        Math.abs(z - Math.abs(scratch[f + 2])) < FITTING
      )
        return;
    }
    if (++others[id] >= PLACES) mask[id] |= MANY;
    else keep(others[id] * size * size + id, x, y, z);
  }
  const thin: number[] = [];
  /** Marks the texels whose centres lie in a triangle; `spare`: only those that nothing else shows. */
  function fill(i: number, spare?: Uint8Array) {
    const t = i * 6,
      p = i * 9,
      ax = at[t],
      ay = at[t + 1],
      ux = at[t + 2] - ax,
      uy = at[t + 3] - ay,
      vx = at[t + 4] - ax,
      vy = at[t + 5] - ay,
      turn = ux * vy - uy * vx;
    let any = false;
    if (turn) {
      // Millimetres per texel along both axes of the texture, and the place of the texture's origin.
      const x1 = place[p + 3] - place[p],
        y1 = place[p + 4] - place[p + 1],
        z1 = place[p + 5] - place[p + 2],
        x2 = place[p + 6] - place[p],
        y2 = place[p + 7] - place[p + 1],
        z2 = place[p + 8] - place[p + 2],
        xu = (x1 * vy - x2 * uy) / turn,
        yu = (y1 * vy - y2 * uy) / turn,
        zu = (z1 * vy - z2 * uy) / turn,
        xv = (x2 * ux - x1 * vx) / turn,
        yv = (y2 * ux - y1 * vx) / turn,
        zv = (z2 * ux - z1 * vx) / turn;
      fillTriangle(ax, ay, ax + ux, ay + uy, ax + vx, ay + vy, (y, from, to) => {
        any = true;
        const dy = y + 0.5 - ay,
          row = (y & wrap) * size;
        for (let x = from; x < to; x++) {
          if (spare?.[row + (x & wrap)]) continue;
          const dx = x + 0.5 - ax;
          use(
            row + (x & wrap),
            place[p] + xu * dx + xv * dy,
            place[p + 1] + yu * dx + yv * dy,
            place[p + 2] + zu * dx + zv * dy,
          );
        }
      });
    }
    if (!any && !spare) thin.push(i);
  }
  for (let i = 0; i < total; i++) if (!unseen[i]) fill(i);
  /** Goes along the edges of a triangle in steps of a texel. */
  function edges(
    i: number,
    visit: (u: number, v: number, x: number, y: number, z: number) => void,
  ) {
    for (let j = 0; j < 3; j++) {
      const a = i * 3 + j,
        b = i * 3 + ((j + 1) % 3),
        u = at[a * 2],
        v = at[a * 2 + 1],
        du = at[b * 2] - u,
        dv = at[b * 2 + 1] - v,
        x = place[a * 3],
        y = place[a * 3 + 1],
        z = place[a * 3 + 2],
        dx = place[b * 3] - x,
        dy = place[b * 3 + 1] - y,
        dz = place[b * 3 + 2] - z,
        steps = Math.max(1, Math.ceil(Math.max(Math.abs(du), Math.abs(dv))));
      for (let k = 0; k < steps; k++) {
        const s = k / steps;
        visit(u + du * s, v + dv * s, x + dx * s, y + dy * s, z + dz * s);
      }
    }
  }
  // Thin faces show the texels they lie in, although they reach no centre. A small one beside a proper surface does not
  // make that surface repeated; only the border there is not painted.
  const solid = mask.slice();
  for (const i of thin) {
    const p = i * 9,
      x1 = place[p + 3] - place[p],
      y1 = place[p + 4] - place[p + 1],
      z1 = place[p + 5] - place[p + 2],
      x2 = place[p + 6] - place[p],
      y2 = place[p + 7] - place[p + 1],
      z2 = place[p + 8] - place[p + 2],
      large = Math.hypot(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2) / 2 > LARGE;
    edges(i, (u, v, x, y, z) => {
      const id = (Math.floor(v) & wrap) * size + (Math.floor(u) & wrap);
      if (large || !solid[id]) use(id, x, y, z);
    });
  }
  for (let i = 0; i < total; i++) {
    if (unseen[i]) continue;
    edges(i, (u, v, x, y, z) => {
      const left = Math.floor(u - 0.5),
        low = Math.floor(v - 0.5),
        right = u - 0.5 - left,
        high = v - 0.5 - low;
      for (let k = 0; k < 4; k++) {
        // Texels that filtering takes in with almost no weight do not matter.
        if ((k & 1 ? right : 1 - right) * (k & 2 ? high : 1 - high) < 0.06) continue;
        const id = ((low + (k >> 1)) & wrap) * size + ((left + (k & 1)) & wrap);
        if (mask[id] & RIVAL) continue;
        if (!(mask[id] & (USED | EDGE))) {
          mask[id] = EDGE;
          keep(id, x, y, z);
          continue;
        }
        const other = compare(id, x, y, z);
        if (other === 2) mask[id] |= RIVAL;
        else if (other && !(mask[id] & USED)) mask[id] |= MIRRORED_EDGE;
      }
    });
  }
  // What is hidden keeps a place of its own, if it has one.
  if (!unseen.includes(1)) return;
  const outside = mask.slice();
  for (let i = 0; i < total; i++) if (unseen[i]) fill(i, outside);
}

export function coverageTexture(data: Uint8Array, size: number) {
  const texture = new T.DataTexture(data, size, size, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}
