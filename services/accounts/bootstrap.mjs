import { randomUUID } from 'node:crypto';
import { connectDatabase } from './db.mjs';
import { hashPassword, credentials } from './security.mjs';
// Run privately on the server. Never make the first public registration an administrator.
const login = credentials({
  username: process.env.BOOTSTRAP_ADMIN_USERNAME || 'admin',
  password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
});
const pool = connectDatabase();
try {
  const [existing] = await pool.execute('SELECT id FROM wt_users WHERE username = ?', [
    login.username,
  ]);
  if (existing.length) throw new Error('Account already exists; bootstrap will not overwrite it.');
  await pool.execute(
    'INSERT INTO wt_users (id, username, password_hash, role) VALUES (?, ?, ?, ?)',
    [randomUUID(), login.username, await hashPassword(login.password), 'admin'],
  );
  console.log('Initial administrator created.');
} finally {
  await pool.end();
}
