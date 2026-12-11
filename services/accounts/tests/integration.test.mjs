import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { connectDatabase } from '../db.mjs';
import { createAccountApi } from '../app.mjs';
import { tokenHash } from '../security.mjs';
test(
  'real MySQL registration, protected admin, permission changes, deletion and session revocation',
  { skip: !process.env.MYSQL_PASSWORD || !process.env.BOOTSTRAP_ADMIN_PASSWORD },
  async () => {
    const pool = connectDatabase(),
      api = createAccountApi(pool, process.env.ACCOUNT_API_KEY);
    const username = 'test_' + randomBytes(6).toString('hex'),
      secondUsername = 'test_admin_' + randomBytes(6).toString('hex'),
      password = 'private-test-password-' + randomBytes(16).toString('hex');
    let adminToken;
    const call = (path, method, body = {}, token = '') =>
      api({
        path: '/v1/' + path,
        method,
        body,
        headers: {
          authorization: 'Bearer ' + process.env.ACCOUNT_API_KEY,
          'x-client-ip': 'integration-test',
          'x-session-token': token,
        },
      });
    try {
      const registered = await call('register', 'POST', { username, password, role: 'admin' });
      assert.equal(registered.status, 201);
      assert.equal(registered.data.user.role, 'member');
      const member = registered.data.user,
        memberToken = registered.data.sessionToken;
      const [rows] = await pool.execute('SELECT password_hash FROM wt_users WHERE id = ?', [
        member.id,
      ]);
      assert.ok(rows[0].password_hash.startsWith('scrypt$'));
      assert.notEqual(rows[0].password_hash, password);
      const [sessions] = await pool.execute(
        'SELECT token_hash FROM wt_sessions WHERE user_id = ?',
        [member.id],
      );
      assert.equal(sessions[0].token_hash, tokenHash(memberToken));
      assert.notEqual(sessions[0].token_hash, memberToken);
      assert.equal((await call('register', 'POST', { username, password })).status, 409);
      assert.equal((await call('login', 'POST', { username, password: 'wrong' })).status, 401);
      assert.equal((await call('users', 'GET', {}, memberToken)).status, 403);
      assert.equal((await call(`users/${member.id}`, 'DELETE', {}, memberToken)).status, 403);
      assert.equal(
        (await call(`users/${member.id}/role`, 'PATCH', { role: 'admin' }, memberToken)).status,
        403,
      );
      const admin = await call('login', 'POST', {
        username: 'admin',
        password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
      });
      assert.equal(admin.status, 200);
      adminToken = admin.data.sessionToken;
      assert.equal((await call('users', 'GET', {}, adminToken)).status, 200);
      assert.equal(
        (await call(`users/${admin.data.user.id}/role`, 'PATCH', { role: 'member' }, adminToken))
          .status,
        403,
      );
      assert.equal(
        (await call(`users/${admin.data.user.id}`, 'DELETE', {}, adminToken)).status,
        403,
      );
      const second = await call('register', 'POST', { username: secondUsername, password });
      assert.equal(second.status, 201);
      assert.equal(
        (await call(`users/${second.data.user.id}/role`, 'PATCH', { role: 'admin' }, adminToken))
          .status,
        200,
      );
      const secondToken = second.data.sessionToken;
      for (const role of ['member', 'editor', 'admin'])
        assert.equal(
          (await call(`users/${admin.data.user.id}/role`, 'PATCH', { role }, secondToken)).status,
          403,
        );
      assert.equal(
        (await call(`users/${admin.data.user.id}`, 'DELETE', {}, secondToken)).status,
        403,
      );
      assert.equal(
        (await call(`users/${second.data.user.id}`, 'DELETE', {}, secondToken)).status,
        409,
      );
      assert.equal(
        (await call(`users/${member.id}/role`, 'PATCH', { role: 'editor' }, adminToken)).status,
        200,
      );
      assert.equal((await call('session', 'GET', {}, memberToken)).data.user.role, 'editor');
      assert.equal(
        (await call(`users/${member.id}/role`, 'PATCH', { role: 'member' }, adminToken)).status,
        200,
      );
      assert.equal((await call('session', 'GET', {}, memberToken)).data.user.role, 'member');
      const loggedIn = await call('login', 'POST', { username: username.toUpperCase(), password });
      assert.equal(loggedIn.status, 200);
      assert.equal(
        (
          await call(
            'password',
            'POST',
            { currentPassword: password, password: password + 'new' },
            loggedIn.data.sessionToken,
          )
        ).status,
        200,
      );
      assert.equal((await call('session', 'GET', {}, memberToken)).data.user, null);
      assert.equal((await call('login', 'POST', { username, password })).status, 401);
      const next = await call('login', 'POST', { username, password: password + 'new' });
      assert.equal(next.status, 200);
      const extra = await call('login', 'POST', { username, password: password + 'new' });
      assert.equal(extra.status, 200);
      assert.equal((await call('logout', 'POST', {}, next.data.sessionToken)).status, 200);
      assert.equal((await call('session', 'GET', {}, next.data.sessionToken)).data.user, null);
      assert.equal((await call(`users/${member.id}`, 'DELETE', {}, secondToken)).status, 200);
      assert.equal((await call('session', 'GET', {}, extra.data.sessionToken)).data.user, null);
      assert.equal((await call('users', 'GET', {}, extra.data.sessionToken)).status, 401);
      assert.equal(
        (await call('login', 'POST', { username, password: password + 'new' })).status,
        401,
      );
      const [remaining] = await pool.execute(
        'SELECT COUNT(*) AS n FROM wt_sessions WHERE user_id = ?',
        [member.id],
      );
      assert.equal(remaining[0].n, 0);
      const [audit] = await pool.execute(
        'SELECT actor_id, target_username FROM wt_account_deletion_audit WHERE target_id = ?',
        [member.id],
      );
      assert.equal(audit[0].actor_id, second.data.user.id);
      assert.equal(audit[0].target_username, username);
      assert.equal(
        (await call(`users/${second.data.user.id}`, 'DELETE', {}, adminToken)).status,
        200,
      );
      assert.equal((await call('session', 'GET', {}, secondToken)).data.user, null);
      await pool.execute('DELETE FROM wt_account_deletion_audit WHERE target_id IN (?, ?)', [
        member.id,
        second.data.user.id,
      ]);
      await pool.execute('DELETE FROM wt_role_audit WHERE target_id IN (?, ?)', [
        member.id,
        second.data.user.id,
      ]);
    } finally {
      if (adminToken) await call('logout', 'POST', {}, adminToken);
      await pool.execute('DELETE FROM wt_account_deletion_audit WHERE target_username IN (?, ?)', [
        username,
        secondUsername,
      ]);
      const [rows] = await pool.execute('SELECT id FROM wt_users WHERE username IN (?, ?)', [
        username,
        secondUsername,
      ]);
      for (const row of rows) {
        await pool.execute('DELETE FROM wt_role_audit WHERE target_id = ?', [row.id]);
        await pool.execute('DELETE FROM wt_users WHERE id = ?', [row.id]);
      }
      await pool.end();
    }
  },
);
