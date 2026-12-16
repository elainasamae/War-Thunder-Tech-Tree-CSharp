// Geometry for painting in texture space. Every triangle of the model is kept
// twice: in world space (metres) and in the pixel space of its paint layer, so
// a brush can be a sphere in the world and still be written as texture pixels.
// That keeps strokes continuous across UV seams and unaffected by how the
// texture is stretched.

export type Vec3 = [number, number, number];

export interface TriangleSet {
  /** World positions, nine numbers per triangle. */
  positions: Float32Array;
  /** Layer pixel coordinates, six numbers per triangle. Tiled textures may go past the layer edge. */
  pixels: Float32Array;
  /** Unit face normals, three numbers per triangle. */
  normals: Float32Array;
  /** Paint layer of each triangle. */
  layer: Uint16Array;
  /** Model part (material) of each triangle. */
  part: Uint16Array;
  count: number;
}

export function triangleSet(count: number): TriangleSet {
  return {
    positions: new Float32Array(count * 9),
    pixels: new Float32Array(count * 6),
    normals: new Float32Array(count * 3),
    layer: new Uint16Array(count),
    part: new Uint16Array(count),
    count,
  };
}

/** Fills in the face normals from the positions. Degenerate triangles get a zero normal. */
export function computeNormals(set: TriangleSet) {
  const p = set.positions, n = set.normals;
  for (let t = 0; t < set.count; t++) {
    const o = t * 9;
    const ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2];
    const vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const length = Math.hypot(x, y, z);
    if (length > 0) { x /= length; y /= length; z /= length; }
    n[t * 3] = x; n[t * 3 + 1] = y; n[t * 3 + 2] = z;
  }
}

/** A uniform grid over the triangles' world bounds, for finding the triangles a brush touches. */
export class TriangleGrid {
  private readonly cells = new Map<number, number[]>();
  private readonly seen: Uint32Array;
  private visit = 0;
  readonly cell: number;
  private readonly origin: Vec3;

  constructor(readonly set: TriangleSet, cell?: number) {
    const p = set.positions;
    const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < set.count * 3; i++) {
      for (let a = 0; a < 3; a++) {
        const v = p[i * 3 + a];
        if (v < min[a]) min[a] = v;
        if (v > max[a]) max[a] = v;
      }
    }
    if (!set.count) { min.fill(0); max.fill(1); }
    this.origin = min;
    const extent = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 1e-3);
    // About a hundred cells along the longest side: a 7 m tank gets 7 cm cells.
    this.cell = cell ?? Math.max(extent / 100, 0.01);
    this.seen = new Uint32Array(set.count);
    for (let t = 0; t < set.count; t++) {
      const o = t * 9;
      const lo = [0, 1, 2].map(a => Math.min(p[o + a], p[o + 3 + a], p[o + 6 + a]));
      const hi = [0, 1, 2].map(a => Math.max(p[o + a], p[o + 3 + a], p[o + 6 + a]));
      const [x0, y0, z0] = lo.map((v, a) => this.index(v, a));
      const [x1, y1, z1] = hi.map((v, a) => this.index(v, a));
      // Very long triangles (ground planes, long barrels) are registered in every cell they span.
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const key = this.key(x, y, z);
        let list = this.cells.get(key);
        if (!list) this.cells.set(key, list = []);
        list.push(t);
      }
    }
  }

  private index(value: number, axis: number) {
    return Math.max(0, Math.floor((value - this.origin[axis]) / this.cell));
  }

  private key(x: number, y: number, z: number) {
    return (x * 1024 + y) * 1024 + z;
  }

  /** Triangles whose cells overlap the sphere's bounding box, each listed once. */
  near(center: Vec3, radius: number) {
    if (++this.visit === 0xffffffff) { this.seen.fill(0); this.visit = 1; }
    const out: number[] = [];
    const lo = [0, 1, 2].map(a => this.index(center[a] - radius, a));
    const hi = [0, 1, 2].map(a => Math.floor((center[a] + radius - this.origin[a]) / this.cell));
    if (hi.some(v => v < 0)) return out;
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const list = this.cells.get(this.key(x, y, z));
      if (!list) continue;
      for (const t of list) {
        if (this.seen[t] === this.visit) continue;
        this.seen[t] = this.visit;
        out.push(t);
      }
    }
    return out;
  }
}

/** Groups triangles that share a vertex position within the same part: wheels, hatches, boxes. */
export function connectedPieces(set: TriangleSet, weld = 1e-3) {
  const parent = new Int32Array(set.count).map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  const owner = new Map<string, number>();
  const p = set.positions;
  for (let t = 0; t < set.count; t++) {
    for (let v = 0; v < 3; v++) {
      const o = t * 9 + v * 3;
      const key = `${set.part[t]}:${Math.round(p[o] / weld)},${Math.round(p[o + 1] / weld)},${Math.round(p[o + 2] / weld)}`;
      const other = owner.get(key);
      if (other === undefined) owner.set(key, t);
      else {
        const a = find(t), b = find(other);
        if (a !== b) parent[a] = b;
      }
    }
  }
  const piece = new Uint32Array(set.count);
  for (let t = 0; t < set.count; t++) piece[t] = find(t);
  return piece;
}

export interface Sphere { center: Vec3; radius: number }

/**
 * Calls `visit` for every layer pixel of triangle `t` whose centre lies inside
 * the triangle (widened by `tolerance` pixels so neighbouring triangles leave no
 * gaps) and, when a sphere is given, within the sphere. `visit` receives the
 * wrapped pixel index and the pixel's world position and distance to the
 * sphere's centre. Returns the number of pixels visited.
 */
export function rasterTriangle(
  set: TriangleSet, t: number, width: number, height: number, sphere: Sphere | undefined,
  visit: (index: number, x: number, y: number, z: number, distance: number) => void,
  tolerance = 0.75, maxPixels = 8_000_000,
) {
  const p = set.positions, q = set.pixels, o = t * 9, s = t * 6;
  const ax = q[s], ay = q[s + 1], bx = q[s + 2], by = q[s + 3], cx = q[s + 4], cy = q[s + 5];
  const d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  if (!(Math.abs(d) > 1e-9)) return 0;
  const Ax = p[o], Ay = p[o + 1], Az = p[o + 2];
  const ex = p[o + 3] - Ax, ey = p[o + 4] - Ay, ez = p[o + 5] - Az;
  const fx = p[o + 6] - Ax, fy = p[o + 7] - Ay, fz = p[o + 8] - Az;
  // Barycentric weights of B and C as affine functions of the pixel position.
  const l1x = (cy - ay) / d, l1y = -(cx - ax) / d, l2x = -(by - ay) / d, l2y = (bx - ax) / d;
  // World position as an affine function of the pixel position.
  const wxx = ex * l1x + fx * l2x, wxy = ey * l1x + fy * l2x, wxz = ez * l1x + fz * l2x;
  const wyx = ex * l1y + fx * l2y, wyy = ey * l1y + fy * l2y, wyz = ez * l1y + fz * l2y;
  // Allowed negative barycentric weight for each edge, from the tolerance in pixels.
  const ab = Math.hypot(bx - ax, by - ay), bc = Math.hypot(cx - bx, cy - by), ca = Math.hypot(ax - cx, ay - cy);
  const area = Math.abs(d);
  const t0 = -tolerance * bc / area, t1 = -tolerance * ca / area, t2 = -tolerance * ab / area;

  let minX = Math.min(ax, bx, cx) - tolerance, maxX = Math.max(ax, bx, cx) + tolerance;
  let minY = Math.min(ay, by, cy) - tolerance, maxY = Math.max(ay, by, cy) + tolerance;
  let r2 = Infinity, Px = 0, Py = 0, Pz = 0;
  if (sphere) {
    [Px, Py, Pz] = sphere.center;
    r2 = sphere.radius * sphere.radius;
    // Distance from the sphere's centre to the triangle's plane.
    const n = t * 3, nx = set.normals[n], ny = set.normals[n + 1], nz = set.normals[n + 2];
    const plane = (Px - Ax) * nx + (Py - Ay) * ny + (Pz - Az) * nz;
    if (Math.abs(plane) > sphere.radius) return 0;
    // The sphere cuts the plane in a disc; its pixel-space bounding box.
    const g00 = wxx * wxx + wxy * wxy + wxz * wxz, g01 = wxx * wyx + wxy * wyy + wxz * wyz, g11 = wyx * wyx + wyy * wyy + wyz * wyz;
    const det = g00 * g11 - g01 * g01;
    if (!(det > 0)) return 0;
    const m00 = g11 / det, m01 = -g01 / det, m11 = g00 / det;
    const rx = Px - Ax, ry = Py - Ay, rz = Pz - Az;
    const hx = rx * wxx + ry * wxy + rz * wxz, hy = rx * wyx + ry * wyy + rz * wyz;
    const centerX = ax + m00 * hx + m01 * hy, centerY = ay + m01 * hx + m11 * hy;
    const disc = Math.sqrt(Math.max(0, r2 - plane * plane));
    const spanX = disc * Math.sqrt(m00) + 1, spanY = disc * Math.sqrt(m11) + 1;
    minX = Math.max(minX, centerX - spanX); maxX = Math.min(maxX, centerX + spanX);
    minY = Math.max(minY, centerY - spanY); maxY = Math.min(maxY, centerY + spanY);
  }
  const x0 = Math.floor(minX), x1 = Math.ceil(maxX), y0 = Math.floor(minY), y1 = Math.ceil(maxY);
  if (x1 < x0 || y1 < y0 || (x1 - x0 + 1) * (y1 - y0 + 1) > maxPixels) return 0;
  let visited = 0;
  for (let y = y0; y <= y1; y++) {
    const py = y + 0.5 - ay;
    const row = ((y % height) + height) % height * width;
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 - ax;
      const w1 = l1x * px + l1y * py, w2 = l2x * px + l2y * py, w0 = 1 - w1 - w2;
      if (w0 < t0 || w1 < t1 || w2 < t2) continue;
      const X = Ax + wxx * px + wyx * py, Y = Ay + wxy * px + wyy * py, Z = Az + wxz * px + wyz * py;
      let distance = 0;
      if (sphere) {
        const dx = X - Px, dy = Y - Py, dz = Z - Pz, dd = dx * dx + dy * dy + dz * dz;
        if (dd > r2) continue;
        distance = Math.sqrt(dd);
      }
      visit(row + ((x % width) + width) % width, X, Y, Z, distance);
      visited++;
    }
  }
  return visited;
}

/** Brush falloff: full strength inside `hardness` of the radius, smooth to zero at the edge. */
export function falloff(distance: number, radius: number, hardness: number) {
  const r = distance / radius;
  if (r >= 1) return 0;
  const inner = Math.min(0.999, Math.max(0, hardness));
  if (r <= inner) return 1;
  const k = (r - inner) / (1 - inner);
  return 1 - k * k * (3 - 2 * k);
}
