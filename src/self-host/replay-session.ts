import { Cookie, CookieJar } from 'tough-cookie';
import { mkdirSync, readFileSync, renameSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createReplayHandler } from '../replays/server';
import type { BattleHistoryStore } from '../replays/battle-history';
import type { UnitRatings } from '../replays/battle-pr';
import { isReplayFileUrl } from '../replays/performance';
import { accountIdentity, type AccountEnv } from '../accounts/server';
import { FileConfirmedReplayStore } from './confirmed-replay-store';
import { GameBindings, validGameNickname } from './game-bindings';
import {
  TrackedPlayers,
  scheduleHistorySync,
  type HistorySyncConfig,
} from './history-sync';

const official = 'https://warthunder.com';
const replayPage = `${official}/en/tournament/replay/`;
const api = `${official}/en/api/replay`;
const newJar = () => new CookieJar(undefined, { prefixSecurity: 'strict' });
function imported(header: string) {
  const value = header.trim().replace(/^Cookie:\s*/i, '');
  if (!value || value.length > 32000 || /[\r\n]/.test(value)) throw new Error('INVALID_COOKIE');
  const jar = newJar();
  for (const part of value.split(';')) {
    const cookie = Cookie.parse(part.trim());
    if (!cookie || !cookie.key || !part.includes('=')) throw new Error('INVALID_COOKIE');
    // A request header carries no original path/expiry. Limit imported credentials to this host.
    cookie.path = '/';
    cookie.secure = true;
    cookie.httpOnly = true;
    jar.setCookieSync(cookie, official);
  }
  if (!jar.getCookieStringSync(api)) throw new Error('INVALID_COOKIE');
  return jar;
}
type SyncGrant = { hash: string; extensionId: string; createdAt: string; lastAt: string | null };
type State = {
  jar: CookieJar;
  updatedAt: string | null;
  checkedAt: string | null;
  code: string;
  sync?: SyncGrant;
};
const iso = () => new Date().toISOString();
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      Vary: 'Cookie',
      'X-Content-Type-Options': 'nosniff',
    },
  });

export class ReplaySession {
  private state: State = { jar: newJar(), updatedAt: null, checkedAt: null, code: 'UNCHECKED' };
  private generation = 0;
  private busy = false;
  private lastSyncAttempt = 0;
  private storageError = false;
  private handler: ReturnType<typeof createReplayHandler>;
  private confirmedDetails: FileConfirmedReplayStore;
  // Players looked up on the site, kept continuous by the scheduled history sync (history-sync.ts).
  readonly players: TrackedPlayers;
  private store?: BattleHistoryStore;
  private syncingNickname: string | undefined;
  private syncSaved = 0;
  constructor(
    private file: string,
    initialCookie = '',
    private upstream: typeof fetch = fetch,
    private history?: BattleHistoryStore,
    // Every unit's battle ratings, for the battle PR.
    private ratings?: () => UnitRatings | null,
  ) {
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      if (saved.version !== 1) throw new Error('INVALID_STORE');
      this.state = {
        jar: CookieJar.deserializeSync(saved.jar),
        updatedAt: saved.updatedAt,
        checkedAt: saved.checkedAt,
        code: saved.code,
        sync:
          saved.sync &&
          /^[a-f0-9]{64}$/.test(saved.sync.hash) &&
          /^[a-p]{32}$/.test(saved.sync.extensionId)
            ? saved.sync
            : undefined,
      };
    } catch (error) {
      // A damaged/unreadable persisted session must not silently revert to an old environment cookie.
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        if (initialCookie) {
          this.state.jar = imported(initialCookie);
          this.state.updatedAt = iso();
          this.persist(this.state);
        }
      } else this.storageError = true;
    }
    this.confirmedDetails = new FileConfirmedReplayStore(file + '.confirmed-details.json');
    this.players = new TrackedPlayers(file + '.history-players.json');
    this.bindings = new GameBindings(file + '.bindings.json');
    // Bound nicknames are synced for good, also when the tracked list was lost.
    for (const nickname of this.bindings.nicknames()) this.players.bind(nickname, true);
    this.store = this.tracked(history);
    this.handler = createReplayHandler(this.fetch, Date.now, this.confirmedDetails, this.store, this.ratings);
  }
  cookie() {
    return this.state.jar.getCookieStringSync(replayPage);
  }
  status() {
    return {
      configured: !!this.cookie(),
      updatedAt: this.state.updatedAt,
      checkedAt: this.state.checkedAt,
      code: this.state.code,
      storageError: this.storageError,
      sync: {
        connected: !!this.state.sync,
        pairedAt: this.state.sync?.createdAt || null,
        lastAt: this.state.sync?.lastAt || null,
      },
    };
  }
  private persist(state: State) {
    mkdirSync(dirname(this.file), { recursive: true, mode: 0o700 });
    chmodSync(dirname(this.file), 0o700);
    const temp = `${this.file}.tmp`;
    writeFileSync(temp, JSON.stringify({ version: 1, ...state, jar: state.jar.serializeSync() }), {
      mode: 0o600,
    });
    chmodSync(temp, 0o600);
    renameSync(temp, this.file);
    this.storageError = false;
  }
  private wrapped(jar: CookieJar, changed: () => void): typeof fetch {
    return (async (input, options) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const file = isReplayFileUrl(url);
      const detail =
        url.origin === official &&
        /^\/en\/api\/replay\/(?:\d{1,20}|[0-9a-f]{16})$/.test(url.pathname) &&
        !url.search &&
        !url.hash &&
        !url.username &&
        !url.password;
      if (!file && !detail && ![replayPage, api].includes(url.href))
        throw new Error('UNEXPECTED_AUTH_DESTINATION');
      const headers = new Headers(options?.headers);
      if (file) {
        headers.delete('Cookie');
        headers.delete('Authorization');
      } else headers.set('Cookie', jar.getCookieStringSync(url.href));
      const response = await this.upstream(url.href, { ...options, headers, redirect: 'manual' });
      if (response.ok && !file) {
        let updated = false;
        for (const value of response.headers.getSetCookie()) {
          // Invalid domain/path/prefix cookies do not become credentials.
          try {
            jar.setCookieSync(value, url.href);
            updated = true;
          } catch {
            /* reject invalid cookie */
          }
        }
        if (updated) changed();
      }
      return response;
    }) as typeof fetch;
  }
  readonly fetch: typeof fetch = (async (input, options) => {
    const generation = this.generation;
    const state = this.state;
    return this.wrapped(state.jar, () => {
      if (generation !== this.generation) return;
      state.updatedAt = iso();
      try {
        this.persist(state);
      } catch {
        this.storageError = true;
      }
    })(input, options);
  }) as typeof fetch;
  async query(request: Request) {
    const generation = this.generation;
    // The daily replay download budget (replay-budget.mjs, preloaded on the server since 2026-11-06)
    // answers a query that ran out of budget with 429.
    const replayBudget = (globalThis as Record<symbol, { wrapQuery(work: () => Promise<Response>): Promise<Response> } | undefined>)[
      Symbol.for('wt-site.replay-download-budget.v1')
    ];
    const queryWork = () => this.handler(request, { WARTHUNDER_LOGIN_COOKIE: this.cookie() });
    const response = await (replayBudget ? replayBudget.wrapQuery(queryWork) : queryWork());
    if (generation === this.generation && ![400, 405, 429].includes(response.status)) {
      // Stream status follows the authenticated handshake; consuming a clone
      // here would buffer the whole batch and defeat progressive delivery.
      const data = response.headers.get('Content-Type')?.startsWith('application/x-ndjson')
        ? {}
        : await response.clone().json();
      this.state.checkedAt = iso();
      this.state.code = response.ok ? 'OK' : data.code || 'UPSTREAM_UNAVAILABLE';
      try {
        this.persist(this.state);
      } catch {
        this.storageError = true;
      }
    }
    return response;
  }
  async check() {
    return this.query(
      new Request('https://local.invalid/api/replays?nickname=popPower&limit=5&mode=all', {
        headers: { 'CF-Connecting-IP': 'session-maintenance' },
      }),
    );
  }
  async replace(cookie: string, synced = false) {
    const jar = imported(cookie);
    const generation = this.generation;
    // A 200 login page alone is insufficient; verify the actual replay JSON before replacing.
    const candidate = createReplayHandler(this.wrapped(jar, () => {}));
    const result = await candidate(
      new Request('https://local.invalid/api/replays?nickname=popPower&limit=5&mode=all'),
      { WARTHUNDER_LOGIN_COOKIE: jar.getCookieStringSync(replayPage) },
    );
    if (!result.ok) return result;
    if (generation !== this.generation)
      return reply({ error: '授权已被更新，请刷新后重试。' }, 409);
    const state: State = {
      jar,
      updatedAt: iso(),
      checkedAt: iso(),
      code: 'OK',
      sync: this.state.sync && {
        ...this.state.sync,
        lastAt: synced ? iso() : this.state.sync.lastAt,
      },
    };
    this.persist(state); // Failed disk writes never report a successful saved replacement.
    this.generation++;
    this.state = state;
    this.handler = createReplayHandler(this.fetch, Date.now, this.confirmedDetails, this.store, this.ratings);
    return reply(this.status());
  }
  private bindings: GameBindings;
  /**
   * GET/PUT/DELETE /api/binding: the signed-in account's game nickname (one per account). PUT
   * {nickname} binds or replaces it; DELETE unbinds. Writes must come from this site as JSON.
   */
  async binding(request: Request, env: AccountEnv) {
    if (!['GET', 'PUT', 'DELETE'].includes(request.method)) return reply({ error: '不支持此操作。' }, 405);
    let user;
    try {
      user = await accountIdentity(request, env);
    } catch {
      return reply({ error: '暂时无法确认登录状态，请稍后重试。' }, 503);
    }
    // Signed out, reading simply finds no binding (a 401 here showed up as a console error on
    // every replay/player page visit); changing a binding still needs an account.
    if (!user)
      return request.method === 'GET' ? reply({ nickname: null, boundAt: null }) : reply({ error: '请先登录。' }, 401);
    const shown = () => {
      const b = this.bindings.get(user.id);
      return { nickname: b?.nickname ?? null, boundAt: b ? new Date(b.boundAt).toISOString() : null };
    };
    if (request.method === 'GET') return reply(shown());
    if (request.headers.get('Origin') !== new URL(request.url).origin) return reply({ error: '请从本站提交。' }, 403);
    const previous = this.bindings.get(user.id);
    if (request.method === 'DELETE') {
      this.bindings.remove(user.id);
      if (previous && !this.bindings.boundElsewhere(previous.nickname, user.id)) this.players.bind(previous.nickname, false);
      return reply(shown());
    }
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply({ error: '提交格式不正确。' }, 415);
    let data: { nickname?: unknown };
    try {
      data = JSON.parse(await request.text());
    } catch {
      return reply({ error: '提交格式不正确。' }, 400);
    }
    const nickname = typeof data?.nickname === 'string' ? data.nickname.trim() : '';
    if (!validGameNickname(nickname)) return reply({ error: '请输入完整的游戏昵称，最多 64 个字符。' }, 400);
    try {
      this.bindings.set(user.id, nickname);
    } catch {
      return reply({ error: '暂时无法保存绑定，请稍后重试。' }, 503);
    }
    if (previous && previous.nickname.toLowerCase() !== nickname.toLowerCase() && !this.bindings.boundElsewhere(previous.nickname, user.id))
      this.players.bind(previous.nickname, false);
    this.players.bind(nickname, true);
    return reply(shown());
  }
  async admin(request: Request, env: AccountEnv) {
    if (!['GET', 'POST'].includes(request.method)) return reply({ error: '不支持此操作。' }, 405);
    try {
      const user = await accountIdentity(request, env);
      if (!user) return reply({ error: '请先登录。' }, 401);
      if (user.role !== 'admin' || user.username.toLowerCase() !== 'admin')
        return reply({ error: '仅固定管理员 admin 可以管理官网授权。' }, 403);
      if (request.method === 'GET') return reply(this.status());
      if (request.headers.get('Origin') !== new URL(request.url).origin)
        return reply({ error: '请从本站提交。' }, 403);
      if (!request.headers.get('Content-Type')?.startsWith('application/json'))
        return reply({ error: '提交格式不正确。' }, 415);
      const body = await request.text();
      if (body.length > 33000) return reply({ error: '提交内容过长。' }, 413);
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        return reply({ error: '提交格式不正确。' }, 400);
      }
      if (!data || typeof data !== 'object') return reply({ error: '提交格式不正确。' }, 400);
      if (this.busy) return reply({ error: '正在验证授权，请稍后重试。' }, 409);
      this.busy = true;
      try {
        if (data.action === 'pair') {
          if (typeof data.extensionId !== 'string' || !/^[a-p]{32}$/.test(data.extensionId))
            return reply({ error: '同步助手标识无效。' }, 400);
          const token = randomBytes(32).toString('hex');
          const sync: SyncGrant = {
            hash: createHash('sha256').update(token).digest('hex'),
            extensionId: data.extensionId,
            createdAt: iso(),
            lastAt: null,
          };
          this.persist({ ...this.state, sync });
          this.state.sync = sync;
          return reply({ token });
        }
        if (data.action === 'revoke-sync') {
          this.persist({ ...this.state, sync: undefined });
          this.state.sync = undefined;
          return reply(this.status());
        }
        if (data.action === 'check') {
          const response = await this.check();
          return response.ok ? reply(this.status()) : response;
        }
        if (typeof data.cookie !== 'string')
          return reply({ error: '请输入 Cookie 请求头值。' }, 400);
        return await this.replace(data.cookie);
      } finally {
        this.busy = false;
      }
    } catch (error) {
      return reply(
        {
          error:
            (error as Error).message === 'INVALID_COOKIE'
              ? 'Cookie 格式不正确，请复制官网请求头中的完整值。'
              : '暂时无法验证或保存授权，原授权仍保留。',
        },
        (error as Error).message === 'INVALID_COOKIE' ? 400 : 503,
      );
    }
  }
  /**
   * The paired sync helper's checks for a request to a sync endpoint (origin, preflight, grant): a
   * refusal or preflight answer, or the CORS wrapper for the endpoint's own answer. The same grant
   * also lets the helper hand over the market token (market.ts), nothing else.
   */
  syncGate(request: Request, methods: string[]): { refused: Response } | { cors: (response: Response) => Response } {
    const origin = request.headers.get('Origin');
    const allowed = this.state.sync && `chrome-extension://${this.state.sync.extensionId}`;
    const cors = (response: Response) => {
      if (origin && origin === allowed) {
        response.headers.set('Access-Control-Allow-Origin', origin);
        response.headers.set('Vary', 'Origin');
      }
      return response;
    };
    if (origin && origin !== allowed)
      return { refused: reply({ error: '同步来源无效，请重新连接助手。' }, 403) };
    if (request.method === 'OPTIONS') {
      if (!origin || origin !== allowed) return { refused: reply({ error: '同步来源无效。' }, 403) };
      return {
        refused: cors(
          new Response(null, {
            status: 204,
            headers: {
              'Access-Control-Allow-Methods': methods.join(', '),
              'Access-Control-Allow-Headers': 'Authorization, Content-Type',
              'Access-Control-Max-Age': '300',
            },
          }),
        ),
      };
    }
    if (!methods.includes(request.method)) return { refused: cors(reply({ error: '只支持授权同步。' }, 405)) };
    const token = request.headers.get('Authorization')?.replace(/^Bearer /, '') || '';
    const grant = this.state.sync;
    if (
      !grant ||
      !/^[a-f0-9]{64}$/.test(token) ||
      !timingSafeEqual(Buffer.from(grant.hash, 'hex'), createHash('sha256').update(token).digest())
    )
      return { refused: cors(reply({ error: '同步授权已失效，请重新连接网站。' }, 401)) };
    return { cors };
  }
  /**
   * POST /api/replays/sync: the helper's official login cookies, checked before they replace the
   * saved ones. GET: whether the saved login still works, so the helper can ask for a new login.
   */
  async sync(request: Request) {
    const gate = this.syncGate(request, ['GET', 'POST']);
    if ('refused' in gate) return gate.refused;
    const { cors } = gate;
    if (request.method === 'GET')
      return cors(
        reply({
          code: this.state.code,
          checkedAt: this.state.checkedAt,
          updatedAt: this.state.updatedAt,
          // Expired or refused: a new login in the helper's browser is needed.
          loginNeeded: ['AUTH_EXPIRED', 'AUTH_INVALID', 'UPSTREAM_FORBIDDEN'].includes(this.state.code),
        }),
      );
    if (!request.headers.get('Content-Type')?.startsWith('application/json'))
      return cors(reply({ error: '提交格式不正确。' }, 415));
    if (this.busy) return cors(reply({ error: '正在验证授权，请稍后重试。' }, 409));
    if (Date.now() - this.lastSyncAttempt < 60000)
      return cors(reply({ error: '请一分钟后再次同步。' }, 429));
    try {
      const body = await request.text();
      if (body.length > 33000) return cors(reply({ error: '提交内容过长。' }, 413));
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        return cors(reply({ error: '提交格式不正确。' }, 400));
      }
      if (typeof data?.cookie !== 'string') return cors(reply({ error: '缺少官网授权。' }, 400));
      this.busy = true;
      this.lastSyncAttempt = Date.now();
      try {
        return cors(await this.replace(data.cookie, true));
      } finally {
        this.busy = false;
      }
    } catch (error) {
      return cors(
        reply(
          {
            error:
              (error as Error).message === 'INVALID_COOKIE'
                ? '官网授权格式无效。'
                : '暂时无法保存授权，请稍后重试。',
          },
          (error as Error).message === 'INVALID_COOKIE' ? 400 : 503,
        ),
      );
    }
  }
  // Reads that reach stored or newly saved battles mark the player as queried. The scheduled sync's own
  // reads do not, so a player stops being synced once nobody has looked them up for the active window.
  private tracked(store?: BattleHistoryStore): BattleHistoryStore | undefined {
    if (!store) return;
    const seen = (nickname: string) => {
      if (nickname.toLowerCase() !== this.syncingNickname) this.players.touch(nickname);
    };
    return {
      find: async (nickname, replayId) => {
        const stored = await store.find(nickname, replayId);
        if (stored) seen(nickname);
        return stored;
      },
      save: async (nickname, item, performance, complete) => {
        await store.save(nickname, item, performance, complete);
        if (performance.status !== 'available') return;
        if (nickname.toLowerCase() === this.syncingNickname) this.syncSaved++;
        else seen(nickname);
      },
      saveVehicleStats: (nickname, replayId, stats) =>
        store.saveVehicleStats(nickname, replayId, stats),
      history: async (nickname) => {
        const history = await store.history(nickname);
        if (history.total) seen(nickname);
        return history;
      },
    };
  }
  startHistorySync(
    config: HistorySyncConfig,
    log: (line: string) => void = console.log,
    firstCheckMs?: number,
  ) {
    if (!this.store || config.intervalMs <= 0) return () => {};
    // First start after deployment: players with battles stored within the active window count as queried.
    if (!this.players.existed && !this.players.list().length && this.history?.recentNicknames)
      void this.history
        .recentNicknames(Date.now() - config.activeMs, config.maxPlayers * 4)
        .then((rows) => {
          for (const row of rows.reverse()) this.players.touch(row.nickname, row.seenAt);
        })
        .catch(() => {});
    return scheduleHistorySync(
      {
        players: this.players,
        config,
        query: (request) => this.query(request),
        paused: () =>
          !this.cookie()
            ? 'AUTH_NOT_CONFIGURED'
            : ['AUTH_EXPIRED', 'AUTH_INVALID', 'UPSTREAM_FORBIDDEN', 'UPSTREAM_INVALID'].includes(
                  this.state.code,
                )
              ? this.state.code
              : undefined,
        syncing: (nickname) => {
          this.syncingNickname = nickname;
        },
        saved: () => this.syncSaved,
      },
      log,
      firstCheckMs,
    );
  }
  startMaintenance() {
    // Save replacements officially issued during normal authorized requests. This cannot extend
    // a revoked session or bypass re-login. Pause after authentication/refusal/invalid responses.
    const timer = setInterval(
      () => {
        if (
          this.busy ||
          !this.cookie() ||
          ['AUTH_EXPIRED', 'UPSTREAM_FORBIDDEN', 'UPSTREAM_INVALID'].includes(this.state.code)
        )
          return;
        this.busy = true;
        void this.check()
          .catch(() => {})
          .finally(() => {
            this.busy = false;
          });
      },
      6 * 60 * 60 * 1000,
    );
    timer.unref();
    return () => clearInterval(timer);
  }
}
