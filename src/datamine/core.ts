import { extraFieldNames, typeLabel, eraLabel, moduleLabel } from './translations';
import { uiText } from '../shared/site-language';

export const groups: Record<string, string> = { all: '全部弹药', ground: '陆战弹药', aircraft: '航空机炮 / 机枪', naval: '海战弹药', rocket: '导弹 / 火箭弹', bomb: '航空炸弹', torpedo: '鱼雷' };
export interface AmmoEntry {
  id: string; group: string; name: string; nameEn: string; weapon: string; file: string;
  path: (string | number)[]; bulletName?: string; type: string;
  caliber?: number; mass?: number; speed?: number; explosiveMass?: number; guidanceType?: string;
  detailUrl: string; source: string;
  vehicleId?: string; armorClass?: string; materialId?: string; searchNames?: string;
  kineticProtection?: number; cumulativeProtection?: number; armorThickness?: number; hp?: number;
  related?: { name: string; file: string; detailUrl: string; path: (string | number)[]; source: string }[];
  missingRelated?: string[];
  emptyMass?: number; enginePower?: number;
  genericQuality?: number; cumulativeQuality?: number; tandemQuality?: number; cumulativeDamage?: number;
  /** Every weapon / belt that carries this byte-identical projectile; ids keep older links working. */
  groups?: string[]; usedBy?: AmmoUse[];
}
export interface AmmoUse { id: string; weapon: string; group: string; belt?: string; file: string; path: (string | number)[] }
export interface AmmoIndex { repository: string; commit: string; version: string; sourceDate: string; fetchedAt: string; fileCount: number; referenceCount?: number; typeNames?: Record<string, string>; entries: AmmoEntry[] }
export function findEntry(entries: AmmoEntry[], id: string | null) {
  if (!id) return undefined;
  return entries.find(entry => entry.id === id) ?? entries.find(entry => entry.usedBy?.some(use => use.id === id));
}
export function weaponCount(entry: AmmoEntry) {
  return new Set(entry.usedBy?.map(use => use.weapon) ?? [entry.weapon]).size;
}
function normalizeSearch(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}
const searchTextCache = new WeakMap<AmmoEntry, string>();
function searchableText(entry: AmmoEntry) {
  const cached = searchTextCache.get(entry);
  if (cached !== undefined) return cached;
  const names = [entry.name, entry.nameEn, entry.weapon, entry.file, ...(entry.usedBy ?? []).flatMap(use => [use.weapon, use.belt ?? '']), entry.bulletName ?? '', entry.path.join('.'), entry.type, typeLabel(entry.type), eraLabel(entry.type), moduleLabel(entry.path.slice(1).join('.'))];
  if (entry.searchNames) names.push(entry.searchNames);
  // The same family can have Chinese localizations or only an internal filename.
  // Keep the source names intact and attach aliases to the matching family only.
  if (names.some(name => /(?:^|[^a-z])zuni(?:[^a-z]|$)/i.test(name))) names.push('祖尼', '祖尼人', '阻尼');
  const text = names.map(normalizeSearch).join('\n');
  searchTextCache.set(entry, text);
  return text;
}
export function searchEntries(entries: AmmoEntry[], search: string, group: string, type: string) {
  const tokens = search.normalize('NFKC').toLowerCase().replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, '')
    .replace(/(\p{Script=Han})([a-z0-9])/gu, '$1 $2').replace(/([a-z0-9])(\p{Script=Han})/gu, '$1 $2')
    .trim().split(/\s+/).map(normalizeSearch).filter(Boolean);
  return entries.filter(entry => (group === 'all' || (entry.groups ?? [entry.group]).includes(group)) && (type === 'all' || entry.type === type || typeLabel(entry.type) === type) &&
    tokens.every(token => searchableText(entry).includes(token)));
}
export function resolveBlock(document: unknown, path: (string | number)[]): unknown {
  let node = document;
  for (const key of path) {
    if (!node || typeof node !== 'object' || !Object.hasOwn(node, key)) throw Error('原始数据中未找到对应数据块');
    node = (node as Record<string | number, unknown>)[key];
  }
  if (!node || typeof node !== 'object') throw Error('数据块格式无效');
  return node;
}
export function flattenFields(node: unknown, path = ''): { path: string; value: unknown }[] {
  if (node && typeof node === 'object' && !Array.isArray(node))
    return Object.entries(node).flatMap(([key, value]) => flattenFields(value, path ? `${path}.${key}` : key));
  return [{ path, value: node }];
}
const fieldNames: Record<string, string> = {
  bulletName: '弹药内部名称', bulletType: '弹药类型', caliber: '口径（米）', mass: '质量（千克）',
  speed: '初速（米/秒）', startSpeed: '发射初速（米/秒）', length: '长度（米）', Cx: '阻力参数', CxK: '阻力系数参数',
  explosiveType: '炸药类型', explosiveMass: '装药质量（千克）', warheadMass: '战斗部质量（千克）',
  timeLife: '存活时间（秒）', maxDistance: '最大距离（米）', rangeMax: '射程参数（米）',
  force: '推力（牛顿）', timeFire: '发动机工作时间（秒）', massEnd: '燃烧后质量（千克）',
  guidanceType: '制导类型', loadFactorMax: '最大过载', hasProximityFuse: '近炸引信',
  fuseDelayDist: '引信延迟距离（米）', fov: '视场角', gateWidth: '跟踪门宽度',
  bandMaskToReject: '拒绝波段掩码', workTime: '制导工作时间（秒）', warmUpTime: '预热时间（秒）',
  armorPower: '穿甲参数', normalizationPreset: '转正预设', ricochetPreset: '跳弹预设',
  demarrePenetrationK: '德马尔穿甲系数', demarreSpeedPow: '德马尔速度指数',
  demarreMassPow: '德马尔质量指数', demarreCaliberPow: '德马尔口径指数',
};
/** Man in the loop: after release the pilot can steer the munition from its own camera (designation source "shellFpv"). */
export function manInTheLoop(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  return Object.entries(node).some(([key, value]) => key === 'designationSourceType' ? [value].flat().includes('shellFpv') : manInTheLoop(value));
}
export function fieldLabel(path: string) {
  const key = path.split('.').at(-1)!;
  const distance = key.match(/^(ArmorPower|HitPower)(\d+)m$/);
  if (distance) return `${distance[2]} 米处${distance[1] === 'ArmorPower' ? '穿甲' : '伤害'}参数`;
  return fieldNames[key] ?? extraFieldNames[key] ?? '';
}
export function numberValue(value: number | undefined, unit: string, multiplier = 1) {
  return typeof value === 'number' && Number.isFinite(value) ? `${Number((value * multiplier).toFixed(4))} ${uiText(unit)}` : '—';
}
