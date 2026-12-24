import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DEFAULTS, motor, simulate, type Dataset } from '../src/missiles/physics';
import { hitWithin, sampleAtTime } from '../src/missiles/telemetry';
import { simulateScene, FLIGHT_DEFAULTS } from '../src/missiles3d/geometry';

const data: Dataset = JSON.parse(fs.readFileSync('Data/air-to-air-ballistics.json', 'utf8'));
const aim = data.missiles.find((m) => m.id === 'us_aim_120a')!;

test('telemetry follows the actual playback time and clamps to the available flight', () => {
  const flight = simulate(aim, DEFAULTS);
  assert.equal(sampleAtTime(flight, -1), flight.samples[0]);
  assert.equal(sampleAtTime(flight, 1000), flight.samples.at(-1));
  const current = sampleAtTime(flight, 0.35)!;
  assert.equal(current.t, 0.35);
  assert.ok(current.x > flight.samples[3].x && current.x < flight.samples[4].x);
  assert.equal(
    current.distance,
    Math.hypot(current.tx - current.x, current.ty - current.y, current.tz - current.z),
  );
  assert.equal(sampleAtTime({ ...flight, samples: [] }, 0), null);
  // Sampling intervals other than 0.1 s must not select the wrong frame.
  const fine = simulate(aim, DEFAULTS, 0.01);
  assert.equal(sampleAtTime(fine, 1.27)!.t, 1.27);
});

test('hover values preserve abrupt motor stage transitions instead of interpolating thrust', () => {
  const flight = simulate(aim, DEFAULTS);
  for (const time of [
    aim.rocket.timeFire - 0.001,
    aim.rocket.timeFire,
    aim.rocket.timeFire + 0.001,
  ]) {
    const current = sampleAtTime(flight, time)!;
    assert.equal(current.thrust, motor(aim.rocket, time).thrust);
    assert.equal(current.mass, motor(aim.rocket, time).mass);
  }
});

test('the displayed terminal sample is where the proximity fuse fired', () => {
  const flight = simulate(aim, DEFAULTS);
  const radius = aim.rocket.proximityFuse?.radius ?? 3;
  assert.equal(flight.outcome, 'hit');
  assert.match(flight.reason, /^命中/);
  assert.ok(flight.samples.at(-1)!.distance <= radius + 1e-9, `${flight.samples.at(-1)!.distance} m`);
  assert.ok(Math.abs(flight.samples.at(-1)!.distance - flight.closest) < 1e-9);
  assert.equal(sampleAtTime(flight, 1000)!.distance, flight.samples.at(-1)!.distance);
});

test('a hit gives the distance that counts as one, not where in a time step it was noticed', () => {
  const flight = simulate(aim, DEFAULTS);
  assert.equal(hitWithin(flight), 12);
  assert.match(flight.reason, /近炸引信 12 m 内起爆/);
  assert.ok(flight.closest <= 12);
  assert.equal(hitWithin({ ...flight, reason: '命中：直接命中' }), 3);
  assert.equal(hitWithin({ ...flight, outcome: 'miss', reason: '未命中：触地（最近距离 8 m）' }), undefined);
});

test('flight path pitch records velocity direction and is invariant under 3D yaw/translation', () => {
  const flight = simulate(aim, { ...DEFAULTS, launchAngle: 25 });
  assert.ok(Math.abs(flight.samples[0].flightPathAngle - 25) < 1e-10);
  const scene = simulateScene(
    aim,
    { launcher: [800, 3000, -1000], target: [6800, 7000, 7000] },
    FLIGHT_DEFAULTS,
  );
  assert.ok(
    Math.abs(scene.samples[0].flightPathAngle - (Math.atan2(4000, 10000) * 180) / Math.PI) < 1e-10,
  );
  assert.equal(sampleAtTime(scene, 1.27)!.t, 1.27);
  assert.ok(scene.samples.every((s) => Number.isFinite(s.flightPathAngle)));
});
