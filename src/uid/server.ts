import { validateApplication, type Application } from './core';
import { accountIdentity, type AccountEnv } from '../accounts/server';

export interface Statement {
  bind(...values: unknown[]): Statement;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface BlacklistDatabase {
  prepare(sql: string): Statement;
}
export type BlacklistEnv = AccountEnv & { DB?: BlacklistDatabase };
type Row = { uid: string; nickname: string; reason: string; evidence: string; updated_at: string };
type OverrideRow = Row & { aliases: string; deleted: number };
const publicRow = (row: Row) => ({
  Uid: row.uid,
  Aliases: [row.nickname],
  Note: row.reason,
  Evidence: JSON.parse(row.evidence) as string[],
  UpdatedAt: row.updated_at,
});
function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Cookie',
    },
  });
}
export async function administrator(request: Request, env: BlacklistEnv) {
  const user = await accountIdentity(request, env);
  return {
    signedIn: !!user,
    canManage: user?.role === 'editor' || user?.role === 'admin',
    canEdit: user?.role === 'admin',
    userId: user ? `account:${user.id}` : null,
  };
}
export async function handleBlacklist(request: Request, env: BlacklistEnv): Promise<Response> {
  const path = new URL(request.url).pathname;
  // Public reads remain available independently of the account service.
  let identity = {
    signedIn: false,
    canManage: false,
    canEdit: false,
    userId: null as string | null,
  };
  if (path === '/api/uid/admin' || ['POST', 'PUT', 'DELETE'].includes(request.method)) {
    try {
      identity = await administrator(request, env);
    } catch {
      return reply({ error: '暂时无法确认账号权限，请稍后重试。' }, 503);
    }
  }
  if (path === '/api/uid/admin') {
    if (request.method !== 'GET') return reply({ error: '不支持此操作。' }, 405);
    return reply({
      signedIn: identity.signedIn,
      canManage: identity.canManage,
      canEdit: identity.canEdit,
    });
  }
  if (path !== '/api/uid/blacklist') return reply({ error: '接口不存在。' }, 404);
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(request.method))
    return reply({ error: '不支持此操作。' }, 405);
  if (request.method !== 'GET') {
    if (!identity.signedIn) return reply({ error: '请先登录网站账号。' }, 401);
    if (!identity.canManage) return reply({ error: '当前账号没有直接添加权限。' }, 403);
    if (request.method !== 'POST' && !identity.canEdit)
      return reply({ error: '只有管理员可以修改或删除黑名单。' }, 403);
    if (request.headers.get('Origin') !== new URL(request.url).origin)
      return reply({ error: '请从本站管理表单提交。' }, 403);
    if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))
      return reply({ error: '提交格式不正确。' }, 415);
  }
  if (!env.DB) return reply({ error: '名单存储暂时不可用，请稍后重试。' }, 503);
  try {
    if (request.method === 'GET') {
      const rows = await env.DB.prepare(
        'SELECT uid, nickname, reason, evidence, updated_at FROM blacklist_players ORDER BY updated_at DESC LIMIT 5000',
      ).all<Row>();
      const overrides = await env.DB.prepare(
        'SELECT uid, nickname, aliases, reason, evidence, updated_at, deleted FROM blacklist_overrides ORDER BY updated_at DESC LIMIT 5000',
      ).all<OverrideRow>();
      const players = new Map<string, ReturnType<typeof publicRow> & { Override?: boolean }>(
        rows.results.map((row) => [row.uid, publicRow(row)]),
      );
      const deletedUids: string[] = [];
      for (const row of overrides.results) {
        if (row.deleted) {
          players.delete(row.uid);
          deletedUids.push(row.uid);
        } else
          players.set(row.uid, {
            ...publicRow(row),
            Aliases: JSON.parse(row.aliases),
            Override: true,
          });
      }
      return reply({ Players: [...players.values()], DeletedUids: deletedUids });
    }
    const body = await request.text();
    if (body.length > 8000) return reply({ error: '提交内容过长。' }, 413);
    if (request.method === 'DELETE') {
      let uid: string;
      try {
        const input = JSON.parse(body);
        if (!input || typeof input.uid !== 'string' || !/^\d{3,20}$/.test(input.uid.trim()))
          throw new Error();
        uid = input.uid.trim();
      } catch {
        return reply({ error: '请填写 3–20 位数字 UID' }, 400);
      }
      // Keep a tombstone so an external feed or offline snapshot cannot resurrect the record.
      await env.DB.prepare(
        'INSERT INTO blacklist_overrides (uid, nickname, aliases, reason, evidence, updated_at, updated_by, deleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET deleted = excluded.deleted, updated_at = excluded.updated_at, updated_by = excluded.updated_by',
      )
        .bind(uid, '', '[]', '', '[]', new Date().toISOString(), identity.userId, 1)
        .run();
      return reply({ deletedUid: uid });
    }
    let form: Application;
    let aliases: string[] | undefined;
    try {
      const input = JSON.parse(body) as Record<string, unknown>;
      if (
        !input ||
        ['uid', 'nickname', 'reason', 'evidence'].some((key) => typeof input[key] !== 'string')
      )
        throw new Error();
      form = {
        uid: (input.uid as string).trim(),
        nickname: (input.nickname as string).trim(),
        reason: (input.reason as string).trim(),
        evidence: (input.evidence as string).trim(),
      };
      if (request.method === 'PUT' && input.aliases !== undefined) {
        if (
          !Array.isArray(input.aliases) ||
          input.aliases.length > 20 ||
          input.aliases.some(
            (alias) => typeof alias !== 'string' || !alias.trim() || alias.length > 128,
          )
        )
          throw new Error();
        aliases = input.aliases as string[];
      }
    } catch {
      return reply({ error: '提交内容格式不正确。' }, 400);
    }
    const invalid = validateApplication(form, 1);
    if (invalid) return reply({ error: invalid }, 400);
    const evidence = JSON.stringify(form.evidence ? form.evidence.split(/\s+/) : []);
    const updatedAt = new Date().toISOString();
    if (request.method === 'PUT') {
      const names = [...new Set([form.nickname, ...(aliases ?? []).map((alias) => alias.trim())])];
      await env.DB.prepare(
        'INSERT INTO blacklist_overrides (uid, nickname, aliases, reason, evidence, updated_at, updated_by, deleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET nickname = excluded.nickname, aliases = excluded.aliases, reason = excluded.reason, evidence = excluded.evidence, updated_at = excluded.updated_at, updated_by = excluded.updated_by, deleted = excluded.deleted',
      )
        .bind(
          form.uid,
          form.nickname,
          JSON.stringify(names),
          form.reason,
          evidence,
          updatedAt,
          identity.userId,
          0,
        )
        .run();
      return reply({
        player: {
          ...publicRow({
            uid: form.uid,
            nickname: form.nickname,
            reason: form.reason,
            evidence,
            updated_at: updatedAt,
          }),
          Aliases: names,
          Override: true,
        },
      });
    }
    const overrides = await env.DB.prepare(
      'SELECT uid, deleted FROM blacklist_overrides WHERE uid = ?',
    )
      .bind(form.uid)
      .all<{ uid: string; deleted: number }>();
    if (overrides.results.length)
      return reply({ error: '该 UID 已有管理记录，请由管理员通过修改操作更新。' }, 409);
    const saved = await env.DB.prepare(
      'INSERT INTO blacklist_players (uid, nickname, reason, evidence, updated_at, added_by) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(uid) DO NOTHING',
    )
      .bind(form.uid, form.nickname, form.reason, evidence, updatedAt, identity.userId)
      .run();
    const rows = await env.DB.prepare(
      'SELECT uid, nickname, reason, evidence, updated_at FROM blacklist_players WHERE uid = ?',
    )
      .bind(form.uid)
      .all<Row>();
    const row = rows.results[0];
    if (!row) throw new Error('Stored row not found');
    if (
      !saved.meta.changes &&
      (row.nickname !== form.nickname || row.reason !== form.reason || row.evidence !== evidence)
    )
      return reply({ error: '网站中已存在该 UID，未覆盖原记录。' }, 409);
    return reply(
      { player: publicRow(row), created: saved.meta.changes > 0 },
      saved.meta.changes ? 201 : 200,
    );
  } catch (failure) {
    console.error('Blacklist storage failed', failure instanceof Error ? failure.name : 'Error');
    return reply({ error: '名单保存或读取失败，请稍后重试。' }, 503);
  }
}
