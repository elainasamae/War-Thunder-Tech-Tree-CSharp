import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { cpus, freemem, loadavg } from 'node:os';
import { dirname } from 'node:path';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { vehicleImageUrl } from '../replays/card';
import { readBattleTeams } from '../replays/performance';
import { parseOfficialJson } from '../replays/server';
import unitCountries from '../replays/unit-countries.json';
import names from '../../Data/vehicle-names-zh.json';
import { cetDay } from '../shared/cet-day';
import { createRankedTankCatalog, type RankedTank } from './winrate-vehicles';

// Win rate of each nation in ground and air realistic battles per calendar month (CET, from
// the 1st), by room battle rating. Battles are sampled from the official replay archive (the newest
// finished battles, one at a time and slowly: telling the winner means reading the end of a replay,
// 1–3 MB). Every human player counts for the research nation of their lineup; a double-zero ending is
// a defeat for both teams and a battle whose ending cannot be read is left out.
// Main battle tanks from 12.0 up are ranked as well (ground): in battles from 12.0 the whole replay is
// read too (every packet part, ~2.4 MB per minute of battle), and every main battle tank a player
// spawned in the battle counts once for their team's result, however often they spawned it.
// Only the monthly totals are kept (MySQL winrate_monthly, services/accounts/winrate-schema.sql): a
// battle adds to them and is not stored; the ids of the last few hundred read keep it from counting twice.

type Session = { fetch: typeof fetch; status(): { configured: boolean; code: string } };
type Teams = Awaited<ReturnType<typeof readBattleTeams>>;
/** What a sampler reads: the archive's tech type (also the battles' statistic group) and the API name. */
export const MODES = {
  ground: { techType: 'tank', name: 'ground_realistic' },
  air: { techType: 'aircraft', name: 'air_realistic' },
} as const;
export type Mode = keyof typeof MODES;
/**
 * A month's totals, or what one battle adds to them: `battles` per whole room BR (in `games`),
 * `nation` wins and games per nation and whole room BR, `tank` wins and games per main battle tank
 * from 12.0 (bracket 0) with its latest matchmaking rank, and `tank_battles` with a ranked tank.
 */
export type Total = {
  kind: 'battles' | 'nation' | 'tank' | 'tank_battles';
  bracket: number;
  item: string;
  wins: number;
  games: number;
  rank?: number;
};
/** Where the monthly totals are kept (MySQL on the server). */
export type WinrateStore = {
  /** Adds totals to their months, all or nothing. */
  add(mode: Mode, totals: (Total & { month: string })[]): Promise<void>;
  month(mode: Mode, month: string): Promise<Total[]>;
  /** Months with totals, newest first. */
  months(mode: Mode): Promise<string[]>;
  /** When the totals last changed (ISO), or null. */
  updatedAt(mode: Mode): Promise<string | null>;
};

const countries: Record<string, string> = unitCountries.units;
const vehicleNames: Record<string, string> = names.vehicles;
/** Tanks rank from 12.0: matchmaking rank 33 in the battle's mode. */
export const TANK_MIN_RANK = 33;
const ratingOf = (rank: number) => Math.round((rank / 3 + 1) * 10) / 10;

// Days and months follow CET (CEST in summer; London time until 2026-11-07): a month starts at 00:00
// on the 1st there.
/** The CET date of a moment, 'YYYY-MM-DD'. */
export const dateOf = (ms: number) => cetDay(ms);
const lastDayOf = (month: string) =>
  new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
/** Ids of the battles read lately, so none counts twice; the archive lists only the newest 20. */
const SEEN = 300;
const PAUSED = ['AUTH_EXPIRED', 'AUTH_INVALID', 'UPSTREAM_FORBIDDEN', 'UPSTREAM_INVALID'];
const replayPage = 'https://warthunder.com/en/tournament/replay/';
/** Room battle rating ranges the page shows, by whole BR. */
export const BRACKETS = [
  { id: 'all', label: '全部', min: 1, max: 99 },
  { id: '1-3', label: '1.0–3.7', min: 1, max: 3 },
  { id: '4-6', label: '4.0–6.7', min: 4, max: 6 },
  { id: '7-9', label: '7.0–9.7', min: 7, max: 9 },
  { id: '10+', label: '10.0+', min: 10, max: 99 },
];

/** Totals summed by kind, bracket and item. */
function sums<T extends Total>(totals: T[], key: (total: T) => string = (t) => `${t.kind} ${t.bracket} ${t.item}`) {
  const summed = new Map<string, T>();
  for (const total of totals) {
    const sum = summed.get(key(total));
    if (!sum) summed.set(key(total), { ...total });
    else {
      sum.wins += total.wins;
      sum.games += total.games;
      if (total.rank !== undefined) sum.rank = total.rank;
    }
  }
  return [...summed.values()];
}

/**
 * What one battle adds to the totals of its month (CET, of its start); null when it does
 * not count (not a realistic battle of the mode, ending or BR unknown). `isTank` tells main battle
 * tanks (medium and heavy tanks) by vehicle id.
 */
/** Fixed, non-personal reasons only: safe for bounded operational diagnostics. */
export function battleRejection(teams: Teams, mode: Mode = 'ground') {
  if (teams.gameMode !== 'realistic' || teams.statisticGroup !== MODES[mode].techType) return 'wrong_mode';
  if (![1, 2].every((team) => ['victory', 'defeat'].includes(teams.outcome[team as 1 | 2]))) return 'unknown_outcome';
  if (typeof teams.roomBattleRating !== 'number' || !Number.isFinite(teams.roomBattleRating) || teams.roomBattleRating < 1) return 'unknown_br';
  if (teams.startTime === null) return 'unknown_start';
  if (!teams.players.some((player) => player.nation)) return 'unknown_nations';
  return null;
}

/** Never log exception messages, URLs, replay IDs, cookies or player data. */
export function samplerError(error: unknown) {
  const code = error instanceof Error ? error.message : '';
  const allowed = ['RESULTS_UNAVAILABLE', 'INVALID_RESULTS', 'RESULTS_NOT_FINAL', 'RESULTS_PART_MISSING',
    'RESULTS_DOWNLOAD_MISSING', 'RESULTS_DOWNLOAD_BUSY', 'UPSTREAM_INVALID', 'AUTH_EXPIRED', 'AUTH_INVALID'];
  if (allowed.includes(code)) return code;
  if (error instanceof Error && ['AbortError', 'TimeoutError'].includes(error.name)) return 'TIMEOUT';
  return 'UNEXPECTED';
}

export function retryAfterDelay(value: string | null, now = Date.now()) {
  if (!value) return 0;
  if (/^\d+$/.test(value.trim())) {
    const seconds = Number(value);
    return Number.isFinite(seconds) ? Math.min(8640000000000000 - now, seconds * 1000) : 8640000000000000 - now;
  }
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : 0;
}

export function battleTotals(teams: Teams, isTank: (vehicle: string) => boolean = () => false, mode: Mode = 'ground') {
  const won = (team: 1 | 2) => teams.outcome[team];
  if (teams.gameMode !== 'realistic' || teams.statisticGroup !== MODES[mode].techType) return null;
  if (![1, 2].every((team) => won(team as 1 | 2) === 'victory' || won(team as 1 | 2) === 'defeat')) return null;
  const br = teams.roomBattleRating;
  if (typeof br !== 'number' || !Number.isFinite(br) || br < 1 || teams.startTime === null) return null;
  const players = teams.players.filter((p) => p.nation);
  if (!players.length) return null;
  const bracket = Math.floor(br);
  const totals: Total[] = [{ kind: 'battles', bracket, item: '', wins: 0, games: 1 }];
  for (const player of players)
    totals.push({ kind: 'nation', bracket, item: player.nation!, wins: won(player.team) === 'victory' ? 1 : 0, games: 1 });
  // The main battle tanks from 12.0 each player spawned in the battle, each once.
  const tanks = teams.players.flatMap((player) =>
    (teams.sorties?.[player.userId] ?? [])
      .filter((vehicle) => (player.ranks[vehicle] ?? -1) >= TANK_MIN_RANK && isTank(vehicle))
      .map((vehicle): Total => ({
        kind: 'tank',
        bracket: 0,
        item: vehicle,
        wins: won(player.team) === 'victory' ? 1 : 0,
        games: 1,
        rank: player.ranks[vehicle],
      })),
  );
  if (tanks.length) totals.push(...tanks, { kind: 'tank_battles', bracket: 0, item: '', wins: 0, games: 1 });
  return { month: dateOf(teams.startTime * 1000).slice(0, 7), totals: sums(totals) };
}

/** The month asked for when it is a current or past month ('YYYY-MM'), otherwise the current one. */
export function monthOf(month: string | null | undefined, now = Date.now()) {
  const current = dateOf(now).slice(0, 7);
  return month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && month <= current ? month : current;
}

/**
 * One calendar month's totals (the current month runs from the 1st to today) per bracket: battles and
 * each nation's win rate; and the main battle tanks from 12.0, best win rate first. `months` are the
 * months with totals; the current month is always offered.
 */
export function summarize(totals: Total[], month: string, months: string[], now = Date.now(), catalog: RankedTank[] = []) {
  const current = dateOf(now).slice(0, 7);
  const byRate = <T extends { winRate: number | null; games: number }>(a: T, b: T) =>
    (b.winRate ?? -1) - (a.winRate ?? -1) || b.games - a.games;
  const brackets = BRACKETS.map((bracket) => {
    const inside = totals.filter((t) => t.bracket >= bracket.min && t.bracket <= bracket.max);
    return {
      ...bracket,
      battles: inside.filter((t) => t.kind === 'battles').reduce((sum, t) => sum + t.games, 0),
      nations: sums(inside.filter((t) => t.kind === 'nation'), (t) => t.item)
        .map((t) => ({ nation: t.item, wins: t.wins, games: t.games, winRate: t.games ? t.wins / t.games : null }))
        .sort(byRate),
    };
  });
  const metadata = new Map(catalog.map((vehicle) => [vehicle.id, vehicle]));
  const sampled = sums(totals.filter((t) => t.kind === 'tank'), (t) => t.item);
  const sampledIds = new Set(sampled.map((t) => t.item));
  // A future vehicle must never appear as an unsampled entry in an earlier month.
  const pending = month === current ? catalog.filter((v) => !sampledIds.has(v.id)) : [];
  const tanks = {
    battles: totals.filter((t) => t.kind === 'tank_battles').reduce((sum, t) => sum + t.games, 0),
    vehicles: sampled
      .map((t) => ({
        id: t.item,
        name: metadata.get(t.item)?.name ?? vehicleNames[t.item] ?? t.item,
        nation: metadata.get(t.item)?.nation ?? countries[t.item] ?? null,
        br: t.rank === undefined ? null : ratingOf(t.rank),
        image: vehicleImageUrl(t.item),
        wins: t.wins,
        games: t.games,
        winRate: t.games ? t.wins / t.games : null,
      }))
      .sort(byRate),
    // Additive field: older clients must not render unknown rates as 50%.
    ...(pending.length ? { pending: pending.map((vehicle) => ({ ...vehicle, wins: 0, games: 0, winRate: null })) } : {}),
  };
  return {
    month,
    months: [...new Set([current, ...months])].sort().reverse(),
    from: `${month}-01`,
    to: month === current ? dateOf(now) : lastDayOf(month),
    brackets,
    tanks,
  };
}

/** The earlier JSON store (totals per London day) as monthly totals. */
type Legacy = {
  days?: Record<string, Record<string, { battles: number; nations: Record<string, [number, number]> }>>;
  tanks?: Record<string, { battles: number; vehicles: Record<string, [number, number]> }>;
  tankRanks?: Record<string, number>;
};
export function legacyTotals(saved: Legacy) {
  const totals: (Total & { month: string })[] = [];
  for (const [date, day] of Object.entries(saved.days ?? {}))
    for (const [whole, slot] of Object.entries(day)) {
      const month = date.slice(0, 7);
      const bracket = Number(whole);
      totals.push({ month, kind: 'battles', bracket, item: '', wins: 0, games: slot.battles });
      for (const [nation, [wins, games]] of Object.entries(slot.nations))
        totals.push({ month, kind: 'nation', bracket, item: nation, wins, games });
    }
  for (const [date, day] of Object.entries(saved.tanks ?? {})) {
    const month = date.slice(0, 7);
    totals.push({ month, kind: 'tank_battles', bracket: 0, item: '', wins: 0, games: day.battles });
    for (const [vehicle, [wins, games]] of Object.entries(day.vehicles)) {
      const rank = saved.tankRanks?.[vehicle];
      totals.push({ month, kind: 'tank', bracket: 0, item: vehicle, wins, games, ...(rank === undefined ? {} : { rank }) });
    }
  }
  return sums(totals, (t) => `${t.month} ${t.kind} ${t.bracket} ${t.item}`);
}

type Pool = { execute(sql: string, values: unknown[]): Promise<[unknown, unknown]> };
type MonthRow = { kind: Total['kind']; bracket: number | string; item: string; wins: number | string; games: number | string; vehicle_rank: number | string | null };

/** The monthly totals in MySQL (winrate_monthly, services/accounts/winrate-schema.sql). */
export function mysqlWinrates(pool: Pool): WinrateStore {
  return {
    async add(mode, totals) {
      if (!totals.length) return;
      // One statement: a battle (or the earlier store) is added whole or not at all.
      await pool.execute(
        `INSERT INTO winrate_monthly (mode, month, kind, bracket, item, wins, games, vehicle_rank)
         VALUES ${totals.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ')}
         ON DUPLICATE KEY UPDATE wins = wins + VALUES(wins), games = games + VALUES(games),
           vehicle_rank = COALESCE(VALUES(vehicle_rank), vehicle_rank)`,
        totals.flatMap((t) => [mode, t.month, t.kind, t.bracket, t.item, t.wins, t.games, t.rank ?? null]),
      );
    },
    async month(mode, month) {
      const [rows] = await pool.execute(
        'SELECT kind, bracket, item, wins, games, vehicle_rank FROM winrate_monthly WHERE mode = ? AND month = ?',
        [mode, month],
      );
      return (rows as MonthRow[]).map((row) => ({
        kind: row.kind,
        bracket: Number(row.bracket),
        item: row.item,
        wins: Number(row.wins),
        games: Number(row.games),
        ...(row.vehicle_rank === null ? {} : { rank: Number(row.vehicle_rank) }),
      }));
    },
    async months(mode) {
      const [rows] = await pool.execute('SELECT DISTINCT month FROM winrate_monthly WHERE mode = ? ORDER BY month DESC', [mode]);
      return (rows as { month: string }[]).map((row) => row.month);
    },
    async updatedAt(mode) {
      // Epoch seconds: independent of the connection's time zone.
      const [rows] = await pool.execute('SELECT UNIX_TIMESTAMP(MAX(updated_at)) AS at FROM winrate_monthly WHERE mode = ?', [mode]);
      const at = Number((rows as { at: number | string | null }[])[0]?.at);
      return at > 0 ? new Date(at * 1000).toISOString() : null;
    },
  };
}

/** The monthly totals in memory (tests, and a site without a database). */
export function memoryWinrates(): WinrateStore {
  const rows = new Map<string, Total & { mode: Mode; month: string }>();
  let updated: string | null = null;
  return {
    async add(mode, totals) {
      for (const total of totals) {
        const key = `${mode} ${total.month} ${total.kind} ${total.bracket} ${total.item}`;
        const row = rows.get(key);
        if (!row) rows.set(key, { ...total, mode });
        else {
          row.wins += total.wins;
          row.games += total.games;
          if (total.rank !== undefined) row.rank = total.rank;
        }
      }
      updated = new Date().toISOString();
    },
    async month(mode, month) {
      return [...rows.values()]
        .filter((row) => row.mode === mode && row.month === month)
        .map(({ mode: _mode, month: _month, ...total }) => total);
    },
    async months(mode) {
      return [...new Set([...rows.values()].filter((row) => row.mode === mode).map((row) => row.month))].sort().reverse();
    },
    async updatedAt() {
      return updated;
    },
  };
}

type Item = {
  sessionId?: string;
  isCompleted?: boolean;
  gameType?: string;
  gameMode?: string;
  statisticGroup?: string;
};

/**
 * Whether the server is busy: a high load average per CPU, little memory left on the machine or in
 * this service (its limit is 384 MB), or an event loop that stalled since the last look (the site
 * reading big replays for visitors).
 */
function serverLoad() {
  const loop = monitorEventLoopDelay({ resolution: 20 });
  loop.enable();
  return {
    busy() {
      const stalled = loop.percentile(99) / 1e6 > 250;
      loop.reset();
      return (
        loadavg()[0] / Math.max(1, cpus().length) > 0.75 ||
        freemem() < 200 * 2 ** 20 ||
        process.memoryUsage().rss > 300 * 2 ** 20 ||
        stalled
      );
    },
    stop: () => loop.disable(),
  };
}

export function createNationWinrates(options: {
  /** The ids of the battles read lately; an earlier JSON store there is moved to `store` first. */
  file: string;
  store: WinrateStore;
  session: Session;
  /** Ground (the default, with the tank ranking) or air realistic battles. */
  mode?: Mode;
  intervalMs?: number;
  /** While the server is busy rounds are skipped, but never for longer than this. */
  maxGapMs?: number;
  /** Tells a busy server (tests replace it). */
  busy?: () => boolean;
  /** The datamine vehicle index (datamine/vehicles/index.json) that tells main battle tanks. */
  vehicleIndexFile?: string;
  /** Live tree data, for current eligible vehicles including those without samples. */
  vehicleDataDir?: string;
  /** Reads a battle's players, ending and, from 12.0, everyone's sorties (tests replace it). */
  readTeams?: (id: string, fetcher: typeof fetch, headers: HeadersInit, signal: AbortSignal) => Promise<Teams>;
  /** Tells main battle tanks (tests replace the index). */
  isTank?: (vehicle: string) => boolean;
  log?: (line: string) => void;
}) {
  const { file, store, session, mode = 'ground', log = console.log } = options;
  const { techType } = MODES[mode];
  const label = `${mode} win rates`;
  // One battle every 3 minutes while the server has room, at least one every 10 minutes when it is
  // busy (each costs 1–3 MB of replay download, 25–50 MB more for a whole ground battle from 12.0;
  // downloaded on the replay download server, whose inbound traffic is cheap — user, 2026-11-07).
  const intervalMs = options.intervalMs ?? 180000;
  const maxGapMs = options.maxGapMs ?? 600000;
  // Ground battles from 12.0 are read whole for everyone's sorties.
  const sortiesFromRating = mode === 'ground' ? 12 : undefined;
  const readTeams =
    options.readTeams ??
    ((id: string, fetcher: typeof fetch, headers: HeadersInit, signal: AbortSignal) =>
      readBattleTeams(id, fetcher, headers, signal, parseOfficialJson, sortiesFromRating));
  const tankList = options.vehicleIndexFile
    ? createRankedTankCatalog(options.vehicleIndexFile, options.vehicleDataDir)
    : () => ({ ids: new Set<string>(), vehicles: [] as RankedTank[] });
  let saved: Legacy & { seen?: string[] } = {};
  try {
    saved = JSON.parse(readFileSync(file, 'utf8'));
  } catch {}
  const seen = new Set(Array.isArray(saved.seen) ? saved.seen.slice(-SEEN) : []);
  // Totals of the earlier JSON store, until they are in the store.
  let legacy = saved.days || saved.tanks ? legacyTotals(saved) : null;
  let pausedUntil = 0;
  let running = false;
  const health = { attempts: 0, accepted: 0, lastAttempt: null as string | null, lastSuccess: null as string | null,
    result: 'not_started', listed: 0, eligible: 0, unseen: 0, durationMs: 0 };
  const report = (result: string, started: number) => {
    health.result = result;
    health.durationMs = Math.max(0, Date.now() - started);
    log(`${label}: sampler ${JSON.stringify(health)}`);
  };
  let failing = false;
  // Summaries per month, read again every few minutes.
  const cached = new Map<string, { at: number; body: string }>();

  const saveSeen = () => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.tmp`, JSON.stringify({ seen: [...seen].slice(-SEEN) }));
    renameSync(`${file}.tmp`, file);
  };
  /** Runs a store call; a failure is logged once until the store works again. */
  async function stored<T>(work: () => Promise<T>) {
    try {
      const result = await work();
      failing = false;
      return result;
    } catch (error) {
      if (!failing) log(`${label}: database unavailable`);
      failing = true;
      throw error;
    }
  }
  /** Moves the earlier JSON totals into the store once; nothing is counted before that. */
  async function moveLegacy() {
    if (!legacy) return true;
    try {
      await stored(() => store.add(mode, legacy!));
    } catch {
      return false;
    }
    log(`${label}: moved ${new Set(legacy.map((t) => t.month)).size} month(s) of totals to the database`);
    legacy = null;
    saveSeen();
    cached.clear();
    return true;
  }

  /** One round: the newest finished realistic battles of the mode, one of them not read before. */
  async function step() {
    const started = Date.now();
    if (!(await moveLegacy())) { report('database_unavailable', started); return; }
    const status = session.status();
    if (!status.configured || PAUSED.includes(status.code)) { report('session_paused', started); return; }
    if (Date.now() < pausedUntil) { report('cooldown', started); return; }
    health.attempts++;
    health.lastAttempt = new Date(started).toISOString();
    health.listed = health.eligible = health.unseen = 0;
    const signal = AbortSignal.timeout(240000);
    const headers = { Accept: 'application/json', 'User-Agent': 'WarThunderTechTree/1.0', Referer: replayPage };
    const response = await session.fetch('https://warthunder.com/en/api/replay', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameMode: ['realistic'],
        techType,
        gameType: 'randomBattle',
        findMissionValue: '',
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
      pausedUntil = Date.now() + Math.max(30 * 60000, retryAfterDelay(response.headers.get('Retry-After')));
      log(`${label}: list HTTP ${response.status}, paused until ${new Date(pausedUntil).toISOString()}`);
      report(`list_http_${response.status}`, started);
      return;
    }
    const text = await response.text();
    if (text.length > 1000000) throw new Error('Unexpected response size');
    const parsed = (parseOfficialJson(text) as { items?: Item[] })?.items;
    if (!Array.isArray(parsed)) { report('invalid_list', started); return; }
    health.listed = parsed.length;
    const eligible = parsed.filter(
      (item) =>
        typeof item?.sessionId === 'string' &&
        /^\d{1,20}$/.test(item.sessionId) &&
        item.isCompleted === true &&
        item.gameType === 'randomBattle' &&
        item.gameMode === 'realistic' &&
        item.statisticGroup === techType,
    );
    const items = eligible.filter((item) => !seen.has(item.sessionId!));
    health.eligible = eligible.length;
    health.unseen = items.length;
    if (!items.length) { report('no_candidates', started); return; }
    // Any of the newest battles, not always the first: the list is ordered by when they ended.
    const id = items[Math.floor(Math.random() * items.length)].sessionId!;
    seen.add(id);
    let battle: ReturnType<typeof battleTotals> = null;
    const tanks = tankList().ids;
    try {
      const teams = await readTeams(id, session.fetch, headers, signal);
      const rejection = battleRejection(teams, mode);
      if (rejection) { report(rejection, started); return; }
      battle = battleTotals(
        teams,
        options.isTank ?? ((vehicle) => tanks.has(vehicle)),
        mode,
      );
    } catch (error) {
      report(`read_${samplerError(error)}`, started);
      return;
    }
    if (!battle) { report('rejected', started); return; }
    const { month, totals } = battle;
    await stored(() => store.add(mode, totals.map((total) => ({ ...total, month }))));
    cached.delete(month);
    saveSeen();
    health.accepted++;
    health.lastSuccess = new Date().toISOString();
    report('accepted', started);
  }

  return {
    health: () => ({ ...health }),
    start() {
      void moveLegacy();
      const load = options.busy ? null : serverLoad();
      const busy = options.busy ?? (() => load!.busy());
      let last = Date.now();
      const timer = setInterval(() => {
        if (running || (Date.now() - last < maxGapMs && busy())) return;
        last = Date.now();
        running = true;
        step()
          .catch((error) => {
            report(failing ? 'database_unavailable' : `step_${samplerError(error)}`, last);
          })
          .finally(() => {
            running = false;
          });
      }, intervalMs);
      timer.unref?.();
      return () => {
        clearInterval(timer);
        load?.stop();
      };
    },
    /** GET /api/stats/nation-winrates[?mode=air][&month=YYYY-MM] */
    async handler(request?: Request): Promise<Response> {
      const month = monthOf(request ? new URL(request.url).searchParams.get('month') : null);
      let entry = cached.get(month);
      if (!entry || Date.now() - entry.at > 300000) {
        try {
          const [totals, months, updated] = await stored(() =>
            Promise.all([store.month(mode, month), store.months(mode), store.updatedAt(mode)]),
          );
          entry = {
            at: Date.now(),
            body: JSON.stringify({ updated_at: updated, mode: MODES[mode].name, ...summarize(totals, month, months, Date.now(), mode === 'ground' ? tankList().vehicles : []) }),
          };
          cached.set(month, entry);
        } catch {
          return Response.json(
            { code: 'DATA_UNAVAILABLE', error: '胜率数据暂时读不到，请稍后再试。' },
            { status: 503, headers: { 'Cache-Control': 'no-store' } },
          );
        }
      }
      return new Response(entry.body, {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=600',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    },
  };
}
