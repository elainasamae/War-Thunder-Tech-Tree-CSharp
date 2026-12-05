import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardPlayer, modeName, vehicleImageUrl, withCardFields, withKnownPlayer } from '../src/replays/card';
import { missionParts } from '../src/replays/mission-label';
import { queryFromParams, type BattlePerformance, type ReplayResult } from '../src/replays/core';

const available = (replayId: string, extra: Partial<BattlePerformance> = {}) =>
  ({
    status: 'available', replayId, userId: '108960313', gameVersion: '2.59', kills: 3, airKills: 0, groundKills: 3,
    navalKills: 0, aiKills: 0, assists: 1, deaths: 2, score: 1200, captures: 0, team: 1, teamRank: 2, teamPlayers: 16,
    // The scoreboard's matchmaking vehicle, not what was spawned.
    usedVehicles: [{ id: 'us_nasams_fcs', name: 'NASAMS 3 雷达车' }],
    sortieVehicles: [{ id: 'us_m1a2_sep2_abrams', name: 'M1A2 SEP V2' }],
    sortieVehiclesComplete: true,
    ...extra,
  }) as BattlePerformance;
const result = (performances: BattlePerformance[]): ReplayResult => ({
  nickname: 'llakumetsull@live',
  fetchedAt: '2026-10-11T08:00:00.000Z',
  items: [
    { id: '2', mission: '[Domination] Poland', startTime: 1791000000, duration: 900, mode: 'realistic', vehicleType: 'tank', url: 'https://warthunder.com/en/tournament/replay/2' },
    { id: '1', mission: '[Operation] Sinai', startTime: 1790990000, duration: 1500, mode: 'realistic', vehicleType: 'aircraft', url: 'https://warthunder.com/en/tournament/replay/1' },
  ],
  battlePerformances: performances,
});

test('maps and modes have readable Chinese names, keeping unknown text as it is', () => {
  assert.deepEqual(missionParts('[Domination] Poland', 'tank'), { map: '波兰', type: '战区控制' });
  assert.equal(missionParts('[Domination] Some New Map').map, 'Some New Map');
  assert.equal(missionParts('Custom mission').type, null);
  assert.equal(modeName({ mode: 'realistic', vehicleType: 'tank' }), '陆战历史 RB');
  assert.equal(modeName({ mode: 'simulation', vehicleType: 'aircraft' }), '空战全真 SB');
  assert.equal(modeName({ mode: '', vehicleType: '' }), '模式未知');
});

test('the player comes from the newest readable battle, with the official spelling and squadron tag', () => {
  const unavailable = { status: 'unavailable', replayId: '2', reason: '回放已过期' } as BattlePerformance;
  const card = withCardFields(result([unavailable, available('1', { playerName: 'llAkumetsull@live', clanTag: '^WRTMD^' })]), 5);
  assert.deepEqual(card.player, { id: '108960313', nickname: 'llAkumetsull@live', verified: true, avatarUrl: null, squadron: { tag: '^WRTMD^', name: null }, exists: true });
  assert.equal(card.requestedCount, 5);
  assert.equal(card.returnedCount, 2);
  assert.equal(card.partial, false);
  // The unreadable newest battle stays first; nothing older takes its place.
  assert.deepEqual(card.items.map((i) => i.id), ['2', '1']);
  assert.equal(card.items[0].mapName, '波兰');
  assert.equal(card.items[0].modeName, '陆战历史 RB');
  assert.equal(card.items[0].startTimeIso, '2026-10-03T04:00:00.000Z');
  // Cards list the spawned vehicles, never the matchmaking-only lineup vehicle.
  const card1 = card.battlePerformances![1] as Extract<BattlePerformance, { status: 'available' }>;
  assert.deepEqual(card1.usedVehicles, [{ id: 'us_m1a2_sep2_abrams', name: 'M1A2 SEP V2', imageUrl: 'https://static.encyclopedia.warthunder.com/slots/us_m1a2_sep2_abrams.png' }]);
  assert.equal(card1.usedVehiclesComplete, true);
  const unknown = withCardFields(result([available('2', { sortieVehicles: undefined, sortieVehiclesComplete: undefined })]), 1).battlePerformances![0] as typeof card1;
  assert.deepEqual([unknown.usedVehicles, unknown.usedVehiclesComplete], [[], false]);
  assert.equal(vehicleImageUrl('../x'), null);
});

test('without a readable battle the player is unconfirmed; stored battles without the new fields keep the ID', () => {
  assert.deepEqual(cardPlayer('Someone', []), { id: null, nickname: 'Someone', verified: false, avatarUrl: null, squadron: null, exists: null });
  assert.deepEqual(cardPlayer('someone', [available('1')]), { id: '108960313', nickname: 'someone', verified: false, avatarUrl: null, squadron: null, exists: true });
  const stopped = withCardFields({ ...result([]), performanceFilter: { requested: 5, scanned: 400, stopped: 'timeout' } }, 5);
  assert.equal(stopped.partial, true);
});

test('a query without a battle count asks for the latest battle', () => {
  assert.equal(queryFromParams(new URLSearchParams('nickname=a')).limit, 1);
});

test('without battles in the archive, battles the site kept earlier still identify the player; unknown stays unknown', async () => {
  const empty = withCardFields(result([]), 5);
  assert.equal(empty.player.exists, null);
  const kept = [
    { ...available('7', { playerName: 'Someone', clanTag: '=ABC=' }), startTime: 1760000000 },
    { ...available('6', { playerName: 'Someone' }), startTime: 1750000000 },
  ] as (Extract<BattlePerformance, { status: 'available' }> & { startTime: number })[];
  const known = await withKnownPlayer(empty, async () => ({ battles: kept }));
  assert.deepEqual(known.player, {
    id: '108960313', nickname: 'Someone', verified: true, avatarUrl: null,
    squadron: { tag: '=ABC=', name: null }, exists: true, lastBattleAt: '2025-10-09T08:53:20.000Z',
  });
  const never = await withKnownPlayer(empty, async () => ({ battles: [] }));
  assert.deepEqual(never.player, empty.player);
  // A store error never turns into "does not exist".
  const failing = await withKnownPlayer(empty, async () => { throw new Error('db down'); });
  assert.equal(failing.player.exists, null);
});
