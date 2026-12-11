import type { BlacklistDatabase, Statement } from '../uid/server';
type Pool = { execute(sql: string, values: unknown[]): Promise<[unknown, unknown]> };
export function mysqlBlacklistDatabase(pool: Pool): BlacklistDatabase {
  return {
    prepare(sql) {
      if (!/^(SELECT|INSERT INTO) .*blacklist_(players|overrides)\b/.test(sql))
        throw new Error('Unsupported blacklist query');
      // INSERT IGNORE reports zero affected rows for duplicate primary keys.
      const translated = sql
        .replace(/^INSERT INTO blacklist_players /, 'INSERT IGNORE INTO blacklist_players ')
        .replace(
          /ON CONFLICT\(uid\) DO UPDATE SET (.*)$/,
          (_match, assignments: string) =>
            'ON DUPLICATE KEY UPDATE ' + assignments.replace(/excluded\.(\w+)/g, 'VALUES($1)'),
        )
        .replace(' ON CONFLICT(uid) DO NOTHING', '');
      let values: unknown[] = [];
      const statement: Statement = {
        bind(...input) {
          values = input;
          return statement;
        },
        async all<T>() {
          const [rows] = await pool.execute(translated, values);
          return { results: rows as T[] };
        },
        async run() {
          const [result] = await pool.execute(translated, values);
          return { meta: { changes: (result as { affectedRows: number }).affectedRows } };
        },
      };
      return statement;
    },
  };
}
