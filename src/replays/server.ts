import {
  queryFromParams,
  officialModeFilter,
  replayUrl,
  type BattlePerformance,
  type BattleTimeline,
  type Replay,
  type ReplayResult,
  type VehicleBattleStats,
  replayTimeoutMs,
  battleMatches,
  hasBattleFilter,
} from './core';
import vehicleNames from '../../Data/vehicle-names-zh.json';
import { readBattlePerformance, isReplayFileUrl, boundedBytes } from './performance';
import { availableReplays } from './available-replays';
import { readBattleTimeline } from './timeline';
import { streamReplayResults } from './progress';
import { recentReplays } from './recent-replays';
import {
  confirmedDetails,
  restoreConfirmedDetails,
  type ConfirmedDetails,
  type ConfirmedDetailStore,
} from './confirmed-details';
import { detailsComplete, type BattleHistoryStore } from './battle-history';
import { withCardFields, withKnownPlayer } from './card';
import { battlePr, type UnitRatings } from './battle-pr';

export type ReplayEnv = { WARTHUNDER_LOGIN_COOKIE?: string };
class ReplayFailure extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}
const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });
// Preserve the official 64-bit session ID without rounding through Number.
export function parseOfficialJson(text: string): unknown {
  return JSON.parse(text, function (key, value) {
    if (['sessionId', 'userId'].includes(key) && typeof value === 'number') {
      const context = arguments[2] as { source?: string } | undefined;
      if (context?.source && /^\d+$/.test(context.source)) return context.source;
      if (Number.isSafeInteger(value)) return String(value);
      throw new Error('Unsafe session ID');
    }
    return value;
  });
}
export function normalizeOfficialPage(value: unknown): Replay[] {
  const data = value as { items?: unknown[]; limit?: number } | null;
  if (
    !data ||
    !Array.isArray(data.items) ||
    !Number.isFinite(data.limit) ||
    !data.limit ||
    data.limit < 0
  )
    throw new ReplayFailure(
      'UPSTREAM_INVALID',
      '官网未返回有效回放数据，登录态可能已过期，请稍后重试。',
    );
  const seen = new Set<string>();
  const items: Replay[] = [];
  for (const entry of data.items) {
    const row = entry as Record<string, unknown>;
    if (!row || typeof row !== 'object') throw new Error('Invalid replay item');
    const id = typeof row.sessionId === 'string' ? row.sessionId : '';
    const start = Number(row.startTime);
    const end = Number(row.endTime);
    if (
      !/^\d{1,20}$/.test(id) ||
      typeof row.missionName !== 'string' ||
      !row.missionName ||
      !Number.isFinite(start) ||
      start <= 0
    )
      throw new Error('Invalid replay fields');
    if (seen.has(id)) continue;
    seen.add(id);
    items.push({
      id,
      mission: row.missionName.slice(0, 240),
      startTime: start,
      duration: Number.isFinite(end) && end >= start ? end - start : null,
      mode: typeof row.gameMode === 'string' ? row.gameMode.slice(0, 40) : '',
      vehicleType: typeof row.statisticGroup === 'string' ? row.statisticGroup.slice(0, 40) : '',
      url: replayUrl(id),
    });
  }
  return items.sort((a, b) => b.startTime - a.startTime);
}
export function createReplayHandler(
  fetcher: typeof fetch = fetch,
  now = Date.now,
  confirmedStore?: ConfirmedDetailStore,
  historyStore?: BattleHistoryStore,
  // Every unit's battle ratings from the live release, for the PR.
  ratings: () => UnitRatings | null = () => null,
) {
  // The PR is worked out here and only its result is sent, so the method stays on the server.
  const prOf = (
    value: BattlePerformance,
    battle: { mode?: string; vehicleType?: string },
    details?: VehicleBattleStats,
  ) => {
    const pr = battlePr(value, { mode: battle.mode ?? '', vehicleType: battle.vehicleType ?? '' }, ratings(), details);
    return pr && { value: pr.value, byVehicle: pr.byVehicle };
  };
  const withPr = <T extends BattlePerformance>(value: T, battle: { mode?: string; vehicleType?: string }): T =>
    value.status === 'available' ? { ...value, pr: prOf(value, battle) } : value;
  // In-memory caches stay short and small on the 2 GB server: finished battles live in the database
  // (historyStore) and confirmed details on disk, so memory only bridges repeated clicks.
  const LIMITS = {
    results: 32, // whole query results (an "all available" query can be megabytes)
    timelineMs: 120000,
    performances: 128,
    performanceMs: 900000,
    details: 512,
    detailsMs: 86400000,
  };
  const knownDetails = new Map<string, { until: number; value: ConfirmedDetails }>();
  const cache = new Map<string, { until: number; value: ReplayResult | BattleTimeline }>();
  // Replay event reads in progress. Each holds at most a few downloaded parts (see timeline.ts), so two
  // can run side by side on the small server while both wait on the replay CDN.
  const TIMELINE_READERS = 2;
  let timelinesRunning = 0;
  const performanceCache = new Map<string, { until: number; value: BattlePerformance }>();
  const summaryCache = new Map<string, { until: number; value: BattlePerformance }>();
  const budgets = new Map<string, { until: number; count: number }>();
  // A login state the official site accepted is trusted for a minute, so reading many replays in a row
  // does not cost an extra round trip each.
  const loginCheckedUntil = new Map<string, number>();
  // Expired entries are dropped every half minute, not only when a cache reaches its size limit.
  let swept = 0;
  const sweep = () => {
    const current = now();
    if (current - swept < 30000) return;
    swept = current;
    for (const map of [knownDetails, cache, performanceCache, summaryCache, budgets])
      for (const [key, entry] of map as Map<string, { until: number }>)
        if (entry.until <= current) map.delete(key);
    for (const [key, until] of loginCheckedUntil) if (until <= current) loginCheckedUntil.delete(key);
  };
  return async function handle(request: Request, env: ReplayEnv): Promise<Response> {
    sweep();
    if (request.method !== 'GET')
      return reply({ code: 'METHOD_NOT_ALLOWED', error: '只支持查询请求。' }, 405);
    let query;
    const timeline = new URL(request.url).searchParams.get('timeline');
    if (timeline !== null && !/^\d{1,20}$/.test(timeline))
      return reply({ code: 'INVALID_QUERY', error: '回放编号无效。' }, 400);
    const performance = new URL(request.url).searchParams.get('performance');
    const streaming = new URL(request.url).searchParams.get('stream') === '1' && !timeline;
    const includeMetadata = new URL(request.url).searchParams.get('details') === '1';
    const onlyWithPerformance =
      new URL(request.url).searchParams.get('onlyWithPerformance') === '1';
    if (performance && !['latest', 'all'].includes(performance))
      return reply({ code: 'INVALID_QUERY', error: '战绩查询选项无效。' }, 400);
    try {
      query = queryFromParams(new URL(request.url).searchParams);
    } catch (error) {
      return reply({ code: 'INVALID_QUERY', error: (error as Error).message }, 400);
    }
    const cookie = env.WARTHUNDER_LOGIN_COOKIE?.trim();
    if (!cookie)
      return reply(
        { code: 'AUTH_NOT_CONFIGURED', error: '回放查询尚未开通，维护者需要配置官网登录态。' },
        503,
      );
    if (cookie.length > 32000 || /[\r\n]/.test(cookie))
      return reply({ code: 'AUTH_INVALID', error: '官网登录态配置无效，请维护者重新配置。' }, 503);
    const current = now();
    const ip = request.headers.get('CF-Connecting-IP') || 'local';
    // Replay event reads have their own budget: they are already run one at a time, and completing a
    // player's statistics asks for one per battle.
    const budgetKey = timeline ? `${ip}:timeline` : ip,
      budgetLimit = timeline ? 120 : 20;
    const budget = budgets.get(budgetKey);
    if (budget && budget.until > current && budget.count >= budgetLimit)
      return new Response(
        JSON.stringify({ code: 'RATE_LIMITED', error: '查询过于频繁，请一分钟后再试。' }),
        {
          status: 429,
          headers: {
            ...headers,
            'Retry-After': String(Math.max(1, Math.ceil((budget.until - current) / 1000))),
          },
        },
      );
    budgets.set(
      budgetKey,
      budget && budget.until > current
        ? { ...budget, count: budget.count + 1 }
        : { until: current + 60000, count: 1 },
    );
    if (budgets.size > 512) budgets.delete(budgets.keys().next().value!);
    // Every battle the site has kept for this player (see battle-history.ts); no upstream request.
    if (new URL(request.url).searchParams.get('history') === '1') {
      if (!historyStore) return reply({ nickname: query.nickname, total: 0, since: null, battles: [] });
      const kept = await historyStore.history(query.nickname);
      return reply({ ...kept, battles: kept.battles.map((battle) => withPr(battle, battle)) });
    }
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cookie));
    const identity = Array.from(new Uint8Array(digest))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('');
    // Nation / vehicle filters keep only matching scoreboards, like the "with scoreboard" filter, and may
    // need to look further back to fill the requested count.
    const battleFilter = hasBattleFilter(query);
    const narrowed = onlyWithPerformance || battleFilter;
    const names = vehicleNames.vehicles as Record<string, string>;
    const matches = battleFilter
      ? (value: BattlePerformance) => battleMatches(query, value, (id) => names[id])
      : undefined;
    const scanLimit = battleFilter ? Math.max(400, query.limit * 5) : undefined;
    const key = `${identity}:${JSON.stringify(query)}:${performance || ''}:${includeMetadata}:${onlyWithPerformance}:${timeline || ''}:${streaming}`;
    const saved = cache.get(key);
    if (saved && saved.until > current) return reply(saved.value);
    if (timeline && timelinesRunning >= TIMELINE_READERS)
      return new Response(
        JSON.stringify({ code: 'TIMELINE_BUSY', error: '正在读取回放事件，请稍后再试。' }),
        { status: 429, headers: { ...headers, 'Retry-After': '2' } },
      );
    if (timeline) timelinesRunning++;
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      timeline
        ? 65000
        : performance === 'all' || includeMetadata || narrowed
          ? replayTimeoutMs(query.limit, narrowed)
          : performance
            ? 20000
            : 12000,
    );
    try {
      const upstreamHeaders = {
        Cookie: cookie,
        Accept: 'application/json',
        'User-Agent': 'WarThunderTechTree/1.0',
        Referer: 'https://warthunder.com/en/tournament/replay/',
      };
      // Never follow redirects with credentials to another origin.
      const loginFresh = timeline !== null && (loginCheckedUntil.get(identity) ?? 0) > now();
      const auth = loginFresh
        ? new Response(null, { status: 200 })
        : await fetcher('https://warthunder.com/en/tournament/replay/', {
            headers: upstreamHeaders,
            redirect: 'manual',
            signal: controller.signal,
          });
      if (auth.status === 403)
        throw new ReplayFailure(
          'UPSTREAM_FORBIDDEN',
          '官网拒绝了查询请求，请维护者检查登录验证或服务器访问状态。',
          503,
        );
      if ((auth.status >= 300 && auth.status < 400) || auth.status === 401)
        throw new ReplayFailure(
          'AUTH_EXPIRED',
          '官网登录态已过期，请维护者重新登录并更新配置。',
          503,
        );
      if (!auth.ok)
        throw new ReplayFailure('UPSTREAM_UNAVAILABLE', '官网回放服务暂时不可用，请稍后重试。');
      await auth.body?.cancel();
      if (!loginFresh) {
        loginCheckedUntil.set(identity, now() + 60000);
        if (loginCheckedUntil.size > 16)
          loginCheckedUntil.delete(loginCheckedUntil.keys().next().value!);
      }
      if (timeline) {
        const result = await readBattleTimeline(
          timeline,
          query.nickname,
          fetcher,
          upstreamHeaders,
          controller.signal,
          parseOfficialJson,
        );
        // The stored battle's PR again with these events' kills and hits.
        const stored = result.vehicleStats && (await historyStore?.find(query.nickname, timeline));
        if (stored) result.pr = prOf(stored.performance, stored.item, result.vehicleStats);
        cache.set(key, {
          until: now() + (result.status === 'available' ? LIMITS.timelineMs : 15000),
          value: result,
        });
        if (cache.size > LIMITS.results) cache.delete(cache.keys().next().value!);
        // Kill classes are kept with the stored battle, so this replay never needs parsing again.
        if (result.vehicleStats && result.status !== 'unavailable')
          await historyStore?.saveVehicleStats(query.nickname, timeline, result.vehicleStats);
        return reply(result);
      }
      const payload = {
        ...officialModeFilter(query.mode),
        gameType: 'randomBattle',
        findMissionValue: '',
        findUserValue: query.nickname,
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
        limit: query.limit,
        page: 1,
      };
      const loadPage = async (page: number, limit: number, signal = controller.signal) => {
        const response = await fetcher('https://warthunder.com/en/api/replay', {
          method: 'POST',
          headers: { ...upstreamHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, page, limit }),
          redirect: 'manual',
          signal,
        });
        if (response.status === 403)
          throw new ReplayFailure(
            'UPSTREAM_FORBIDDEN',
            '官网拒绝了查询请求，请维护者检查登录验证或服务器访问状态。',
            503,
          );
        if (response.status === 401 || (response.status >= 300 && response.status < 400))
          throw new ReplayFailure(
            'AUTH_EXPIRED',
            '官网登录态已过期，请维护者重新登录并更新配置。',
            503,
          );
        if (!response.ok)
          throw new ReplayFailure('UPSTREAM_UNAVAILABLE', '官网回放服务暂时不可用，请稍后重试。');
        const text = await response.text();
        if (text.length > 1000000) throw new Error('Unexpected response size');
        return normalizeOfficialPage(parseOfficialJson(text)).slice(0, limit);
      };
      // Reuse this request's small detail/header/footer responses between phases.
      // Never retain cookies, Set-Cookie or large compressed event streams.
      const fragments = new Map<string, { bytes: Uint8Array; status: number; headers: Headers }>();
      let fragmentBytes = 0;
      const phaseFetch = (async (input, init) => {
        const url = new URL(input instanceof Request ? input.url : String(input));
        const range = new Headers(init?.headers).get('Range');
        const bounds = /^bytes=(\d+)-(\d+)$/.exec(range || '');
        const small = !!bounds && Number(bounds[2]) - Number(bounds[1]) < 524288;
        const detail =
          url.origin === 'https://warthunder.com' &&
          /^\/en\/api\/replay\/(?:\d{1,20}|[0-9a-f]{16})$/.test(url.pathname);
        if (!streaming || !(detail || (isReplayFileUrl(url) && small))) return fetcher(input, init);
        const key = `${url.href}:${range || ''}`;
        const previous = fragments.get(key);
        if (previous) {
          init?.signal?.throwIfAborted();
          return new Response(previous.bytes.slice(), {
            status: previous.status,
            headers: previous.headers,
          });
        }
        const response = await fetcher(input, init);
        if (!((detail && response.status === 200) || (!detail && response.status === 206)))
          return response;
        const bytes = await boundedBytes(
          response,
          detail ? 1048576 : Number(bounds![2]) - Number(bounds![1]) + 1,
        );
        const headers = new Headers();
        for (const name of ['Content-Type', 'Content-Range']) {
          const value = response.headers.get(name);
          if (value) headers.set(name, value);
        }
        if (fragmentBytes + bytes.length <= 4194304) {
          fragments.set(key, { bytes, status: response.status, headers });
          fragmentBytes += bytes.length;
        }
        return new Response(bytes, { status: response.status, headers });
      }) as typeof fetch;
      const readPerformance = async (
        item: Replay,
        summaryOnly = false,
        signal = controller.signal,
      ) => {
        const entryKey = `${identity}:${query.nickname.toLowerCase()}:${item.id}`;
        // Reuse public history after login-cookie refresh, only after validating
        // the current scoreboard's session, user ID and game version again.
        const detailsKey = `${query.nickname.toLowerCase()}:${item.id}`;
        const saved = performanceCache.get(entryKey);
        const summary = summaryCache.get(entryKey);
        if (
          saved &&
          saved.until > now() &&
          (!summaryOnly ||
            saved.value.status === 'available' ||
            summary?.value.status !== 'available')
        )
          return saved.value;
        if (summaryOnly && summary && summary.until > now()) return summary.value;
        // A battle stored complete is final: reuse it without asking the official site again.
        let stored = await historyStore?.find(query.nickname, item.id);
        // Battles stored before the squad field existed read the scoreboard once more (only the
        // small results block at the end of the replay) while the official archive still has them.
        if (stored && !stored.performance.squadChecked) {
          const scoreboard = await readBattlePerformance(
            item,
            query.nickname,
            phaseFetch,
            upstreamHeaders,
            AbortSignal.any([signal, AbortSignal.timeout(15000)]),
            parseOfficialJson,
            true,
          ).catch(() => undefined);
          if (scoreboard?.status === 'available') {
            const performance = { ...stored.performance, squad: scoreboard.squad, squadChecked: true as const };
            await historyStore?.save(query.nickname, item, performance, true);
            stored = { ...stored, performance };
          }
        }
        if (stored) {
          performanceCache.set(entryKey, {
            until: now() + LIMITS.performanceMs,
            value: stored.performance,
          });
          if (performanceCache.size > LIMITS.performances)
            performanceCache.delete(performanceCache.keys().next().value!);
          return stored.performance;
        }
        const read = await readBattlePerformance(
          item,
          query.nickname,
          phaseFetch,
          upstreamHeaders,
          // Summary scoreboards stay fast; packet details can include several respawns.
          AbortSignal.any([signal, AbortSignal.timeout(summaryOnly ? 15000 : 60000)]),
          parseOfficialJson,
          summaryOnly,
        );
        const remembered = knownDetails.get(detailsKey);
        const prior =
          remembered && remembered.until > now()
            ? remembered.value
            : confirmedStore?.get(detailsKey);
        const value = restoreConfirmedDetails(read, prior);
        if (confirmedDetails(read)) {
          const confirmed = confirmedDetails(value)!;
          knownDetails.set(detailsKey, { until: now() + LIMITS.detailsMs, value: confirmed });
          if (knownDetails.size > LIMITS.details)
            knownDetails.delete(knownDetails.keys().next().value!);
          confirmedStore?.set(detailsKey, confirmed);
        }
        if (value.status === 'available') {
          await historyStore?.save(query.nickname, item, value, !summaryOnly && detailsComplete(value));
          // The packet read's kill classes and targets, kept like a timeline's (for the battle PR).
          if (value.vehicleStats?.complete)
            await historyStore?.saveVehicleStats(query.nickname, item.id, value.vehicleStats);
        }
        const target = summaryOnly ? summaryCache : performanceCache;
        target.set(entryKey, {
          until:
            now() +
            (value.status === 'available' &&
            (summaryOnly ||
              (value.outcome !== 'unknown' &&
                value.sortieVehiclesComplete !== false &&
                value.roomBattleRating != null))
              ? LIMITS.performanceMs
              : 10000),
          value,
        });
        if (target.size > LIMITS.performances) target.delete(target.keys().next().value!);
        return value;
      };
      // Every scoreboard sent out carries its PR (worked out per send, never stored).
      const loadPerformance = async (item: Replay, summaryOnly = false, signal = controller.signal) =>
        withPr(await readPerformance(item, summaryOnly, signal), item);
      if (streaming)
        return streamReplayResults(
          query,
          loadPage,
          loadPerformance,
          narrowed,
          !!performance || narrowed,
          request.signal,
          now,
          matches,
          scanLimit,
        );
      const filtered = narrowed
        ? await availableReplays(
            query.limit,
            loadPage,
            (item) => loadPerformance(item),
            controller.signal,
            undefined,
            { window: query, matches, scanLimit },
          )
        : null;
      const items = filtered
        ? filtered.items
        : await recentReplays(query.limit, loadPage, undefined, query);
      const result: ReplayResult = {
        nickname: query.nickname,
        fetchedAt: new Date(now()).toISOString(),
        items,
      };
      if (filtered) result.performanceFilter = filtered.performanceFilter;
      if ((performance || includeMetadata || narrowed) && items.length) {
        const selected = performance === 'all' || includeMetadata ? items : items.slice(0, 1);
        const performances =
          filtered?.performances ?? new Array<BattlePerformance>(selected.length);
        let next = 0;
        const load = async () => {
          while (next < selected.length) {
            const index = next++;
            const item = selected[index];
            performances[index] = await loadPerformance(item);
          }
        };
        if (!filtered)
          await Promise.all(Array.from({ length: Math.min(3, selected.length) }, load));
        for (const item of items) {
          const stats = performances.find((stats) => stats.replayId === item.id);
          if (stats) {
            item.roomBattleRating = stats.roomBattleRating ?? null;
            if (stats.roomBattleRatingEstimated) item.roomBattleRatingEstimated = true;
            item.playerCountries = stats.playerCountries ?? [];
          }
        }
        if (performance) result.latestBattle = performances[0];
        if (performance === 'all' || narrowed) result.battlePerformances = performances;
      }
      let card = withCardFields(result, query.limit);
      if (historyStore) card = await withKnownPlayer(card, (nickname) => historyStore.history(nickname));
      cache.set(key, { until: now() + 30000, value: card });
      if (cache.size > LIMITS.results) cache.delete(cache.keys().next().value!);
      return reply(card);
    } catch (error) {
      if (error instanceof ReplayFailure)
        return reply({ code: error.code, error: error.message }, error.status);
      if (controller.signal.aborted)
        return reply({ code: 'UPSTREAM_TIMEOUT', error: '官网查询超时，请稍后重试。' }, 504);
      return reply({ code: 'UPSTREAM_INVALID', error: '暂时无法读取官网回放，请稍后重试。' }, 502);
    } finally {
      clearTimeout(timeout);
      if (timeline) timelinesRunning--;
    }
  };
}
