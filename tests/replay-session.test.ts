import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ReplaySession } from '../src/self-host/replay-session';
const request = () => new Request('https://site.test/api/replays?nickname=sample&limit=5&mode=all');
const initial = 'identity_sid=old-secret';
const raw = JSON.stringify({ limit: 5, items: [] });
function fixture(fn: typeof fetch) {
  const dir = mkdtempSync(join(tmpdir(), 'wt-replay-'));
  const file = join(dir, 'session.json');
  const manager = new ReplaySession(file, initial, fn);
  return { manager, file, dir, close: () => rmSync(dir, { recursive: true, force: true }) };
}
test('official replacement cookies are used by the next request and survive restart', async () => {
  const calls: string[] = [];
  const fetcher = (async (url, options) => {
    calls.push(new Headers(options?.headers).get('Cookie')!);
    assert.equal(options?.redirect, 'manual');
    return String(url).endsWith('/api/replay')
      ? new Response(raw)
      : new Response('ok', {
          headers: { 'Set-Cookie': 'identity_sid=rotated-secret; Path=/; Secure; HttpOnly' },
        });
  }) as typeof fetch;
  const f = fixture(fetcher);
  try {
    assert.equal((await f.manager.query(request())).status, 200);
    assert.deepEqual(calls, [initial, 'identity_sid=rotated-secret']);
    const restarted = new ReplaySession(f.file, 'identity_sid=stale-environment', fetcher);
    assert.equal(restarted.cookie(), 'identity_sid=rotated-secret');
    assert.equal(restarted.status().code, 'OK');
    assert.ok(!JSON.stringify(restarted.status()).includes('secret'));
    if (process.platform !== 'win32') assert.equal(statSync(f.file).mode & 0o777, 0o600);
  } finally {
    f.close();
  }
});
test('cookie domain, path, expiry and credential destinations are enforced', async () => {
  const f = fixture((async () => {
    const headers = new Headers();
    headers.append('Set-Cookie', 'stolen=x; Domain=evil.test; Path=/');
    headers.append('Set-Cookie', 'scoped=x; Path=/other; Secure');
    headers.append('Set-Cookie', 'identity_sid=deleted; Max-Age=0; Path=/');
    return new Response('ok', { headers });
  }) as typeof fetch);
  try {
    await f.manager.fetch('https://warthunder.com/en/tournament/replay/');
    assert.equal(f.manager.cookie(), '');
    await assert.rejects(f.manager.fetch('https://evil.test/en/api/replay'));
    await assert.rejects(f.manager.fetch('https://warthunder.com/other'));
  } finally {
    f.close();
  }
});
test('login redirect and pseudo-empty JSON cannot replace the old saved authorization', async () => {
  for (const response of [
    () => new Response(null, { status: 302, headers: { Location: 'https://login.gaijin.net/' } }),
    () => new Response('{"limit":0,"items":[]}'),
  ]) {
    const f = fixture((async () => response()) as typeof fetch);
    try {
      const saved = readFileSync(f.file, 'utf8');
      assert.equal((await f.manager.replace('identity_sid=invalid-secret')).ok, false);
      assert.equal(f.manager.cookie(), initial);
      assert.equal(readFileSync(f.file, 'utf8'), saved);
    } finally {
      f.close();
    }
  }
});

test('official detail requests retain scoped cookies but replay file downloads never get or update authorization', async () => {
  const calls: { url: string; cookie: string | null; auth: string | null }[] = [];
  const f = fixture((async (input, init) => {
    calls.push({
      url: String(input),
      cookie: new Headers(init?.headers).get('Cookie'),
      auth: new Headers(init?.headers).get('Authorization'),
    });
    return new Response('ok', {
      headers: { 'Set-Cookie': 'identity_sid=download-secret; Domain=warthunder.com; Path=/' },
    });
  }) as typeof fetch);
  try {
    await f.manager.fetch('https://warthunder.com/en/api/replay/8278619900505222289');
    const retained = f.manager.cookie();
    await f.manager.fetch('https://wt-game-replays.warthunder.com/72e390f00017ec91/0009.wrpl', {
      headers: { Cookie: 'accidental-secret', Authorization: 'accidental-secret' },
    });
    assert.equal(calls[0].cookie, initial);
    assert.equal(calls[1].cookie, null);
    assert.equal(calls[1].auth, null);
    assert.equal(f.manager.cookie(), retained);
    for (const url of [
      'https://warthunder.com/en/api/replay/1?evil=1',
      'https://wt-game-replays.warthunder.com/other',
      'https://evil.test/72e390f00017ec91/0009.wrpl',
    ])
      await assert.rejects(f.manager.fetch(url));
    assert.equal(calls.length, 2);
  } finally {
    f.close();
  }
});
test('a late official response cannot overwrite a newly installed session', async () => {
  let release!: (value: Response) => void;
  let first = true;
  const f = fixture((async (url) => {
    if (first) {
      first = false;
      return new Promise<Response>((resolve) => {
        release = resolve;
      });
    }
    return new Response(String(url).endsWith('/api/replay') ? raw : 'ok');
  }) as typeof fetch);
  try {
    const pending = f.manager.fetch('https://warthunder.com/en/tournament/replay/');
    assert.equal((await f.manager.replace('identity_sid=new-secret')).status, 200);
    release(
      new Response('ok', { headers: { 'Set-Cookie': 'identity_sid=late-old-secret; Path=/' } }),
    );
    await pending;
    assert.equal(f.manager.cookie(), 'identity_sid=new-secret');
    assert.ok(!readFileSync(f.file, 'utf8').includes('late-old-secret'));
  } finally {
    f.close();
  }
});
test('failed persistence does not report successful replacement or expose credentials', async () => {
  const f = fixture(
    (async (url) => new Response(String(url).endsWith('/api/replay') ? raw : 'ok')) as typeof fetch,
  );
  try {
    rmSync(f.file);
    // A directory occupying the destination makes the final atomic rename fail.
    const { mkdirSync } = await import('node:fs');
    mkdirSync(f.file);
    await assert.rejects(f.manager.replace('identity_sid=new-secret'));
    assert.equal(f.manager.cookie(), initial);
  } finally {
    f.close();
  }
});
test('only the fixed owner can read/write authorization and cross-origin submissions fail', async () => {
  const f = fixture(
    (async (url) => new Response(String(url).endsWith('/api/replay') ? raw : 'ok')) as typeof fetch,
  );
  const req = (method = 'GET', origin = 'https://site.test') =>
    new Request('https://site.test/api/replays/admin/session', {
      method,
      headers: {
        Cookie: `__Host-wt_session=${'a'.repeat(64)}`,
        Origin: origin,
        'Content-Type': 'application/json',
      },
      body: method === 'POST' ? JSON.stringify({ cookie: 'identity_sid=new-secret' }) : undefined,
    });
  const env = (username: string, role = 'admin') => ({
    ACCOUNT_API_URL: 'https://accounts.test',
    ACCOUNT_API_KEY: 'fixture-key',
    ACCOUNT_FETCH: (async () =>
      new Response(JSON.stringify({ user: { id: '1', username, role } }))) as typeof fetch,
  });
  try {
    assert.equal((await f.manager.admin(new Request(req().url), env('admin'))).status, 401);
    assert.equal((await f.manager.admin(req(), env('other_admin'))).status, 403);
    assert.equal((await f.manager.admin(req(), env('admin', 'member'))).status, 403);
    assert.equal(
      (await f.manager.admin(req('POST', 'https://evil.test'), env('admin'))).status,
      403,
    );
    const status = await f.manager.admin(req(), env('admin'));
    assert.equal(status.status, 200);
    assert.ok(!(await status.text()).includes('secret'));
    assert.equal((await f.manager.admin(req('POST'), env('admin'))).status, 200);
    assert.equal(f.manager.cookie(), 'identity_sid=new-secret');
  } finally {
    f.close();
  }
});
test('unreadable stored state does not fall back to stale environment authorization', () => {
  const f = fixture(fetch);
  try {
    const { file } = f;
    const content = readFileSync(file, 'utf8');
    assert.ok(content.includes('old-secret'));
    rmSync(file);
    mkdirSync(file);
    const restarted = new ReplaySession(file, initial);
    assert.equal(restarted.cookie(), '');
    assert.equal(restarted.status().storageError, true);
  } finally {
    f.close();
  }
});
