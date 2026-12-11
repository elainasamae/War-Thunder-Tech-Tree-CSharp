import type { Mode, Vehicle } from './types';

/** Format only after adding integer ranks; adding rounded BR values gives wrong .3/.7 steps. */
export const rankBattleRating = (rank: number): string => (1 + rank / 3).toFixed(1);
export function battleRatingLabel(vehicle: Vehicle, mode: Mode): string {
  const dynamic = vehicle.dynamic_battle_rating;
  if (!dynamic) return vehicle[`battle_rating_${mode}`] || '—';
  const base = dynamic.base_ranks[mode];
  const max = Math.max(0, ...Object.values(dynamic.modifications));
  if (!Number.isFinite(base) || !max) return vehicle[`battle_rating_${mode}`] || '—';
  return `${rankBattleRating(base)}–${rankBattleRating(base + max)}`;
}
export function modificationBattleRating(vehicle: Vehicle, modId: string, mode: Mode): string | null {
  const dynamic = vehicle.dynamic_battle_rating;
  const extra = dynamic?.modifications[modId];
  const base = dynamic?.base_ranks[mode];
  return extra && base != null ? rankBattleRating(base + extra) : null;
}
