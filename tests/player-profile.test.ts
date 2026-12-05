import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playerProfile, vehicleKind, type ProfileBattle } from '../src/replays/player-profile';
import { emptyTargets } from '../src/replays/vehicle-statistics';

const battle = (replayId: string, startTime: number, outcome: 'victory' | 'defeat' | 'unknown', used: string[], k: { kills: number; aiKills: number; deaths: number; score?: number }, vehicleStats?: unknown) =>
  ({
    status: 'available', replayId, userId: '1', gameVersion: '2.59', startTime, outcome,
    kills: k.kills, airKills: 0, groundKills: k.kills, navalKills: 0, aiKills: k.aiKills, assists: 1, deaths: k.deaths,
    score: k.score ?? 1000, captures: 0, team: 1, teamRank: 1, teamPlayers: 16,
    sortieVehicles: used.map((id) => ({ id, name: id.toUpperCase() })),
    sortieVehiclesComplete: true,
    ...(vehicleStats ? { vehicleStats } : {}),
  }) as ProfileBattle;

test('every vehicle gets its battles, wins, kills by class, AI kills and deaths', () => {
  const split = {
    complete: true,
    vehicles: [
      { id: 'us_m1a2_sep2_abrams', name: 'M1A2', targets: { ...emptyTargets(), ground: 2 }, aiKills: 0, deaths: 1 },
      { id: 'f_15a', name: 'F-15A', targets: { ...emptyTargets(), fighter: 1, helicopter: 1 }, aiKills: 1, deaths: 1 },
    ],
  };
  const profile = playerProfile([
    battle('1', 100, 'victory', ['f_15a'], { kills: 3, aiKills: 2, deaths: 1 }),
    battle('2', 200, 'defeat', ['f_15a'], { kills: 1, aiKills: 0, deaths: 1 }),
    battle('3', 300, 'victory', ['us_m1a2_sep2_abrams', 'f_15a'], { kills: 4, aiKills: 1, deaths: 2 }, split),
    // A battle read twice counts once.
    battle('1', 100, 'victory', ['f_15a'], { kills: 3, aiKills: 2, deaths: 1 }),
  ]);
  assert.equal(profile.battles, 3);
  assert.equal(profile.wins, 2);
  assert.equal(profile.losses, 1);
  assert.equal(profile.kills, 8);
  assert.equal(profile.aiKills, 3);
  assert.equal(profile.deaths, 4);
  assert.equal(profile.kd, 2);
  assert.equal(profile.since, 100);
  assert.equal(profile.until, 300);
  assert.equal(profile.unassigned, null);
  const f15 = profile.rows.find((r) => r.id === 'f_15a')!;
  assert.deepEqual([f15.battles, f15.wins, f15.losses, f15.kills, f15.aiKills, f15.deaths, f15.lastPlayed], [3, 2, 1, 6, 3, 3, 300]);
  assert.equal(f15.targets.fighter, 1);
  assert.equal(f15.targets.helicopter, 1);
  assert.equal(f15.kind, 'air');
  // Events of battle 3 (fighter + helicopter) and the scoreboard of single-vehicle battles 1 and 2.
  assert.deepEqual([f15.air, f15.ground, f15.naval], [2, 4, 0]);
  assert.equal(f15.country, 'usa');
  const abrams = profile.rows.find((r) => r.id === 'us_m1a2_sep2_abrams')!;
  assert.deepEqual([abrams.battles, abrams.kills, abrams.deaths, abrams.kind], [1, 2, 1, 'ground']);
  assert.equal(abrams.winRate, 1);
});

test('multi-vehicle battles without replay events stay unassigned but count in the totals', () => {
  const profile = playerProfile([battle('9', 10, 'unknown', ['f_15a', 'us_m1a2_sep2_abrams'], { kills: 2, aiKills: 0, deaths: 1 })]);
  assert.deepEqual(profile.unassigned, { battles: 1, kills: 2, aiKills: 0, deaths: 1 });
  assert.equal(profile.kills, 2);
  assert.equal(profile.winRate, null);
  assert.ok(profile.rows.every((r) => r.kills === 0 && r.battles === 1));
  assert.equal(vehicleKind('ah_64d'), 'helicopter');
  assert.equal(vehicleKind('unknown_thing'), 'other');
});

test('scout drones and killstreak aircraft are not listed as vehicles', () => {
  const profile = playerProfile([
    battle('1', 100, 'victory', ['us_m1a2_sep2_abrams', 'ucav_recon_micro'], { kills: 0, aiKills: 0, deaths: 1 }),
    battle('2', 200, 'victory', ['us_m1a2_sep2_abrams', 'f_16a_block_15_adf_killstreak'], { kills: 0, aiKills: 0, deaths: 0 }),
  ]);
  assert.deepEqual(profile.rows.map((r) => r.id), ['us_m1a2_sep2_abrams']);
  assert.equal(profile.battles, 2);
});

test('Assault battles stay out of the profile', () => {
  const pr = (value: number) => ({ value, byVehicle: { us_m1a2_sep2_abrams: value } });
  const profile = playerProfile([
    { ...battle('1', 100, 'victory', ['us_m1a2_sep2_abrams'], { kills: 2, aiKills: 0, deaths: 1 }), vehicleType: 'tank', pr: pr(1000) },
    { ...battle('2', 200, 'victory', ['us_m1a2_sep2_abrams'], { kills: 0, aiKills: 50, deaths: 0 }), vehicleType: '', pr: pr(5000) },
  ]);
  assert.equal(profile.pr, 1000);
  assert.equal(profile.rows[0].pr, 1000);
  assert.deepEqual([profile.battles, profile.wins, profile.until], [1, 1, 100]);
  assert.deepEqual([profile.rows[0].battles, profile.rows[0].wins, profile.rows[0].winRate], [1, 1, 1]);
  assert.equal(profile.aiKills, 0);
  assert.equal(profile.kills, 2);
});
