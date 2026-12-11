import { simulate, type Missile, type Flight } from '../missiles/physics';

export type Vec3 = [number, number, number];
export type Locks = [boolean, boolean, boolean];
export type PointId = 'launcher' | 'target';
export type Points = Record<PointId, Vec3>;
export type DragMode = 'free' | 'X' | 'Y' | 'Z';
export const AXES = ['X', 'Y', 'Z'] as const;
export const INITIAL: Points = { launcher: [0, 5000, 0], target: [12000, 5000, 6000] };
export const distance = (a: Vec3, b: Vec3) => Math.hypot(...a.map((v, i) => v - b[i]));
export const effectiveLocks = (locks: Locks, mode: DragMode): Locks =>
  locks.map((locked, i) => locked || (mode !== 'free' && mode !== AXES[i])) as Locks;

export interface MoveResult {
  position: Vec3;
  error?: string;
}
// A fixed distance and frozen coordinates form a sphere intersected with an axis-aligned
// plane/line. Project within that intersection, never break either constraint to fit a drag.
export function constrainMove(
  previous: Vec3,
  desired: Vec3,
  anchor: Vec3,
  locks: Locks,
  radius: number | null,
): MoveResult {
  const reject = (error: string): MoveResult => ({ position: [...previous], error });
  if (
    !desired.every(Number.isFinite) ||
    (radius !== null && (!Number.isFinite(radius) || radius < 0))
  )
    return reject('请输入有效的坐标和距离');
  let position = desired.map((v, i) => (locks[i] ? previous[i] : v)) as Vec3;
  if (radius !== null) {
    const free = AXES.map((_, i) => i).filter((i) => !locks[i]);
    const fixedSquared = position.reduce((s, v, i) => s + (locks[i] ? (v - anchor[i]) ** 2 : 0), 0);
    const remaining = radius ** 2 - fixedSquared;
    if (remaining < -0.0001) return reject('距离太短，无法同时保持已固定的坐标');
    if (free.length === 0) {
      if (Math.abs(distance(position, anchor) - radius) > 0.001)
        return reject('所有坐标已固定，无法调整距离');
    } else {
      const length = Math.sqrt(Math.max(0, remaining));
      let vector = position.map((v, i) => (locks[i] ? 0 : v - anchor[i]));
      let norm = Math.hypot(...vector);
      if (norm < 0.000001) {
        vector = previous.map((v, i) => (locks[i] ? 0 : v - anchor[i]));
        norm = Math.hypot(...vector);
        if (norm < 0.000001) {
          vector[free[0]] = 1;
          norm = 1;
        }
      }
      position = position.map((v, i) =>
        locks[i] ? v : anchor[i] + (vector[i] * length) / norm,
      ) as Vec3;
    }
  }
  if (position[1] < -0.000001 || position[1] > 25000.000001)
    return reject('高度 Y 需在 0–25,000 米之间；请调整其他坐标或解除约束');
  if (Math.abs(position[0]) > 100000 || Math.abs(position[2]) > 100000)
    return reject('X、Z 坐标需在 ±100,000 米之间');
  return { position };
}

// A typed coordinate is exact. Under a distance lock, solve for the other free
// coordinates instead of silently changing the value the user just entered.
export function constrainCoordinate(
  previous: Vec3,
  axis: number,
  value: number,
  anchor: Vec3,
  locks: Locks,
  radius: number | null,
): MoveResult {
  if (locks[axis] && value !== previous[axis])
    return { position: [...previous], error: '该坐标已固定，请先解除坐标锁定' };
  const candidate = [...previous] as Vec3;
  candidate[axis] = value;
  const result = constrainMove(
    candidate,
    candidate,
    anchor,
    locks.map((v, i) => v || i === axis) as Locks,
    radius,
  );
  return result.error ? { ...result, position: [...previous] } : result;
}

export interface FlightSettings {
  launchSpeed: number;
  targetSpeed: number;
  targetHeading: number;
  autoAim: boolean;
  pitch: number;
  /** Horizontal launch direction when not aimed automatically, degrees, 0° along +X (as the target heading). */
  heading: number;
}
export const FLIGHT_DEFAULTS: FlightSettings = {
  launchSpeed: 1200,
  targetSpeed: 0,
  targetHeading: 180,
  autoAim: true,
  pitch: 0,
  heading: 0,
};
/**
 * A launch direction (unit vector) dragged toward `desired` with some components frozen: the locked
 * components keep their value and the free ones take the rest of the unit length, pointing as close to
 * `desired` as they can. Null when nothing can move.
 */
export function constrainDirection(previous: Vec3, desired: Vec3, locks: Locks): Vec3 | null {
  const free = AXES.map((_, i) => i).filter((i) => !locks[i]);
  if (!free.length) return null;
  const remaining = 1 - locks.reduce((sum, locked, i) => sum + (locked ? previous[i] ** 2 : 0), 0);
  if (remaining < 0) return null;
  let part = free.map((i) => desired[i]),
    size = Math.hypot(...part);
  if (size < 1e-9) {
    part = free.map((i) => previous[i]);
    size = Math.hypot(...part);
    if (size < 1e-9) {
      part[0] = 1;
      size = 1;
    }
  }
  const out = [...previous] as Vec3;
  free.forEach((axis, k) => (out[axis] = (part[k] * Math.sqrt(remaining)) / size));
  return out;
}
/** Heading (0° along +X, 90° along +Z) and pitch of a direction, degrees, to 0.1°. */
export function directionAngles(d: Vec3) {
  const round = (v: number) => Math.round(v * 10) / 10;
  return {
    heading: round((Math.atan2(d[2], d[0]) * 180) / Math.PI),
    pitch: round((Math.asin(Math.min(1, Math.max(-1, d[1] / (Math.hypot(...d) || 1)))) * 180) / Math.PI),
  };
}
/** Unit direction of a heading and pitch in degrees. */
export function angleDirection(heading: number, pitch: number): Vec3 {
  const h = (heading * Math.PI) / 180,
    p = (pitch * Math.PI) / 180;
  return [Math.cos(p) * Math.cos(h), Math.sin(p), Math.cos(p) * Math.sin(h)];
}
/** Direction from the launcher to the target: horizontal heading (0° along +X, 90° along +Z) and elevation, degrees. */
export function lineOfSight(points: Points) {
  const [dx, dy, dz] = points.target.map((v, i) => v - points.launcher[i]);
  return { heading: (Math.atan2(dz, dx) * 180) / Math.PI, elevation: (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI };
}
/**
 * How far off the target's bearing the game lets this missile be fired, degrees: its launchAngleMax when
 * listed (high off-boresight missiles: 180° / 90°; command-guided ones: 5°), otherwise the seeker's lock
 * angle, inside which it must see the target at launch. Null when the data gives neither.
 */
export function launchLimit(missile: Missile): { horizontal: number; vertical: number; source: 'launchAngleMax' | 'lockAngleMax' } | null {
  const g = missile.rocket.guidance;
  const listed = g?.launchAngleMax;
  if (listed !== undefined) {
    const [horizontal, vertical = horizontal] = Array.isArray(listed) ? listed : [listed];
    return { horizontal, vertical, source: 'launchAngleMax' };
  }
  const lock = g?.radarSeeker?.lockAngleMax ?? g?.opticalSeeker?.lockAngleMax;
  return lock !== undefined ? { horizontal: lock, vertical: lock, source: 'lockAngleMax' } : null;
}
/** Launch direction off the target's bearing: horizontally, vertically and in all, degrees. */
export function offBoresight(points: Points, settings: FlightSettings) {
  if (settings.autoAim) return { horizontal: 0, vertical: 0, total: 0 };
  const sight = lineOfSight(points);
  const horizontal = Math.abs(((((settings.heading - sight.heading + 180) % 360) + 360) % 360) - 180);
  const vertical = Math.abs(settings.pitch - sight.elevation);
  const a = angleDirection(settings.heading, settings.pitch), b = angleDirection(sight.heading, sight.elevation);
  const total = (Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;
  return { horizontal, vertical, total };
}
/** A launch aircraft and its radar: tracking limits off the nose (degrees) and largest nominal range (m). */
export interface AircraftRadar { name: string; azimuth: [number, number]; elevation: [number, number]; range: number }
export interface Aircraft { id: string; name: string; nameEn?: string; radar: AircraftRadar }
/** Where the target sits for an aircraft flying along the launch direction: azimuth and elevation off its nose, degrees. */
export function targetOffNose(points: Points, settings: FlightSettings) {
  const sight = lineOfSight(points);
  const aim = settings.autoAim ? { heading: sight.heading, pitch: sight.elevation } : settings;
  const f = angleDirection(aim.heading, aim.pitch);
  // Right wing: forward × up (heading 90° lies along +Z, to the right of +X seen from above); then the pilot's up.
  let r: Vec3 = [-f[2], 0, f[0]];
  const rn = Math.hypot(...r);
  r = rn < 1e-9 ? [0, 0, 1] : (r.map((v) => v / rn) as Vec3);
  const u: Vec3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const t = angleDirection(sight.heading, sight.elevation);
  const along = (a: Vec3) => a[0] * t[0] + a[1] * t[1] + a[2] * t[2];
  return {
    azimuth: (Math.atan2(along(r), along(f)) * 180) / Math.PI,
    elevation: (Math.asin(Math.min(1, Math.max(-1, along(u)))) * 180) / Math.PI,
    distance: distance(points.launcher, points.target),
  };
}
/** Missiles that need the launch aircraft's radar on the target at launch (radar seekers, datalink). */
export const needsLaunchRadar = (missile: Missile) => !!(missile.rocket.guidance?.radarSeeker || missile.rocket.guidance?.inertialGuidance?.datalink);
/** Whether the game would let the missile go at this launch direction, and why not. */
export function launchBlocked(missile: Missile, points: Points, settings: FlightSettings, aircraft?: Aircraft | null) {
  const radarCase = aircraft && needsLaunchRadar(missile) ? radarBlocked(missile, points, settings, aircraft) : undefined;
  if (radarCase !== undefined) return radarCase;
  return missileBlocked(missile, points, settings);
}
/**
 * With a launch aircraft: the target must be inside its radar's tracking limits and range. Missiles with
 * inertial navigation / datalink then fly on the aircraft's data and only their own launchAngleMax still
 * applies; the others (semi-active) also need their seeker to see the target at launch.
 */
function radarBlocked(missile: Missile, points: Points, settings: FlightSettings, aircraft: Aircraft) {
  const { radar } = aircraft;
  const where = targetOffNose(points, settings);
  const label = `载机${aircraft.name}的雷达${radar.name ? `（${radar.name}）` : ''}`;
  const span = (l: [number, number]) => (l[0] === -l[1] ? `±${l[1]}°` : `${l[0]}°～${l[1]}°`);
  if (where.distance > radar.range)
    return { message: `目标距离 ${(where.distance / 1000).toFixed(1)} km，超出${label}最大探测距离 ${(radar.range / 1000).toFixed(0)} km，游戏中无法发射` };
  if (where.azimuth < radar.azimuth[0] || where.azimuth > radar.azimuth[1] || where.elevation < radar.elevation[0] || where.elevation > radar.elevation[1])
    return { message: `目标在机头方位 ${where.azimuth.toFixed(1)}°、俯仰 ${where.elevation.toFixed(1)}°，超出${label}跟踪范围（方位 ${span(radar.azimuth)}、俯仰 ${span(radar.elevation)}），游戏中无法发射` };
  const g = missile.rocket.guidance;
  const inertial = !!(g?.inertialNavigation || g?.inertialGuidance);
  if (inertial && g?.launchAngleMax === undefined) return null;
  return missileBlocked(missile, points, settings);
}
function missileBlocked(missile: Missile, points: Points, settings: FlightSettings) {
  const limit = launchLimit(missile);
  if (!limit) return null;
  const off = offBoresight(points, settings);
  const tooFar = limit.source === 'lockAngleMax' || limit.horizontal === limit.vertical
    ? off.total > limit.horizontal + 1e-9
    : off.horizontal > limit.horizontal + 1e-9 || off.vertical > limit.vertical + 1e-9;
  if (!tooFar) return null;
  const allowed = limit.horizontal === limit.vertical ? `${limit.horizontal}°` : `水平 ${limit.horizontal}°、垂直 ${limit.vertical}°`;
  return {
    limit,
    off,
    message: limit.source === 'lockAngleMax'
      ? `目标偏离发射方向 ${off.total.toFixed(1)}°，超出导引头锁定角 ${allowed}，游戏中无法发射`
      : `目标偏离发射方向 ${off.total.toFixed(1)}°，超出最大离轴发射角 ${allowed}，游戏中无法发射`,
  };
}
export function simulateScene(missile: Missile, points: Points, settings: FlightSettings, aircraft?: Aircraft | null): Flight {
  const [x, y, z] = points.launcher;
  const dx = points.target[0] - x,
    dz = points.target[2] - z;
  const horizontal = Math.hypot(dx, dz),
    yaw = Math.atan2(dz, dx);
  const pitch = settings.autoAim
    ? (Math.atan2(points.target[1] - y, horizontal) * 180) / Math.PI
    : settings.pitch;
  const blocked = launchBlocked(missile, points, settings, aircraft);
  const flight = simulate(missile, {
    launchAltitude: y,
    targetAltitude: points.target[1],
    distance: horizontal,
    launchSpeed: settings.launchSpeed,
    launchAngle: pitch,
    targetSpeed: settings.targetSpeed,
    targetCourse: settings.targetHeading - (yaw * 180) / Math.PI,
    // Off the line of sight by the difference, wrapped to ±180°.
    launchHeading: settings.autoAim ? 0 : ((((settings.heading - (yaw * 180) / Math.PI + 180) % 360) + 360) % 360) - 180,
  });
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  // Beyond the launch limit the game refuses to fire: keep only the launch point.
  const kept = blocked ? [flight.samples[0], { ...flight.samples[0], t: 0 }] : flight.samples;
  return {
    ...flight,
    ...(blocked ? { reason: `无法发射：${blocked.message}`, closest: flight.samples[0].distance, peakSpeed: flight.samples[0].speed, peakAltitude: y } : {}),
    samples: kept.map((p) => ({
      ...p,
      x: x + c * p.x - s * p.z,
      z: z + s * p.x + c * p.z,
      tx: x + c * p.tx - s * p.tz,
      tz: z + s * p.tx + c * p.tz,
      velocityX: c * p.velocityX - s * p.velocityZ,
      velocityZ: s * p.velocityX + c * p.velocityZ,
      bodyX: c * p.bodyX - s * p.bodyZ,
      bodyZ: s * p.bodyX + c * p.bodyZ,
    })),
  };
}
