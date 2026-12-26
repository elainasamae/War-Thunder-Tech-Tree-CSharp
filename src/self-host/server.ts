import { createServer } from 'node:http';
import { createSiteOrigins } from './site-origins';
import worker from '../replays/worker';
import { mysqlBlacklistDatabase } from './mysql-blacklist';
import { ReplaySession } from './replay-session';
import { mysqlBattleHistory } from './mysql-battle-history';
import { historySyncConfig } from './history-sync';
import { createTreeImageHandler } from './tree-image';
import { createReplayTableFiles } from './game-tables';
import { createVehicleInfoHandler } from './vehicle-info';
import { createApiKeyGate, type ApiKeyMode } from './api-keys';
import { createSquadronNames } from './squadrons';
import { createMapRatings, mysqlMapRatingHistory } from './map-ratings';
import { createAirMapRatings } from './air-map-ratings';
import { createNationWinrates, mysqlWinrates } from './nation-winrates';
import { createMarket } from './market';
import { createMarketIcons } from './market-icons';
import { createPlayerProfiles } from './player-profiles';
import { createOfficialPlayerProfiles } from './official-player-profiles';
import { createRemoteReplayReader } from './replay-worker-client';
import { useRemoteReplayReader } from '../replays/performance';
// Existing MySQL credentials stay in the root-only environment file.
// @ts-expect-error The account service is a native JavaScript package.
import { connectDatabase } from '../../services/accounts/db.mjs';
const pool = connectDatabase();
// Replay files are downloaded and read on the replay download server when one is configured
// (16.18.177.78 since 2026-11-07, through an SSH tunnel); here only when it cannot be asked.
if (process.env.REPLAY_WORKER_URL && process.env.REPLAY_WORKER_TOKEN)
  useRemoteReplayReader(
    createRemoteReplayReader({ url: process.env.REPLAY_WORKER_URL, token: process.env.REPLAY_WORKER_TOKEN }),
  );
const replaySession = new ReplaySession(
  process.env.REPLAY_SESSION_FILE || '/var/lib/wt-site/replay-session.json',
  process.env.WARTHUNDER_LOGIN_COOKIE,
  fetch,
  mysqlBattleHistory(pool),
  // vehicleInfo is set up below, before the first request.
  () => vehicleInfo.ratings(),
);
const stopMaintenance = replaySession.startMaintenance();
const stopHistorySync = replaySession.startHistorySync(historySyncConfig(process.env));
// The game tables of the replay code follow the live release: a vehicle added by a game patch has its nation, class
// and name without a new build of this server.
const refreshReplayTables = createReplayTableFiles(process.env.TREE_DATA_DIR || '/var/www/war-thunder-tech-tree/current');
refreshReplayTables();
setInterval(refreshReplayTables, 300000).unref();
// Room battle ratings each ground map is played at, sampled from the official replay archive.
const mapRatings = createMapRatings({
  history: mysqlMapRatingHistory(pool),
  file: process.env.MAP_RATINGS_FILE || '/var/lib/wt-site/map-ratings.json',
  mapsFile: `${process.env.TREE_DATA_DIR || '/var/www/war-thunder-tech-tree/current'}/maps/ground.json`,
  knownFile: `${process.env.TREE_DATA_DIR || '/var/www/war-thunder-tech-tree/current'}/maps/ground-battle-ratings.json`,
  session: replaySession,
  intervalMs: Number(process.env.MAP_RATINGS_INTERVAL_MS) || undefined,
});
const stopMapRatings = mapRatings.start();
const airMapRatings = createAirMapRatings(pool);
// Each nation's win rate per month in ground RB (and the main battle tank ranking) and in air RB,
// from battles sampled in the official archive; the monthly totals are kept in MySQL.
const winrateTotals = mysqlWinrates(pool);
const nationWinrates = createNationWinrates({
  file: process.env.NATION_WINRATES_FILE || '/var/lib/wt-site/nation-winrates.json',
  store: winrateTotals,
  session: replaySession,
  intervalMs: Number(process.env.NATION_WINRATES_INTERVAL_MS) || undefined,
  vehicleIndexFile: `${process.env.TREE_DATA_DIR || '/var/www/war-thunder-tech-tree/current'}/datamine/vehicles/index.json`,
  vehicleDataDir: process.env.TREE_DATA_DIR || '/var/www/war-thunder-tech-tree/current',
});
const airWinrates = createNationWinrates({
  file: process.env.AIR_WINRATES_FILE || '/var/lib/wt-site/air-winrates.json',
  store: winrateTotals,
  session: replaySession,
  mode: 'air',
  intervalMs: Number(process.env.NATION_WINRATES_INTERVAL_MS) || undefined,
});
// War Thunder items on the Gaijin Market, sampled with the admin's market token.
const market = createMarket({
  pool,
  tokenFile: process.env.MARKET_TOKEN_FILE || '/var/lib/wt-site/market-token.json',
});
const stopMarket = market.start();
// Players' public profiles (avatar, title, level) from the companion app backend, with the admin's token.
const officialPlayerProfiles = createOfficialPlayerProfiles();
const playerProfiles = createPlayerProfiles({ tokenFile: process.env.PLAYER_PROFILE_TOKEN_FILE || '/var/lib/wt-site/player-profile-token.json' });
/** The sync helper's market token (same paired grant as the replay login; user 2026-11-07). */
async function marketSync(request: Request) {
  const gate = replaySession.syncGate(request, ['GET', 'POST']);
  return 'refused' in gate ? gate.refused : gate.cors(await market.sync(request));
}
const marketIcons = createMarketIcons({ pool, dir: process.env.MARKET_ICON_DIR || '/var/lib/wt-site/market-icons' });
const stopNationWinrates = nationWinrates.start();
const stopAirWinrates = airWinrates.start();
const siteOrigins = createSiteOrigins(process.env.PUBLIC_ORIGIN, process.env.PUBLIC_ORIGIN_ALIASES);
// Tech tree pictures for bots, drawn from the live release's data.
const treeImage = createTreeImageHandler({
  dataDir: process.env.TREE_DATA_DIR || '/var/www/war-thunder-tech-tree/current',
  fontDirs: [process.env.TREE_FONT_DIR || '/opt/wt-accounts/fonts'],
  pictureDir: process.env.TREE_PICTURE_DIR || '/var/lib/wt-site/tree-slots',
  salesFile: process.env.SALES_FILE || '/var/lib/wt-sales/sales.json',
});
// Vehicle and weapon lookups for bots, from the same release.
const squadronNames = createSquadronNames(process.env.SQUADRONS_FILE || '/var/lib/wt-site/squadrons.json');
// Programs need an API key (see api-keys.ts); "warn" until every known client sends one.
const apiKeys = createApiKeyGate({
  file: process.env.API_KEYS_FILE || '/var/lib/wt-site/api-keys.json',
  mode: (['off', 'warn', 'enforce'].includes(process.env.API_KEY_MODE ?? '') ? process.env.API_KEY_MODE : 'warn') as ApiKeyMode,
  origins: siteOrigins.origins,
});
const vehicleInfo = createVehicleInfoHandler({
  dataDir: process.env.TREE_DATA_DIR || '/var/www/war-thunder-tech-tree/current',
});
const localAccounts: typeof fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  url.protocol = 'http:';
  url.hostname = '127.0.0.1';
  url.port = '3107';
  return fetch(url, init);
};
const env = {
  ACCOUNT_API_URL: siteOrigins.primary,
  ACCOUNT_API_KEY: process.env.ACCOUNT_API_KEY,
  ACCOUNT_FETCH: localAccounts,
  WARTHUNDER_LOGIN_COOKIE: process.env.WARTHUNDER_LOGIN_COOKIE,
  DB: mysqlBlacklistDatabase(pool),
  ASSETS: {
    async fetch() {
      return new Response('Not found', { status: 404 });
    },
  },
};
const server = createServer(async (req, res) => {
  try {
    const path = siteOrigins.requestUrl(req.headers.host, req.url || '/', req.headers.origin);
    if (!path) {
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: '请从本站提交。' }));
      return;
    }
    if (!path.pathname.startsWith('/api/')) {
      res.writeHead(404);
      res.end();
      return;
    }
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (
        value &&
        !['host', 'content-length', 'connection', 'cf-connecting-ip'].includes(name) &&
        !name.startsWith('oai-')
      )
        headers.set(name, Array.isArray(value) ? value.join(', ') : value);
    }
    // Only the local Nginx listener can reach this service; Nginx overwrites X-Real-IP.
    headers.set(
      'CF-Connecting-IP',
      String(req.headers['x-real-ip'] || req.socket.remoteAddress || 'unknown'),
    );
    const gate = apiKeys(path.pathname, headers);
    if (gate.refuse) {
      res.writeHead(gate.refuse.status, Object.fromEntries(gate.refuse.headers));
      res.end(await gate.refuse.text());
      return;
    }
    for (const [name, value] of Object.entries(gate.notice ?? {})) res.setHeader(name, value);
    let body: string | undefined;
    if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (
          size >
          (['/api/replays/admin/session', '/api/replays/sync', '/api/market/admin', '/api/market/sync', '/api/player-profile/admin'].includes(path.pathname)
            ? 33000
            : 8000)
        ) {
          res.writeHead(413, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: '提交内容过长。' }));
          return;
        }
        chunks.push(Buffer.from(chunk));
      }
      body = Buffer.concat(chunks).toString('utf8');
    }
    const controller = new AbortController();
    res.once('close', () => {
      if (!res.writableFinished) controller.abort();
    });
    const request = new Request(path, {
      method: req.method,
      headers,
      body,
      signal: controller.signal,
    });
    const response =
      path.pathname === '/api/replays/sync'
        ? await replaySession.sync(request)
        : path.pathname === '/api/market/sync'
          ? await marketSync(request)
        : path.pathname === '/api/replays/admin/session'
          ? await replaySession.admin(request, env)
          : path.pathname === '/api/binding'
            ? await replaySession.binding(request, env)
            : path.pathname === '/api/tree/image'
              ? await treeImage(request)
              : ['/api/vehicles/search', '/api/vehicles/info', '/api/vehicles/ratings', '/api/weapons/search'].includes(path.pathname)
                ? await vehicleInfo(request)
          : path.pathname === '/api/maps/battle-ratings'
            ? path.searchParams.get('type') === 'air' ? await airMapRatings() : mapRatings.handler()
          : path.pathname === '/api/stats/nation-winrates'
            ? await (path.searchParams.get('mode') === 'air' ? airWinrates : nationWinrates).handler(request)
          : path.pathname === '/api/market/admin'
            ? await market.admin(request, env)
          : path.pathname === '/api/player-profile'
            ? await officialPlayerProfiles.handler(request)
          : path.pathname === '/api/player-profile/admin'
            ? await playerProfiles.admin(request, env)
          : path.pathname === '/api/market/icon'
            ? await marketIcons(request)
          : path.pathname.startsWith('/api/market/')
            ? await market.handler(request)
          : path.pathname === '/api/replays'
            ? await officialPlayerProfiles.enrich(await squadronNames(await replaySession.query(request)))
            : await worker.fetch(request, env);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    if (response.headers.get('Content-Type')?.startsWith('application/x-ndjson') && response.body) {
      res.flushHeaders();
      const reader = response.body.getReader();
      try {
        while (!res.destroyed) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!res.write(value))
            await new Promise<void>((resolve) => {
              const ready = () => {
                res.off('drain', ready);
                res.off('close', ready);
                resolve();
              };
              res.once('drain', ready);
              res.once('close', ready);
            });
        }
      } finally {
        await reader.cancel();
      }
      if (!res.destroyed) res.end();
    } else res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: '服务暂时不可用，请稍后重试。' }));
  }
});
server.requestTimeout = 20000;
server.headersTimeout = 10000;
server.listen(Number(process.env.SITE_PORT || 3108), '127.0.0.1', () =>
  console.log('Standalone site API ready.'),
);
for (const signal of ['SIGTERM', 'SIGINT'])
  process.on(signal, () =>
    server.close(async () => {
      stopMaintenance();
      stopHistorySync();
      stopMapRatings();
      stopNationWinrates();
      stopMarket();
      stopAirWinrates();
      await pool.end();
      process.exit(0);
    }),
  );
