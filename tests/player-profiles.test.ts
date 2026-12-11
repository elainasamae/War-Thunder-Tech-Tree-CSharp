import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createPlayerProfiles, decodeMessage, readProfile } from '../src/self-host/player-profiles';

// Protobuf encoding for the fixtures: varints, strings and nested messages.
const varint = (n: number) => {
  const out: number[] = [];
  do {
    out.push((n & 0x7f) | (n > 0x7f ? 0x80 : 0));
    n = Math.floor(n / 128);
  } while (n);
  return out;
};
const num = (field: number, value: number) => [...varint(field * 8), ...varint(value)];
const bytes = (field: number, data: number[] | string) => {
  const body = typeof data === 'string' ? [...Buffer.from(data)] : data;
  return [...varint(field * 8 + 2), ...varint(body.length), ...body];
};
const profileBytes = Uint8Array.from([
  ...bytes(1, [...bytes(2, 'OnTheRocks'), ...num(3, 271), ...bytes(4, 'Tank Destroyer'), ...num(5, 1234), ...bytes(6, 'ABC')]),
  ...bytes(2, [...num(1, 100), ...num(2, 27169491)]),
  ...bytes(11, 'en'),
]);
const errorBytes = Uint8Array.from([...num(1, 400), ...bytes(2, '!ERROR:AUTH_RESPONSE_STATUS_IS_LOGINERROR')]);
const jwt = (exp: number) =>
  ['{"alg":"HS256"}', JSON.stringify({ exp })].map((part) => Buffer.from(part).toString('base64url')).join('.') + '.sig_nature-1';

test('a public profile decodes without a schema; an error answer stays an error', () => {
  const profile = readProfile(decodeMessage(profileBytes));
  assert.deepEqual(
    { ...profile, baseFields: undefined },
    { nick: 'OnTheRocks', title: 'Tank Destroyer', clanId: 1234, clanTag: 'ABC', level: 100, baseFields: undefined },
  );
  assert.deepEqual((profile as { baseFields: Record<string, unknown> }).baseFields[3], [271]);
  assert.deepEqual(readProfile(decodeMessage(errorBytes)), { error: '!ERROR:AUTH_RESPONSE_STATUS_IS_LOGINERROR' });
  assert.throws(() => decodeMessage(Uint8Array.from([0x0a, 0x05, 0x41])), /truncated/);
});

test('only the admin saves and tests the token; it is kept in a file and never shown', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'player-profile-'));
  const token = jwt(Math.floor(Date.now() / 1000) + 86400);
  const seen: { url: string; auth: string | null }[] = [];
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const auth = new Headers(init?.headers).get('Authorization');
    seen.push({ url: url.toString(), auth });
    if (url.searchParams.get('method') === 'jzx_findUsersByNickPrefix') return Response.json({ 5363987: 'OnTheRocks', 21259188: '*OnTheRocks666' });
    // Only the bearer header signs in, in this fixture.
    return new Response(auth === `Bearer ${token}` ? profileBytes : errorBytes, { status: auth ? 200 : 400 });
  }) as typeof fetch;
  const profiles = createPlayerProfiles({ tokenFile: join(dir, 'token.json'), fetcher });
  const env = (username: string, role = 'admin') => ({
    ACCOUNT_API_URL: 'https://accounts.test',
    ACCOUNT_API_KEY: 'fixture-key',
    ACCOUNT_FETCH: (async () => new Response(JSON.stringify({ user: { id: '1', username, role } }))) as typeof fetch,
  });
  const request = (body?: unknown, origin = 'https://site.test') =>
    new Request('https://site.test/api/player-profile/admin', {
      method: body ? 'POST' : 'GET',
      headers: { Cookie: `__Host-wt_session=${'a'.repeat(64)}`, Origin: origin, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  try {
    assert.equal((await profiles.admin(new Request('https://site.test/api/player-profile/admin'), env('admin'))).status, 401);
    assert.equal((await profiles.admin(request(), env('someone'))).status, 403);
    assert.equal((await profiles.admin(request({ action: 'test', nick: 'OnTheRocks' }), env('admin'))).status, 409, 'no token yet');
    assert.equal((await profiles.admin(request({ token }, 'https://evil.test'), env('admin'))).status, 403);
    assert.equal((await profiles.admin(request({ token: jwt(1) }), env('admin'))).status, 400, 'expired');
    const saved = await profiles.admin(request({ token }), env('admin'));
    assert.equal(saved.status, 200);
    assert.equal(JSON.parse(readFileSync(join(dir, 'token.json'), 'utf8')).token, token);
    const tested = await profiles.admin(request({ action: 'test', nick: 'OnTheRocks' }), env('admin'));
    const body = await tested.text();
    assert.ok(!body.includes(token), 'the token is never in a response');
    const result = JSON.parse(body);
    assert.deepEqual([result.test.user.id, result.test.how, result.test.profile.title], ['5363987', 'Bearer 请求头', 'Tank Destroyer']);
    assert.deepEqual([result.lastTest.ok, result.lastTest.how], [true, 'Bearer 请求头']);
    // The nickname search goes without the token; the profile tries the parameter, then the header.
    assert.equal(seen[0].auth, null);
    assert.ok(!seen[0].url.includes('token='));
    assert.ok(seen[1].url.includes('token='));
    assert.equal(seen[2].auth, `Bearer ${token}`);
    const unknown = await (await profiles.admin(request({ action: 'test', nick: 'NoSuchPilot' }), env('admin'))).json();
    assert.equal(unknown.lastTest.ok, false);
    const cleared = await (await profiles.admin(request({ action: 'clear' }), env('admin'))).json();
    assert.equal(cleared.configured, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
