import assert from 'node:assert/strict';
import test from 'node:test';
import { readBattlePerformance, readBattleTeams, useRemoteReplayReader } from '../src/replays/performance';
import { parseOfficialJson } from '../src/replays/server';
import { readBattleTimeline } from '../src/replays/timeline';
import { createTrackHandler } from '../src/replays/replay-tracks';
import { createRemoteReplayReader } from '../src/self-host/replay-worker-client';

const id = '1234567890123';
const hex = BigInt(id).toString(16).padStart(16, '0');
const detail = {
  replay: { sessionId: Number(id), sessionIdHex: hex, isCompleted: true, players: { 1: [{ name: 'popPower', userId: 42 }] } },
  replay_parts: [`https://wt-game-replays.warthunder.com/${hex}/0001.wrpl`],
};
/** The official site answers the detail; replay files are 404 and recorded. */
function official() {
  const files: string[] = [];
  const fetcher = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith('https://warthunder.com/en/api/replay/')) return Response.json(detail);
    files.push(url);
    return new Response('', { status: 404 });
  }) as typeof fetch;
  return { fetcher, files };
}

test('with a replay download server, only the official detail is fetched here', async (t) => {
  t.after(() => useRemoteReplayReader(null));
  const asked: { kind: string; body: Record<string, unknown> }[] = [];
  useRemoteReplayReader(async (kind, body) => {
    asked.push({ kind, body });
    return kind === 'teams' ? { error: 'RESULTS_NOT_FINAL' } : { status: 'available', replayId: id, score: 7 };
  });
  const { fetcher, files } = official();
  const signal = new AbortController().signal;
  const read = await readBattlePerformance({ id } as never, 'popPower', fetcher, { Cookie: 'private' }, signal, parseOfficialJson, true);
  assert.deepEqual(read, { status: 'available', replayId: id, score: 7 });
  await assert.rejects(readBattleTeams(id, fetcher, {}, signal, parseOfficialJson, 12), /RESULTS_NOT_FINAL/);
  assert.deepEqual(files, []);
  assert.deepEqual(asked.map((a) => a.kind), ['performance', 'teams']);
  // The login stays here: the worker gets the detail, never the headers.
  assert.equal(JSON.stringify(asked).includes('private'), false);
  assert.equal((asked[0].body.data as typeof detail).replay.sessionId as unknown, id);
  assert.deepEqual([asked[0].body.nickname, asked[0].body.summaryOnly, asked[1].body.sortiesFromRating], ['popPower', true, 12]);
});

test('when the replay download server cannot be asked, the files are read here', async (t) => {
  t.after(() => useRemoteReplayReader(null));
  useRemoteReplayReader(async () => undefined);
  const { fetcher, files } = official();
  const read = await readBattlePerformance({ id } as never, 'popPower', fetcher, {}, new AbortController().signal, parseOfficialJson);
  assert.equal(read.status, 'unavailable');
  assert.ok(files.some((url) => url.endsWith(`/${hex}/0001.wrpl`)));
});

test('the client gives up on an unreachable worker for a minute', async () => {
  let clock = 0;
  let calls = 0;
  const lines: string[] = [];
  let up = false;
  const reader = createRemoteReplayReader({
    url: 'http://127.0.0.1:3120/',
    token: 'secret',
    now: () => clock,
    log: (line) => lines.push(line),
    fetcher: (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls++;
      if (!up) throw new Error('connect ECONNREFUSED');
      assert.equal(String(input), 'http://127.0.0.1:3120/performance');
      assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer secret');
      return Response.json({ status: 'available' });
    }) as typeof fetch,
  });
  const signal = new AbortController().signal;
  assert.equal(await reader('performance', {}, signal), undefined);
  assert.equal(await reader('performance', {}, signal), undefined);
  assert.equal(calls, 1);
  clock += 60001;
  up = true;
  assert.deepEqual(await reader('performance', {}, signal), { status: 'available' });
  assert.equal(lines.length, 2);
  assert.doesNotMatch(lines.join('\n'), /secret/);
});

test('timeline events and map tracks are read on the replay download server too', async (t) => {
  t.after(() => useRemoteReplayReader(null));
  const asked: { kind: string; body: Record<string, unknown> }[] = [];
  useRemoteReplayReader(async (kind, body, _signal, onProgress) => {
    asked.push({ kind, body });
    if (kind === 'timeline') return { replayId: id, status: 'available', events: [], scannedParts: 1, totalParts: 1 };
    onProgress?.(1);
    onProgress?.(2);
    return { result: { replayId: id, durationMs: 1000, complete: true, players: [], suspicion: [] } };
  });
  const { fetcher, files } = official();
  const timeline = await readBattleTimeline(id, 'popPower', fetcher, { Cookie: 'private' }, new AbortController().signal, parseOfficialJson);
  assert.equal(timeline.status, 'available');
  const response = await createTrackHandler(fetcher)(new Request(`https://wtwiki.pw/api/replays/track?replay=${id}`));
  assert.deepEqual(
    (await response.text()).trim().split('\n').map((line) => Object.keys(JSON.parse(line))[0]),
    ['progress', 'progress', 'result'],
  );
  assert.deepEqual(files, []);
  assert.deepEqual(asked.map((a) => a.kind), ['timeline', 'tracks']);
  assert.equal(JSON.stringify(asked).includes('private'), false);
  assert.deepEqual([asked[0].body.nickname, asked[1].body.id], ['popPower', id]);
});

test('the client passes on streamed progress and returns the last line', async () => {
  const progress: number[] = [];
  const reader = createRemoteReplayReader({
    url: 'http://127.0.0.1:3120',
    token: 'secret',
    log: () => {},
    fetcher: (async () =>
      new Response(new Blob(['{"progress":1}\n{"pro', 'gress":2}\n{"result":{"replayId":"1"}}\n']).stream(), {
        headers: { 'Content-Type': 'application/x-ndjson' },
      })) as typeof fetch,
  });
  assert.deepEqual(await reader('tracks', { id: '1' }, new AbortController().signal, (n) => progress.push(n)), { result: { replayId: '1' } });
  assert.deepEqual(progress, [1, 2]);
});
