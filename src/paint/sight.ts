import * as T from 'three';

/** Cells across the brush in the picture that it looks at. */
const CELLS = 32;
/** The longest way of one dab, in cells. */
const LONGEST = CELLS * 5;
/** Nothing nearer to the eye than this counts, in metres. */
const NEAR = 0.05;
/** What is this narrow leaves no unpainted shadow on the surface behind it, like a handle or a cable. */
const SLENDER = 0.04;
/** Rounding of the model's coordinates and of the cells. */
const SLACK = 0.015;
/** What stands out from the touched surface by less than this is under the brush as well. */
const BEFORE = 0.3;
/** How far a surface under the brush may reach away from the painter, as a multiple of the brush's radius. */
const SLOPE = 3.3;
/** The same for a surface that the painter sees almost from its edge, if that is what the stroke is meant for. */
const NARROW = 1.5;
/**
 * Any other stroke only takes the edge of such a surface with it: so far behind what the painter sees properly beside it,
 * as a multiple of the radius, and so many cells beside it.
 */
const EDGE = 0.3,
  BESIDE = 3,
  /** What reaches fewer cells than this to each side is a fitting. The deck around it takes no colour from a stroke beside. */
  FITTING = 4;
/** A surface is steep that shows the painter less than this share of its size. */
const STEEP = 0.3;
/** Below this share a face is seen edgeways, some seven degrees; so much more or less is something of both. */
export const EDGEWAYS = 0.12;
const SOFT = 0.03;
/** Length of the pieces in which the view is searched for triangles. */
const PIECE = 0.6;

/** Keeps the side of a plane (x, y, z, distance) on which the sum is positive. Corners have `size` numbers each. */
export function cut(corners: number[], size: number, [a, b, c, d]: number[]) {
  const out: number[] = [];
  const side = (i: number) => a * corners[i] + b * corners[i + 1] + c * corners[i + 2] + d;
  for (let i = 0; i < corners.length; i += size) {
    const j = (i + size) % corners.length,
      here = side(i),
      there = side(j);
    if (here >= 0) for (let k = 0; k < size; k++) out.push(corners[i + k]);
    if (here >= 0 !== there >= 0)
      for (let k = 0; k < size; k++)
        out.push(corners[i + k] + ((corners[j + k] - corners[i + k]) * here) / (here - there));
  }
  return out;
}

/** The greatest value within `reach` cells of each cell, along rows and then columns; -Infinity stands for nothing. */
export function spreadMost(
  values: Float32Array,
  cols: number,
  rows: number,
  reachX: number,
  reachY: number,
) {
  let from = values;
  for (const [step, size, lines, jump, reach] of [
    [1, cols, rows, cols, reachX],
    [cols, rows, cols, 1, reachY],
  ]) {
    const to = new Float32Array(from.length),
      // The numbers of the cells that may still be the greatest, in falling order.
      line = new Int32Array(size);
    for (let l = 0; l < lines; l++) {
      let first = 0,
        last = 0;
      for (let i = 0, next = 0; i < size; i++) {
        for (; next < size && next <= i + reach; next++) {
          const value = from[l * jump + next * step];
          while (last > first && from[l * jump + line[last - 1] * step] <= value) last--;
          line[last++] = next;
        }
        while (line[first] < i - reach) first++;
        to[l * jump + i * step] = from[l * jump + line[first] * step];
      }
    }
    from = to;
  }
  return from;
}

/**
 * Empties the cells of what is less than 2 `reach` + 1 cells wide or high, such as the wall of a box upon a deck. What goes on
 * beyond the edge of the picture counts as if it were there.
 */
export function largeOnly(values: Float32Array, cols: number, rows: number, reach: number) {
  const across = cols + 1,
    sums = new Int32Array(across * (rows + 1));
  /** For each cell the number of marked ones around it, and how many there could be. */
  function around(marks: Uint8Array, tell: (i: number, count: number, all: number) => void) {
    for (let y = 0; y < rows; y++)
      for (let x = 0, sum = 0; x < cols; x++) {
        sum += marks[y * cols + x];
        sums[(y + 1) * across + x + 1] = sums[y * across + x + 1] + sum;
      }
    for (let y = 0; y < rows; y++) {
      const low = Math.max(0, y - reach) * across,
        high = Math.min(rows, y + reach + 1) * across;
      for (let x = 0; x < cols; x++) {
        const left = Math.max(0, x - reach),
          right = Math.min(cols, x + reach + 1);
        tell(
          y * cols + x,
          sums[high + right] - sums[high + left] - sums[low + right] + sums[low + left],
          ((high - low) / across) * (right - left),
        );
      }
    }
  }
  const marks = new Uint8Array(values.length),
    cores = new Uint8Array(values.length);
  for (let i = 0; i < values.length; i++) marks[i] = +(values[i] > 0);
  around(marks, (i, count, all) => (cores[i] = +(count === all)));
  around(cores, (i, count) => {
    if (!count) values[i] = -Infinity;
  });
  return values;
}

const turned = (depths: Float32Array) => depths.map((z) => (z > 0 ? -z : -Infinity));

/**
 * One piece of a stroke as the painter sees it: the brush is a disc in the picture, not a ball on the vehicle, so that its
 * edge stays even over steps and round things. Coordinates: to the right, up and away from the eye; the picture lies one
 * metre before it.
 */
export function sightOf(
  from: T.Vector3,
  to: T.Vector3,
  eye: T.Vector3,
  radius: number,
  /** Other touched places on the way, for their depth. */
  met: T.Vector3[] = [],
  /** The stroke is meant for a face that is seen edgeways. */
  along = false,
) {
  const a = from.clone().sub(eye).normalize(),
    b = to.clone().sub(eye).normalize(),
    ahead = a.clone().add(b).normalize(),
    right = b.clone().sub(a);
  // The picture's sides run along the way, so that it holds little else.
  right.addScaledVector(ahead, -right.dot(ahead));
  if (right.lengthSq() < 1e-14)
    right.set(+(Math.abs(ahead.y) >= 0.9), +(Math.abs(ahead.y) < 0.9), 0).cross(ahead);
  right.normalize();
  const up = right.clone().cross(ahead);
  const seen = (p: T.Vector3) => {
    const v = p.clone().sub(eye),
      z = v.dot(ahead);
    return [v.dot(right) / z, v.dot(up) / z, z];
  };
  const [s0, t0, z0] = seen(from),
    [s1, t1, z1] = seen(to),
    spots = [from, ...met, to].map(seen),
    /** The same places in space, three numbers each. */
    touched = Float64Array.from(spots.flatMap(([s, t, depth]) => [s * depth, t * depth, depth])),
    nearest = Math.min(...spots.map(([, , z]) => z)),
    furthest = Math.max(...spots.map(([, , z]) => z)),
    r0 = radius / z0,
    r1 = radius / z1,
    wide = Math.max(r0, r1),
    cell = (2 * wide) / CELLS,
    left = Math.min(s0, s1) - wide - cell,
    low = Math.min(t0, t1) - wide - cell,
    width = Math.abs(s1 - s0) + 2 * (wide + cell),
    height = Math.abs(t1 - t0) + 2 * (wide + cell),
    cols = Math.min(LONGEST, Math.ceil(width / cell)),
    rows = Math.min(LONGEST, Math.ceil(height / cell)),
    cellS = width / cols,
    cellT = height / rows,
    // A step back greater than this parts the painted surface from what merely lies behind it.
    step = T.MathUtils.clamp(radius * 1.5, 0.06, 0.18),
    // How far a surface may slope away below the brush: a roof seen from the side would be painted all across otherwise.
    slope = radius * SLOPE,
    first = Math.max(NEAR, nearest - slope * 1.5),
    last = furthest + slope * 1.5;
  const planes = [
    [1, 0, -left, 0],
    [-1, 0, left + width, 0],
    [0, 1, -low, 0],
    [0, -1, low + height, 0],
    [0, 0, 1, -first],
    [0, 0, -1, last],
  ];
  const other = new T.Vector3(),
    normal = new T.Vector3(),
    world = new T.Vector3();
  let corners = new Float64Array();
  let under: Float32Array, closest: Float32Array, deepest: Float32Array;
  /** The same for what the painter does not see edgeways. */
  let closestFace: Float32Array, deepestFace: Float32Array;

  /** Boxes that hold all that can be seen in the picture, down to the end of the slope. */
  function* boxes(bounds: T.Box3) {
    const box = new T.Box3(),
      point = new T.Vector3();
    for (let z = last; z > NEAR; z -= PIECE) {
      box.makeEmpty();
      for (const depth of [z, Math.max(NEAR, z - PIECE)])
        for (const s of [left, left + width])
          for (const t of [low, low + height])
            box.expandByPoint(
              point
                .copy(eye)
                .addScaledVector(ahead, depth)
                .addScaledVector(right, s * depth)
                .addScaledVector(up, t * depth),
            );
      // There is nothing to look for beside the vehicle.
      if (box.intersectsBox(bounds)) yield box.intersect(bounds);
    }
  }
  /**
   * Finds the outermost surface in each cell and from there what is under the brush: what lies as deep as the way, and all
   * that goes on from it without a great step back. `places` has nine numbers per triangle, `both` says which can be seen
   * from behind.
   */
  function scan(places: Float32Array, ids: number[], both: (id: number) => boolean) {
    corners = new Float64Array(ids.length * 9);
    // One over the depth runs evenly over the picture of a plane. Zero: nothing.
    const outer = new Float32Array(cols * rows),
      faces = new Float32Array(cols * rows);
    for (let n = 0; n < ids.length; n++) {
      const c = n * 9,
        p = ids[n] * 9;
      for (let k = 0; k < 9; k += 3) {
        const x = places[p + k] - eye.x,
          y = places[p + k + 1] - eye.y,
          z = places[p + k + 2] - eye.z;
        corners[c + k] = x * right.x + y * right.y + z * right.z;
        corners[c + k + 1] = x * up.x + y * up.y + z * up.z;
        corners[c + k + 2] = x * ahead.x + y * ahead.y + z * ahead.z;
      }
      draw(c, outer, faces, both(ids[n]));
    }
    connect(outer, faces);
  }
  /** The corners of a triangle in the picture, with room for the two that cutting may add. */
  const flat = new Float64Array(15);
  function draw(c: number, outer: Float32Array, faces: Float32Array, both: boolean) {
    const v = corners;
    if (Math.max(v[c + 2], v[c + 5], v[c + 8]) < NEAR || outside(c, 4)) return;
    const ux = v[c + 3] - v[c],
      uy = v[c + 4] - v[c + 1],
      uz = v[c + 5] - v[c + 2],
      vx = v[c + 6] - v[c],
      vy = v[c + 7] - v[c + 1],
      vz = v[c + 8] - v[c + 2],
      nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx,
      far = nx * v[c] + ny * v[c + 1] + nz * v[c + 2];
    if (Math.abs(far) < 1e-14 || (far < 0 && !both)) return;
    const middle = Math.hypot(
        v[c] + v[c + 3] + v[c + 6],
        v[c + 1] + v[c + 4] + v[c + 7],
        v[c + 2] + v[c + 5] + v[c + 8],
      ),
      proper = 3 * Math.abs(far) >= EDGEWAYS * Math.hypot(nx, ny, nz) * middle;
    /** Notes one over the depth in a cell. */
    function put(i: number, near: number) {
      if (near > outer[i]) outer[i] = near;
      if (proper && near > faces[i]) faces[i] = near;
    }
    let size = 9;
    if (Math.min(v[c + 2], v[c + 5], v[c + 8]) < NEAR) {
      const rest = cut(Array.from(v.subarray(c, c + 9)), 3, [0, 0, 1, -NEAR]);
      flat.set(rest);
      size = rest.length;
    } else for (let k = 0; k < 9; k++) flat[k] = v[c + k];
    const shape = flat;
    let bottom = Infinity,
      top = -Infinity,
      room = 0,
      longest = 0;
    for (let k = 0; k < size; k += 3) {
      shape[k] = (shape[k] / shape[k + 2] - left) / cellS;
      shape[k + 1] = (shape[k + 1] / shape[k + 2] - low) / cellT;
      bottom = Math.min(bottom, shape[k + 1]);
      top = Math.max(top, shape[k + 1]);
    }
    for (let k = 0; k < size; k += 3) {
      const j = (k + 3) % size;
      room += shape[k] * shape[j + 1] - shape[j] * shape[k + 1];
      longest = Math.max(longest, Math.hypot(shape[j] - shape[k], shape[j + 1] - shape[k + 1]));
    }
    // What is too thin to lie on the middle of a cell, like a wire or a bolt, is noted along its edges.
    if (Math.abs(room) < longest * 1.5)
      for (let k = 0; k < size; k += 3) {
        const j = (k + 3) % size,
          dx = shape[j] - shape[k],
          dy = shape[j + 1] - shape[k + 1],
          steps = Math.min(400, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))) || 1);
        for (let i = 0; i < steps; i++) {
          const x = Math.floor(shape[k] + (dx * i) / steps),
            y = Math.floor(shape[k + 1] + (dy * i) / steps);
          if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
          const near = 1 / shape[k + 2] + ((1 / shape[j + 2] - 1 / shape[k + 2]) * i) / steps;
          put(y * cols + x, near);
        }
      }
    for (let y = Math.max(0, Math.ceil(bottom - 0.5)); y < rows && y + 0.5 < top; y++) {
      let begin = Infinity,
        end = -Infinity;
      for (let k = 0; k < size; k += 3) {
        const j = (k + 3) % size,
          rise = shape[j + 1] - shape[k + 1];
        if (shape[k + 1] > y + 0.5 === shape[j + 1] > y + 0.5) continue;
        const x = shape[k] + ((shape[j] - shape[k]) * (y + 0.5 - shape[k + 1])) / rise;
        begin = Math.min(begin, x);
        end = Math.max(end, x);
      }
      let x = Math.max(0, Math.ceil(begin - 0.5)),
        near = (nx * (left + (x + 0.5) * cellS) + ny * (low + (y + 0.5) * cellT) + nz) / far;
      for (; x < cols && x + 0.5 < end; x++, near += (nx * cellS) / far) put(y * cols + x, near);
    }
  }
  function connect(outer: Float32Array, faces: Float32Array) {
    const depth = outer.map((near) => (near ? 1 / near : Infinity)),
      queue: number[] = [];
    under = new Float32Array(depth.length).fill(-Infinity);
    const before = nearest - Math.min(BEFORE, slope),
      behind = furthest + step;
    for (let i = 0; i < depth.length; i++)
      if (depth[i] > before && depth[i] < behind) {
        under[i] = depth[i];
        queue.push(i);
      }
    for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
      const x = i % cols;
      for (const k of [x ? i - 1 : -1, x + 1 < cols ? i + 1 : -1, i - cols, i + cols]) {
        if (k < 0 || k >= depth.length || under[k] > 0 || depth[k] < first || depth[k] > last)
          continue;
        const back = depth[k] - depth[i];
        if (back > step || back < -BEFORE) continue;
        under[k] = depth[k];
        queue.push(k);
      }
    }
    const reach = (size: number) => Math.max(1, Math.ceil(SLENDER / (size * nearest)));
    deepest = spreadMost(under, cols, rows, reach(cellS), reach(cellT));
    closest = spreadMost(turned(under), cols, rows, 1, 1);
    // Only what is not hidden itself.
    const plain = largeOnly(
      under.map((z, i) => (z > 0 && faces[i] >= outer[i] * 0.999 ? z : -Infinity)),
      cols,
      rows,
      FITTING,
    );
    deepestFace = spreadMost(plain, cols, rows, BESIDE, BESIDE);
    closestFace = spreadMost(turned(plain), cols, rows, BESIDE, BESIDE);
  }
  /** Whether a shape may show anywhere, so that all that is hidden can be left out early. Five numbers per corner. */
  function meetsAny(shape: number[]) {
    let fromX = Infinity,
      toX = -Infinity,
      fromY = Infinity,
      toY = -Infinity,
      front = Infinity,
      back = -Infinity;
    for (let k = 0; k < shape.length; k += 5) {
      const x = (shape[k] / shape[k + 2] - left) / cellS,
        y = (shape[k + 1] / shape[k + 2] - low) / cellT;
      fromX = Math.min(fromX, x);
      toX = Math.max(toX, x);
      fromY = Math.min(fromY, y);
      toY = Math.max(toY, y);
      front = Math.min(front, shape[k + 2]);
      back = Math.max(back, shape[k + 2]);
    }
    for (let y = Math.max(0, Math.floor(fromY)); y < rows && y <= toY; y++)
      for (let x = Math.max(0, Math.floor(fromX)); x < cols && x <= toX; x++) {
        const i = y * cols + x;
        if (front < deepest[i] + SLACK && back > -closest[i] - SLACK) return true;
      }
    return false;
  }
  /** The cell at a place in the picture, or -1 beside it. */
  function cellAt(s: number, t: number) {
    const column = Math.floor((s - left) / cellS),
      row = Math.floor((t - low) / cellT);
    return column < 0 || row < 0 || column >= cols || row >= rows ? -1 : row * cols + column;
  }
  /** `room` for a surface that slopes away steeply. */
  function steepRoom(x: number, y: number, z: number, shown: number) {
    let least = Infinity;
    for (let k = 0; k < touched.length; k += 3) {
      const dx = x - touched[k],
        dy = y - touched[k + 1],
        dz = z - touched[k + 2];
      least = Math.min(least, dx * dx + dy * dy + dz * dz);
    }
    const wide = slope - Math.sqrt(least);
    if (shown >= EDGEWAYS + SOFT) return wide;
    const i = cellAt(x / z, y / z),
      narrow = along
        ? radius * NARROW - Math.sqrt(least)
        : i < 0
          ? -radius
          : radius * EDGE - Math.min(Math.abs(closestFace[i] + z), Math.abs(deepestFace[i] - z));
    return T.MathUtils.lerp(
      Math.max(narrow, -radius),
      wide,
      T.MathUtils.clamp((shown - EDGEWAYS + SOFT) / (2 * SOFT), 0, 1),
    );
  }
  /** Whether a triangle lies wholly beyond one of the first planes. */
  function outside(c: number, count: number) {
    for (let i = 0; i < count; i++) {
      const [a, b, e, d] = planes[i];
      if (
        a * corners[c] + b * corners[c + 1] + e * corners[c + 2] + d < 0 &&
        a * corners[c + 3] + b * corners[c + 4] + e * corners[c + 5] + d < 0 &&
        a * corners[c + 6] + b * corners[c + 7] + e * corners[c + 8] + d < 0
      )
        return true;
    }
    return false;
  }
  return {
    s0,
    t0,
    r0,
    ds: s1 - s0,
    dt: t1 - t0,
    dr: r1 - r0,
    boxes,
    scan,
    /**
     * The n-th triangle of the last scan: its first corner, the ways to the others, and the field of its texture that the
     * picture shows. Nothing if it lies beside the picture or turns its back.
     */
    extent(n: number, texels: Float32Array, u: number) {
      const c = n * 9;
      if (outside(c, planes.length)) return;
      const v = corners;
      a.set(v[c], v[c + 1], v[c + 2]);
      b.set(v[c + 3], v[c + 4], v[c + 5]).sub(a);
      other.set(v[c + 6], v[c + 7], v[c + 8]).sub(a);
      if (normal.crossVectors(b, other).dot(a) <= 0) return;
      let shape: number[] = [];
      for (let k = 0; k < 3; k++) {
        const p = c + k * 3;
        shape.push(v[p], v[p + 1], v[p + 2], texels[u + k * 2], texels[u + k * 2 + 1]);
      }
      for (const plane of planes) if (shape.length) shape = cut(shape, 5, plane);
      if (!shape.length || !meetsAny(shape)) return;
      const field = {
        a,
        b,
        c: other,
        /** The way from the eye to its furthest corner. */
        far: Math.sqrt(
          Math.max(
            v[c] ** 2 + v[c + 1] ** 2 + v[c + 2] ** 2,
            v[c + 3] ** 2 + v[c + 4] ** 2 + v[c + 5] ** 2,
            v[c + 6] ** 2 + v[c + 7] ** 2 + v[c + 8] ** 2,
          ),
        ),
        left: Infinity,
        right: -Infinity,
        top: Infinity,
        bottom: -Infinity,
      };
      for (let k = 0; k < shape.length; k += 5) {
        field.left = Math.min(field.left, shape[k + 3]);
        field.right = Math.max(field.right, shape[k + 3]);
        field.top = Math.min(field.top, shape[k + 4]);
        field.bottom = Math.max(field.bottom, shape[k + 4]);
      }
      return field;
    },
    /**
     * How far a place is from where the brush no longer reaches, in metres: from the depths that it meets, or on a surface
     * that slopes away steeply from the touched places themselves. `shown` is the share of the surface's size that the
     * painter sees. A roof seen from the side is a line in the picture; a brush upon that line does not colour all of it.
     */
    room: (x: number, y: number, z: number, shown: number) =>
      shown >= STEEP ? slope - Math.max(nearest - z, z - furthest) : steepRoom(x, y, z, shown),
    /** Whether a face shows as much as that everywhere: `least` is the least share of its size that the painter sees. */
    isPlain: (least: number) => least >= STEEP,
    /** `room` on such a face. */
    plainRoom: (z: number) => slope - Math.max(nearest - z, z - furthest),
    /** Whether a place of the picture, so far from the eye, is under the brush and not hidden. */
    meets(s: number, t: number, z: number) {
      const i = cellAt(s, t);
      return i >= 0 && z < deepest[i] + SLACK && z > -closest[i] - SLACK;
    },
    /** The place at the end of the way, as deep as the surface below the brush that is the closest to it in the picture. */
    beside() {
      let best = Infinity,
        depth = z1;
      for (let i = 0; i < under.length; i++) {
        if (under[i] < 0) continue;
        const off = Math.hypot(
          left + ((i % cols) + 0.5) * cellS - s1,
          low + (Math.floor(i / cols) + 0.5) * cellT - t1,
        );
        if (off >= best) continue;
        best = off;
        depth = under[i];
      }
      return this.place(new T.Vector3(s1 * depth, t1 * depth, depth)).clone();
    },
    /** The same place on the vehicle. */
    place: ({ x, y, z }: T.Vector3) =>
      world.copy(eye).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(ahead, z),
  };
}
