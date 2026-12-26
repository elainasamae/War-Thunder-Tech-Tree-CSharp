import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleAccounts } from '../src/accounts/server';
import { createSiteOrigins } from '../src/self-host/site-origins';

const sites = createSiteOrigins();
const hosts = ['wtwikiapp.com', 'www.wtwikiapp.com', 'wtwiki.pw', 'wtwiki.loc.cc'];

test('all account pages keep their own origin and host-only session', async () => {
  assert.equal(sites.primary, 'https://wtwikiapp.com');
  for (const host of hosts) {
    const origin = 'https://' + host;
    for (const action of ['login', 'register']) {
      const url = sites.requestUrl(host.toUpperCase() + ':443', '/api/accounts/' + action, origin);
      assert.ok(url);
      assert.equal(url.origin, origin);
      const response = await handleAccounts(
        new Request(url, {
          method: 'POST',
          headers: { Origin: origin, 'Content-Type': 'application/json' },
          body: '{}',
        }),
        {
          ACCOUNT_API_URL: sites.primary,
          ACCOUNT_API_KEY: 'test-only',
          ACCOUNT_FETCH: async (input) => {
            assert.equal(String(input), sites.primary + '/v1/' + action);
            return Response.json({ sessionToken: 'a'.repeat(64) });
          },
        },
      );
      assert.equal(response.status, 200);
      const cookie = response.headers.get('Set-Cookie')!;
      assert.match(cookie, /^__Host-wt_session=/);
      assert.doesNotMatch(cookie, /domain=/i);
    }
  }
});

test('another site, including a different WTWIKI domain, cannot submit for this host', async () => {
  for (const host of hosts) {
    for (const origin of [...sites.origins, 'https://example.test', 'null', undefined]) {
      if (origin === 'https://' + host) continue;
      const url = sites.requestUrl(host, '/api/accounts/login', origin);
      assert.ok(url);
      const headers = new Headers({ 'Content-Type': 'application/json' });
      if (origin) headers.set('Origin', origin);
      const request = new Request(url, { method: 'POST', headers, body: '{}' });
      assert.equal((await handleAccounts(request, {})).status, 403);
    }
  }
});

test('only exact configured authorities are accepted, with loopback for internal jobs', () => {
  const path = '/api/accounts/session?lang=zh';
  for (const host of ['wtwikiapp.com.example.test', 'wtwiki.loc.cc:444', 'loc.cc', '', undefined])
    assert.equal(sites.requestUrl(host, path, sites.primary), null);
  assert.equal(sites.requestUrl('wtwiki.pw', '//example.test' + path, sites.primary), null);
  assert.equal(sites.requestUrl('127.0.0.1:3108', path, sites.primary), null);
  assert.equal(sites.requestUrl('127.0.0.1:3108', path, undefined)?.href, sites.primary + path);
  const custom = createSiteOrigins('https://app.example.test', 'https://a.example.test');
  assert.equal(custom.requestUrl('wtwiki.pw', path, undefined), null);
  assert.equal(custom.requestUrl('a.example.test', path, undefined)?.host, 'a.example.test');
  assert.throws(() => createSiteOrigins('https://app.example.test', 'http://a.example.test'));
});
