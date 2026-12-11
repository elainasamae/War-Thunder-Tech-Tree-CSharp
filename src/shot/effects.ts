// Timeline of what follows a hit, for the slow-motion replay on the page. Pure data (seconds from the
// moment the shot is fired), so it can be checked without a renderer.
import type { TankModel, Vec3 } from './model';
import { moduleRange, type Segment, type ShotResult } from './sim';

export type TrackKind = Segment['kind'] | 'spark';
export interface Track { from: Vec3; to: Vec3; kind: TrackKind; start: number; end: number }
export interface Burst { center: Vec3; radius: number; start: number; duration: number; kind: 'flash' | 'era' | 'explosion' | 'fireball' | 'pressure' }
export interface Timeline {
  /** When the shell reaches the armour. */
  hitAt: number;
  /** When everything has played out (fires keep burning after). */
  end: number;
  tracks: Track[];
  bursts: Burst[];
  /** Module id → when its damage shows (the first fragment or blast reaching it). */
  arrivals: Record<string, number>;
  fires: { id: string; center: Vec3; at: number }[];
  /** Ammunition detonation shakes the vehicle from this moment. */
  shakeAt?: number;
  /** The reactive armour block that went off (hidden from then on), where, and how far it turned the rod. */
  era?: { part: string; at: number; point: Vec3; value: number; deflection?: number };
}

// Slow motion: metres per second of the replay, not of the real projectile.
const SPEED: Record<TrackKind, number> = { shell: 14, ricochet: 5, penetrator: 3.2, jet: 4.5, spall: 2.2, fragment: 2, spark: 1.4, aim: 3.2 };
const FLIGHT = 0.6;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const length = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const near = (a: Vec3, b: Vec3, d: number) => length(sub(a, b)) < d;
/** Repeatable jitter in [0, 1) so a replay looks the same each time. */
const jitter = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export function buildTimeline(result: ShotResult, model: TankModel): Timeline {
  const tracks: Track[] = [], bursts: Burst[] = [], arrivals: Record<string, number> = {}, fires: Timeline['fires'] = [];
  // The approach covers the last few metres; its duration is fixed so long shots do not drag. After a
  // reactive armour block the (possibly deflected) rod is followed slowly to the main armour.
  const shells = result.segments.filter((s) => s.kind === 'shell');
  const shell = shells[0];
  let hitAt = 0;
  shells.forEach((segment, i) => {
    const start = hitAt;
    hitAt = i === 0 ? FLIGHT : start + Math.max(0.12, length(sub(segment.to, segment.from)) / 1.2);
    tracks.push({ ...segment, kind: 'shell', start, end: hitAt });
  });
  const hit = result.hit;
  let era: Timeline['era'];
  if (hit?.era?.point && shells.length > 1) {
    const at = tracks[0].end;
    bursts.push({ center: hit.era.point, radius: 0.55, start: at, duration: 0.4, kind: 'era' });
    if (hit.era.part) era = { part: hit.era.part, at, point: hit.era.point, value: hit.era.value, deflection: hit.era.deflection };
  }
  if (!hit) return { hitAt, end: hitAt, tracks, bursts, arrivals, fires, era };

  bursts.push({ center: hit.point, radius: result.outcome === 'pen' ? 0.45 : 0.3, start: hitAt, duration: 0.3, kind: 'flash' });
  if (result.outcome !== 'pen') {
    // Sparks thrown back off the plate.
    const back = shell ? sub(shell.from, shell.to) : ([1, 0, 0] as Vec3), n = length(back) || 1;
    for (let i = 0; i < 14; i++) {
      const d: Vec3 = [back[0] / n + (jitter(i) - 0.5) * 1.6, back[1] / n + (jitter(i + 40) - 0.5) * 1.6, back[2] / n + (jitter(i + 80) - 0.5) * 1.6];
      const reach = 0.2 + jitter(i + 120) * 0.45, m = length(d) || 1;
      const to: Vec3 = [hit.point[0] + (d[0] / m) * reach, hit.point[1] + (d[1] / m) * reach, hit.point[2] + (d[2] / m) * reach];
      tracks.push({ from: hit.point, to, kind: 'spark', start: hitAt, end: hitAt + reach / SPEED.spark });
    }
  }

  // Interior paths start at the hit; fragments of a burst start when the burst goes off.
  const explosionAt = result.explosions.map((e) => {
    const carrier = result.segments.find((s) => s.kind === 'penetrator' && near(s.to, e.center, 0.06));
    return carrier ? hitAt + length(sub(carrier.to, carrier.from)) / SPEED.penetrator : hitAt;
  });
  result.segments.forEach((segment, i) => {
    if (segment.kind === 'shell') return;
    let start = segment.kind === 'aim' ? era?.at ?? hitAt : hitAt;
    if (segment.kind === 'fragment') {
      const k = result.explosions.findIndex((e) => near(segment.from, e.center, 0.06));
      start = k >= 0 ? explosionAt[k] : hitAt;
    }
    // Spall breaks off the back of the armour once the round has crossed it.
    if (segment.kind === 'spall') start += length(sub(segment.from, hit.point)) / SPEED.penetrator + jitter(i) * 0.12;
    const speed = SPEED[segment.kind] * (segment.kind === 'spall' || segment.kind === 'fragment' ? 0.8 + jitter(i + 7) * 0.4 : 1);
    tracks.push({ from: segment.from, to: segment.to, kind: segment.kind, start, end: start + length(sub(segment.to, segment.from)) / speed });
  });
  result.explosions.forEach((e, k) => bursts.push({ center: e.center, radius: e.radius, start: explosionAt[k], duration: 0.3, kind: 'explosion' }));
  // Overpressure: the shock wave's full-damage sphere, swelling with the blast.
  for (const p of result.pressure ?? []) {
    const k = result.explosions.findIndex((e) => near(e.center, p.center, 0.01));
    bursts.push({ center: p.center, radius: p.radius, start: k >= 0 ? explosionAt[k] : hitAt, duration: 0.5, kind: 'pressure' });
  }

  // A module shows its damage when the first path that ends at or crosses it gets there.
  for (const module of model.modules) {
    const state = result.modules[module.id];
    if (!state || (state.state === 'ok' && !state.fire && !state.detonated)) continue;
    let at = Infinity;
    for (const track of tracks) {
      if (track.kind === 'shell' || track.kind === 'spark' || track.kind === 'ricochet' || track.kind === 'aim') continue;
      const span = sub(track.to, track.from), len = length(span);
      if (len < 1e-6) continue;
      const range = moduleRange(track.from, [span[0] / len, span[1] / len, span[2] / len], module);
      if (range && range[0] <= len + 0.02) at = Math.min(at, track.start + (Math.min(range[0], len) / len) * (track.end - track.start));
    }
    result.explosions.forEach((e, k) => {
      const c: Vec3 = [0, 1, 2].map((a) => Math.min(Math.max(e.center[a], module.min[a]), module.max[a])) as Vec3;
      if (near(c, e.center, e.radius)) at = Math.min(at, explosionAt[k] + 0.3 * (length(sub(c, e.center)) / e.radius));
    });
    arrivals[module.id] = at;
  }
  const pathsEnd = Math.max(hitAt + 0.3, ...tracks.map((t) => t.end));
  for (const id of Object.keys(arrivals)) if (!Number.isFinite(arrivals[id])) arrivals[id] = pathsEnd;

  // Racks that cook off go up just after the fragment that set them off; fuel and engines catch fire.
  let shakeAt: number | undefined;
  for (const module of model.modules) {
    const state = result.modules[module.id];
    if (!state) continue;
    const center: Vec3 = [0, 1, 2].map((a) => (module.min[a] + module.max[a]) / 2) as Vec3;
    if (state.detonated) {
      const at = arrivals[module.id] + 0.15;
      bursts.push({ center, radius: 1.8, start: at, duration: 0.7, kind: 'fireball' });
      shakeAt = Math.min(shakeAt ?? Infinity, at);
    }
    if (state.fire) fires.push({ id: module.id, center, at: arrivals[module.id] + 0.1 });
  }
  const end = Math.max(pathsEnd, ...bursts.map((b) => b.start + b.duration), ...fires.map((f) => f.at));
  return { hitAt, end, tracks, bursts, arrivals, fires, shakeAt, era };
}
