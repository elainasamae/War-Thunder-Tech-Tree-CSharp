import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ReplaySession } from '../src/self-host/replay-session';
import { createApiKeyGate } from '../src/self-host/api-keys';
// @ts-expect-error Native browser extension module is independent of the TypeScript app.
import { createClient, cookieHeader, SITE } from '../extensions/replay-sync/client.mjs';
const extensionId = 'a'.repeat(32);
const env = {
  ACCOUNT_API_URL: 'https://accounts.test',
  ACCOUNT_API_KEY: 'fixture-key',
  ACCOUNT_FETCH: (async () =>
    new Response(
      JSON.stringify({ user: { id: '1', username: 'admin', role: 'admin' } }),
    )) as typeof fetch,
};
function owner(action: string, data = {}) {
  return new Request(`${SITE}/api/replays/admin/session`, {
    method: 'POST',
    headers: {
      Cookie: `__Host-wt_session=${'a'.repeat(64)}`,
      Origin: SITE,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action, ...data }),
  });
}
function synced(token: string, origin = `chrome-extension://${extensionId}`) {
  return new Request(`${SITE}/api/replays/sync`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Origin: origin,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ cookie: 'identity_sid=synced-fixture' }),
  });
}
test('owner pairs a scoped hashed grant, persists it, validates cookies and can revoke immediately', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'wt-sync-')),
    file = join(dir, 'session.json');
  const fetcher = (async (url) =>
    new Response(
      String(url).endsWith('/api/replay') ? '{"limit":5,"items":[]}' : 'ok',
    )) as typeof fetch;
  try {
    const manager = new ReplaySession(file, 'identity_sid=old-fixture', fetcher);
    assert.equal((await manager.admin(owner('pair', { extensionId: 'evil' }), env)).status, 400);
    const { token } = await (await manager.admin(owner('pair', { extensionId }), env)).json();
    assert.match(token, /^[a-f0-9]{64}$/);
    assert.ok(!readFileSync(file, 'utf8').includes(token));
    assert.ok(!JSON.stringify(manager.status()).includes(token));
    const restored = new ReplaySession(file, '', fetcher);
    assert.equal((await restored.sync(synced('f'.repeat(64)))).status, 401);
    assert.equal((await restored.sync(synced(token, 'https://evil.test'))).status, 403);
    const options = await restored.sync(
      new Request(synced(token).url, {
        method: 'OPTIONS',
        headers: { Origin: `chrome-extension://${extensionId}` },
      }),
    );
    assert.equal(options.status, 204);
    assert.equal(
      options.headers.get('Access-Control-Allow-Origin'),
      `chrome-extension://${extensionId}`,
    );
    const result = await restored.sync(synced(token));
    assert.equal(result.status, 200);
    assert.equal(restored.cookie(), 'identity_sid=synced-fixture');
    assert.ok(restored.status().sync.lastAt);
    assert.equal((await restored.sync(synced(token))).status, 429);
    await restored.admin(owner('revoke-sync'), env);
    assert.equal((await restored.sync(synced(token))).status, 403);
    assert.equal(restored.status().sync.connected, false);
    assert.equal(restored.cookie(), 'identity_sid=synced-fixture');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test('unpaired clients cannot use the sync API and HTTP cannot forge an owner session', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'wt-sync-'));
  try {
    const manager = new ReplaySession(join(dir, 'session.json'));
    assert.equal((await manager.sync(synced('f'.repeat(64), ''))).status, 401);
    const memberEnv = {
      ...env,
      ACCOUNT_FETCH: (async () =>
        new Response(
          JSON.stringify({ user: { id: '2', username: 'delegate', role: 'admin' } }),
        )) as typeof fetch,
    };
    assert.equal((await manager.admin(owner('pair', { extensionId }), memberEnv)).status, 403);
    assert.equal(
      (
        await manager.admin(
          new Request(owner('pair', { extensionId }), { headers: { Origin: 'https://evil.test' } }),
          env,
        )
      ).status,
      401,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
function mockChrome() {
  const memory: Record<string, any> = {};
  let cookieReads = 0;
  return {
    memory,
    get cookieReads() {
      return cookieReads;
    },
    chrome: {
      storage: {
        local: {
          get: async () => memory,
          set: async (value: unknown) => Object.assign(memory, value),
          remove: async (key: string) => {
            delete memory[key];
          },
        },
      },
      cookies: {
        getAll: async (options: { url: string }) => {
          cookieReads++;
          assert.equal(options.url, 'https://warthunder.com/en/api/replay');
          return [
            {
              name: 'identity_sid',
              value: 'browser-fixture-secret',
              domain: '.warthunder.com',
              path: '/',
            },
          ];
        },
      },
      tabs: {
        query: async () => [{ id: 1, url: `${SITE}/account/` }],
        sendMessage: async () => ({ token: 'a'.repeat(64) }),
        create: async () => {},
      },
      alarms: { create: async () => {}, clear: async () => {} },
    },
  };
}

for (const mode of ['off', 'warn', 'enforce'] as const) {
  test(`extension pairing survives the API key gateway in ${mode} mode`, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'wt-sync-gate-'));
    try {
      const manager = new ReplaySession(
        join(dir, 'session.json'),
        '',
        (async (url) => new Response(
          String(url).endsWith('/api/replay') ? '{"limit":5,"items":[]}' : 'ok',
        )) as typeof fetch,
      );
      const { token } = await (await manager.admin(owner('pair', { extensionId }), env)).json();
      const gate = createApiKeyGate({ file: join(dir, 'keys.json'), mode, origins: [SITE] });
      const fixture = mockChrome();
      fixture.chrome.tabs.sendMessage = async () => ({ token });
      const client = createClient(fixture.chrome, async (url: string, options: RequestInit) => {
        const headers = new Headers(options.headers);
        headers.set('Origin', `chrome-extension://${extensionId}`);
        const decision = gate(new URL(url).pathname, headers);
        assert.equal(decision.refuse, undefined);
        return manager.sync(new Request(url, { ...options, headers }));
      }, () => 1000000);
      const result = await client.connect();
      assert.equal(result.message, '授权已验证并同步');
      assert.equal(result.connected, true);
      assert.ok(manager.status().sync.lastAt);
      assert.equal(manager.cookie(), 'identity_sid=browser-fixture-secret');

      const invalid = synced('f'.repeat(64));
      gate(new URL(invalid.url).pathname, invalid.headers);
      assert.equal((await manager.sync(invalid)).status, 401);
      await manager.admin(owner('revoke-sync'), env);
      assert.equal((await manager.sync(synced(token))).status, 403);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}
test('extension requires pairing first, sends secrets only to the fixed server and keeps cookies out of storage/UI', async () => {
  const fixture = mockChrome();
  let calls = 0;
  const client = createClient(
    fixture.chrome,
    async (url: string, options: RequestInit) => {
      calls++;
      assert.equal(url, `${SITE}/api/replays/sync`);
      assert.equal(options.redirect, 'error');
      assert.equal(options.credentials, 'omit');
      assert.equal(new Headers(options.headers).get('Authorization'), `Bearer ${'a'.repeat(64)}`);
      assert.equal(JSON.parse(String(options.body)).cookie, 'identity_sid=browser-fixture-secret');
      return new Response('{}');
    },
    () => 1000000,
  );
  await client.sync();
  assert.equal(fixture.cookieReads, 0);
  const status = await client.connect();
  assert.equal(calls, 1);
  assert.equal(status.message, '授权已验证并同步');
  assert.ok(!JSON.stringify(fixture.memory).includes('browser-fixture-secret'));
  assert.ok(!JSON.stringify(status).includes('a'.repeat(64)));
  await client.sync();
  assert.equal(calls, 1);
  await client.disconnect();
  await client.sync();
  assert.equal(calls, 1);
});
test('extension never reports success on API failure and revoked access disables automatic export', async () => {
  const fixture = mockChrome();
  const client = createClient(
    fixture.chrome,
    async () => new Response('{"error":"expired"}', { status: 401 }),
    () => 1000000,
  );
  const result = await client.connect();
  assert.equal(result.enabled, false);
  assert.equal(result.connected, false);
  assert.notEqual(result.message, '授权已验证并同步');
});
test('extension header excludes other hosts, injection and shadowed duplicate names', () => {
  assert.equal(
    cookieHeader([
      { name: 'identity_sid', value: 'root', domain: '.warthunder.com', path: '/' },
      { name: 'identity_sid', value: 'scoped', domain: 'warthunder.com', path: '/en/api' },
      { name: 'password', value: 'other-secret', domain: 'evil.test' },
      { name: 'unsafe', value: 'x\r\nCookie:y', domain: 'warthunder.com' },
    ]),
    'identity_sid=scoped',
  );
  const manifest = JSON.parse(
    readFileSync(new URL('../extensions/replay-sync/manifest.json', import.meta.url), 'utf8'),
  );
  assert.ok(!manifest.host_permissions.includes('<all_urls>'));
  assert.ok(!manifest.externally_connectable);
});
test('the helper syncs the market token, renews it in a background tab before it ends and asks for a login only when needed', async () => {
  const fixture = mockChrome();
  const opened: { url: string; active?: boolean }[] = [];
  const closed: number[] = [];
  const alarms: string[] = [];
  const notes: string[] = [];
  let badge = '';
  Object.assign(fixture.chrome.tabs, {
    create: async (options: { url: string; active?: boolean }) => {
      opened.push(options);
      return { id: 7 };
    },
    remove: async (id: number) => void closed.push(id),
  });
  Object.assign(fixture.chrome, {
    alarms: { create: async (name: string) => void alarms.push(name), clear: async () => {} },
    notifications: { create: async (id: string) => void notes.push(id), clear: async () => {} },
    action: { setBadgeText: async ({ text }: { text: string }) => void (badge = text), setBadgeBackgroundColor: async () => {} },
  });
  fixture.memory.replaySync = { token: 'a'.repeat(64), enabled: true };
  let clock = 1_800_000_000_000;
  const jwtAt = (ms: number, tag: string) =>
    ['{"alg":"HS256"}', JSON.stringify({ exp: Math.floor(ms / 1000) })].map((p) => Buffer.from(p).toString('base64url')).join('.') + `.${tag}`;
  const posted: string[] = [];
  let serverExpires = 0;
  let serverState = 'idle';
  const client = createClient(
    fixture.chrome,
    async (url: string, options: RequestInit) => {
      if (url.startsWith('https://warthunder.com/')) {
        assert.equal(options.credentials, 'include');
        return new Response('ok');
      }
      assert.ok(url.startsWith(`${SITE}/api/`), 'only the fixed site');
      assert.equal(options.credentials, 'omit');
      assert.equal(new Headers(options.headers).get('Authorization'), `Bearer ${'a'.repeat(64)}`);
      if (url === `${SITE}/api/replays/sync`) return Response.json({ code: 'OK', loginNeeded: false });
      assert.equal(url, `${SITE}/api/market/sync`);
      if (options.method === 'POST') {
        const { token } = JSON.parse(String(options.body));
        posted.push(token);
        serverExpires = Math.floor(clock / 1000) + 7 * 86400;
        serverState = 'idle';
        return Response.json({ configured: true, expiresAt: serverExpires, state: serverState });
      }
      return Response.json({ configured: !!serverExpires, expiresAt: serverExpires || null, state: serverState });
    },
    () => clock,
  );
  const first = jwtAt(clock + 7 * 86400_000, 'first');
  let status = await client.syncMarket(first);
  assert.deepEqual(posted, [first]);
  assert.equal(status.marketMessage, '市场 Token 已验证并同步');
  assert.ok(!JSON.stringify(fixture.memory).includes(first), 'only expiry and a fingerprint are kept');
  // The market page reports the same token again: nothing is sent.
  await client.syncMarket(first);
  assert.equal(posted.length, 1);
  // Far from its end: no renewal.
  await client.maintain();
  assert.equal(opened.length, 0);
  // A day before its end, the market is opened once in a background tab…
  clock += 6 * 86400_000;
  await client.maintain();
  assert.deepEqual(opened, [{ url: 'https://trade.gaijin.net/', active: false }]);
  assert.ok(alarms.includes('market-renew-check'));
  // …whose fresh token is sent and the tab closed.
  const second = jwtAt(clock + 7 * 86400_000, 'second');
  status = await client.syncMarket(second);
  assert.deepEqual(posted, [first, second]);
  assert.deepEqual(closed, [7]);
  assert.equal(status.marketLogin, false);
  // Later the market login has ended: the background tab brings no token, so a login is asked for.
  clock += 8 * 86400_000;
  serverState = 'expired';
  await client.maintain();
  assert.equal(opened.length, 2);
  status = await client.renewalCheck();
  assert.equal(status.marketLogin, true);
  assert.deepEqual(notes, ['login-market']);
  assert.equal(badge, '!');
  assert.deepEqual(closed, [7, 7]);
  // An expired token from the page is not sent; the notification is not repeated within 12 hours.
  await client.syncMarket(jwtAt(clock - 1000, 'old'));
  assert.equal(posted.length, 2);
  assert.deepEqual(notes, ['login-market']);
  // After the login the page's new token clears the warning.
  clock += 70_000;
  status = await client.syncMarket(jwtAt(clock + 7 * 86400_000, 'third'));
  assert.equal(status.marketLogin, false);
  assert.equal(badge, '');
});
for (const mode of ['off', 'warn', 'enforce'] as const)
  test(`the helper's market token sync is not mistaken for a program API key in ${mode} mode`, () => {
    const dir = mkdtempSync(join(tmpdir(), 'wt-sync-gate-'));
    try {
      const gate = createApiKeyGate({ file: join(dir, 'keys.json'), mode, origins: [SITE] });
      const headers = new Headers({ Authorization: `Bearer ${'a'.repeat(64)}`, Origin: `chrome-extension://${extensionId}` });
      assert.deepEqual(gate('/api/market/sync', headers), {});
      assert.equal(headers.get('Authorization'), `Bearer ${'a'.repeat(64)}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
