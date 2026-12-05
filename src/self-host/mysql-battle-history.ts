import { parseStoredBattle, type BattleHistory, type BattleHistoryStore } from '../replays/battle-history';
type Pool = { execute(sql: string, values: unknown[]): Promise<[unknown, unknown]> };
type Row = { item: unknown; performance: unknown; vehicle_stats: unknown };
const json = (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : value);
const HISTORY_LIMIT = 5000;

// replay_battles (services/accounts/battle-history-schema.sql). A missing table only disables
// long-term statistics; replay queries keep working from the official archive.
export function mysqlBattleHistory(pool: Pool): BattleHistoryStore {
  let warned = false;
  const guard = async <T>(work: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await work();
    } catch (error) {
      if (!warned) {
        warned = true;
        console.error('battle history unavailable:', (error as Error).message);
      }
      return fallback;
    }
  };
  return {
    find: (nickname, replayId) => guard(async () => {
      const [rows] = await pool.execute(
        'SELECT item, performance, vehicle_stats FROM replay_battles WHERE nickname_lower = ? AND replay_id = ? AND details_complete = 1 LIMIT 1',
        [nickname.toLowerCase(), replayId],
      );
      const row = (rows as Row[])[0];
      return row ? parseStoredBattle(json(row.item), json(row.performance), json(row.vehicle_stats)) : undefined;
    }, undefined),
    save: (nickname, item, performance, complete) => guard(async () => {
      if (performance.status !== 'available') return;
      const { vehicleStats: _stats, ...scoreboard } = performance;
      void _stats;
      // A partial read never replaces a complete one already stored.
      await pool.execute(
        `INSERT INTO replay_battles (user_id, replay_id, nickname, nickname_lower, start_time, item, performance, details_complete)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE nickname = VALUES(nickname), nickname_lower = VALUES(nickname_lower),
           item = IF(VALUES(details_complete) >= details_complete, VALUES(item), item),
           performance = IF(VALUES(details_complete) >= details_complete, VALUES(performance), performance),
           details_complete = GREATEST(details_complete, VALUES(details_complete))`,
        [performance.userId, performance.replayId, nickname, nickname.toLowerCase(), Math.max(0, Math.floor(item.startTime)),
          JSON.stringify(item), JSON.stringify(scoreboard), complete ? 1 : 0],
      );
    }, undefined),
    saveVehicleStats: (nickname, replayId, stats) => guard(async () => {
      // A complete read also replaces complete statistics stored before the kill targets and hits were kept.
      await pool.execute(
        `UPDATE replay_battles SET vehicle_stats = ?, stats_complete = ? WHERE nickname_lower = ? AND replay_id = ?
           AND (stats_complete = 0 OR (? = 1 AND NOT JSON_CONTAINS_PATH(vehicle_stats, 'one', '$.vehicles[0].severes')))`,
        [JSON.stringify(stats), stats.complete ? 1 : 0, nickname.toLowerCase(), replayId, stats.complete && stats.vehicles.some((v) => v.severes) ? 1 : 0],
      );
    }, undefined),
    history: (nickname) => guard(async (): Promise<BattleHistory> => {
      // Battles are keyed by UID, so a player's battles under earlier names are included too.
      const [ids] = await pool.execute('SELECT DISTINCT user_id FROM replay_battles WHERE nickname_lower = ? LIMIT 8', [nickname.toLowerCase()]);
      const users = (ids as { user_id: string }[]).map((r) => r.user_id);
      if (!users.length) return { nickname, total: 0, since: null, battles: [] };
      const marks = users.map(() => '?').join(',');
      const [rows] = await pool.execute(
        `SELECT item, performance, vehicle_stats FROM replay_battles WHERE user_id IN (${marks}) ORDER BY start_time DESC LIMIT ${HISTORY_LIMIT}`,
        users,
      );
      const battles = (rows as Row[]).flatMap((row) => {
        const stored = parseStoredBattle(json(row.item), json(row.performance), json(row.vehicle_stats));
        if (!stored) return [];
        const { item, performance } = stored;
        return [{ ...performance, startTime: item.startTime, mission: item.mission, mode: item.mode, vehicleType: item.vehicleType }];
      });
      return { nickname, total: battles.length, since: battles.length ? Math.min(...battles.map((b) => b.startTime)) : null, battles };
    }, { nickname, total: 0, since: null, battles: [] }),
    recentNicknames: (since, limit) => guard(async () => {
      const [rows] = await pool.execute(
        `SELECT MAX(nickname) AS nickname, UNIX_TIMESTAMP(MAX(updated_at)) AS seen FROM replay_battles
         WHERE updated_at >= FROM_UNIXTIME(?) GROUP BY nickname_lower ORDER BY seen DESC LIMIT ${Math.max(1, Math.floor(limit))}`,
        [Math.floor(since / 1000)],
      );
      return (rows as { nickname: string; seen: unknown }[]).map((row) => ({
        nickname: row.nickname,
        seenAt: Math.floor(Number(row.seen) * 1000),
      }));
    }, []),
  };
}
