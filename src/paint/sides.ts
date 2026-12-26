import * as T from 'three';
import type { Part } from './skin';
import type { Dab } from './brush';

/** A place on the vehicle's surface; `kind` as in coverage.ts. */
export type Place = {
  point: T.Vector3;
  normal: T.Vector3;
  part: Part;
  kind: string;
  group?: number;
};
export type Find = (
  near: T.Vector3,
  normal: T.Vector3,
  reach: number,
  setup: number,
) => Place | undefined;

/** Roofs and fronts have no other side to read a text from. */
export const isSide = (normal: T.Vector3) => Math.abs(normal.z) >= 0.35;

const UP = new T.Vector3(0, 1, 0);
/** The direction a text runs in on the other side, so that it reads there as it does here. */
export function turned(right: T.Vector3, normal: T.Vector3, other: T.Vector3) {
  const level = (n: T.Vector3) => new T.Vector3().crossVectors(UP, n).normalize();
  const here = level(normal),
    there = level(other);
  const along = right.dot(here),
    rise = right.dot(new T.Vector3().crossVectors(normal, here));
  return new T.Vector3()
    .addScaledVector(there, along)
    .addScaledVector(new T.Vector3().crossVectors(other, there), rise)
    .normalize();
}

/** How far a stroke extends along one side of the vehicle, in metres. */
export type Extent = {
  left: number;
  right: number;
  low: number;
  high: number;
  side: number;
  /** Roofs, wings and fronts, whose heights here are the ways from the middle of the vehicle. */
  top: boolean;
  erase: boolean;
  /** The part that it was locked to; both sides' counterparts have one number here. */
  lock?: number;
};
/**
 * The middle about which each stroke turns to the other side. Strokes close to each other are one drawing and share it, so
 * that a written word keeps the order of its letters; the drawing then stands at the same place of both sides. Once
 * somebody has gone on with it from the other side its middle stays, for nothing drawn may move under the pointer. What
 * is locked to a part never joins its neighbour's drawing, or two wheels would swap their colours over there.
 */
export function middles(strokes: Extent[]) {
  type Drawing = Extent & { middle: number; fixed: boolean };
  const drawings: Drawing[] = [];
  return strokes
    .map((stroke) => {
      for (const drawing of [...drawings].reverse()) {
        if (drawing.lock !== stroke.lock || drawing.top !== stroke.top) continue;
        const same = stroke.side === drawing.side,
          left = same ? stroke.left : 2 * drawing.middle - stroke.right,
          right = same ? stroke.right : 2 * drawing.middle - stroke.left,
          room = Math.max(0.3, (drawing.high - drawing.low) * 0.6);
        if (
          left > drawing.right + room ||
          right < drawing.left - room ||
          stroke.low > drawing.high + room ||
          stroke.high < drawing.low - room
        )
          continue;
        if (!same) drawing.fixed = true;
        if (!stroke.erase) {
          drawing.left = Math.min(drawing.left, left);
          drawing.right = Math.max(drawing.right, right);
          drawing.low = Math.min(drawing.low, stroke.low);
          drawing.high = Math.max(drawing.high, stroke.high);
          if (!drawing.fixed) drawing.middle = (drawing.left + drawing.right) / 2;
        }
        return drawing;
      }
      const drawing = { ...stroke, middle: (stroke.left + stroke.right) / 2, fixed: false };
      drawings.push(drawing);
      return drawing;
    })
    .map((drawing) => drawing.middle);
}
export function extent(path: Dab[], erase: boolean): Extent {
  const all = { left: Infinity, right: -Infinity, low: Infinity, high: -Infinity },
    top = path.filter(({ normal }) => !isSide(normal)).length * 2 > path.length;
  let open = false,
    away = 0;
  for (const { from, to, radius, loose } of path) {
    // Where the brush was led past the vehicle there is no drawing.
    for (const { x, y, z } of [...(open ? [] : [from]), ...(loose ? [] : [to])]) {
      const high = top ? Math.abs(z) : y;
      all.left = Math.min(all.left, x - radius);
      all.right = Math.max(all.right, x + radius);
      all.low = Math.min(all.low, high - radius);
      all.high = Math.max(all.high, high + radius);
      away += z;
    }
    open = !!loose;
  }
  return { ...all, side: Math.sign(top ? away : path[0].normal.z), top, erase };
}

/** Metres by which the two sides may differ at a place of a stroke. */
const SAME = 0.6;

/** `look`: the first surface that a ray meets; with it a stroke is repeated as it looks from the other side. */
export function otherSide(find: Find, look?: (ray: T.Ray, setup: number) => Place | undefined) {
  /** The same place on the other side. */
  const beyond = (point: T.Vector3, normal: T.Vector3, setup: number) =>
    find(
      new T.Vector3(point.x, point.y, -point.z),
      new T.Vector3(normal.x, normal.y, -normal.z),
      0.3,
      setup,
    );
  /** The same place on the other side, if that has a texture of its own. */
  function twin(point: T.Vector3, normal: T.Vector3, setup: number) {
    const place = beyond(point, normal, setup);
    return place?.kind === 'single' ? place : undefined;
  }
  /** What most of a field uses, such as the one below a decal; a rivet in its middle does not decide. */
  function mostly(
    { point, normal }: Pick<Place, 'point' | 'normal'>,
    right: T.Vector3,
    [width, height]: number[],
    setup: number,
  ) {
    const up = new T.Vector3().crossVectors(normal, right),
      count = new Map<string, number>();
    for (let i = -3; i <= 3; i++)
      for (let j = -2; j <= 2; j++) {
        const place = find(
          point
            .clone()
            .addScaledVector(right, (i / 7) * width)
            .addScaledVector(up, (j / 5) * height),
          normal,
          0.12,
          setup,
        );
        if (place) count.set(place.kind, (count.get(place.kind) ?? 0) + 1);
      }
    return [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  }
  /**
   * A stroke as it goes over the other side, turned about the vertical line through its middle, so that a word can be read
   * there too, or reflected, so that every place answers to the one just across.
   */
  function across(
    path: Dab[],
    middle: number,
    /** The part of the other side that belongs to a locked one, where that is known. */
    counterpart?: (part: number) => number | undefined,
    reflected = false,
  ): Dab[] {
    const opposite = (p: T.Vector3) => new T.Vector3(reflected ? p.x : 2 * middle - p.x, p.y, -p.z);
    const turn = (p: T.Vector3, { normal: n, eye, setup }: Dab) => {
      const at = opposite(p);
      if (!eye || !look)
        return find(at, new T.Vector3(reflected ? n.x : -n.x, n.y, -n.z), 0.35, setup);
      // What somebody sees there who stands as the painter does here.
      const from = opposite(eye),
        place = look(new T.Ray(from, at.clone().sub(from).normalize()), setup);
      return place && place.point.distanceTo(at) < SAME ? place : undefined;
    };
    const out: Dab[] = [];
    let last:
      | { here: T.Vector3; there: T.Vector3; normal: T.Vector3; group: number | undefined }
      | undefined;
    for (const dab of path) {
      const found = dab.loose ? undefined : turn(dab.to, dab),
        free = found?.kind === 'single';
      // The brush goes on beside a place that takes no colour of its own, if it has begun.
      const target = free
        ? found
        : last && dab.eye && { ...last, point: found?.point ?? opposite(dab.to) };
      if (!target) {
        last = undefined;
        continue;
      }
      const start = last?.here.equals(dab.from) ? last.there : turn(dab.from, dab)?.point,
        joined =
          start &&
          (dab.eye || start.distanceTo(target.point) < dab.from.distanceTo(dab.to) * 2 + 0.05);
      out.push({
        ...dab,
        from: joined ? start : target.point,
        to: target.point,
        met: dab.met?.flatMap((p) => turn(p, dab)?.point ?? []),
        loose: !free,
        normal: target.normal,
        eye: dab.eye && opposite(dab.eye),
        // A locked wheel has its own counterpart.
        only:
          dab.only === undefined || dab.only < 0
            ? dab.only
            : (counterpart?.(dab.only) ?? target.group),
      });
      last = {
        here: dab.to,
        there: target.point,
        normal: target.normal,
        group: target.group,
      };
    }
    return out;
  }
  /** The nearest place towards the front (+x) or the rear where both sides have a texture of their own. */
  function nearest(point: T.Vector3, normal: T.Vector3, setup: number) {
    const ways = [1, -1].map((toward) => ({ toward, z: point.z, normal }));
    for (let metres = 0.1; metres < 5; metres += 0.1)
      for (const way of ways)
        for (const higher of [0, -0.15, 0.15, -0.3]) {
          const place = find(
            new T.Vector3(point.x + way.toward * metres, point.y + higher, way.z),
            way.normal,
            0.35,
            setup,
          );
          if (!place || !isSide(place.normal)) continue;
          if (!higher) {
            way.z = place.point.z;
            way.normal = place.normal;
          }
          if (place.kind === 'single' && twin(place.point, place.normal, setup))
            return { toward: way.toward, metres };
        }
  }
  return { beyond, twin, mostly, across, nearest };
}
