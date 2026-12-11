import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { handleBlacklist, type BlacklistDatabase, type Statement } from '../src/uid/server';
import { mergePlayerLists, parsePublicList, parseDeletedUids } from '../src/uid/core';

const owner = 'a'.repeat(64);
const editor = 'c'.repeat(64);
const accountEnv = {
  ACCOUNT_API_URL: 'https://accounts.example.test',
  ACCOUNT_API_KEY: 'service-key-for-tests',
};
beforeEach(() => {
  mock.restoreAll();
  mock.method(globalThis, 'fetch', async (_url: unknown, init: RequestInit) => {
    const token = new Headers(init.headers).get('X-Session-Token');
    return Response.json({
      user: token
        ? {
            id: 'test-user',
            username: 'test-user',
            role: token === owner ? 'admin' : token === editor ? 'editor' : 'member',
          }
        : null,
    });
  });
});
const form = {
  uid: '18446744073709551614',
  nickname: 'unit-test-player',
  reason: '仅用于测试的原因',
  evidence: 'https://example.test/evidence',
};
const migration =
  readFileSync('db/migrations/0000_medical_black_bird.sql', 'utf8') +
  readFileSync('db/migrations/0001_blacklist_overrides.sql', 'utf8');
function adapter(sqlite: DatabaseSync): BlacklistDatabase {
  return {
    prepare(sql) {
      const query = sqlite.prepare(sql);
      let args: (string | number | null)[] = [];
      const statement: Statement = {
        bind(...values) {
          args = values as typeof args;
          return statement;
        },
        async all<T>() {
          return { results: query.all(...args) as T[] };
        },
        async run() {
          return { meta: { changes: Number(query.run(...args).changes) } };
        },
      };
      return statement;
    },
  };
}
function post(data = form, email: string | null = owner, origin = 'https://example.test') {
  const headers = new Headers({ 'Content-Type': 'application/json', Origin: origin });
  if (email) {
    headers.set('oai-authenticated-user-id', 'signed-in-test-user');
    headers.set('Cookie', '__Host-wt_session=' + (email === owner ? owner : 'b'.repeat(64)));
  }
  return new Request('https://example.test/api/uid/blacklist', {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
}
test('only the configured signed-in administrator may add, and cross-origin writes are rejected', async () => {
  const env = { ...accountEnv };
  assert.equal((await handleBlacklist(post(form, null), env)).status, 401);
  assert.equal((await handleBlacklist(post(form, 'another@example.test'), env)).status, 403);
  assert.equal((await handleBlacklist(post(form, owner, 'https://evil.test'), env)).status, 403);
  const status = await handleBlacklist(new Request('https://example.test/api/uid/admin'), env);
  assert.deepEqual(await status.json(), { signedIn: false, canManage: false, canEdit: false });
  assert.equal((await handleBlacklist(post(), {})).status, 503);
});
test('administrator adds persist after reopening storage and are public without authentication', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'uid-admin-'));
  const filename = join(directory, 'test.sqlite');
  let sqlite = new DatabaseSync(filename);
  try {
    sqlite.exec(migration);
    const response = await handleBlacklist(post(), {
      DB: adapter(sqlite),
      ...accountEnv,
    });
    assert.equal(response.status, 201);
    const saved = await response.json();
    assert.equal(saved.player.Uid, form.uid);
    sqlite.close();
    sqlite = new DatabaseSync(filename);
    const response2 = await handleBlacklist(new Request('https://example.test/api/uid/blacklist'), {
      DB: adapter(sqlite),
    });
    const [player] = parsePublicList(await response2.json());
    assert.equal(player.uid, form.uid);
    assert.equal(player.reason, form.reason);
    assert.deepEqual(player.evidence, [form.evidence]);
    const repeated = await handleBlacklist(post(), {
      DB: adapter(sqlite),
      ...accountEnv,
    });
    assert.equal(repeated.status, 200);
    assert.equal((await repeated.json()).created, false);
    const conflict = await handleBlacklist(post({ ...form, reason: '另一条原因' }), {
      DB: adapter(sqlite),
      ...accountEnv,
    });
    assert.equal(conflict.status, 409);
    assert.equal(
      (sqlite.prepare('SELECT COUNT(*) AS n FROM blacklist_players').get() as { n: number }).n,
      1,
    );
  } finally {
    sqlite.close();
    unlinkSync(filename);
    rmdirSync(directory);
  }
});
test('invalid UID, empty reason, executable evidence and malformed payload cannot be stored', async () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(migration);
  const env = { DB: adapter(sqlite), ...accountEnv };
  try {
    for (const input of [
      { ...form, uid: 'not-a-uid' },
      { ...form, reason: '' },
      { ...form, evidence: 'javascript:alert(1)' },
    ])
      assert.equal((await handleBlacklist(post(input), env)).status, 400);
    const malformed = post();
    const request = new Request(malformed.url, {
      method: 'POST',
      headers: malformed.headers,
      body: 'null',
    });
    assert.equal((await handleBlacklist(request, env)).status, 400);
    assert.equal(
      (sqlite.prepare('SELECT COUNT(*) AS n FROM blacklist_players').get() as { n: number }).n,
      0,
    );
    assert.equal((await handleBlacklist(post(), { ...accountEnv })).status, 503);
  } finally {
    sqlite.close();
  }
});
test('website records override reasons without losing existing aliases or duplicating UIDs', () => {
  const base = [{ uid: '123', aliases: ['old'], reason: '', updatedAt: null }];
  const added = [
    { uid: '123', aliases: ['new'], reason: '具体原因', updatedAt: '2026-10-03T00:00:00Z' },
  ];
  const merged = mergePlayerLists(base, added);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].aliases, ['new', 'old']);
  assert.equal(merged[0].reason, '具体原因');
});
function mutation(
  method: string,
  data: unknown,
  token: string | null = owner,
  origin = 'https://example.test',
) {
  return new Request('https://example.test/api/uid/blacklist', {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      ...(token ? { Cookie: '__Host-wt_session=' + token } : {}),
    },
    body: JSON.stringify(data),
  });
}
test('edits and deletions require a current administrator and reject cross-origin requests', async () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(migration);
  const env = { DB: adapter(sqlite), ...accountEnv };
  try {
    for (const method of ['PUT', 'DELETE']) {
      assert.equal((await handleBlacklist(mutation(method, form, null), env)).status, 401);
      assert.equal(
        (await handleBlacklist(mutation(method, form, 'b'.repeat(64)), env)).status,
        403,
      );
      assert.equal((await handleBlacklist(mutation(method, form, editor), env)).status, 403);
      assert.equal(
        (await handleBlacklist(mutation(method, form, owner, 'https://evil.test'), env)).status,
        403,
      );
      assert.equal(
        (await handleBlacklist(mutation(method, { ...form, uid: 123 }), env)).status,
        400,
      );
    }
    assert.equal((await handleBlacklist(mutation('POST', form, editor), env)).status, 201);
    assert.equal(
      (await handleBlacklist(mutation('PUT', { ...form, evidence: 'javascript:alert(1)' }), env))
        .status,
      400,
    );
    assert.equal(
      (await handleBlacklist(mutation('PUT', { ...form, aliases: [''] }), env)).status,
      400,
    );
    assert.equal((await handleBlacklist(mutation('DELETE', { uid: 'bad' }), env)).status, 400);
    assert.equal(
      (sqlite.prepare('SELECT COUNT(*) AS n FROM blacklist_overrides').get() as { n: number }).n,
      0,
    );
    mock.method(globalThis, 'fetch', async () =>
      Response.json({ user: { id: 'test-user', username: 'test-user', role: 'member' } }),
    );
    assert.equal((await handleBlacklist(mutation('PUT', form), env)).status, 403);
  } finally {
    sqlite.close();
  }
});
test('administrator edits replace external aliases and deletion persists without resurrecting feed records', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'uid-crud-'));
  const filename = join(directory, 'test.sqlite');
  let sqlite = new DatabaseSync(filename);
  sqlite.exec(migration);
  const read = async () =>
    (
      await handleBlacklist(new Request('https://example.test/api/uid/blacklist'), {
        DB: adapter(sqlite),
      })
    ).json();
  try {
    const base = [{ uid: form.uid, aliases: ['external-old'], reason: '旧原因', updatedAt: null }];
    assert.equal(
      (await handleBlacklist(post(), { DB: adapter(sqlite), ...accountEnv })).status,
      201,
    );
    const edit = {
      ...form,
      nickname: '新昵称',
      aliases: ['旧名保留'],
      reason: '新原因',
      evidence: '',
    };
    assert.equal(
      (await handleBlacklist(mutation('PUT', edit), { DB: adapter(sqlite), ...accountEnv })).status,
      200,
    );
    let data = await read();
    let list = mergePlayerLists(base, parsePublicList(data), parseDeletedUids(data));
    assert.deepEqual(list[0].aliases, ['新昵称', '旧名保留']);
    assert.equal(list[0].reason, '新原因');
    assert.equal(list[0].evidence, undefined);
    assert.equal(
      (
        sqlite.prepare('SELECT nickname FROM blacklist_players WHERE uid = ?').get(form.uid) as {
          nickname: string;
        }
      ).nickname,
      form.nickname,
    );
    assert.equal(
      (
        await handleBlacklist(mutation('DELETE', { uid: form.uid }), {
          DB: adapter(sqlite),
          ...accountEnv,
        })
      ).status,
      200,
    );
    sqlite.close();
    sqlite = new DatabaseSync(filename);
    data = await read();
    assert.deepEqual(mergePlayerLists(base, parsePublicList(data), parseDeletedUids(data)), []);
    assert.equal(
      (await handleBlacklist(post(), { DB: adapter(sqlite), ...accountEnv })).status,
      409,
    );
    assert.equal(
      (await handleBlacklist(mutation('PUT', edit), { DB: adapter(sqlite), ...accountEnv })).status,
      200,
    );
    data = await read();
    assert.equal(parsePublicList(data).length, 1);
    assert.deepEqual(parseDeletedUids(data), []);
    assert.equal(
      (
        await handleBlacklist(mutation('DELETE', { uid: '999999' }), {
          DB: adapter(sqlite),
          ...accountEnv,
        })
      ).status,
      200,
    );
    assert.deepEqual(parseDeletedUids(await read()), ['999999']);
  } finally {
    sqlite.close();
    unlinkSync(filename);
    rmdirSync(directory);
  }
});
