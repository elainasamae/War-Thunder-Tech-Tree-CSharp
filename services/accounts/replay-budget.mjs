import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';

export const BUDGET_HOOK = Symbol.for('wt-site.replay-download-budget.v1');
export const DAILY_BYTES = 10_000_000_000;
const FULL_PART_BYTES = 32 * 1024 * 1024;
const HOSTS = new Set(['wt-game-replays.warthunder.com', 'wt-replays-cdnnow.cdn.gaijin.net']);
const DAY_MS = 86_400_000;

// The budget day starts at 00:00 CET (CEST in summer), the site's day; it was
// the China day before. cstDay keeps its name for the importers.
export const TIME_ZONE = 'Europe/Berlin';
const zoneParts = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fieldsAt = (time) => Object.fromEntries(zoneParts.formatToParts(time)
  .filter((p) => p.type !== 'literal').map((p) => [p.type, Number(p.value)]));
export const siteDay = (time = Date.now()) => {
  const f = fieldsAt(time);
  return `${f.year}-${String(f.month).padStart(2, '0')}-${String(f.day).padStart(2, '0')}`;
};
export const cstDay = siteDay;
/** The moment the site day after the one of `time` starts. */
export function nextDayStart(time = Date.now()) {
  const [y, m, d] = siteDay(time).split('-').map(Number);
  const wanted = Date.UTC(y, m - 1, d + 1);
  let at = wanted - 3_600_000;
  for (let i = 0; i < 2; i++) {
    const f = fieldsAt(at);
    at -= Date.UTC(f.year, f.month - 1, f.day, f.hour, f.minute) - wanted;
  }
  return at;
}
export function isReplayDownload(input, init = {}) {
  try {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = (init.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    return method === 'GET' && url.protocol === 'https:' && HOSTS.has(url.hostname)
      && !url.port && !url.username && !url.password && !url.search && !url.hash
      && /^\/[0-9a-f]{16}\/[0-9]{4}\.wrpl$/.test(url.pathname);
  } catch { return false; }
}

export function atomicJson(file, data) {
  const temp = `${file}.${process.pid}.${randomUUID()}.tmp`;
  let fd;
  try {
    fd = fs.openSync(temp, 'wx', 0o600);
    fs.writeFileSync(fd, JSON.stringify(data, null, 2) + '\n');
    fs.fsyncSync(fd);
    fs.closeSync(fd); fd = undefined;
    // Written by root (a manual run), the file must stay readable for the service: keep the directory's owner.
    if (process.getuid?.() === 0) {
      const { uid, gid } = fs.statSync(path.dirname(file));
      fs.chownSync(temp, uid, gid);
    }
    fs.renameSync(temp, file);
    if (process.platform !== 'win32') {
      const dir = fs.openSync(path.dirname(file), 'r');
      try { fs.fsyncSync(dir); } finally { fs.closeSync(dir); }
    }
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    try { fs.unlinkSync(temp); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
}

// One writer is enforced by the service's OS flock, released automatically on exit/crash.
// Persisted reservations are charged conservatively after a crash, never reset to zero.
export class ReplayBudget {
  constructor({ file, limit = DAILY_BYTES, now = Date.now, bootstrapClosed = true,
    log = console.log, persist = atomicJson, fullPartBytes = FULL_PART_BYTES }) {
    this.file = file; this.limit = limit; this.now = now; this.log = log;
    this.persist = persist; this.fullPartBytes = fullPartBytes;
    this.context = new AsyncLocalStorage(); this.storageError = false; this.lastNotice = '';
    this.state = { version: 1, timezone: TIME_ZONE, limitBytes: limit, days: {} };
    try {
      let loaded;
      try { loaded = JSON.parse(fs.readFileSync(file, 'utf8')); }
      catch (e) { if (e.code !== 'ENOENT') throw e; }
      if (loaded) {
        // A state from the China-day budget carries on: today's bucket keeps its bytes.
        if (loaded.version !== 1 || ![TIME_ZONE, 'Asia/Shanghai'].includes(loaded.timezone)
          || !loaded.days || typeof loaded.days !== 'object' || Array.isArray(loaded.days)) throw Error('invalid-state');
        for (const [day, row] of Object.entries(loaded.days)) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !row
            || !Number.isSafeInteger(row.usedBytes) || row.usedBytes < 0
            || !Number.isSafeInteger(row.reservedBytes) || row.reservedBytes < 0
            || !Number.isSafeInteger(row.usedBytes + row.reservedBytes)
            || (row.closedReason !== null && typeof row.closedReason !== 'string')) throw Error('invalid-state');
          row.usedBytes += row.reservedBytes;
          row.recoveredReservationBytes = (row.recoveredReservationBytes || 0) + row.reservedBytes;
          row.reservedBytes = 0;
        }
        this.state.days = loaded.days;
        // China days run up to a day ahead of CET days, so only a CET state can show the clock moved back.
        if (loaded.timezone === TIME_ZONE && Object.keys(loaded.days).some(day => day > cstDay(now()))) throw Error('clock-moved-backwards');
      } else if (bootstrapClosed) {
        this.row().closedReason = 'initial-day-history-unavailable';
      }
      this.row(); this.save();
    } catch (e) { this.failStorage(e); }
  }
  row(day = cstDay(this.now())) {
    return this.state.days[day] ??= { usedBytes: 0, reservedBytes: 0, closedReason: null };
  }
  failStorage(error) {
    if (!this.storageError) this.log(`[replay-budget] storage unavailable (${error.code || 'invalid-state'}); new replay downloads blocked`);
    this.storageError = true;
  }
  save() {
    try {
      this.state.updatedAt = new Date(this.now()).toISOString();
      // Keep recent accounting only; never discard a bucket with a live reservation.
      const cutoff = cstDay(this.now() - 7 * DAY_MS);
      for (const [day, row] of Object.entries(this.state.days)) {
        if (day < cutoff && row.reservedBytes === 0) delete this.state.days[day];
      }
      this.persist(this.file, this.state); return true;
    } catch (e) { this.failStorage(e); return false; }
  }
  deny(reason) {
    const context = this.context.getStore();
    if (context) context.denied = true;
    const notice = `${cstDay(this.now())}:${reason}`;
    if (this.lastNotice !== notice) {
      this.log(`[replay-budget] ${reason}; replay download admission paused until capacity is available or CET midnight`);
      this.lastNotice = notice;
    }
    return null;
  }
  reserve(bytes) {
    if (this.storageError) return this.deny('storage-unavailable');
    const day = cstDay(this.now()), row = this.row(day);
    if (row.closedReason) return this.deny(row.closedReason);
    if (bytes > this.limit - row.usedBytes - row.reservedBytes) return this.deny('daily-budget-exhausted-or-reserved');
    row.reservedBytes += bytes;
    const token = { day, remaining: bytes, received: 0, finished: false };
    if (!this.save()) { row.reservedBytes -= bytes; return this.deny('storage-unavailable'); }
    return token;
  }
  rollover(token) {
    const day = cstDay(this.now());
    if (day !== token.day) {
      this.row(token.day).reservedBytes -= token.remaining;
      // An already admitted file may finish across midnight. Its subsequent bytes
      // and remaining reservation belong to the new calendar day.
      this.row(day).reservedBytes += token.remaining;
      token.day = day;
      this.save();
    }
  }
  resize(token, remaining) {
    this.rollover(token);
    const row = this.row(token.day), extra = remaining - token.remaining;
    if (extra > 0 && (this.storageError || row.closedReason
      || extra > this.limit - row.usedBytes - row.reservedBytes)) return this.deny('response-size-exceeds-remaining-budget');
    row.reservedBytes += extra; token.remaining = remaining;
    return this.save() || this.deny('storage-unavailable');
  }
  account(token, count) {
    this.rollover(token);
    const row = this.row(token.day), covered = Math.min(count, token.remaining);
    token.remaining -= covered; row.reservedBytes -= covered;
    row.usedBytes += count; token.received += count;
    // Complete admitted responses, even if a server omitted/misstated its size.
    // Actual excess is charged and prevents subsequent admissions.
    if (count > covered) this.save();
  }
  settle(token, complete) {
    if (token.finished) return;
    this.rollover(token); token.finished = true;
    const row = this.row(token.day);
    row.reservedBytes -= token.remaining;
    if (!complete) row.usedBytes += token.remaining; // cancellation/unknown buffered data: conservative
    token.remaining = 0; this.save();
  }
  response() {
    const next = nextDayStart(this.now());
    return Response.json({ code: 'REPLAY_DAILY_BUDGET_EXHAUSTED',
      error: '今日回放下载预算已用完或暂不可用，请在 CET 次日零点（北京时间早上 7 点，欧洲夏令时期间 6 点）后重试。',
      limit_bytes: this.limit, timezone: TIME_ZONE }, { status: 429,
      headers: { 'Retry-After': String(Math.max(1, Math.ceil((next - this.now()) / 1000))),
        'Cache-Control': 'no-store', 'X-Replay-Download-Budget': 'blocked' } });
  }
  async wrapQuery(work) {
    const context = { denied: false };
    return this.context.run(context, async () => {
      let response;
      try { response = await work(); }
      catch (e) { if (context.denied) return this.response(); throw e; }
      if (!context.denied) return response;
      await response.body?.cancel().catch(() => {});
      return this.response();
    });
  }
  wrapFetch(upstream) {
    return async (input, init = {}) => {
      if (!isReplayDownload(input, init)) return upstream(input, init);
      const headers = new Headers(init.headers ?? (input instanceof Request ? input.headers : undefined));
      const range = /^bytes=(\d+)-(\d+)$/.exec(headers.get('range') || '');
      const rangeSize = range ? Number(range[2]) - Number(range[1]) + 1 : NaN;
      const size = Number.isSafeInteger(rangeSize) && rangeSize > 0 ? rangeSize : this.fullPartBytes;
      const token = this.reserve(size);
      if (!token) return this.response();
      let response;
      try { response = await upstream(input, init); }
      catch (e) { this.settle(token, true); throw e; }
      if (!response.body) { this.settle(token, true); return response; }
      const contentLength = response.headers.get('content-length');
      const encoding = response.headers.get('content-encoding');
      if (contentLength !== null && /^\d+$/.test(contentLength) && (!encoding || encoding === 'identity')) {
        const length = Number(contentLength);
        if (Number.isSafeInteger(length) && !this.resize(token, length)) {
          await response.body.cancel().catch(() => {});
          this.settle(token, false); return this.response();
        }
      }
      const reader = response.body.getReader(), budget = this;
      const body = new ReadableStream({
        async pull(controller) {
          try {
            const { done, value } = await reader.read();
            if (done) { budget.settle(token, true); controller.close(); return; }
            budget.account(token, value.byteLength); controller.enqueue(value);
          } catch (e) { budget.settle(token, false); controller.error(e); }
        },
        async cancel(reason) {
          try { await reader.cancel(reason); } finally { budget.settle(token, false); }
        }
      }, { highWaterMark: 0 });
      const wrapped = new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
      for (const name of ['url', 'redirected', 'type']) Object.defineProperty(wrapped, name, { value: response[name] });
      return wrapped;
    };
  }
}

export function installReplayBudget(options) {
  if (globalThis[BUDGET_HOOK]) throw Error('replay budget already installed');
  const budget = new ReplayBudget(options);
  globalThis.fetch = budget.wrapFetch(globalThis.fetch.bind(globalThis));
  globalThis[BUDGET_HOOK] = budget;
  budget.log(`[replay-budget] installed: ${budget.limit} bytes/day, ${TIME_ZONE} days; only the two approved .wrpl hosts`);
  return budget;
}
