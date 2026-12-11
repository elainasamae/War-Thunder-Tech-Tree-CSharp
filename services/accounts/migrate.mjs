import { readFile } from 'node:fs/promises';
import { connectDatabase } from './db.mjs';
const pool = connectDatabase();
try {
  const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  for (const statement of sql
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean))
    await pool.query(statement);
  console.log('Account tables ready.');
} finally {
  await pool.end();
}
