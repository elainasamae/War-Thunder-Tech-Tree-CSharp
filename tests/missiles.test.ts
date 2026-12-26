import { MISSILE_LIMIT, flightSlots } from '../src/missiles/comparison.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  atmosphere,
  motor,
  simulate,
  DEFAULTS,
  guidance,
  lockAt,
  type Dataset,
} from '../src/missiles/physics';
const data: Dataset = JSON.parse(fs.readFileSync('Data/air-to-air-ballistics.json', 'utf8'));
const aim = data.missiles.find((m) => m.id === 'us_aim_120a')!;
test('staged motor respects burn boundaries and interpolates the extracted masses', () => {
  const r = aim.rocket;
  assert.equal(motor(r, 0).thrust, r.force);
  assert.equal(motor(r, r.timeFire).thrust, r.force1);
  assert.equal(motor(r, r.timeFire).mass, r.massEnd);
  assert.equal(motor(r, r.timeFire + (r.timeFire1 ?? 0) + 1).thrust, 0);
  assert.equal(motor(r, r.timeFire / 2).mass, (r.mass + (r.massEnd ?? r.mass)) / 2);
});
test('standard atmosphere and seeker classification preserve actual game distinctions', () => {
  assert.ok(Math.abs(atmosphere(0).density - 1.225) < 0.002);
  assert.ok(atmosphere(10000).density < atmosphere(1000).density);
  assert.equal(guidance(aim), '主动雷达');
  assert.equal(guidance(data.missiles.find((m) => m.id === 'su_r_73')!), '红外');
});
test('every extracted missile produces finite bounded samples; integration converges', () => {
  for (const m of data.missiles) {
    const f = simulate(m, DEFAULTS);
    assert.ok(f.samples.length > 1, m.id);
    assert.ok(
      f.samples.every((s) => Object.values(s).every(Number.isFinite)),
      m.id,
    );
    assert.ok(f.samples.at(-1)!.t <= m.rocket.timeLife + 0.1, m.id);
  }
  const a = simulate(aim, DEFAULTS, 0.02),
    b = simulate(aim, DEFAULTS, 0.01);
  assert.ok(Math.abs(a.closest - b.closest) < 200);
  assert.ok(Math.abs(a.peakSpeed - b.peakSpeed) / b.peakSpeed < 0.01);
  assert.notDeepEqual(simulate(aim, { ...DEFAULTS, launchAltitude: 1000 }).samples, a.samples);
});

test('new propulsion fields preserve ignition delay and instantaneous mass changes', () => {
  const phoenix = data.missiles.find((m) => m.id === 'us_aim_54c')!;
  assert.equal(motor(phoenix.rocket, 0.2).thrust, 0);
  assert.equal(motor(phoenix.rocket, 0.5).thrust, phoenix.rocket.motorStages![0].force);
  const fireflash = data.missiles.find((m) => m.id === 'uk_fireflash')!;
  assert.equal(motor(fireflash.rocket, 2).mass, 90);
});

test('missiles with loft parameters loft by themselves, higher the farther the target', () => {
  // Current game data calls the block selfHomingAutopilot.
  const ap = (aim.rocket.guidance!.guidanceAutopilot ?? aim.rocket.guidance!.selfHomingAutopilot)!;
  assert.ok(ap.loftEnabled && ap.loftElevation && ap.loftTargetElevation !== undefined);
  const peak = (distance: number, m = aim) => {
    const f = simulate(m, { ...DEFAULTS, distance, launchAltitude: 8000, targetAltitude: 8000 });
    assert.equal(f.outcome, 'hit', `${distance} m`);
    return f.peakAltitude - 8000;
  };
  // Close in the target is soon loftTargetElevation below the missile, so it barely climbs.
  const near = peak(10000), mid = peak(30000), far = peak(60000);
  assert.ok(near < 500 && mid > 1500 && far > mid + 1000, `${near} / ${mid} / ${far}`);
  // The same shot without loft stays level.
  const flat = structuredClone(aim);
  (flat.rocket.guidance!.guidanceAutopilot ?? flat.rocket.guidance!.selfHomingAutopilot)!.loftEnabled = false;
  assert.ok(peak(60000, flat) < 300);
  // Loft never exceeds loftElevation.
  const f = simulate(aim, { ...DEFAULTS, distance: 60000, launchAltitude: 8000, targetAltitude: 8000 });
  assert.ok(Math.max(...f.samples.map((s) => s.flightPathAngle)) <= ap.loftElevation! + 1);
});

test('the lock state changes over the flight: inertial and datalink, then the seeker locks, or it loses the target', () => {
  // AIM-120A at 20 km: datalink until its receiver range (16 km), then active radar.
  const f = simulate(aim, DEFAULTS);
  assert.deepEqual(
    f.lockPhases.map((p) => p.label),
    ['惯性导航 + 数据链 · 制导未启动', '惯性导航 + 数据链', '主动雷达锁定'],
  );
  const active = f.lockPhases[2];
  const range = aim.rocket.guidance!.radarSeeker!.receiver!.range!;
  const at = f.samples.find((s) => s.t >= active.t)!;
  assert.ok(Math.abs(at.distance - range) < 200, `${at.distance} m at lock`);
  assert.equal(lockAt(f, 0), '惯性导航 + 数据链 · 制导未启动');
  assert.equal(lockAt(f, active.t + 1), '主动雷达锁定');
  // An infrared missile is locked from launch.
  const r73 = data.missiles.find((m) => m.id === 'su_r_73')!;
  assert.equal(lockAt(simulate(r73, { ...DEFAULTS, distance: 8000 }), 5), '红外锁定');
  // A lost lock is the last state (AIM-54C at a target crossing 6 km ahead, level at 5 km: it leaves the seeker's view).
  const phoenix = simulate(data.missiles.find((m) => m.id === 'us_aim_54c')!, { ...DEFAULTS, launchAltitude: 5000, targetAltitude: 5000, targetCourse: 90, distance: 6000 });
  assert.equal(phoenix.outcome, 'lockLost');
  assert.equal(phoenix.lockPhases.at(-1)!.label, '脱锁');
});

test('a missile keeps its colour while others are added and removed', () => {
  assert.equal(MISSILE_LIMIT, 10);
  const first = flightSlots({}, ['a', 'b', 'c']);
  assert.deepEqual(first, { a: 0, b: 1, c: 2 });
  const removed = flightSlots(first, ['a', 'c']);
  assert.deepEqual(removed, { a: 0, c: 2 });
  assert.deepEqual(flightSlots(removed, ['a', 'c', 'd', 'e']), { a: 0, c: 2, d: 1, e: 3 });
  assert.deepEqual(flightSlots(first, ['x', 'constructor']), { x: 0, constructor: 1 });
});
