import { Box3 } from 'three';
import type * as T from 'three';
import { FINE, GUTTER, SLACK, widen, type Field, type Relief, type Surface } from './brush';
import { MANY, MIRRORED, REPEATED } from './coverage';
import type { Part } from './skin';

/** How a picture treats texture that also shows elsewhere. */
export type Rule = {
  /** Leaves repeated fittings alone, unless `cover` lets it lie over the small ones that exist only a few times. */
  protect: boolean;
  cover: boolean;
  /** Leaves alone what the sides share, where the picture would show reversed on the other one. */
  paired: boolean;
  /** The locked part (parts.ts), if the picture lies on that one alone. */
  only?: number;
};
/** What lies below a picture, in parts of the surface that it meets. */
export type Finding = {
  /** Repeated fittings that the picture covers: the same ones elsewhere take colour too. */
  covered: number;
  /** Repeated fittings that stay as they are. */
  left: number;
  /** Tracks, lenses and the like, which no skin can paint. */
  unpaintable: number;
  /** The share of the whole picture that lies beside the surface it was laid on. */
  beyond: number;
};
/** The cells of a picture: the heights it reaches from and to and, last of the four numbers, whether it is there. */
export type Region = {
  cols: number;
  rows: number;
  cells: Float32Array;
  /** The cells with repeated fittings that it covers. */
  covered: Uint8Array;
  /** The cells in which the vehicle takes its colour. */
  good: Uint8Array;
  finding: Finding;
};

/** Share of a picture above which a repeated surface is no small fitting any more. */
const SMALL = 0.25;
/** A repeated fitting that stands out further than this is equipment before the picture, not a hole in it. */
const STANDS_OUT = 0.06;
/** Share of a picture below which a repeated fitting cut by its edge is no loss. */
const SLIVER = 0.02;
/** A fitting whose texture shows on more than this elsewhere (in square metres) would colour a whole part there. */
const ELSEWHERE = 0.12;
/** The other uses of a texture are looked for in blocks of this many texels. */
const BLOCK = 8;
/** A picture on a surface turned further away than this would be drawn out to three times its length. */
const STEEP = 0.35;
const PLAIN = 0,
  FOREIGN = 1,
  ALWAYS_BARE = 2,
  UNPAINTABLE = 3;

/**
 * How far a picture reaches before and behind its place, the greatest step it takes from one surface to the next, and how
 * far it follows a steep slope.
 */
export function reachOf(width: number, height: number) {
  const size = Math.max(width, height);
  const between = (part: number, least: number, most: number) =>
    Math.min(most, Math.max(least, size * part));
  return {
    front: between(0.4, 0.1, 0.6),
    back: between(0.5, 0.1, 0.7),
    step: between(0.2, 0.05, 0.3),
    slope: between(0.08, 0.04, 0.12),
  };
}

/** The cells beside, above and below one. */
function around(i: number, cols: number, count: number) {
  const x = i % cols,
    found: number[] = [];
  if (x) found.push(i - 1);
  if (x < cols - 1) found.push(i + 1);
  if (i >= cols) found.push(i - cols);
  if (i + cols < count) found.push(i + cols);
  return found;
}
/** Groups of cells that belong together, as numbers from one on; zero where `inside` says no. */
function groups(
  cols: number,
  rows: number,
  inside: (i: number) => boolean,
  joined: (i: number, j: number) => boolean = () => true,
) {
  const group = new Int32Array(cols * rows),
    sizes = [0];
  const queue: number[] = [];
  for (let start = 0; start < group.length; start++) {
    if (group[start] || !inside(start)) continue;
    const id = sizes.length;
    let size = 0;
    group[start] = id;
    queue.push(start);
    while (queue.length) {
      const i = queue.pop()!;
      size++;
      for (const j of around(i, cols, group.length))
        if (!group[j] && inside(j) && joined(i, j)) {
          group[j] = id;
          queue.push(j);
        }
    }
    sizes.push(size);
  }
  return { group, sizes };
}

/**
 * Chooses the surface that a picture lies on: the touched one, all that joins it in small steps (a hatch, a box, the
 * next plate) and all that these enclose, however far it stands out. What only passes before the picture, like a gun
 * barrel, or lies behind the outer surface, like the hull behind a skirt, is no part of it.
 */
export function chooseRegion(
  { cols, rows, height }: Relief,
  kinds: Uint8Array,
  steep: Uint8Array,
  { step, slope }: { step: number; slope: number },
  reach: [number, number],
  rule: Rule,
  /** The surface elsewhere that shows the texture of each group of cells, in square metres. */
  elsewhere?: (group: Int32Array, groups: number) => ArrayLike<number>,
): Region {
  const count = cols * rows,
    solid = (i: number) => height[i] !== -Infinity;
  // A slope that leads far away, like the roof above a side, ends the picture; a bevel or a ledge does not.
  const slopes = groups(cols, rows, (i) => solid(i) && !!steep[i]);
  const rise = slopes.sizes.map(() => [Infinity, -Infinity]);
  for (let i = 0; i < count; i++) {
    const range = rise[slopes.group[i]];
    range[0] = Math.min(range[0], height[i]);
    range[1] = Math.max(range[1], height[i]);
  }
  const { group } = groups(
    cols,
    rows,
    (i) =>
      solid(i) && !(slopes.group[i] && rise[slopes.group[i]][1] - rise[slopes.group[i]][0] > slope),
    (i, j) => Math.abs(height[i] - height[j]) <= step,
  );
  // The touched surface is at the middle, at height zero; a cell beside it may be the edge of something else.
  let own = 0,
    best = Infinity;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (!group[i]) continue;
      const far =
        Math.hypot((x + 0.5) / cols - 0.5, (y + 0.5) / rows - 0.5) + Math.abs(height[i]) / step / 4;
      if (far < best) {
        best = far;
        own = group[i];
      }
    }
  const outside = groups(cols, rows, (i) => group[i] !== own || !own);
  const open = new Uint8Array(outside.sizes.length);
  const edge = (i: number) =>
    i % cols === 0 || i % cols === cols - 1 || i < cols || i >= count - cols;
  for (let i = 0; i < count; i++) if (edge(i)) open[outside.group[i]] = 1;
  const taken = new Uint8Array(count);
  let total = 0;
  for (let i = 0; i < count; i++)
    if (solid(i) && own && (group[i] === own || !open[outside.group[i]])) {
      taken[i] = 1;
      total++;
    }
  // Repeated fittings: which of them are small enough to lie below the picture.
  const foreign = groups(cols, rows, (i) => !!taken[i] && kinds[i] === FOREIGN);
  const levels = foreign.sizes.map(() => [0, 0, 0]),
    cut = new Uint8Array(foreign.sizes.length);
  for (let i = 0; i < count; i++) {
    const id = foreign.group[i];
    if (!id) continue;
    levels[id][0] += height[i];
    if (edge(i)) cut[id] = 1;
    for (const j of around(i, cols, count))
      if (taken[j] && !foreign.group[j]) {
        levels[id][1] += height[j];
        levels[id][2]++;
      }
  }
  const small = foreign.sizes.map((size, id) => {
    const [inside, beside, cells] = levels[id];
    return (
      id > 0 &&
      size <= total * SMALL &&
      !(cut[id] && size < total * SLIVER) &&
      !(cells && inside / size - beside / cells > STANDS_OUT)
    );
  });
  if (elsewhere && rule.protect && rule.cover && small.some(Boolean)) {
    const linked = elsewhere(
      foreign.group.map((id) => (small[id] ? id : 0)),
      small.length,
    );
    small.forEach((_, id) => {
      if (linked[id] > ELSEWHERE) small[id] = false;
    });
  }
  const covers = (i: number) => !rule.protect || (rule.cover && small[foreign.group[i]]);
  const finding: Finding = { covered: 0, left: 0, unpaintable: 0, beyond: 1 - total / count };
  const top = new Float32Array(count).fill(-Infinity),
    low = new Float32Array(count).fill(Infinity),
    covered = new Uint8Array(count),
    good = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    if (!taken[i]) continue;
    top[i] = low[i] = height[i];
    if (kinds[i] === UNPAINTABLE) finding.unpaintable += 1 / total;
    else if (kinds[i] === ALWAYS_BARE) finding.left += 1 / total;
    else if (kinds[i] === FOREIGN) {
      covered[i] = +covers(i);
      finding[covered[i] ? 'covered' : 'left'] += 1 / total;
    }
    good[i] = +(kinds[i] === PLAIN || covered[i] === 1);
  }
  const tops = widen(top, cols, rows, reach[0], reach[1]),
    lows = widen(low, cols, rows, reach[0], reach[1], true);
  const cells = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const there = tops[i] !== -Infinity;
    cells[i * 4] = there ? tops[i] + SLACK : 0;
    cells[i * 4 + 1] = there ? lows[i] - SLACK : 0;
    cells[i * 4 + 3] = +there;
  }
  return { cols, rows, cells, covered, good, finding };
}

/** `cells`: how many of the 24 × 24 cells of the square it fills; `sum` of their places. */
type Face = { normal: T.Vector3; cells: number; sum: T.Vector3 };
/** The faces in a square around a point as the viewer sees them. */
function facesAround(
  surface: Surface,
  point: T.Vector3,
  toViewer: T.Vector3,
  side: number,
  setup: number,
) {
  const right = toViewer.clone().set(-toViewer.y, toViewer.x, 0);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  right.normalize();
  const field: Field = {
    origin: point,
    right,
    up: toViewer.clone().cross(right),
    normal: toViewer,
    width: side,
    height: side,
  };
  const box = new Box3().setFromCenterAndSize(point, right.clone().setScalar(side * 2)),
    { triangle, height } = surface.relief(
      surface.near(box, setup),
      field,
      24,
      24,
      side / 2,
      side / 2,
    );
  const faces = new Map<number, Face>(),
    P = surface.places,
    e = toViewer.clone(),
    f = toViewer.clone();
  triangle.forEach((id, at) => {
    if (id < 0) return;
    let face = faces.get(id);
    if (!face) {
      const p = id * 9;
      e.set(P[p + 3] - P[p], P[p + 4] - P[p + 1], P[p + 5] - P[p + 2]);
      f.set(P[p + 6] - P[p], P[p + 7] - P[p + 1], P[p + 8] - P[p + 2]);
      faces.set(id, (face = { normal: e.clone().cross(f).normalize(), cells: 0, sum: e.clone() }));
      face.sum.setScalar(0);
    }
    face.cells++;
    face.sum
      .add(point)
      .addScaledVector(right, (((at % 24) + 0.5) / 24 - 0.5) * side)
      .addScaledVector(field.up, ((Math.floor(at / 24) + 0.5) / 24 - 0.5) * side)
      .addScaledVector(toViewer, height[at]);
  });
  return [...faces.values()];
}

/**
 * The direction of the plate around a touched point. A bolt or a bevel below the pointer does not tilt a picture that is
 * much larger than itself; on a plate, or on a round turret, the touched face decides.
 */
export function plateNormal(
  surface: Surface,
  point: T.Vector3,
  normal: T.Vector3,
  toViewer: T.Vector3,
  size: number,
  setup: number,
) {
  const side = Math.min(0.8, Math.max(0.06, size * 0.6)),
    faces = facesAround(surface, point, toViewer, side, setup).map(({ normal, cells }) => ({
      normal,
      weight: cells / Math.max(0.2, normal.dot(toViewer)),
    }));
  const like = (direction: T.Vector3) => {
    let weight = 0;
    const sum = normal.clone().setScalar(0);
    for (const face of faces)
      if (face.normal.dot(direction) > 0.95) {
        weight += face.weight;
        sum.addScaledVector(face.normal, face.weight);
      }
    return { weight, sum };
  };
  let best = like(normal);
  const touched = best.weight;
  // The large faces are enough to choose from.
  const large = [...faces].sort((a, b) => b.weight - a.weight).slice(0, 40);
  for (const face of large) {
    const found = like(face.normal);
    if (found.weight > best.weight) best = found;
  }
  return touched * 3 >= best.weight ? normal.clone() : best.sum.normalize();
}

/** The share of its size that a plate must show the viewer for a picture on it to be read. */
export const FLAT = 0.35;
/** The plates next to a point that look at the viewer, such as the side below a roof, the largest first. */
export function wallsBeside(
  surface: Surface,
  point: T.Vector3,
  toViewer: T.Vector3,
  size: number,
  setup: number,
) {
  const side = Math.min(1, Math.max(0.3, size * 0.8)),
    faces = facesAround(surface, point, toViewer, side, setup).filter(
      ({ normal }) => normal.dot(toViewer) > 0.6,
    );
  const found: { normal: T.Vector3; cells: number; middle: T.Vector3 }[] = [];
  const left = new Set(faces.sort((a, b) => b.cells - a.cells));
  for (const { normal, cells, sum } of faces) {
    // All that looks the same way and lies in one plane.
    const depth = sum.dot(normal) / cells,
      plate = {
        normal: normal.clone().setScalar(0),
        cells: 0,
        middle: normal.clone().setScalar(0),
      };
    for (const face of left) {
      if (face.normal.dot(normal) < 0.95) continue;
      if (Math.abs(face.sum.dot(normal) / face.cells - depth) > 0.06) continue;
      plate.cells += face.cells;
      plate.normal.addScaledVector(face.normal, face.cells);
      plate.middle.add(face.sum);
      left.delete(face);
    }
    if (plate.cells < 24 * 24 * 0.06) continue;
    plate.normal.normalize();
    plate.middle.divideScalar(plate.cells);
    found.push(plate);
  }
  return found.sort((a, b) => b.cells - a.cells).slice(0, 3);
}

/**
 * A whole side of the vehicle as a place for pictures that stand upright on it: the cells that look sideways and take colour
 * of their own, with their heights. `field` reaches from its place to the middle of the vehicle.
 */
export function sideGround(
  surface: Surface,
  field: Field,
  deep: number,
  setup: number,
  rule: Rule,
  box: T.Box3,
) {
  const { origin, right, up, normal, width, height } = field,
    { places: P } = surface,
    cols = Math.ceil(width / 0.03),
    rows = Math.ceil(height / 0.03);
  box.makeEmpty();
  for (const x of [-0.5, 0.5])
    for (const y of [-0.5, 0.5])
      for (const z of [0, -deep])
        box.expandByPoint(
          origin
            .clone()
            .addScaledVector(right, x * width)
            .addScaledVector(up, y * height)
            .addScaledVector(normal, z),
        );
  const relief = surface.relief(surface.near(box, setup), field, cols, rows, 0, deep),
    good = new Uint8Array(cols * rows);
  for (let i = 0; i < good.length; i++) {
    const id = relief.triangle[i];
    if (id < 0 || !surface.part(id)) continue;
    const p = id * 9,
      e = [0, 1, 2].map((k) => P[p + 3 + k] - P[p + k]),
      f = [0, 1, 2].map((k) => P[p + 6 + k] - P[p + k]),
      n = [0, 1, 2].map((k) => e[(k + 1) % 3] * f[(k + 2) % 3] - e[(k + 2) % 3] * f[(k + 1) % 3]),
      facing =
        (n[0] * normal.x + n[1] * normal.y + n[2] * normal.z) / (Math.hypot(n[0], n[1], n[2]) || 1);
    if (facing < 0.7) continue;
    const x = (((i % cols) + 0.5) / cols - 0.5) * width,
      y = ((Math.floor(i / cols) + 0.5) / rows - 0.5) * height,
      h = relief.height[i],
      a = [
        origin.x + right.x * x + up.x * y + normal.x * h - P[p],
        origin.y + right.y * x + up.y * y + normal.y * h - P[p + 1],
        origin.z + right.z * x + up.z * y + normal.z * h - P[p + 2],
      ],
      dot = (v: number[], w: number[]) => v[0] * w[0] + v[1] * w[1] + v[2] * w[2],
      [ee, ef, ff, ae, af] = [dot(e, e), dot(e, f), dot(f, f), dot(a, e), dot(a, f)],
      det = ee * ff - ef * ef || 1,
      marks = surface.mark(id, (ff * ae - ef * af) / det, (ee * af - ef * ae) / det);
    good[i] = +!(marks & REPEATED || (rule.paired && marks & MIRRORED));
  }
  return { cols, rows, width, height, good, heights: relief.height };
}

/**
 * The triangles of one texture below a picture. `rim` is the way beyond the triangle in texels, the kind of vertex (0 the
 * triangle itself, 1 the border around it, 2 the border of a thin one), 1 on a repeated fitting that takes the picture, and
 * the sum of 1 for a face across the picture, 2 for one with much finer texture than the vehicle has elsewhere and four
 * times the modifications that brought it along (armor.ts).
 */
export class Patch {
  /** Nine numbers per vertex: place, texture coordinates, rim. */
  static readonly STRIDE = 9;
  data = new Float32Array(9 * 3000);
  length = 0;
  put(x: number, y: number, z: number, u: number, v: number, rim: number[]) {
    if (this.length + 9 > this.data.length) {
      const more = new Float32Array(this.data.length * 2);
      more.set(this.data);
      this.data = more;
    }
    const { data } = this;
    data[this.length++] = x;
    data[this.length++] = y;
    data[this.length++] = z;
    data[this.length++] = u;
    data[this.length++] = v;
    for (let k = 0; k < 4; k++) data[this.length++] = rim[k];
  }
}

export function layOut(
  surface: Surface,
  field: Field,
  setup: number,
  rule: Rule,
  box: T.Box3,
  /** The marks of the configuration in which the picture was placed; by default those of now. */
  marksOf?: (part: Part) => Uint8Array,
  /** How far it reaches in depth, if that is not to follow from the field's size. */
  reach = reachOf(field.width, field.height),
) {
  const { places: P, texels: U, thin } = surface;
  const { origin, right, up, normal, width, height } = field;
  const { front, back } = reach;
  const cell = Math.min(0.03, Math.max(0.004, Math.max(width, height) / 110)),
    cols = Math.max(2, Math.ceil(width / cell)),
    rows = Math.max(2, Math.ceil(height / cell));
  box.makeEmpty();
  const corner = origin.clone();
  for (const x of [-0.5, 0.5])
    for (const y of [-0.5, 0.5])
      for (const z of [front, -back])
        box.expandByPoint(
          corner
            .copy(origin)
            .addScaledVector(right, x * width)
            .addScaledVector(up, y * height)
            .addScaledVector(normal, z),
        );
  const ids = surface
      .near(box, setup)
      .filter((id) => rule.only === undefined || surface.within(id, rule.only)),
    relief = surface.relief(ids, field, cols, rows, front, back),
    kinds = new Uint8Array(cols * rows),
    steep = new Uint8Array(cols * rows),
    texel = new Int32Array(cols * rows);
  for (let i = 0; i < kinds.length; i++) {
    const id = relief.triangle[i];
    if (id < 0) continue;
    steep[i] = +(facing(id) < STEEP);
    if (!surface.part(id)) {
      kinds[i] = UNPAINTABLE;
      continue;
    }
    const x = (((i % cols) + 0.5) / cols - 0.5) * width,
      y = ((Math.floor(i / cols) + 0.5) / rows - 0.5) * height,
      h = relief.height[i],
      p = id * 9;
    const ax = origin.x + right.x * x + up.x * y + normal.x * h - P[p],
      ay = origin.y + right.y * x + up.y * y + normal.y * h - P[p + 1],
      az = origin.z + right.z * x + up.z * y + normal.z * h - P[p + 2],
      ex = P[p + 3] - P[p],
      ey = P[p + 4] - P[p + 1],
      ez = P[p + 5] - P[p + 2],
      fx = P[p + 6] - P[p],
      fy = P[p + 7] - P[p + 1],
      fz = P[p + 8] - P[p + 2],
      ee = ex * ex + ey * ey + ez * ez,
      ef = ex * fx + ey * fy + ez * fz,
      ff = fx * fx + fy * fy + fz * fz,
      ae = ax * ex + ay * ey + az * ez,
      af = ax * fx + ay * fy + az * fz,
      det = ee * ff - ef * ef || 1,
      s = (ff * ae - ef * af) / det,
      t = (ee * af - ef * ae) / det,
      marks = surface.mark(id, s, t, marksOf);
    texel[i] = surface.texelAt(id, s, t);
    if (rule.protect && marks & REPEATED && marks & MANY) kinds[i] = ALWAYS_BARE;
    else if (marks & REPEATED || (rule.paired && marks & MIRRORED)) kinds[i] = FOREIGN;
    else kinds[i] = PLAIN;
  }
  // A handle or a cable before a plate leaves no shadow on it.
  const spread = 0.05;
  const region = chooseRegion(
    relief,
    kinds,
    steep,
    reach,
    [Math.ceil((spread / width) * cols), Math.ceil((spread / height) * rows)],
    rule,
    elsewhere,
  );
  // A roof or deck may take ink, but a letter wrapped onto it is unreadable
  // from the side. Only the fit check uses this mask, never the paint itself.
  for (let i = 0; i < region.good.length; i++)
    if (region.good[i] && facing(relief.triangle[i]) < 0.6) region.good[i] = 0;
  /** Looks through the vehicle for other surfaces with the texture of the given cells. */
  function elsewhere(group: Int32Array, groups: number) {
    const area = new Float32Array(groups),
      // Per texture: which group of cells has a block of texels.
      blocks: (Uint16Array | undefined)[] = [];
    for (let i = 0; i < group.length; i++) {
      if (!group[i]) continue;
      const id = relief.triangle[i],
        size = surface.width(id),
        side = size / BLOCK;
      const own = (blocks[surface.partOf[id]] ??= new Uint16Array(side * side)),
        x = texel[i] % size,
        y = Math.floor(texel[i] / size);
      own[Math.floor(y / BLOCK) * side + Math.floor(x / BLOCK)] = group[i];
    }
    /** Below the picture itself, or below its mirror image, which shows the same anyway. */
    const below = (x: number, y: number, z: number) => {
      const u = x * right.x + y * right.y + z * right.z,
        v = x * up.x + y * up.y + z * up.z,
        h = x * normal.x + y * normal.y + z * normal.z;
      return Math.abs(u) < width / 2 && Math.abs(v) < height / 2 && h < front && h > -back;
    };
    for (let id = 0; id < thin.length; id++) {
      const own = blocks[surface.partOf[id]];
      if (!own || !(surface.mounted[id] & setup)) continue;
      const u = id * 6,
        p = id * 9,
        side = Math.sqrt(own.length),
        wrap = side - 1;
      const x0 = Math.floor(Math.min(U[u], U[u + 2], U[u + 4]) / BLOCK),
        x1 = Math.floor(Math.max(U[u], U[u + 2], U[u + 4]) / BLOCK),
        y0 = Math.floor(Math.min(U[u + 1], U[u + 3], U[u + 5]) / BLOCK),
        y1 = Math.floor(Math.max(U[u + 1], U[u + 3], U[u + 5]) / BLOCK);
      let hits = 0,
        which = 0;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const found = own[(y & wrap) * side + (x & wrap)];
          if (found) {
            hits++;
            which = found;
          }
        }
      if (!hits) continue;
      const x = (P[p] + P[p + 3] + P[p + 6]) / 3 - origin.x,
        y = (P[p + 1] + P[p + 4] + P[p + 7]) / 3 - origin.y,
        z = (P[p + 2] + P[p + 5] + P[p + 8]) / 3;
      if (below(x, y, z - origin.z) || below(x, y, -z - origin.z)) continue;
      const ax = P[p + 3] - P[p],
        ay = P[p + 4] - P[p + 1],
        az = P[p + 5] - P[p + 2],
        bx = P[p + 6] - P[p],
        by = P[p + 7] - P[p + 1],
        bz = P[p + 8] - P[p + 2];
      area[which] +=
        (Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2) *
        (hits / ((x1 - x0 + 1) * (y1 - y0 + 1)));
    }
    return area;
  }
  // The covered fittings by their texture. A small face beside them may show the texture of a whole other part.
  const faces = new Set<number>(),
    covered = new Set<number>();
  const block = (id: number, texel: number) => {
    const size = surface.width(id);
    return (
      (surface.partOf[id] * 4096 + Math.floor(texel / size / BLOCK)) * 4096 +
      Math.floor((texel % size) / BLOCK)
    );
  };
  region.covered.forEach((yes, i) => {
    if (!yes) return;
    const id = relief.triangle[i];
    faces.add(id);
    covered.add(block(id, texel[i]));
  });
  const patches = new Map<Part, Patch>();
  for (const id of ids) {
    const part = surface.part(id);
    if (!part || !meets(id)) continue;
    let patch = patches.get(part);
    if (!patch) patches.set(part, (patch = new Patch()));
    unfold(id, patch);
  }
  /** 1 for a triangle that lies like the picture, 0 for one that stands across it. */
  function facing(id: number) {
    const p = id * 9,
      ax = P[p + 3] - P[p],
      ay = P[p + 4] - P[p + 1],
      az = P[p + 5] - P[p + 2],
      bx = P[p + 6] - P[p],
      by = P[p + 7] - P[p + 1],
      bz = P[p + 8] - P[p + 2],
      nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx;
    return (nx * normal.x + ny * normal.y + nz * normal.z) / (Math.hypot(nx, ny, nz) || 1);
  }
  /** Whether a triangle faces the picture and lies at least partly in its region. */
  function meets(id: number) {
    const p = id * 9;
    let left = Infinity,
      most = -Infinity,
      low = Infinity,
      high = -Infinity,
      deep = Infinity,
      near = -Infinity;
    for (let k = 0; k < 9; k += 3) {
      const x = P[p + k] - origin.x,
        y = P[p + k + 1] - origin.y,
        z = P[p + k + 2] - origin.z,
        u = ((x * right.x + y * right.y + z * right.z) / width + 0.5) * cols,
        v = ((x * up.x + y * up.y + z * up.z) / height + 0.5) * rows,
        h = x * normal.x + y * normal.y + z * normal.z;
      left = Math.min(left, u);
      most = Math.max(most, u);
      low = Math.min(low, v);
      high = Math.max(high, v);
      deep = Math.min(deep, h);
      near = Math.max(near, h);
    }
    if (most < 0 || left > cols || high < 0 || low > rows || near < -back || deep > front)
      return false;
    // The walls of a box that stands out belong to it; only what looks away stays as it is.
    if (facing(id) < -0.1) return false;
    const x1 = Math.min(cols - 1, Math.max(0, Math.floor(most))),
      y1 = Math.min(rows - 1, Math.max(0, Math.floor(high)));
    for (let y = Math.max(0, Math.floor(low)); y <= y1; y++)
      for (let x = Math.max(0, Math.floor(left)); x <= x1; x++) {
        const c = (y * cols + x) * 4;
        if (region.cells[c + 3] && deep <= region.cells[c] && near >= region.cells[c + 1])
          return true;
      }
    return false;
  }
  /** Adds a triangle and its border to a texture's patch, at every tile of the texture that it touches. */
  function unfold(id: number, patch: Patch) {
    const u = id * 6,
      p = id * 9,
      size = surface.width(id),
      ax = U[u],
      ay = U[u + 1],
      ux = U[u + 2] - ax,
      uy = U[u + 3] - ay,
      vx = U[u + 4] - ax,
      vy = U[u + 5] - ay,
      turn = ux * vy - uy * vx;
    if (Math.abs(turn) < 1e-6) return;
    const x = [ax, U[u + 2], U[u + 4]],
      y = [ay, U[u + 3], U[u + 5]];
    // Metres per texel along both axes of the texture, for places beyond the triangle's edges.
    const e = (k: number) => P[p + 3 + k] - P[p + k],
      f = (k: number) => P[p + 6 + k] - P[p + k],
      along = [
        (e(0) * vy - f(0) * uy) / turn,
        (e(1) * vy - f(1) * uy) / turn,
        (e(2) * vy - f(2) * uy) / turn,
      ],
      across = [
        (f(0) * ux - e(0) * vx) / turn,
        (f(1) * ux - e(1) * vx) / turn,
        (f(2) * ux - e(2) * vx) / turn,
      ];
    const taken = +(
      covered.size > 0 &&
      (faces.has(id) || covered.has(block(id, surface.texelAt(id, 1 / 3, 1 / 3))))
    );
    // What the picture leaves alone gets no border of it either.
    const clean =
      rule.protect &&
      !taken &&
      surface.mark(id, 1 / 3, 1 / 3, marksOf) & (rule.paired ? REPEATED | MIRRORED : REPEATED);
    const nature =
      +(facing(id) < STEEP) + 2 * +(Math.hypot(...along) < FINE) + 4 * surface.refits[id];
    const kind = thin[id] ? 2 : 1,
      inner = [0, 0, taken, nature],
      edge = [0, kind, taken, nature],
      outer = [GUTTER, kind, taken, nature],
      left = Math.floor((Math.min(...x) - GUTTER) / size),
      right = Math.floor((Math.max(...x) + GUTTER) / size),
      low = Math.floor((Math.min(...y) - GUTTER) / size),
      high = Math.floor((Math.max(...y) + GUTTER) / size);
    for (let i = left; i <= right; i++)
      for (let j = low; j <= high; j++) {
        const put = (px: number, py: number, vertex: number[]) =>
          patch.put(
            P[p] + along[0] * (px - ax) + across[0] * (py - ay),
            P[p + 1] + along[1] * (px - ax) + across[1] * (py - ay),
            P[p + 2] + along[2] * (px - ax) + across[2] * (py - ay),
            px / size - i,
            py / size - j,
            vertex,
          );
        for (let k = 0; k < 3; k++) put(x[k], y[k], inner);
        if (clean) continue;
        for (let k = 0; k < 3; k++) {
          const n = (k + 1) % 3,
            dx = x[n] - x[k],
            dy = y[n] - y[k],
            // Outwards, whichever way the triangle lies in the texture.
            f = (GUTTER * Math.sign(turn)) / (Math.hypot(dx, dy) || 1),
            ox = dy * f,
            oy = -dx * f;
          // Inside a surface every texel beside an edge belongs to the next triangle; there is no border to draw.
          if (
            kind === 1 &&
            !surface.open(id, x[k], y[k], dx, dy, ox / GUTTER, oy / GUTTER, marksOf)
          )
            continue;
          put(x[k], y[k], edge);
          put(x[k] + ox, y[k] + oy, outer);
          put(x[n], y[n], edge);
          put(x[n], y[n], edge);
          put(x[k] + ox, y[k] + oy, outer);
          put(x[n] + ox, y[n] + oy, outer);
        }
      }
  }
  return { region, patches, heights: relief.height };
}
