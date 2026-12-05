import type { JsonObject } from './types';

export function releaseMachBySlot(weapon: JsonObject): Record<string, number> {
  const raw = weapon.release_limit_by_slot;
  if (!raw || Array.isArray(raw) || typeof raw !== 'object') return {};
  const result: Record<string, number> = {};
  for (const [slot, limit] of Object.entries(raw)) {
    if (!limit || Array.isArray(limit) || typeof limit !== 'object') continue;
    if (typeof limit.mach === 'number' && Number.isFinite(limit.mach) && limit.mach > 0) result[slot] = limit.mach;
  }
  return result;
}

export function releaseSpeedLabel(weapon: JsonObject, slot?: number): string {
  const limits = releaseMachBySlot(weapon);
  const values = Object.values(limits);
  if (slot != null && limits[slot] != null) return `Mach ${limits[slot]}`;
  if (!values.length) return '—';
  if (new Set(values).size === 1) return `Mach ${values[0]}`;
  return slot != null ? '—' : '按挂点查看';
}

export function releaseSpeedDetails(weapon: JsonObject, slot?: number): string {
  if (slot != null) return releaseSpeedLabel(weapon, slot);
  const limits = releaseMachBySlot(weapon);
  const values = Object.values(limits);
  if (!values.length) return '—';
  if (new Set(values).size === 1) return `Mach ${values[0]}`;
  const available = Array.isArray(weapon.available_slots) ? weapon.available_slots : Object.keys(limits);
  const groups = new Map<string, string[]>();
  for (const mount of available) {
    const label = limits[String(mount)] != null ? `Mach ${limits[String(mount)]}` : '—';
    groups.set(label, [...(groups.get(label) ?? []), String(mount)]);
  }
  if (groups.size <= 1) return groups.keys().next().value ?? '—';
  return [...groups].map(([label, mounts]) => `${label}（挂点 ${mounts.join(' / ')}）`).join('；');
}
