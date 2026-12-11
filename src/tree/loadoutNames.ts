import type { JsonObject } from './types';

export function loadoutName(weapon: JsonObject, chinese: boolean): string {
  const original = typeof weapon.name === 'string' ? weapon.name : '—';
  return chinese && typeof weapon.name_zh === 'string' ? weapon.name_zh : original;
}

const normalizeSearch = (value: string) =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\-_.]/g, '');

export function matchesLoadout(weapon: JsonObject, query: string): boolean {
  const term = normalizeSearch(query);
  return [loadoutName(weapon, true), loadoutName(weapon, false)].some((name) =>
    normalizeSearch(name).includes(term),
  );
}
