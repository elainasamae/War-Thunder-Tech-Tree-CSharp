// Experimental aim analysis of one server replay: per player, how the main gun moved relative to
// the enemies, compared with everyone else in the same battle. A high value only means the player
// behaved unlike the lobby; it is no proof of cheating. Replays carry no spotting or line of sight,
// so an enemy behind a hill counts the same as one in the open.
import type { AimTrack } from './timeline-tracks';

export type SuspicionEvent = { timeMs: number; slot: number; kind: string; targetSlot?: number };
export type IndicatorKey = 'onEnemy' | 'tracking' | 'snap' | 'shots';
export type Indicator = {
  key: IndicatorKey;
  /** The player's value (a percentage, or a rate per 10 minutes for tracking). */
  value: number;
  /** Lobby median of the same value, among players with enough data. */
  median: number;
  /** Robust z-score against the lobby; undefined with too little data. */
  z?: number;
  /** How much data the value rests on (seconds, swings or shots). */
  samples: number;
};
export type PlayerSuspicion = {
  slot: number;
  name: string;
  team: number;
  /** 0–100, from the indicators far above the lobby; undefined with too little data. */
  score?: number;
  aimSeconds: number;
  shots: number;
  indicators: Indicator[];
};

/** Names and explanations of the indicators, sent to administrators only. */
export const INDICATOR_LABELS: Record<IndicatorKey, { name: string; unit: string; help: string }> = {
  onEnemy: { name: '炮口对敌时间', unit: '%', help: '主炮指向 200 米至 3 公里内敌方载具（按车体大小判定）的时间比例。' },
  tracking: { name: '持续跟踪移动敌人', unit: ' 次/10 分钟', help: '炮口连续 5 秒以上锁定同一辆正在移动的敌人；可能对应透视（隔着掩体跟踪）。' },
  snap: { name: '甩炮直接停在敌人上', unit: '%', help: '30° 以上快速转炮中，停下时正好对准敌人的比例；可能对应自瞄（一次到位、没有修正）。' },
  shots: { name: '开火时对准敌人', unit: '%', help: '主炮每次开火（1.5 秒内连发合并）时炮口对准 100 米至 3 公里内敌人的比例。' },
};

const DEG = Math.PI / 180;
const STEP = 200;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Angular half-size of a tank at distance d, at least 0.6°. */
const tolerance = (d: number) => Math.max(0.6 * DEG, Math.atan(4 / d));
const MIN = { onEnemy: 90, tracking: 180, snap: 6, shots: 6 } as const;
/** Smallest spread used for the z-scores, so a lobby where nearly everyone has 0 does not turn 1 into an outlier. */
const FLOOR = { onEnemy: 4, tracking: 1.5, snap: 12, shots: 15 } as const;

type Life = { slot: number; vehicle: string; t: Float64Array; x: Float32Array; z: Float32Array; gun: Float32Array; ammo: Int32Array; end: number };

function lives(aims: Iterable<AimTrack>, deaths: Map<number, number[]>, excluded: (vehicle: string) => boolean): Life[] {
  const out: Life[] = [];
  const bySlot = new Map<number, AimTrack[]>();
  for (const aim of aims) if (aim.samples.length >= 10) (bySlot.get(aim.slot) ?? bySlot.set(aim.slot, []).get(aim.slot)!).push(aim);
  for (const [slot, tracks] of bySlot) {
    tracks.sort((a, b) => a.samples[0] - b.samples[0]);
    tracks.forEach((aim, i) => {
      const start = aim.samples[0];
      const next = tracks[i + 1]?.samples[0] ?? Infinity;
      // A wreck keeps reporting: the life ends at the player's next death or next vehicle.
      const death = (deaths.get(slot) ?? []).find((d) => d >= start && d <= next);
      const end = Math.min(death ?? Infinity, next, aim.samples[aim.samples.length - 5]);
      if (excluded(aim.vehicle)) return;
      const n = aim.samples.length / 5;
      const life: Life = { slot, vehicle: aim.vehicle, t: new Float64Array(n), x: new Float32Array(n), z: new Float32Array(n), gun: new Float32Array(n), ammo: new Int32Array(n), end };
      for (let k = 0; k < n; k++) {
        life.t[k] = aim.samples[k * 5];
        life.x[k] = aim.samples[k * 5 + 1];
        life.z[k] = aim.samples[k * 5 + 2];
        life.gun[k] = aim.samples[k * 5 + 3];
        life.ammo[k] = aim.samples[k * 5 + 4];
      }
      out.push(life);
    });
  }
  return out;
}

/** Index of the last sample at or before t, or -1. */
function before(life: Life, t: number) {
  let lo = 0,
    hi = life.t.length - 1;
  if (!life.t.length || life.t[0] > t) return -1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (life.t[m] <= t) lo = m;
    else hi = m - 1;
  }
  return lo;
}

/** Teams from who hit whom (attacker and victim are on opposite sides), else by starting position. */
export function inferTeams(events: SuspicionEvent[], slots: number[], start: (slot: number) => { x: number; z: number } | undefined) {
  const team = new Map<number, number>();
  const edges = events.filter((e) => ['kill', 'critical', 'severe'].includes(e.kind) && e.targetSlot !== undefined && e.targetSlot !== e.slot);
  const neighbours = new Map<number, number[]>();
  for (const e of edges) {
    (neighbours.get(e.slot) ?? neighbours.set(e.slot, []).get(e.slot)!).push(e.targetSlot!);
    (neighbours.get(e.targetSlot!) ?? neighbours.set(e.targetSlot!, []).get(e.targetSlot!)!).push(e.slot);
  }
  // The largest connected group sets sides 1 and 2; smaller groups are placed by position.
  const groups: number[][] = [];
  const seen = new Set<number>();
  for (const root of neighbours.keys()) {
    if (seen.has(root)) continue;
    const group: number[] = [];
    const side = new Map([[root, 1]]);
    const queue = [root];
    seen.add(root);
    while (queue.length) {
      const slot = queue.shift()!;
      group.push(slot);
      for (const other of neighbours.get(slot) ?? [])
        if (!seen.has(other)) {
          seen.add(other);
          side.set(other, 3 - side.get(slot)!);
          queue.push(other);
        }
    }
    groups.push(group.map((slot) => slot * 4 + side.get(slot)!));
  }
  groups.sort((a, b) => b.length - a.length);
  for (const slot of groups[0] ?? []) team.set(slot >> 2, slot & 3);
  const centre = (side: number) => {
    const points = [...team].filter(([, s]) => s === side).map(([slot]) => start(slot)).filter((p) => p !== undefined);
    return points.length ? { x: points.reduce((a, p) => a + p.x, 0) / points.length, z: points.reduce((a, p) => a + p.z, 0) / points.length } : undefined;
  };
  const c1 = centre(1),
    c2 = centre(2);
  const nearer = (slot: number) => {
    const p = start(slot);
    if (!p || !c1 || !c2) return undefined;
    return Math.hypot(p.x - c1.x, p.z - c1.z) <= Math.hypot(p.x - c2.x, p.z - c2.z) ? 1 : 2;
  };
  for (const group of groups.slice(1)) {
    // Orient the group by majority vote of its members' positions.
    let votes = 0;
    for (const packed of group) {
      const side = nearer(packed >> 2);
      if (side) votes += side === (packed & 3) ? 1 : -1;
    }
    for (const packed of group) team.set(packed >> 2, votes >= 0 ? packed & 3 : 3 - (packed & 3));
  }
  for (const slot of slots) if (!team.has(slot)) {
    const side = nearer(slot);
    if (side) team.set(slot, side);
  }
  return team;
}

type Raw = { slot: number; aimSeconds: number; onEnemy: number; tracking: number; swings: number; swingsOn: number; shots: number; shotsOn: number };

function measure(slot: number, own: Life[], enemies: Life[]): Raw {
  const raw: Raw = { slot, aimSeconds: 0, onEnemy: 0, tracking: 0, swings: 0, swingsOn: 0, shots: 0, shotsOn: 0 };
  /** The enemy the gun points closest to, relative to its angular size (200 m – 3 km by default). */
  const nearest = (t: number, x: number, z: number, gun: number, near = 200) => {
    let best: { enemy: Life; error: number; tol: number; ex: number; ez: number } | undefined;
    for (const enemy of enemies) {
      if (t > enemy.end || t < enemy.t[0]) continue;
      const k = before(enemy, t);
      if (k < 0 || t - enemy.t[k] > 3000) continue;
      const dx = enemy.x[k] - x,
        dz = enemy.z[k] - z;
      const d = Math.hypot(dx, dz);
      if (d < near || d > 3000) continue;
      const error = Math.abs(wrap(gun - Math.atan2(dz, dx)));
      const tol = tolerance(d);
      if (!best || error / tol < best.error / best.tol) best = { enemy, error, tol, ex: enemy.x[k], ez: enemy.z[k] };
    }
    return best;
  };
  for (const life of own) {
    const n = life.t.length;
    let k = 0;
    // Gun on an enemy, sampled every 0.2 s; a lock on one moving enemy for 5 s counts as tracking.
    let lock: { enemy: Life; since: number; x: number; z: number; moved: number; counted: boolean } | undefined;
    for (let t = life.t[0]; t <= life.end; t += STEP) {
      while (k + 1 < n && life.t[k + 1] <= t) k++;
      if (t - life.t[k] > 3000) {
        lock = undefined;
        continue;
      }
      const target = nearest(t, life.x[k], life.z[k], life.gun[k]);
      if (!target && !enemies.some((e) => t >= e.t[0] && t <= e.end)) continue;
      raw.aimSeconds += STEP / 1000;
      const on = target && target.error < target.tol;
      if (on) raw.onEnemy += STEP / 1000;
      if (on && lock?.enemy === target.enemy) {
        lock.moved = Math.max(lock.moved, Math.hypot(target.ex - lock.x, target.ez - lock.z));
        if (!lock.counted && t - lock.since >= 5000 && lock.moved > 15) {
          lock.counted = true;
          raw.tracking++;
        }
      } else lock = on ? { enemy: target.enemy, since: t, x: target.ex, z: target.ez, moved: 0, counted: false } : undefined;
    }
    // Large, fast turns of the gun and where they stop.
    let swing: { start: number; from: number } | undefined;
    for (let i = 1; i < n && life.t[i] <= life.end; i++) {
      const dt = (life.t[i] - life.t[i - 1]) / 1000;
      if (dt <= 0) continue;
      const speed = Math.abs(wrap(life.gun[i] - life.gun[i - 1])) / dt;
      if (speed > 20 * DEG && !swing) swing = { start: life.t[i - 1], from: life.gun[i - 1] };
      else if (swing && (speed < 4 * DEG || dt > 0.6)) {
        const turned = Math.abs(wrap(life.gun[i - 1] - swing.from));
        if (turned > 30 * DEG && life.t[i - 1] - swing.start < 3000) {
          raw.swings++;
          const target = nearest(life.t[i - 1], life.x[i - 1], life.z[i - 1], life.gun[i - 1]);
          if (target && target.error < target.tol * 1.5) raw.swingsOn++;
        }
        swing = undefined;
      }
    }
    // Main weapon shots: the round count drops; a burst within 1.5 s is one shot.
    let lastShot = -Infinity;
    for (let i = 1; i < n && life.t[i] <= life.end; i++) {
      const prev = life.ammo[i - 1],
        now = life.ammo[i];
      if (prev < 0 || now < 0 || now >= prev || prev - now > 3) continue;
      if (life.t[i] - lastShot < 1500) {
        lastShot = life.t[i];
        continue;
      }
      lastShot = life.t[i];
      raw.shots++;
      const target = nearest(life.t[i - 1], life.x[i - 1], life.z[i - 1], life.gun[i - 1], 100);
      if (target && target.error < target.tol) raw.shotsOn++;
    }
  }
  return raw;
}

function robust(values: number[], floor: number) {
  const sorted = [...values].sort((a, b) => a - b);
  const median = sorted.length ? sorted[sorted.length >> 1] : 0;
  const deviations = sorted.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
  const mad = deviations.length ? deviations[deviations.length >> 1] : 0;
  return { median, spread: Math.max(1.4826 * mad, floor) };
}

/**
 * Indicators per player. `excluded` drops vehicles whose guns are not aimed at ground targets
 * (anti-aircraft vehicles); only ground vehicles have tank sync, so aircraft never appear.
 */
export function analyseSuspicion(input: {
  aims: Iterable<AimTrack>;
  events: SuspicionEvent[];
  players: Map<number, { name: string }>;
  excluded?: (vehicle: string) => boolean;
}): PlayerSuspicion[] {
  const deaths = new Map<number, number[]>();
  for (const e of input.events) if (e.kind === 'death') (deaths.get(e.slot) ?? deaths.set(e.slot, []).get(e.slot)!).push(e.timeMs);
  const aims = [...input.aims];
  const all = lives(aims, deaths, () => false);
  const scored = lives(aims, deaths, input.excluded ?? (() => false));
  const slots = [...new Set(all.map((l) => l.slot))].filter((slot) => input.players.has(slot));
  const team = inferTeams(input.events, slots, (slot) => {
    const life = all.filter((l) => l.slot === slot).sort((a, b) => a.t[0] - b.t[0])[0];
    return life && { x: life.x[0], z: life.z[0] };
  });
  const raws = slots
    .filter((slot) => team.has(slot))
    .map((slot) => measure(slot, scored.filter((l) => l.slot === slot), all.filter((l) => team.get(l.slot) === 3 - team.get(slot)!)));
  const values = (raw: Raw): Record<IndicatorKey, { value: number; samples: number; enough: boolean }> => ({
    onEnemy: { value: (100 * raw.onEnemy) / Math.max(raw.aimSeconds, 1), samples: Math.round(raw.aimSeconds), enough: raw.aimSeconds >= MIN.onEnemy },
    tracking: { value: (raw.tracking * 600) / Math.max(raw.aimSeconds, 1), samples: Math.round(raw.aimSeconds), enough: raw.aimSeconds >= MIN.tracking },
    snap: { value: (100 * raw.swingsOn) / Math.max(raw.swings, 1), samples: raw.swings, enough: raw.swings >= MIN.snap },
    shots: { value: (100 * raw.shotsOn) / Math.max(raw.shots, 1), samples: raw.shots, enough: raw.shots >= MIN.shots },
  });
  const table = raws.map((raw) => ({ raw, v: values(raw) }));
  const keys: IndicatorKey[] = ['onEnemy', 'tracking', 'snap', 'shots'];
  const lobby = Object.fromEntries(keys.map((key) => [key, robust(table.filter((r) => r.v[key].enough).map((r) => r.v[key].value), FLOOR[key])])) as Record<IndicatorKey, { median: number; spread: number }>;
  const enoughPeers = Object.fromEntries(keys.map((key) => [key, table.filter((r) => r.v[key].enough).length >= 6])) as Record<IndicatorKey, boolean>;
  return table
    .map(({ raw, v }) => {
      const indicators = keys.map((key): Indicator => {
        const z = v[key].enough && enoughPeers[key] ? (v[key].value - lobby[key].median) / lobby[key].spread : undefined;
        return { key, value: Math.round(v[key].value * 10) / 10, median: Math.round(lobby[key].median * 10) / 10, samples: v[key].samples, ...(z === undefined ? {} : { z: Math.round(Math.max(-9, Math.min(9, z)) * 10) / 10 }) };
      });
      const rated = indicators.filter((i) => i.z !== undefined);
      // Each indicator well above the lobby (z from 1.5 to 4.5) adds up to 60 % of the remaining room.
      const score = rated.length >= 2 ? Math.round(100 * (1 - rated.reduce((left, i) => left * (1 - 0.6 * Math.min(1, Math.max(0, (i.z! - 1.5) / 3))), 1))) : undefined;
      return { slot: raw.slot, name: input.players.get(raw.slot)!.name, team: team.get(raw.slot)!, ...(score === undefined ? {} : { score }), aimSeconds: Math.round(raw.aimSeconds), shots: raw.shots, indicators };
    })
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
}
