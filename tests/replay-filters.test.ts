import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  battleMatches,
  queryFromParams,
  vehicleSearchText,
  type BattlePerformance,
  type Replay,
} from '../src/replays/core';
import { recentReplays } from '../src/replays/recent-replays';
import { availableReplays } from '../src/replays/available-replays';

const base = { nickname: 'popPower', limit: '10', mode: 'all' };
const parse = (extra: Record<string, string>) => queryFromParams(new URLSearchParams({ ...base, ...extra }));

test('filters are validated: nation list, vehicle text, ordered date range', () => {
  assert.deepEqual(parse({ country: 'ussr', vehicle: ' 苏-30 ', from: '1759881600', to: '1759967999' }), {
    nickname: 'popPower',
    limit: 10,
    mode: 'all',
    country: 'ussr',
    vehicle: '苏-30',
    from: 1759881600,
    to: 1759967999,
  });
  assert.deepEqual(parse({}), { nickname: 'popPower', limit: 10, mode: 'all' });
  assert.throws(() => parse({ country: 'mars' }), /国家无效/);
  assert.throws(() => parse({ vehicle: '---' }), /载具名称/);
  assert.throws(() => parse({ vehicle: 'x'.repeat(65) }), /载具名称/);
  assert.throws(() => parse({ from: '-5' }), /日期范围无效/);
  assert.throws(() => parse({ from: '200', to: '100' }), /开始日期不能晚于结束日期/);
});

const scoreboard = (extra: Partial<Extract<BattlePerformance, { status: 'available' }>> = {}) =>
  ({
    status: 'available',
    replayId: '1',
    userId: '1',
    gameVersion: '2.59',
    kills: 2,
    airKills: 2,
    groundKills: 0,
    navalKills: 0,
    aiKills: 0,
    assists: 0,
    deaths: 1,
    score: 100,
    captures: 0,
    team: 1,
    teamRank: 1,
    teamPlayers: 16,
    playerCountries: ['ussr'],
    usedVehicles: [
      { id: 'su_30sm2', name: '' },
      { id: 'mig_29_9_13', name: '' },
    ],
    ...extra,
  }) as BattlePerformance;

test('nation and vehicle filters read the scoreboard vehicles by ID or Chinese name', () => {
  const names: Record<string, string> = { su_30sm2: '苏-30SM2', mig_29_9_13: '米格-29（9-13）' };
  const nameOf = (id: string) => names[id];
  assert.equal(vehicleSearchText('Ｆ-15 A'), 'f15a');
  assert.ok(battleMatches({ country: 'ussr' }, scoreboard()));
  assert.ok(!battleMatches({ country: 'usa' }, scoreboard()));
  assert.ok(battleMatches({ vehicle: '苏-30' }, scoreboard(), nameOf));
  assert.ok(battleMatches({ vehicle: 'SU30' }, scoreboard()));
  assert.ok(battleMatches({ vehicle: '米格29' }, scoreboard(), nameOf));
  assert.ok(!battleMatches({ vehicle: 'F-15' }, scoreboard(), nameOf));
  // Older stored battles without scoreboard vehicles still match on their sortie vehicles.
  assert.ok(battleMatches({ vehicle: 'F-15' }, scoreboard({ usedVehicles: undefined, sortieVehicles: [{ id: 'f_15a', name: 'F-15A' }] })));
  assert.ok(!battleMatches({ country: 'ussr' }, { status: 'unavailable', replayId: '1', reason: 'x' }));
});

// Newest first, one battle an hour going back from `top`.
const archive = (count: number, top = 100000) =>
  Array.from({ length: count }, (_, i) => ({
    id: String(i + 1),
    mission: 'm',
    startTime: top - i * 3600,
    duration: 600,
    mode: 'tank_realistic',
    vehicleType: 'tank',
    url: '',
  })) as Replay[];

test('a date window skips newer battles and stops paging once the list is older than it', async () => {
  const all = archive(200);
  const pages: number[] = [];
  const loadPage = async (page: number, size: number) => {
    pages.push(page);
    return all.slice((page - 1) * size, page * size);
  };
  const window = { from: all[45].startTime, to: all[25].startTime };
  const items = await recentReplays(1000, loadPage, undefined, window);
  assert.deepEqual(items.map((i) => i.id), all.slice(25, 46).map((i) => i.id));
  // Battles 41–60 are on page 3, where the window ends: no further page is read.
  assert.deepEqual(pages, [1, 2, 3]);
  // Without a window nothing changes.
  pages.length = 0;
  assert.equal((await recentReplays(10, loadPage)).length, 10);
  assert.deepEqual(pages, [1]);
});

test('filtered scans only read scoreboards inside the window and keep matching ones', async () => {
  const all = archive(120);
  const read: string[] = [];
  const window = { from: all[59].startTime, to: all[20].startTime };
  const found = await availableReplays(
    5,
    async (page, size) => all.slice((page - 1) * size, page * size),
    async (item) => {
      read.push(item.id);
      return scoreboard({ replayId: item.id, playerCountries: Number(item.id) % 3 === 0 ? ['usa'] : ['ussr'] });
    },
    new AbortController().signal,
    undefined,
    { window, matches: (value) => battleMatches({ country: 'usa' }, value) },
  );
  assert.deepEqual(found.items.map((i) => i.id), ['21', '24', '27', '30', '33']);
  assert.ok(read.every((id) => Number(id) >= 21 && Number(id) <= 60), read.join());
  assert.equal(found.performanceFilter.stopped, 'enough');
});
