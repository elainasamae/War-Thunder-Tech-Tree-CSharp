export const SITE = 'https://wtwiki.pw';
export const OFFICIAL = 'https://warthunder.com/en/tournament/replay/';
export const MARKET = 'https://trade.gaijin.net/';
const HOUR = 3600000;
/** Renew the market token this long before it expires (it lives about a week). */
export const MARKET_RENEW_BEFORE = 36 * HOUR;
/** Official answers that mean the saved login no longer works: a new login is needed. */
const LOGIN_CODES = ['AUTH_EXPIRED', 'AUTH_INVALID', 'UPSTREAM_FORBIDDEN'];
/** When a JWT expires (ms), or null. Only the expiry is read; the token is never stored. */
export function jwtExpiry(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const exp = JSON.parse(atob(part + '='.repeat((4 - (part.length % 4)) % 4))).exp;
    return Number.isSafeInteger(exp) ? exp * 1000 : null;
  } catch {
    return null;
  }
}
async function fingerprint(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export function cookieHeader(cookies) {
  const names = new Set();
  return cookies
    .filter(
      (c) =>
        ['warthunder.com', '.warthunder.com'].includes(c.domain) &&
        typeof c.value === 'string' &&
        !/[;\r\n]/.test(c.value) &&
        /^[\w!#$%&'*+.^`|~-]+$/.test(c.name),
    )
    .sort((a, b) => (b.path || '/').length - (a.path || '/').length)
    .filter((c) => {
      if (names.has(c.name)) return false;
      names.add(c.name);
      return true;
    })
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');
}
export function createClient(chrome, fetcher = fetch, now = Date.now) {
  let busy = false;
  async function stored() {
    return (await chrome.storage.local.get('replaySync')).replaySync || {};
  }
  async function save(patch) {
    const value = { ...(await stored()), ...patch };
    await chrome.storage.local.set({ replaySync: value });
    return value;
  }
  async function status() {
    const value = await stored();
    return {
      connected: !!value.token,
      enabled: !!value.enabled,
      message: value.message || '尚未连接网站',
      syncedAt: value.syncedAt || null,
      marketMessage: value.marketMessage || (value.token ? '打开一次市场页面即可自动同步' : '尚未连接网站'),
      marketSyncedAt: value.marketSyncedAt || null,
      marketExpiresAt: value.marketExpiresAt || null,
      replayLogin: !!value.replayLogin,
      marketLogin: !!value.marketLogin,
    };
  }
  /** A red "!" on the icon while a login is needed, and one notification per login every 12 hours. */
  async function loginNeeded(kind, needed) {
    const key = kind === 'market' ? 'marketLogin' : 'replayLogin';
    const before = await stored();
    const patch = { [key]: needed };
    if (needed && now() - (before[`${key}NotifiedAt`] || 0) > 12 * HOUR) {
      patch[`${key}NotifiedAt`] = now();
      await chrome.notifications?.create(`login-${kind}`, {
        type: 'basic',
        iconUrl: 'icon.png',
        title: kind === 'market' ? '市场需要重新登录' : '战雷官网需要重新登录',
        message:
          kind === 'market'
            ? '市场登录已过期，市场行情暂停更新。点击这里打开市场并登录，登录后会自动同步。'
            : '官网登录已过期，回放查询暂停。点击这里打开官网并登录专用小号，登录后会自动同步。',
        requireInteraction: true,
      });
    }
    const value = await save(patch);
    const any = value.replayLogin || value.marketLogin;
    await chrome.action?.setBadgeText({ text: any ? '!' : '' });
    if (any) await chrome.action?.setBadgeBackgroundColor({ color: '#d93025' });
  }
  /** The login page for a notification or popup button. */
  async function openLogin(kind) {
    await chrome.notifications?.clear(`login-${kind}`);
    await chrome.tabs.create({ url: kind === 'market' ? MARKET : OFFICIAL });
    return status();
  }
  async function sync() {
    if (busy) return status();
    const settings = await stored();
    if (!settings.enabled || !settings.token) return status();
    if (settings.attemptAt && now() - settings.attemptAt < 65000) return status();
    busy = true;
    try {
      const cookie = cookieHeader(
        await chrome.cookies.getAll({ url: 'https://warthunder.com/en/api/replay' }),
      );
      if (!cookie) {
        await save({ message: '请先在官网登录专用小号。' });
        return status();
      }
      await save({ attemptAt: now(), message: '正在验证并同步…' });
      const response = await fetcher(`${SITE}/api/replays/sync`, {
        method: 'POST',
        credentials: 'omit',
        redirect: 'error',
        headers: { Authorization: `Bearer ${settings.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ cookie }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401 || response.status === 403)
          await save({ enabled: false, token: null, message: '连接已失效，请重新连接网站。' });
        else {
          await save({ message: data.error || '同步未成功，请稍后重试。' });
          // The browser's own official login has expired: only a new login helps.
          if (LOGIN_CODES.includes(data.code)) await loginNeeded('replay', true);
        }
      } else {
        await save({ message: '授权已验证并同步', syncedAt: new Date(now()).toISOString() });
        await loginNeeded('replay', false);
      }
    } catch {
      await save({ message: '暂时无法确认同步结果，请稍后重试。' });
    } finally {
      busy = false;
    }
    return status();
  }
  /** Authorized call to the site's sync API (the paired grant; never cookies of the site). */
  async function site(path, settings, body) {
    const response = await fetcher(`${SITE}${path}`, {
      method: body ? 'POST' : 'GET',
      credentials: 'omit',
      redirect: 'error',
      headers: {
        Authorization: `Bearer ${settings.token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(20000),
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 || response.status === 403)
      await save({ enabled: false, token: null, message: '连接已失效，请重新连接网站。' });
    return { response, data };
  }
  /**
   * The market token a market page in this browser holds (market.js reads it there). Sent when it is
   * new; the site tries it before keeping it. Only its expiry and a fingerprint stay here.
   */
  async function syncMarket(token) {
    const settings = await stored();
    if (!settings.enabled || !settings.token || typeof token !== 'string' || token.length > 6000) return status();
    const expires = jwtExpiry(token);
    if (expires && expires < now()) {
      await save({ marketMessage: '市场登录已过期，请重新登录市场。' });
      await loginNeeded('market', true);
      return status();
    }
    // Fresh: far enough from its end that no renewal is due.
    const fresh = !expires || expires - now() >= MARKET_RENEW_BEFORE;
    const hash = await fingerprint(token);
    if (hash === settings.marketHash) {
      if (fresh) {
        await save({ marketStale: false });
        return closeRenewal();
      }
      return status();
    }
    if (settings.marketAttemptAt && now() - settings.marketAttemptAt < 65000) return status();
    await save({ marketAttemptAt: now() });
    try {
      const { response, data } = await site('/api/market/sync', settings, { token });
      if (response.ok) {
        await save({
          marketHash: hash,
          marketStale: !fresh,
          marketExpiresAt: data.expiresAt ? data.expiresAt * 1000 : expires,
          marketSyncedAt: new Date(now()).toISOString(),
          marketMessage: '市场 Token 已验证并同步',
        });
        await loginNeeded('market', false);
        return fresh ? closeRenewal() : status();
      }
      await save({ marketMessage: data.error || '市场 Token 同步未成功，请稍后重试。' });
      if (data.loginNeeded) await loginNeeded('market', true);
    } catch {
      await save({ marketMessage: '暂时无法确认市场 Token 同步结果，请稍后重试。' });
    }
    return status();
  }
  /** Closes the market tab the helper opened itself to renew the token. */
  async function closeRenewal() {
    const { renewTabId } = await stored();
    if (renewTabId) {
      await save({ renewTabId: null });
      try {
        await chrome.tabs.remove(renewTabId);
      } catch {
        /* Already closed. */
      }
    }
    return status();
  }
  /**
   * Every 15 minutes (with the cookie sync): keeps both logins in use and renews what is about to
   * run out. Hourly it asks the site how its saved login and market token are doing; a market token
   * near its end is renewed by opening the market once in a background tab (the browser's own Gaijin
   * login issues a new one), at most every 6 hours. Every 6 hours the official replay page is visited
   * so the browser's official login stays in use. Logins themselves (captcha, two-factor) are never
   * automated: the helper asks for them.
   */
  async function maintain() {
    let settings = await stored();
    if (!settings.enabled || !settings.token) return status();
    if (now() - (settings.keepAliveAt || 0) > 6 * HOUR) {
      await save({ keepAliveAt: now() });
      // Official cookies refreshed by this visit reach the site through the cookie sync.
      await fetcher(OFFICIAL, { credentials: 'include', redirect: 'follow', signal: AbortSignal.timeout(20000) })
        .then((r) => r.body?.cancel())
        .catch(() => {});
    }
    if (now() - (settings.checkedAt || 0) < HOUR) return status();
    await save({ checkedAt: now() });
    try {
      const replay = await site('/api/replays/sync', settings);
      if (replay.response.ok) await loginNeeded('replay', !!replay.data.loginNeeded);
      settings = await stored();
      if (!settings.token) return status();
      const market = await site('/api/market/sync', settings);
      if (!market.response.ok) return status();
      const { configured, expiresAt, state } = market.data;
      await save({ marketExpiresAt: expiresAt ? expiresAt * 1000 : null });
      const ended = !configured || state === 'expired' || (!!expiresAt && expiresAt * 1000 < now());
      const renew = ended || !expiresAt || expiresAt * 1000 - now() < MARKET_RENEW_BEFORE;
      if (!renew) return status();
      await save({ marketStale: true });
      // Before the end, a try every 6 hours; once the quotes have stopped, every half hour.
      if (now() - (settings.renewAt || 0) < (ended ? HOUR / 2 : 6 * HOUR)) return status();
      const tab = await chrome.tabs.create({ url: MARKET, active: false });
      await save({ renewAt: now(), renewTabId: tab?.id ?? null, marketMessage: '正在后台打开市场以更新 Token…' });
      await chrome.alarms.create('market-renew-check', { delayInMinutes: 2 });
    } catch {
      /* Next round. */
    }
    return status();
  }
  /**
   * Two minutes after a background renewal. Still no fresh token: before the old one ends the page
   * may simply not have renewed yet (tried again later); after its end the market login is gone.
   */
  async function renewalCheck() {
    const settings = await stored();
    await closeRenewal();
    if (!settings.enabled || !settings.token || !settings.marketStale) return status();
    if (settings.marketExpiresAt && settings.marketExpiresAt > now()) {
      await save({ marketMessage: '市场 Token 快到期了，稍后会再自动更新' });
      return status();
    }
    await save({ marketMessage: '后台更新未拿到新的市场 Token，请重新登录市场。' });
    await loginNeeded('market', true);
    return status();
  }
  async function connect() {
    const tabs = await chrome.tabs.query({ url: [`${SITE}/account/*`, `${SITE}/a/*`] });
    const tab = tabs.find((t) => new URL(t.url).origin === SITE);
    if (!tab) {
      await chrome.tabs.create({ url: `${SITE}/account/#replay-session` });
      await save({ message: '请在打开的网站页面登录 admin，然后再次点击连接。' });
      return status();
    }
    try {
      const result = await chrome.tabs.sendMessage(tab.id, { action: 'pair-replay-sync' });
      if (!result || !/^[a-f0-9]{64}$/.test(result.token || '')) {
        await save({ message: result?.error || '请刷新账户页并登录 admin 后重试。' });
        return status();
      }
      await save({
        token: result.token,
        enabled: true,
        attemptAt: 0,
        message: '已连接，正在同步…',
      });
      await chrome.alarms.create('replay-sync', { periodInMinutes: 15 });
      return sync();
    } catch {
      await save({ message: '请刷新账户页并登录 admin 后重试。' });
      return status();
    }
  }
  async function disconnect() {
    await closeRenewal();
    await chrome.storage.local.remove('replaySync');
    await chrome.alarms.clear('replay-sync');
    await chrome.action?.setBadgeText({ text: '' });
    return status();
  }
  return { status, sync, connect, disconnect, syncMarket, maintain, renewalCheck, openLogin };
}
