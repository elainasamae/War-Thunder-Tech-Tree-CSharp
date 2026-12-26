import * as T from 'three';
import type { Layer } from './brush';
import type { Homes, Sight } from './whole';

// The meshes in homes contain only the triangles routed to camouflage.
// Keep the original UV2 for the game. Prefer whole pixel translations;
// only reduce working density when the padded charts don't fit.
type Patch = {
  left: number;
  top: number;
  x: number;
  y: number;
  /** The cells it takes, from its corner: row, first and last + 1. */
  runs: number[];
};
export type Atlas = { patches: Patch[]; size: number; scale: number };
/** The charts lie in each other's holes, as many are rings and frames. Each cell of so many texels belongs to one chart. */
const CELL = 4,
  /** Texels around a chart for filtering. */
  GUTTER = 2;
const DENSITIES = Array.from({ length: 53 }, (_, i) => 1 - i / 64);

/** Which cells of a square sheet are taken, one bit for each. */
class Sheet {
  readonly words: number;
  readonly bits: Uint32Array;
  constructor(readonly side: number) {
    this.words = Math.ceil(side / 32);
    this.bits = new Uint32Array(this.words * side);
  }
  /** The first place, row by row, where all the runs are free. */
  find(runs: number[], width: number, height: number, from: number): [number, number] | undefined {
    const { words, side, bits } = this,
      free = new Uint32Array(words),
      blocked = new Uint32Array(words);
    for (let y = from; y + height <= side; y++) {
      free.fill(0xffffffff);
      clip(free, side - width + 1);
      let some = true;
      for (let r = 0; some && r < runs.length; r += 3) {
        const row = (y + runs[r]) * words;
        // A place is blocked if any cell of the run is taken: smear the row by the run's length.
        shift(bits, row, blocked, words, runs[r + 1]);
        for (let left = runs[r + 2] - runs[r + 1] - 1, step = 1; left > 0; step *= 2) {
          const by = Math.min(step, left);
          smear(blocked, words, by);
          left -= by;
        }
        some = false;
        for (let k = 0; k < words; k++) if ((free[k] &= ~blocked[k])) some = true;
      }
      if (!some) continue;
      for (let k = 0; k < words; k++)
        if (free[k]) return [k * 32 + 31 - Math.clz32(free[k] & -free[k]), y];
    }
  }
  /** Marks the runs of a chart at x and y, where 2 ** level cells are one of this sheet. */
  take(runs: number[], x: number, y: number, level: number) {
    for (let r = 0; r < runs.length; r += 3) {
      const row = (y + runs[r]) >> level;
      if (row >= this.side) continue;
      for (let c = (x + runs[r + 1]) >> level; c <= (x + runs[r + 2] - 1) >> level; c++)
        this.bits[row * this.words + (c >> 5)] |= 1 << (c & 31);
    }
  }
}
function clip(row: Uint32Array, count: number) {
  for (let k = 0; k < row.length; k++) {
    const n = count - k * 32;
    if (n <= 0) row[k] = 0;
    else if (n < 32) row[k] &= (1 << n) - 1;
  }
}
/** The row, moved towards zero. */
function shift(from: Uint32Array, at: number, to: Uint32Array, words: number, by: number) {
  const whole = by >> 5,
    part = by & 31;
  for (let k = 0; k < words; k++) {
    const low = k + whole < words ? from[at + k + whole] : 0,
      high = part && k + whole + 1 < words ? from[at + k + whole + 1] : 0;
    to[k] = part ? (low >>> part) | (high << (32 - part)) : low;
  }
}
/** Ors a row with itself moved towards zero. In place, as each word needs only itself and later ones. */
function smear(row: Uint32Array, words: number, by: number) {
  const whole = by >> 5,
    part = by & 31;
  for (let k = 0; k + whole < words; k++) {
    const low = row[k + whole],
      high = part && k + whole + 1 < words ? row[k + whole + 1] : 0;
    row[k] |= part ? (low >>> part) | (high << (32 - part)) : low;
  }
}

/**
 * The cells that a chart's triangles touch, with the gutter around them, from its corner `left` and `top`.
 * `points`: x and y of the corners of the triangles, `scale` texels to one.
 */
export function cellsOf(points: number[], scale: number, left: number, top: number) {
  let right = -Infinity,
    bottom = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    right = Math.max(right, points[i] * scale);
    bottom = Math.max(bottom, points[i + 1] * scale);
  }
  const cols = Math.floor((right - left + GUTTER) / CELL) + 1,
    rows = Math.floor((bottom - top + GUTTER) / CELL) + 1,
    cells = new Uint8Array(cols * rows);
  for (let i = 0; i < points.length; i += 6) {
    const low = Math.min(points[i + 1], points[i + 3], points[i + 5]) * scale,
      high = Math.max(points[i + 1], points[i + 3], points[i + 5]) * scale;
    const first = Math.floor((low - top - GUTTER) / CELL),
      last = Math.floor((high - top + GUTTER) / CELL);
    for (let row = Math.max(0, first); row <= last; row++) {
      // The part of the triangle beside this row of cells.
      const y0 = top + row * CELL - GUTTER,
        y1 = y0 + CELL + 2 * GUTTER;
      let from = Infinity,
        to = -Infinity;
      for (let k = 0; k < 3; k++) {
        const ax = points[i + k * 2] * scale,
          ay = points[i + k * 2 + 1] * scale,
          bx = points[i + ((k + 1) % 3) * 2] * scale,
          by = points[i + ((k + 1) % 3) * 2 + 1] * scale;
        if (Math.max(ay, by) < y0 || Math.min(ay, by) > y1) continue;
        for (const y of [y0, y1]) {
          const t = ay === by ? 0 : Math.max(0, Math.min(1, (y - ay) / (by - ay))),
            x = ax + (bx - ax) * t;
          from = Math.min(from, x);
          to = Math.max(to, x);
        }
        if (ay === by) {
          from = Math.min(from, bx);
          to = Math.max(to, bx);
        }
      }
      if (from > to) continue;
      const a = Math.max(0, Math.floor((from - left - GUTTER) / CELL)),
        b = Math.floor((to - left + GUTTER) / CELL);
      cells.fill(1, row * cols + a, row * cols + b + 1);
    }
  }
  return { cells, cols, rows };
}
/** Runs of taken cells, `step` cells to one. */
function runsOf({ cells, cols, rows }: ReturnType<typeof cellsOf>, step = 1) {
  const runs: number[] = [],
    width = Math.ceil(cols / step),
    line = new Uint8Array(width);
  for (let row = 0; row < rows; row += step) {
    line.fill(0);
    for (let y = row; y < Math.min(rows, row + step); y++)
      for (let x = 0; x < cols; x++) if (cells[y * cols + x]) line[Math.floor(x / step)] = 1;
    for (let x = 0; x < width; x++) {
      if (!line[x]) continue;
      const from = x;
      while (x < width && line[x]) x++;
      runs.push(row / step, from, x);
    }
  }
  return runs;
}

export function unwrap(homes: Homes, size: number): Atlas | undefined {
  type Chart = { patch: Patch; points: number[]; box: number[] };
  const charts: Chart[] = [];
  const jobs: { mesh: T.Mesh; chart: (Patch | undefined)[]; uv: Float32Array }[] = [];
  for (const mesh of homes.keys()) {
    const {
      index,
      attributes: { uv1 },
    } = mesh.geometry;
    if (!index || !uv1) return;
    const matrix = (mesh.material as T.MeshStandardMaterial).map!.matrix;
    const parents = new Int32Array(uv1.count).fill(-1);
    function root(n: number) {
      let r = n;
      while (parents[r] >= 0) r = parents[r];
      while (n !== r) {
        const next = parents[n];
        parents[n] = r;
        n = next;
      }
      return r;
    }
    for (let i = 0; i < index.count; i += 3) {
      const a = root(index.getX(i));
      for (let k = 1; k < 3; k++) {
        const b = root(index.getX(i + k));
        if (a !== b) parents[b] = a;
      }
    }
    const groups = new Map<number, Chart>(),
      chart = new Array<Patch | undefined>(uv1.count);
    const uv = new Float32Array(2 * uv1.count),
      v = new T.Vector2();
    for (let i = 0; i < index.count; i++) {
      const n = index.getX(i),
        id = root(n);
      let c = groups.get(id);
      if (!c) {
        c = {
          patch: { left: 0, top: 0, x: 0, y: 0, runs: [] },
          points: [],
          box: [Infinity, Infinity, -Infinity, -Infinity],
        };
        groups.set(id, c);
        charts.push(c);
      }
      if (!chart[n]) {
        v.set(uv1.getX(n), uv1.getY(n)).applyMatrix3(matrix).multiplyScalar(size);
        uv[2 * n] = v.x;
        uv[2 * n + 1] = v.y;
        chart[n] = c.patch;
      }
      const x = uv[2 * n],
        y = uv[2 * n + 1];
      c.points.push(x, y);
      c.box = [
        Math.min(c.box[0], x),
        Math.min(c.box[1], y),
        Math.max(c.box[2], x),
        Math.max(c.box[3], y),
      ];
    }
    jobs.push({ mesh, chart, uv });
  }
  // The largest first. The small ones then fill the holes.
  charts.sort(
    (a, b) =>
      Math.max(b.box[2] - b.box[0], b.box[3] - b.box[1]) -
      Math.max(a.box[2] - a.box[0], a.box[3] - a.box[1]),
  );
  const side = Math.floor(size / CELL);
  /** The cells of all charts, or nothing if they are more than the best packing takes. */
  function shapesAt(scale: number) {
    const shapes: ReturnType<typeof cellsOf>[] = [];
    let taken = 0;
    for (const { patch, points, box } of charts) {
      patch.left = Math.floor(box[0] * scale) - GUTTER;
      patch.top = Math.floor(box[1] * scale) - GUTTER;
      const shape = cellsOf(points, scale, patch.left, patch.top);
      if (shape.cols > side || shape.rows > side) return;
      for (const cell of shape.cells) taken += cell;
      if (taken > side * side * 0.88) return;
      shapes.push(shape);
    }
    return shapes;
  }
  function pack(scale: number) {
    const shapes = shapesAt(scale);
    if (!shapes) return false;
    // Large charts go by coarser cells, which is much faster.
    const sheets = [1, 2, 4, 8].map((step) => new Sheet(Math.floor(side / step))),
      starts = new Map<number, number>();
    for (const [i, { patch }] of charts.entries()) {
      const shape = shapes[i],
        { cols, rows } = shape,
        most = Math.max(cols, rows),
        // The next one of the same size looks no further back; it would hardly find anything.
        key = cols * side + rows;
      patch.runs = runsOf(shape);
      let place: [number, number] | undefined;
      for (
        let level = most > 128 ? 3 : most > 48 ? 2 : most > 16 ? 1 : 0;
        level >= 0 && !place;
        level--
      ) {
        const step = 1 << level,
          runs = longest(level ? runsOf(shape, step) : patch.runs),
          width = Math.ceil(cols / step),
          height = Math.ceil(rows / step),
          from = level ? 0 : (starts.get(key) ?? 0),
          found =
            sheets[level].find(runs, width, height, from) ??
            (from ? sheets[level].find(runs, width, height, 0) : undefined);
        if (found) place = [found[0] * step, found[1] * step];
      }
      if (!place) return false;
      const [x, y] = place;
      starts.set(key, y);
      patch.x = x * CELL;
      patch.y = y * CELL;
      sheets.forEach((sheet, k) => sheet.take(patch.runs, x, y, k));
    }
    return true;
  }
  // The density at which they could just fit, and from there down to where they do.
  let low = 0,
    high = DENSITIES.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (shapesAt(DENSITIES[middle])) high = middle;
    else low = middle + 1;
  }
  const scale = DENSITIES.slice(low).find(pack);
  if (!scale) return;
  // Commit only if every island fits. Do not change shared geometry or the source UV sets.
  for (const { mesh, chart, uv } of jobs) {
    for (let n = 0; n < chart.length; n++) {
      const p = chart[n];
      if (!p) continue;
      uv[2 * n] = (uv[2 * n] * scale + p.x - p.left) / size;
      uv[2 * n + 1] = (uv[2 * n + 1] * scale + p.y - p.top) / size;
    }
    const g = new T.BufferGeometry();
    g.setIndex(mesh.geometry.index);
    for (const [key, a] of Object.entries(mesh.geometry.attributes)) g.setAttribute(key, a);
    g.setAttribute('editUV', new T.BufferAttribute(uv, 2));
    mesh.geometry = g;
  }
  return { patches: charts.map(({ patch }) => patch), size, scale };
}
function longest(runs: number[]) {
  const order = Array.from({ length: runs.length / 3 }, (_, i) => i * 3).sort(
    (a, b) => runs[b + 2] - runs[b + 1] - (runs[a + 2] - runs[a + 1]),
  );
  return order.flatMap((i) => [runs[i], runs[i + 1], runs[i + 2]]);
}

// Copy colour back into the game's repeating tile. Prefer covered surface
// samples over filter gutters. Never blend unrelated paint across islands.
// Paint on a hidden face never takes a spot that shows better elsewhere.
export function bake(atlas: Atlas, layer: Layer, mask: Uint8Array, sight?: Sight) {
  const { patches, size, scale } = atlas;
  if (size !== layer.width || layer.height !== size || mask.length !== size * size)
    throw Error('独立贴图尺寸不一致');
  const data = new Uint8ClampedArray(layer.data.length),
    source = layer.data,
    flags = new Uint8Array(size * size),
    mixed = new Float64Array(4);
  let collisions = 0;
  /** Between the texels of the surface itself, as the screen shows it; what lies beside the chart takes no part. */
  function blend(x: number, y: number) {
    const col = Math.floor(x),
      row = Math.floor(y);
    let all = 0;
    mixed.fill(0);
    for (let k = 0; k < 4; k++) {
      const i = (row + (k >> 1)) * size + col + (k & 1),
        share = Math.abs(1 - (k & 1) - x + col) * Math.abs(1 - (k >> 1) - y + row);
      if (!share || !mask[i]) continue;
      const a = source[i * 4 + 3] * share;
      all += share;
      mixed[3] += a;
      for (let c = 0; c < 3; c++) mixed[c] += source[i * 4 + c] * a;
    }
    if (!mixed[3]) return;
    for (let c = 0; c < 3; c++) mixed[c] /= mixed[3];
    mixed[3] = Math.round(mixed[3] / all);
  }
  for (const p of patches)
    for (let r = 0; r < p.runs.length; r += 3) {
      const top = p.runs[r] * CELL,
        x0 = p.runs[r + 1] * CELL,
        x1 = p.runs[r + 2] * CELL;
      // Most charts are empty.
      let some = false;
      for (let v = top; !some && v < top + CELL; v++)
        for (let i = (p.y + v) * size + p.x + x0; i < (p.y + v) * size + p.x + x1; i++)
          if (source[i * 4 + 3]) {
            some = true;
            break;
          }
      if (!some) continue;
      for (
        let y = Math.ceil((p.top + top) / scale - 0.5);
        (y + 0.5) * scale < p.top + top + CELL;
        y++
      ) {
        const v = (y + 0.5) * scale - p.top + p.y,
          target = (y & (size - 1)) * size;
        for (let x = Math.ceil((p.left + x0) / scale - 0.5); (x + 0.5) * scale < p.left + x1; x++) {
          const u = (x + 0.5) * scale - p.left + p.x,
            i = Math.floor(v) * size + Math.floor(u),
            covered = mask[i] !== 0;
          mixed[3] = 0;
          if (covered && scale < 1) blend(u - 0.5, v - 0.5);
          else if (source[i * 4 + 3]) for (let c = 0; c < 4; c++) mixed[c] = source[i * 4 + c];
          const a = mixed[3];
          if (!a) continue;
          const j = target + (x & (size - 1));
          if (sight && sight.own[i] < sight.cloth[j]) continue;
          const to = j * 4,
            weight = covered ? 2 : 1,
            old = flags[j] & 3;
          if (old > weight) continue;
          if (old === weight) {
            if (
              weight === 2 &&
              !(flags[j] & 4) &&
              Math.min(a, data[to + 3]) > 10 &&
              Math.max(
                Math.abs(mixed[0] - data[to]),
                Math.abs(mixed[1] - data[to + 1]),
                Math.abs(mixed[2] - data[to + 2]),
              ) > 10
            ) {
              collisions++;
              flags[j] |= 4;
            }
            if (data[to + 3] >= a) continue;
          }
          for (let c = 0; c < 4; c++) data[to + c] = mixed[c];
          flags[j] = (flags[j] & 4) | weight;
        }
      }
    }
  return { layer: { width: size, height: size, data }, collisions };
}
