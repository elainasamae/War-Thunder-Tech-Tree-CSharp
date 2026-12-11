import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streamReplayResults } from '../src/replays/progress';
import { readReplayStream } from '../src/replays/client-response';
import type { BattlePerformance, Replay, ReplayUpdate } from '../src/replays/core';

const items: Replay[] = Array.from({ length: 20 }, (_, i) => ({
  id: String(20 - i),
  mission: 'Map',
  startTime: 100 - i,
  duration: 60,
  mode: 'realistic',
  vehicleType: 'tank',
  url: `https://warthunder.com/en/tournament/replay/${20 - i}`,
}));
const stats = (item: Replay, pending = false): BattlePerformance => ({
  status: 'available',
  replayId: item.id,
  userId: '1',
  gameVersion: 'test',
  kills: 1,
  airKills: 0,
  groundKills: 1,
  navalKills: 0,
  aiKills: 0,
  assists: 2,
  deaths: 1,
  score: 100,
  captures: 0,
  team: 1,
  teamRank: 2,
  teamPlayers: 16,
  outcome: pending ? 'unknown' : 'victory',
  detailsPending: pending,
  roomBattleRating: 10,
  playerCountries: ['usa'],
});

test('100 streams page-one scores before older pages and transfers per-card patches', async () => {
  const all = Array.from({ length: 100 }, (_, i) => ({
    ...items[0],
    id: String(100 - i),
    startTime: 1000 - i,
  }));
  let firstPageShown = false;
  let release!: () => void;
  const olderPage = new Promise<void>((resolve) => {
    release = resolve;
  });
  const response = streamReplayResults(
    { nickname: 'popPower', limit: 100, mode: 'all' },
    async (page, size) => {
      assert.equal(size, 20);
      if (page === 2) {
        await olderPage;
        assert.equal(firstPageShown, true);
      }
      return all.slice((page - 1) * size, page * size);
    },
    async (item, summary) => stats(item, summary),
    false,
    true,
    new AbortController().signal,
  );
  const measuring = response.clone().text();
  const result = await readReplayStream(response, (update) => {
    if (update.phase === 'stats' && update.loaded === 20) {
      firstPageShown = true;
      release();
    }
  });
  assert.equal(result.items.length, 100);
  assert.equal(result.battlePerformances?.length, 100);
  assert.deepEqual(
    result.items.map((i) => i.id),
    all.map((i) => i.id),
  );
  const wire = await measuring;
  assert.ok(wire.includes('"type":"patch"'));
  assert.ok(
    new TextEncoder().encode(wire).length < 500000,
    '100-card updates do not resend every scoreboard',
  );
});

test('all 20 scoreboards arrive before blocked details, concurrency/order remain bounded', async () => {
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  let active = 0,
    max = 0,
    basicsReady!: () => void;
  const ready = new Promise<void>((resolve) => {
    basicsReady = resolve;
  });
  const updates: Extract<ReplayUpdate, { type: 'result' }>[] = [];
  const response = streamReplayResults(
    { nickname: 'popPower', limit: 20, mode: 'all' },
    async () => items,
    async (item, summary) => {
      active++;
      max = Math.max(max, active);
      if (!summary) await blocked;
      active--;
      return stats(item, summary);
    },
    false,
    true,
    new AbortController().signal,
  );
  const reading = readReplayStream(response, (update) => {
    updates.push(update);
    if (update.phase === 'stats' && update.loaded === 20) basicsReady();
  });
  await ready;
  const initial = updates.at(-1)!.value;
  assert.equal(initial.battlePerformances?.length, 20);
  assert.equal(initial.battlePerformances![0].status, 'available');
  assert.deepEqual(
    initial.items.map((i) => i.id),
    items.map((i) => i.id),
  );
  assert.ok(initial.battlePerformances!.every((s) => s.status === 'available' && s.detailsPending));
  release();
  const result = await reading;
  assert.equal(max, 3);
  assert.ok(
    result.battlePerformances!.every(
      (s) => s.status === 'available' && s.outcome === 'victory' && !s.detailsPending,
    ),
  );
});

test('filtered streaming counts only available scores, including zero; detail failure retains them', async () => {
  const response = streamReplayResults(
    { nickname: 'popPower', limit: 5, mode: 'all' },
    async (page) => (page === 1 ? items : []),
    async (item, summary) =>
      summary && Number(item.id) % 2 === 0
        ? { ...stats(item, true), score: 0 }
        : { status: 'unavailable', replayId: item.id, reason: 'download failed' },
    true,
    true,
    new AbortController().signal,
  );
  const result = await readReplayStream(response, () => {});
  assert.deepEqual(
    result.items.map((i) => i.id),
    ['20', '18', '16', '14', '12'],
  );
  assert.equal(result.performanceFilter?.stopped, 'enough');
  assert.ok(
    result.battlePerformances!.every(
      (s) => s.status === 'available' && s.score === 0 && !s.detailsPending,
    ),
  );
});

test('stream cancellation aborts pending downloads and stops launching later work', async () => {
  let started = 0,
    stopped!: () => void;
  const ended = new Promise<void>((resolve) => {
    stopped = resolve;
  });
  const response = streamReplayResults(
    { nickname: 'popPower', limit: 20, mode: 'all' },
    async () => items,
    async (item, _summary, signal) => {
      started++;
      await new Promise<void>((resolve) =>
        signal.addEventListener(
          'abort',
          () => {
            stopped();
            resolve();
          },
          { once: true },
        ),
      );
      return stats(item);
    },
    false,
    true,
    new AbortController().signal,
  );
  const reader = response.body!.getReader();
  await reader.read();
  await reader.cancel();
  await ended;
  assert.ok(started <= 3);
});

test('stream reader handles split Chinese/JSON chunks and refuses truncated/error streams', async () => {
  const value = { nickname: '玩家', fetchedAt: 'now', items: [] };
  const bytes = new TextEncoder().encode(
    JSON.stringify({ type: 'result', value, phase: 'stats', loaded: 0, total: 0 }) +
      '\n' +
      JSON.stringify({ type: 'done', value }) +
      '\n',
  );
  const body = new ReadableStream({
    start(c) {
      for (let i = 0; i < bytes.length; i++) c.enqueue(bytes.slice(i, i + 1));
      c.close();
    },
  });
  const headers = { 'Content-Type': 'application/x-ndjson' };
  assert.deepEqual(await readReplayStream(new Response(body, { headers }), () => {}), value);
  await assert.rejects(
    readReplayStream(
      new Response(
        JSON.stringify({ type: 'result', value, phase: 'stats', loaded: 0, total: 0 }) + '\n',
        { headers },
      ),
      () => {},
    ),
    /连接中断/,
  );
  await assert.rejects(
    readReplayStream(new Response('{"type":"error","error":"稍后重试"}\n', { headers }), () => {}),
    /稍后重试/,
  );
});
