import {
  aerodynamicForces,
  advanceAttitude,
  trimDirection,
  unit,
  type Attitude,
} from './aerodynamics';

export interface MotorStage {
  start: number;
  duration: number;
  force: number;
  massStart: number;
  massEnd: number;
  /** The datamine propulsion block (propulsion0, propulsion1 …) this stage belongs to. */
  propulsion?: number;
}
/** When a later propulsion (a second pulse) may light: guidance.propulsionAutopilot.propulsionN. */
export interface IgnitionConditions {
  startTimeMin?: number;
  velocityMin?: number;
  timeToHitMin?: number;
  targetClosureRateMin?: number;
}
export interface Rocket {
  motorStages?: MotorStage[];
  mass: number;
  caliber: number;
  length?: number;
  wingAreaMult?: number;
  finsAoaHor?: number;
  finsAoaVer?: number;
  distFromCmToStab?: number;
  thrustVectoringAngle?: number;
  CxK?: number;
  /** Thrust multiplier by outside pressure: [pressure Pa, multiplier, …], linear in pressure. */
  extPressureToThrustMult?: number[];
  force: number;
  force1?: number;
  force2?: number;
  force3?: number;
  timeFire: number;
  timeFire1?: number;
  timeFire2?: number;
  timeFire3?: number;
  massEnd?: number;
  massEnd1?: number;
  massEnd2?: number;
  massEnd3?: number;
  fireDelay?: number;
  startSpeed?: number;
  timeLife: number;
  maxDistance?: number;
  /** Proximity fuse: detonation radius (m), arming time (s) and arming distance (m). */
  proximityFuse?: { radius?: number; timeOut?: number; armDistance?: number };
  loadFactorMax?: number;
  guidanceType?: string;
  controlSensitivity?: number;
  guidance?: {
    guidanceAutopilot?: Autopilot;
    /** Newer game data name for the same block (with gain schedules and AoA limits). */
    selfHomingAutopilot?: Autopilot;
    propulsionAutopilot?: Record<string, IgnitionConditions & Record<string, unknown>>;
    radarSeeker?: {
      active?: boolean;
      semiActive?: boolean;
      angleMax?: number;
      lockAngleMax?: number;
      receiver?: { range?: number };
    };
    lockDistance?: number;
    inertialNavigation?: boolean;
    /** Largest angle off the target's bearing the game allows at launch: one value, or [horizontal, vertical]. */
    launchAngleMax?: number | number[];
    inertialGuidance?: { datalink?: boolean };
    irSeeker?: unknown;
    opticalSeeker?: { targetSignatureType?: string; lockAngleMax?: number; angleMax?: number };
    laserSeeker?: unknown;
  };
}
export interface Autopilot {
  reqAccelMax?: number;
  propNavMult?: number;
  timeOut?: number;
  loftEnabled?: boolean;
  loftElevation?: number;
  loftTargetElevation?: number;
  loftAngleToAccelMult?: number;
  loftTargetOmegaMax?: number;
  limitAoa?: boolean;
  aoaMax?: number;
  /** timeToHitToGainN / timeToGainN: [time to hit or flight time s, gain]. */
  [schedule: string]: unknown;
}
/** A gain schedule of the autopilot (`timeToHitToGain` or `timeToGain` points), linear between points. */
export function gainSchedule(ap: Autopilot | undefined, prefix: string, x: number) {
  const points: [number, number][] = [];
  for (let i = 0; ap && Array.isArray(ap[prefix + i]); i++) points.push(ap[prefix + i] as [number, number]);
  if (!points.length) return 1;
  points.sort((a, b) => a[0] - b[0]);
  if (!(x > points[0][0])) return x === Infinity ? points[points.length - 1][1] : points[0][1];
  if (x >= points[points.length - 1][0]) return points[points.length - 1][1];
  for (let i = 1; i < points.length; i++)
    if (x <= points[i][0]) {
      const [a, fa] = points[i - 1], [b, fb] = points[i];
      return fa + ((fb - fa) * (x - a)) / (b - a);
    }
  return 1;
}
export type MissileCategory = 'air-to-ground' | 'air-to-air' | 'surface-to-air';
export interface Missile {
  category?: MissileCategory;
  id: string;
  name: string;
  nameZh?: string;
  nameEn?: string;
  nameSource?: string;
  propulsionApproximation?: 'nominal-full-flow';
  file: string;
  source: string;
  rocket: Rocket;
}
export interface Dataset {
  repository: string;
  commit: string;
  version: string;
  sourceDate: string;
  skipped?: { file: string; reason: string }[];
  missiles: Missile[];
}
export interface Conditions {
  launchAltitude: number;
  launchSpeed: number;
  launchAngle: number;
  targetAltitude: number;
  distance: number;
  targetSpeed: number;
  targetCourse: number;
  /** Horizontal launch direction off the line to the target, degrees toward +Z (0 = straight at it). */
  launchHeading?: number;
}
export interface Sample {
  t: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  speed: number;
  mach: number;
  thrust: number;
  mass: number;
  g: number;
  distance: number;
  flightPathAngle: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  bodyX: number;
  bodyY: number;
  bodyZ: number;
  angleOfAttack: number;
  sideslipAngle: number;
  totalAngleOfAttack: number;
  bodyPitch: number;
  drag: number;
  lift: number;
}
export type Outcome = 'hit' | 'lockLost' | 'miss';
/** From time `t` on, the guidance is in this state (惯性导航 + 数据链, 主动雷达锁定, 脱锁 …). */
export interface LockPhase {
  t: number;
  label: string;
}
export interface Flight {
  missile: Missile;
  samples: Sample[];
  /** What happened, in words: 命中 / 脱锁 / 未命中 and why. */
  reason: string;
  outcome?: Outcome;
  closest: number;
  peakSpeed: number;
  peakAltitude: number;
  /** Guidance states in time order; the first starts at 0. */
  lockPhases: LockPhase[];
  /** When each conditional propulsion (second pulse …) lit, by propulsion number; absent = never lit. */
  ignitions: Record<number, number>;
}
/** The guidance state at playback time `t`. */
export function lockAt(flight: Flight, t: number) {
  let label = flight.lockPhases[0]?.label ?? '';
  for (const phase of flight.lockPhases) if (phase.t <= t) label = phase.label;
  return label;
}
export const DEFAULTS: Conditions = {
  launchAltitude: 7000,
  launchSpeed: 1200,
  launchAngle: 0,
  targetAltitude: 4000,
  distance: 20000,
  targetSpeed: 900,
  targetCourse: 180,
};
export const GROUND_DEFAULTS: Conditions = {
  ...DEFAULTS,
  launchAltitude: 5000,
  launchSpeed: 900,
  targetAltitude: 0,
  distance: 8000,
  targetSpeed: 0,
  targetCourse: 0,
};
export const SURFACE_DEFAULTS: Conditions = {
  ...DEFAULTS,
  launchAltitude: 0,
  launchSpeed: 0,
  launchAngle: 45,
  targetAltitude: 3000,
  distance: 10000,
  targetCourse: 90,
};
export function missileName(m: Missile, chinese = true) {
  if (chinese && m.nameZh) return m.nameZh;
  return m.name
    .replace(/AIM ?(\d+)/, 'AIM-$1')
    .replace(/AGM ?(\d+)/, 'AGM-$1')
    .replace(/^KH ?(\d+)/, 'Kh-$1')
    .replace(/^AKD ?(\d+)/, 'AKD-$1')
    .replace(/^R ?(\d+)/, 'R-$1')
    .replace(/^PL ?(\d+)/, 'PL-$1')
    .replace(/^AAM ?(\d+)/, 'AAM-$1')
    .replace('PYTON', 'PYTHON')
    .replace(/(120C) (\d)/, '$1-$2')
    .replace(/(R-77) 1/, '$1-1');
}
export function matchesMissile(m: Missile, query: string) {
  // Designations copied from the comparison list contain word joiners after hyphens.
  const normalize = (s: string) => s.toLocaleLowerCase().replace(/[\s_\-\u200b-\u200d\u2060]/g, '');
  return normalize(
    [m.name, m.nameZh, m.nameEn, m.id, missileName(m, false)].filter(Boolean).join(' '),
  ).includes(normalize(query));
}
export function guidance(m: Missile) {
  const r = m.rocket;
  const signature = r.guidance?.opticalSeeker?.targetSignatureType?.toLowerCase();
  if (r.guidance?.laserSeeker || r.guidanceType === 'laser') return '激光';
  if (signature === 'optic') return '电视';
  if (signature === 'infrared' || r.guidanceType === 'ir' || r.guidanceType === 'infrared')
    return '红外';
  if (r.guidanceType === 'optical') return m.category === 'air-to-ground' ? '光学' : '红外';
  // Current game data marks an active seeker with semiActive: false (older data: active: true).
  if (r.guidance?.radarSeeker?.active || r.guidance?.radarSeeker?.semiActive === false) return '主动雷达';
  if (r.guidanceType === 'radar')
    return m.category === 'air-to-ground' ? '雷达 / 反辐射' : '半主动雷达';
  if (r.guidanceType === 'saclos') return '半自动指令';
  if (
    r.controlSensitivity !== undefined ||
    ['command', 'radio', 'beam'].includes(r.guidanceType ?? '')
  )
    return '指令';
  return '其他';
}
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
export function atmosphere(height: number) {
  const h = clamp(height, 0, 25000);
  const temperature = h <= 11000 ? 288.15 - 0.0065 * h : 216.65;
  const pressure =
    h <= 11000
      ? 101325 * (temperature / 288.15) ** 5.25588
      : 22632.06 * Math.exp((-(h - 11000) * 9.80665) / (287.05 * temperature));
  return {
    density: pressure / (287.05 * temperature),
    sound: Math.sqrt(1.4 * 287.05 * temperature),
  };
}
/** The game's thrust multiplier at the outside pressure of `air` (extPressureToThrustMult; 1 without it). */
export function thrustMultiplier(r: Rocket, air: { density: number; sound: number }) {
  const table = r.extPressureToThrustMult;
  if (!Array.isArray(table) || table.length < 4) return 1;
  const pressure = (air.density * air.sound * air.sound) / 1.4;
  const points: [number, number][] = [];
  for (let i = 0; i + 1 < table.length; i += 2) points.push([table[i], table[i + 1]]);
  points.sort((a, b) => a[0] - b[0]);
  if (pressure <= points[0][0]) return points[0][1];
  if (pressure >= points[points.length - 1][0]) return points[points.length - 1][1];
  for (let i = 1; i < points.length; i++)
    if (pressure <= points[i][0]) {
      const [a, fa] = points[i - 1], [b, fb] = points[i];
      return fa + ((fb - fa) * (pressure - a)) / (b - a);
    }
  return 1;
}
/**
 * Propulsions after the first that wait for ignition conditions (the game's dual-pulse motors): the
 * propulsionAutopilot block of that propulsion with a start time, speed, time-to-hit or closure rate.
 */
export function conditionalPropulsions(r: Rocket) {
  const result = new Map<number, IgnitionConditions>();
  const blocks = r.guidance?.propulsionAutopilot ?? {};
  for (const n of new Set((r.motorStages ?? []).map((s) => s.propulsion ?? 0))) {
    const block = blocks[`propulsion${n}`];
    if (n === 0 || !block) continue;
    const keys = ['startTimeMin', 'velocityMin', 'timeToHitMin', 'targetClosureRateMin'] as const;
    const conditions = Object.fromEntries(keys.flatMap((k) => (typeof block[k] === 'number' ? [[k, block[k]]] : [])));
    if (Object.keys(conditions).length) result.set(n, conditions);
  }
  return result;
}
/**
 * Stage start times once conditional propulsions lit at `ignitions` (seconds; missing = not lit yet,
 * Infinity). Later propulsions move with the one before them. Without `ignitions`, the nominal times.
 */
function stageStarts(r: Rocket, ignitions?: Record<number, number>) {
  const stages = r.motorStages ?? [];
  if (!ignitions) return stages.map((s) => s.start);
  const conditional = conditionalPropulsions(r);
  let shift = 0,
    group = -1;
  return stages.map((stage) => {
    const n = stage.propulsion ?? 0;
    if (n !== group) {
      group = n;
      if (conditional.has(n)) shift = n in ignitions ? ignitions[n] - stage.start : Infinity;
    }
    return stage.start + shift;
  });
}
export function motor(r: Rocket, t: number, ignitions?: Record<number, number>) {
  if (r.motorStages) {
    let mass = r.mass;
    let thrust = 0;
    const starts = stageStarts(r, ignitions);
    for (const [i, stage] of r.motorStages.entries()) {
      if (t < starts[i]) continue;
      const f = stage.duration === 0 ? 1 : Math.min(1, (t - starts[i]) / stage.duration);
      mass -= (stage.massStart - stage.massEnd) * f;
      if (f < 1) thrust += stage.force;
    }
    return { mass, thrust };
  }
  let start = r.fireDelay ?? 0,
    mass = r.mass;
  const forces = [r.force, r.force1, r.force2, r.force3];
  const times = [r.timeFire, r.timeFire1, r.timeFire2, r.timeFire3];
  const ends = [r.massEnd, r.massEnd1, r.massEnd2, r.massEnd3];
  for (let i = 0; i < 4; i++) {
    const duration = times[i] ?? 0;
    if (duration <= 0) continue;
    const end = ends[i] ?? mass;
    if (t < start) return { thrust: 0, mass };
    if (t < start + duration)
      return { thrust: forces[i] ?? 0, mass: mass + ((end - mass) * (t - start)) / duration };
    mass = end;
    start += duration;
  }
  return { thrust: 0, mass };
}
type V = [number, number, number];
const norm = (v: V) => Math.hypot(...v);
const dot = (a: V, b: V) => a.reduce((s, x, i) => s + x * b[i], 0);
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
// Original, deliberately approximate game visualizer. No Gaijin/StatShark flight code is used.
// Drag law and ideal tracking are assumptions, not extracted game algorithms.
export function simulate(missile: Missile, c: Conditions, dt = 0.02): Flight {
  if (
    Object.values(c).some((v) => typeof v === 'number' && !Number.isFinite(v)) ||
    !Number.isFinite(dt) ||
    dt <= 0
  )
    throw new Error('请输入有效的发射条件');
  const r = missile.rocket,
    a = (c.launchAngle * Math.PI) / 180,
    h = ((c.launchHeading ?? 0) * Math.PI) / 180,
    course = (c.targetCourse * Math.PI) / 180;
  const surface = missile.category === 'surface-to-air';
  const launchSpeed = c.launchSpeed / 3.6 + (surface ? Math.max(0, r.startSpeed ?? 0) : 0);
  // A stationary launcher holds a missile without an ejection velocity until ignition.
  const release =
    surface && launchSpeed === 0
      ? (r.motorStages?.find((s) => s.force > 0 && s.duration > 0)?.start ?? r.fireDelay ?? 0)
      : 0;
  // The launcher (and the missile on its rail) points along the launch direction, which may be off the
  // line of sight: guidance then turns the missile toward the target.
  const launchAxis: V = [Math.cos(a) * Math.cos(h), Math.sin(a), Math.cos(a) * Math.sin(h)];
  let p: V = [0, c.launchAltitude, 0],
    v: V = launchAxis.map((x) => x * launchSpeed) as V;
  let attitude: Attitude = {
    body: surface ? launchAxis : unit(v),
    angularVelocity: [0, 0, 0],
  };
  const tv: V = [
    (c.targetSpeed / 3.6) * Math.cos(course),
    0,
    (c.targetSpeed / 3.6) * Math.sin(course),
  ];
  const samples: Sample[] = [];
  let closest = Infinity,
    peakSpeed = 0,
    peakAltitude = c.launchAltitude,
    reason = '飞行时间耗尽',
    travel = 0;
  let stop = Math.min(r.timeLife, 600);
  if (r.timeLife > 600) reason = '达到模拟时间上限（600 s）';
  // Detonation: the proximity fuse once armed (time and distance from the data), else a direct hit.
  const fuse = r.proximityFuse;
  const hitRadius = fuse?.radius ?? 3;
  let outcome: Outcome = 'miss';
  let previous: { rel: V; p: V; target: V; t: number } | null = null;
  // Seeker field of view: a target that leaves it after being seen breaks the lock.
  const gimbal = r.guidance?.radarSeeker?.angleMax ?? r.guidance?.opticalSeeker?.angleMax;
  let seen = false,
    lockLost = false;
  // Current game data calls the block selfHomingAutopilot; older data guidanceAutopilot.
  const ap = r.guidance?.guidanceAutopilot ?? r.guidance?.selfHomingAutopilot;
  // Missiles with inertial navigation (often with a launcher datalink) can be fired off the target's
  // bearing: until the target first comes within the seeker's field of view they turn toward it at full
  // command, after which proportional navigation takes over. Others rely on proportional navigation only.
  const inertial = !!(r.guidance?.inertialNavigation || r.guidance?.inertialGuidance);
  const seekerLimit = ((r.guidance?.radarSeeker?.angleMax ?? 30) * Math.PI) / 180;
  let acquired = !inertial;
  // Loft, from the missile's own loft parameters (the game does it automatically; there is no switch):
  // the missile climbs toward loftElevation while the target is still above loftTargetElevation as seen
  // from the missile and the line of sight turns slower than loftTargetOmegaMax (deg/s); after that,
  // proportional navigation takes over for good. The pull-up is loftAngleToAccelMult m/s² per degree of
  // climb-angle error. The game's loft code is not public; this reading of the parameters is ours.
  let lofting = !!ap?.loftEnabled;
  // What the seeker is doing over time. Inertial radar missiles fly on inertial navigation (and the
  // launcher's datalink when they have one) until the target is within the receiver's range and field
  // of view; only then does the seeker lock, and only a locked seeker can lose the target.
  const kind = guidance(missile);
  const lockedLabel =
    kind === '指令' || kind === '半自动指令' ? `${kind}制导` : kind === '其他' ? '制导中' : `${kind}锁定`;
  const navLabel = r.guidance?.inertialGuidance?.datalink ? '惯性导航 + 数据链' : '惯性导航';
  const seekerRange =
    inertial && r.guidance?.radarSeeker
      ? (r.guidance.radarSeeker.receiver?.range ?? r.guidance.lockDistance ?? Infinity)
      : Infinity;
  const lockPhases: LockPhase[] = [];
  // Dual-pulse motors: a later propulsion lights once its start time has passed (and the one before it
  // has burnt out) and, when the data gives them, the missile is slower than velocityMin, the target is
  // closing slower than targetClosureRateMin or less than timeToHitMin away. The game's propulsion
  // autopilot is not public; this reading of the parameters is ours.
  const pending = [...conditionalPropulsions(r)].sort((x, y) => x[0] - y[0]);
  const ignitions: Record<number, number> = {};
  for (let t = 0; t <= stop; t += dt) {
    const target: V = [c.distance + tv[0] * t, c.targetAltitude, tv[2] * t];
    const rel: V = target.map((x, i) => x - p[i]) as V;
    const distance = norm(rel);
    const actualSpeed = norm(v);
    const speed = Math.max(actualSpeed, 1);
    const air = atmosphere(p[1]);
    const mach = actualSpeed / air.sound;
    if (pending.length) {
      const [n, when] = pending[0];
      const stages = r.motorStages!;
      const first = stages.findIndex((s) => s.propulsion === n);
      const before = stageStarts(r, ignitions);
      // The previous propulsion has to be lit and burnt out first.
      const ready = first > 0 ? Math.max(...stages.slice(0, first).map((s, i) => before[i] + s.duration)) : 0;
      if (t >= Math.max(ready, when.startTimeMin ?? 0)) {
        const rv = tv.map((x, i) => x - v[i]) as V;
        const closure = -dot(rel, rv) / Math.max(distance, 1e-9);
        const toHit = closure > 0 ? distance / closure : Infinity;
        const triggers = [
          when.velocityMin !== undefined && actualSpeed < when.velocityMin,
          when.targetClosureRateMin !== undefined && closure < when.targetClosureRateMin,
          when.timeToHitMin !== undefined && toHit < when.timeToHitMin,
        ];
        const any = when.velocityMin !== undefined || when.targetClosureRateMin !== undefined || when.timeToHitMin !== undefined;
        if (!any || triggers.some(Boolean)) {
          ignitions[n] = t;
          pending.shift();
        }
      }
    }
    const mot = motor(r, t, ignitions);
    mot.thrust *= thrustMultiplier(r, air);
    // Closest approach over the last step, not only at its ends (20 m pass at Mach 3 per step).
    let stepClosest = distance,
      k = 1;
    const last = previous;
    if (last) {
      const d = rel.map((x, i) => x - last.rel[i]) as V;
      const span = dot(d, d);
      k = span > 0 ? Math.min(1, Math.max(0, -dot(last.rel, d) / span)) : 1;
      stepClosest = norm(last.rel.map((x, i) => x + d[i] * k) as V);
    }
    previous = { rel, p, target, t };
    closest = Math.min(closest, stepClosest);
    const armed = !fuse || (t >= (fuse.timeOut ?? 0) && travel >= (fuse.armDistance ?? 0));
    const hit = stepClosest <= (armed ? hitRadius : 3);
    let off = 0;
    if (gimbal !== undefined && !lockLost) {
      off = (Math.acos(Math.min(1, Math.max(-1, dot(attitude.body, rel) / Math.max(distance, 1e-9)))) * 180) / Math.PI;
      if (off <= gimbal) {
        if (distance <= seekerRange) seen = true;
      } else if (seen && acquired && !hit) {
        lockLost = true;
        reason = closest < 100 ? `从目标旁掠过` : `脱锁：目标超出导引头视场 ±${gimbal}°`;
        // Without guidance it flies on a little; the outcome is already decided.
        stop = Math.min(stop, t + 3);
      }
    }
    const state = lockLost
      ? '脱锁'
      : gimbal === undefined || seen
        ? lockedLabel
        : inertial
          ? navLabel
          : '未锁定';
    const label = t < (ap?.timeOut ?? 0) && !lockLost ? `${state} · 制导未启动` : state;
    if (lockPhases.at(-1)?.label !== label) lockPhases.push({ t, label });
    peakSpeed = Math.max(peakSpeed, actualSpeed);
    peakAltitude = Math.max(peakAltitude, p[1]);
    let steering: V = [0, 0, 0];
    const guided = t >= (ap?.timeOut ?? 0) && distance > 1 && !lockLost;
    if (guided && !acquired) {
      const heading = unit(actualSpeed >= 1 ? v : attitude.body);
      if (Math.acos(Math.min(1, Math.max(-1, dot(heading, rel) / distance))) <= seekerLimit) acquired = true;
      else {
        // Turn toward the target: the part of the line of sight across the flight path (straight up when
        // the target is dead astern).
        let across = rel.map((x, i) => x - dot(rel, heading) * heading[i]) as V;
        if (norm(across) < 1e-6) across = [0, 1, 0];
        const max = (ap?.reqAccelMax ?? r.loadFactorMax ?? 10) * 9.80665;
        steering = unit(across).map((x) => x * max) as V;
      }
    }
    if (guided && acquired) {
      const rv = tv.map((x, i) => x - v[i]) as V;
      const omega = cross(rel, rv).map((x) => x / (distance * distance)) as V;
      const closing = Math.max(0, -dot(rel, rv) / distance);
      const turn = cross(omega, v.map((x) => x / speed) as V);
      // Gain schedules of the game data: by time to hit and by flight time (our reading of them).
      const gain = gainSchedule(ap, 'timeToHitToGain', closing > 0 ? distance / closing : Infinity) * gainSchedule(ap, 'timeToGain', t);
      steering = turn.map((x) => x * (ap?.propNavMult ?? 3) * closing * gain) as V;
      if (lofting && ap) {
        const deg = 180 / Math.PI;
        const elevation = Math.atan2(rel[1], Math.hypot(rel[0], rel[2])) * deg;
        if (elevation <= (ap.loftTargetElevation ?? 0) || norm(omega) * deg > (ap.loftTargetOmegaMax ?? Infinity))
          lofting = false;
        else {
          // Keep the sideways part of the navigation command; the climb replaces the vertical part.
          const flow = v.map((x) => x / speed) as V;
          const up = unit([-flow[1] * flow[0], 1 - flow[1] * flow[1], -flow[1] * flow[2]]);
          const climb = Math.atan2(v[1], Math.hypot(v[0], v[2])) * deg;
          const pull = (ap.loftAngleToAccelMult ?? 1) * ((ap.loftElevation ?? 0) - climb);
          const vertical = dot(steering, up);
          steering = steering.map((x, i) => x + (pull - vertical) * up[i]) as V;
        }
      }
      const max = (ap?.reqAccelMax ?? r.loadFactorMax ?? 10) * 9.80665;
      const length = norm(steering);
      if (length > max) steering = steering.map((x) => (x * max) / length) as V;
    }
    const aero = aerodynamicForces(r, v, attitude.body, air.density, air.sound);
    const flow = unit(v);
    const thrustVector = attitude.body.map((x) => x * mot.thrust) as V;
    const thrustNormal = thrustVector.map((x, i) => x - dot(thrustVector, flow) * flow[i]) as V;
    const normalG =
      norm(aero.lift.map((x, i) => x + thrustNormal[i]) as V) / Math.max(mot.mass, 1) / 9.80665;
    // Keep the termination frame even when it falls between regular chart samples.
    if (
      samples.length === 0 ||
      Math.round(t / dt) % 5 === 0 ||
      hit ||
      p[1] < 0 ||
      travel > (r.maxDistance ?? Infinity) ||
      t + dt > stop
    )
      samples.push({
        t,
        x: p[0],
        y: p[1],
        z: p[2],
        tx: target[0],
        ty: target[1],
        tz: target[2],
        speed: actualSpeed * 3.6,
        mach,
        thrust: mot.thrust,
        mass: mot.mass,
        g: normalG,
        distance,
        flightPathAngle: (Math.atan2(v[1], Math.hypot(v[0], v[2])) * 180) / Math.PI,
        velocityX: v[0],
        velocityY: v[1],
        velocityZ: v[2],
        bodyX: attitude.body[0],
        bodyY: attitude.body[1],
        bodyZ: attitude.body[2],
        angleOfAttack: aero.angleOfAttack,
        sideslipAngle: aero.sideslipAngle,
        totalAngleOfAttack: aero.totalAngleOfAttack,
        bodyPitch: aero.bodyPitch,
        drag: aero.drag,
        lift: aero.liftMagnitude,
        // A detonation between two steps is shown where it happened.
        ...(hit && last && k < 1
          ? {
              t: last.t + (t - last.t) * k,
              x: last.p[0] + (p[0] - last.p[0]) * k,
              y: last.p[1] + (p[1] - last.p[1]) * k,
              z: last.p[2] + (p[2] - last.p[2]) * k,
              tx: last.target[0] + (target[0] - last.target[0]) * k,
              ty: last.target[1] + (target[1] - last.target[1]) * k,
              tz: last.target[2] + (target[2] - last.target[2]) * k,
              distance: stepClosest,
            }
          : {}),
      });
    if (hit) {
      outcome = 'hit';
      reason = armed && fuse?.radius ? `命中：近炸引信 ${fuse.radius} m 内起爆` : '命中：直接命中';
      break;
    }
    if (p[1] < 0) {
      if (!lockLost) reason = '触地';
      break;
    }
    if (travel > (r.maxDistance ?? Infinity)) {
      if (!lockLost) reason = '达到最大射程';
      break;
    }
    if (t < release) continue;
    const acc = aero.force.map(
      (x, i) => (x + thrustVector[i]) / Math.max(mot.mass, 1) - (i === 1 ? 9.80665 : 0),
    ) as V;
    const gravity: V = [0, -9.80665, 0];
    const gravityNormal = gravity.map((x, i) => x - dot(gravity, flow) * flow[i]) as V;
    let demand = steering.map((x, i) => x - gravityNormal[i]) as V;
    const requestLimit = (ap?.reqAccelMax ?? r.loadFactorMax ?? 10) * 9.80665;
    const requested = norm(demand);
    if (requested > requestLimit) demand = demand.map((x) => (x * requestLimit) / requested) as V;
    const desired =
      guided && actualSpeed >= 1
        ? trimDirection(v, demand, mot.mass, mot.thrust, air.density, air.sound, r)
        : attitude.body;
    attitude = advanceAttitude(
      attitude,
      desired,
      v,
      r,
      mot.mass,
      mot.thrust,
      air.density,
      air.sound,
      dt,
    );
    const next = v.map((x, i) => x + acc[i] * dt) as V;
    p = p.map((x, i) => x + (v[i] + next[i]) * 0.5 * dt) as V;
    travel += actualSpeed * dt;
    v = next;
    if (
      !p.every(Number.isFinite) ||
      !v.every(Number.isFinite) ||
      !attitude.body.every(Number.isFinite)
    ) {
      reason = '数值计算停止';
      break;
    }
  }
  if (outcome !== 'hit') {
    outcome = lockLost && reason.startsWith('脱锁') ? 'lockLost' : 'miss';
    const nearest = `最近距离 ${closest < 1000 ? `${closest.toFixed(0)} m` : `${(closest / 1000).toFixed(1)} km`}`;
    reason = outcome === 'lockLost' ? `${reason}（${nearest}）` : `未命中：${reason}（${nearest}）`;
  }
  return {
    missile,
    samples,
    reason,
    outcome,
    closest,
    peakSpeed: peakSpeed * 3.6,
    peakAltitude,
    lockPhases,
    ignitions,
  };
}
