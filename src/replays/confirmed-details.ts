import type { BattlePerformance } from './core';
import vehicleNames from '../../Data/vehicle-names-zh.json';

const names: Record<string, string> = vehicleNames.vehicles;

export type ConfirmedDetails = {
  replayId: string;
  userId: string;
  gameVersion: string;
  outcome?: 'victory' | 'defeat';
  outcomeReason?: string;
  sortieVehicles: { id: string; name: string }[];
  sortieVehiclesComplete: boolean;
};
export interface ConfirmedDetailStore {
  get(key: string): ConfirmedDetails | undefined;
  set(key: string, value: ConfirmedDetails): void;
}
// Validate persisted metadata independently; no score, cookie or upstream body is stored.
export function parseConfirmedDetails(value: unknown): ConfirmedDetails | undefined {
  if (!value || typeof value !== 'object') return;
  const d = value as ConfirmedDetails;
  if (
    typeof d.replayId !== 'string' ||
    typeof d.userId !== 'string' ||
    !/^\d{1,20}$/.test(d.replayId) ||
    !/^\d{1,20}$/.test(d.userId) ||
    typeof d.gameVersion !== 'string' ||
    d.gameVersion.length > 32 ||
    (d.outcome !== undefined && !['victory', 'defeat'].includes(d.outcome)) ||
    (d.outcomeReason !== undefined &&
      (typeof d.outcomeReason !== 'string' || d.outcomeReason.length > 1000)) ||
    typeof d.sortieVehiclesComplete !== 'boolean' ||
    !Array.isArray(d.sortieVehicles) ||
    d.sortieVehicles.length > 256 ||
    d.sortieVehicles.some(
      (v) =>
        !v ||
        typeof v.id !== 'string' ||
        !v.id ||
        v.id.length > 256 ||
        typeof v.name !== 'string' ||
        !v.name ||
        v.name.length > 256,
    ) ||
    new Set(d.sortieVehicles.map((v) => v.id)).size !== d.sortieVehicles.length ||
    (!d.outcome && !d.sortieVehicles.length)
  )
    return;
  return {
    replayId: d.replayId,
    userId: d.userId,
    gameVersion: d.gameVersion,
    ...(d.outcome
      ? { outcome: d.outcome, ...(d.outcomeReason ? { outcomeReason: d.outcomeReason } : {}) }
      : {}),
    // Refresh display names in old persisted metadata without changing model IDs.
    sortieVehicles: d.sortieVehicles.map((v) => ({ id: v.id, name: names[v.id] || v.name })),
    sortieVehiclesComplete: d.sortieVehiclesComplete,
  };
}
export function confirmedDetails(value: BattlePerformance): ConfirmedDetails | undefined {
  if (value.status !== 'available') return;
  return parseConfirmedDetails({
    replayId: value.replayId,
    userId: value.userId,
    gameVersion: value.gameVersion,
    outcome: value.outcome === 'victory' || value.outcome === 'defeat' ? value.outcome : undefined,
    outcomeReason: value.outcomeReason,
    sortieVehicles: value.sortieVehicles || [],
    sortieVehiclesComplete: value.sortieVehiclesComplete === true,
  });
}
export function restoreConfirmedDetails(
  value: BattlePerformance,
  prior?: ConfirmedDetails,
): BattlePerformance {
  if (
    value.status !== 'available' ||
    !prior ||
    prior.replayId !== value.replayId ||
    prior.userId !== value.userId ||
    prior.gameVersion !== value.gameVersion
  )
    return value;
  const knownOutcome = value.outcome === 'victory' || value.outcome === 'defeat';
  const vehicles = [
    ...new Map(
      [...prior.sortieVehicles, ...(value.sortieVehicles || [])].map((v) => [v.id, v]),
    ).values(),
  ];
  return {
    ...value,
    ...(knownOutcome || !prior.outcome
      ? {}
      : { outcome: prior.outcome, outcomeReason: prior.outcomeReason }),
    sortieVehicles: vehicles,
    sortieVehiclesComplete:
      (value.sortieVehiclesComplete === true && vehicles.length === value.sortieVehicles?.length) ||
      (prior.sortieVehiclesComplete && vehicles.length === prior.sortieVehicles.length),
  };
}
