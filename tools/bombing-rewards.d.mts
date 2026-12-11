import type { BattleZoneReward } from '../src/tree/customLoadoutTypes';

/** Matches the client's displayed multiplier, including its factor of ten. */
export function calculateBombingReward(profile: BattleZoneReward, damage: number): number | null;
export function maximumBombingReward(profile: BattleZoneReward): number | null;
