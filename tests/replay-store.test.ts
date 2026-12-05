import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, mkdtempSync, readdirSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createReplayStore } from '../src/self-host/replay-store';

const id = '1234567890123';
const hex = BigInt(id).toString(16).padStart(16, '0');
const origin = (part: string) => `https://wt-game-replays.warthunder.com/${hex}/${part}.wrpl`;
const bytes = (part: string) => new TextEncoder().encode(`part ${part} `.repeat(100));

function upstream() {
  const asked: string[] = [];
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    asked.push(url.href);
    assert.equal(new Headers(init?.headers).get('Range'), null, 'parts are downloaded whole');
    // The official host misses part 0003; its CDN has it.
    if (url.hostname === 'wt-game-replays.warthunder.com' && url.pathname.endsWith('/0003.wrpl'))
      return new Response('', { status: 404 });
    if (url.pathname.endsWith('/0009.wrpl')) return new Response('', { status: 404 });
    const body = bytes(url.pathname.slice(-9, -5));
    return new Response(body, { headers: { 'Content-Length': String(body.length) } });
  }) as typeof fetch;
  return { fetcher, asked };
}

test('replay parts are downloaded whole once, kept and served from disk, Range requests included', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'replay-store-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const { fetcher, asked } = upstream();
  const store = createReplayStore({ dir, fetcher, space: async () => ({ free: 100e9, total: 200e9 }), log: () => {} });
  await store.ready();
  const range = await store.fetch(origin('0001'), { headers: { Range: 'bytes=5-9' } });
  assert.equal(range.status, 206);
  assert.equal(range.headers.get('Content-Range'), `bytes 5-9/${bytes('0001').length}`);
  assert.equal(await range.text(), '0001 ');
  const whole = await store.fetch(origin('0001'), {});
  assert.equal(whole.status, 200);
  assert.deepEqual(new Uint8Array(await whole.arrayBuffer()), bytes('0001'));
  assert.equal(asked.length, 1, 'the second read comes from disk');
  // A part missing on the official host comes from its CDN; one missing everywhere is a 404, not kept.
  assert.equal((await store.fetch(origin('0003'), {})).status, 200);
  assert.equal((await store.fetch(origin('0009'), {})).status, 404);
  assert.equal(existsSync(join(dir, hex, '0009.wrpl')), false);
  // Anything but a public replay file is refused.
  await assert.rejects(store.fetch('https://warthunder.com/en/api/replay/1', {}));
  // The parts not read yet are fetched afterwards, so the stored replay is whole.
  store.keepWhole(id, { replay_parts: ['0000', '0001', '0002', '0003', 'https://evil.example/x'].map((p) => (p.startsWith('http') ? p : origin(p))) });
  for (let i = 0; i < 50 && readdirSync(join(dir, hex)).filter((f) => f.endsWith('.wrpl')).length < 4; i++)
    await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(readdirSync(join(dir, hex)).sort(), ['0000.wrpl', '0001.wrpl', '0002.wrpl', '0003.wrpl']);
  assert.equal((await store.usage()).downloadedFiles, 4);
});

test('when space runs low the replays stored longest ago go first, never one still in use', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'replay-store-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const { fetcher } = upstream();
  // Each stored replay takes 30 of 100 free; at least 50 must stay free.
  let filled = false;
  const store = createReplayStore({
    dir,
    fetcher,
    freeShare: 0,
    minFreeBytes: 50,
    space: async () => ({ free: filled ? 100 - 30 * readdirSync(dir).length : 1000, total: 1000 }),
    log: () => {},
  });
  await store.ready();
  const ids = ['1000000000001', '1000000000002', '1000000000003'];
  const hexes = ids.map((i) => BigInt(i).toString(16).padStart(16, '0'));
  for (const [n, h] of hexes.entries()) {
    await store.fetch(`https://wt-game-replays.warthunder.com/${h}/0001.wrpl`, {});
    utimesSync(join(dir, h), n + 1, n + 1);
  }
  filled = true;
  // The oldest is still being read: the next ones go instead, until 50 are free again.
  const done = store.use(ids[0]);
  await store.prune();
  assert.deepEqual(readdirSync(dir), [hexes[0]]);
  assert.equal((await store.usage()).deletedReplays, 2);
  done();
});
