import { test } from 'node:test';
import assert from 'node:assert/strict';
import { availableReplays } from '../src/replays/available-replays';
import type { BattlePerformance, Replay } from '../src/replays/core';

const records = Array.from({ length: 120 }, (_, i): Replay => ({
  id: String(120 - i),
  mission: `Battle ${i}`,
  startTime: 10000 - i,
  duration: 60,
  mode: 'realistic',
  vehicleType: 'tank',
  url: `https://warthunder.com/en/tournament/replay/${120 - i}`,
}));
const available = (item: Replay): BattlePerformance => ({
  status: 'available',
  replayId: item.id,
  userId: '100',
  gameVersion: 'test',
  kills: 0,
  airKills: 0,
  groundKills: 0,
  navalKills: 0,
  aiKills: 0,
  assists: 0,
  deaths: 0,
  score: 0,
  captures: 0,
  team: 1,
  teamRank: 1,
  teamPlayers: 1,
});
const unavailable = (item: Replay): BattlePerformance => ({
  status: 'unavailable',
  replayId: item.id,
  reason: 'No file',
});

test('all selectable counts skip missing scoreboards and fill from older pages in newest-first order', async () => {
  for (const limit of [1, 5, 10, 20]) {
    let active = 0,
      maxActive = 0;
    const pages: number[] = [];
    const result = await availableReplays(
      limit,
      async (page, size) => {
        pages.push(page);
        assert.equal(size, 20);
        return records.slice((page - 1) * size, page * size);
      },
      async (item) => {
        active++;
        maxActive = Math.max(maxActive, active);
        await new Promise((resolve) => setTimeout(resolve, Number(item.id) % 3));
        active--;
        return Number(item.id) > 105 || Number(item.id) % 2 ? unavailable(item) : available(item);
      },
      new AbortController().signal,
    );
    const expected = records
      .filter((item) => Number(item.id) <= 105 && Number(item.id) % 2 === 0)
      .slice(0, limit);
    assert.deepEqual(
      result.items.map((i) => i.id),
      expected.map((i) => i.id),
    );
    assert.deepEqual(
      result.performances.map((s) => s.replayId),
      expected.map((i) => i.id),
    );
    assert.ok(result.performances.every((s) => s.status === 'available'));
    assert.equal(result.performanceFilter.stopped, 'enough');
    assert.ok(maxActive <= 3);
    if (limit > 1) assert.ok(pages.length > 1);
  }
});
test('zero-score games qualify and incomplete/end-of-history results show the real count', async () => {
  const result = await availableReplays(
    5,
    async () => records.slice(0, 3),
    async (item) => (item.id === '119' ? available(item) : unavailable(item)),
    new AbortController().signal,
  );
  assert.equal(result.items.length, 1);
  assert.equal(result.performances[0].status, 'available');
  assert.equal(result.performanceFilter.scanned, 3);
  assert.equal(result.performanceFilter.stopped, 'end');
});
test('empty/repeated pages, 100-record cap and timeout stop without inventing matches', async () => {
  const empty = await availableReplays(
    20,
    async () => [],
    async (item) => available(item),
    new AbortController().signal,
  );
  assert.equal(empty.performanceFilter.scanned, 0);
  const repeated = await availableReplays(
    20,
    async () => records.slice(0, 20),
    async (item) => unavailable(item),
    new AbortController().signal,
  );
  assert.equal(repeated.performanceFilter.scanned, 20);
  assert.equal(repeated.performanceFilter.stopped, 'end');
  const capped = await availableReplays(
    20,
    async (page, size) => records.slice((page - 1) * size, page * size),
    async (item) => unavailable(item),
    new AbortController().signal,
  );
  assert.equal(capped.performanceFilter.scanned, 100);
  assert.equal(capped.performanceFilter.stopped, 'scan_limit');
  const controller = new AbortController();
  const timed = await availableReplays(
    5,
    async () => records.slice(0, 20),
    async (item) => {
      controller.abort();
      return item.id === '120' ? available(item) : unavailable(item);
    },
    controller.signal,
  );
  assert.equal(timed.items.length, 1);
  assert.equal(timed.performanceFilter.stopped, 'timeout');
});
