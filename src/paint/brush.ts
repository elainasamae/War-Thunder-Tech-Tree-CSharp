import * as T from 'three';
import type { Part } from './skin';
import { REFIT_LOCK, refitMask, setupMask } from './armor';
import { widest } from './sheer';
import { sightOf, spreadMost } from './sight';
import { frameOf, ownersOf, WHOLE, type Homes } from './whole';
import {
  classify,
  type Kind,
  EDGE,
  fillTriangle,
  isThin,
  MIRRORED,
  MIRRORED_EDGE,
  RIVAL,
  USED,
} from './coverage';

export type Surface = ReturnType<typeof surfaceBrush>['surface'];
/** The paint of one texture: straight RGBA, row zero at V = 0. */
export type Layer = {
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
  /** The squares with paint, so that an empty layer costs nothing. */
  squares?: Set<number>;
  /** On the layer over the whole vehicle: whom each texel is painted for (whole.ts), four numbers each. */
  owner?: Uint8Array<ArrayBuffer>;
};
/** The texels of a stroke in one texture, and how much of each it covers (0 … 255). */
/** `owner`: the greatest and the least numbers of the places that a texel is painted for (whole.ts), in one. */
export type Cover = { texels: number[]; amount: number[]; owner: number[] };
export type Ink = {
  color: string;
  erase: boolean;
  /** How much it covers or takes away at most, 0 … 1; all if left out. However often it passes a place, not more. */
  opacity?: number;
  /** The share of the brush over which it fades towards its edge, 0 … 1, and how ragged that edge is. */
  soft?: number;
  rough?: number;
  cover: Map<Part, Cover>;
  /** The dabs that gave the cover: painted again they give the same one. */
  dabs?: Dab[];
};
export type Dab = {
  /** The stroke's way over the surface since the last dab; the same point twice for a first touch. */
  from: T.Vector3;
  to: T.Vector3;
  /** What else the pointer met between them, which may be nearer or further away. */
  met?: T.Vector3[];
  /** The stroke is meant for a face although the painter sees it almost from its edge (sight.ts). */
  along?: boolean;
  /** The way ends beside whatever takes paint; the brush still reaches it. */
  loose?: boolean;
  /** Outwards, from the front of the touched face. */
  normal: T.Vector3;
  /** Whence the painter looks; without it from straight above the touched face. */
  eye?: T.Vector3;
  radius: number;
  /** As for the whole stroke (Ink). */
  soft?: number;
  rough?: number;
  setup: number;
  /** Texels with any of these marks (coverage.ts) stay clean: REPEATED elsewhere, MIRRORED on the other side. */
  avoid: number;
  /** What is locked, if only that takes colour: a piece (parts.ts), or below zero all that has one part's texture. */
  only?: number;
  /** Paints it as if nothing else stood before it: the twin of a wheel may be half behind a skirt. */
  alone?: boolean;
};

const CELL = 0.25;
const cellKey = (x: number, y: number, z: number) =>
  (x + 2048) * 16777216 + (y + 2048) * 4096 + (z + 2048);
/** Painted beyond the edge of a surface into unused texture, so that filtering shows no unpainted seam. */
export const GUTTER = 1.6;
/**
 * Metres per texel below which a face is a tiny thing spread over much of the texture. Where its texels meet those of an
 * ordinary part, a border too narrow to be seen here is a clear line there.
 */
export const FINE = 0.0012;
/** So far away in metres that the way of looking no longer matters. */
const AFAR = 1000;
/** Rounding of the model's coordinates and of the cells below. */
export const SLACK = 0.015;

/** The outermost surface over a field, looked at along its normal: per cell its height and its triangle. */
export type Relief = {
  cols: number;
  rows: number;
  height: Float32Array;
  triangle: Int32Array;
};
export type Field = {
  origin: T.Vector3;
  /** Unit vectors. */
  right: T.Vector3;
  up: T.Vector3;
  normal: T.Vector3;
  width: number;
  height: number;
};

/** The least or greatest value within `reach` cells of each cell, along rows and then columns. */
export function widen(
  values: Float32Array,
  cols: number,
  rows: number,
  reachX: number,
  reachY: number,
  least = false,
) {
  if (!least) return spreadMost(values, cols, rows, reachX, reachY);
  const turned = (all: Float32Array) => all.map((value) => -value);
  return turned(spreadMost(turned(values), cols, rows, reachX, reachY));
}

/** Layers are kept, cleared and handed to the graphics card in squares of this many texels. */
export const SQUARE = 64;
const SHIFT = 6;
/** What a number in `Work.sure` says of a texel whose paint no other triangle changes either. */
const ANYBODY = -1;

/**
 * Paints on the vehicle's surface instead of on its unfolded texture. A dab colours the texels whose place on the vehicle
 * lies under the brush. It therefore goes on over seams, and never reaches a part that merely lies beside this one in the
 * texture. Only texels that the game itself uses in several places still show in all of them.
 */
export function surfaceBrush(
  model: T.Object3D,
  bindings: Record<string, Part>,
  layers: Map<Part, Layer>,
  masks: Map<Part, Uint8Array>,
  /** The faces painted on the layer over the whole vehicle (whole.ts) instead of on their part's texture. */
  homes?: Homes,
) {
  const parts = [...layers.keys()],
    /** The number of each mesh's first triangle. */
    starts = new Map<T.Mesh, number>(),
    whole = parts.indexOf(WHOLE),
    frame = frameOf(model),
    bounds = new T.Box3().setFromObject(model);
  // Per triangle: three corners in metres, three texture coordinates in texels, its part and the setups that mount it.
  const place: number[] = [],
    texel: number[] = [],
    partOf: number[] = [],
    /** The part whose texture the model has there, wherever it is painted. */
    bound: number[] = [],
    mounted: number[] = [],
    /** The modifications that brought it along. */
    refits: number[] = [],
    meshes: T.Mesh[] = [],
    meshOf: number[] = [];
  const grid = new Map<number, number[]>();
  const corner = new T.Vector3(),
    coordinate = new T.Vector2(),
    box = new T.Box3();
  model.updateMatrixWorld(true);
  model.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return;
    const part = bindings[(mesh.material as T.MeshStandardMaterial).name],
      // -1: a track or a lens. It takes no paint, but it hides what lies behind it.
      index = parts.indexOf(part),
      far = homes?.get(mesh);
    starts.set(mesh, partOf.length);
    meshes.push(mesh);
    const { position, uv, uv1 } = mesh.geometry.attributes,
      order = mesh.geometry.index,
      map = index < 0 ? undefined : (mesh.material as T.MeshStandardMaterial).map!,
      setups = setupMask(mesh),
      brought = refitMask(mesh),
      // A mirrored half has its corners the other way round; so every triangle's front is its outside.
      corners = mesh.matrixWorld.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
    map?.updateMatrix();
    for (let i = 0; i < (order?.count ?? position.count); i += 3) {
      const id = partOf.length,
        home = far?.[i / 3] ? whole : index,
        at = far?.[i / 3] ? uv1 : uv,
        size = home < 0 ? 0 : layers.get(parts[home])!.width;
      box.makeEmpty();
      for (const k of corners) {
        const n = order ? order.getX(i + k) : i + k;
        corner.fromBufferAttribute(position, n).applyMatrix4(mesh.matrixWorld);
        const edit = far?.[i / 3] && mesh.geometry.attributes.editUV;
        if (edit) coordinate.set(edit.getX(n), edit.getY(n));
        else if (map) coordinate.set(at.getX(n), at.getY(n)).applyMatrix3(map.matrix);
        place.push(corner.x, corner.y, corner.z);
        texel.push(coordinate.x * size, coordinate.y * size);
        box.expandByPoint(corner);
      }
      partOf.push(home);
      bound.push(index);
      mounted.push(setups);
      refits.push(brought);
      meshOf.push(meshes.length - 1);
      for (let x = Math.floor(box.min.x / CELL); x <= Math.floor(box.max.x / CELL); x++)
        for (let y = Math.floor(box.min.y / CELL); y <= Math.floor(box.max.y / CELL); y++)
          for (let z = Math.floor(box.min.z / CELL); z <= Math.floor(box.max.z / CELL); z++) {
            const key = cellKey(x, y, z),
              cell = grid.get(key);
            if (cell) cell.push(id);
            else grid.set(key, [id]);
          }
    }
  });
  const P = Float32Array.from(place),
    U = Float32Array.from(texel),
    seen = new Uint32Array(partOf.length),
    thin = Uint8Array.from(partOf, (part, id) => {
      const u = id * 6;
      return +(part >= 0 && isThin(U[u], U[u + 1], U[u + 2], U[u + 3], U[u + 4], U[u + 5]));
    });
  /** The plane of each triangle: its normal and the distance along that. */
  const planes = new Float64Array(partOf.length * 4);
  for (let id = 0, p = 0, q = 0; id < partOf.length; id++, p += 9, q += 4) {
    const ux = P[p + 3] - P[p],
      uy = P[p + 4] - P[p + 1],
      uz = P[p + 5] - P[p + 2],
      vx = P[p + 6] - P[p],
      vy = P[p + 7] - P[p + 1],
      vz = P[p + 8] - P[p + 2];
    planes[q] = uy * vz - uz * vy;
    planes[q + 1] = uz * vx - ux * vz;
    planes[q + 2] = ux * vy - uy * vx;
    planes[q + 3] = planes[q] * P[p] + planes[q + 1] * P[p + 1] + planes[q + 2] * P[p + 2];
  }
  /** Whether a triangle surely turns its back on somebody, by more than rounding could make of it. */
  function turnsAway(id: number, { x, y, z }: T.Vector3) {
    const q = id * 4,
      nx = planes[q],
      ny = planes[q + 1],
      nz = planes[q + 2];
    return (
      nx * x + ny * y + nz * z - planes[q + 3] <
      -1e-4 * (Math.abs(nx) + Math.abs(ny) + Math.abs(nz))
    );
  }
  let visit = 0;
  /** The mounted triangles whose cells of the grid touch a box, and those already found in another one just before. */
  function near(box: T.Box3, setup: number, found: number[] = []) {
    if (!found.length) visit++;
    for (let x = Math.floor(box.min.x / CELL); x <= Math.floor(box.max.x / CELL); x++)
      for (let y = Math.floor(box.min.y / CELL); y <= Math.floor(box.max.y / CELL); y++)
        for (let z = Math.floor(box.min.z / CELL); z <= Math.floor(box.max.z / CELL); z++)
          for (const id of grid.get(cellKey(x, y, z)) ?? [])
            if (seen[id] !== visit) {
              seen[id] = visit;
              if (mounted[id] & setup) found.push(id);
            }
    return found;
  }
  const sx = [0, 0, 0],
    sy = [0, 0, 0],
    sz = [0, 0, 0];
  /** Looks at some triangles along a field's normal, from `front` before it to `back` behind it. */
  function relief(
    ids: number[],
    field: Field,
    cols: number,
    rows: number,
    front: number,
    back: number,
  ) {
    const { origin, right, up, normal, width, height } = field,
      result: Relief = {
        cols,
        rows,
        height: new Float32Array(cols * rows).fill(-Infinity),
        triangle: new Int32Array(cols * rows).fill(-1),
      };
    for (const id of ids) {
      for (let k = 0; k < 3; k++) {
        const p = id * 9 + k * 3,
          x = P[p] - origin.x,
          y = P[p + 1] - origin.y,
          z = P[p + 2] - origin.z;
        sx[k] = ((x * right.x + y * right.y + z * right.z) / width + 0.5) * cols;
        sy[k] = ((x * up.x + y * up.y + z * up.z) / height + 0.5) * rows;
        sz[k] = x * normal.x + y * normal.y + z * normal.z;
      }
      if (Math.min(sz[0], sz[1], sz[2]) > front || Math.max(sz[0], sz[1], sz[2]) < -back) continue;
      const ux = sx[1] - sx[0],
        uy = sy[1] - sy[0],
        vx = sx[2] - sx[0],
        vy = sy[2] - sy[0],
        turn = ux * vy - uy * vx;
      // Seen from behind or from the side.
      if (turn <= 1e-9) continue;
      const dx = ((sz[1] - sz[0]) * vy - (sz[2] - sz[0]) * uy) / turn,
        dy = ((sz[2] - sz[0]) * ux - (sz[1] - sz[0]) * vx) / turn;
      fillTriangle(sx[0], sy[0], sx[1], sy[1], sx[2], sy[2], (y, from, to) => {
        if (y < 0 || y >= rows) return;
        for (let x = Math.max(0, from); x < Math.min(cols, to); x++) {
          const h = sz[0] + dx * (x + 0.5 - sx[0]) + dy * (y + 0.5 - sy[0]),
            at = y * cols + x;
          if (h > front || h < -back || h <= result.height[at]) continue;
          result.height[at] = h;
          result.triangle[at] = id;
        }
      });
    }
    return result;
  }

  // The stroke being drawn: its cover so far and the paint below it, per texture.
  type Work = {
    cover: Cover;
    below: number[];
    /** By square and texel: one more than the texel's number in the cover, and the same for the triangle in which the
     * stroke covers it wholly. More dabs change nothing there. Only squares that the stroke came by. */
    slot: Int32Array[];
    sure: Int32Array[];
  };
  const work = new Map<Part, Work>();
  const dirty = new Map<Part, Set<number>>();
  let ink: Ink | undefined,
    rgb = [0, 0, 0];

  function begin(next: Ink) {
    finish();
    lastSquare = -1;
    ink = next;
    rgb = [1, 3, 5].map((i) => parseInt(next.color.slice(i, i + 2), 16));
  }
  function finish() {
    work.clear();
    noting = ink = undefined;
  }
  /** The number of a texel's square, and that of the texel in there. */
  const squareOf = (at: number, width: number) =>
      Math.floor(at / width / SQUARE) * Math.ceil(width / SQUARE) + ((at % width) >> SHIFT),
    placeIn = (at: number, width: number) =>
      ((Math.floor(at / width) & (SQUARE - 1)) << SHIFT) | ((at % width) & (SQUARE - 1));
  /** What was noted for last: millions of texels in a row are of one part. */
  let noting: { all: Map<Part, Work>; part: Part; width: number; job: Work } | undefined;
  /**
   * Notes how much of a texel is covered, in a triangle. Its number in the cover, or -1 if it already was covered as much.
   */
  function note(
    all: Map<Part, Work>,
    cover: Ink['cover'],
    part: Part,
    at: number,
    amount: number,
    owner: number,
    id: number,
  ) {
    if (noting?.part !== part || noting.all !== all) {
      const { width } = layers.get(part)!;
      let job = all.get(part);
      if (!job) {
        const squares = Math.ceil(width / SQUARE) ** 2;
        job = {
          slot: Array(squares),
          sure: Array(squares),
          cover: { texels: [], amount: [], owner: [] },
          below: [],
        };
        all.set(part, job);
        cover.set(part, job.cover);
      }
      noting = { all, part, width, job };
    }
    const { width, job: now } = noting,
      square = squareOf(at, width),
      n = placeIn(at, width),
      slot = (now.slot[square] ??= new Int32Array(SQUARE * SQUARE));
    if (amount === 255)
      (now.sure[square] ??= new Int32Array(SQUARE * SQUARE))[n] = owner ? id + 1 : ANYBODY;
    let k = slot[n] - 1;
    if (k < 0) {
      k = now.cover.texels.length;
      slot[n] = k + 1;
      now.cover.texels.push(at);
      now.cover.amount.push(0);
      now.cover.owner.push(owner);
      // Only what is painted is mixed with it.
      if (all === work) {
        const d = layers.get(part)!.data;
        now.below.push(d[at * 4], d[at * 4 + 1], d[at * 4 + 2], d[at * 4 + 3]);
      }
    }
    const both = now.cover.owner[k];
    if (owner !== both) {
      const wide = widest(owner, both);
      if (wide !== both) {
        now.cover.owner[k] = wide;
        // The rubber leaves the rest of the paint to those that it was for.
        if (all === work && !ink!.erase && now.cover.amount[k]) {
          own(layers.get(part)!, at, wide);
          // No more paint than before, but the graphics card has to know.
          touch(part, square);
        }
      }
    }
    if (amount <= now.cover.amount[k]) return -1;
    now.cover.amount[k] = amount;
    return k;
  }
  function own({ owner }: Layer, at: number, both: number) {
    if (!owner || !both) return;
    owner[at * 4] = both >>> 24;
    owner[at * 4 + 1] = (both >>> 16) & 255;
    owner[at * 4 + 2] = 255 - ((both >>> 8) & 255);
    owner[at * 4 + 3] = 255 - (both & 255);
  }
  let lastPart: Part | undefined,
    lastSquare = -1;
  function touch(part: Part, square: number) {
    // Texel after texel of one square.
    if (square === lastSquare && part === lastPart) return;
    lastPart = part;
    lastSquare = square;
    let squares = dirty.get(part);
    if (!squares) dirty.set(part, (squares = new Set()));
    squares.add(square);
    (layers.get(part)!.squares ??= new Set()).add(square);
  }

  const a = new T.Vector3(),
    e1 = new T.Vector3(),
    e2 = new T.Vector3(),
    facing = new T.Vector3(),
    along = new T.Vector3(),
    across = new T.Vector3(),
    point = new T.Vector3();
  /**
   * Paints one piece of the current stroke. Says how many texels took colour and how many stayed clean on purpose, and
   * where the piece ends if there is no surface.
   */
  function paint(piece: Dab) {
    let bare = 0,
      last: Part | undefined,
      layer!: Layer;
    const { painted, kept, beside } = spread(
      piece,
      (part, at, amount, owner, id) => {
        if (part !== last) {
          last = part;
          layer = layers.get(part)!;
        }
        const { data, width } = layer,
          square = squareOf(at, width);
        // The rubber finds nothing here, and has not been here before.
        if (
          ink!.erase &&
          !data[at * 4 + 3] &&
          !work.get(part)?.slot[square]?.[placeIn(at, width)]
        ) {
          bare++;
          return false;
        }
        const k = note(work, ink!.cover, part, at, amount, owner, id);
        if (k < 0) return true;
        const { job } = noting!;
        mix(data, at * 4, job.below, k * 4, rgb, amount, ink!);
        if (!ink!.erase) own(layer, at, job.cover.owner[k]);
        touch(part, square);
        return true;
      },
      work,
    );
    if (painted > bare) (ink!.dabs ??= []).push(piece);
    return { painted: painted - bare, kept, touched: painted, beside };
  }
  /** The cover of a whole stroke, without painting it. */
  function trace(path: Dab[]) {
    const cover: Ink['cover'] = new Map(),
      own = new Map<Part, Work>();
    for (const piece of path)
      spread(
        piece,
        (part, at, amount, owner, id) => {
          note(own, cover, part, at, amount, owner, id);
          return true;
        },
        own,
      );
    return cover;
  }
  /**
   * Finds the texels under one piece of a stroke. `put` says whether it took a texel; `all`: what the stroke has done so
   * far.
   */
  function spread(
    { from, to, met, along: edge, normal, eye, radius, setup, avoid, only, alone, ...look }: Dab,
    put: (part: Part, at: number, amount: number, owner: number, id: number) => boolean,
    all: Map<Part, Work>,
  ) {
    const result = { painted: 0, kept: 0, beside: to },
      viewer = eye ?? normal.clone().setLength(AFAR).add(to),
      sight = sightOf(from, to, viewer, radius, met, edge),
      { s0, t0, r0, ds, dt, dr } = sight,
      { soft: fade = 0, rough = 0 } = look,
      length = ds * ds + dt * dt;
    /** Something took colour, so that a texel more or less says nothing new. */
    let took = false;
    const hits: number[] = [];
    for (const piece of sight.boxes(bounds)) near(piece, setup, hits);
    // More than half of a vehicle looks elsewhere. What takes no paint hides things from behind as well.
    let kept = 0;
    for (const id of hits)
      if ((partOf[id] < 0 || !turnsAway(id, viewer)) && (!alone || surface.within(id, only!)))
        hits[kept++] = id;
    hits.length = kept;
    // Reuse the three edge equations across all triangles of this dab.
    const edges = new Float64Array(9);
    sight.scan(P, hits, (id) => partOf[id] < 0);
    for (let n = 0; n < hits.length; n++) {
      const id = hits[n],
        u = id * 6;
      if (partOf[id] < 0 || (only !== undefined && !surface.within(id, only))) continue;
      const shown = sight.extent(n, U, u);
      if (!shown) continue;
      const ux = U[u + 2] - U[u],
        uy = U[u + 3] - U[u + 1],
        vx = U[u + 4] - U[u],
        vy = U[u + 5] - U[u + 1],
        turn = ux * vy - uy * vx;
      if (Math.abs(turn) < 1e-6) continue;
      // The way per texel along both axes of the texture, as the painter sees it.
      a.copy(shown.a);
      along
        .copy(shown.b)
        .multiplyScalar(vy / turn)
        .addScaledVector(shown.c, -uy / turn);
      across
        .copy(shown.c)
        .multiplyScalar(ux / turn)
        .addScaledVector(shown.b, -vx / turn);
      // Metres per texel.
      const step = Math.sqrt(facing.crossVectors(along, across).length());
      if (step < 1e-8) continue;
      const left = shown.left - GUTTER,
        right = shown.right + GUTTER,
        top = shown.top - GUTTER,
        bottom = shown.bottom + GUTTER;
      const part = parts[partOf[id]],
        layer = layers.get(part)!,
        mask = masks.get(part)!,
        size = layer.width,
        sign = Math.sign(turn);
      // Distance from each edge in texels, inside positive.
      const middleU = (U[u] + U[u + 2] + U[u + 4]) / 3,
        middleV = (U[u + 1] + U[u + 3] + U[u + 5]) / 3;
      let deep = Infinity;
      for (let k = 0, j = 0; k < 6; k += 2, j += 3) {
        const x = U[u + k],
          y = U[u + k + 1],
          dx = U[u + ((k + 2) % 6)] - x,
          dy = U[u + ((k + 2) % 6) + 1] - y,
          l = (Math.hypot(dx, dy) || 1) * sign;
        edges[j] = -dy / l;
        edges[j + 1] = dx / l;
        edges[j + 2] = (dy * x - dx * y) / l;
        deep = Math.min(deep, edges[j] * middleU + edges[j + 1] * middleV + edges[j + 2]);
      }
      const ready = all.get(part)?.sure,
        squaresAcross = Math.ceil(size / SQUARE),
        // Texels that others show too: a thin face lies in nothing else, and on the layer over the whole vehicle each texel
        // knows all that it is painted for.
        lends = thin[id] || partOf[id] === whole,
        long = along.length() + across.length(),
        // How much further away the next texel may be.
        away = Math.abs(along.z) + Math.abs(across.z),
        // Divided by the distance: the share of the face's size that the painter sees.
        toward = Math.abs(facing.dot(a)) / (step * step),
        // The border around it may lie a little further away.
        plain = sight.isPlain(toward / (shown.far * 1.05 + 0.02));
      // How far a texel goes along the vehicle and away from its middle: whom it is painted for (whole.ts).
      let spanX = 0,
        spanAway = 0;
      if (partOf[id] === whole) {
        const p = id * 9;
        point.set(P[p], P[p + 1], P[p + 2]);
        e1.set(P[p + 3], P[p + 4], P[p + 5]).sub(point);
        e2.set(P[p + 6], P[p + 7], P[p + 8]).sub(point);
        point
          .addScaledVector(e1, 1 / 3)
          .addScaledVector(e2, 1 / 3)
          .sub(frame.middle)
          .normalize();
        const span = (one: number, two: number) =>
          (Math.abs(one * vy - two * uy) + Math.abs(two * ux - one * vx)) / Math.abs(turn);
        spanX = span(e1.x, e2.x);
        spanAway = span(e1.dot(point), e2.dot(point));
      }
      const { x: ax, y: ay, z: az } = a,
        { x: alongX, y: alongY, z: alongZ } = along,
        { x: acrossX, y: acrossY, z: acrossZ } = across,
        [ex0, ey0, d0, ex1, ey1, d1, ex2, ey2, d2] = edges;
      for (let j = Math.ceil(top - 0.5); j + 0.5 <= bottom; j++) {
        const y = j + 0.5,
          row = j & (size - 1),
          line = (row >> SHIFT) * squaresAcross,
          start = (row & (SQUARE - 1)) << SHIFT,
          dy = y - U[u + 1];
        // Only as far as the triangle and its border reach in this row.
        let begin = left,
          end = right;
        const x0 = (-GUTTER - d0 - ey0 * y) / ex0,
          x1 = (-GUTTER - d1 - ey1 * y) / ex1,
          x2 = (-GUTTER - d2 - ey2 * y) / ex2;
        if (ex0 > 0) begin = Math.max(begin, x0);
        else if (ex0 < 0) end = Math.min(end, x0);
        if (ex1 > 0) begin = Math.max(begin, x1);
        else if (ex1 < 0) end = Math.min(end, x1);
        if (ex2 > 0) begin = Math.max(begin, x2);
        else if (ex2 < 0) end = Math.min(end, x2);
        const first = Math.ceil(begin - 0.5);
        let square: Int32Array | undefined;
        for (let i = first; i + 0.5 <= end; i++) {
          const column = i & (size - 1),
            at = row * size + column,
            shared = mask[at],
            inner = column & (SQUARE - 1);
          if (ready && (!inner || i === first)) square = ready[line + (column >> SHIFT)];
          const sure = square ? square[start | inner] : 0;
          if (sure === ANYBODY) {
            result.painted++;
            continue;
          }
          // Another dab would find the same place for it once more.
          if (took && sure === id + 1) continue;
          // One texel that stays clean says as much as many.
          if (shared & avoid && result.kept) continue;
          if (step < FINE && shared & RIVAL) continue;
          const x = i + 0.5,
            dx = x - U[u],
            px = ax + alongX * dx + acrossX * dy,
            py = ay + alongY * dx + acrossY * dy,
            pz = az + alongZ * dx + acrossZ * dy;
          if (pz <= 0) continue;
          // How far the texel lies from the brush's way in the picture.
          const s = px / pz,
            t = py / pz,
            part01 = length
              ? Math.max(0, Math.min(1, ((s - s0) * ds + (t - t0) * dt) / length))
              : 0,
            offS = s - s0 - ds * part01,
            offT = t - t0 - dt * part01,
            off2 = offS * offS + offT * offT,
            soft = long / pz;
          let reach = r0 + dr * part01;
          if (reach + soft <= 0 || off2 >= (reach + soft) * (reach + soft)) continue;
          if (rough) {
            // The edge moves in and out with the place on the vehicle, so that all dabs of a stroke agree about it.
            const least = reach * (1 - RAGGED * rough) - soft;
            if (least < 0 || off2 > least * least) {
              reach *= 1 - RAGGED * rough * ragged(sight.place(point.set(px, py, pz)), radius);
              if (off2 >= (reach + soft) * (reach + soft)) continue;
            }
          }
          const inside = Math.min(
            ex0 * x + ey0 * y + d0,
            ex1 * x + ey1 * y + d1,
            ex2 * x + ey2 * y + d2,
          );
          if (inside < -GUTTER || (inside >= -1e-4 && !sight.meets(s, t, pz))) continue;
          let amount = 255;
          if (fade && reach * fade > soft) {
            const way = (reach - Math.sqrt(off2)) / (reach * fade);
            if (way <= 0) continue;
            if (way < 1) amount = Math.round(255 * way * way * (3 - 2 * way));
          } else if (reach <= soft || off2 > (reach - soft) * (reach - soft)) {
            const off = Math.sqrt(off2),
              within = reach - off;
            if (within <= 0) amount = 0;
            if (Math.abs(within) * pz < long) {
              // At the brush's edge: how much of the way from there one texel takes.
              const blurX = offS * (alongX - s * alongZ) + offT * (alongY - t * alongZ),
                blurY = offS * (acrossX - s * acrossZ) + offT * (acrossY - t * acrossZ),
                blur = Math.sqrt(blurX * blurX + blurY * blurY) / (off * pz || 1);
              amount = Math.round(255 * T.MathUtils.clamp(within / blur + 0.5, 0, 1));
            }
          }
          const room = plain
            ? sight.plainRoom(pz)
            : sight.room(px, py, pz, toward / Math.sqrt(px * px + py * py + pz * pz));
          if (room < away)
            amount = Math.min(amount, Math.round(255 * T.MathUtils.clamp(room / away + 0.5, 0, 1)));
          if (!amount) continue;
          if (inside < -1e-4) {
            // Beyond the edge: only where no other surface shows the texel.
            if (shared & RIVAL || (shared & MIRRORED_EDGE && avoid & MIRRORED)) continue;
            if (shared & USED ? !lends || inside < -0.75 : shared & EDGE && inside < -1) continue;
            // The border of what stays clean stays clean as well: look a little inside, towards the middle of the face.
            if (avoid) {
              const way = Math.min(1, (0.6 - inside) / (deep - inside)),
                inU = Math.floor(x + (middleU - x) * way) & (size - 1),
                inV = Math.floor(y + (middleV - y) * way) & (size - 1);
              if (mask[inV * size + inU] & avoid) continue;
            }
            // It is seen where the face is.
            const way = Math.min(1, -inside / (deep - inside)),
              toU = (middleU - x) * way,
              toV = (middleV - y) * way,
              depth = pz + alongZ * toU + acrossZ * toV;
            if (
              !sight.meets(
                (px + alongX * toU + acrossX * toV) / depth,
                (py + alongY * toU + acrossY * toV) / depth,
                depth,
              )
            )
              continue;
          }
          if (shared & avoid) {
            result.kept++;
            continue;
          }
          result.painted++;
          took =
            put(
              part,
              at,
              amount,
              partOf[id] === whole
                ? ownersOf(sight.place(point.set(px, py, pz)), spanX, spanAway, frame, refits[id])
                : 0,
              id,
            ) || took;
        }
      }
    }
    result.beside = sight.beside();
    return result;
  }
  /**
   * The surface at a place that is known only roughly: the outermost one within `reach` before or behind it that faces
   * the same way.
   */
  function find(near: T.Vector3, normal: T.Vector3, reach: number, setup: number) {
    visit++;
    const n = normal.clone().normalize(),
      start = near.clone().addScaledVector(n, reach);
    box.setFromPoints([start, near.clone().addScaledVector(n, -reach)]);
    let best = 2 * reach,
      hit: { id: number; s: number; t: number; normal: T.Vector3 } | undefined;
    for (let x = Math.floor(box.min.x / CELL); x <= Math.floor(box.max.x / CELL); x++)
      for (let y = Math.floor(box.min.y / CELL); y <= Math.floor(box.max.y / CELL); y++)
        for (let z = Math.floor(box.min.z / CELL); z <= Math.floor(box.max.z / CELL); z++)
          for (const id of grid.get(cellKey(x, y, z)) ?? []) {
            if (seen[id] === visit) continue;
            seen[id] = visit;
            if (!(mounted[id] & setup) || partOf[id] < 0) continue;
            const p = id * 9;
            a.set(P[p], P[p + 1], P[p + 2]);
            e1.set(P[p + 3], P[p + 4], P[p + 5]).sub(a);
            e2.set(P[p + 6], P[p + 7], P[p + 8]).sub(a);
            facing.crossVectors(e1, e2);
            const area = facing.length(),
              toward = facing.dot(n);
            if (area < 1e-10 || toward < area * 0.4) continue;
            // Along -n from the start to the triangle's plane, then inside its edges.
            const way = point.subVectors(start, a).dot(facing) / toward;
            if (way < 0 || way > best) continue;
            point.addScaledVector(n, -way);
            const s = across.crossVectors(point, e2).dot(facing) / (area * area),
              t = along.crossVectors(e1, point).dot(facing) / (area * area);
            if (s < -1e-4 || t < -1e-4 || s + t > 1.0001) continue;
            best = way;
            hit = { id, s, t, normal: facing.clone().divideScalar(area) };
          }
    if (!hit) return;
    return {
      point: start.addScaledVector(n, -best),
      normal: hit.normal,
      part: parts[partOf[hit.id]],
      kind: kindAt(hit.id, hit.s, hit.t),
      group: surface.group?.[hit.id],
    };
  }
  function kindAt(id: number, s: number, t: number): Kind {
    if (partOf[id] < 0) return 'unknown';
    return partOf[id] === whole ? 'single' : classify(mark(id, s, t));
  }
  /**
   * What a ray meets, in order, up to the first thing that is mounted; the same as three.js finds, but without a look at
   * every triangle of the vehicle.
   */
  function cast({ origin, direction }: T.Ray, setup: number) {
    const hits: T.Intersection[] = [],
      way = origin.toArray(),
      go = direction.toArray(),
      cell = way.map((x) => Math.floor(x / CELL)),
      stride = go.map(Math.sign),
      // How far along the ray the next cell begins, and how long a cell is, per axis.
      next = go.map((g, k) => (g ? ((cell[k] + +(g > 0)) * CELL - way[k]) / g : Infinity)),
      length = go.map((g) => (g ? CELL / Math.abs(g) : Infinity)),
      // The vehicle's block, seen from the origin.
      ends = go.map((g, k) => {
        const sides = [bounds.min, bounds.max].map((v) => (v.getComponent(k) - way[k]) / g);
        return g ? Math.max(...sides) : Infinity;
      }),
      end = Math.min(...ends);
    let nearest = Infinity;
    visit++;
    for (let from = 0; from <= Math.min(end, nearest);) {
      for (const id of grid.get(cellKey(cell[0], cell[1], cell[2])) ?? []) {
        if (seen[id] === visit) continue;
        seen[id] = visit;
        const p = id * 9;
        a.set(P[p], P[p + 1], P[p + 2]);
        e1.set(P[p + 3], P[p + 4], P[p + 5]).sub(a);
        e2.set(P[p + 6], P[p + 7], P[p + 8]).sub(a);
        facing.crossVectors(e1, e2);
        const toward = -facing.dot(direction),
          mesh = meshes[meshOf[id]];
        if (!toward || (toward < 0 && (mesh.material as T.Material).side === T.FrontSide)) continue;
        point.subVectors(origin, a);
        const distance = point.dot(facing) / toward;
        if (distance < 0 || distance > nearest) continue;
        across.crossVectors(point, direction);
        const s = across.dot(e2) / toward,
          t = -across.dot(e1) / toward;
        if (s < 0 || t < 0 || s + t > 1) continue;
        if (mounted[id] & setup) nearest = distance;
        const faceIndex = id - starts.get(mesh)!,
          { index, attributes } = mesh.geometry,
          // A mirrored half has its corners the other way round here.
          turned = mesh.matrixWorld.determinant() < 0,
          uv = attributes.uv && new T.Vector2();
        if (uv)
          [1 - s - t, turned ? t : s, turned ? s : t].forEach((share, k) => {
            const n = index ? index.getX(faceIndex * 3 + k) : faceIndex * 3 + k;
            uv.x += attributes.uv.getX(n) * share;
            uv.y += attributes.uv.getY(n) * share;
          });
        hits.push({
          distance,
          point: origin.clone().addScaledVector(direction, distance),
          object: mesh,
          faceIndex,
          uv,
          // In the mesh's own coordinates, as three.js has it.
          face: {
            a: 0,
            b: 1,
            c: 2,
            materialIndex: 0,
            normal: facing
              .clone()
              .applyMatrix3(new T.Matrix3().setFromMatrix4(mesh.matrixWorld).transpose())
              .normalize(),
          },
        });
      }
      const k = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2;
      from = next[k];
      next[k] += length[k];
      cell[k] += stride[k];
    }
    return hits.filter((hit) => hit.distance <= nearest).sort((x, y) => x.distance - y.distance);
  }
  /** The first mounted surface that a ray meets. */
  function look(ray: T.Ray, setup: number) {
    const hit = cast(ray, setup).at(-1);
    if (!hit) return;
    const { object, faceIndex, point, face } = hit,
      { id, kind } = touched(object as T.Mesh, faceIndex!, point);
    if (partOf[id] < 0 || !(mounted[id] & setup)) return;
    return {
      point,
      normal: face!.normal
        .clone()
        .applyNormalMatrix(new T.Matrix3().getNormalMatrix(object.matrixWorld)),
      part: parts[partOf[id]],
      kind,
      group: surface.group?.[id],
    };
  }
  /** What lies at a touched place of a mesh. */
  function touched(mesh: T.Mesh, face: number, at: T.Vector3) {
    const id = starts.get(mesh)! + face,
      p = id * 9;
    a.set(P[p], P[p + 1], P[p + 2]);
    e1.set(P[p + 3], P[p + 4], P[p + 5]).sub(a);
    e2.set(P[p + 6], P[p + 7], P[p + 8]).sub(a);
    point.subVectors(at, a);
    const ee = e1.lengthSq(),
      ef = e1.dot(e2),
      ff = e2.lengthSq(),
      pe = point.dot(e1),
      pf = point.dot(e2),
      det = ee * ff - ef * ef || 1;
    return {
      id,
      kind: kindAt(id, (ff * pe - ef * pf) / det, (ee * pf - ef * pe) / det),
    };
  }
  /** The number of the texel at a place of a triangle, given along its first two edges. */
  function texelAt(id: number, s: number, t: number) {
    const u = id * 6,
      size = layers.get(parts[partOf[id]])!.width,
      x = Math.floor(U[u] + (U[u + 2] - U[u]) * s + (U[u + 4] - U[u]) * t) & (size - 1),
      y = Math.floor(U[u + 1] + (U[u + 3] - U[u + 1]) * s + (U[u + 5] - U[u + 1]) * t) & (size - 1);
    return y * size + x;
  }
  /** The marks (coverage.ts) of that texel. */
  const mark = (id: number, s: number, t: number, marks = (part: Part) => masks.get(part)!) =>
    marks(parts[partOf[id]])[texelAt(id, s, t)];
  /** Draws finished strokes again, in order: undo, redo and clear. */
  function replay(strokes: Ink[]) {
    finish();
    for (const [part, layer] of layers) {
      const { data, owner, width, squares = [] } = layer,
        across = Math.ceil(width / SQUARE);
      layer.squares = new Set();
      lastSquare = -1;
      for (const square of squares) {
        const from = (Math.floor(square / across) * width + (square % across)) * SQUARE;
        for (let row = 0; row < SQUARE; row++) {
          const at = (from + row * width) * 4;
          data.fill(0, at, at + SQUARE * 4);
          owner?.fill(0, at, at + SQUARE * 4);
        }
        touch(part, square);
      }
    }
    for (const stroke of strokes) lay(stroke);
  }
  /** Draws a finished stroke over all that there is. */
  function lay(stroke: Ink) {
    const { color, erase, cover } = stroke,
      tint = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    for (const [part, { texels, amount, owner }] of cover) {
      const layer = layers.get(part)!,
        { data, width } = layer;
      for (let k = 0; k < texels.length; k++) {
        mix(data, texels[k] * 4, data, texels[k] * 4, tint, amount[k], stroke);
        if (!erase) own(layer, texels[k], owner[k]);
        touch(part, squareOf(texels[k], width));
      }
    }
  }
  /** The changed squares since the last call, for the graphics card. */
  function changes() {
    const now = new Map(dirty);
    dirty.clear();
    lastSquare = -1;
    return now;
  }
  /** Whether a texel beside an edge, `outX`, `outY` away from it, lies in no surface. */
  function open(
    id: number,
    x: number,
    y: number,
    dx: number,
    dy: number,
    outX: number,
    outY: number,
    marks = (part: Part) => masks.get(part)!,
  ) {
    const part = parts[partOf[id]],
      mask = marks(part),
      size = layers.get(part)!.width,
      steps = Math.max(2, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 1.5));
    for (let way = 0.5; way < 2; way += 0.6)
      for (let k = 0; k <= steps; k++) {
        const u = Math.floor(x + (dx * k) / steps + outX * way) & (size - 1),
          v = Math.floor(y + (dy * k) / steps + outY * way) & (size - 1);
        if (!(mask[v * size + u] & USED)) return true;
      }
    return false;
  }
  /** The triangles as they are kept here, for pictures (region.ts). */
  const surface = {
    /** Nine numbers per triangle: its corners in metres, the front counterclockwise. */
    places: P,
    /** Six per triangle: its corners in texels, not wrapped. */
    texels: U,
    thin,
    /** The number of a triangle's texture; -1 takes no paint. */
    partOf: Int16Array.from(partOf),
    part: (id: number): Part | undefined => parts[partOf[id]],
    width: (id: number) => layers.get(parts[partOf[id]])!.width,
    mounted,
    refits,
    near,
    /** The part (parts.ts) of each triangle, once somebody asked for it. */
    group: undefined as Int32Array | undefined,
    within: (id: number, only: number) =>
      only <= REFIT_LOCK
        ? !!((refits[id] >> (REFIT_LOCK - only)) & 1)
        : only < 0
          ? bound[id] === -1 - only
          : surface.group![id] === only,
    relief,
    texelAt,
    mark,
    open,
  };
  /** The lock for all of a part's texture. */
  const lockOf = (part: Part) => -1 - parts.indexOf(part);
  return {
    begin,
    finish,
    paint,
    trace,
    find,
    cast,
    look,
    touched,
    replay,
    lay,
    changes,
    starts,
    lockOf,
    surface,
  };
}

/** The greatest share of the brush that a ragged edge takes away. */
const RAGGED = 0.85;
/** A number between 0 and 1 for each corner of a grid in space, always the same. */
function scattered(x: number, y: number, z: number) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
/** Runs smoothly between the numbers of the corners around a place. */
function waves(x: number, y: number, z: number) {
  const x0 = Math.floor(x),
    y0 = Math.floor(y),
    z0 = Math.floor(z),
    ease = (t: number) => t * t * (3 - 2 * t),
    u = ease(x - x0),
    v = ease(y - y0),
    w = ease(z - z0);
  let sum = 0;
  for (let k = 0; k < 8; k++) {
    const i = k & 1,
      j = (k >> 1) & 1,
      l = k >> 2;
    sum += scattered(x0 + i, y0 + j, z0 + l) * (i ? u : 1 - u) * (j ? v : 1 - v) * (l ? w : 1 - w);
  }
  return sum;
}
/** How far a ragged edge lies inside, 0 … 1: broad bays with smaller ones in them, alike on both sides of the vehicle. */
function ragged({ x, y, z }: T.Vector3, radius: number) {
  const size = 1 / (radius * 0.8),
    across = Math.abs(z),
    n =
      waves(x * size + 31.3, y * size + 17.7, across * size + 5.1) * 0.75 +
      waves(x * size * 2.3, y * size * 2.3, across * size * 2.3) * 0.25;
  // Mostly somewhere in the middle: spread it out.
  return Math.min(1, Math.max(0, (n - 0.3) * 2.5));
}

function mix(
  data: Uint8ClampedArray,
  at: number,
  below: ArrayLike<number>,
  from: number,
  color: number[],
  amount: number,
  { erase, opacity = 1 }: Ink,
) {
  const c = (amount / 255) * opacity,
    rest = (below[from + 3] / 255) * (1 - c);
  if (erase) {
    for (let i = 0; i < 3; i++) data[at + i] = below[from + i];
    data[at + 3] = rest * 255;
    return;
  }
  const alpha = c + rest;
  for (let i = 0; i < 3; i++) data[at + i] = (color[i] * c + below[from + i] * rest) / alpha;
  data[at + 3] = alpha * 255;
}
