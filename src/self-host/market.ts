import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { accountIdentity, type AccountEnv } from '../accounts/server';
import { createMarketNames, MARKET_LANGUAGES } from './market-names';

// War Thunder items on the Gaijin Market followed like stock quotes (/market/). Every 15 minutes the
// server pages through the market's War Thunder listings with the market token the site admin pasted
// (read-only queries only: cln_market_info, cln_market_search) and keeps in MySQL a tick whenever an
// item's lowest sell price, highest buy order or order counts change, and per run an equal-weight
// chained index of the lowest sell prices (services/accounts/market-schema.sql). The token stays in a
// server file; no response ever contains it.

const API = 'https://market-proxy.gaijin.net/web';
/** Prices in the API (and the database) are GJN × 1e8. */
export const PRICE_COEFF = 1e8;
/** War Thunder's app id on the market, if the market list does not name it. */
const WAR_THUNDER = 1067;
const PAGE_SIZE = 100;
const MAX_PAGES = 200;
const DAY = 86400;

/** Lowest sell price, highest buy order (null when none is listed), sell and buy order counts. */
export type Quote = [price: number | null, buy: number | null, depth: number, buyDepth: number];
/** What kind of item a listing is, from its tags: "type:skin", "country:usa", "vehicleType:tank". */
export type Kind = { type: string | null; country: string | null; vehicleType: string | null };
export type Asset = { appid: number; hash: string; name: string; color: string | null; icon: string | null; quote: Quote; kind: Kind };
type Tick = { ts: number; price: number | null; buy: number | null; depth: number; buyDepth: number };

export class MarketError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
  get auth() {
    return this.code.includes('TOKEN') || this.code === 'AUTH_RESPONSE_STATUS_IS_LOGINERROR';
  }
}

const int = (value: unknown) => {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? n : null;
};
const text = (...values: unknown[]) => {
  for (const value of values) if (typeof value === 'string' && value.trim()) return value;
  return null;
};

/** One market listing as the search returns it; null without an app id and name key. */
export function parseAsset(raw: Record<string, unknown>): Asset | null {
  const appid = int(raw.appid);
  const hash = text(raw.hash_name, raw.market_hash_name);
  if (!appid || appid < 1 || !hash || hash.length > 255) return null;
  // The official names carry zero-width spaces (line-break hints).
  const name = (text(raw.name, raw.market_name, raw.title) ?? hash).replace(/​/g, '').slice(0, 255);
  const color = text(raw.color, raw.name_color);
  const icon = text(raw.icon, raw.icon_url);
  const tags = Array.isArray(raw.tags) ? raw.tags.map(String) : [];
  const tag = (name: string) => tags.find((t) => t.startsWith(`${name}:`))?.slice(name.length + 1).match(/^[a-z][a-z0-9_]{0,31}$/i)?.[0] ?? null;
  return {
    appid,
    hash,
    name,
    color: color && /^[0-9a-f]{3,8}$/i.test(color) ? color : null,
    icon: icon && icon.length <= 512 && /^[\x21-\x7e]+$/.test(icon) ? icon : null,
    quote: [int(raw.price) || null, int(raw.buy_price) || null, int(raw.depth) ?? 0, int(raw.buy_depth) ?? 0],
    kind: { type: tag('type'), country: tag('country'), vehicleType: tag('vehicleType') },
  };
}

/** A market token pasted by the admin: the JWT itself, quoted, or the whole localStorage JSON. */
export function parseToken(input: string) {
  let token = input.trim().replace(/^"+|"+$/g, '');
  if (token.startsWith('{')) {
    try {
      token = String(JSON.parse(token).token ?? '');
    } catch {
      return null;
    }
  }
  return /^[\w-]+\.[\w-]+\.[\w-]+$/.test(token) && token.length <= 6000 ? token : null;
}
/** When a JWT expires (seconds), or null. */
export function tokenExpiry(token: string) {
  try {
    const exp = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).exp;
    return Number.isSafeInteger(exp) ? exp : null;
  } catch {
    return null;
  }
}

/**
 * What one run changes: the quotes that differ from the last ones (items not listed any more are
 * sold out), and the run's index factor (the geometric mean of the lowest-price ratios of items
 * listed in both runs, each kept within ×0.5–×2 so a rare item cannot swing the index).
 */
export function compareRun(last: Map<string, Quote>, assets: Map<string, Asset>) {
  const changed = new Map<string, Quote>();
  let logs = 0;
  let compared = 0;
  let up = 0;
  let down = 0;
  let flat = 0;
  for (const [key, asset] of assets) {
    const before = last.get(key);
    const now = asset.quote;
    if (!before || before.some((value, i) => value !== now[i])) changed.set(key, now);
    if (before?.[0] && now[0]) {
      const ratio = now[0] / before[0];
      logs += Math.log(Math.min(Math.max(ratio, 0.5), 2));
      compared++;
      if (ratio > 1) up++;
      else if (ratio < 1) down++;
      else flat++;
    }
  }
  for (const [key, before] of last)
    if (!assets.has(key) && before[0] !== null) changed.set(key, [null, before[1], 0, before[3]]);
  return { changed, factor: compared ? Math.exp(logs / compared) : 1, up, down, flat };
}

/** The value of a step series (ticks sorted by time) at a moment, or undefined before its first tick. */
function valueAt(ticks: Tick[], at: number) {
  let value: number | null | undefined;
  for (const tick of ticks) {
    if (tick.ts > at) break;
    value = tick.price;
  }
  return value;
}
const change = (now: number | null, before: number | null | undefined) =>
  now && before ? ((now - before) / before) * 100 : null;
const gjn = (value: number | null) => (value === null ? null : value / PRICE_COEFF);

/**
 * An item's quote line: price now, changes over 24 hours and 7 days (from the first tick while the
 * history is shorter) and hourly closes (the last 48 hours, and 7 days every 4 hours).
 */
export function quoteLine(ticks: Tick[], now: number) {
  const latest = ticks[ticks.length - 1];
  const first = ticks.find((t) => t.price)?.price ?? null;
  const since = now - 7 * DAY;
  const start = Math.floor(since / 3600) * 3600;
  const closes: (number | null)[] = [];
  for (let hour = 0; hour <= 7 * 24; hour++) {
    const value = valueAt(ticks, start + hour * 3600 + 3599);
    closes.push(value === undefined || value === null ? null : Math.round((value / PRICE_COEFF) * 100) / 100);
  }
  return {
    price: gjn(latest.price),
    buyPrice: gjn(latest.buy),
    depth: latest.depth,
    buyDepth: latest.buyDepth,
    change24: change(latest.price, valueAt(ticks, now - DAY) || first),
    change7d: change(latest.price, valueAt(ticks, since) || first),
    spark: closes.slice(-48),
    spark7: closes.filter((_, i) => i % 4 === 0),
  };
}

/** K lines of a step series: each bucket opens at the last close; a bucket that ends sold out has no candle body. */
export function candles(ticks: Tick[], bucket: number, end: number) {
  const out: { time: number; open: number | null; high: number | null; low: number | null; close: number | null; buy: number | null; depth: number; buyDepth: number }[] = [];
  if (!ticks.length) return out;
  let i = 0;
  let last: Tick | undefined;
  for (let t = Math.floor(ticks[0].ts / bucket) * bucket; t <= end; t += bucket) {
    let open = last?.price ?? null;
    let high = open;
    let low = open;
    while (i < ticks.length && ticks[i].ts < t + bucket) {
      last = ticks[i++];
      const price = last.price;
      if (price !== null) {
        if (open === null) open = high = low = price;
        high = Math.max(high!, price);
        low = Math.min(low!, price);
      }
    }
    if (!last) continue;
    const sold = last.price === null;
    out.push({
      time: t,
      open: sold ? null : gjn(open),
      high: sold ? null : gjn(high),
      low: sold ? null : gjn(low),
      close: gjn(last.price),
      buy: gjn(last.buy),
      depth: last.depth,
      buyDepth: last.buyDepth,
    });
  }
  return out;
}

type Pool = { execute(sql: string, values: unknown[]): Promise<[unknown, unknown]> };
type Fetcher = typeof fetch;
const reply = (body: unknown, status = 200, cache = 'no-store') =>
  Response.json(body, { status, headers: { 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' } });
const keyOf = (appid: number, hash: string) => `${appid}\t${hash}`;

/** Rows of `rows` in statements of at most `size` value tuples. */
function batches<T>(rows: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

export function createMarket(options: {
  pool: Pool;
  /** The admin's market token (a 0600 JSON file). */
  tokenFile: string;
  /** Each item's kind from the last run, so the list can be filtered before the next one. */
  kindsFile?: string;
  namesFile?: string;
  fetcher?: Fetcher;
  intervalMs?: number;
  /** Pause between result pages. */
  pageDelayMs?: number;
  log?: (line: string) => void;
}) {
  const { pool, tokenFile, fetcher = fetch, log = console.log } = options;
  const kindsFile = options.kindsFile ?? `${dirname(tokenFile)}/market-kinds.json`;
  let kinds = new Map<string, Kind>();
  try {
    kinds = new Map(Object.entries(JSON.parse(readFileSync(kindsFile, 'utf8')) as Record<string, Kind>));
  } catch {}
  const intervalMs = options.intervalMs ?? 15 * 60000;
  const pageDelayMs = options.pageDelayMs ?? 300;
  /** source: who saved it last — the admin on /account/, or the paired sync helper (extension). */
  let token: { token: string; updatedAt: string; source?: 'admin' | 'helper' } | null = null;
  try {
    const saved = JSON.parse(readFileSync(tokenFile, 'utf8'));
    if (typeof saved?.token === 'string' && parseToken(saved.token)) token = saved;
  } catch {}
  const status = {
    state: token ? 'idle' : 'no_token',
    lastRun: null as number | null,
    nextRun: null as number | null,
    lastError: null as string | null,
    items: 0,
  };
  let game = { appid: WAR_THUNDER, name: 'War Thunder' };
  let last: Map<string, Quote> | null = null;
  let ids = new Map<string, number>();
  let index: number | null = null;
  let running = false;
  let version = 0;
  type ListCache = { version: number; at: number; body: string; gainers: object[] };
  let listCache: ListCache | null = null;
  let listPending: Promise<ListCache> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function call(action: string, params: Record<string, string | number>, signal: AbortSignal, using = token!.token) {
    const response = await fetcher(API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Origin: 'https://trade.gaijin.net',
        Referer: 'https://trade.gaijin.net/',
        'User-Agent': 'WarThunderTechTree/1.0 (+https://wtwiki.pw/market/)',
      },
      body: new URLSearchParams({ action, token: using, ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) }),
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new MarketError(`HTTP_${response.status}`);
    }
    const body = await response.text();
    if (body.length > 20_000_000) throw new MarketError('RESPONSE_TOO_LARGE');
    const data = JSON.parse(body);
    const result = data?.result ?? data?.response ?? data;
    if (result?.success === false) throw new MarketError(String(result.error ?? 'UNKNOWN'));
    return result;
  }

  /** The last quote of every item and the latest index, read once from the database. */
  async function load() {
    if (last) return;
    const [items] = await pool.execute('SELECT id, appid, hash_name FROM market_items', []);
    ids = new Map((items as { id: number; appid: number; hash_name: string }[]).map((r) => [keyOf(r.appid, r.hash_name), Number(r.id)]));
    const [rows] = await pool.execute(
      `SELECT i.appid, i.hash_name, t.price, t.buy_price, t.depth, t.buy_depth FROM market_ticks t
       JOIN (SELECT item_id, MAX(ts) AS ts FROM market_ticks GROUP BY item_id) l ON l.item_id = t.item_id AND l.ts = t.ts
       JOIN market_items i ON i.id = t.item_id`,
      [],
    );
    last = new Map(
      (rows as { appid: number; hash_name: string; price: unknown; buy_price: unknown; depth: unknown; buy_depth: unknown }[]).map((r) => [
        keyOf(r.appid, r.hash_name),
        [r.price === null ? null : Number(r.price), r.buy_price === null ? null : Number(r.buy_price), Number(r.depth), Number(r.buy_depth)],
      ]),
    );
    const [runs] = await pool.execute('SELECT ts, idx FROM market_runs ORDER BY ts DESC LIMIT 1', []);
    const latest = (runs as { ts: number; idx: number }[])[0];
    index = latest ? Number(latest.idx) : null;
    status.lastRun = latest ? Number(latest.ts) : null;
  }

  /** Every War Thunder listing of the market, named in one of its languages. */
  async function listing(language: string, signal: AbortSignal) {
    const assets = new Map<string, Asset>();
    for (let page = 0; page < MAX_PAGES; page++) {
      const result = await call(
        'cln_market_search',
        {
          skip: page * PAGE_SIZE,
          count: PAGE_SIZE,
          text: '',
          language,
          options: 'any_sell_orders;include_marketpairs',
          appid_filter: game.appid,
        },
        signal,
      );
      const listed = (Array.isArray(result) ? result : result?.assets) ?? [];
      for (const raw of listed) {
        const asset = parseAsset(raw);
        if (asset && asset.appid === game.appid) assets.set(keyOf(asset.appid, asset.hash), asset);
      }
      if (listed.length < PAGE_SIZE) break;
      await new Promise((resolve) => setTimeout(resolve, pageDelayMs));
    }
    return assets;
  }

  const itemNames = createMarketNames({
    file: options.namesFile ?? `${dirname(tokenFile)}/market-names.json`,
    log,
    fetchNames: async (language) => {
      const listed = await listing(language, AbortSignal.timeout(5 * 60000));
      return new Map([...listed].map(([key, asset]) => [key, asset.name]));
    },
  });

  /** One run: every War Thunder listing, compared with the last quotes, stored in one go. */
  async function collect() {
    if (!token) {
      status.state = 'no_token';
      return;
    }
    const started = Date.now();
    const ts = Math.floor(started / 1000);
    const signal = AbortSignal.timeout(10 * 60000);
    status.state = 'running';
    await load();
    const info = await call('cln_market_info', { language: 'zh_CN' }, signal);
    const games = Object.values((info?.games ?? {}) as Record<string, Record<string, unknown>>);
    const named = games.find((g) => /war\s*thunder/i.test(String(g.name ?? '')));
    if (named && int(named.appid)) game = { appid: int(named.appid)!, name: String(named.name) };
    const assets = await listing('zh_CN', signal);
    if (!assets.size) throw new MarketError('EMPTY_MARKET');
    const run = compareRun(last!, assets);
    // Items first (ids for the new ones), then the changed quotes and the run.
    for (const rows of batches([...assets.values()], 500))
      await pool.execute(
        `INSERT INTO market_items (appid, hash_name, name, color, icon, first_seen, last_seen)
         VALUES ${rows.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ')}
         ON DUPLICATE KEY UPDATE name = VALUES(name), color = COALESCE(VALUES(color), color),
           icon = COALESCE(VALUES(icon), icon), last_seen = VALUES(last_seen)`,
        rows.flatMap((a) => [a.appid, a.hash, a.name, a.color, a.icon, ts, ts]),
      );
    if ([...assets.keys()].some((key) => !ids.has(key))) {
      const [items] = await pool.execute('SELECT id, appid, hash_name FROM market_items', []);
      ids = new Map((items as { id: number; appid: number; hash_name: string }[]).map((r) => [keyOf(r.appid, r.hash_name), Number(r.id)]));
    }
    const ticks = [...run.changed].filter(([key]) => ids.has(key));
    for (const rows of batches(ticks, 1000))
      await pool.execute(
        `INSERT INTO market_ticks (item_id, ts, price, buy_price, depth, buy_depth)
         VALUES ${rows.map(() => '(?, ?, ?, ?, ?, ?)').join(', ')}
         ON DUPLICATE KEY UPDATE price = VALUES(price), buy_price = VALUES(buy_price), depth = VALUES(depth), buy_depth = VALUES(buy_depth)`,
        rows.flatMap(([key, [price, buy, depth, buyDepth]]) => [ids.get(key), ts, price, buy, depth, buyDepth]),
      );
    const next = (index ?? 1000) * run.factor;
    await pool.execute(
      'INSERT INTO market_runs (ts, items, idx, up, down, flat, seconds) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE idx = VALUES(idx)',
      [ts, assets.size, next, run.up, run.down, run.flat, (Date.now() - started) / 1000],
    );
    for (const [key, quote] of run.changed) last!.set(key, quote);
    kinds = new Map([...assets].map(([key, asset]) => [key, asset.kind]));
    try {
      writeFileSync(`${kindsFile}.tmp`, JSON.stringify(Object.fromEntries(kinds)));
      renameSync(`${kindsFile}.tmp`, kindsFile);
    } catch (error) {
      log(`market: kinds not saved (${(error as Error).message})`);
    }
    index = next;
    version++;
    void prepareItems();
    Object.assign(status, { state: 'ok', lastRun: ts, lastError: null, items: assets.size });
    log(`market: ${assets.size} items, ${ticks.length} changed, index ${next.toFixed(2)}`);
  }

  function schedule(delay: number) {
    clearTimeout(timer);
    status.nextRun = Math.floor((Date.now() + delay) / 1000);
    timer = setTimeout(round, delay);
    timer.unref?.();
  }
  async function round() {
    if (running) return;
    running = true;
    try {
      await collect();
      // The quotes are in; a failure here only leaves older names.
      if (token) await itemNames.update([...ids.keys()]).catch((error: Error) => log(`market: names not updated (${error.message})`));
    } catch (error) {
      const code = error instanceof MarketError ? error.code : (error as Error).message;
      Object.assign(status, { state: error instanceof MarketError && error.auth ? 'expired' : 'error', lastError: code.slice(0, 120) });
      log(`market: ${code}`);
    } finally {
      running = false;
      schedule(intervalMs);
    }
  }

  /**
   * Every item with its current quote and recent change, computed once per run. Requests that find no
   * current list share one computation: it reads over half a million ticks and goes on when its client
   * has left, so several at once filled the server's memory (2026-12-23).
   */
  async function items() {
    const age = listCache ? Date.now() - listCache.at : Infinity;
    if (listCache && listCache.version === version && age < 15 * 60000) return listCache;
    const reading = (listPending ??= readItems().finally(() => {
      listPending = null;
    }));
    // The reading takes some seconds: until it is done, the list of the run before answers.
    if (!listCache || age > 60 * 60000) return reading;
    reading.catch(() => {});
    return listCache;
  }
  /** After a run: reads its list now, not when the first visitor asks; a reading under way ends first. */
  async function prepareItems() {
    await listPending?.catch(() => {});
    await items().catch(() => {});
  }
  async function readItems() {
    // The run this list belongs to: one that ends meanwhile makes the next request read again.
    const reading = version;
    const now = Math.floor(Date.now() / 1000);
    const since = now - 7 * DAY;
    const [rows] = await pool.execute('SELECT id, appid, hash_name, name, color, icon, first_seen FROM market_items WHERE appid = ?', [game.appid]);
    // Each item's last tick before the window starts its 7-day line.
    const [before] = await pool.execute(
      `SELECT t.item_id, t.ts, t.price, t.buy_price, t.depth, t.buy_depth FROM market_ticks t
       JOIN (SELECT item_id, MAX(ts) AS ts FROM market_ticks WHERE ts < ? GROUP BY item_id) l ON l.item_id = t.item_id AND l.ts = t.ts`,
      [since],
    );
    const series = new Map<number, Tick[]>();
    const add = (ticks: TickRow[]) => {
      for (const r of ticks) {
        const list = series.get(Number(r.item_id)) ?? [];
        list.push(tickOf(r));
        series.set(Number(r.item_id), list);
      }
    };
    add(before as TickRow[]);
    // One day at a time, so the rows of all seven are never in memory together.
    for (let from = since; from <= now; from += DAY) {
      const [day] = await pool.execute(
        'SELECT item_id, ts, price, buy_price, depth, buy_depth FROM market_ticks WHERE ts >= ? AND ts < ? ORDER BY ts',
        [from, from + DAY],
      );
      add(day as TickRow[]);
    }
    const [runs] = await pool.execute('SELECT MIN(ts) AS first FROM market_runs', []);
    const list = (rows as ItemRow[]).flatMap((r) => {
      const ticks = series.get(Number(r.id));
      if (!ticks?.length) return [];
      const kind = kinds.get(keyOf(Number(r.appid), r.hash_name));
      return [{ id: Number(r.id), name: r.name, hash: r.hash_name, color: r.color, icon: r.icon, firstSeen: Number(r.first_seen), type: kind?.type ?? null, country: kind?.country ?? null, vehicleType: kind?.vehicleType ?? null, ...quoteLine(ticks, now) }];
    });
    const body = JSON.stringify({ generated: now, firstRun: Number((runs as { first: number | null }[])[0]?.first) || null, items: list });
    const gainers = list.filter((item) => (item.change24 ?? 0) > 0).sort((a, b) => b.change24! - a.change24!).slice(0, 20);
    return (listCache = { version: reading, at: Date.now(), body, gainers });
  }

  /** Keeps a new token (0600 file) and starts a run when the quotes were stopped. */
  function keep(parsed: string, source: 'admin' | 'helper') {
    token = { token: parsed, updatedAt: new Date().toISOString(), source };
    mkdirSync(dirname(tokenFile), { recursive: true });
    writeFileSync(`${tokenFile}.tmp`, JSON.stringify(token), { mode: 0o600 });
    renameSync(`${tokenFile}.tmp`, tokenFile);
    status.state = 'idle';
    if (!running) schedule(0);
  }
  /** What the helper and the admin may know about the saved token: never the token itself. */
  const tokenState = () => ({
    configured: !!token,
    updatedAt: token?.updatedAt ?? null,
    source: token?.source ?? (token ? 'admin' : null),
    expiresAt: token ? tokenExpiry(token.token) : null,
  });
  let lastHelperTry = 0;

  /** Public status: whether the quotes are current, never anything about the token. */
  const publicStatus = () => ({
    updating: !!token && status.state !== 'expired' && status.state !== 'no_token',
    lastRun: status.lastRun,
    nextRun: token ? status.nextRun : null,
    items: status.items,
  });

  return {
    start() {
      schedule(5000);
      return () => clearTimeout(timer);
    },
    /** GET /api/market/overview[?days=], /api/market/items[?top=], /api/market/item?id=&bucket=, /api/market/names?lang= */
    async handler(request: Request): Promise<Response> {
      const url = new URL(request.url);
      if (request.method !== 'GET') return reply({ error: '不支持此操作。' }, 405);
      try {
        await load();
        if (url.pathname === '/api/market/overview') {
          const [runs] = await pool.execute(
            'SELECT ts, idx, items, up, down, flat FROM market_runs WHERE ts >= ? ORDER BY ts',
            [Math.floor(Date.now() / 1000) - Math.min(180, Math.max(2, Number(url.searchParams.get('days')) || 180)) * DAY],
          );
          return reply(
            {
              game,
              status: publicStatus(),
              index: (runs as Record<string, unknown>[]).map((r) => ({ ts: Number(r.ts), idx: Number(r.idx), items: Number(r.items), up: Number(r.up), down: Number(r.down), flat: Number(r.flat) })),
            },
            200,
            'public, max-age=60',
          );
        }
        if (url.pathname === '/api/market/names') {
          const lang = url.searchParams.get('lang') ?? '';
          if (!Object.hasOwn(MARKET_LANGUAGES, lang)) return reply({ error: '不支持这种语言。' }, 400);
          const [rows] = await pool.execute('SELECT id, appid, hash_name, name FROM market_items WHERE appid = ?', [game.appid]);
          const list = (rows as { id: number; appid: number; hash_name: string; name: string }[]).map((r) => ({ id: Number(r.id), key: keyOf(Number(r.appid), r.hash_name), name: r.name }));
          return reply({ names: itemNames.byId(lang, list) }, 200, 'public, max-age=600');
        }
        // The home page: only the items that rose most in 24 hours.
        const top = Math.min(20, Math.floor(Number(url.searchParams.get('top'))) || 0);
        if (url.pathname === '/api/market/items' && top > 0) return reply({ items: (await items()).gainers.slice(0, top) }, 200, 'public, max-age=60');
        if (url.pathname === '/api/market/items')
          return new Response((await items()).body, {
            headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff' },
          });
        if (url.pathname === '/api/market/item') {
          const id = Number(url.searchParams.get('id'));
          const bucket = [900, 3600, 14400, 86400].includes(Number(url.searchParams.get('bucket'))) ? Number(url.searchParams.get('bucket')) : 3600;
          if (!Number.isSafeInteger(id) || id < 1) return reply({ error: '商品编号无效。' }, 400);
          const [rows] = await pool.execute('SELECT id, appid, hash_name, name, color, icon, first_seen FROM market_items WHERE id = ?', [id]);
          const item = (rows as ItemRow[])[0];
          if (!item) return reply({ error: '没有找到这件商品。' }, 404);
          const [ticks] = await pool.execute('SELECT item_id, ts, price, buy_price, depth, buy_depth FROM market_ticks WHERE item_id = ? ORDER BY ts', [id]);
          const list = (ticks as TickRow[]).map(tickOf);
          return reply(
            {
              item: { id, name: item.name, hash: item.hash_name, appid: Number(item.appid), color: item.color, icon: item.icon, firstSeen: Number(item.first_seen) },
              ticks: list.length,
              candles: candles(list, bucket, Math.max(Math.floor(Date.now() / 1000), status.lastRun ?? 0)),
            },
            200,
            'public, max-age=60',
          );
        }
        return reply({ error: '接口地址错误。' }, 404);
      } catch {
        return reply({ code: 'DATA_UNAVAILABLE', error: '行情数据暂时读不到，请稍后再试。' }, 503);
      }
    },
    /** GET/POST /api/market/admin: the token and the sampler, for the fixed admin account only. */
    async admin(request: Request, env: AccountEnv) {
      if (!['GET', 'POST'].includes(request.method)) return reply({ error: '不支持此操作。' }, 405);
      const user = await accountIdentity(request, env).catch(() => null);
      if (!user) return reply({ error: '请先登录。' }, 401);
      if (user.role !== 'admin' || user.username.toLowerCase() !== 'admin')
        return reply({ error: '仅固定管理员 admin 可以管理市场 Token。' }, 403);
      const shown = () => reply({ ...tokenState(), ...status });
      if (request.method === 'GET') return shown();
      if (request.headers.get('Origin') !== new URL(request.url).origin) return reply({ error: '请从本站提交。' }, 403);
      let data: { action?: unknown; token?: unknown };
      try {
        data = JSON.parse(await request.text());
      } catch {
        return reply({ error: '提交格式不正确。' }, 400);
      }
      if (data?.action === 'collect') {
        if (!token) return reply({ error: '请先保存 Token。' }, 409);
        if (!running) schedule(0);
        return shown();
      }
      if (data?.action === 'clear') {
        token = null;
        rmSync(tokenFile, { force: true });
        status.state = 'no_token';
        return shown();
      }
      const parsed = typeof data?.token === 'string' ? parseToken(data.token) : null;
      if (!parsed) return reply({ error: 'Token 格式不正确，请复制控制台输出的完整内容。' }, 400);
      const exp = tokenExpiry(parsed);
      if (exp && exp * 1000 < Date.now()) return reply({ error: '这个 Token 已经过期，请重新登录市场后再复制。' }, 400);
      keep(parsed, 'admin');
      return shown();
    },
    /**
     * GET/POST /api/market/sync for the paired sync helper (its grant is checked by the caller,
     * replay-session.ts syncGate): GET says when the saved token expires and whether the quotes
     * stopped, so the helper renews it in time; POST hands over the token the market page holds in
     * the helper's browser. A new token is tried with one read-only query before it is kept, so a
     * bad one never replaces a working one.
     */
    async sync(request: Request) {
      const state = () => ({ ...tokenState(), state: status.state });
      if (request.method === 'GET') return reply(state());
      if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply({ error: '提交格式不正确。' }, 415);
      let data: { token?: unknown };
      try {
        data = JSON.parse(await request.text());
      } catch {
        return reply({ error: '提交格式不正确。' }, 400);
      }
      const parsed = typeof data?.token === 'string' ? parseToken(data.token) : null;
      if (!parsed) return reply({ error: '市场 Token 格式不正确。' }, 400);
      // The one already saved: nothing to try or write.
      if (token?.token === parsed) return reply(state());
      const exp = tokenExpiry(parsed);
      if (exp && exp * 1000 < Date.now()) return reply({ error: '市场登录已过期，请重新登录市场。', loginNeeded: true }, 400);
      // After a refused token, the next try waits a minute.
      if (Date.now() - lastHelperTry < 60000) return reply({ error: '请一分钟后再同步。' }, 429);
      try {
        await call('cln_market_info', { language: 'zh_CN' }, AbortSignal.timeout(20000), parsed);
      } catch (error) {
        lastHelperTry = Date.now();
        if (error instanceof MarketError && error.auth)
          return reply({ error: '市场拒绝了这个 Token，请重新登录市场。', loginNeeded: true }, 400);
        return reply({ error: '暂时无法验证市场 Token，请稍后重试。' }, 503);
      }
      keep(parsed, 'helper');
      log('market: token renewed by the sync helper');
      return reply(state());
    },
  };
}

type ItemRow = { id: number; appid: number; hash_name: string; name: string; color: string | null; icon: string | null; first_seen: number };
type TickRow = { item_id: number; ts: number; price: unknown; buy_price: unknown; depth: unknown; buy_depth: unknown };
const tickOf = (r: TickRow): Tick => ({
  ts: Number(r.ts),
  price: r.price === null ? null : Number(r.price),
  buy: r.buy_price === null ? null : Number(r.buy_price),
  depth: Number(r.depth),
  buyDepth: Number(r.buy_depth),
});
