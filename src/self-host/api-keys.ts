import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';

// API keys for programs (bots) calling the site's /api/ endpoints. The site's own pages need no key:
// a same-origin browser request is let through. Endpoints with their own sign-in (accounts, nickname
// binding, the replay session admin and the extension sync of replay login and market token) are not affected.
//   Keys file (API_KEYS_FILE): { "keys": [{ "id", "name", "hash": sha256 hex, "created", "disabled"? }] }
//   Mode (API_KEY_MODE): "warn" lets keyless programs through with a notice header; "enforce" refuses
//   them with 401; "off" checks nothing. Keys are managed with tools/api-keys.mjs.

export type ApiKeyMode = 'off' | 'warn' | 'enforce';
type KeyRecord = { id: string; name: string; hash: string; created?: string; disabled?: boolean };

/** Paths with their own sign-in, or used by the browser extension, which keys never gate. */
export const OWN_AUTH = [/^\/api\/accounts\//, /^\/api\/binding$/, /^\/api\/replays\/admin\//, /^\/api\/replays\/sync$/, /^\/api\/market\/sync$/, /^\/api\/uid\/admin$/];

export const hashKey = (key: string) => createHash('sha256').update(key, 'utf8').digest('hex');

/** A request from one of the site's own pages (browsers mark it; scripts can imitate it). */
export function fromSitePage(headers: Headers, origins: string[]) {
  if (headers.get('sec-fetch-site') === 'same-origin') return true;
  const origin = headers.get('origin');
  if (origin && origins.includes(origin)) return true;
  const referer = headers.get('referer');
  return !!referer && origins.some((o) => referer === o || referer.startsWith(`${o}/`));
}

/** The key a program sent: X-API-Key, or Authorization: Bearer <key>. */
export function presentedKey(headers: Headers) {
  const direct = headers.get('x-api-key');
  if (direct) return direct.trim();
  const auth = headers.get('authorization');
  const bearer = auth?.match(/^Bearer\s+(\S+)$/i);
  return bearer ? bearer[1] : null;
}

export function createApiKeyGate(options: { file: string; mode: ApiKeyMode; origins: string[] }) {
  let cache: { mtime: number; keys: KeyRecord[] } | undefined;
  const keys = () => {
    try {
      const mtime = statSync(options.file).mtimeMs;
      if (cache?.mtime !== mtime) {
        const data = JSON.parse(readFileSync(options.file, 'utf8')) as { keys?: KeyRecord[] };
        cache = { mtime, keys: (data.keys ?? []).filter((k) => /^[0-9a-f]{64}$/.test(k.hash) && !k.disabled) };
      }
      return cache.keys;
    } catch {
      return [];
    }
  };
  const match = (key: string) => {
    const hash = Buffer.from(hashKey(key), 'hex');
    return keys().find((k) => {
      const stored = Buffer.from(k.hash, 'hex');
      return stored.length === hash.length && timingSafeEqual(stored, hash);
    });
  };
  /**
   * null: let the request through (add `notice` to the response headers when given); a Response:
   * refuse it. Program API keys are stripped; endpoints with their own sign-in retain Authorization.
   */
  return (path: string, headers: Headers): { refuse?: Response; notice?: Record<string, string>; client?: string } => {
    const key = presentedKey(headers);
    headers.delete('x-api-key');
    // The extension's Bearer token belongs to ReplaySession, not the program API key gateway.
    if (OWN_AUTH.some((r) => r.test(path))) return {};
    if (key) headers.delete('authorization');
    if (options.mode === 'off' || !path.startsWith('/api/')) return {};
    if (key) {
      const found = match(key);
      if (found) return { client: found.id };
      return {
        refuse: new Response(JSON.stringify({ code: 'API_KEY_INVALID', error: 'API 密钥无效或已停用。' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        }),
      };
    }
    if (fromSitePage(headers, options.origins)) return {};
    if (options.mode === 'warn')
      return { notice: { 'X-API-Key-Notice': 'API keys will be required; request one from the site maintainer.' } };
    return {
      refuse: new Response(
        JSON.stringify({ code: 'API_KEY_REQUIRED', error: '需要 API 密钥：请在请求头 X-API-Key 中提供，密钥向网站维护者申请。' }),
        { status: 401, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } },
      ),
    };
  };
}
