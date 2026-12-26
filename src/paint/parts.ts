import type { Surface } from './brush';

/** Corners closer than this (in metres) are one corner. */
const WELD = 0.001;
/** The largest things that swallow what lies inside them: a wheel takes its hub, its bolts and its tyre. */
const COMPACT = 1.7;
/** A bolt, a handle or a hatch belongs to the plate that it stands on, if it is not larger than this … */
const FITTING = 0.6;
/** … and not further away from it. */
const TOUCH = 0.03;

/** Two discs on one axle, side by side with no more than this between them, are one wheel. */
const AXLE = 0.02,
  BESIDE = 0.16;

/** `disc`: round, seen from the side of the vehicle, and where wheels are. */
export type Block = { min: number[]; max: number[]; disc?: boolean; wing?: '平尾' | '机翼' };

/** A welded airframe can include both wings and the tailplane. Split it at the
 * original UV seams, so even the thin leading edge stays with its wing. */
function separateWings(
  { places: p, texels: uv, partOf }: Surface,
  group: Int32Array,
  blocks: Block[],
) {
  const previous = new Map<number, Block>();
  const half = blocks.reduce((span, b) => Math.max(span, b.max[2], -b.min[2]), 0);
  if (!half) return previous;
  const bodies = new Set<number>();
  for (const id of group) {
    const { min, max } = blocks[id];
    if (min[2] < -half * 0.17 && max[2] > half * 0.17 && max[0] - min[0] > half * 0.5)
      bodies.add(id);
  }
  const empty = (): Block => ({
    min: [Infinity, Infinity, Infinity],
    max: [-Infinity, -Infinity, -Infinity],
  });
  function include({ min, max }: Block, i: number) {
    for (let k = 0; k < 9; k++) {
      min[k % 3] = Math.min(min[k % 3], p[9 * i + k]);
      max[k % 3] = Math.max(max[k % 3], p[9 * i + k]);
    }
  }
  for (const body of bodies) {
    const faces: number[] = [],
      first = new Map<string, number>();
    const root = new Int32Array(group.length);
    const top = (i: number) => {
      while (root[i] !== i) i = root[i] = root[root[i]];
      return i;
    };
    for (let i = 0; i < group.length; i++) {
      if (group[i] !== body || partOf[i] < 0) continue;
      faces.push(i);
      root[i] = i;
      for (let k = 0; k < 3; k++) {
        const a = 9 * i + 3 * k,
          b = 6 * i + 2 * k;
        const key = [partOf[i], p[a], p[a + 1], p[a + 2], uv[b], uv[b + 1]].join(',');
        const other = first.get(key);
        if (other === undefined) first.set(key, i);
        else root[top(i)] = top(other);
      }
    }
    const islands = new Map<number, Block>(),
      wings = new Map<string, number>();
    for (const i of faces) {
      const id = top(i);
      if (!islands.has(id)) islands.set(id, empty());
      include(islands.get(id)!, i);
    }
    const original = blocks[body];
    // Only break up a welded assembly with a recognisable centre section.
    if (
      ![...islands.values()].some(
        ({ min, max }) =>
          min[2] <= 0 &&
          max[2] >= 0 &&
          max[0] - min[0] > (original.max[0] - original.min[0]) * 0.25,
      )
    )
      continue;
    for (const i of faces) {
      const { min, max } = islands.get(top(i))!;
      // A strip across the centre belongs to the fuselage. Keep each outboard
      // island intact instead of cutting triangles at a fixed lateral distance.
      if (min[2] <= 0 && max[2] >= 0) continue;
      const span = Math.max(-min[2], max[2]);
      if (span < half * 0.17) continue;
      const along = ((min[0] + max[0]) / 2 - original.min[0]) / (original.max[0] - original.min[0]);
      const wing = along < 0.3 && span < half * 0.75 ? '平尾' : '机翼';
      const key = wing + Math.sign(min[2]);
      if (!wings.has(key)) wings.set(key, blocks.push({ ...empty(), wing }) - 1);
      group[i] = wings.get(key)!;
      include(blocks[group[i]], i);
    }
    if (!wings.size) continue;
    previous.set(body, original);
    blocks[body] = empty();
    for (let i = 0; i < group.length; i++) if (group[i] === body) include(blocks[body], i);
  }
  return previous;
}
/**
 * Numbers the parts of a vehicle for the lock, from the shape alone: a surface that hangs together, with the small things
 * on it. The files that the workshop loads no longer say which wheel is which.
 */
export function findParts(surface: Surface, fixedWing = false) {
  const { places: P, partOf } = surface,
    count = partOf.length,
    root = new Int32Array(count).map((_, i) => i);
  const top = (i: number) => {
    while (root[i] !== i) i = root[i] = root[root[i]];
    return i;
  };
  const size = 2 ** Math.ceil(Math.log2(count * 3 + 16)) * 2,
    keys = new Float64Array(size).fill(-1),
    first = new Int32Array(size);
  for (let i = 0; i < count; i++)
    for (let k = 0; k < 9; k += 3) {
      const p = i * 9 + k,
        x = Math.round(P[p] / WELD) + 32768,
        y = Math.round(P[p + 1] / WELD) + 32768,
        z = Math.round(P[p + 2] / WELD) + 32768,
        key = (x * 65536 + y) * 65536 + z;
      let slot = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0;
      for (slot &= size - 1; keys[slot] !== -1 && keys[slot] !== key;)
        slot = (slot + 1) & (size - 1);
      if (keys[slot] === -1) {
        keys[slot] = key;
        first[slot] = i;
      } else {
        const a = top(first[slot]),
          b = top(i);
        if (a !== b) root[b] = a;
      }
    }
  // The pieces, numbered from one on.
  const piece = new Int32Array(count),
    blocks: Block[] = [{ min: [0, 0, 0], max: [0, 0, 0] }],
    members: number[][] = [[]];
  for (let i = 0; i < count; i++) {
    const r = top(i);
    if (!piece[r]) {
      piece[r] = blocks.length;
      blocks.push({ min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
      members.push([]);
    }
    const id = (piece[i] = piece[r]),
      { min, max } = blocks[id];
    members[id].push(i);
    for (let k = 0; k < 9; k++) {
      min[k % 3] = Math.min(min[k % 3], P[i * 9 + k]);
      max[k % 3] = Math.max(max[k % 3], P[i * 9 + k]);
    }
  }
  const span = blocks.map(({ min, max }) =>
      Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]),
    ),
    owner = blocks.map((_, i) => i);
  const order = blocks.map((_, i) => i).slice(1);
  order.sort((a, b) => span[a] - span[b]);
  /** The share of a piece's block that lies in another one's, a little widened. */
  function inside(a: Block, b: Block) {
    let share = 1;
    for (let k = 0; k < 3; k++) {
      const from = Math.max(a.min[k], b.min[k] - 0.012),
        to = Math.min(a.max[k], b.max[k] + 0.012);
      if (to < from) return 0;
      share *= (to - from + 1e-4) / (a.max[k] - a.min[k] + 1e-4);
    }
    return Math.min(1, share);
  }
  const middle = blocks.map(({ min, max }) => [0, 1, 2].map((k) => (min[k] + max[k]) / 2)),
    wide = (i: number, k: number) => blocks[i].max[k] - blocks[i].min[k],
    across = blocks.map((_, i) => Math.max(wide(i, 0), wide(i, 1)));
  /** How far a piece reaches from an axle: half its width for a disc, more for a square plate. */
  function reachOf(i: number, axle: number) {
    let far = 0;
    const [x, y] = middle[axle];
    for (const id of members[i])
      for (let k = id * 9; k < id * 9 + 9; k += 3)
        far = Math.max(far, Math.hypot(P[k] - x, P[k + 1] - y));
    return far;
  }
  blocks.forEach((block, i) => {
    block.disc =
      i > 0 &&
      Math.abs(wide(i, 0) - wide(i, 1)) < 0.06 * wide(i, 0) &&
      wide(i, 0) > 0.12 &&
      wide(i, 0) < 1.5 &&
      middle[i][1] < 1.2 &&
      Math.abs(middle[i][2]) > 0.5 &&
      reachOf(i, i) < 0.55 * across[i];
  });
  const compact = order.filter((i) => span[i] <= COMPACT && span[i] > 0.12);
  // Both lists run from small to large, so the first one that holds a piece is the smallest.
  let start = 0;
  for (const i of order) {
    if (span[i] > COMPACT) break;
    while (start < compact.length && span[compact[start]] < span[i]) start++;
    for (let k = start; k < compact.length; k++) {
      const j = compact[k];
      if (j === i || owner[j] === i || inside(blocks[i], blocks[j]) < 0.7) continue;
      owner[i] = j;
      break;
    }
  }
  const holder = (i: number) => {
    for (let steps = 0; owner[i] !== i && steps < 50; steps++) i = owner[i];
    return i;
  };
  // The discs of one wheel stand beside each other; neither holds the other.
  const discs = order.filter((i) => blocks[i].disc).reverse();
  discs.forEach((i, n) => {
    for (const j of discs.slice(n + 1)) {
      const a = holder(i),
        b = holder(j);
      if (a === b || !blocks[a].disc || !blocks[b].disc) continue;
      if (Math.hypot(middle[i][0] - middle[j][0], middle[i][1] - middle[j][1]) > AXLE) continue;
      const gap =
        Math.max(blocks[i].min[2], blocks[j].min[2]) - Math.min(blocks[i].max[2], blocks[j].max[2]);
      if (gap <= BESIDE) owner[b] = a;
    }
  });
  // Small things that stand on something larger.
  const cell = 0.1,
    grid = new Map<number, number[]>(),
    cellOf = (x: number, y: number, z: number) =>
      (Math.floor(x / cell) + 512) * 1048576 +
      (Math.floor(y / cell) + 512) * 1024 +
      Math.floor(z / cell) +
      512;
  const small = order.filter(
    (i) => owner[i] === i && span[i] <= FITTING && !(blocks[i].disc && wide(i, 0) > 0.25),
  );
  const wanted = new Set<number>();
  for (const i of small)
    for (const p of corners(members[i])) wanted.add(cellOf(P[p], P[p + 1], P[p + 2]));
  for (let i = 0; i < count; i++) {
    if (span[holder(piece[i])] <= FITTING) continue;
    const p = i * 9,
      from = [0, 1, 2].map((k) =>
        Math.floor((Math.min(P[p + k], P[p + 3 + k], P[p + 6 + k]) - TOUCH) / cell),
      ),
      to = [0, 1, 2].map((k) =>
        Math.floor((Math.max(P[p + k], P[p + 3 + k], P[p + 6 + k]) + TOUCH) / cell),
      );
    for (let x = from[0]; x <= to[0]; x++)
      for (let y = from[1]; y <= to[1]; y++)
        for (let z = from[2]; z <= to[2]; z++) {
          const key = (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
          if (!wanted.has(key)) continue;
          const list = grid.get(key);
          if (list) list.push(i);
          else grid.set(key, [i]);
        }
  }
  /** A few corners of a piece, spread over it. */
  function corners(triangles: number[]) {
    const found: number[] = [],
      step = Math.max(1, Math.floor(triangles.length / 6));
    for (let k = 0; k < triangles.length && found.length < 8; k += step)
      found.push(triangles[k] * 9 + (k % 3) * 3);
    return found;
  }
  for (const i of small) {
    let best = TOUCH,
      on = 0;
    // A wheel takes what lies within it, not the arm that carries it.
    const fits = new Map<number, boolean>();
    const belongs = (to: number) => {
      if (!blocks[to].disc) return true;
      if (!fits.has(to)) fits.set(to, reachOf(i, to) <= 0.52 * across[to]);
      return fits.get(to)!;
    };
    for (const p of corners(members[i]))
      for (const id of grid.get(cellOf(P[p], P[p + 1], P[p + 2])) ?? []) {
        const far = distance(P, id * 9, P[p], P[p + 1], P[p + 2]);
        const to = holder(piece[id]);
        if (far < best && belongs(to)) {
          best = far;
          on = to;
        }
      }
    if (on && on !== i) owner[i] = on;
  }
  const group = new Int32Array(count);
  for (let i = 0; i < count; i++) group[i] = holder(piece[i]);
  const core = blocks.map(({ min, max }) => ({ min: [...min], max: [...max] }));
  // The block of a part holds everything that belongs to it.
  for (const i of order) {
    const { min, max } = blocks[holder(i)];
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], blocks[i].min[k]);
      max[k] = Math.max(max[k], blocks[i].max[k]);
    }
  }
  const previous = fixedWing ? separateWings(surface, group, blocks) : undefined;
  return {
    group,
    ...(previous && { previous }),
    block: (id: number) => blocks[id],
    /** A part's largest piece alone: of a wheel its tyre or its disc, without the arm that carries it. */
    core: (id: number): Block => core[id] ?? blocks[id],
  };
}

/** From a point to a triangle, whose corners start at `t`. */
function distance(P: Float32Array, t: number, x: number, y: number, z: number) {
  const ax = P[t] - x,
    ay = P[t + 1] - y,
    az = P[t + 2] - z,
    ux = P[t + 3] - P[t],
    uy = P[t + 4] - P[t + 1],
    uz = P[t + 5] - P[t + 2],
    vx = P[t + 6] - P[t],
    vy = P[t + 7] - P[t + 1],
    vz = P[t + 8] - P[t + 2],
    uu = ux * ux + uy * uy + uz * uz,
    uv = ux * vx + uy * vy + uz * vz,
    vv = vx * vx + vy * vy + vz * vz,
    au = ax * ux + ay * uy + az * uz,
    av = ax * vx + ay * vy + az * vz,
    det = uu * vv - uv * uv;
  const at = (s: number, r: number) =>
    Math.hypot(ax + ux * s + vx * r, ay + uy * s + vy * r, az + uz * s + vz * r);
  if (det > 1e-14) {
    const s = (uv * av - vv * au) / det,
      r = (uv * au - uu * av) / det;
    if (s >= 0 && r >= 0 && s + r <= 1) return at(s, r);
  }
  const limit = (n: number) => Math.min(1, Math.max(0, n));
  const s = limit(-au / (uu || 1)),
    r = limit(-av / (vv || 1)),
    ww = uu + vv - 2 * uv || 1,
    w = limit((uu + au - uv - av) / ww);
  return Math.min(at(s, 0), at(0, r), at(1 - w, w));
}

/**
 * Finds the part that stands at the same place of the other side: as large, and the nearest to the mirrored middle, for
 * the wheels of both sides are often a little apart. One in the middle of the vehicle is its own counterpart.
 */
export function otherOnes({ group, block }: ReturnType<typeof findParts>) {
  const all = [...new Set(group)],
    known = new Map<number, number | undefined>();
  function search({ min, max }: Block) {
    let best = 0.3,
      found: number | undefined;
    for (const id of all) {
      const other = block(id);
      let far = 0;
      for (let k = 0; k < 3; k++) {
        const size = max[k] - min[k],
          larger = other.max[k] - other.min[k] - size,
          middle = (min[k] + max[k]) * (k === 2 ? -1 : 1);
        // A bolt or a hub cap may be missing over there.
        if (Math.abs(larger) > 0.05 + size * 0.1) far = Infinity;
        far += ((other.min[k] + other.max[k] - middle) / 2) ** 2 + larger ** 2;
      }
      if (Math.sqrt(far) < best) {
        best = Math.sqrt(far);
        found = id;
      }
    }
    return found;
  }
  return (id: number) => {
    if (!known.has(id)) known.set(id, search(block(id)));
    return known.get(id);
  };
}

/**
 * The part that takes up the same room as one did when a painting was kept. Its number then is tried first; another version
 * of the model may count its parts otherwise.
 */
export function findAgain(
  { group, block, previous }: ReturnType<typeof findParts>,
  number: number,
  was: Block,
) {
  const all = new Set(group),
    off = (id: number, { min, max } = block(id)) => {
      return Math.max(
        ...[0, 1, 2].map((k) =>
          Math.max(Math.abs(min[k] - was.min[k]), Math.abs(max[k] - was.max[k])),
        ),
      );
    };
  // A saved fuselage lock may predate the separation of its wings.
  const original = previous?.get(number);
  if (all.has(number) && (off(number) < 0.005 || (original && off(number, original) < 0.005)))
    return number;
  let best = 0.1,
    found: number | undefined;
  for (const id of all) {
    const far = off(id);
    if (far >= best) continue;
    best = far;
    found = id;
  }
  return found;
}

/** What a part most likely is, for the label of the lock. */
export function nameOf({ min, max, disc }: Block) {
  if (disc && max[0] - min[0] > 0.25) return '车轮';
}
