import { parameterValue } from './displayNames';
import type { JsonObject } from './types';

export function visibleLoadoutParameters(rows: JsonObject[]): JsonObject[] {
  const guidance = rows.find(row => row.label === 'Guidance')?.value;
  if (typeof guidance !== 'string') return rows;
  const codes = guidance.split(/\s*\+\s*/);
  return rows.filter(row => !(
    (row.label === '惯性导航' && codes.includes('IOG')) ||
    (row.label === '卫星导航' && codes.includes('GNSS'))
  ));
}

/** Round only the displayed projectile/explosive masses; calculations keep the source values. */
export function formatLoadoutParameter(label: string, value: string): string {
  if (!['Projectile Mass', 'Explosive Mass', 'TNT equivalent', '弹体质量', '装药量', 'TNT 当量'].includes(label)) return parameterValue(value);
  const match = /^([+-]?\d[\d,]*(?:\.\d+)?)\s*(kg|g|t|lb)$/i.exec(value.trim());
  if (!match) return value;
  const number = Number(match[1].replaceAll(',', ''));
  return Number.isFinite(number) ? `${Math.round(number).toLocaleString('zh-CN')} ${match[2]}` : value;
}
