import { test } from 'node:test';
import assert from 'node:assert/strict';
import { battlePr, ratingFactor, type UnitRatings } from '../src/replays/battle-pr';
import { emptyTargets } from '../src/replays/vehicle-statistics';
import type { BattlePerformance } from '../src/replays/core';

const battle = (fields: Partial<Extract<BattlePerformance, { status: 'available' }>>, victims?: string[], vehicle = 'germ_leopard_2a7v') =>
  ({
    status: 'available', replayId: '1', userId: '1', gameVersion: '2.59',
    kills: 0, airKills: 0, groundKills: 0, navalKills: 0, aiKills: 0, assists: 0, deaths: 0,
    score: 0, captures: 0, team: 1, teamRank: 1, teamPlayers: 16,
    ...(victims ? { vehicleStats: { complete: true, vehicles: [{ id: vehicle, name: vehicle, targets: emptyTargets(), aiKills: 0, deaths: 0, victims }] } } : {}),
    ...fields,
  }) as BattlePerformance;
const ground = { mode: 'realistic', vehicleType: 'tank' };
const air = { mode: 'realistic', vehicleType: 'aircraft' };
const points = (pr: ReturnType<typeof battlePr>) => Object.fromEntries(pr!.parts.map((p) => [p.key, [p.count, p.points]]));

test('ground battles rank captures over aircraft, main battle tanks, light vehicles, anti-aircraft and drones', () => {
  const ratings: UnitRatings = Object.fromEntries(
    ['germ_leopard_2a7v', 'us_m1a2_sep2_abrams', 'ussr_bmp_3', 'us_m247', 'f_15a'].map((id) => [id, [12, 12, 12, 12, 12]]),
  );
  const victims = ['us_m1a2_sep2_abrams', 'ussr_bmp_3', 'us_m247', 'uav_quadcopter', 'f_15a'];
  const pr = battlePr(battle({ captures: 2, airKills: 2, groundKills: 3, kills: 5 }, victims), ground, ratings);
  assert.deepEqual(points(pr), { capture: [2, 800], air: [1, 350], mbt: [1, 300], light: [1, 200], spaa: [1, 150], drone: [1, 30] });
  assert.equal(pr!.value, 1830);
  assert.equal(pr!.rated, 4);
});

test('kills of higher battle ratings count for more, lower ones for less', () => {
  assert.equal(ratingFactor(11, 12), 1.5);
  assert.equal(ratingFactor(11, 13), 2.25);
  assert.ok(Math.abs(ratingFactor(12, 11.7) - 0.885) < 0.001);
  assert.ok(ratingFactor(12, 11.7) > ratingFactor(12, 11));
  assert.equal(ratingFactor(12, 8), 0.25);
  assert.equal(ratingFactor(5, 12), 4);
  assert.equal(ratingFactor(null, 12), 1);
  const ratings: UnitRatings = { germ_leopard_2a7v: [11, 11, 11], us_m1a2_sep2_abrams: [12, 12, 12], ussr_bmp_3: [9, 10, 10] };
  const pr = battlePr(battle({ groundKills: 2, kills: 2 }, ['us_m1a2_sep2_abrams', 'ussr_bmp_3']), ground, ratings);
  assert.deepEqual(points(pr), { mbt: [1, 450], light: [1, 133.3] });
  // Aircraft in ground battles have their own battle rating.
  const plane = battlePr(battle({ airKills: 1, kills: 1 }, ['f_15a']), ground, { germ_leopard_2a7v: [11, 11, 11], f_15a: [13, 13, 13, 11, 11] });
  assert.deepEqual(points(plane), { air: [1, 350] });
});

test('kills without named targets are weighted against half a step below the room battle rating', () => {
  const ratings: UnitRatings = { germ_leopard_2a7v: [11, 11, 11] };
  const sortie = { sortieVehicles: [{ id: 'germ_leopard_2a7v', name: '' }], groundKills: 1, kills: 1 };
  // Uptier: room 12.0, opponents taken as 11.5, 0.5 above the Leopard.
  const up = battlePr(battle({ ...sortie, roomBattleRating: 12 }), ground, ratings)!;
  assert.deepEqual(points(up), { ground: [1, 306.2] });
  assert.equal(up.estimated, 1);
  // Top of the room: opponents taken as 0.5 below.
  assert.deepEqual(points(battlePr(battle({ ...sortie, roomBattleRating: 11 }), ground, ratings)), { ground: [1, 204.1] });
});

test('battles stored without kill targets count the scoreboard at base points', () => {
  const pr = battlePr(battle({ captures: 1, airKills: 1, groundKills: 3, kills: 4 }), ground, null);
  assert.deepEqual(points(pr), { capture: [1, 400], air: [1, 350], ground: [3, 750] });
  assert.equal(pr!.value, 1500);
  assert.equal(pr!.rated, 0);
});

test('air battles rank player kills over AI kills over damage to zones, which is capped', () => {
  const pr = battlePr(battle({ airKills: 2, kills: 2, aiKills: 4, zoneDamage: 15 }), air, null);
  assert.deepEqual(points(pr), { kill: [2, 600], ai: [4, 360], zone: [15, 600] });
  assert.equal(pr!.value, 1560);
});

test('naval battles and unread scoreboards have no PR', () => {
  assert.equal(battlePr(battle({ navalKills: 3 }), { mode: 'realistic', vehicleType: 'ship' }), null);
  assert.equal(battlePr({ status: 'unavailable', replayId: '1', reason: 'x' }, ground), null);
});

test('a battle PR is split by vehicle: named kills to their vehicle, the rest shared', () => {
  const stats = battle({ captures: 2, groundKills: 2, kills: 2, sortieVehicles: [{ id: 'germ_leopard_2a7v', name: '' }, { id: 'germ_puma', name: '' }] }, ['us_m1a2_sep2_abrams']);
  const pr = battlePr(stats, ground, null)!;
  // 800 for captures and 250 for the unnamed ground kill are shared; the Leopard scored the M1A2 (300).
  assert.equal(pr.value, 1350);
  assert.deepEqual(pr.byVehicle, { germ_leopard_2a7v: 825, germ_puma: 525 });
  assert.deepEqual(battlePr(battle({ captures: 1 }), ground, null)!.byVehicle, {});
});

test('named kills of vehicles without a battle rating, and unknown targets, fall back to the room', () => {
  const ratings: UnitRatings = { germ_leopard_2a7v: [11, 11, 11] };
  const pr = battlePr(battle({ groundKills: 2, kills: 2, roomBattleRating: 12 }, ['us_m1a2_sep2_abrams', '']), ground, ratings)!;
  // The M1A2 has no rating here (×1.22 against 11.5); the unknown target is left to the scoreboard (250 × 1.22).
  assert.deepEqual(points(pr), { mbt: [1, 367.4], ground: [1, 306.2] });
  assert.equal(pr.estimated, 2);
  assert.equal(pr.rated, 0);
});

test('one capture and two kills of main battle tanks of the same battle rating is about 1000', () => {
  const ratings: UnitRatings = { germ_leopard_2a7v: [11, 11, 11], us_m1a2_sep2_abrams: [11, 11, 11] };
  const victims = ['us_m1a2_sep2_abrams', 'us_m1a2_sep2_abrams'];
  assert.equal(battlePr(battle({ captures: 1, groundKills: 2, kills: 2 }, victims), ground, ratings)!.value, 1000);
});

test('hits on players count below kills, weighted by battle rating like kills', () => {
  const ratings: UnitRatings = { germ_leopard_2a7v: [11, 11, 11], us_m1a2_sep2_abrams: [12, 12, 12] };
  const stats = battle({ roomBattleRating: 12 }) as Extract<BattlePerformance, { status: 'available' }>;
  stats.vehicleStats = {
    complete: true,
    vehicles: [{
      id: 'germ_leopard_2a7v', name: '', targets: emptyTargets(), aiKills: 0, victims: [],
      severes: ['us_m1a2_sep2_abrams'], criticals: ['us_m1a2_sep2_abrams', ''],
    }],
  };
  const pr = battlePr(stats, ground, ratings)!;
  // Severe damage 90 × 1.5; critical hits 60 × 1.5 and, target unknown, 60 × 1.22 against 11.5.
  assert.deepEqual(points(pr), { severe: [1, 135], critical: [2, 163.5] });
  assert.equal(pr.value, 299);
  assert.deepEqual(pr.byVehicle, { germ_leopard_2a7v: 298.5 });
});

test('assists count below kills, weighted by the room like kills without a named target', () => {
  const ratings: UnitRatings = { germ_leopard_2a7v: [11, 11, 11] };
  const sortie = { sortieVehicles: [{ id: 'germ_leopard_2a7v', name: '' }], assists: 2, roomBattleRating: 12 };
  assert.deepEqual(points(battlePr(battle(sortie), ground, ratings)), { assist: [2, 244.9] });
  assert.deepEqual(points(battlePr(battle({ assists: 1 }), air, null)), { assist: [1, 100] });
});

test('in air battles a player shot down counts like a main battle tank destroyed in a ground battle', () => {
  const ratings: UnitRatings = { germ_leopard_2a7v: [11, 11, 11], us_m1a2_sep2_abrams: [11, 11, 11], f_15a: [11, 11, 11], mig_29_9_12: [11, 11, 11] };
  const tank = battlePr(battle({ groundKills: 1, kills: 1 }, ['us_m1a2_sep2_abrams']), ground, ratings)!;
  const plane = battlePr(battle({ airKills: 1, kills: 1 }, ['mig_29_9_12'], 'f_15a'), air, ratings)!;
  assert.equal(plane.value, tank.value);
  assert.equal(plane.value, 300);
  // A target the class table does not know yet is not counted again from the scoreboard.
  assert.equal(battlePr(battle({ airKills: 1, kills: 1 }, ['new_jet'], 'f_15a'), air, ratings)!.value, 300);
  assert.equal(battlePr(battle({ groundKills: 1, kills: 1 }, ['new_tank']), ground, ratings)!.value, 250);
});

test('scout drones and killstreak aircraft get no share; destroying a scout drone counts as a drone', () => {
  const stats = battle(
    { captures: 1, groundKills: 1, kills: 1, sortieVehicles: [{ id: 'germ_leopard_2a7v', name: '' }, { id: 'ucav_recon_micro', name: '' }, { id: 'f_16a_block_15_adf_germany_killstreak', name: '' }] },
    ['ucav_recon_micro_flir'],
  );
  const pr = battlePr(stats, ground, null)!;
  assert.deepEqual(points(pr), { capture: [1, 400], drone: [1, 30] });
  assert.deepEqual(pr.byVehicle, { germ_leopard_2a7v: 430 });
});
