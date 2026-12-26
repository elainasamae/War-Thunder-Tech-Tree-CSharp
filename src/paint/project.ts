import * as T from 'three';
import { deflateSync, inflateSync, strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { SurfaceState } from './armor';
import type { Dab, Ink } from './brush';
import type { Decal, Placement } from './decals';
import type { Lettering } from './lettering';
import type { Part } from './skin';
import { readCamo, type Base } from './camo';
import { wrong } from './pictures';

/**
 * A painting that can be worked on again: for the draft in the browser (drafts.ts) and for the file in the exported skin.
 *
 * Strokes are kept as the way of the brush over the vehicle, not as the texels that they coloured. That takes a hundredth
 * of the space, fits phones and computers alike although their textures differ in size, and still finds its place when the
 * model or its unfolded texture is made anew. Painted again on the same model, the same dabs give the same texels.
 */
export const VERSION = 1;
const FORMAT = 'wtwiki-paint';
/** How the file in the exported skin is called; the game reads nothing but what the .blk names. */
export const ENDING = '.wtpaint';

export type Stroke = Ink & {
  clear?: boolean;
  surface?: SurfaceState;
  /** Painted into the parts' own textures, so that it shows on all parts of the same kind. */
  linked?: boolean;
  /** Drawn with both sides on: its way over this side, and what that gives on the other. */
  path?: Dab[];
  /** Reflected there, place by place, instead of turned so that a word can be read. */
  mirror?: boolean;
  /** `mirror`: what became of it; one that turned would miss the vehicle is reflected as well. */
  copy?: { middle: number; mirror: boolean; cover: Ink['cover']; share: number };
};
export type Action =
  | Stroke
  | {
      decals: Decal[];
      clear?: boolean;
      /** From here on the vehicle has this colour below all paint, or its own camouflage if this is empty. */
      base?: Base;
      /** Some decals are left out: the page closed before their pictures were written. */
      late?: boolean;
    };

/** What a lock was set on, so that another version of the model still finds it. */
export type Lock = { block?: { min: number[]; max: number[] }; part?: Part; refit?: string };

/** The painting as text, and what is too large for that. Finished strokes and pictures stay the same arrays. */
export type Packed = {
  head: string;
  strokes: Uint8Array[];
  pictures: Uint8Array[];
  fonts: Uint8Array[];
  /** In the draft: what each stroke coloured, if that is known, and what this holds for. */
  covers?: (Uint8Array | undefined)[];
  stamp?: string;
};
export type Font = { key: string; name: string; bytes?: Uint8Array };

type SavedStroke = Omit<Stroke, 'cover' | 'copy' | 'surface' | 'dabs'> & {
  surface: SurfaceState;
  dabs: Dab[];
  /** Its middle on the other side (sides.ts), if it has a copy there. */
  middle?: number;
  /** What it was read from, to be written again as it is. */
  bytes: Uint8Array;
  covers?: Uint8Array;
};
/** `image` is the number of a picture. */
export type SavedDecal = Omit<Decal, 'image'> & { image: number };
export type SavedAction = SavedStroke | { decals: SavedDecal[]; clear?: boolean; base?: Base };
export type Saved = {
  vehicle: string;
  model: string;
  /** The modifications in the order of their bits in a setup, and whether they were fitted. */
  refits: [string, boolean][];
  trim: boolean;
  locks: Map<number, Lock>;
  actions: SavedAction[];
  /** So many of the last ones were taken back. */
  undone: number;
  /** Decals are missing whose pictures were not written in time. */
  late: boolean;
  pictures: Uint8Array[];
  fonts: Font[];
  stamp?: string;
};

/** Steps per metre and for directions. A sixteenth of a millimetre is much finer than any texel. */
const GRID = 16384;
/** Steps per metre for the brush's radius: whole numbers of its slider stay exactly what they are. */
const RADII = 20000;
/** Nothing of a painting lies further away than this, in metres; nor does the painter. */
const FAR = 1000;

const step = (x: number) => (Math.round(x * GRID) + 0) / GRID;
const onGrid = ({ x, y, z }: T.Vector3) => new T.Vector3(step(x), step(y), step(z));
/** A dab as it can be written down. It is painted like this in the first place, so nothing changes when it is read again. */
export const snapped = (dab: Dab): Dab => ({
  ...dab,
  from: onGrid(dab.from),
  to: onGrid(dab.to),
  met: dab.met?.map(onGrid),
  normal: onGrid(dab.normal),
  eye: dab.eye && onGrid(dab.eye),
  radius: Math.round(dab.radius * RADII) / RADII,
});

// What is said of a dab in one number.
const JOINED = 1,
  STILL = 2,
  LOOSE = 4,
  ALONG = 8,
  ALONE = 16,
  MIRROR = 32,
  SAME_NORMAL = 64,
  SAME_EYE = 128,
  NO_EYE = 256,
  SAME_BRUSH = 512,
  SAME_LOCK = 1024,
  LOCKED = 2048;
type Triple = [number, number, number];
/** What the next dab is compared with. Wheels painted together take turns, so there is one for each lock. */
type Before = {
  to: Triple;
  /** The last step of the way: a hand goes on almost evenly. */
  pace: Triple;
  normal: Triple;
  eye: Triple;
  brush: Triple;
};
const fresh = (): Before => ({
  to: [0, 0, 0],
  pace: [0, 0, 0],
  normal: [0, 0, 0],
  eye: [0, 0, 0],
  brush: [0, 0, 0],
});

/** Whole numbers in as few bytes as each of them needs. */
function writer() {
  let out = new Uint8Array(1024),
    at = 0;
  function put(n: number) {
    if (at + 8 > out.length) {
      const more = new Uint8Array(out.length * 2);
      more.set(out);
      out = more;
    }
    for (; n > 127; n = Math.floor(n / 128)) out[at++] = (n % 128) | 128;
    out[at++] = n;
  }
  return {
    put,
    signed: (n: number) => put(n < 0 ? -2 * n - 1 : 2 * n),
    done: () => out.slice(0, at),
  };
}
function reader(bytes: Uint8Array) {
  let at = 0;
  function get() {
    let n = 0;
    for (let size = 1; ; size *= 128) {
      if (at >= bytes.length || size > 2 ** 35) throw broken();
      const byte = bytes[at++];
      n += (byte & 127) * size;
      if (byte < 128) return n;
    }
  }
  return {
    get,
    signed() {
      const n = get();
      return n % 2 ? -(n + 1) / 2 : n / 2;
    },
    /** Bytes that are left. */
    left: () => bytes.length - at,
  };
}

/** Writes the dabs of a stroke: small numbers for small changes. */
export function packDabs(dabs: Dab[], path?: Dab[]): Uint8Array {
  const { put, signed, done } = writer(),
    mirrored = new Set(path),
    states = new Map<number | undefined, Before>();
  const whole = ({ x, y, z }: T.Vector3) =>
    [x, y, z].map((n) => Math.round(n * GRID) + 0) as Triple;
  const same = (a: Triple, b: Triple) => a.every((n, k) => n === b[k]);
  const change = (from: Triple, to: Triple) => to.forEach((n, k) => signed(n - from[k]));
  let last: number | undefined;
  put(dabs.length);
  for (const dab of dabs) {
    let state = states.get(dab.only);
    if (!state) states.set(dab.only, (state = fresh()));
    const from = whole(dab.from),
      to = whole(dab.to),
      normal = whole(dab.normal),
      eye = dab.eye ? whole(dab.eye) : state.eye,
      brush: Triple = [Math.round(dab.radius * RADII), dab.setup, dab.avoid],
      joined = same(from, state.to),
      still = !dab.met?.length && same(from, to);
    put(
      (joined ? JOINED : 0) |
        (still ? STILL : 0) |
        (dab.loose ? LOOSE : 0) |
        (dab.along ? ALONG : 0) |
        (dab.alone ? ALONE : 0) |
        (mirrored.has(dab) ? MIRROR : 0) |
        (same(normal, state.normal) ? SAME_NORMAL : 0) |
        (dab.eye ? (same(eye, state.eye) ? SAME_EYE : 0) : NO_EYE) |
        (same(brush, state.brush) ? SAME_BRUSH : 0) |
        (dab.only === last ? SAME_LOCK : 0) |
        (dab.only === undefined ? 0 : LOCKED),
    );
    if (dab.only !== last && dab.only !== undefined) signed(dab.only);
    last = dab.only;
    if (!joined) change(state.to, from);
    if (!still) {
      const way = [...(dab.met ?? []).map(whole), to];
      put(way.length - 1);
      let here = from;
      for (const next of way) {
        next.forEach((n, k) => signed(n - here[k] - state.pace[k]));
        state.pace = next.map((n, k) => n - here[k]) as Triple;
        here = next;
      }
    }
    if (!same(normal, state.normal)) change(state.normal, normal);
    if (!same(eye, state.eye)) change(state.eye, eye);
    if (!same(brush, state.brush)) brush.forEach(put);
    Object.assign(state, { to, normal, eye, brush });
  }
  return done();
}

const broken = () => wrong('工程文件已损坏，无法打开');
/** More dabs than this no hand draws in one stroke; more points between two of them neither. */
const DABS = 200000,
  POINTS = 5000;

/** Reads the dabs of a stroke, and those that go over to the other side. Every number in it may be wrong. */
export function unpackDabs(bytes: Uint8Array): { dabs: Dab[]; path?: Dab[] } {
  // A piece that the browser has lost: the rest of the draft is still worth having.
  if (!bytes.length) return { dabs: [] };
  const { get, signed, left } = reader(bytes);
  const changed = (from: Triple) => from.map((n) => n + signed()) as Triple;
  const point = (from: Triple, most = FAR) => {
    if (from.some((n) => Math.abs(n) > most * GRID)) throw broken();
    return new T.Vector3(...(from.map((n) => (n + 0) / GRID) as Triple));
  };
  const count = get(),
    states = new Map<number | undefined, Before>(),
    dabs: Dab[] = [],
    path: Dab[] = [];
  if (count > DABS || count > bytes.length) throw broken();
  let last: number | undefined;
  for (let n = 0; n < count; n++) {
    const flags = get(),
      only = !(flags & LOCKED) ? undefined : flags & SAME_LOCK ? last : signed();
    last = only;
    let state = states.get(only);
    if (!state) states.set(only, (state = fresh()));
    const { pace } = state,
      from = flags & JOINED ? state.to : changed(state.to),
      met: T.Vector3[] = [];
    let to = from;
    if (!(flags & STILL)) {
      const between = get();
      if (between > POINTS || between > left()) throw broken();
      for (let i = 0; i <= between; i++) {
        const here = to;
        to = here.map((n, k) => n + pace[k] + signed()) as Triple;
        to.forEach((n, k) => (pace[k] = n - here[k]));
        if (i < between) met.push(point(to));
      }
    }
    if (!(flags & SAME_NORMAL)) state.normal = changed(state.normal);
    if (!(flags & (SAME_EYE | NO_EYE))) state.eye = changed(state.eye);
    if (!(flags & SAME_BRUSH)) state.brush = [get(), get(), get()];
    state.to = to;
    const [radius, setup, avoid] = state.brush,
      dab: Dab = {
        from: point(from),
        to: point(to),
        met,
        normal: point(state.normal, 1.01),
        eye: flags & NO_EYE ? undefined : point(state.eye),
        radius: radius / RADII,
        setup,
        avoid,
        only,
      };
    if (flags & LOOSE) dab.loose = true;
    if (flags & ALONG) dab.along = true;
    if (flags & ALONE) dab.alone = true;
    if (
      !radius ||
      dab.radius > 5 ||
      dab.normal.lengthSq() < 0.5 ||
      !isSetup(setup) ||
      avoid > 255 ||
      (only !== undefined && Math.abs(only) > 1e7) ||
      (dab.alone && only === undefined)
    )
      throw broken();
    // Right before the eye the brush would cover everything, and looking for that takes forever.
    if ([dab.from, dab.to].some((p) => dab.eye && dab.eye.distanceTo(p) < 0.02)) continue;
    dabs.push(dab);
    if (flags & MIRROR) path.push(dab);
  }
  return path.length ? { dabs, path } : { dabs };
}
/** One bit out of eight (armor.ts). */
const isSetup = (n: number) => n > 0 && n < 256 && !(n & (n - 1));

/**
 * What strokes coloured, for the draft alone: working that out again takes as long as painting did. Good for the same
 * model, textures of the same size and the same version of this page; otherwise the dabs tell.
 */
export function packCovers(covers: Ink['cover'][], parts: Part[]): Uint8Array {
  const { put, signed, done } = writer();
  for (const cover of covers) {
    put(cover.size);
    for (const [part, { texels, amount, owner }] of cover) {
      put(parts.indexOf(part));
      put(texels.length);
      // Texels come in rows, and neighbours are covered alike.
      for (let i = 0, next = 0; i < texels.length;) {
        const from = texels[i];
        let n = 1;
        while (texels[i + n] === from + n) n++;
        signed(from - next);
        put(n);
        next = from + n;
        i += n;
      }
      for (const values of [amount, owner])
        for (let i = 0; i < values.length;) {
          let n = 1;
          while (values[i + n] === values[i]) n++;
          put(n);
          put(values[i]);
          i += n;
        }
    }
  }
  return done();
}
/** Reads them again, packed as `writeCovers` leaves them. */
export function unpackCovers(bytes: Uint8Array, parts: Part[]): Ink['cover'][] {
  const { get, signed, left } = reader(inflateSync(bytes)),
    covers: Ink['cover'][] = [];
  while (left()) {
    const cover: Ink['cover'] = new Map();
    for (let size = get(); size > 0; size--) {
      const part = parts[get()],
        count = get(),
        texels: number[] = [];
      if (!part) throw broken();
      for (let next = 0; texels.length < count;) {
        next += signed();
        for (let n = get(); n > 0; n--) texels.push(next++);
      }
      const [amount, owner] = [0, 1].map(() => {
        const values: number[] = [];
        while (values.length < count)
          for (let n = get(), value = get(); n > 0; n--) values.push(value);
        return values;
      });
      cover.set(part, { texels, amount, owner });
    }
    covers.push(cover);
  }
  return covers;
}

const places = ({ placement, pair }: Pick<Decal, 'placement' | 'pair'>) =>
  [placement, pair?.opposite].filter((place) => !!place);

const locksOf = ({ dabs = [] }: { dabs?: Dab[] }) => [
  ...new Set(dabs.flatMap(({ only }) => (only === undefined ? [] : [only]))),
];
/** Written strokes. One that is still being drawn is written again. */
const written = new WeakMap<Stroke, { bytes: Uint8Array; count: number; locks: number[] }>();
function write(stroke: Stroke) {
  const { dabs = [], path } = stroke;
  let found = written.get(stroke);
  if (found?.count !== dabs.length) {
    found = { bytes: packDabs(dabs, path), count: dabs.length, locks: locksOf(stroke) };
    written.set(stroke, found);
  }
  return found;
}
/** What a stroke was read from need not be written again. */
export function isWritten(stroke: Stroke, bytes: Uint8Array, covers?: Uint8Array) {
  written.set(stroke, { bytes, count: stroke.dabs!.length, locks: locksOf(stroke) });
  if (covers) coloured.set(stroke, { bytes: covers, copy: stroke.copy });
}
/** The written covers. Its copy on the other side may move when the drawing goes on. */
const coloured = new WeakMap<Stroke, { bytes: Uint8Array; copy: Stroke['copy'] }>();
function coversOf(stroke: Stroke) {
  const found = coloured.get(stroke);
  return found?.copy === stroke.copy ? found?.bytes : undefined;
}
/**
 * Writes what a finished stroke coloured, once that is worked out: gives the second half of the work, for the largest
 * strokes take a tenth of a second, or nothing if there is nothing to do.
 */
export function writeCovers(stroke: Stroke, parts: Part[]) {
  const { copy } = stroke;
  if (coversOf(stroke) || isLazy(stroke, 'cover') || (copy && isLazy(copy, 'cover'))) return;
  const bytes = packCovers(copy ? [stroke.cover, copy.cover] : [stroke.cover], parts);
  return () => void coloured.set(stroke, { bytes: deflateSync(bytes, { level: 1 }), copy });
}
/** A property that is worked out when somebody asks for it: strokes that were cleared may never come back. */
export function lazy<O extends object, K extends keyof O>(object: O, key: K, make: () => O[K]) {
  const found = { configurable: true, enumerable: true };
  Object.defineProperty(object, key, {
    ...found,
    get() {
      const value = make();
      Object.defineProperty(object, key, { ...found, value, writable: true });
      return value;
    },
  });
}
const isLazy = <O extends object>(object: O, key: keyof O) =>
  !!Object.getOwnPropertyDescriptor(object, key)?.get;
/** More bytes of covers are not kept: the oldest strokes that show are worked out again then. */
const COVERS = 24e6;
/** The painting for the draft, with what is known of the covers. */
export function withCovers(packed: Packed, actions: Action[], stamp: string): Packed {
  const covers = actions.flatMap((action) => ('decals' in action ? [] : [coversOf(action)]));
  let sum = 0;
  for (let i = covers.length - 1; i >= 0; i--)
    if ((sum += covers[i]?.length ?? 0) > COVERS) covers[i] = undefined;
  return { ...packed, covers, stamp };
}
/** Writes a painting. Undefined while one of its pictures is not ready yet. */
export function pack(
  actions: Action[],
  undone: number,
  about: {
    vehicle: string;
    model: string;
    refits: [string, boolean][];
    trim: boolean;
    lock(only: number): Lock;
    picture(image: T.CanvasTexture): Uint8Array | undefined;
    /** A font that the user loaded; `bytes` only if it may be kept. */
    font(key: string): Font | undefined;
  },
): Packed | undefined {
  const locks = new Map<number, Lock>(),
    strokes: Uint8Array[] = [],
    pictures: Uint8Array[] = [],
    images = new Map<T.CanvasTexture, number>(),
    decals = new Map<Decal, number>(),
    fonts = new Map<string, Font>(),
    rows: object[] = [];
  const lock = (only?: number) => {
    if (only !== undefined && !locks.has(only)) locks.set(only, about.lock(only));
    return only;
  };
  const surface = ({ setup, visibleIn, mountedIn }: SurfaceState) => [setup, visibleIn, mountedIn];
  const place = (p?: Placement) =>
    p && {
      part: p.part,
      center: p.center.toArray(),
      normal: p.normal.toArray(),
      right: p.right.toArray(),
      surface: surface(p.surface),
      group: lock(p.group),
    };
  /** The number of a decal's row; -1 while its picture is not ready. */
  function row(d: Decal) {
    let at = decals.get(d);
    if (at !== undefined) return at;
    const { id, name, angle, width, pair, only, lettering, opacity, mirror } = d;
    let image = images.get(d.image);
    if (image === undefined) {
      const bytes = about.picture(d.image);
      if (!bytes) return -1;
      images.set(d.image, (image = pictures.push(bytes) - 1));
    }
    const font = lettering && about.font(lettering.family);
    if (font) fonts.set(font.key, font);
    decals.set(d, (at = rows.length));
    rows.push({
      id,
      name,
      image,
      angle,
      width,
      placement: place(d.placement),
      // Infinity does not exist in JSON: a pair without limits has none here.
      pair: pair && {
        opposite: place(pair.opposite),
        ...(pair.width < Infinity && { width: pair.width, height: pair.height }),
        label: pair.label,
      },
      protected: d.protected,
      linked: d.linked,
      cover: d.cover,
      mirror: mirror || undefined,
      only: lock(only),
      lettering,
      opacity,
    });
    return at;
  }
  const list: object[] = [];
  for (const action of actions) {
    if ('decals' in action) {
      const items = action.decals.map(row);
      if (items.includes(-1)) return;
      list.push({ decals: items, clear: action.clear, base: action.base });
      continue;
    }
    const { color, erase, linked, mirror, copy, opacity, soft, rough } = action,
      { bytes, locks: own } = write(action);
    own.forEach(lock);
    list.push({
      stroke: strokes.push(bytes) - 1,
      color,
      erase,
      linked: linked || undefined,
      surface: surface(action.surface!),
      middle: copy?.middle,
      mirror: mirror || undefined,
      opacity,
      soft: soft || undefined,
      rough: rough || undefined,
    });
  }
  const late = actions.some((action) => 'decals' in action && action.late);
  const kept = [...fonts.values()],
    withFile = kept.filter(({ bytes }) => bytes);
  return {
    head: JSON.stringify({
      format: FORMAT,
      version: VERSION,
      vehicle: about.vehicle,
      model: about.model,
      refits: about.refits,
      trim: about.trim,
      locks: [...locks],
      fonts: kept.map((font) => ({
        key: font.key,
        name: font.name,
        file: font.bytes && withFile.indexOf(font),
      })),
      decals: rows,
      actions: list,
      undone,
      late: late || undefined,
    }),
    strokes,
    pictures,
    fonts: withFile.map(({ bytes }) => bytes!),
  };
}

/**
 * What goes into a file that is handed on: all that shows, stroke by stroke and picture by picture, but neither what was
 * cleared or taken back nor pictures that were removed again. Nobody expects those in it.
 */
export function shownOnly(actions: Action[]): Action[] {
  const since = actions.slice(actions.map((a) => !!a.clear).lastIndexOf(true) + 1),
    now = since.reduce<Decal[]>((now, a) => ('decals' in a ? a.decals : now), []),
    images = new Set(now.map((d) => d.image)),
    ids = new Map(now.map((d, i) => [d.id, i + 1])),
    renamed = new Map<Decal, Decal>(),
    result: Action[] = [];
  let before: Decal[] = [];
  for (const action of since) {
    if (!('decals' in action)) {
      result.push(action);
      continue;
    }
    const decals = action.decals
      .filter((d) => images.has(d.image) && ids.has(d.id))
      .map((d) => {
        // Numbered anew, so that the same painting always gives the same file.
        if (!renamed.has(d)) renamed.set(d, { ...d, id: ids.get(d.id)! });
        return renamed.get(d)!;
      });
    const { base } = action;
    if (
      base === undefined &&
      decals.length === before.length &&
      decals.every((d, i) => d === before[i])
    )
      continue;
    result.push({ decals, base });
    before = decals;
  }
  return result;
}

// Whatever is read may come from anywhere. Each value is looked at and copied into objects of our own.
function number(x: unknown, least: number, most: number) {
  if (typeof x !== 'number' || !(x >= least && x <= most)) throw broken();
  return x;
}
function integer(x: unknown, least: number, most: number) {
  if (!Number.isInteger(x)) throw broken();
  return number(x, least, most);
}
function text(x: unknown, most: number) {
  if (typeof x !== 'string') throw broken();
  return x.slice(0, most);
}
function list(x: unknown, most: number): unknown[] {
  if (!Array.isArray(x) || x.length > most) throw broken();
  return x;
}
function fields(x: unknown): Record<string, unknown> {
  if (typeof x !== 'object' || !x || Array.isArray(x)) throw broken();
  return x as Record<string, unknown>;
}
function vector(x: unknown, most = FAR) {
  const [a, b, c] = list(x, 3).map((n) => number(n, -most, most));
  if (c === undefined) throw broken();
  return new T.Vector3(a, b, c);
}
function direction(x: unknown) {
  const v = vector(x, 1.01);
  if (Math.abs(v.length() - 1) > 0.01) throw broken();
  return v;
}
const maybe = <V>(x: unknown, read: (x: unknown) => V): V | undefined =>
  x === undefined || x === null ? undefined : read(x);
const colour = (x: unknown) => {
  if (typeof x !== 'string' || !/^#[0-9a-f]{6}$/i.test(x)) throw broken();
  return x;
};
const share = (x: unknown) => number(x, 0, 1);
/** The number of a locked part (brush.ts), whose meaning `locks` tells. */
const lockNumber = (x: unknown) => integer(x, -1e7, 1e7);

/** A painting is never larger than this: more is a mistake or meant to do harm. */
const MOST = {
  head: 32e6,
  strokes: 24e6,
  dabs: 400000,
  pictures: 256e6,
  actions: 50000,
  images: 2000,
  layers: 200,
};

/** Reads what `pack` has written. Fails with a sentence for the user. */
export function unpack({ head, strokes, pictures, fonts, covers, stamp }: Packed): Saved {
  let json: unknown;
  try {
    json = JSON.parse(head);
  } catch {
    throw broken();
  }
  const all = fields(json);
  if (all.format !== FORMAT) throw broken();
  if (integer(all.version, 1, 1e6) > VERSION)
    throw Object.assign(wrong('这个文件来自更新版本的涂装工坊，请刷新页面后再试'), {
      newer: true,
    });
  const refits = list(all.refits, 3).map((x): [string, boolean] => {
    const [id, fitted] = list(x, 2);
    return [text(id, 100), !!fitted];
  });
  const surface = (x: unknown): SurfaceState => {
    const [setup, visibleIn, mountedIn] = list(x, 3).map((n) => integer(n, 0, 255));
    if (mountedIn === undefined || !isSetup(setup)) throw broken();
    return { setup, visibleIn, mountedIn };
  };
  const corner = (x: unknown) => vector(x).toArray();
  const locks = new Map(
    list(all.locks, 5000).map((x): [number, Lock] => {
      const [only, about] = list(x, 2),
        { block, part, refit } = fields(about);
      return [
        lockNumber(only),
        {
          block: maybe(block, (b) => ({
            min: corner(fields(b).min),
            max: corner(fields(b).max),
          })),
          part: maybe(part, (p) => text(p, 200)),
          refit: maybe(refit, (r) => text(r, 200)),
        },
      ];
    }),
  );
  const place = (x: unknown): Placement => {
    const p = fields(x);
    return {
      part: text(p.part, 200),
      center: vector(p.center),
      normal: direction(p.normal),
      right: direction(p.right),
      surface: surface(p.surface),
      group: maybe(p.group, lockNumber),
    };
  };
  const lettering = (x: unknown): Lettering => {
    const l = fields(x);
    return {
      content: text(l.content, 48),
      family: text(l.family, 200),
      bold: !!l.bold,
      fill: colour(l.fill),
      outline: colour(l.outline),
      thickness: number(l.thickness, 0, 15),
    };
  };
  const decals = list(all.decals, MOST.actions).map((x): SavedDecal => {
    const d = fields(x);
    return {
      id: integer(d.id, 1, 1e9),
      name: text(d.name, 200),
      image: integer(d.image, 0, pictures.length - 1),
      angle: number(d.angle, -360, 360),
      width: number(d.width, 0.001, 10),
      placement: maybe(d.placement, place),
      pair: maybe(d.pair, (x) => {
        const p = fields(x);
        return {
          opposite: place(p.opposite),
          width: maybe(p.width, (n) => number(n, 0.001, 10)) ?? Infinity,
          height: maybe(p.height, (n) => number(n, 0.001, 10)) ?? Infinity,
          label: text(p.label, 40),
        };
      }),
      protected: maybe(d.protected, Boolean),
      linked: maybe(d.linked, Boolean),
      cover: maybe(d.cover, Boolean),
      mirror: maybe(d.mirror, Boolean),
      only: maybe(d.only, lockNumber),
      lettering: maybe(d.lettering, lettering),
      opacity: maybe(d.opacity, share),
    };
  });
  let dabs = 0;
  const actions = list(all.actions, MOST.actions).map((x): SavedAction => {
    const a = fields(x);
    if (a.decals !== undefined)
      return {
        decals: list(a.decals, MOST.layers).map((n) => decals[integer(n, 0, decals.length - 1)]),
        clear: a.clear ? true : undefined,
        base: maybe(a.base, (x) => {
          if (typeof x === 'string') return x && colour(x);
          const camo = readCamo(x);
          if (!camo) throw broken();
          return camo;
        }),
      };
    const at = integer(a.stroke, 0, strokes.length - 1),
      bytes = strokes[at],
      read = unpackDabs(bytes);
    dabs += read.dabs.length;
    if (dabs > MOST.dabs) throw broken();
    const look = { soft: maybe(a.soft, share), rough: maybe(a.rough, share) };
    if (look.soft || look.rough) for (const dab of read.dabs) Object.assign(dab, look);
    return {
      ...read,
      ...look,
      bytes,
      covers: covers?.[at],
      color: colour(a.color),
      erase: !!a.erase,
      linked: maybe(a.linked, Boolean),
      surface: surface(a.surface),
      middle: maybe(a.middle, (n) => number(n, -FAR, FAR)),
      mirror: maybe(a.mirror, Boolean),
      opacity: maybe(a.opacity, share),
    };
  });
  for (const only of [
    ...actions.flatMap((a) => ('dabs' in a ? locksOf(a) : [])),
    ...decals.flatMap((d) => [d.only, ...places(d).map((p) => p.group)]),
  ])
    if (only !== undefined && !locks.has(only)) throw broken();
  return {
    vehicle: text(all.vehicle, 100),
    model: text(all.model, 300),
    refits,
    trim: all.trim !== false,
    locks,
    actions,
    undone: integer(all.undone, 0, actions.length),
    late: !!all.late,
    pictures,
    stamp,
    fonts: list(all.fonts, 200).map((x) => {
      const f = fields(x);
      return {
        key: text(f.key, 100),
        name: text(f.name, 200),
        bytes: maybe(f.file, (n) => fonts[integer(n, 0, fonts.length - 1)]),
      };
    }),
  };
}

/**
 * The painting for a vehicle whose model or list of modifications may have changed since. `lock` gives the number that a
 * locked part has now; what is no longer there loses its lock.
 */
export function adapted(
  saved: Saved,
  refits: string[],
  lock: (only: number) => number | undefined,
) {
  const then = saved.refits.map(([id]) => id),
    same = then.join() === refits.join(),
    way = (setup: number) => 31 - Math.clz32(setup),
    turn = (way: number, from: string[], to: string[]) =>
      from.reduce((sum, id, i) => {
        const k = to.indexOf(id);
        return (way >> i) & 1 && k >= 0 ? sum | (1 << k) : sum;
      }, 0),
    setup = (setup: number) => (same ? setup : 1 << turn(way(setup), then, refits)),
    mask = (mask: number) => {
      if (same) return mask;
      let now = 0;
      for (let i = 0; i < 8; i++) now |= ((mask >> turn(i, refits, then)) & 1) << i;
      return now;
    };
  const numbers = new Map([...saved.locks.keys()].map((only) => [only, lock(only)])),
    moved = [...numbers].some(([then, now]) => then !== now);
  const own = (only?: number) => (only === undefined ? undefined : numbers.get(only)),
    surface = (s: SurfaceState): SurfaceState => ({
      setup: setup(s.setup),
      visibleIn: mask(s.visibleIn),
      mountedIn: mask(s.mountedIn),
    }),
    place = (p: Placement): Placement => ({
      ...p,
      surface: surface(p.surface),
      group: own(p.group),
    });
  const decals = new Map<SavedDecal, SavedDecal>();
  function turned(d: SavedDecal) {
    if (!decals.has(d))
      decals.set(d, {
        ...d,
        only: own(d.only),
        placement: d.placement && place(d.placement),
        pair: d.pair && { ...d.pair, opposite: place(d.pair.opposite) },
      });
    return decals.get(d)!;
  }
  const actions = saved.actions.map((action): SavedAction => {
    if ('decals' in action) return { ...action, decals: action.decals.map(turned) };
    if (same && !moved) return action;
    for (const dab of action.dabs) {
      dab.setup = setup(dab.setup);
      dab.only = own(dab.only);
    }
    // What was only meant for a wheel that is gone would colour whatever lies around it.
    const dabs = action.dabs.filter(({ alone, only }) => !alone || only !== undefined);
    return { ...action, dabs, surface: surface(action.surface) };
  });
  return {
    actions,
    /** Whether the strokes can be kept as they were read. */
    same: same && !moved,
    /** Locks that nothing on the vehicle answers to any more. */
    lost: [...numbers.values()].filter((now) => now === undefined).length,
  };
}

const joined = (pieces: Uint8Array[]) => {
  const all = new Uint8Array(pieces.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const piece of pieces) {
    all.set(piece, at);
    at += piece.length;
  }
  return all;
};
/** The painting as one file. Fonts belong to somebody and are large; their texts lie in it as pictures. */
export function projectFile({ head, strokes, pictures }: Packed) {
  const sizes = JSON.stringify([strokes, pictures].map((all) => all.map(({ length }) => length)));
  return zipSync(
    {
      'project.json': strToU8(head),
      'sizes.json': strToU8(sizes),
      strokes: joined(strokes),
      // Compressed already.
      pictures: [joined(pictures), { level: 0 }],
    },
    // The same painting always gives the same file.
    { level: 9, mtime: new Date(2026, 0, 1) },
  );
}
const NAMES: Record<string, number> = {
  'project.json': MOST.head,
  'sizes.json': 1e6,
  strokes: MOST.strokes,
  pictures: MOST.pictures,
};
function readFile(bytes: Uint8Array): Packed {
  let files: Record<string, Uint8Array>;
  try {
    // The sizes are those that the file claims, and no more than that is unpacked.
    files = unzipSync(bytes, {
      filter: ({ name, originalSize }) => {
        if (Object.hasOwn(NAMES, name) && originalSize > NAMES[name])
          throw wrong('工程文件太大，无法打开');
        return Object.hasOwn(NAMES, name);
      },
    });
  } catch (error) {
    throw error instanceof Error && 'said' in error ? error : broken();
  }
  if (Object.keys(NAMES).some((name) => !Object.hasOwn(files, name))) throw broken();
  let sizes: unknown;
  try {
    sizes = JSON.parse(strFromU8(files['sizes.json']));
  } catch {
    throw broken();
  }
  const [strokes, pictures] = ['strokes', 'pictures'].map((name, i) => {
    let at = 0;
    const all = files[name],
      pieces = list(list(sizes, 2)[i], i ? MOST.images : MOST.actions).map((size) => {
        // Copies: the browser stores the whole array that a view belongs to.
        const piece = all.slice(at, (at += integer(size, 0, all.length)));
        return piece;
      });
    if (at !== all.length) throw broken();
    return pieces;
  });
  // Without a file for them, texts keep their picture until somebody changes them.
  let head = strFromU8(files['project.json']);
  try {
    const json = fields(JSON.parse(head));
    json.fonts = list(json.fonts, 200).map((font) => ({ ...fields(font), file: undefined }));
    head = JSON.stringify(json);
  } catch {
    throw broken();
  }
  return { head, strokes, pictures, fonts: [] };
}
/** No exported skin comes near this. */
const LARGEST = 1e9;
/** Takes the painting out of a file that the user chose: an exported skin, or that alone. */
export async function projectIn(source: Blob): Promise<Uint8Array<ArrayBuffer>> {
  if (source.size > LARGEST) throw wrong('文件太大，不是涂装工坊导出的 ZIP');
  const bytes = new Uint8Array(await source.arrayBuffer());
  let inside: Uint8Array<ArrayBuffer> | undefined,
    alone = false,
    skin = false;
  try {
    let found = false;
    [inside] = Object.values(
      unzipSync(bytes, {
        filter: ({ name, originalSize }) => {
          skin ||= name.endsWith('.blk');
          alone ||= name === 'project.json';
          if (found || !name.endsWith(ENDING) || originalSize > MOST.pictures) return false;
          return (found = true);
        },
      }),
    );
  } catch {
    throw wrong('这个文件打不开：不是 ZIP，或者已经损坏');
  }
  // The painting itself, taken out of its skin.
  if (alone) inside = bytes;
  if (!inside)
    throw wrong(
      skin
        ? '这个 ZIP 里没有工程文件（旧版导出的，或不是在涂装工坊画的），不能继续编辑'
        : '这不是涂装工坊导出的 ZIP',
    );
  return inside;
}
export const openProject = async (source: Blob): Promise<Saved> =>
  unpack(readFile(await projectIn(source)));

/** The kind and the size of a picture, from its first bytes: nothing else is ever handed to the browser. */
export function pictureHead(bytes: Uint8Array) {
  if (bytes.length < 30) return;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    name = (at: number) => strFromU8(bytes.subarray(at, at + 4), true);
  if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a)
    return { type: 'image/png', width: view.getUint32(16), height: view.getUint32(20) };
  if (name(0) !== 'RIFF' || name(8) !== 'WEBP') return;
  const type = 'image/webp',
    kind = name(12);
  if (kind === 'VP8L') {
    const bits = view.getUint32(21, true);
    return { type, width: (bits & 16383) + 1, height: ((bits >>> 14) & 16383) + 1 };
  }
  if (kind === 'VP8X')
    return {
      type,
      width: (view.getUint32(24, true) & 0xffffff) + 1,
      height: (view.getUint32(26, true) >>> 8) + 1,
    };
}
