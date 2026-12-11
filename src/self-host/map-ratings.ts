import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Replay } from '../replays/core';
import { readBattlePerformance } from '../replays/performance';
import { parseOfficialJson } from '../replays/server';
import { seasonBase } from '../maps/model';

// Which room battle ratings each ground map is played at. The game's map rotation by battle rating
// is matchmaking configuration the datamine does not contain, so it is measured: battles of a map are
// listed from the official replay archive (filtered by the map's level) and the room BR of each is
// read from its result scoreboard, at a gentle pace. Battles found on other maps count for those.
// The result is an observation of recent battles, not the game's own table.

export type MapMode = 'arcade' | 'realistic' | 'simulation';
const MODES: MapMode[] = ['realistic', 'arcade', 'simulation'];
/** l: location as the official mission name shows it, m: mode, b: room BR, t: battle start (Unix s). */
export type MapSample = { l: string; m: MapMode; b: number; t: number };
export type MapStat = { n: number; min: number; max: number; bands: Record<string, number> };
type Store = { updated_at: string | null; samples: Record<string, MapSample> };
type Session = { fetch: typeof fetch; status(): { configured: boolean; code: string } };

const DAY = 86400000;
const replayPage = 'https://warthunder.com/en/tournament/replay/';
const PAUSED = ['AUTH_EXPIRED', 'AUTH_INVALID', 'UPSTREAM_FORBIDDEN', 'UPSTREAM_INVALID'];

/** "[Domination #2] Fire arc" → "Fire arc". */
export const locationOf = (mission: string) => mission.replace(/^\s*\[[^\]]*\]\s*/, '').trim();
// The ground map includes both Arctic layouts under one entry.
const mapName = (location: string) => /^Arctic\. (Polar Base|Pier)$/i.test(location) ? 'Arctic' : location;
const key = (location: string) => mapName(location).toLowerCase();

type Pool = { execute(sql: string, values: unknown[]): Promise<[unknown, unknown]> };
type HistorySample = MapSample & { id: string };
export function mysqlMapRatingHistory(pool: Pool) {
  return async (since: number): Promise<HistorySample[]> => {
    // A battle may have been saved for several players. Only read public match metadata.
    const [rows] = await pool.execute(
      `SELECT DISTINCT replay_id AS id, start_time AS t, item->>'$.mission' AS mission,
              item->>'$.mode' AS m, performance->>'$.roomBattleRating' AS b
       FROM replay_battles WHERE start_time >= ? AND item->>'$.vehicleType' = 'tank'
       AND JSON_TYPE(performance->'$.roomBattleRating') IN ('INTEGER', 'DOUBLE', 'DECIMAL')`,
      [since],
    );
    const result: HistorySample[] = [];
    for (const row of rows as { id: string; t: number; mission: string; m: MapMode; b: string }[]) {
      const b = Number(row.b);
      if (!MODES.includes(row.m) || !Number.isFinite(b) || b < 1 || b > 20 || !row.mission) continue;
      result.push({ id: row.id, t: row.t, l: locationOf(row.mission), m: row.m, b });
    }
    return result;
  };
}

/** Per location and mode: sample count, lowest and highest room BR, and battles per whole BR. */
export function summarize(samples: Iterable<MapSample>) {
  const maps: Record<string, Partial<Record<MapMode, MapStat>>> = Object.create(null);
  const names = new Map<string, string>();
  for (const s of samples) {
    const normalized = key(s.l);
    const name = names.get(normalized) ?? mapName(s.l);
    names.set(normalized, name);
    const stat = ((maps[name] ??= {})[s.m] ??= { n: 0, min: s.b, max: s.b, bands: {} });
    stat.n++;
    stat.min = Math.min(stat.min, s.b);
    stat.max = Math.max(stat.max, s.b);
    const band = String(Math.floor(s.b));
    stat.bands[band] = (stat.bands[band] ?? 0) + 1;
  }
  return maps;
}

/** Keeps the window and, per location and mode, the newest `perKey` samples. */
export function prune(samples: Record<string, MapSample>, now: number, windowMs: number, perKey: number) {
  const groups = new Map<string, [string, MapSample][]>();
  for (const entry of Object.entries(samples)) {
    if (now - entry[1].t * 1000 > windowMs) continue;
    const k = `${key(entry[1].l)}|${entry[1].m}`;
    groups.set(k, [...(groups.get(k) ?? []), entry]);
  }
  return Object.fromEntries(
    [...groups.values()].flatMap((list) => list.sort((a, b) => b[1].t - a[1].t).slice(0, perKey)),
  );
}

type Item = {
  sessionId?: string;
  missionName?: string;
  isCompleted?: boolean;
  gameType?: string;
  gameMode?: string;
  statisticGroup?: string;
  startTime?: number;
  players?: Record<string, { name?: string }[]>;
};

export function createMapRatings(options: {
  file: string;
  /** Data/maps/ground.json of the live release. */
  mapsFile: string;
  /** Ranges the game shows itself (ground-battle-ratings.json): those maps need no samples in that mode. */
  knownFile?: string;
  history?: (since: number) => Promise<HistorySample[]>;
  session: Session;
  intervalMs?: number;
  /** Samples wanted per map and mode. */
  target?: number;
  /** Battles read per round. */
  perRound?: number;
  windowDays?: number;
  log?: (line: string) => void;
}) {
  const { file, mapsFile, session, log = console.log } = options;
  const intervalMs = options.intervalMs ?? 30000;
  const perRound = options.perRound ?? 5;
  const target = options.target ?? 40;
  const windowMs = (options.windowDays ?? 60) * DAY;
  let store: Store = { updated_at: null, samples: {} };
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8')) as Store;
    if (saved && typeof saved.samples === 'object') store = saved;
  } catch {}
  let maps: { mtime: number; list: { id: string; level: string; en: string }[] } | undefined;
  const known = () => {
    try {
      const data = JSON.parse(readFileSync(options.knownFile ?? '', 'utf8')) as { mode?: string; maps?: Record<string, unknown> };
      return new Set(Object.keys(data.maps ?? {}).map((id) => `${seasonBase(id)}|${data.mode}`));
    } catch {
      return new Set<string>();
    }
  };
  const mapList = () => {
    try {
      const mtime = statSync(mapsFile).mtimeMs;
      if (maps?.mtime !== mtime) {
        const data = JSON.parse(readFileSync(mapsFile, 'utf8')) as { maps: { id: string; level: string; name: { en: string } }[] };
        maps = { mtime, list: data.maps.map((m) => ({ id: m.id ?? m.level, level: m.level, en: m.name.en })) };
      }
      return maps.list;
    } catch {
      return maps?.list ?? [];
    }
  };
  const cooldown = new Map<string, number>();
  const failed = new Set<string>();
  let pausedUntil = 0;
  let running = false;
  let history = new Map<string, MapSample>();
  let historyUpdated = '';
  let cached: { at: number; body: string; counts: Map<string, number> } | undefined;

  const snapshot = (now: number) => {
    if (cached && now - cached.at < 300000) return cached;
    const combined = new Map(history);
    for (const [id, s] of Object.entries(prune(store.samples, now, windowMs, target * 2))) combined.set(id, s);
    const samples = [...combined.values()].filter((s) => s.t * 1000 >= now - windowMs);
    const maps = summarize(samples);
    const counts = new Map<string, number>();
    for (const [location, modes] of Object.entries(maps)) {
      for (const [mode, stat] of Object.entries(modes)) counts.set(`${key(location)}|${mode}`, stat.n);
    }
    const updated = [store.updated_at ?? '', historyUpdated].sort().pop() || null;
    const body = JSON.stringify({ updated_at: updated, window_days: Math.round(windowMs / DAY), samples: samples.length, maps });
    return cached = { at: now, body, counts };
  };

  let refreshing = false;
  const refreshHistory = async () => {
    if (!options.history || refreshing) return;
    refreshing = true;
    try {
      const rows = await options.history(Math.ceil((Date.now() - windowMs) / 1000));
      history = new Map(rows.map(({ id, ...s }) => [id, s]));
      historyUpdated = new Date().toISOString();
      cached = undefined;
    } catch (error) {
      log(`map ratings: history refresh failed: ${(error as Error).message}`);
    } finally {
      refreshing = false;
    }
  };

  const save = () => {
    store.samples = prune(store.samples, Date.now(), windowMs, target * 2);
    store.updated_at = new Date().toISOString();
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.tmp`, JSON.stringify(store));
    renameSync(`${file}.tmp`, file);
    cached = undefined;
  };

  /** One round: the map and mode with the fewest samples, up to `perRound` of its newest battles. */
  async function step() {
    const status = session.status();
    if (!status.configured || PAUSED.includes(status.code) || Date.now() < pausedUntil) return;
    const now = Date.now();
    const gameKnown = known();
    const { counts } = snapshot(now);
    const choices = mapList()
      .flatMap((map) => MODES.map((mode) => ({ map, mode, k: `${key(map.en)}|${mode}` })))
      .filter((c) => !gameKnown.has(`${seasonBase(c.map.id)}|${c.mode}`))
      .filter((c) => (counts.get(c.k) ?? 0) < target && (cooldown.get(c.k) ?? 0) < now)
      .map((c) => ({ ...c, order: (counts.get(c.k) ?? 0) + Math.random() }))
      .sort((a, b) => a.order - b.order);
    const choice = choices[0];
    if (!choice) return;
    const signal = AbortSignal.timeout(150000);
    const headers = {
      Accept: 'application/json',
      'User-Agent': 'WarThunderTechTree/1.0',
      Referer: replayPage,
    };
    const response = await session.fetch('https://warthunder.com/en/api/replay', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameMode: [choice.mode],
        techType: 'tank',
        gameType: 'randomBattle',
        findMissionValue: choice.map.level,
        findUserValue: '',
        findUserType: 'USERNAME',
        isUserOwnReplays: false,
        rankRange: '',
        timeRangeFrom: '',
        timeRangeTo: '',
        timeRangeFromDay: 8,
        timeRangeFromMonth: 2,
        timeRangeFromTime: '10:00',
        timeRangeToDay: 10,
        timeRangeToMonth: 5,
        timeRangeToTime: '14:00',
        limit: 20,
        page: 1,
      }),
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      // Refusals and logins are for the replay session to sort out; try again much later.
      pausedUntil = Date.now() + 30 * 60000;
      log(`map ratings: list HTTP ${response.status}, paused 30 min`);
      return;
    }
    const text = await response.text();
    if (text.length > 1000000) throw new Error('Unexpected response size');
    const items = ((parseOfficialJson(text) as { items?: Item[] })?.items ?? []).filter(
      (item) =>
        typeof item?.sessionId === 'string' &&
        /^\d{1,20}$/.test(item.sessionId) &&
        item.isCompleted === true &&
        item.gameType === 'randomBattle' &&
        item.statisticGroup === 'tank' &&
        MODES.includes(item.gameMode as MapMode) &&
        typeof item.missionName === 'string' &&
        Number.isFinite(item.startTime) &&
        !store.samples[item.sessionId] &&
        !history.has(item.sessionId) &&
        !failed.has(item.sessionId),
    );
    const wanted = (item: Item) => key(locationOf(item.missionName!)) === key(choice.map.en);
    // A map with no battle of this mode on the newest page is probably not in that rotation now.
    if (!items.some(wanted)) cooldown.set(choice.k, now + 12 * 3600000);
    const picks = [...items.filter(wanted), ...items.filter((item) => !wanted(item)
      && (counts.get(`${key(locationOf(item.missionName!))}|${item.gameMode}`) ?? 0) < target)].slice(0, perRound);
    let added = 0;
    for (const item of picks) {
      const nickname = Object.values(item.players ?? {})
        .flat()
        .find((p) => typeof p?.name === 'string' && p.name)?.name;
      if (!nickname) continue;
      const result = await readBattlePerformance(
        { id: item.sessionId } as Replay,
        nickname,
        session.fetch,
        headers,
        signal,
        parseOfficialJson,
        true,
      );
      const br = result.status === 'available' ? result.roomBattleRating : null;
      if (typeof br !== 'number' || !Number.isFinite(br) || br < 1 || br > 20) {
        failed.add(item.sessionId!);
        continue;
      }
      store.samples[item.sessionId!] = {
        l: locationOf(item.missionName!).slice(0, 80),
        m: item.gameMode as MapMode,
        b: br,
        t: item.startTime!,
      };
      added++;
    }
    if (failed.size > 5000) failed.clear();
    if (added) save();
  }

  return {
    start() {
      void refreshHistory();
      const historyTimer = options.history ? setInterval(refreshHistory, 3600000) : undefined;
      historyTimer?.unref();
      const timer = setInterval(() => {
        if (running) return;
        running = true;
        step()
          .catch((error) => log(`map ratings: ${(error as Error).message}`))
          .finally(() => {
            running = false;
          });
      }, intervalMs);
      timer.unref?.();
      return () => { clearInterval(timer); clearInterval(historyTimer); };
    },
    /** GET /api/maps/battle-ratings */
    handler(): Response {
      return new Response(snapshot(Date.now()).body, {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': options.history && !historyUpdated ? 'no-cache' : 'public, max-age=600',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    },
  };
}
