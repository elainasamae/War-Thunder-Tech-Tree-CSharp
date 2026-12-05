import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  simulate,
  SURFACE_DEFAULTS,
  matchesMissile,
  missileName,
  type Dataset,
  type Missile,
} from '../src/missiles/physics';
const surface: Dataset = JSON.parse(fs.readFileSync('Data/surface-to-air-ballistics.json', 'utf8'));

test('surface catalog preserves ground launch variants, game translations and the common snapshot', () => {
  const ids = new Set<string>();
  for (const category of ['air-to-air', 'air-to-ground', 'surface-to-air']) {
    const data: Dataset = JSON.parse(fs.readFileSync(`Data/${category}-ballistics.json`, 'utf8'));
    assert.equal(data.commit, surface.commit);
    for (const m of data.missiles) {
      assert.ok(!ids.has(m.id), m.id);
      ids.add(m.id);
    }
  }
  for (const id of [
    'sam_239mm_9m331',
    'sam_152mm_mim146',
    'sam_163mm_roland_3',
    'sam_70mm_fim_92e',
    'sam_70mm_fim_92k',
    'sam_us_aim_120c_7_sam',
    'sam_380mm_aster_30',
    'sam_239mm_hq17',
  ])
    assert.ok(
      surface.missiles.some((m) => m.id === id),
      id,
    );
  const hn = surface.missiles.find((m) => m.id === 'sam_72mm_hn_6')!;
  assert.equal(missileName(hn), '红缨-6');
  assert.ok(matchesMissile(hn, 'HN6'));
  assert.ok(matchesMissile(hn, '红缨6'));
  assert.ok(surface.missiles.every((m) => m.nameZh && m.nameSource === 'units_weaponry.csv'));
  assert.ok(!surface.missiles.some((m) => m.rocket.guidanceType === 'sns'));
});

test('every surface missile launches from a stationary platform with finite trajectories', () => {
  for (const missile of surface.missiles) {
    assert.equal(missile.category, 'surface-to-air');
    assert.ok(missile.source.includes(surface.commit));
    assert.ok(missile.source.includes('groundmodels_weapons'));
    const flight = simulate(missile, SURFACE_DEFAULTS);
    assert.ok(flight.samples.length > 1, missile.id);
    assert.ok(
      flight.samples.every((s) => Object.values(s).every(Number.isFinite)),
      missile.id,
    );
    assert.equal(flight.samples[0].speed, (missile.rocket.startSpeed ?? 0) * 3.6);
    assert.equal(flight.samples[0].y, 0);
    assert.ok(
      flight.samples.some((s) => s.y > 0),
      missile.id,
    );
    assert.notEqual(flight.reason, '数值计算停止', missile.id);
  }
});

test('zero-ejection missiles wait on the launchpad and retain vertical launch attitude', () => {
  const base = surface.missiles.find((m) => m.id === 'sam_152mm_mim146')!;
  const missile: Missile = {
    ...base,
    rocket: {
      ...base.rocket,
      startSpeed: 0,
      motorStages: [{ start: 0.5, duration: 2, force: 5000, massStart: 35, massEnd: 30 }],
    },
  };
  const flight = simulate(missile, { ...SURFACE_DEFAULTS, launchAngle: 90 });
  for (const sample of flight.samples.filter((s) => s.t < 0.5)) {
    assert.equal(sample.speed, 0);
    assert.equal(sample.mach, 0);
    assert.equal(sample.y, 0);
    assert.equal(sample.totalAngleOfAttack, 0);
    assert.ok(Math.abs(sample.bodyY - 1) < 1e-10);
  }
  assert.ok(flight.samples.some((s) => s.y > 0 && s.thrust > 0));
  assert.notEqual(flight.reason, '数值计算停止');
});
