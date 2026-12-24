import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  aerodynamicForces,
  advanceAttitude,
  attitudeAngles,
  unit,
  type Vector,
} from '../src/missiles/aerodynamics';
import { atmosphere, DEFAULTS, motor, simulate, type Dataset } from '../src/missiles/physics';
import { sampleAtTime } from '../src/missiles/telemetry';
import { simulateScene, FLIGHT_DEFAULTS, type Points } from '../src/missiles3d/geometry';

const data: Dataset = JSON.parse(fs.readFileSync('Data/air-to-air-ballistics.json', 'utf8'));
const aim = data.missiles.find((m) => m.id === 'us_aim_120a')!;
const close = (actual: number, expected: number, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
const pitch = (degrees: number): Vector => [
  Math.cos((degrees * Math.PI) / 180),
  Math.sin((degrees * Math.PI) / 180),
  0,
];

test('AoA is signed body-relative incidence, independently of flight-path pitch or sideslip', () => {
  const angles = attitudeAngles(pitch(5), pitch(10));
  close(angles.angleOfAttack, 5);
  close(angles.bodyPitch, 10);
  close(angles.totalAngleOfAttack, 5);
  close(attitudeAngles(pitch(10), pitch(5)).angleOfAttack, -5);
  const yawed: Vector = [Math.cos(Math.PI / 6), 0, Math.sin(Math.PI / 6)];
  const yaw = attitudeAngles([1, 0, 0], yawed);
  close(yaw.angleOfAttack, 0);
  close(yaw.sideslipAngle, -30);
  close(yaw.totalAngleOfAttack, 30);
});

test('incidence produces normal lift and extra drag; density scales forces and drag dissipates energy', () => {
  const air = atmosphere(5000),
    velocity: Vector = [600, 0, 0];
  const zero = aerodynamicForces(aim.rocket, velocity, pitch(0), air.density, air.sound);
  const up = aerodynamicForces(aim.rocket, velocity, pitch(5), air.density, air.sound);
  const down = aerodynamicForces(aim.rocket, velocity, pitch(-5), air.density, air.sound);
  close(zero.liftMagnitude, 0);
  assert.ok(up.lift[1] > 0 && down.lift[1] < 0);
  close(up.liftMagnitude, down.liftMagnitude);
  assert.ok(up.inducedDrag > 0 && up.drag > zero.drag);
  close(
    up.lift.reduce((sum, x, i) => sum + x * velocity[i], 0),
    0,
  );
  assert.ok(up.force.reduce((sum, x, i) => sum + x * velocity[i], 0) < 0);
  const dense = aerodynamicForces(aim.rocket, velocity, pitch(5), air.density * 2, air.sound);
  close(dense.liftMagnitude, up.liftMagnitude * 2);
  close(dense.drag, up.drag * 2);
  const vacuum = aerodynamicForces(aim.rocket, velocity, pitch(5), 0, air.sound);
  close(vacuum.liftMagnitude, 0);
  close(vacuum.drag, 0);
});

test('body attitude has finite response and respects separate fin authority and powered vectoring', () => {
  const air = atmosphere(5000),
    velocity: Vector = [600, 0, 0];
  const state = { body: pitch(0), angularVelocity: [0, 0, 0] as Vector };
  const moved = advanceAttitude(
    state,
    pitch(10),
    velocity,
    aim.rocket,
    aim.rocket.mass,
    0,
    air.density,
    air.sound,
    0.02,
  );
  const pitchNow = attitudeAngles(velocity, moved.body).bodyPitch;
  assert.ok(pitchNow > 0 && pitchNow < 10);
  close(Math.hypot(...moved.body), 1);
  const noFins = { ...aim.rocket, finsAoaHor: 0, finsAoaVer: 0, thrustVectoringAngle: 0 };
  const fixed = advanceAttitude(
    state,
    pitch(10),
    velocity,
    noFins,
    aim.rocket.mass,
    0,
    air.density,
    air.sound,
    0.02,
  );
  close(fixed.body[1], 0);
  const vacuum = advanceAttitude(
    state,
    pitch(10),
    velocity,
    aim.rocket,
    aim.rocket.mass,
    0,
    0,
    air.sound,
    0.02,
  );
  close(vacuum.body[1], 0);
  const tvc = advanceAttitude(
    state,
    pitch(10),
    velocity,
    { ...noFins, thrustVectoringAngle: 10 },
    aim.rocket.mass,
    26000,
    0,
    air.sound,
    0.02,
  );
  assert.ok(tvc.body[1] > 0);
  const yawTarget = unit([1, 0, 0.2]);
  const noYaw = advanceAttitude(
    state,
    yawTarget,
    velocity,
    { ...aim.rocket, finsAoaHor: 0 },
    aim.rocket.mass,
    0,
    air.density,
    air.sound,
    0.02,
  );
  close(noYaw.body[2], 0);
});

test('flight couples changing attitude to forces and AoA is stable under smaller integration steps', () => {
  const flight = simulate(aim, DEFAULTS),
    fine = simulate(aim, DEFAULTS, 0.01);
  close(flight.samples[0].angleOfAttack, 0);
  const at1 = sampleAtTime(flight, 1)!,
    at3 = sampleAtTime(flight, 3)!;
  assert.ok(Math.abs(at1.angleOfAttack) > 0.1);
  assert.ok(Math.abs(at1.angleOfAttack - at3.angleOfAttack) > 0.1);
  close(at3.angleOfAttack, at3.bodyPitch - at3.flightPathAngle, 1e-7);
  close(at3.angleOfAttack, sampleAtTime(fine, 3)!.angleOfAttack, 0.5);
  const changedControl = simulate(
    { ...aim, rocket: { ...aim.rocket, finsAoaHor: 0, finsAoaVer: 0, thrustVectoringAngle: 0 } },
    DEFAULTS,
  );
  // Guidance starts after the autopilot's timeOut (0.6 s), so the fins show by 2 s.
  assert.ok(Math.abs(sampleAtTime(changedControl, 2)!.bodyPitch - sampleAtTime(flight, 2)!.bodyPitch) > 0.1);
  assert.ok(Math.abs(sampleAtTime(changedControl, 3)!.y - at3.y) > 1);
  // A hit's last sample is moved to the detonation point between steps; its forces stay the step's own.
  for (const sample of flight.samples.slice(0, flight.outcome === 'hit' ? -1 : undefined)) {
    close(Math.hypot(sample.bodyX, sample.bodyY, sample.bodyZ), 1, 1e-6);
    const air = atmosphere(sample.y),
      velocity: Vector = [sample.velocityX, sample.velocityY, sample.velocityZ];
    const forces = aerodynamicForces(
      aim.rocket,
      velocity,
      [sample.bodyX, sample.bodyY, sample.bodyZ],
      air.density,
      air.sound,
    );
    close(sample.angleOfAttack, forces.angleOfAttack);
    close(sample.drag, forces.drag, 1e-6);
    close(sample.thrust, motor(aim.rocket, sample.t).thrust);
  }
});

test('3D world rotations rotate velocity and attitude together, preserving playback AoA', () => {
  const original: Points = { launcher: [0, 5000, 0], target: [12000, 6000, 4000] };
  const angle = 0.8,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const rotate = ([x, y, z]: Vector): Vector => [c * x - s * z, y, s * x + c * z];
  const baseline = simulateScene(aim, original, FLIGHT_DEFAULTS);
  const transformed = simulateScene(
    aim,
    { launcher: rotate(original.launcher), target: rotate(original.target) },
    { ...FLIGHT_DEFAULTS, targetHeading: FLIGHT_DEFAULTS.targetHeading + (angle * 180) / Math.PI },
  );
  for (const time of [0, 0.35, 1.27, 3, 7.53]) {
    const a = sampleAtTime(baseline, time)!,
      b = sampleAtTime(transformed, time)!;
    close(a.angleOfAttack, b.angleOfAttack);
    close(a.sideslipAngle, b.sideslipAngle);
    const body = rotate([a.bodyX, a.bodyY, a.bodyZ]);
    [b.bodyX, b.bodyY, b.bodyZ].forEach((value, i) => close(value, body[i]));
  }
});
