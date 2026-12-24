import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  constrainMove,
  constrainCoordinate,
  distance,
  effectiveLocks,
  FLIGHT_DEFAULTS,
  angleDirection,
  constrainDirection,
  directionAngles,
  launchBlocked,
  launchLimit,
  needsLaunchRadar,
  type Aircraft,
  simulateScene,
  type Vec3,
} from '../src/missiles3d/geometry';
import type { Missile } from '../src/missiles/physics';
const close = (a: number, b: number, tolerance = 1e-6) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);
const anchor: Vec3 = [12000, 4000, 6000];
test('free placement and any combination of frozen coordinates', () => {
  for (let bits = 0; bits < 8; bits++) {
    const locks = [Boolean(bits & 1), Boolean(bits & 2), Boolean(bits & 4)] as [
      boolean,
      boolean,
      boolean,
    ];
    const result = constrainMove([0, 5000, 0], [1000, 7000, -1500], anchor, locks, null);
    assert.equal(result.error, undefined);
    result.position.forEach((v, i) =>
      close(v, locks[i] ? [0, 5000, 0][i] : [1000, 7000, -1500][i]),
    );
  }
});
test('distance remains fixed with one, two, or three free coordinates through repeated moves', () => {
  for (let bits = 0; bits < 7; bits++) {
    const locks = [Boolean(bits & 1), Boolean(bits & 2), Boolean(bits & 4)] as [
      boolean,
      boolean,
      boolean,
    ];
    let previous: Vec3 = [0, 5000, 0];
    const initial = [...previous],
      radius = distance(previous, anchor);
    for (let i = 0; i < 250; i++) {
      const desired: Vec3 = [
        Math.sin(i * 0.07) * 15000,
        5000 + Math.sin(i * 0.03) * 1000,
        Math.cos(i * 0.09) * 15000,
      ];
      const result = constrainMove(previous, desired, anchor, locks, radius);
      if (!result.error) previous = result.position;
      close(distance(previous, anchor), radius);
      previous.forEach((v, j) => {
        if (locks[j]) close(v, initial[j]);
      });
    }
  }
});
test('impossible distances never silently unfreeze coordinates', () => {
  const previous: Vec3 = [0, 5000, 0];
  const result = constrainMove(previous, [9000, 5000, 9000], [0, 0, 0], [false, true, false], 3000);
  assert.match(result.error ?? '', /距离太短/);
  assert.deepEqual(result.position, previous);
  const frozen = constrainMove(previous, [1000, 6000, 9000], anchor, [true, true, true], 100);
  assert.ok(frozen.error);
  assert.deepEqual(frozen.position, previous);
});
test('coincident desired point resolves using the prior direction, and altitude limits reject invalid placements', () => {
  const result = constrainMove([0, 5000, 0], anchor, anchor, [false, false, false], 8000);
  close(distance(result.position, anchor), 8000);
  assert.equal(result.error, undefined);
  for (const y of [-100, 25001]) {
    assert.ok(constrainMove([0, 5000, 0], [0, y, 0], anchor, [false, false, false], null).error);
  }
  assert.ok(constrainMove([0, 5000, 0], [NaN, 0, 0], anchor, [false, false, false], null).error);
});
test('axis-only dragging composes with explicit coordinate locks', () => {
  assert.deepEqual(effectiveLocks([false, false, false], 'X'), [false, true, true]);
  assert.deepEqual(effectiveLocks([false, true, false], 'Y'), [true, true, true]);
  assert.deepEqual(effectiveLocks([true, false, false], 'free'), [true, false, false]);
});
test('typed coordinates are exact while other free coordinates maintain distance', () => {
  const previous: Vec3 = [12000, 5000, 6000],
    launcher: Vec3 = [0, 5000, 0];
  const radius = distance(previous, launcher);
  for (const [axis, value] of [
    [0, 10000],
    [1, 0],
    [2, 8000],
  ]) {
    const result = constrainCoordinate(
      previous,
      axis,
      value,
      launcher,
      [false, false, false],
      radius,
    );
    assert.equal(result.error, undefined);
    close(result.position[axis], value);
    close(distance(result.position, launcher), radius);
  }
  const impossible = constrainCoordinate(
    previous,
    0,
    20000,
    launcher,
    [false, false, false],
    radius,
  );
  assert.ok(impossible.error);
  assert.deepEqual(impossible.position, previous);
  const frozen = constrainCoordinate(previous, 1, 0, launcher, [false, true, false], radius);
  assert.ok(frozen.error);
  assert.deepEqual(frozen.position, previous);
});
const missile = (
  JSON.parse(readFileSync(new URL('../Data/air-to-air-ballistics.json', import.meta.url), 'utf8'))
    .missiles as Missile[]
).find((m) => m.id === 'us_aim_120a')!;
test('3D simulation starts at the exact world positions, including vertical placements', () => {
  for (const points of [
    { launcher: [-3000, 4000, 7000] as Vec3, target: [12000, 6000, -4000] as Vec3 },
    { launcher: [1000, 5000, 2000] as Vec3, target: [1000, 10000, 2000] as Vec3 },
  ]) {
    const sample = simulateScene(missile, points, FLIGHT_DEFAULTS).samples[0];
    [sample.x, sample.y, sample.z].forEach((v, i) => close(v, points.launcher[i]));
    [sample.tx, sample.ty, sample.tz].forEach((v, i) => close(v, points.target[i]));
    close(sample.distance, distance(points.launcher, points.target));
  }
});
test('horizontal translation and rotation do not change flight physics', () => {
  const original = { launcher: [0, 5000, 0] as Vec3, target: [14000, 6000, 3000] as Vec3 };
  const settings = { ...FLIGHT_DEFAULTS, targetSpeed: 700, targetHeading: 135 };
  const baseline = simulateScene(missile, original, settings);
  const theta = 0.8,
    dx = -2000,
    dz = 4000;
  const rotate = (p: Vec3): Vec3 => [
    dx + Math.cos(theta) * p[0] - Math.sin(theta) * p[2],
    p[1],
    dz + Math.sin(theta) * p[0] + Math.cos(theta) * p[2],
  ];
  const transformed = simulateScene(
    missile,
    { launcher: rotate(original.launcher), target: rotate(original.target) },
    { ...settings, targetHeading: settings.targetHeading + (theta * 180) / Math.PI },
  );
  assert.equal(transformed.samples.length, baseline.samples.length);
  close(transformed.closest, baseline.closest);
  baseline.samples.forEach((s, i) => {
    const expected = rotate([s.x, s.y, s.z]),
      actual = transformed.samples[i];
    [actual.x, actual.y, actual.z].forEach((v, j) => close(v, expected[j]));
    close(actual.speed, s.speed);
    close(actual.distance, s.distance);
  });
});
test('all three complete missile catalogs produce finite 3D trajectories', () => {
  for (const type of ['air-to-air', 'air-to-ground', 'surface-to-air']) {
    const data = JSON.parse(
      readFileSync(new URL(`../Data/${type}-ballistics.json`, import.meta.url), 'utf8'),
    );
    for (const item of data.missiles as Missile[]) {
      const result = simulateScene(
        item,
        {
          launcher: [-2000, type === 'surface-to-air' ? 0 : 5000, 4000],
          target: [10000, type === 'air-to-ground' ? 0 : 5000, 8000],
        },
        FLIGHT_DEFAULTS,
      );
      assert.ok(result.samples.length > 1, item.id);
      assert.ok(
        result.samples.every((s) => Object.values(s).every(Number.isFinite)),
        item.id,
      );
    }
  }
});
test('the launch direction can be set off the line of sight; guidance then turns onto the target', () => {
  const points = { launcher: [0, 5000, 0] as Vec3, target: [12000, 5000, 0] as Vec3 };
  // Fired 40° to the side of a target along +X (inside the AIM-120A's 55° lock angle), level.
  const settings = { ...FLIGHT_DEFAULTS, autoAim: false, heading: 40, pitch: 0 };
  const flight = simulateScene(missile, points, settings);
  const first = flight.samples[0];
  close(Math.atan2(first.velocityZ, first.velocityX) * (180 / Math.PI), 40, 1e-6);
  close(first.velocityY, 0, 1e-6);
  assert.ok(flight.samples.some((s) => s.z > 200));
  assert.ok(flight.closest < 20, `ends ${flight.closest} m away`);
  // Aiming at the target reproduces the automatic launch exactly.
  const aimed = simulateScene(missile, points, { ...FLIGHT_DEFAULTS, autoAim: false, heading: 0, pitch: 0 });
  const auto = simulateScene(missile, points, FLIGHT_DEFAULTS);
  close(aimed.samples.at(-1)!.x, auto.samples.at(-1)!.x, 1e-6);
  // Headings wrap: -320° is the same as 40°.
  close(simulateScene(missile, points, { ...settings, heading: -320 }).samples.at(-1)!.z, flight.samples.at(-1)!.z, 1e-6);
});
test('the launch direction can be dragged with some of its components held', () => {
  const start = angleDirection(30, 20);
  // Y held: the pitch stays, only the heading follows the pointer.
  const level = constrainDirection(start, angleDirection(120, 70), [false, true, false])!;
  close(directionAngles(level).pitch, 20, 0.05);
  close(directionAngles(level).heading, 120, 0.05);
  close(Math.hypot(...level), 1, 1e-9);
  // X held: the X component is kept exactly.
  const sideways = constrainDirection(start, angleDirection(-40, -10), [true, false, false])!;
  close(sideways[0], start[0], 1e-12);
  close(Math.hypot(...sideways), 1, 1e-9);
  // Two held: only the sign of the last one can change; all three held: nothing moves.
  const flipped = constrainDirection(start, [start[0], start[1], -start[2]], [true, true, false])!;
  close(flipped[2], -start[2], 1e-12);
  assert.equal(constrainDirection(start, [0, 1, 0], [true, true, true]), null);
});
test('launch angles follow the game: lock angle by default, launchAngleMax for off-boresight missiles', () => {
  const all = [
    ...JSON.parse(readFileSync(new URL('../Data/air-to-air-ballistics.json', import.meta.url), 'utf8')).missiles,
    ...JSON.parse(readFileSync(new URL('../Data/surface-to-air-ballistics.json', import.meta.url), 'utf8')).missiles,
  ] as Missile[];
  const byId = (id: string) => all.find((m) => m.id === id)!;
  // Target at 50°, 8.7 km away and 1.3 km below; fired at -31.5° (81.5° off), as in the report of 2026-10-08.
  const points = { launcher: [0, 5000, 0] as Vec3, target: [5608, 3659, 6684] as Vec3 };
  const settings = { ...FLIGHT_DEFAULTS, autoAim: false, heading: -31.5, pitch: 0 };
  // AIM-120A: no launchAngleMax, so the seeker must see the target at launch (55°): refused.
  assert.deepEqual(launchLimit(missile), { horizontal: 55, vertical: 55, source: 'lockAngleMax' });
  const refused = simulateScene(missile, points, settings);
  assert.match(refused.reason, /无法发射/);
  assert.equal(refused.samples.at(-1)!.t, 0);
  // AIM-120D: launchAngleMax 180° / 90°, inertial navigation and datalink: it turns round onto the target.
  const d = byId('us_aim_120d');
  assert.deepEqual(launchLimit(d), { horizontal: 180, vertical: 90, source: 'launchAngleMax' });
  const turned = simulateScene(d, points, settings);
  assert.ok(turned.closest < 20, `AIM-120D misses by ${turned.closest} m`);
  // but not straight up past its 90° vertical limit.
  assert.match(simulateScene(d, points, { ...settings, heading: 50, pitch: 89 }).reason, /无法发射/);
  // Command-guided SAMs go within 5° of the line of sight only.
  const roland = byId('sam_163mm_roland_1');
  assert.equal(launchLimit(roland)?.horizontal, 5);
  assert.equal(launchBlocked(roland, points, { ...settings, heading: 50 + 4, pitch: -8.7 }), null);
  assert.ok(launchBlocked(roland, points, { ...settings, heading: 50 + 10, pitch: -8.7 }));
});
test('a launch aircraft lets radar / datalink missiles go anywhere its radar can track the target', () => {
  const radars = JSON.parse(readFileSync(new URL('../Data/aircraft-radars.json', import.meta.url), 'utf8')).aircraft as Aircraft[];
  const plane = (id: string) => radars.find((a) => a.id === id)!;
  const all = JSON.parse(readFileSync(new URL('../Data/air-to-air-ballistics.json', import.meta.url), 'utf8')).missiles as Missile[];
  const byId = (id: string) => all.find((m) => m.id === id)!;
  const su30 = plane('su_30sm2');
  assert.equal(su30.radar.name, 'N035');
  assert.deepEqual([su30.radar.azimuth, su30.radar.elevation], [[-120, 120], [-60, 60]]);
  // The 81.5° shot of 2026-10-08: refused on missile data alone, fine with the Su-30SM2's radar on the target.
  const points = { launcher: [0, 5000, 0] as Vec3, target: [5608, 3659, 6684] as Vec3 };
  const off = { ...FLIGHT_DEFAULTS, autoAim: false, heading: -31.5, pitch: 0 };
  assert.ok(launchBlocked(missile, points, off));
  assert.equal(launchBlocked(missile, points, off, su30), null);
  assert.ok(simulateScene(missile, points, off, su30).closest < 20);
  assert.equal(launchBlocked(byId('su_r_27er'), points, off, su30), null);
  // Past the radar's ±120°, or with an F-16C's ±60° radar, it cannot be fired.
  assert.match(launchBlocked(missile, points, { ...off, heading: -100 }, su30)!.message, /跟踪范围/);
  assert.match(launchBlocked(missile, points, off, plane('f_16c_block_50'))!.message, /跟踪范围/);
  // Out of the radar's range (MiG-29 N019: 65 km).
  const far = { launcher: [0, 5000, 0] as Vec3, target: [80000, 5000, 0] as Vec3 };
  assert.match(launchBlocked(missile, far, FLIGHT_DEFAULTS, plane('mig_29_9_13'))!.message, /最大探测距离/);
  // An infrared missile without datalink still needs its own seeker on the target (R-73: 45°).
  assert.equal(needsLaunchRadar(byId('su_r_73')), false);
  assert.ok(launchBlocked(byId('su_r_73'), points, off, su30));
});
test('the result says hit, lock lost or miss, with the closest approach', () => {
  const all = JSON.parse(readFileSync(new URL('../Data/air-to-air-ballistics.json', import.meta.url), 'utf8')).missiles as Missile[];
  const r73 = all.find((m) => m.id === 'su_r_73')!;
  const at = (target: Vec3) => ({ launcher: [0, 5000, 0] as Vec3, target });
  const hit = simulateScene(missile, at([12000, 5000, 6000]), FLIGHT_DEFAULTS);
  assert.equal(hit.outcome, 'hit');
  assert.equal(hit.reason, `命中：近炸引信 ${missile.rocket.proximityFuse!.radius} m 内起爆`);
  // A fast crossing target close by leaves the R-73's ±75° seeker view.
  const lost = simulateScene(r73, at([1000, 5000, 0]), { ...FLIGHT_DEFAULTS, targetSpeed: 1800, targetHeading: 90 });
  assert.equal(lost.outcome, 'lockLost');
  assert.match(lost.reason, /^脱锁：目标超出导引头视场 ±75°（最近距离 .+）$/);
  // Far beyond its reach it simply runs out of time.
  const short = simulateScene(r73, at([40000, 5000, 0]), FLIGHT_DEFAULTS);
  assert.equal(short.outcome, 'miss');
  assert.match(short.reason, /^未命中：飞行时间耗尽（最近距离 .+ km）$/);
});
