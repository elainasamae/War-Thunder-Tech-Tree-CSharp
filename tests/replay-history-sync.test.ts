import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  TrackedPlayers,
  historySyncConfig,
  historySyncSummary,
  runHistorySync,
  selectPlayersForSync,
  syncDue,
  syncFrom,
  type HistorySyncConfig,
} from '../src/self-host/history-sync';
import { ReplaySession } from '../src/self-host/replay-session';
import type { BattleHistoryStore } from '../src/replays/battle-history';

const DAY = 86400000;
const NOW = Date.UTC(2026, 9, 11);
const config: HistorySyncConfig = {
  intervalMs: 3 * DAY,
  activeMs: 30 * DAY,
  maxPlayers: 200,
  limit: 100,
  pauseMs: 10000,
};
function temp() {
  const dir = mkdtempSync(join(tmpdir(), 'wt-history-sync-'));
  return {
    dir,
    file: join(dir, 'players.json'),
    close: () => rmSync(dir, { recursive: true, force: true }),
  };
}

test('configuration defaults to a light three-day sync and clamps unsafe values', () => {
  assert.deepEqual(historySyncConfig({}), config);
  const custom = historySyncConfig({
    REPLAY_HISTORY_SYNC_DAYS: '0',
    REPLAY_HISTORY_SYNC_ACTIVE_DAYS: '999',
    REPLAY_HISTORY_SYNC_MAX_PLAYERS: '-5',
    REPLAY_HISTORY_SYNC_LIMIT: '1000',
    REPLAY_HISTORY_SYNC_PAUSE_SECONDS: '1',
  });
  assert.deepEqual(custom, {
    intervalMs: 0,
    activeMs: 90 * DAY,
    maxPlayers: 1,
    limit: 1000,
    pauseMs: 3000,
  });
  // Only real query limits are accepted; anything else keeps the default.
  assert.equal(historySyncConfig({ REPLAY_HISTORY_SYNC_LIMIT: '77' }).limit, 100);
  assert.equal(historySyncConfig({ REPLAY_HISTORY_SYNC_LIMIT: '1' }).limit, 100);
  assert.equal(historySyncConfig({ REPLAY_HISTORY_SYNC_DAYS: 'abc' }).intervalMs, 3 * DAY);
});

test('a run is due after the interval, immediately when none ran, never when disabled', () => {
  assert.equal(syncDue(undefined, NOW, config), true);
  assert.equal(syncDue(NOW - 2 * DAY, NOW, config), false);
  assert.equal(syncDue(NOW - 3 * DAY, NOW, config), true);
  assert.equal(syncDue(undefined, NOW, { ...config, intervalMs: 0 }), false);
});

test('selection keeps recently queried players, least recently synced first, capped per run', () => {
  const players = [
    { nickname: 'Old', queriedAt: NOW - 31 * DAY },
    { nickname: 'SyncedRecently', queriedAt: NOW - DAY, syncedAt: NOW - DAY },
    { nickname: 'SyncedLongAgo', queriedAt: NOW - 20 * DAY, syncedAt: NOW - 4 * DAY },
    { nickname: 'NewA', queriedAt: NOW - 5 * DAY },
    { nickname: 'NewB', queriedAt: NOW - DAY },
  ];
  assert.deepEqual(
    selectPlayersForSync(players, NOW, config).map((p) => p.nickname),
    ['NewB', 'NewA', 'SyncedLongAgo'],
  );
  assert.deepEqual(
    selectPlayersForSync(players, NOW, { ...config, maxPlayers: 2 }).map((p) => p.nickname),
    ['NewB', 'NewA'],
  );
  // Half an interval after a stopped run the already synced players are skipped, the rest continue.
  assert.equal(
    selectPlayersForSync(
      [{ nickname: 'A', queriedAt: NOW, syncedAt: NOW - 1.4 * DAY }],
      NOW,
      config,
    ).length,
    0,
  );
});

test('reads start a day before the last sync and never before the official archive', () => {
  assert.equal(syncFrom({ nickname: 'A', queriedAt: NOW }, NOW), (NOW - 15 * DAY) / 1000);
  assert.equal(
    syncFrom({ nickname: 'A', queriedAt: NOW, syncedAt: NOW - 3 * DAY }, NOW),
    (NOW - 4 * DAY) / 1000,
  );
  assert.equal(
    syncFrom({ nickname: 'A', queriedAt: NOW, syncedAt: NOW - 40 * DAY }, NOW),
    (NOW - 15 * DAY) / 1000,
  );
});

test('tracked players survive a restart; damaged entries and stale players are dropped', () => {
  const t = temp();
  try {
    const now = NOW;
    const players = new TrackedPlayers(t.file, () => now);
    assert.equal(players.existed, false);
    players.touch('popPower', NOW - DAY);
    players.touch('POPPOWER', NOW); // same player, newer query and current spelling
    players.touch('bad\nname');
    players.touch('Stale', NOW - 100 * DAY);
    players.synced('popPower', NOW);
    players.finishedRun(NOW);
    players.flush();
    const restored = new TrackedPlayers(t.file, () => now);
    assert.equal(restored.existed, true);
    assert.equal(restored.lastRunAt, NOW);
    assert.deepEqual(restored.list(), [{ nickname: 'POPPOWER', queriedAt: NOW, syncedAt: NOW }]);
    // Reads within ten minutes do not move the query time (and do not rewrite the file).
    restored.touch('poppower', NOW + 60000);
    assert.equal(restored.list()[0].queriedAt, NOW);
    writeFileSync(
      t.file,
      JSON.stringify({ version: 1, players: [{ nickname: 'X', queriedAt: NOW + DAY }, null] }),
    );
    assert.deepEqual(new TrackedPlayers(t.file, () => now).list(), []);
    writeFileSync(t.file, '{broken');
    assert.deepEqual(new TrackedPlayers(t.file, () => now).list(), []);
  } finally {
    t.close();
  }
});

function runner(t: { file: string }, responses: (url: URL) => Response) {
  const players = new TrackedPlayers(t.file, () => NOW);
  const urls: URL[] = [];
  const marks: (string | undefined)[] = [];
  const sleeps: number[] = [];
  let saved = 0;
  return {
    players,
    urls,
    marks,
    sleeps,
    run: (paused: () => string | undefined = () => undefined) =>
      runHistorySync({
        players,
        config,
        query: async (request) => {
          const url = new URL(request.url);
          assert.equal(request.headers.get('CF-Connecting-IP'), 'history-sync');
          urls.push(url);
          saved += 2;
          return responses(url);
        },
        paused,
        syncing: (nickname) => marks.push(nickname),
        saved: () => saved,
        stopped: () => false,
        now: () => NOW,
        sleep: async (ms) => {
          sleeps.push(ms);
        },
      }),
  };
}
const ok = (items: number) =>
  new Response(JSON.stringify({ items: Array.from({ length: items }, () => ({})) }));

test('a run reads players one at a time through the replay query with pauses', async () => {
  const t = temp();
  try {
    const r = runner(t, () => ok(3));
    r.players.touch('Alpha', NOW - DAY);
    r.players.touch('Beta', NOW - 2 * DAY);
    const run = await r.run();
    assert.deepEqual(run, { eligible: 2, synced: 2, battles: 6, saved: 4 });
    assert.deepEqual(
      r.urls.map((u) => u.searchParams.get('nickname')),
      ['Alpha', 'Beta'],
    );
    for (const url of r.urls) {
      assert.equal(url.searchParams.get('performance'), 'all');
      assert.equal(url.searchParams.get('limit'), '100');
      assert.equal(url.searchParams.get('mode'), 'all');
      assert.equal(url.searchParams.get('from'), String((NOW - 15 * DAY) / 1000));
    }
    assert.deepEqual(r.sleeps, [10000]);
    assert.deepEqual(r.marks, ['alpha', undefined, 'beta', undefined, undefined]);
    assert.equal(r.players.lastRunAt, NOW);
    assert.ok(r.players.list().every((p) => p.syncedAt === NOW));
    const saved = JSON.parse(readFileSync(t.file, 'utf8'));
    assert.equal(saved.lastRunAt, NOW);
    assert.equal(
      historySyncSummary(run, 125 * 60000),
      'replay history sync: 2/2 players, 6 battles read, 4 saved, 125 min',
    );
  } finally {
    t.close();
  }
});

test('login or upstream errors stop the run without moving the schedule', async () => {
  const t = temp();
  try {
    const r = runner(t, (url) =>
      url.searchParams.get('nickname') === 'Beta'
        ? new Response(JSON.stringify({ code: 'AUTH_EXPIRED', error: 'x' }), { status: 503 })
        : ok(1),
    );
    for (const name of ['Alpha', 'Beta', 'Gamma']) r.players.touch(name, NOW - DAY);
    const run = await r.run();
    assert.equal(run.stopped, 'AUTH_EXPIRED');
    assert.equal(run.synced, 1);
    assert.equal(r.urls.length, 2);
    assert.equal(r.players.lastRunAt, undefined);
    // Gamma (and Beta) are first in the next attempt; Alpha waits for its next interval.
    assert.deepEqual(
      selectPlayersForSync(r.players.list(), NOW, config).map((p) => p.nickname),
      ['Beta', 'Gamma'],
    );
    assert.match(historySyncSummary(run, 0), /stopped: AUTH_EXPIRED$/);
  } finally {
    t.close();
  }
});

test('a paused login stops before any request; a rate-limited read waits and retries once', async () => {
  const t = temp();
  try {
    const paused = runner(t, () => ok(1));
    paused.players.touch('Alpha', NOW);
    assert.equal((await paused.run(() => 'AUTH_EXPIRED')).stopped, 'AUTH_EXPIRED');
    assert.equal(paused.urls.length, 0);
    let calls = 0;
    const limited = runner(t, () =>
      ++calls === 1
        ? new Response(JSON.stringify({ code: 'RATE_LIMITED' }), {
            status: 429,
            headers: { 'Retry-After': '30' },
          })
        : ok(2),
    );
    limited.players.touch('Alpha', NOW);
    const run = await limited.run();
    assert.equal(run.stopped, undefined);
    assert.equal(run.battles, 2);
    assert.deepEqual(limited.sleeps, [30000]);
  } finally {
    t.close();
  }
});

test('site queries track players; the sync reads them without counting as a query and logs no secrets', async () => {
  const t = temp();
  const startTime = Math.floor(Date.now() / 1000) - 3600;
  const stored = {
    item: {
      id: '123',
      mission: 'Test',
      startTime,
      duration: 600,
      mode: 'arcade',
      vehicleType: 'tank',
      url: '',
    },
    performance: {
      status: 'available',
      replayId: '123',
      userId: '1',
      kills: 1,
      assists: 0,
      deaths: 0,
      score: 100,
    },
  };
  const store: BattleHistoryStore = {
    find: async () => stored as never,
    save: async () => {},
    saveVehicleStats: async () => {},
    history: async (nickname) =>
      nickname === 'Alpha'
        ? { nickname, total: 1, since: startTime, battles: [] }
        : { nickname, total: 0, since: null, battles: [] },
  };
  const bodies: string[] = [];
  const fetcher = (async (url, options) => {
    if (String(url).endsWith('/api/replay')) {
      bodies.push(String(options?.body));
      return new Response(
        JSON.stringify({
          limit: 20,
          items: [{ sessionId: '123', missionName: 'Test', startTime, endTime: startTime + 600 }],
        }),
      );
    }
    return new Response('ok');
  }) as typeof fetch;
  const session = new ReplaySession(
    join(t.dir, 'session.json'),
    'identity_sid=secret-cookie',
    fetcher,
    store,
  );
  try {
    const query = (nickname: string) =>
      session.query(
        new Request(
          `https://site.test/api/replays?nickname=${nickname}&history=1&limit=10&mode=all`,
        ),
      );
    assert.equal((await query('Alpha')).status, 200);
    assert.equal((await query('Nobody')).status, 200);
    assert.deepEqual(
      session.players.list().map((p) => p.nickname),
      ['Alpha'],
    );
    const queriedAt = Date.now() - 2 * DAY;
    session.players.list()[0].queriedAt = queriedAt;
    const lines: string[] = [];
    const done = new Promise<void>((resolve) => {
      const stop = session.startHistorySync(
        { ...config, pauseMs: 0 },
        (line) => {
          lines.push(line);
          stop();
          resolve();
        },
        0,
      );
    });
    await done;
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^replay history sync: 1\/1 players, 1 battles read, 0 saved, \d+ min$/);
    assert.ok(!lines[0].includes('secret') && !lines[0].includes('Alpha'));
    assert.equal(JSON.parse(bodies.at(-1)!).findUserValue, 'Alpha');
    // The sync's own stored-battle reads did not refresh the query time.
    const [alpha] = session.players.list();
    assert.equal(alpha.queriedAt, queriedAt);
    assert.ok(alpha.syncedAt);
    assert.ok(
      !readFileSync(join(t.dir, 'session.json.history-players.json'), 'utf8').includes('secret'),
    );
  } finally {
    t.close();
  }
});
