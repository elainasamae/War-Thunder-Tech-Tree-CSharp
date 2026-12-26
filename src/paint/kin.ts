import * as T from 'three';
import type { Surface } from './brush';
import type { Block, findParts } from './parts';

/** Another wheel of the same kind, and how a place on the first one is found there. */
export type Kin = {
  id: number;
  way: T.Matrix4;
  /** The share of its texture that is the first one's. Where that is all, it takes every colour by itself. */
  shares: number;
};

/** Below this share of agreement two wheels do not tell how one is turned against the other. */
const AGREE = 0.9;
/** A wheel at another height is an idler or a sprocket, unless it shares this much: then it is a spare one. */
const SPARE = 0.25;

/**
 * Finds the wheels of one kind. The game often gives them different textures, such as one tyre for the first and third
 * axle and another for the rest, so that their texture alone does not say which wheels go together.
 */
export function kinOf(
  surface: Pick<Surface, 'places' | 'texels' | 'partOf' | 'width'>,
  { group, block, core }: ReturnType<typeof findParts>,
) {
  const { places: P, texels: U, partOf } = surface;
  const wide = ({ min, max }: Block, k: number) => max[k] - min[k],
    round = (id: number) => !!block(id).disc && wide(block(id), 0) > 0.25;
  const wheels = [...new Set(group)].filter(round),
    known = new Map<number, Kin[]>();
  const middle = (id: number) => core(id).min.map((v, k) => (v + core(id).max[k]) / 2);
  const alike = (a: number, b: number) =>
    [0, 1, 2].every((k) => {
      const size = wide(core(a), k);
      return Math.abs(size - wide(core(b), k)) <= 0.02 + size * (k < 2 ? 0.04 : 0.15);
    });
  let members: Map<number, number[]> | undefined;
  /** The wheel's triangles by their place in its textures; those that lie on one spot have no entry of their own. */
  function spots(wheel: number) {
    if (!members) {
      members = new Map(wheels.map((id) => [id, []]));
      group.forEach((id, i) => {
        if (partOf[i] >= 0) members!.get(id)?.push(i);
      });
    }
    const found = new Map<number, number | undefined>();
    for (const i of members.get(wheel)!) {
      const size = surface.width(i),
        at = (k: number) =>
          Math.round((U[i * 6 + k] + U[i * 6 + k + 2] + U[i * 6 + k + 4]) / 3) & (size - 1),
        key = (partOf[i] * size + at(1)) * size + at(0);
      found.set(key, found.has(key) ? undefined : i);
    }
    return found;
  }
  function between(from: number, to: number, own: ReturnType<typeof spots>): Kin {
    const a = middle(from),
      b = middle(to),
      others = spots(to),
      over = Math.sign(a[2]) * Math.sign(b[2]);
    // The way that lays the same spots of the texture on each other: turned about the axle, and maybe reversed.
    let shared = 0,
      best = { reversed: over < 0, turn: 0, agree: AGREE };
    const sums = [true, false].map((reversed) => ({ reversed, x: 0, y: 0, all: 0 }));
    for (const [key, i] of own) {
      if (!others.has(key)) continue;
      shared++;
      const j = others.get(key);
      if (i === undefined || j === undefined) continue;
      const mean = (id: number, k: number) =>
          (P[id * 9 + k] + P[id * 9 + 3 + k] + P[id * 9 + 6 + k]) / 3,
        x = mean(j, 0) - b[0],
        y = mean(j, 1) - b[1],
        v = mean(i, 1) - a[1];
      for (const sum of sums) {
        const u = (mean(i, 0) - a[0]) * (sum.reversed ? -1 : 1);
        sum.x += x * u + y * v;
        sum.y += y * u - x * v;
        sum.all += Math.hypot(x, y) * Math.hypot(u, v);
      }
    }
    for (const { reversed, x, y, all } of sums)
      if (all && Math.hypot(x, y) / all > best.agree)
        best = { reversed, turn: Math.atan2(y, x), agree: Math.hypot(x, y) / all };
    const way = new T.Matrix4()
      .makeTranslation(b[0], b[1], b[2])
      .multiply(new T.Matrix4().makeRotationZ(best.turn))
      .multiply(new T.Matrix4().makeScale(best.reversed ? -1 : 1, 1, over))
      .multiply(new T.Matrix4().makeTranslation(-a[0], -a[1], -a[2]));
    return { id: to, way, shares: shared / own.size };
  }
  let kinds: Map<number, number> | undefined;
  /** Numbers the wheels by their kind. */
  function sort() {
    kinds = new Map(wheels.map((id) => [id, id]));
    for (const a of wheels)
      for (const b of wheels) {
        const one = kinds.get(a)!,
          other = kinds.get(b)!;
        if (one === other || !alike(a, b)) continue;
        if (Math.abs(middle(a)[1] - middle(b)[1]) >= 0.2 && between(a, b, spots(a)).shares <= SPARE)
          continue;
        for (const [id, kind] of kinds) if (kind === other) kinds.set(id, one);
      }
    return kinds;
  }
  return {
    /** The other wheels like this one. */
    of(id: number) {
      let found = known.get(id);
      if (!found) {
        const all = kinds ?? sort(),
          own = spots(id);
        found = wheels
          .filter((other) => other !== id && all.get(other) === all.get(id))
          .map((to) => between(id, to, own));
        known.set(id, found);
      }
      return found;
    },
    /** The wheels that a brush may reach on its way, on the side that it looks at. */
    near(from: T.Vector3, to: T.Vector3, normal: T.Vector3, radius: number) {
      const way = new T.Line3(from, to);
      return wheels.filter((id) => {
        const [x, y, z] = middle(id),
          axle = new T.Vector3(x, y, z);
        if (Math.sign(z) !== Math.sign(to.z) || normal.z * z < 0) return false;
        const { x: atX, y: atY } = way.closestPointToPoint(axle, true, new T.Vector3());
        return Math.hypot(atX - x, atY - y) < wide(core(id), 0) / 2 + radius;
      });
    },
  };
}
