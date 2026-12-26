import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { readBattlePerformanceFromDetail, readBattleTeamsFromDetail } from '../replays/performance';
import { readBattleTimelineFromDetail } from '../replays/timeline';
import { readReplayTracks } from '../replays/replay-tracks';
import { createReplayStore } from './replay-store';
import { fetchReplayTables } from './game-tables';
import { cetDay } from '../shared/cet-day';

/**
 * The replay download server (2026-11-07): reads the public replay files of a battle for the website
 * and answers with what was read from them (scoreboard, ending, sorties, timeline events, map tracks), so the replay downloads do
 * not go through the website's server. The website fetches the official detail with its login and
 * sends it along; this server never sees the login and fetches nothing but public replay files.
 * It listens on loopback only; the website reaches it through an SSH tunnel and a shared token.
 */
const port = Number(process.env.REPLAY_WORKER_PORT) || 3120;
const host = process.env.REPLAY_WORKER_HOST || '127.0.0.1';
const token = Buffer.from(process.env.REPLAY_WORKER_TOKEN || '');
const usageFile = process.env.REPLAY_WORKER_USAGE_FILE || '/var/lib/wt-replay-worker/usage.json';
const MAX_ACTIVE = 6;
const DEADLINE_MS = 120000;
if (token.length < 32) throw new Error('REPLAY_WORKER_TOKEN must be set (at least 32 characters)');

// The game tables of the website's release (nations, classes and names of new vehicles, missile launchers).
const refreshTables = () => fetchReplayTables(process.env.SITE_ORIGIN || 'https://wtwiki.pw')
  .then((files) => console.log(`game tables: ${files.join(', ') || 'none read, the built-in ones stay'}`));
void refreshTables();
setInterval(() => void refreshTables(), 6 * 3600000).unref();

// Downloaded bytes per CET day (the site's day, user 2026-11-07), kept for two weeks.
const day = () => cetDay();
type Usage = Record<string, { bytes: number; files: number; requests: number }>;
let usage: Usage = {};
try {
  usage = JSON.parse(readFileSync(usageFile, 'utf8'));
} catch {}
const today = () => (usage[day()] ??= { bytes: 0, files: 0, requests: 0 });
let dirty = false;
setInterval(() => {
  if (!dirty) return;
  dirty = false;
  for (const key of Object.keys(usage).sort().slice(0, -14)) delete usage[key];
  try {
    mkdirSync(dirname(usageFile), { recursive: true });
    writeFileSync(`${usageFile}.tmp`, JSON.stringify(usage, null, 2));
    renameSync(`${usageFile}.tmp`, usageFile);
  } catch (error) {
    console.log(`usage not saved: ${(error as Error).message}`);
  }
}, 60000).unref();

// The original replay files are kept on this server and read from disk (replay-store.ts).
const store = createReplayStore({ dir: process.env.REPLAY_STORE_DIR || '/var/lib/wt-replay-worker/replays' });
await store.ready();
setInterval(() => void store.prune(), 600000).unref();
// Downloaded bytes and files per CET day, from the store's counters.
let counted = { bytes: 0, files: 0 };
setInterval(() => {
  void store.usage().then((u) => {
    const row = today();
    row.bytes += u.downloadedBytes - counted.bytes;
    row.files += u.downloadedFiles - counted.files;
    if (u.downloadedBytes !== counted.bytes || u.downloadedFiles !== counted.files) dirty = true;
    counted = { bytes: u.downloadedBytes, files: u.downloadedFiles };
  });
}, 10000).unref();
const replayFetch = store.fetch;

function authorized(req: IncomingMessage) {
  const given = Buffer.from(/^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1] || '');
  return given.length === token.length && timingSafeEqual(given, token);
}
async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4194304) throw new Error('too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
}
function send(res: ServerResponse, status: number, value: unknown) {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

let active = 0;
const server = createServer(async (req, res) => {
  if (!authorized(req)) return send(res, 401, { error: 'unauthorized' });
  if (req.method === 'GET' && req.url === '/status') return send(res, 200, { active, usage, store: await store.usage() });
  if (req.method !== 'POST' || !['/teams', '/performance', '/timeline', '/tracks'].includes(req.url || ''))
    return send(res, 404, { error: 'not found' });
  if (active >= MAX_ACTIVE) return send(res, 503, { error: 'busy' });
  active++;
  // The website gives up by closing the request; stop reading then.
  const controller = new AbortController();
  res.on('close', () => controller.abort());
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(DEADLINE_MS)]);
  try {
    let body: Record<string, unknown>;
    try {
      body = await readBody(req);
    } catch {
      return send(res, 400, { error: 'bad request' });
    }
    const id = String(body.id ?? '');
    if (!/^\d{1,20}$/.test(id)) return send(res, 400, { error: 'bad request' });
    today().requests++;
    dirty = true;
    const done = store.use(id);
    try {
      return await answer(req.url!, id, body, res, signal);
    } finally {
      done();
      // Then the parts not read yet, so the stored replay is whole.
      store.keepWhole(id, body.data);
    }
  } catch (error) {
    if (!res.headersSent) send(res, 500, { error: 'failed' });
    console.log(`request failed: ${(error as Error).message}`);
  } finally {
    active--;
  }
});
/** Reads the battle from the stored replay files and answers. */
async function answer(url: string, id: string, body: Record<string, unknown>, res: ServerResponse, signal: AbortSignal) {
  if (url === '/teams') {
    const from = body.sortiesFromRating;
    if (from !== undefined && (typeof from !== 'number' || !Number.isFinite(from))) return send(res, 400, { error: 'bad request' });
    try {
      const teams = await readBattleTeamsFromDetail(id, body.data, replayFetch, signal, from as number | undefined);
      return send(res, 200, { teams });
    } catch (error) {
      return send(res, 200, { error: (error as Error).message || 'RESULTS_UNAVAILABLE' });
    }
  }
  if (url === '/tracks') {
    // NDJSON: {"progress":n} after every part read, then {"result":…} or {"error":…}.
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
    try {
      const result = await readReplayTracks(id, replayFetch, signal, (parts) => res.write(`{"progress":${parts}}\n`));
      res.end(`${JSON.stringify({ result })}\n`);
    } catch (error) {
      res.end(`${JSON.stringify({ error: (error as Error).message || 'TRACKS_UNAVAILABLE' })}\n`);
    }
    return;
  }
  const nickname = body.nickname;
  if (typeof nickname !== 'string' || !nickname || nickname.length > 64) return send(res, 400, { error: 'bad request' });
  if (url === '/timeline') return send(res, 200, await readBattleTimelineFromDetail(id, nickname, body.data, replayFetch, signal));
  const performance = await readBattlePerformanceFromDetail(id, nickname, body.data, replayFetch, signal, body.summaryOnly === true);
  return send(res, 200, performance);
}
server.listen(port, host, () => console.log(`replay worker listening on ${host}:${port}`));
