import { randomUUID } from 'node:crypto';
import {
  ApiError,
  credentials,
  hashPassword,
  verifyPassword,
  sessionToken,
  tokenHash,
  equalSecret,
  authorizeRoleChange,
  authorizeUserDeletion,
  isProtectedAdmin,
} from './security.mjs';

export function createAccountApi(pool, serviceKey) {
  if (!serviceKey || serviceKey.length < 32) throw new Error('ACCOUNT_API_KEY must be configured.');
  const limits = new Map();
  const dummyHash = hashPassword(sessionToken());
  const publicUser = (u) => ({
    id: u.id,
    username: u.username,
    role: u.role,
    createdAt: u.created_at,
    protected: isProtectedAdmin(u),
  });
  function rateLimit(ip, action, maximum) {
    const key = `${ip.slice(0, 128)}:${action}`,
      now = Date.now();
    let entry = limits.get(key);
    if (!entry || entry.until < now) {
      entry = { until: now + 15 * 60_000, n: 0 };
      limits.set(key, entry);
    }
    if (limits.size > 5000) for (const [k, v] of limits) if (v.until < now) limits.delete(k);
    if (++entry.n > maximum) throw new ApiError(429, '操作过于频繁，请稍后重试。');
  }
  async function current(token, executor = pool) {
    if (!/^[a-f0-9]{64}$/.test(token || '')) return null;
    const [rows] = await executor.execute(
      'SELECT u.id, u.username, u.role, u.created_at FROM wt_sessions s JOIN wt_users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP(3)',
      [tokenHash(token)],
    );
    return rows[0] || null;
  }
  async function session(user, expectedHash) {
    const token = sessionToken();
    const tx = await pool.getConnection();
    try {
      await tx.beginTransaction();
      const [rows] = await tx.execute(
        'SELECT id, username, password_hash, role, created_at FROM wt_users WHERE id = ? FOR UPDATE',
        [user.id],
      );
      if (!rows[0] || (expectedHash && rows[0].password_hash !== expectedHash))
        throw new ApiError(401, '密码已更改，请重新登录。');
      await tx.execute(
        'INSERT INTO wt_sessions (token_hash, user_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 7 DAY))',
        [tokenHash(token), user.id],
      );
      await tx.commit();
      return { user: publicUser(rows[0]), sessionToken: token };
    } catch (error) {
      await tx.rollback();
      throw error;
    } finally {
      tx.release();
    }
  }
  return async function api({ method, path, query = new URLSearchParams(), headers, body }) {
    try {
      if (!equalSecret(headers.authorization, `Bearer ${serviceKey}`))
        throw new ApiError(401, '未授权的服务请求。');
      if (method === 'GET' && path === '/v1/health') {
        await pool.query('SELECT 1');
        return { status: 200, data: { ready: true } };
      }
      if (method === 'POST' && ['/v1/register', '/v1/login'].includes(path)) {
        const registering = path === '/v1/register';
        rateLimit(headers['x-client-ip'] || 'unknown', path, registering ? 8 : 30);
        const { username, password } = credentials(body, registering);
        if (registering) {
          const user = {
            id: randomUUID(),
            username,
            role: 'member',
            created_at: new Date().toISOString(),
          };
          try {
            await pool.execute(
              'INSERT INTO wt_users (id, username, password_hash, role) VALUES (?, ?, ?, ?)',
              [user.id, username, await hashPassword(password), 'member'],
            );
          } catch (failure) {
            if (failure.code === 'ER_DUP_ENTRY') throw new ApiError(409, '该用户名已被注册。');
            throw failure;
          }
          return { status: 201, data: await session(user) };
        }
        const [rows] = await pool.execute(
          'SELECT id, username, password_hash, role, created_at FROM wt_users WHERE username = ?',
          [username],
        );
        const user = rows[0];
        if (!(await verifyPassword(password, user?.password_hash || (await dummyHash))) || !user)
          throw new ApiError(401, '用户名或密码不正确。');
        return { status: 200, data: await session(user, user.password_hash) };
      }
      const token = headers['x-session-token'];
      if (method === 'GET' && path === '/v1/session') {
        const user = await current(token);
        return { status: 200, data: { user: user ? publicUser(user) : null } };
      }
      if (method === 'POST' && path === '/v1/logout') {
        if (/^[a-f0-9]{64}$/.test(token || ''))
          await pool.execute('DELETE FROM wt_sessions WHERE token_hash = ?', [tokenHash(token)]);
        return { status: 200, data: { ok: true } };
      }
      const actor = await current(token);
      if (!actor) throw new ApiError(401, '请先登录账号。');
      if (method === 'POST' && path === '/v1/password') {
        const { password } = credentials(
          { username: actor.username, password: body?.password },
          true,
        );
        if (typeof body?.currentPassword !== 'string' || body.currentPassword.length > 128)
          throw new ApiError(400, '请输入当前密码。');
        const nextHash = await hashPassword(password);
        const tx = await pool.getConnection();
        try {
          await tx.beginTransaction();
          const [rows] = await tx.execute(
            'SELECT password_hash FROM wt_users WHERE id = ? FOR UPDATE',
            [actor.id],
          );
          if (!rows[0] || !(await verifyPassword(body.currentPassword, rows[0].password_hash)))
            throw new ApiError(401, '当前密码不正确。');
          await tx.execute('UPDATE wt_users SET password_hash = ? WHERE id = ?', [
            nextHash,
            actor.id,
          ]);
          await tx.execute('DELETE FROM wt_sessions WHERE user_id = ?', [actor.id]);
          await tx.commit();
        } catch (error) {
          await tx.rollback();
          throw error;
        } finally {
          tx.release();
        }
        return { status: 200, data: { ok: true } };
      }
      if (actor.role !== 'admin') throw new ApiError(403, '只有管理员可以管理用户。');
      if (method === 'GET' && path === '/v1/users') {
        const search = (query.get('q') || '').trim().toLowerCase().slice(0, 32);
        // Username is restricted to ASCII letters, digits and underscore. Escape LIKE wildcards.
        const pattern = `%${search.replace(/[!%_]/g, '!$&')}%`;
        const page = Math.max(1, Math.min(100000, Math.floor(Number(query.get('page'))) || 1));
        const [counts] = await pool.execute(
          "SELECT COUNT(*) AS n FROM wt_users WHERE username LIKE ? ESCAPE '!'",
          [pattern],
        );
        const [users] = await pool.execute(
          "SELECT id, username, role, created_at FROM wt_users WHERE username LIKE ? ESCAPE '!' ORDER BY created_at DESC, id LIMIT 30 OFFSET ?",
          [pattern, (page - 1) * 30],
        );
        return { status: 200, data: { users: users.map(publicUser), total: counts[0].n, page } };
      }
      const match = path.match(/^\/v1\/users\/([a-f0-9-]{36})\/role$/);
      if (method === 'PATCH' && match) {
        const tx = await pool.getConnection();
        try {
          await tx.beginTransaction();
          // Serialize role changes, recheck the actor, and keep the last administrator.
          const [admins] = await tx.execute(
            "SELECT id FROM wt_users WHERE role = 'admin' ORDER BY id FOR UPDATE",
          );
          const [rows] = await tx.execute(
            'SELECT id, username, role, created_at FROM wt_users WHERE id IN (?, ?) ORDER BY id FOR UPDATE',
            [actor.id, match[1]],
          );
          const checkedActor = rows.find((row) => row.id === actor.id),
            target = rows.find((row) => row.id === match[1]);
          authorizeRoleChange(checkedActor, target, body?.role, admins.length);
          if (!(await current(token, tx))) throw new ApiError(401, '登录已失效。');
          if (target.role !== body.role) {
            await tx.execute('UPDATE wt_users SET role = ? WHERE id = ?', [body.role, target.id]);
            await tx.execute(
              'INSERT INTO wt_role_audit (actor_id, target_id, previous_role, next_role) VALUES (?, ?, ?, ?)',
              [actor.id, target.id, target.role, body.role],
            );
          }
          await tx.commit();
          return { status: 200, data: { user: publicUser({ ...target, role: body.role }) } };
        } catch (error) {
          await tx.rollback();
          throw error;
        } finally {
          tx.release();
        }
      }
      const deleteMatch = path.match(/^\/v1\/users\/([a-f0-9-]{36})$/);
      if (method === 'DELETE' && deleteMatch) {
        const tx = await pool.getConnection();
        try {
          await tx.beginTransaction();
          // Use the same lock order as role changes and recheck privileges inside the transaction.
          const [admins] = await tx.execute(
            "SELECT id FROM wt_users WHERE role = 'admin' ORDER BY id FOR UPDATE",
          );
          const [rows] = await tx.execute(
            'SELECT id, username, role, created_at FROM wt_users WHERE id IN (?, ?) ORDER BY id FOR UPDATE',
            [actor.id, deleteMatch[1]],
          );
          const checkedActor = rows.find((row) => row.id === actor.id),
            target = rows.find((row) => row.id === deleteMatch[1]);
          authorizeUserDeletion(checkedActor, target, admins.length);
          if (!(await current(token, tx))) throw new ApiError(401, '登录已失效。');
          await tx.execute(
            'INSERT INTO wt_account_deletion_audit (actor_id, actor_username, target_id, target_username, target_role) VALUES (?, ?, ?, ?, ?)',
            [checkedActor.id, checkedActor.username, target.id, target.username, target.role],
          );
          // The foreign key removes every target session. Public blacklist entries remain intact.
          await tx.execute('DELETE FROM wt_users WHERE id = ?', [target.id]);
          await tx.commit();
          return { status: 200, data: { ok: true } };
        } catch (error) {
          await tx.rollback();
          throw error;
        } finally {
          tx.release();
        }
      }
      throw new ApiError(404, '接口不存在。');
    } catch (failure) {
      if (failure instanceof ApiError)
        return { status: failure.status, data: { error: failure.message } };
      console.error('Account operation failed', failure?.code || failure?.name || 'Error');
      return { status: 503, data: { error: '账号服务暂时不可用，请稍后重试。' } };
    }
  };
}
