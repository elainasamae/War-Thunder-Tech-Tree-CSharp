import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recentReplays } from '../src/replays/recent-replays';
import { queryFromParams, replayLimits, replayTimeoutMs, type Replay } from '../src/replays/core';
import { availableReplays } from '../src/replays/available-replays';

const rows: Replay[] = Array.from({ length: 320 }, (_, i) => ({
  id: String(320 - i),
  mission: 'Map',
  startTime: 1000 - i,
  duration: 60,
  mode: 'realistic',
  vehicleType: 'tank',
  url: `https://warthunder.com/en/tournament/replay/${320 - i}`,
}));
test('50/100 use real twenty-item pages and preserve newest order and short histories', async () => {
  for (const limit of replayLimits) {
    assert.equal(
      queryFromParams(new URLSearchParams(`nickname=popPower&limit=${limit}`)).limit,
      limit,
    );
    const pages: number[] = [];
    const result = await recentReplays(limit, async (page, size) => {
      assert.ok(size <= 20);
      pages.push(page);
      return rows.slice((page - 1) * size, page * size);
    });
    // "All available" stops at the end of the archive (320 rows here) without probing further.
    const expected = Math.min(limit, rows.length);
    assert.deepEqual(result, rows.slice(0, expected));
    assert.equal(pages.length, limit > rows.length ? Math.ceil(rows.length / 20) + 1 : Math.ceil(limit / 20));
  }
  const short = await recentReplays(100, async (page, size) =>
    rows.slice(0, 27).slice((page - 1) * size, page * size),
  );
  assert.equal(short.length, 27);
  let calls = 0;
  const repeated = await recentReplays(100, async () => {
    calls++;
    return rows.slice(0, 20);
  });
  assert.equal(repeated.length, 20);
  assert.equal(calls, 2);
  const overlap = await recentReplays(100, async (page, size) =>
    rows.slice((page - 1) * (size - 1), (page - 1) * (size - 1) + size),
  );
  assert.equal(overlap.length, 100);
  assert.equal(new Set(overlap.map((i) => i.id)).size, 100);
});
test('filter can fill 100 valid battles beyond the first 100, but stops at 300 scans', async () => {
  const read = async (item: Replay) => ({
    status: 'unavailable' as const,
    replayId: item.id,
    reason: 'missing',
  });
  const load = async (page: number, size: number) => rows.slice((page - 1) * size, page * size);
  const full = await availableReplays(
    100,
    load,
    async (item) =>
      Number(item.id) > 210
        ? read(item)
        : {
            status: 'available',
            replayId: item.id,
            userId: '1',
            gameVersion: 'test',
            score: 0,
            kills: 0,
            airKills: 0,
            groundKills: 0,
            navalKills: 0,
            aiKills: 0,
            assists: 0,
            deaths: 0,
            captures: 0,
            team: 1,
            teamRank: 1,
            teamPlayers: 16,
          },
    new AbortController().signal,
  );
  assert.equal(full.items.length, 100);
  assert.equal(full.performanceFilter.stopped, 'enough');
  assert.ok(full.performanceFilter.scanned > 100);
  const missing = await availableReplays(100, load, read, new AbortController().signal);
  assert.equal(missing.performanceFilter.scanned, 300);
  assert.equal(missing.performanceFilter.stopped, 'scan_limit');
  assert.ok(replayTimeoutMs(100) >= 2 * Math.ceil(100 / 3) * 15000);
});
