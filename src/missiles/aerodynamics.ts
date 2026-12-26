import type { Rocket } from './physics';

export type Vector = [number, number, number];
const DEG = Math.PI / 180;
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const dot = (a: Vector, b: Vector) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const scale = (v: Vector, s: number): Vector => v.map((x) => x * s) as Vector;
const add = (a: Vector, b: Vector): Vector => a.map((x, i) => x + b[i]) as Vector;
export const unit = (v: Vector): Vector => {
  const length = Math.hypot(...v);
  return length > 1e-12 ? scale(v, 1 / length) : [1, 0, 0];
};

// Reduced attitude model: roll is held level. Geometry-derived effective areas,
// lift slope, static margin and controller gains below are model assumptions,
// not a reconstruction of Gaijin's closed-source flight equations.
export const ATTITUDE_MODEL = {
  // 0.087: the lift ceiling official replays show (about 0.58 of the earlier 0.15), 2026-12-17.
  effectiveWingFraction: 0.087,
  controlWingFraction: 0.05,
  aspectRatio: 2,
  efficiency: 0.75,
  maxTrimAngle: 25 * DEG,
  naturalFrequency: 8,
  damping: 0.95,
  staticMarginFraction: 0.03,
  maxBodyRate: 200 * DEG,
};

function geometry(r: Rocket) {
  const diameter = Math.max(r.caliber, 0.001);
  const length = Math.max(r.length ?? diameter * 15, diameter);
  const sideArea = diameter * length * Math.max(r.wingAreaMult ?? 1.4, 0.1);
  return {
    diameter,
    length,
    sideArea,
    liftArea: sideArea * ATTITUDE_MODEL.effectiveWingFraction,
    controlArea: sideArea * ATTITUDE_MODEL.controlWingFraction,
  };
}
export function bodyAxes(body: Vector) {
  const forward = unit(body);
  let right = cross(forward, [0, 1, 0]);
  if (Math.hypot(...right) < 1e-8) right = cross(forward, [0, 0, 1]);
  right = unit(right);
  return { forward, right, up: unit(cross(right, forward)) };
}
export function attitudeAngles(velocity: Vector, body: Vector) {
  const { forward, right, up } = bodyAxes(body);
  // Incidence has no physical direction at rest; display zero until airspeed exists.
  const flow = Math.hypot(...velocity) > 1e-12 ? unit(velocity) : forward;
  const axial = dot(flow, forward),
    vertical = dot(flow, up),
    lateral = dot(flow, right);
  return {
    angleOfAttack: Math.atan2(-vertical, axial) / DEG,
    sideslipAngle: Math.atan2(lateral, Math.hypot(axial, vertical)) / DEG,
    totalAngleOfAttack: Math.atan2(Math.hypot(...cross(forward, flow)), axial) / DEG,
    bodyPitch: Math.atan2(forward[1], Math.hypot(forward[0], forward[2])) / DEG,
  };
}
// Zero-lift drag as measured in official replays (2026-12-17): CxK x this curve on the caliber area. Fitted to
// 1,200+ missile tracks; supersonic it matches the earlier curve, below Mach 1.4 the game has more drag.
const GAME_DRAG: [number, number][] = [
  [0, 0.34], [0.9, 0.34], [1, 0.42], [1.1, 0.6], [1.25, 0.62], [1.4, 0.59], [1.6, 0.52], [1.875, 0.47],
  [2.125, 0.426], [2.375, 0.389], [2.625, 0.376], [2.875, 0.36], [3.125, 0.355], [3.375, 0.345], [3.625, 0.34],
  [3.875, 0.325], [5, 0.32],
];
export function gameDragCoefficient(mach: number) {
  for (let i = 1; i < GAME_DRAG.length; i++)
    if (mach <= GAME_DRAG[i][0]) {
      const [a, fa] = GAME_DRAG[i - 1], [b, fb] = GAME_DRAG[i];
      return fa + ((fb - fa) * (mach - a)) / (b - a);
    }
  return GAME_DRAG[GAME_DRAG.length - 1][1];
}
// Induced drag in the same replays: 0.0439 L^2 / (q S wingAreaMult sqrt(finsAoaHor)), S the caliber area. It
// already holds all incidence-dependent drag, so there is no separate crossflow term.
const INDUCED_DRAG = 0.0439;
function liftSlope(mach: number) {
  // Smooth, bounded compressibility approximation through the transonic region.
  return (2 * Math.PI) / Math.sqrt(Math.max(0.5, Math.abs(1 - mach * mach)));
}
export function aerodynamicForces(
  r: Rocket,
  velocity: Vector,
  body: Vector,
  density: number,
  sound: number,
) {
  const speed = Math.hypot(...velocity),
    flow = unit(velocity),
    forward = unit(body);
  const q = (Math.max(0, density) * speed * speed) / 2;
  const mach = speed / sound,
    shape = geometry(r);
  const axial = clamp(dot(forward, flow), -1, 1);
  const normal = add(forward, scale(flow, -axial));
  const slope = liftSlope(mach);
  // Lift is perpendicular to the relative air velocity. The cosine reduces lift
  // at large incidence; broadside drag remains when the body faces across the flow.
  const lift = scale(normal, q * shape.liftArea * slope * Math.max(0, axial));
  const liftMagnitude = Math.hypot(...lift);
  const reference = (Math.PI * shape.diameter ** 2) / 4;
  const baseDrag = q * reference * gameDragCoefficient(mach) * (r.CxK ?? 1);
  const inducedDrag =
    q > 1e-9
      ? (INDUCED_DRAG * liftMagnitude ** 2) /
        (q * reference * Math.max(r.wingAreaMult ?? 1, 0.1) * Math.sqrt(Math.max(r.finsAoaHor ?? 0.2, 0.01)))
      : 0;
  const drag = baseDrag + inducedDrag;
  return {
    lift,
    liftMagnitude,
    drag,
    inducedDrag,
    q,
    slope,
    ...shape,
    force: add(lift, scale(flow, -drag)),
    ...attitudeAngles(velocity, forward),
  };
}

// Solve the incidence needed to supply the requested normal force. Actual force
// still comes from the evolving body orientation, never directly from this command.
export function trimDirection(
  velocity: Vector,
  normalAcceleration: Vector,
  mass: number,
  thrust: number,
  density: number,
  sound: number,
  r: Rocket,
): Vector {
  const flow = unit(velocity);
  const normal = add(normalAcceleration, scale(flow, -dot(normalAcceleration, flow)));
  const demand = Math.hypot(...normal) * mass;
  if (demand < 1e-8) return flow;
  const aero = aerodynamicForces(r, velocity, flow, density, sound);
  // Missiles the game limits by angle of attack (limitAoa / aoaMax, the thrust-vectoring dogfight missiles) trim up to it.
  const autopilot = r.guidance?.selfHomingAutopilot;
  let low = 0,
    high = autopilot?.limitAoa && autopilot.aoaMax ? (autopilot.aoaMax * Math.PI) / 180 : ATTITUDE_MODEL.maxTrimAngle;
  for (let i = 0; i < 24; i++) {
    const angle = (low + high) / 2;
    const available =
      aero.q * aero.liftArea * aero.slope * Math.sin(angle) * Math.cos(angle) +
      thrust * Math.sin(angle);
    if (available < demand) low = angle;
    else high = angle;
  }
  const angle = (low + high) / 2;
  return unit(add(scale(flow, Math.cos(angle)), scale(unit(normal), Math.sin(angle))));
}

export interface Attitude {
  body: Vector;
  angularVelocity: Vector;
}
export function advanceAttitude(
  state: Attitude,
  desired: Vector,
  velocity: Vector,
  r: Rocket,
  mass: number,
  thrust: number,
  density: number,
  sound: number,
  dt: number,
): Attitude {
  const body = unit(state.body),
    target = unit(desired),
    flow = unit(velocity);
  const aero = aerodynamicForces(r, velocity, body, density, sound);
  const { right, up } = bodyAxes(body);
  const inertia = (Math.max(mass, 1) * (aero.length ** 2 + 3 * (aero.diameter / 2) ** 2)) / 12;
  const axis = cross(body, target);
  const errorAngle = Math.atan2(Math.hypot(...axis), clamp(dot(body, target), -1, 1));
  const error =
    Math.hypot(...axis) > 1e-9
      ? scale(unit(axis), errorAngle)
      : errorAngle > Math.PI / 2
        ? scale(right, errorAngle)
        : ([0, 0, 0] as Vector);
  const restoringAxis = cross(body, flow);
  const restoring =
    Math.hypot(...restoringAxis) > 1e-9
      ? scale(
          unit(restoringAxis),
          aero.liftMagnitude * aero.length * ATTITUDE_MODEL.staticMarginFraction,
        )
      : ([0, 0, 0] as Vector);
  const { naturalFrequency: w, damping } = ATTITUDE_MODEL;
  const command = error.map(
    (e, i) => inertia * (w * w * e - 2 * damping * w * state.angularVelocity[i]) - restoring[i],
  ) as Vector;
  const arm = Math.max(r.distFromCmToStab ?? aero.length * 0.2, 0.001);
  // CDK documentation defines fin limits as fractions of 90 degrees. These are
  // actuator limits, not body AoA. Seeker rateMax is not used as a body turn rate.
  const moment = (limit: number | undefined) => {
    const finAngle = (clamp(limit ?? 0.2, 0, 1) * Math.PI) / 2;
    const fin = aero.q * aero.controlArea * 2 * Math.PI * Math.sin(finAngle) * arm;
    // The CDK page labels thrustVectoringAngle in degrees. Only powered control
    // contributes; this simplified actuator does not model nozzle servo dynamics.
    const tvc =
      (thrust * Math.sin(clamp(r.thrustVectoringAngle ?? 0, 0, 90) * DEG) * aero.length) / 2;
    return fin + tvc;
  };
  const pitchMoment = moment(r.finsAoaVer),
    yawMoment = moment(r.finsAoaHor);
  const control = add(
    scale(right, clamp(dot(command, right), -pitchMoment, pitchMoment)),
    scale(up, clamp(dot(command, up), -yawMoment, yawMoment)),
  );
  let angularVelocity = state.angularVelocity.map(
    (x, i) => x + ((control[i] + restoring[i]) / inertia) * dt,
  ) as Vector;
  angularVelocity = add(angularVelocity, scale(body, -dot(angularVelocity, body)));
  const rate = Math.hypot(...angularVelocity);
  if (rate > ATTITUDE_MODEL.maxBodyRate)
    angularVelocity = scale(angularVelocity, ATTITUDE_MODEL.maxBodyRate / rate);
  const stepAngle = Math.hypot(...angularVelocity) * dt;
  if (stepAngle < 1e-12) return { body, angularVelocity };
  const rotationAxis = unit(angularVelocity);
  const nextBody = add(
    add(scale(body, Math.cos(stepAngle)), scale(cross(rotationAxis, body), Math.sin(stepAngle))),
    scale(rotationAxis, dot(rotationAxis, body) * (1 - Math.cos(stepAngle))),
  );
  return { body: unit(nextBody), angularVelocity };
}
