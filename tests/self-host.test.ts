import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/replays/worker';
import { mysqlBlacklistDatabase } from '../src/self-host/mysql-blacklist';
const origin = 'https://wtwiki.pw';
const assets = {
  async fetch() {
    return new Response('assets');
  },
};
test('old HTML entry points redirect to the standalone origin without losing the path or query', async () => {
  for (const path of [
    '/',
    '/t/',
    '/t/index.html?country=china',
    '/u/?manage=1',
    '/a/?returnTo=%2Fu%2F',
    '/m/',
    '/m/3d/',
    '/r/',
    '/u/index.html',
  ]) {
    const response = await worker.fetch(new Request(`https://example.test${path}`), {
      ASSETS: assets,
      PUBLIC_REDIRECT_ORIGIN: origin,
    });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('Location'), origin + path);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  }
});
test('self-hosted requests cannot redirect in a loop, assets stay local and stale blacklist writes are rejected', async () => {
  const env = { ASSETS: assets, PUBLIC_REDIRECT_ORIGIN: origin };
  assert.equal(await (await worker.fetch(new Request(origin + '/'), env)).text(), 'assets');
  assert.equal(
    await (await worker.fetch(new Request('https://example.test/assets/app.js'), env)).text(),
    'assets',
  );
  const post = new Request('https://example.test/api/uid/blacklist', {
    method: 'POST',
    body: '{}',
  });
  assert.equal((await worker.fetch(post, env)).status, 409);
});
test('MySQL storage preserves string UIDs and treats duplicate rows as unchanged', async () => {
  const queries: { sql: string; values: unknown[] }[] = [];
  const pool = {
    async execute(sql: string, values: unknown[]): Promise<[unknown, unknown]> {
      queries.push({ sql, values });
      return [{ affectedRows: 0 }, []];
    },
  };
  const adapter = mysqlBlacklistDatabase(pool);
  const result = await adapter
    .prepare(
      'INSERT INTO blacklist_players (uid, nickname, reason, evidence, updated_at, added_by) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(uid) DO NOTHING',
    )
    .bind(
      '18446744073709551614',
      'nickname',
      'reason',
      '[]',
      '2026-10-03T00:00:00Z',
      'account:test',
    )
    .run();
  assert.equal(result.meta.changes, 0);
  assert.ok(queries[0].sql.startsWith('INSERT IGNORE INTO'));
  assert.ok(!queries[0].sql.includes('ON CONFLICT'));
  assert.equal(queries[0].values[0], '18446744073709551614');
  assert.throws(() => adapter.prepare('DROP TABLE wt_users'), /Unsupported/);
});
test('MySQL translates admin overrides to atomic upserts without INSERT IGNORE', async () => {
  let actual = '';
  let values: unknown[] = [];
  const db = mysqlBlacklistDatabase({
    async execute(sql, args) {
      actual = sql;
      values = args;
      return [{ affectedRows: 1 }, []];
    },
  });
  await db
    .prepare(
      'INSERT INTO blacklist_overrides (uid, deleted) VALUES (?, ?) ON CONFLICT(uid) DO UPDATE SET deleted = excluded.deleted',
    )
    .bind('18446744073709551614', 1)
    .run();
  assert.equal(
    actual,
    'INSERT INTO blacklist_overrides (uid, deleted) VALUES (?, ?) ON DUPLICATE KEY UPDATE deleted = VALUES(deleted)',
  );
  assert.deepEqual(values, ['18446744073709551614', 1]);
});
