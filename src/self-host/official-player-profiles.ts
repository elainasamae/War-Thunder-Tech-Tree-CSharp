import type { CardPlayer } from '../replays/card';

// Read only the public identity block verified on warthunder.com/zh/community/userinfo/.
// No account token, browser cookie, companion API or private profile fields are used.
export type OfficialPlayerProfile = {
  nickname: string;
  avatarUrl: string | null;
  level: number | null;
  squadron: { tag: string; name: string | null; url: string } | null;
  sourceUrl: string;
  fetchedAt: string;
};
const ORIGIN = 'https://warthunder.com';
const MAX_BYTES = 1_000_000;
const validNick = (nick: string) => !!nick && nick.length <= 64 && !/[\u0000-\u001f\u007f]/.test(nick);
export function officialProfileUrl(nickname: string) {
  return `${ORIGIN}/zh/community/userinfo/?${new URLSearchParams({ nick: nickname })}`;
}
const entities: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
function decode(text: string) {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (all, key: string) => {
    if (!key.startsWith('#')) return entities[key.toLowerCase()] ?? all;
    const value = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return Number.isSafeInteger(value) && value > 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff)
      ? String.fromCodePoint(value) : all;
  });
}
const text = (html: string) => decode(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, '')).trim();
const attr = (html: string, name: string) => {
  const match = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(["'])([\\s\\S]*?)\\1`, 'i').exec(html);
  return match ? decode(match[2]) : null;
};
function blocks(html: string, tag: string, className: string) {
  return [...html.matchAll(new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)<\\/${tag}>`, 'gi'))]
    .filter((m) => attr(m[1], 'class')?.split(/\s+/).includes(className)).map((m) => m[2]);
}

/** Fail closed on a challenge, changed markup or a different account, including case-only names. */
export function parseOfficialPlayerProfile(html: string, nickname: string, fetchedAt = new Date().toISOString()): OfficialPlayerProfile | null {
  if (!validNick(nickname) || html.length > MAX_BYTES || /cf-chl-|challenge-platform|CFcontent-token/i.test(html)) return null;
  const safe = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const data = blocks(safe, 'ul', 'user-profile__data-list');
  if (data.length !== 1) return null;
  const names = blocks(data[0], 'li', 'user-profile__data-nick');
  if (names.length !== 1 || text(names[0]) !== nickname) return null;
  const imageBlock = safe.match(/<div\b[^>]*class=["']user-profile__ava["'][^>]*>([\s\S]*?)<\/div>/i)?.[1];
  const image = imageBlock?.match(/<img\b([^>]*)>/i)?.[1];
  const source = image ? attr(image, 'src') : null;
  let avatarUrl: string | null = null;
  if (source && attr(image!, 'alt') === nickname) {
    try {
      const url = new URL(source, ORIGIN);
      if (url.origin === 'https://avatars.warthunder.com' && !url.username && !url.password && /^\/img\/[a-z0-9_-]+\.(png|webp|jpe?g)$/i.test(url.pathname) && !url.search && !url.hash)
        avatarUrl = url.href;
    } catch {}
  }
  let level: number | null = null;
  for (const item of blocks(data[0], 'li', 'user-profile__data-item')) {
    const match = /^等级\s+(\d{1,3})$/.exec(text(item));
    if (match && Number(match[1]) >= 1 && Number(match[1]) <= 100) level = Number(match[1]);
  }
  const clans = blocks(data[0], 'li', 'user-profile__data-clan');
  let squadron: OfficialPlayerProfile['squadron'] = null;
  if (clans.length) {
    if (clans.length !== 1) return null;
    const anchor = clans[0].match(/<a\b([^>]*)>([\s\S]*?)<\/a>/i);
    if (!anchor) return null;
    const href = attr(anchor[1], 'href'), tag = text(anchor[2]);
    if (!href || !tag || tag.length > 64) return null;
    try {
      const url = new URL(href, ORIGIN);
      if (url.origin !== ORIGIN || url.username || url.password || url.search || url.hash || !/^\/zh\/community\/claninfo\/[^/]+\/?$/.test(url.pathname)) return null;
      const name = decodeURIComponent(url.pathname.replace(/^\/zh\/community\/claninfo\//, '').replace(/\/$/, '')).trim();
      if (!name || name.length > 200 || /[\u0000-\u001f\u007f]/.test(name)) return null;
      squadron = { tag, name, url: url.href };
    } catch { return null; }
  }
  // The page carries no stable UID. It must never assert ownership or replace a battle-derived ID.
  return { nickname, avatarUrl, level, squadron, sourceUrl: officialProfileUrl(nickname), fetchedAt };
}

export function createOfficialPlayerProfiles(options: { fetcher?: typeof fetch; now?: () => number; timeoutMs?: number } = {}) {
  const { fetcher = fetch, now = Date.now, timeoutMs = 8000 } = options;
  const cache = new Map<string, { until: number; value: OfficialPlayerProfile | null }>();
  const pending = new Map<string, Promise<OfficialPlayerProfile | null>>();
  async function retrieve(nickname: string): Promise<OfficialPlayerProfile | null> {
    try {
      const response = await fetcher(officialProfileUrl(nickname), {
        headers: { Accept: 'text/html', 'User-Agent': 'WTWIKI/1.0 (+https://wtwiki.pw/player/)' },
        credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok || !/^text\/html(?:;|$)/i.test(response.headers.get('Content-Type') ?? '') || Number(response.headers.get('Content-Length')) > MAX_BYTES) {
        await response.body?.cancel();
        return null;
      }
      const reader = response.body?.getReader();
      if (!reader) return null;
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > MAX_BYTES) return null;
          chunks.push(part.value);
        }
      } finally { await reader.cancel(); }
      return parseOfficialPlayerProfile(Buffer.concat(chunks).toString('utf8'), nickname, new Date(now()).toISOString());
    } catch { return null; }
  }
  async function lookup(nickname: string): Promise<OfficialPlayerProfile | null> {
    if (!validNick(nickname)) return null;
    const saved = cache.get(nickname);
    if (saved && saved.until > now()) return saved.value;
    const active = pending.get(nickname);
    if (active) return active;
    // Bound requests and memory. A failure is cached briefly, never treated as nonexistence.
    if (pending.size >= 4) return null;
    const work = retrieve(nickname).then((value) => {
      cache.delete(nickname);
      if (cache.size >= 1000) cache.delete(cache.keys().next().value!);
      cache.set(nickname, { value, until: now() + (value ? 3600_000 : 120_000) });
      return value;
    }).finally(() => pending.delete(nickname));
    pending.set(nickname, work);
    return work;
  }
  const reply = (body: unknown, status: number) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  return {
    lookup,
    async handler(request: Request) {
      if (request.method !== 'GET') return reply({ error: '仅支持 GET 请求。' }, 405);
      const nickname = new URL(request.url).searchParams.get('nickname')?.trim() ?? '';
      if (!validNick(nickname)) return reply({ error: '请输入完整玩家昵称（最多 64 个字符）。' }, 400);
      const profile = await lookup(nickname);
      return profile ? reply({ status: 'available', profile }, 200)
        : reply({ status: 'unavailable', profile: null, error: '官网公开资料暂不可用，请稍后重试或前往官网查看。' }, 503);
    },
    /** Non-streaming battle cards gain current profile fields. Streaming UI loads the separate endpoint. */
    async enrich(response: Response) {
      if (!response.ok || !response.headers.get('Content-Type')?.startsWith('application/json')) return response;
      const body = await response.clone().json().catch(() => null) as { player?: CardPlayer } | null;
      if (!body?.player?.nickname) return response;
      // Optional decoration must not hold up battle cards behind an upstream challenge.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const profile = await Promise.race([lookup(body.player.nickname), new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 1200); })]);
      if (timer) clearTimeout(timer);
      if (!profile) return response;
      const prior = body.player.squadron;
      Object.assign(body.player, {
        avatarUrl: profile.avatarUrl, level: profile.level, profileUrl: profile.sourceUrl, profileFetchedAt: profile.fetchedAt,
        // Current affiliation is separate from each historical battle's clanTag.
        squadron: profile.squadron ? {
          ...(prior?.tag === profile.squadron.tag ? prior : {}), ...profile.squadron,
        } : null,
      });
      const headers = new Headers(response.headers);
      headers.delete('Content-Length');
      return new Response(JSON.stringify(body), { status: response.status, headers });
    },
  };
}
