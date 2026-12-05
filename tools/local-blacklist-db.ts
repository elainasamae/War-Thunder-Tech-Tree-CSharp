import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import type { BlacklistDatabase, Statement } from '../src/uid/server';

let database: BlacklistDatabase | undefined;
export function localBlacklistDatabase(): BlacklistDatabase {
  if (database) return database;
  mkdirSync('artifacts/uid', { recursive: true });
  const sqlite = new DatabaseSync('artifacts/uid/blacklist.sqlite');
  sqlite.exec('CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY)');
  // Preview applies the tracked migrations to its ignored local database only.
  for (const name of readdirSync('db/migrations')
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    if (sqlite.prepare('SELECT name FROM local_migrations WHERE name = ?').get(name)) continue;
    sqlite.exec(readFileSync(`db/migrations/${name}`, 'utf8'));
    sqlite.prepare('INSERT INTO local_migrations (name) VALUES (?)').run(name);
  }
  database = {
    prepare(sql: string) {
      const query = sqlite.prepare(sql);
      let args: (string | number | null)[] = [];
      const statement: Statement = {
        bind(...values) {
          args = values as (string | number | null)[];
          return statement;
        },
        async all<T>() {
          return { results: query.all(...args) as T[] };
        },
        async run() {
          const result = query.run(...args);
          return { meta: { changes: Number(result.changes) } };
        },
      };
      return statement;
    },
  };
  return database;
}
