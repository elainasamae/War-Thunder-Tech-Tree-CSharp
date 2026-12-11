import type { Json, JsonObject } from './types';

export function modificationStoreRows(value: Json | undefined): [string,string][] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const rows: [string,string][] = [];
  for (const [field,label] of [['options','挂载选项'],['presets','预设包含']]) {
    const choices = value[field];
    if (Array.isArray(choices)) {
      for (const name of choices) if (typeof name === 'string' && name) rows.push([label,name]);
    }
  }
  return rows;
}

export function modificationAmmunitionRows(value: Json | undefined): [string,string][] {
  const rows: [string,string][] = [];
  if (!Array.isArray(value)) return rows;
  const isObject = (v: Json): v is JsonObject => v !== null && typeof v === 'object' && !Array.isArray(v);
  for (const gun of value) {
    if (!isObject(gun) || typeof gun.weapon !== 'string' || !Array.isArray(gun.belts)) continue;
    const belts: [string,string][] = [];
    for (const belt of gun.belts) {
      if (!isObject(belt) || typeof belt.name !== 'string' || !Array.isArray(belt.rounds) || !belt.rounds.length) continue;
      if (belt.rounds.every(round => typeof round === 'string' && round.length > 0))
        belts.push([belt.name,belt.rounds.join(' → ')]);
    }
    if (belts.length) rows.push(['适用武器',gun.weapon],...belts);
  }
  return rows;
}
