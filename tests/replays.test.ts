import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createReplayHandler,
  normalizeOfficialPage,
  parseOfficialJson,
} from '../src/replays/server';
import { durationLabel, queryFromParams } from '../src/replays/core';
import worker from '../src/replays/worker';

const cookie = 'test_session=fixture-secret';
const request = (query = 'nickname=popPower&limit=10&mode=all') =>
  new Request(`https://example.test/api/replays?${query}`);
const raw =
  '{"limit":10,"items":[{"sessionId":18446744073709551614,"missionName":"[Tank Assault] Maginot Line","startTime":1790928840,"endTime":1790930196,"gameMode":"arcade","statisticGroup":"tank"}]}';
function upstream(body = raw) {
  const calls: { url: string; options?: RequestInit }[] = [];
  const fetcher = (async (url, options) => {
    calls.push({ url: String(url), options });
    return String(url).endsWith('/api/replay') ? new Response(body) : new Response('authenticated');
  }) as typeof fetch;
  return { calls, fetcher };
}

test('nickname and filters are validated without losing platform suffixes', () => {
  assert.deepEqual(
    queryFromParams(new URLSearchParams('nickname=%20name%40psn%20&limit=5&mode=realistic')),
    { nickname: 'name@psn', limit: 5, mode: 'realistic' },
  );
  for (const query of [
    'nickname=',
    'nickname=x&limit=500',
    'nickname=x&mode=invalid',
    'nickname=x%0Aevil',
    `nickname=${'x'.repeat(65)}`,
  ])
    assert.throws(() => queryFromParams(new URLSearchParams(query)));
  assert.equal(durationLabel(1356), '00:22:36');
});
test('64-bit replay IDs remain exact in official URLs', () => {
  const [item] = normalizeOfficialPage(parseOfficialJson(raw));
  assert.equal(item.id, '18446744073709551614');
  assert.equal(item.url, 'https://warthunder.com/en/tournament/replay/18446744073709551614');
  assert.equal(item.duration, 1356);
});
test('query uses authorized official username search, returns records and reuses short cache', async () => {
  const { calls, fetcher } = upstream();
  const handler = createReplayHandler(fetcher);
  const response = await handler(request('nickname=popPower&limit=5&mode=realistic'), {
    WARTHUNDER_LOGIN_COOKIE: cookie,
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).items[0].id, '18446744073709551614');
  assert.equal(calls.length, 2);
  const payload = JSON.parse(String(calls[1].options?.body));
  assert.equal(payload.findUserType, 'USERNAME');
  assert.equal(payload.findUserValue, 'popPower');
  assert.deepEqual(payload.gameMode, ['realistic']);
  assert.equal(payload.limit, 5);
  assert.equal(calls[0].options?.redirect, 'manual');
  assert.equal(new Headers(calls[1].options?.headers).get('Cookie'), cookie);
  await handler(request('nickname=popPower&limit=5&mode=realistic'), {
    WARTHUNDER_LOGIN_COOKIE: cookie,
  });
  assert.equal(calls.length, 2);
  await handler(request('nickname=popPower&limit=5&mode=realistic'), {
    WARTHUNDER_LOGIN_COOKIE: 'test_session=changed',
  });
  assert.equal(calls.length, 4);
});
test('missing login state and login redirects fail clearly without exposing credentials', async () => {
  const { calls, fetcher } = upstream();
  assert.equal((await createReplayHandler(fetcher)(request(), {})).status, 503);
  assert.equal(calls.length, 0);
  const handler = createReplayHandler(
    (async () =>
      new Response(null, {
        status: 302,
        headers: { Location: 'https://login.gaijin.net/' },
      })) as typeof fetch,
  );
  const response = await handler(request(), { WARTHUNDER_LOGIN_COOKIE: cookie });
  assert.equal(response.status, 503);
  assert.equal((await response.clone().json()).code, 'AUTH_EXPIRED');
  assert.equal((await response.text()).includes(cookie), false);
});
test('anonymous pseudo-empty data never becomes a successful no-results message', async () => {
  const { fetcher } = upstream('{"limit":0,"items":[],"count":0}');
  const response = await createReplayHandler(fetcher)(request(), {
    WARTHUNDER_LOGIN_COOKIE: cookie,
  });
  assert.equal(response.status, 502);
  assert.equal((await response.json()).code, 'UPSTREAM_INVALID');
  const empty = await createReplayHandler(upstream('{"limit":10,"items":[]}').fetcher)(request(), {
    WARTHUNDER_LOGIN_COOKIE: cookie,
  });
  assert.equal(empty.status, 200);
  assert.deepEqual((await empty.json()).items, []);
});

test('official HTTP 403 is reported as refusal rather than assuming cookie expiration', async () => {
  const handler = createReplayHandler(
    (async () => new Response(null, { status: 403 })) as typeof fetch,
  );
  const response = await handler(request(), { WARTHUNDER_LOGIN_COOKIE: cookie });
  assert.equal((await response.json()).code, 'UPSTREAM_FORBIDDEN');
});
test('malformed records and non-JSON responses cannot produce broken replay links', async () => {
  for (const body of [
    '<html>login</html>',
    raw.replace('18446744073709551614', '"javascript:evil"'),
    '{}',
  ]) {
    const response = await createReplayHandler(upstream(body).fetcher)(request(), {
      WARTHUNDER_LOGIN_COOKIE: cookie,
    });
    assert.equal(response.status, 502);
  }
});
test('records are deduplicated and sorted newest first', () => {
  const rows = [1, 3, 2, 3].map((id) => ({
    sessionId: String(id),
    missionName: 'Map',
    startTime: id + 100,
    endTime: id + 120,
  }));
  assert.deepEqual(
    normalizeOfficialPage({ limit: 10, items: rows }).map((item) => item.id),
    ['3', '2', '1'],
  );
});
test('public queries are bounded and invalid requests do not contact the upstream', async () => {
  const { calls, fetcher } = upstream();
  const handler = createReplayHandler(fetcher);
  assert.equal(
    (await handler(request('nickname=x&limit=500'), { WARTHUNDER_LOGIN_COOKIE: cookie })).status,
    400,
  );
  assert.equal(
    (
      await handler(new Request('https://example.test/api/replays', { method: 'POST' }), {
        WARTHUNDER_LOGIN_COOKIE: cookie,
      })
    ).status,
    405,
  );
  assert.equal(calls.length, 0);
  for (let i = 0; i < 20; i++)
    assert.equal((await handler(request(), { WARTHUNDER_LOGIN_COOKIE: cookie })).status, 200);
  const limited = await handler(request(), { WARTHUNDER_LOGIN_COOKIE: cookie });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('Retry-After')) >= 1);
  assert.ok(Number(limited.headers.get('Retry-After')) <= 60);
});
test('Worker serves page assets while protecting its server and metadata routes', async () => {
  const env = { ASSETS: { fetch: async () => new Response('asset') } };
  assert.equal(
    await (await worker.fetch(new Request('https://example.test/r/'), env)).text(),
    'asset',
  );
  for (const path of ['/server/index.js', '/.openai/hosting.json', '/api/unknown'])
    assert.equal((await worker.fetch(new Request(`https://example.test${path}`), env)).status, 404);
  assert.equal((await worker.fetch(request(), env)).status, 503);
});
