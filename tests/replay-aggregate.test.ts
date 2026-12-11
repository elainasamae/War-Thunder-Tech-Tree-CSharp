import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateVehicles,
  UNASSIGNED,
  UNASSIGNED_NAME,
  killDeathRatio,
  emptyTargets,
  parseVehicleStats,
  summarizeVehicleEvents,
  targetClass,
} from '../src/replays/vehicle-statistics';
import type { BattlePerformance, VehicleBattleStats } from '../src/replays/core';
import type { WireEvent } from '../src/replays/timeline-packets';
const performance = (id: string, kills: number, vehicles: string[]): BattlePerformance => ({
  status: 'available',
  replayId: id,
  userId: '1',
  gameVersion: '2.59',
  kills,
  aiKills: 0,
  airKills: kills,
  groundKills: 0,
  navalKills: 0,
  assists: 0,
  deaths: 1,
  score: 100,
  captures: 0,
  team: 1,
  teamRank: 1,
  teamPlayers: 16,
  sortieVehicles: vehicles.map((id) => ({ id, name: id })),
  sortieVehiclesComplete: true,
});
const detail = (id: string, targets = emptyTargets()): VehicleBattleStats => ({
  complete: true,
  vehicles: [{ id, name: id, targets, aiKills: 0 }],
});
test('target classes use gameplay unitClass, including attack aircraft and helicopters with fighter flightmodel type', () => {
  assert.equal(targetClass('f_15a'), 'fighter');
  assert.equal(targetClass('f_15e'), 'attacker');
  assert.equal(targetClass('su_25'), 'attacker');
  assert.equal(targetClass('b-29'), 'bomber');
  assert.equal(targetClass('ah_64d'), 'helicopter');
  assert.equal(targetClass('unknown_aircraft'), 'unknown');
});
test('only verified enemy player kills are classified; bots, unknown identity, self loss, intercepted missiles and duplicates stay separate', () => {
  const players = new Map([
    [0, { userId: '1', name: 'me' }],
    [1, { userId: '2', name: 'other' }],
    [2, { userId: '18446744073709551614', name: 'coop/Bot1' }],
  ]);
  const kill: WireEvent = {
    slot: 0,
    kind: 'kill',
    timeMs: 100,
    vehicle: 'f_15a',
    targetSlot: 1,
    targetVehicle: 'su_25',
  };
  const events: WireEvent[] = [
    kill,
    { ...kill },
    { ...kill, timeMs: 200, targetSlot: 2, targetVehicle: 'f_15a' },
    { ...kill, timeMs: 300, targetSlot: 3 },
    { ...kill, timeMs: 400, targetSlot: 0 },
    { ...kill, timeMs: 500, targetWeapon: 'aim_9m' },
    { ...kill, timeMs: 600, kind: 'critical' },
    { ...kill, timeMs: 700, targetVehicle: 'unknown_model' },
  ];
  const value = summarizeVehicleEvents(0, events, players, ['f_15a'], true).vehicles[0];
  assert.equal(value.targets.attacker, 1);
  assert.equal(value.targets.unknown, 1);
  assert.equal(value.aiKills, 1);
  assert.equal(value.targets.fighter, 0);
  // Hits on players are kept for the PR, not counted as kills.
  assert.deepEqual(value.criticals, ['su_25']);
  assert.deepEqual(value.severes, []);
  const changed = summarizeVehicleEvents(
    0,
    [
      { ...kill, targetIdentity: { userId: '18446744073709551614', name: 'coop/Bot1' } },
      { ...kill, timeMs: 900, actorIdentity: { userId: '99', name: 'old' } },
    ],
    players,
    ['f_15a'],
    true,
  );
  assert.equal(changed.vehicles[0].aiKills, 1);
  assert.equal(changed.vehicles[0].targets.attacker, 0);
});
test('one game per model and replay; multiple vehicles do not inherit each others kills and official missing categories reconcile without duplication', () => {
  const a = performance('1', 5, ['f_15a']),
    b = performance('2', 3, ['f_15a', 'f_16c']);
  const details = {
    '1': detail('f_15a', { ...emptyTargets(), fighter: 2, attacker: 1, bomber: 1 }),
    '2': {
      complete: true,
      vehicles: [
        { id: 'f_16c', name: 'F-16', targets: { ...emptyTargets(), fighter: 1 }, aiKills: 0 },
      ],
    } satisfies VehicleBattleStats,
  };
  const summary = aggregateVehicles(
    [a, b, a, { status: 'unavailable', replayId: '3', reason: 'missing' }],
    details,
  );
  assert.equal(summary.available, 2);
  assert.equal(summary.kills, 8);
  const f15 = summary.rows.find((r) => r.id === 'f_15a')!;
  assert.equal(f15.games.size, 2);
  assert.equal(f15.kills, 5);
  assert.equal(f15.targets.unknown, 1);
  assert.equal(summary.rows.find((r) => r.id === 'f_16c')!.kills, 1);
  assert.equal(summary.rows.find((r) => r.id === '__unassigned__')!.kills, 2);
  assert.equal(
    summary.rows.reduce((sum, r) => sum + r.kills, 0),
    8,
  );
});
test('scoreboard zero and AI kills cannot become player kills; inconsistent events are not arbitrarily divided', () => {
  const a = performance('1', 0, ['f_15a']);
  if (a.status === 'available') a.aiKills = 18;
  const summary = aggregateVehicles([a], {
    '1': detail('f_15a', { ...emptyTargets(), fighter: 5 }),
  });
  assert.equal(summary.conflicts, 1);
  assert.equal(summary.rows[0].kills, 0);
  assert.equal(summary.rows[0].aiKills, 18);
  assert.equal(
    parseVehicleStats({
      complete: true,
      vehicles: [{ id: 'x', name: 'x', targets: { ...emptyTargets(), fighter: -1 }, aiKills: 0 }],
    }),
    undefined,
  );
});

test('missing settlement counters retain verified event totals consistently with vehicle rows', () => {
  const a = performance('1', 0, ['f_15a']);
  if (a.status === 'available') {
    a.kills = null;
    a.aiKills = null;
  }
  const details = detail('f_15a', { ...emptyTargets(), attacker: 1 });
  details.vehicles[0].aiKills = 2;
  const summary = aggregateVehicles([a], { '1': details });
  assert.equal(summary.kills, 1);
  assert.equal(summary.aiKills, 2);
  assert.equal(summary.unknownScores, 1);
  assert.equal(summary.unknownAiScores, 1);
  assert.equal(
    summary.rows.reduce((sum, row) => sum + row.kills, 0),
    summary.kills,
  );
});
test('deaths follow the official count, split by the vehicles lost in the events, and give a KD per vehicle', () => {
  const a = performance('1', 4, ['f_15a']), // one vehicle: its official death is its own
    b = { ...performance('2', 3, ['f_15a', 'f_16c']), deaths: 2 };
  const details: Record<string, VehicleBattleStats> = {
    '2': {
      complete: true,
      vehicles: [
        { id: 'f_15a', name: 'f_15a', targets: { ...emptyTargets(), fighter: 2 }, aiKills: 0, deaths: 1 },
        { id: 'f_16c', name: 'f_16c', targets: { ...emptyTargets(), fighter: 1 }, aiKills: 0, deaths: 1 },
      ],
    },
  };
  const summary = aggregateVehicles([a, b], details);
  assert.equal(summary.deaths, 3);
  const f15 = summary.rows.find((r) => r.id === 'f_15a')!, f16 = summary.rows.find((r) => r.id === 'f_16c')!;
  assert.deepEqual([f15.kills, f15.deaths, f16.kills, f16.deaths], [6, 2, 1, 1]);
  assert.equal(killDeathRatio(f15.kills, f15.deaths), 3);
  // No deaths counts as one.
  assert.equal(killDeathRatio(5, 0), 5);
  // Statistics saved before deaths were kept still parse; two vehicles and two deaths: one loss each.
  const old = aggregateVehicles([b], { '2': { complete: true, vehicles: details['2'].vehicles.map(({ deaths, ...v }) => v) } });
  assert.deepEqual(old.rows.filter((r) => r.deaths).map((r) => [r.id, r.deaths]), [['f_15a', 1], ['f_16c', 1]]);
  // With three deaths it cannot be told which vehicle died twice: they wait in the unassigned row.
  const unsure = aggregateVehicles([{ ...b, deaths: 3 } as BattlePerformance], { '2': { complete: true, vehicles: details['2'].vehicles.map(({ deaths, ...v }) => v) } });
  assert.equal(unsure.rows.find((r) => r.id === '__unassigned__')!.deaths, 3);
});
test('timeline summaries count the vehicle the player was lost in', () => {
  const events = [
    { timeMs: 1000, slot: 3, kind: 'death', vehicle: 'f_16c', attackerSlot: 4 },
    { timeMs: 1000, slot: 3, kind: 'death', vehicle: 'f_16c', attackerSlot: 4 },
    { timeMs: 5000, slot: 5, kind: 'death', vehicle: 'mig_29' },
  ] as WireEvent[];
  const stats = summarizeVehicleEvents(3, events, new Map(), ['f_16c'], true);
  assert.equal(stats.vehicles.find((v) => v.id === 'f_16c')!.deaths, 1);
  assert.ok(parseVehicleStats(stats));
});
test('spawned vehicles settle single-vehicle battles and one loss each; the matchmaking vehicle alone settles nothing', () => {
  // Packet sorties complete: one vehicle spawned.
  const single = {
    ...performance('1', 3, []),
    sortieVehicles: [{ id: 'su_30sm2', name: '苏-30SM2' }],
    sortieVehiclesComplete: true,
    deaths: 1,
  };
  // Three vehicles spawned, three deaths, kills not yet split by events.
  const three = {
    ...performance('2', 4, []),
    deaths: 3,
    sortieVehicles: [
      { id: 't_90m', name: 'T-90M' },
      { id: 't_80bvm', name: 'T-80BVM' },
      { id: 'ka_52', name: '卡-52' },
    ],
    sortieVehiclesComplete: true,
  };
  // The scoreboard's usedVehicles is the lineup vehicle that set the matchmaking rank (a NASAMS
  // radar the player never drove, in a real battle); the spawned vehicles are unknown.
  const lineupOnly = {
    ...performance('3', 1, []),
    deaths: 1,
    sortieVehiclesComplete: false,
    usedVehicles: [{ id: 'us_nasams_fcs', name: 'NASAMS 3 雷达车' }],
  };
  const summary = aggregateVehicles([single, three, lineupOnly]);
  const row = (id: string) => summary.rows.find((r) => r.id === id);
  assert.deepEqual([row('su_30sm2')!.kills, row('su_30sm2')!.deaths], [3, 1]);
  assert.deepEqual([row('t_90m')!.deaths, row('t_80bvm')!.deaths, row('ka_52')!.deaths], [1, 1, 1]);
  assert.equal(row('us_nasams_fcs'), undefined);
  assert.equal(row(UNASSIGNED)!.name, UNASSIGNED_NAME);
  assert.deepEqual([row(UNASSIGNED)!.kills, row(UNASSIGNED)!.deaths, row(UNASSIGNED)!.games.size], [5, 1, 2]);
  assert.equal(summary.deaths, 5);
});
