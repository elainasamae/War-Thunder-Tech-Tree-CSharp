import type { BattlePerformance, Replay, VehicleBattleStats } from './core';
import { parseVehicleStats } from './vehicle-statistics';

type Available = Extract<BattlePerformance, { status: 'available' }>;
/** One battle kept by the site: the list row and the validated scoreboard (with kill classes). */
export type StoredBattle = { item: Replay; performance: Available };
export type HistoryBattle = Available & { startTime: number; mission: string; mode: string; vehicleType: string };
export type BattleHistory = { nickname: string; total: number; since: number | null; battles: HistoryBattle[] };
/**
 * Long-term store. The official archive keeps about two weeks, so every battle the site reads is
 * kept and later queries reuse it; statistics then cover every battle the site has ever seen.
 */
export interface BattleHistoryStore {
  find(nickname: string, replayId: string): Promise<StoredBattle | undefined>;
  save(nickname: string, item: Replay, performance: BattlePerformance, complete: boolean): Promise<void>;
  saveVehicleStats(nickname: string, replayId: string, stats: VehicleBattleStats): Promise<void>;
  history(nickname: string): Promise<BattleHistory>;
  /** Nicknames with battles stored or updated since `since` (ms), newest first; seeds the scheduled sync. */
  recentNicknames?(since: number, limit: number): Promise<{ nickname: string; seenAt: number }[]>;
}

/** A scoreboard whose slower details all arrived; only these replace upstream reads. */
export function detailsComplete(value: BattlePerformance) {
  return value.status === 'available' && !value.detailsPending && value.outcome !== 'unknown' &&
    value.sortieVehiclesComplete !== false && value.roomBattleRating != null;
}
const isId = (value: unknown) => typeof value === 'string' && /^\d{1,20}$/.test(value);
const isCount = (value: unknown) => value === null || value === undefined || (Number.isSafeInteger(value) && (value as number) >= 0);
/** Validates a row read back from storage; anything malformed is dropped, never trusted. */
export function parseStoredBattle(item: unknown, performance: unknown, vehicleStats: unknown): StoredBattle | undefined {
  const i = item as Replay, p = performance as Available;
  if (!i || typeof i !== 'object' || !isId(i.id) || !Number.isFinite(i.startTime) || typeof i.mission !== 'string') return;
  if (!p || typeof p !== 'object' || p.status !== 'available' || p.replayId !== i.id || !isId(p.userId)) return;
  if (!['kills', 'airKills', 'groundKills', 'navalKills', 'aiKills', 'assists', 'deaths', 'score'].every((k) => isCount((p as Record<string, unknown>)[k]))) return;
  if (p.sortieVehicles !== undefined && (!Array.isArray(p.sortieVehicles) || p.sortieVehicles.length > 256)) return;
  const stats = vehicleStats == null ? undefined : parseVehicleStats(vehicleStats);
  // A PR is worked out per send (server.ts), never kept.
  const { vehicleStats: _ignored, pr: _pr, ...rest } = p;
  void _ignored;
  return { item: i, performance: { ...rest, ...(stats ? { vehicleStats: stats } : {}) } };
}
