import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleAccounts, accountIdentity } from '../src/accounts/server';
import { handleBlacklist } from '../src/uid/server';
const env = {
  ACCOUNT_API_URL: 'https://accounts.example.test:9443',
  ACCOUNT_API_KEY: 'private-service-key-for-testing-only',
};
const token = 'a'.repeat(64);
function req(path: string, body: unknown = {}, origin = 'https://example.test') {
  return new Request(`https://example.test/api/accounts/${path}`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
test('login uses a private upstream key and keeps session tokens out of browser JSON', async (context) => {
  let called = false;
  context.mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => {
    called = true;
    assert.equal(url.href, 'https://accounts.example.test:9443/v1/login');
    const headers = new Headers(init.headers);
    assert.equal(headers.get('Authorization'), `Bearer ${env.ACCOUNT_API_KEY}`);
    return Response.json({ user: { username: 'member', role: 'member' }, sessionToken: token });
  });
  const response = await handleAccounts(
    req('login', { username: 'member', password: 'test-secret' }),
    env,
  );
  assert.equal(response.status, 200);
  assert.equal(called, true);
  const cookie = response.headers.get('Set-Cookie')!;
  for (const flag of ['__Host-wt_session=', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/'])
    assert.ok(cookie.includes(flag));
  assert.equal((await response.json()).sessionToken, undefined);
});
test('cross-site writes, arbitrary proxy routes and insecure remote connections are rejected', async (context) => {
  const fetch = context.mock.method(globalThis, 'fetch', () => {
    throw new Error('Must not fetch');
  });
  assert.equal((await handleAccounts(req('register', {}, 'https://evil.test'), env)).status, 403);
  assert.equal((await handleAccounts(req('../../other'), env)).status, 404);
  assert.equal(
    (await handleAccounts(req('login'), { ...env, ACCOUNT_API_URL: 'http://remote.example.test' }))
      .status,
    503,
  );
  assert.equal(fetch.mock.callCount(), 0);
});
test('anonymous and forged platform identity do not grant website privileges', async () => {
  const request = new Request('https://example.test/api/uid/admin', {
    headers: {
      'oai-authenticated-user-id': 'forged',
      'oai-authenticated-user-email': 'owner@example.test',
    },
  });
  assert.equal(await accountIdentity(request, env), null);
  assert.deepEqual(await (await handleBlacklist(request, env)).json(), {
    signedIn: false,
    canManage: false,
    canEdit: false,
  });
});
test('account roles are re-read for existing sessions and revoked permissions apply immediately', async (context) => {
  let role = 'editor';
  context.mock.method(globalThis, 'fetch', () =>
    Response.json({ user: { id: 'test-user', username: 'member', role } }),
  );
  const request = () =>
    new Request('https://example.test/api/uid/admin', {
      headers: { Cookie: `__Host-wt_session=${token}` },
    });
  assert.equal((await (await handleBlacklist(request(), env)).json()).canManage, true);
  role = 'member';
  assert.equal((await (await handleBlacklist(request(), env)).json()).canManage, false);
});
test('account outage does not grant access or interrupt public blacklist reads', async (context) => {
  context.mock.method(globalThis, 'fetch', () => {
    throw new Error('Connection failed');
  });
  const identity = new Request('https://example.test/api/uid/admin', {
    headers: { Cookie: `__Host-wt_session=${token}` },
  });
  assert.equal((await handleBlacklist(identity, env)).status, 503);
  const db = {
    prepare() {
      return {
        bind() {
          return this;
        },
        async all<T>() {
          return { results: [] as T[] };
        },
        async run() {
          return { meta: { changes: 0 } };
        },
      };
    },
  };
  assert.equal(
    (
      await handleBlacklist(
        new Request('https://example.test/api/uid/blacklist', { headers: identity.headers }),
        { ...env, DB: db },
      )
    ).status,
    200,
  );
});

test('user deletion accepts only a same-origin DELETE to an exact user route', async (context) => {
  const userId = '11111111-1111-4111-a111-111111111111';
  const fetch = context.mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => {
    assert.equal(url.href, `${env.ACCOUNT_API_URL}/v1/users/${userId}`);
    assert.equal(init.method, 'DELETE');
    assert.equal(new Headers(init.headers).get('X-Session-Token'), token);
    return Response.json({ ok: true });
  });
  const request = (origin: string, method = 'DELETE') =>
    new Request(`https://example.test/api/accounts/users/${userId}`, {
      method,
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        Cookie: `__Host-wt_session=${token}`,
      },
      body: '{}',
    });
  assert.equal((await handleAccounts(request('https://evil.test'), env)).status, 403);
  assert.equal((await handleAccounts(request('https://example.test', 'POST'), env)).status, 405);
  const response = await handleAccounts(request('https://example.test'), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(fetch.mock.callCount(), 1);
});
