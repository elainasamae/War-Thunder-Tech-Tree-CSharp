import { readFileSync, statSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { replayLimits } from '../replays/core';

// The official archive keeps about two weeks of battles. Players someone looked up are re-read every
// few days so their stored history (replay_battles) has no gaps even when nobody queries them again.
const DAY = 86400000;
const ARCHIVE_MS = 15 * DAY;
const OVERLAP_MS = DAY;
const KEEP_MS = 90 * DAY,
  KEEP_ENTRIES = 5000;
// Repeated reads of the same player only rewrite the file when the query time moved noticeably.
const TOUCH_MS = 600000;

export type HistorySyncConfig = {
  intervalMs: number; // 0 disables the sync
  activeMs: number; // players queried within this window are kept continuous
  maxPlayers: number;
  limit: number; // battles read per player at most (a replay query limit)
  pauseMs: number;
};
/** `bound`: an account bound this nickname, so it is synced for good, whenever it was last queried. */
export type TrackedPlayer = { nickname: string; queriedAt: number; syncedAt?: number; bound?: boolean };

const number = (raw: string | undefined, fallback: number, min: number, max: number) => {
  const value = raw === undefined || raw.trim() === '' ? NaN : Number(raw);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
};
export function historySyncConfig(env: Record<string, string | undefined>): HistorySyncConfig {
  const limit = Number(env.REPLAY_HISTORY_SYNC_LIMIT);
  return {
    intervalMs: number(env.REPLAY_HISTORY_SYNC_DAYS, 3, 0, 14) * DAY,
    activeMs: number(env.REPLAY_HISTORY_SYNC_ACTIVE_DAYS, 30, 1, 90) * DAY,
    maxPlayers: Math.floor(number(env.REPLAY_HISTORY_SYNC_MAX_PLAYERS, 200, 1, 2000)),
    limit: replayLimits.some((n) => n === limit && n >= 5) ? limit : 100,
    pauseMs: number(env.REPLAY_HISTORY_SYNC_PAUSE_SECONDS, 10, 3, 600) * 1000,
  };
}

/** A run is due once the interval passed since the last finished run (or none has run yet). */
export const syncDue = (lastRunAt: number | undefined, now: number, config: HistorySyncConfig) =>
  config.intervalMs > 0 && (lastRunAt === undefined || now - lastRunAt >= config.intervalMs);

/**
 * Players queried within the active window and not synced in the last half interval (so a run that
 * stopped early continues with the rest), least recently synced first, then most recently queried.
 */
export function selectPlayersForSync(
  players: Iterable<TrackedPlayer>,
  now: number,
  config: HistorySyncConfig,
) {
  return [...players]
    .filter(
      (p) =>
        (p.bound || now - p.queriedAt <= config.activeMs) &&
        (p.syncedAt === undefined || now - p.syncedAt >= config.intervalMs / 2),
    )
    // Bound players first, so the per-run cap never leaves them out.
    .sort((a, b) => Number(!!b.bound) - Number(!!a.bound) || (a.syncedAt ?? 0) - (b.syncedAt ?? 0) || b.queriedAt - a.queriedAt)
    .slice(0, config.maxPlayers);
}

/** Start of the battles to read (Unix seconds): a day before the last sync, never past the archive. */
export const syncFrom = (player: TrackedPlayer, now: number) =>
  Math.floor(Math.max(now - ARCHIVE_MS, (player.syncedAt ?? 0) - OVERLAP_MS) / 1000);

export class TrackedPlayers {
  private players = new Map<string, TrackedPlayer>();
  lastRunAt: number | undefined;
  readonly existed: boolean;
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(
    private file: string,
    private now = Date.now,
  ) {
    let existed = false;
    try {
      if (statSync(file).size > 2097152) throw new Error('TOO_LARGE');
      existed = true;
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      if (saved.version !== 1 || !Array.isArray(saved.players)) throw new Error('INVALID');
      if (Number.isSafeInteger(saved.lastRunAt) && saved.lastRunAt <= now())
        this.lastRunAt = saved.lastRunAt;
      for (const p of saved.players.slice(0, KEEP_ENTRIES)) {
        const valid = (t: unknown) => Number.isSafeInteger(t) && (t as number) <= now();
        if (
          !p ||
          typeof p.nickname !== 'string' ||
          !this.validName(p.nickname) ||
          !valid(p.queriedAt)
        )
          continue;
        this.players.set(p.nickname.toLowerCase(), {
          nickname: p.nickname,
          queriedAt: p.queriedAt,
          ...(valid(p.syncedAt) ? { syncedAt: p.syncedAt } : {}),
          ...(p.bound === true ? { bound: true } : {}),
        });
      }
    } catch {
      /* A damaged list only means players are tracked again from their next query. */
    }
    this.existed = existed;
  }
  private validName(nickname: string) {
    return (
      !!nickname && Array.from(nickname).length <= 64 && !/[\u0000-\u001f\u007f]/u.test(nickname)
    );
  }
  list() {
    return [...this.players.values()];
  }
  touch(nickname: string, at = this.now()) {
    if (!this.validName(nickname)) return;
    const key = nickname.toLowerCase();
    const saved = this.players.get(key);
    if (saved && at - saved.queriedAt < TOUCH_MS) return;
    this.players.delete(key); // re-insert so the map stays ordered by query time
    this.players.set(key, { ...saved, nickname, queriedAt: Math.max(at, saved?.queriedAt ?? 0) });
    this.changed();
  }
  /** Marks a nickname bound to an account (synced for good) or no longer bound by anyone. */
  bind(nickname: string, bound: boolean, at = this.now()) {
    if (!this.validName(nickname)) return;
    const key = nickname.toLowerCase();
    const saved = this.players.get(key);
    if (!bound) {
      if (saved?.bound) {
        delete saved.bound;
        this.changed();
      }
      return;
    }
    if (saved?.bound && saved.nickname === nickname) return;
    this.players.set(key, { ...saved, nickname, queriedAt: saved?.queriedAt ?? at, bound: true });
    this.changed();
  }
  synced(nickname: string, at = this.now()) {
    const saved = this.players.get(nickname.toLowerCase());
    if (!saved) return;
    saved.syncedAt = at;
    this.changed();
  }
  finishedRun(at: number) {
    this.lastRunAt = at;
    this.changed();
  }
  private changed() {
    if (this.timer) return;
    this.timer = setTimeout(() => this.flush(), 60000);
    this.timer.unref?.();
  }
  flush() {
    clearTimeout(this.timer);
    this.timer = undefined;
    const now = this.now();
    for (const [key, p] of this.players) if (!p.bound && now - p.queriedAt > KEEP_MS) this.players.delete(key);
    for (const key of this.players.keys()) {
      if (this.players.size <= KEEP_ENTRIES) break;
      if (!this.players.get(key)!.bound) this.players.delete(key);
    }
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(
        this.file + '.tmp',
        JSON.stringify({ version: 1, lastRunAt: this.lastRunAt, players: this.list() }),
        { mode: 0o600 },
      );
      renameSync(this.file + '.tmp', this.file);
    } catch {
      /* Keep the in-memory list if the disk is unavailable. */
    }
  }
}

export type HistorySyncRun = {
  eligible: number;
  synced: number;
  battles: number;
  saved: number;
  stopped?: string;
};
type RunDeps = {
  players: TrackedPlayers;
  config: HistorySyncConfig;
  /** Runs one replay query through the normal handler (rate limits, login checks, history saves). */
  query: (request: Request) => Promise<Response>;
  /** Why syncing must not start now (missing or rejected login), if so. */
  paused: () => string | undefined;
  /** Marks the player being synced so their reads do not count as a user query. */
  syncing: (nickname: string | undefined) => void;
  /** Battles saved to history since the run started. */
  saved: () => number;
  stopped: () => boolean;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms).unref?.());

export async function runHistorySync(deps: RunDeps): Promise<HistorySyncRun> {
  const now = deps.now ?? Date.now,
    sleep = deps.sleep ?? wait;
  const started = now();
  const selected = selectPlayersForSync(deps.players.list(), started, deps.config);
  const run: HistorySyncRun = { eligible: selected.length, synced: 0, battles: 0, saved: 0 };
  const savedBefore = deps.saved();
  try {
    for (const [index, player] of selected.entries()) {
      if (index) await sleep(deps.config.pauseMs);
      if (deps.stopped()) {
        run.stopped = 'SHUTDOWN';
        break;
      }
      const paused = deps.paused();
      if (paused) {
        run.stopped = paused;
        break;
      }
      const params = new URLSearchParams({
        nickname: player.nickname,
        limit: String(deps.config.limit),
        mode: 'all',
        performance: 'all',
        from: String(syncFrom(player, now())),
      });
      const request = () =>
        new Request(`https://local.invalid/api/replays?${params}`, {
          headers: { 'CF-Connecting-IP': 'history-sync' },
        });
      deps.syncing(player.nickname.toLowerCase());
      let response = await deps.query(request());
      if (response.status === 429) {
        await response.body?.cancel();
        await sleep(Math.min(120, Number(response.headers.get('Retry-After')) || 60) * 1000);
        response = await deps.query(request());
      }
      deps.syncing(undefined);
      const data = (await response.json().catch(() => null)) as {
        code?: string;
        items?: unknown[];
      } | null;
      // Login, refusal, timeout or upstream errors stop the whole run; the next check retries.
      if (!response.ok) {
        run.stopped = data?.code || `HTTP_${response.status}`;
        break;
      }
      deps.players.synced(player.nickname, now());
      run.synced++;
      run.battles += Array.isArray(data?.items) ? data.items.length : 0;
    }
  } finally {
    deps.syncing(undefined);
    run.saved = deps.saved() - savedBefore;
    // Only a complete run moves the schedule; a stopped one is picked up again by a later check.
    if (!run.stopped) deps.players.finishedRun(started);
    deps.players.flush();
  }
  return run;
}

export function historySyncSummary(run: HistorySyncRun, ms: number) {
  const minutes = Math.round(ms / 60000);
  return `replay history sync: ${run.synced}/${run.eligible} players, ${run.battles} battles read, ${run.saved} saved, ${minutes} min${run.stopped ? `, stopped: ${run.stopped}` : ''}`;
}

/** Checks hourly whether a run is due; runs never overlap. Returns a stop function. */
export function scheduleHistorySync(
  deps: Omit<RunDeps, 'stopped'>,
  log: (line: string) => void = console.log,
  firstCheckMs = 600000,
) {
  let stopped = false,
    running = false,
    lastSkip = '';
  const check = async () => {
    const now = (deps.now ?? Date.now)();
    if (stopped || running || !syncDue(deps.players.lastRunAt, now, deps.config)) return;
    const paused = deps.paused();
    if (paused) {
      if (paused !== lastSkip) log(`replay history sync: skipped, ${paused}`);
      lastSkip = paused;
      return;
    }
    lastSkip = '';
    running = true;
    try {
      const run = await runHistorySync({ ...deps, stopped: () => stopped });
      log(historySyncSummary(run, (deps.now ?? Date.now)() - now));
    } catch (error) {
      log(`replay history sync: failed, ${(error as Error).name}`);
    } finally {
      running = false;
    }
  };
  if (deps.config.intervalMs <= 0) return () => {};
  const first = setTimeout(() => void check(), firstCheckMs);
  const timer = setInterval(() => void check(), 3600000);
  first.unref?.();
  timer.unref?.();
  return () => {
    stopped = true;
    clearTimeout(first);
    clearInterval(timer);
  };
}
