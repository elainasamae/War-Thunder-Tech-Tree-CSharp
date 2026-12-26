import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  candles,
  compareRun,
  createMarket,
  parseAsset,
  parseToken,
  quoteLine,
  tokenExpiry,
  type Asset,
  type Quote,
} from '../src/self-host/market';

const jwt = (exp: number) =>
  ['{"alg":"HS256"}', JSON.stringify({ exp })].map((part) => Buffer.from(part).toString('base64url')).join('.') + '.sig_nature-1';
const hour = 3600;
const coeff = 1e8;
const asset = (hash: string, price: number | null, buy: number | null = null, depth = 1, buyDepth = 0): Asset => ({
  appid: 1067,
  hash,
  name: hash,
  color: null,
  icon: null,
  quote: [price, buy, depth, buyDepth],
  kind: { type: null, country: null, vehicleType: null },
});

test('a pasted token may be the JWT, quoted, or the whole localStorage entry', () => {
  const token = jwt(2000000000);
  assert.equal(parseToken(token), token);
  assert.equal(parseToken(` "${token}" `), token);
  assert.equal(parseToken(JSON.stringify({ token, refreshToken: 'x' })), token);
  assert.equal(parseToken('not a token'), null);
  assert.equal(parseToken('{"token":'), null);
  assert.equal(tokenExpiry(token), 2000000000);
  assert.equal(tokenExpiry('a.b.c'), null);
});

test('a listing keeps its name without zero-width spaces and only safe colours and icons', () => {
  assert.deepEqual(
    parseAsset({ appid: '1067', hash_name: 'decal_x', name: 'Decal​ X', color: 'ff8800', icon: 'https://x/icon.png', price: '123400000', buy_price: '0', depth: '7', buy_depth: 3 }),
    { appid: 1067, hash: 'decal_x', name: 'Decal X', color: 'ff8800', icon: 'https://x/icon.png', quote: [123400000, null, 7, 3], kind: { type: null, country: null, vehicleType: null } },
  );
  // The kind of item comes from the listing's tags; odd values are dropped.
  assert.deepEqual(
    parseAsset({ appid: 1067, hash_name: 's', tags: ['type:skin', 'quality:rare', 'country:south_africa', 'vehicleType:<b>'] })?.kind,
    { type: 'skin', country: 'south_africa', vehicleType: null },
  );
  assert.deepEqual(parseAsset({ appid: 1067, market_hash_name: 'y', color: 'red;x', icon: 'java script:' })?.color, null);
  assert.equal(parseAsset({ appid: 1067, hash_name: 'z', icon: 'javascript: x' })?.icon, null);
  assert.equal(parseAsset({ appid: 0, hash_name: 'z' }), null);
  assert.equal(parseAsset({ appid: 1067 }), null);
});

test('a run stores only what changed, marks unlisted items sold out and chains a clamped index', () => {
  const last = new Map<string, Quote>([
    ['a', [100, 90, 2, 1]],
    ['b', [100, null, 1, 0]],
    ['c', [100, null, 1, 0]],
    ['gone', [50, 40, 1, 1]],
  ]);
  const assets = new Map([
    ['a', asset('a', 100, 90, 2, 1)], // unchanged
    ['b', asset('b', 400)], // ×4, counted as ×2
    ['c', asset('c', 50)], // ×0.5
    ['new', asset('new', 10)],
  ]);
  const run = compareRun(last, assets);
  assert.deepEqual([...run.changed.keys()].sort(), ['b', 'c', 'gone', 'new']);
  assert.deepEqual(run.changed.get('gone'), [null, 40, 0, 1]);
  assert.deepEqual([run.up, run.down, run.flat], [1, 1, 1]);
  assert.ok(Math.abs(run.factor - 1) < 1e-12, 'ln 1 + ln 2 + ln 0.5 = 0');
  // A sold-out item stays sold out without a new tick.
  assert.equal(compareRun(new Map<string, Quote>([['gone', [null, 40, 0, 1]]]), new Map()).changed.size, 0);
});

test('a quote line compares with 24 hours and 7 days ago, or the first price while the history is short', () => {
  const now = 1_800_000_000;
  const ticks = [
    { ts: now - 10 * 86400, price: 1 * coeff, buy: null, depth: 1, buyDepth: 0 },
    { ts: now - 2 * 86400, price: 2 * coeff, buy: null, depth: 1, buyDepth: 0 },
    { ts: now - hour, price: 3 * coeff, buy: 2.5 * coeff, depth: 4, buyDepth: 2 },
  ];
  const line = quoteLine(ticks, now);
  assert.equal(line.price, 3);
  assert.equal(line.buyPrice, 2.5);
  assert.equal(line.change24, 50);
  assert.equal(line.change7d, 200);
  assert.equal(line.spark.length, 48);
  assert.equal(line.spark7.length, 43);
  assert.equal(line.spark.at(-1), 3);
  const young = quoteLine(ticks.slice(-1), now);
  assert.equal(young.change24, 0, 'from its first price');
});

test('K lines carry the last close into quiet buckets and have no body while sold out', () => {
  const t0 = 1_800_000_000 - (1_800_000_000 % hour);
  const ticks = [
    { ts: t0 + 60, price: 10 * coeff, buy: 8 * coeff, depth: 3, buyDepth: 1 },
    { ts: t0 + 120, price: 12 * coeff, buy: 8 * coeff, depth: 2, buyDepth: 1 },
    { ts: t0 + 180, price: 9 * coeff, buy: 8 * coeff, depth: 2, buyDepth: 1 },
    { ts: t0 + 2 * hour + 10, price: null, buy: 8 * coeff, depth: 0, buyDepth: 1 },
  ];
  const k = candles(ticks, hour, t0 + 3 * hour);
  assert.deepEqual(k[0], { time: t0, open: 10, high: 12, low: 9, close: 9, buy: 8, depth: 2, buyDepth: 1 });
  assert.deepEqual(k[1], { time: t0 + hour, open: 9, high: 9, low: 9, close: 9, buy: 8, depth: 2, buyDepth: 1 });
  assert.deepEqual([k[2].open, k[2].close, k[2].depth], [null, null, 0]);
  assert.equal(k.length, 4);
});

/** Just enough of MySQL for the statements the market runs. */
function fakeDatabase() {
  const items: { id: number; appid: number; hash_name: string; name: string; color: string | null; icon: string | null; first_seen: number; last_seen: number }[] = [];
  const ticks: { item_id: number; ts: number; price: number | null; buy_price: number | null; depth: number; buy_depth: number }[] = [];
  const runs: { ts: number; items: number; idx: number; up: number; down: number; flat: number; seconds: number }[] = [];
  const latest = (before = Infinity) => {
    const byItem = new Map<number, (typeof ticks)[number]>();
    for (const t of [...ticks].sort((a, b) => a.ts - b.ts)) if (t.ts < before) byItem.set(t.item_id, t);
    return [...byItem.values()];
  };
  const pool = {
    async execute(sql: string, values: unknown[]): Promise<[unknown, unknown]> {
      const v = values as never[];
      if (sql.startsWith('INSERT INTO market_items')) {
        for (let i = 0; i < v.length; i += 7) {
          const [appid, hash_name, name, color, icon, first, last] = v.slice(i, i + 7);
          const row = items.find((r) => r.appid === appid && r.hash_name === hash_name);
          if (row) Object.assign(row, { name, last_seen: last, color: color ?? row.color, icon: icon ?? row.icon });
          else items.push({ id: items.length + 1, appid, hash_name, name, color, icon, first_seen: first, last_seen: last });
        }
      } else if (sql.startsWith('INSERT INTO market_ticks')) {
        for (let i = 0; i < v.length; i += 6) {
          const [item_id, ts, price, buy_price, depth, buy_depth] = v.slice(i, i + 6);
          ticks.push({ item_id, ts, price, buy_price, depth, buy_depth });
        }
      } else if (sql.startsWith('INSERT INTO market_runs')) {
        const [ts, n, idx, up, down, flat, seconds] = v;
        runs.push({ ts, items: n, idx, up, down, flat, seconds });
      } else if (sql.startsWith('SELECT id, appid, hash_name FROM market_items')) return [items, []];
      else if (sql.includes('JOIN (SELECT item_id, MAX(ts) AS ts FROM market_ticks GROUP BY item_id)'))
        return [latest().map((t) => ({ ...t, ...items.find((i) => i.id === t.item_id) })), []];
      else if (sql.startsWith('SELECT ts, idx FROM market_runs')) return [[...runs].reverse().slice(0, 1), []];
      else if (sql.includes('FROM market_items WHERE appid = ?')) return [items.filter((i) => i.appid === v[0]), []];
      else if (sql.includes('FROM market_items WHERE id = ?')) return [items.filter((i) => i.id === v[0]), []];
      else if (sql.includes('WHERE ts < ? GROUP BY item_id')) return [latest(v[0]), []];
      else if (sql.includes('FROM market_ticks WHERE ts >= ?')) return [ticks.filter((t) => t.ts >= v[0] && t.ts < v[1]).sort((a, b) => a.ts - b.ts), []];
      else if (sql.includes('FROM market_ticks WHERE item_id = ?')) return [ticks.filter((t) => t.item_id === v[0]).sort((a, b) => a.ts - b.ts), []];
      else if (sql.startsWith('SELECT MIN(ts) AS first')) return [[{ first: runs[0]?.ts ?? null }], []];
      else if (sql.startsWith('SELECT ts, idx, items, up, down, flat FROM market_runs')) return [runs.filter((r) => r.ts >= v[0]), []];
      else throw new Error(`unexpected SQL: ${sql}`);
      return [{ affectedRows: 1 }, []];
    },
  };
  return { pool, items, ticks, runs };
}

test('the admin sets the token; runs page through the War Thunder listings and the page reads the quotes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'market-'));
  try {
    const db = fakeDatabase();
    const token = jwt(Math.floor(Date.now() / 1000) + 86400);
    let prices: Record<string, number> = { 'decal_a': 2 * coeff, 'skin_b': 10 * coeff };
    const requests: URLSearchParams[] = [];
    const fetcher = (async (_url: string | URL | Request, init?: RequestInit) => {
      const body = new URLSearchParams(String(init?.body));
      requests.push(body);
      if (body.get('token') !== token) return Response.json({ response: { success: false, error: 'TOKEN_REQUIRED' } });
      if (body.get('action') === 'cln_market_info')
        return Response.json({ result: { games: { 1: { appid: 1067, name: 'War Thunder' }, 2: { appid: 1077, name: 'Enlisted' } } } });
      const skip = Number(body.get('skip'));
      const tags: Record<string, string[]> = { decal_a: ['type:decal', 'country:usa'], skin_b: ['type:skin', 'country:ussr', 'vehicleType:tank'] };
      const listed = Object.entries(prices).map(([hash_name, price]) => ({ appid: 1067, hash_name, name: hash_name, price, depth: 3, buy_depth: 1, tags: tags[hash_name] }));
      return Response.json({ result: { success: true, assets: listed.slice(skip, skip + Number(body.get('count'))) } });
    }) as typeof fetch;
    const logs: string[] = [];
    const market = createMarket({ pool: db.pool, tokenFile: join(dir, 'market-token.json'), fetcher, pageDelayMs: 0, log: (l) => logs.push(l) });
    const stop = market.start();
    const env = (username: string, role = 'admin') => ({
      ACCOUNT_API_URL: 'https://accounts.test',
      ACCOUNT_API_KEY: 'fixture-key',
      ACCOUNT_FETCH: (async () => new Response(JSON.stringify({ user: { id: '1', username, role } }))) as typeof fetch,
    });
    const admin = (body?: unknown, origin = 'https://site.test') =>
      new Request('https://site.test/api/market/admin', {
        method: body ? 'POST' : 'GET',
        headers: { Cookie: `__Host-wt_session=${'a'.repeat(64)}`, Origin: origin, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
    assert.equal((await market.admin(new Request('https://site.test/api/market/admin'), env('admin'))).status, 401);
    assert.equal((await market.admin(admin(), env('someone'))).status, 403);
    assert.equal((await market.admin(admin({ token }), env('admin'))).status, 200);
    assert.equal((await market.admin(admin({ token }, 'https://evil.test'), env('admin'))).status, 403);
    assert.equal((await market.admin(admin({ token: 'oops' }), env('admin'))).status, 400);
    assert.equal((await market.admin(admin({ token: jwt(1) }), env('admin'))).status, 400, 'expired');
    // The token is kept in the file, never in a response.
    assert.equal(JSON.parse(readFileSync(join(dir, 'market-token.json'), 'utf8')).token, token);
    const wait = async () => {
      for (let i = 0; i < 100 && !db.runs.length; i++) await new Promise((r) => setTimeout(r, 10));
    };
    await wait();
    const shown = await (await market.admin(admin(), env('admin'))).text();
    assert.ok(!shown.includes(token));
    assert.equal(JSON.parse(shown).state, 'ok');
    assert.ok(requests.every((r) => ['cln_market_info', 'cln_market_search'].includes(r.get('action')!)), 'read-only queries');
    assert.ok(requests.filter((r) => r.get('action') === 'cln_market_search').every((r) => r.get('appid_filter') === '1067'));
    assert.equal(db.items.length, 2);
    assert.equal(db.ticks.length, 2);
    assert.equal(db.runs[0].idx, 1000);

    // Second run: one price doubled, the other unchanged; the first run is moved back an hour.
    db.runs[0].ts -= hour;
    for (const t of db.ticks) t.ts -= hour;
    prices = { 'decal_a': 4 * coeff, 'skin_b': 10 * coeff };
    const before = db.runs.length;
    await market.admin(admin({ action: 'collect' }), env('admin'));
    for (let i = 0; i < 100 && db.runs.length === before; i++) await new Promise((r) => setTimeout(r, 10));
    assert.equal(db.ticks.length, 3, 'only the changed price is stored');
    assert.ok(Math.abs(db.runs[1].idx - 1000 * Math.SQRT2) < 1e-6, 'geometric mean of ×2 and ×1');

    const items = await (await market.handler(new Request('https://site.test/api/market/items'))).json();
    const decal = items.items.find((i: { hash: string }) => i.hash === 'decal_a');
    assert.deepEqual([decal.price, decal.change24], [4, 100]);
    // Each item carries its kind for the page's filters, kept on disk for the next start.
    assert.deepEqual([decal.type, decal.country, decal.vehicleType], ['decal', 'usa', null]);
    const skin = items.items.find((i: { hash: string }) => i.hash === 'skin_b');
    assert.deepEqual([skin.type, skin.country, skin.vehicleType], ['skin', 'ussr', 'tank']);
    assert.equal(JSON.parse(readFileSync(join(dir, 'market-kinds.json'), 'utf8'))['1067	skin_b'].type, 'skin');
    // The home page asks for the top gainers only.
    const top = await (await market.handler(new Request('https://site.test/api/market/items?top=5'))).json();
    assert.deepEqual(top.items.map((i: { hash: string; change24: number }) => [i.hash, i.change24]), [['decal_a', 100]]);
    const recent = await (await market.handler(new Request('https://site.test/api/market/overview?days=18'))).json();
    assert.equal(recent.index.length, 2);
    const overview = await (await market.handler(new Request('https://site.test/api/market/overview'))).json();
    assert.deepEqual(overview.game, { appid: 1067, name: 'War Thunder' });
    assert.equal(overview.index.length, 2);
    assert.equal(overview.status.updating, true);
    assert.ok(!JSON.stringify(overview).includes(token));
    const detail = await (await market.handler(new Request(`https://site.test/api/market/item?id=${decal.id}&bucket=3600`))).json();
    assert.equal(detail.ticks, 2);
    assert.equal(detail.candles.at(-1).close, 4);
    assert.equal((await market.handler(new Request('https://site.test/api/market/item?id=x'))).status, 400);
    assert.equal((await market.handler(new Request('https://site.test/api/market/item?id=99'))).status, 404);
    stop();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('requests that find no current list share one reading of the ticks, a day at a time', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'market-'));
  try {
    const db = fakeDatabase();
    const now = Math.floor(Date.now() / 1000);
    const day = 86400;
    // Prices before the window, exactly at its start, on day boundaries and just now.
    const ages = [9 * day, 7 * day, 5 * day, 5 * day - 1, 2 * day + 1, day, 5000, 1];
    db.items.push({ id: 1, appid: 1067, hash_name: 'decal_a', name: 'decal_a', color: null, icon: null, first_seen: now - 9 * day, last_seen: now });
    db.ticks.push(...ages.map((age, i) => ({ item_id: 1, ts: now - age, price: (i + 1) * coeff, buy_price: null, depth: i, buy_depth: 0 })));
    const windows: number[][] = [];
    let release = () => {};
    let held: Promise<void> | null = null;
    let fail = false;
    const pool = {
      async execute(sql: string, values: unknown[]): Promise<[unknown, unknown]> {
        if (sql.includes('FROM market_ticks WHERE ts >= ?')) {
          windows.push(values as number[]);
          if (fail) throw new Error('database gone');
          await held;
        }
        return db.pool.execute(sql, values);
      },
    };
    const token = jwt(now + day);
    const fetcher = (async (_url: unknown, init?: RequestInit) =>
      new URLSearchParams(String(init?.body)).get('action') === 'cln_market_info'
        ? Response.json({ result: { games: { 1: { appid: 1067, name: 'War Thunder' } } } })
        : Response.json({ result: { assets: [{ appid: 1067, hash_name: 'decal_a', name: 'decal_a', price: 20 * coeff, depth: 1, buy_depth: 0 }] } })) as typeof fetch;
    const market = createMarket({ pool, tokenFile: join(dir, 't.json'), fetcher, pageDelayMs: 0, intervalMs: 3600000, log: () => {} });
    const get = async (query = '') => (await market.handler(new Request(`https://site.test/api/market/items${query}`))).json();
    const hold = () => (held = new Promise((resolve) => (release = resolve)));
    const until = async (done: () => boolean) => {
      for (let i = 0; i < 200 && !done(); i++) await new Promise((r) => setTimeout(r, 10));
      assert.ok(done());
    };

    // A failed reading is not kept: the next request tries again.
    fail = true;
    assert.equal((await market.handler(new Request('https://site.test/api/market/items'))).status, 503);
    fail = false;
    windows.length = 0;

    hold();
    const waiting = [get(), get(), get('?top=5'), get('?top=5')];
    await until(() => windows.length > 0);
    waiting.push(get());
    release();
    const [first, second, top] = await Promise.all(waiting);
    assert.deepEqual(second, first);
    assert.deepEqual(top.items.map((i: { id: number }) => i.id), [1]);
    // One pass over the seven days: windows of a day, one after another, up to now.
    assert.equal(windows.length, 8);
    windows.forEach(([from, to], i) => assert.deepEqual([from - windows[0][0], to - from], [i * day, day]));
    assert.ok(windows[0][0] <= first.generated - 7 * day && windows[7][1] > first.generated);
    // The same line as from all ticks at once: none lost or counted twice.
    const all = db.ticks.map((t) => ({ ts: t.ts, price: t.price, buy: t.buy_price, depth: t.depth, buyDepth: t.buy_depth }));
    const { price, change24, change7d, spark, spark7 } = first.items[0];
    const line = quoteLine(all, first.generated);
    assert.deepEqual({ price, change24, change7d, spark, spark7 }, { price: line.price, change24: line.change24, change7d: line.change7d, spark: line.spark, spark7: line.spark7 });
    await get();
    assert.equal(windows.length, 8, 'the list is kept until the next run');

    // An older list answers at once while its successor is read.
    const wall = Date.now;
    Date.now = () => wall() + 16 * 60000;
    try {
      hold();
      assert.equal((await get()).generated, first.generated);
      await until(() => windows.length > 8);
      release();
      await until(() => windows.length === 16);
    } finally {
      Date.now = wall;
    }

    // A run that ends while the list is being read: the list is not taken for the new run's.
    const later = Date.now() + 40 * 60000;
    const clock = Date.now;
    Date.now = () => later;
    try {
      hold();
      windows.length = 0;
      const old = get();
      await until(() => windows.length > 0);
      const posted = await market.sync(new Request('https://site.test/api/market/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) }));
      assert.equal(posted.status, 200);
      await until(() => db.runs.length === 1);
      await new Promise((r) => setTimeout(r, 20));
      release();
      const before = await old;
      assert.notEqual(before.items[0].price, 20);
      // The run's own list is read without anybody asking; until it is there the old one answers at once.
      await until(() => windows.length >= 16);
      let now20 = await get();
      for (let i = 0; i < 100 && now20.items[0].price !== 20; i++) {
        await new Promise((r) => setTimeout(r, 5));
        now20 = await get();
      }
      assert.equal(now20.items[0].price, 20);
      const read = windows.length;
      await get();
      assert.equal(windows.length, read, 'the new list is kept');
    } finally {
      Date.now = clock;
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an expired token pauses the quotes and says so to the admin only', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'market-'));
  try {
    const db = fakeDatabase();
    const fetcher = (async () => Response.json({ response: { success: false, error: 'TOKEN_EXPIRED' } })) as typeof fetch;
    const market = createMarket({ pool: db.pool, tokenFile: join(dir, 't.json'), fetcher, pageDelayMs: 0, log: () => {} });
    const env = {
      ACCOUNT_API_URL: 'https://accounts.test',
      ACCOUNT_API_KEY: 'fixture-key',
      ACCOUNT_FETCH: (async () => new Response(JSON.stringify({ user: { id: '1', username: 'admin', role: 'admin' } }))) as typeof fetch,
    };
    const post = new Request('https://site.test/api/market/admin', {
      method: 'POST',
      headers: { Cookie: `__Host-wt_session=${'a'.repeat(64)}`, Origin: 'https://site.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: jwt(Math.floor(Date.now() / 1000) + 600) }),
    });
    await market.admin(post, env);
    let state = '';
    for (let i = 0; i < 100 && state !== 'expired'; i++) {
      await new Promise((r) => setTimeout(r, 10));
      state = (await (await market.admin(new Request('https://site.test/api/market/admin', { headers: { Cookie: `__Host-wt_session=${'a'.repeat(64)}` } }), env)).json()).state;
    }
    assert.equal(state, 'expired');
    const overview = await (await market.handler(new Request('https://site.test/api/market/overview'))).json();
    assert.equal(overview.status.updating, false);
    assert.ok(!JSON.stringify(overview).includes('TOKEN'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the paired sync helper hands over a market token that is tried before it is kept', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'market-'));
  try {
    const db = fakeDatabase();
    const tried: string[] = [];
    const good = jwt(Math.floor(Date.now() / 1000) + 7 * 24 * hour);
    const other = jwt(Math.floor(Date.now() / 1000) + 6 * 24 * hour);
    const refused = jwt(Math.floor(Date.now() / 1000) + 5 * 24 * hour).replace('sig_nature-1', 'refused');
    const fetcher = (async (_url: unknown, init?: RequestInit) => {
      const body = new URLSearchParams(String(init?.body));
      if (body.get('action') === 'cln_market_info') tried.push(body.get('token')!);
      return body.get('token') === refused
        ? Response.json({ response: { success: false, error: 'TOKEN_NOT_VALID' } })
        : Response.json({ response: { success: false, error: 'TEST_STOP' } });
    }) as typeof fetch;
    // A successful read: cln_market_info answers without success:false.
    const okFetcher = (async (url: unknown, init?: RequestInit) => {
      const body = new URLSearchParams(String(init?.body));
      if (body.get('token') === refused || body.get('action') !== 'cln_market_info') return fetcher(url as string, init);
      tried.push(body.get('token')!);
      return Response.json({ response: { success: true, apps: [] } });
    }) as typeof fetch;
    const file = join(dir, 't.json');
    const market = createMarket({ pool: db.pool, tokenFile: file, fetcher: okFetcher, pageDelayMs: 0, intervalMs: 3600000, log: () => {} });
    const post = (token: string) =>
      market.sync(new Request('https://site.test/api/market/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) }));
    assert.equal((await (await market.sync(new Request('https://site.test/api/market/sync'))).json()).configured, false);
    const saved = await post(good);
    assert.equal(saved.status, 200);
    const state = await saved.json();
    assert.deepEqual([state.configured, state.source], [true, 'helper']);
    assert.ok(!JSON.stringify(state).includes(good), 'the token is never echoed');
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).token, good);
    // The same token again is neither tried nor written again.
    const again = await post(good);
    assert.equal(again.status, 200);
    assert.equal((await again.json()).updatedAt, state.updatedAt);
    assert.ok(tried.includes(good));
    // A token the market refuses never replaces the working one; the next try waits a minute.
    const bad = await post(refused);
    assert.equal(bad.status, 400);
    assert.equal((await bad.json()).loginNeeded, true);
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).token, good);
    assert.equal((await post(other)).status, 429);
    // An expired one is not even tried.
    const expired = await post(jwt(Math.floor(Date.now() / 1000) - 60));
    assert.equal(expired.status, 400);
    assert.equal((await expired.json()).loginNeeded, true);
    assert.equal((await post('not a token')).status, 400);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
