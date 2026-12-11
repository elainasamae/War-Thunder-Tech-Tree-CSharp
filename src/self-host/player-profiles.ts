import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { accountIdentity, type AccountEnv } from '../accounts/server';
import { parseToken, tokenExpiry } from './market';

// Players' public profiles (nickname, title, avatar id, level, squadron) from the backend of the
// official War Thunder companion app. Finding a user id by nickname is open; reading a profile now
// needs a signed-in Gaijin account, so the site admin pastes a token of an account kept for this
// (not the market's). For now only the admin's test reads profiles; nothing is stored or shown to
// the public. The token stays in a 0600 server file and no response contains it.

const API = 'https://companion-app.warthunder.com/call/';
const AGENT = 'WarThunderTechTree/1.0 (+https://wtwiki.pw/player/)';

type Fetcher = typeof fetch;
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

/** A decoded protobuf message: each field number with its values (numbers, strings or messages). */
export type Message = Map<number, (number | string | Message)[]>;
function varint(bytes: Uint8Array, at: number): [number, number] {
  let value = 0,
    shift = 0,
    byte;
  do {
    if (at >= bytes.length || shift > 63) throw new Error('truncated');
    byte = bytes[at++];
    value += (byte & 0x7f) * 2 ** shift;
    shift += 7;
  } while (byte & 0x80);
  return [value, at];
}
/**
 * The profile comes as protobuf without a schema. Length-delimited fields that parse as a message
 * are messages, else text; deeper than `depth` they stay text.
 */
export function decodeMessage(bytes: Uint8Array, depth = 3): Message {
  const out: Message = new Map();
  let at = 0;
  while (at < bytes.length) {
    let key;
    [key, at] = varint(bytes, at);
    const field = Math.floor(key / 8),
      wire = key % 8;
    let value: number | string | Message;
    if (wire === 0) [value, at] = varint(bytes, at);
    else if (wire === 1) {
      value = new DataView(bytes.buffer, bytes.byteOffset + at, 8).getFloat64(0, true);
      at += 8;
    } else if (wire === 5) {
      value = new DataView(bytes.buffer, bytes.byteOffset + at, 4).getFloat32(0, true);
      at += 4;
    } else if (wire === 2) {
      let length;
      [length, at] = varint(bytes, at);
      if (at + length > bytes.length) throw new Error('truncated');
      const part = bytes.subarray(at, at + length);
      at += length;
      const text = new TextDecoder('utf-8', { fatal: false }).decode(part);
      let nested: Message | null = null;
      if (depth > 0 && length && /[\x00-\x08\x0e-\x1f]/.test(text)) {
        try {
          nested = decodeMessage(part, depth - 1);
        } catch {
          nested = null;
        }
      }
      value = nested ?? text;
    } else throw new Error(`wire type ${wire}`);
    if (!field) throw new Error('field 0');
    out.set(field, [...(out.get(field) ?? []), value]);
  }
  return out;
}
const first = (message: Message | undefined, field: number) => message?.get(field)?.[0];
const asText = (value: unknown) => (typeof value === 'string' ? value : null);
const asNumber = (value: unknown) => (typeof value === 'number' ? value : null);

/** The fields of a public profile as the community's decoders read them (field numbers). */
export function readProfile(message: Message) {
  const error = first(message, 1);
  if (typeof error === 'number') return { error: asText(first(message, 2)) ?? `ERROR ${error}` };
  const base = first(message, 1) as Message | undefined;
  const level = first(message, 2) as Message | undefined;
  return {
    nick: asText(first(base, 2)),
    title: asText(first(base, 4)),
    clanId: asNumber(first(base, 5)),
    clanTag: asText(first(base, 6)),
    level: asNumber(first(level, 1)),
    // Which field holds the avatar is not settled: every short value of the base block, for the test.
    baseFields: base ? Object.fromEntries([...base].map(([field, values]) => [field, values.map((v) => (v instanceof Map ? '{…}' : typeof v === 'string' ? v.slice(0, 80) : v))])) : null,
  };
}

export function createPlayerProfiles(options: { tokenFile: string; fetcher?: Fetcher }) {
  const { tokenFile, fetcher = fetch } = options;
  let token: { token: string; updatedAt: string } | null = null;
  try {
    const saved = JSON.parse(readFileSync(tokenFile, 'utf8'));
    if (typeof saved?.token === 'string' && parseToken(saved.token)) token = saved;
  } catch {}
  let lastTest: { at: string; ok: boolean; how: string | null; error: string | null } | null = null;

  async function findUsers(nick: string, signal: AbortSignal) {
    const url = new URL(API);
    url.search = new URLSearchParams({ classname: 'eaw_Contacts', method: 'jzx_findUsersByNickPrefix', count: '20', nick, v: '9' }).toString();
    const response = await fetcher(url, { headers: { 'User-Agent': AGENT }, signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const map = (await response.json()) as Record<string, string>;
    return Object.entries(map ?? {})
      .filter(([id, name]) => /^\d{1,12}$/.test(id) && typeof name === 'string')
      .map(([id, name]) => ({ id, nick: name.slice(0, 64) }));
  }

  /** One profile, trying the token as a parameter and as a bearer header (how the app sends it is undocumented). */
  async function profile(userid: string, signal: AbortSignal) {
    const url = new URL(API);
    url.search = new URLSearchParams({ classname: 'eaw_ProfileBin', method: 'jzx_getPublicProfileBin', bin: 'true', userid, lang: 'zh', v: '7' }).toString();
    const tries: [string, URL, Record<string, string>][] = [
      ['token 参数', new URL(`${url}&token=${encodeURIComponent(token!.token)}`), {}],
      ['Bearer 请求头', url, { Authorization: `Bearer ${token!.token}` }],
    ];
    let last: { how: string; result: ReturnType<typeof readProfile> } | null = null;
    for (const [how, target, headers] of tries) {
      const response = await fetcher(target, { headers: { 'User-Agent': AGENT, ...headers }, signal });
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length > 2_000_000) throw new Error('profile too large');
      let result: ReturnType<typeof readProfile>;
      try {
        result = readProfile(decodeMessage(bytes));
      } catch {
        result = { error: `HTTP ${response.status}，无法解析` };
      }
      last = { how, result };
      if (!('error' in result)) return last;
    }
    return last!;
  }

  const status = () => ({
    configured: !!token,
    updatedAt: token?.updatedAt ?? null,
    expiresAt: token ? tokenExpiry(token.token) : null,
    lastTest,
  });

  return {
    /** GET/POST /api/player-profile/admin: the token and its test, for the fixed admin account only. */
    async admin(request: Request, env: AccountEnv) {
      if (!['GET', 'POST'].includes(request.method)) return reply({ error: '不支持此操作。' }, 405);
      const user = await accountIdentity(request, env).catch(() => null);
      if (!user) return reply({ error: '请先登录。' }, 401);
      if (user.role !== 'admin' || user.username.toLowerCase() !== 'admin')
        return reply({ error: '仅固定管理员 admin 可以管理玩家档案 Token。' }, 403);
      if (request.method === 'GET') return reply(status());
      if (request.headers.get('Origin') !== new URL(request.url).origin) return reply({ error: '请从本站提交。' }, 403);
      let data: { action?: unknown; token?: unknown; nick?: unknown };
      try {
        data = JSON.parse(await request.text());
      } catch {
        return reply({ error: '提交格式不正确。' }, 400);
      }
      if (data?.action === 'clear') {
        token = null;
        lastTest = null;
        rmSync(tokenFile, { force: true });
        return reply(status());
      }
      if (data?.action === 'test') {
        if (!token) return reply({ error: '请先保存 Token。' }, 409);
        const nick = typeof data.nick === 'string' ? data.nick.trim() : '';
        if (!nick || nick.length > 64) return reply({ error: '请输入要测试的玩家昵称。' }, 400);
        const signal = AbortSignal.timeout(20000);
        try {
          const users = await findUsers(nick, signal);
          const match = users.find((u) => u.nick === nick) ?? users.find((u) => u.nick.toLowerCase() === nick.toLowerCase());
          if (!match) {
            lastTest = { at: new Date().toISOString(), ok: false, how: null, error: '没有找到这个昵称' };
            return reply({ ...status(), test: { users: users.slice(0, 5), profile: null } });
          }
          const read = await profile(match.id, signal);
          const ok = !('error' in read.result);
          lastTest = { at: new Date().toISOString(), ok, how: ok ? read.how : null, error: ok ? null : String((read.result as { error: string }).error).slice(0, 120) };
          return reply({ ...status(), test: { user: match, how: read.how, profile: read.result } });
        } catch (error) {
          lastTest = { at: new Date().toISOString(), ok: false, how: null, error: (error as Error).message.slice(0, 120) };
          return reply({ ...status(), error: '测试请求失败，请稍后重试。' }, 502);
        }
      }
      const parsed = typeof data?.token === 'string' ? parseToken(data.token) : null;
      if (!parsed) return reply({ error: 'Token 格式不正确，请复制控制台输出的完整内容。' }, 400);
      const exp = tokenExpiry(parsed);
      if (exp && exp * 1000 < Date.now()) return reply({ error: '这个 Token 已经过期，请重新登录后再复制。' }, 400);
      token = { token: parsed, updatedAt: new Date().toISOString() };
      lastTest = null;
      mkdirSync(dirname(tokenFile), { recursive: true });
      writeFileSync(`${tokenFile}.tmp`, JSON.stringify(token), { mode: 0o600 });
      renameSync(`${tokenFile}.tmp`, tokenFile);
      return reply(status());
    },
  };
}
