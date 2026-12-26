import { extraFieldNames, typeLabel, eraLabel, eraSearchNames, moduleLabel } from './translations';
import { siteLanguage, uiText } from '../shared/site-language';
import commonNames from './common-field-names.json';
import { ownFieldNames } from './own-field-names';

const commonFieldNames: Record<string, string[]> = commonNames;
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
  const names = [entry.name, entry.nameEn, entry.weapon, entry.file, ...(entry.usedBy ?? []).flatMap(use => [use.weapon, use.belt ?? '']), entry.bulletName ?? '', entry.path.join('.'), entry.type, typeLabel(entry.type), eraLabel(entry.type), eraSearchNames(entry.type), moduleLabel(entry.path.slice(1).join('.'))];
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
  // A bare number of its own kind, not the calibre of a gun in metres.
  if (/(^|\.)tracePattern(?:\[\d+\])?\.caliber$/i.test(path)) return siteLanguage === 'zh-TW' ? '取樣口徑參數' : siteLanguage.startsWith('zh') ? '采样口径参数' : siteLanguage === 'en' ? 'Sampling caliber parameter' : ownFieldNames['tracePattern.caliber'] ?? '';
  const distance = key.match(/^(ArmorPower|HitPower)(\d+)m$/);
  if (distance) return `${distance[2]} 米处${distance[1] === 'ArmorPower' ? '穿甲' : '伤害'}参数`;
  const parts = path.split('.'), owners = [parts.at(-2), parts[0]];
  for (const name of [key, key.replace(/\d*$/, '#')])
    for (const label of [...owners.map(owner => extraFieldNames[`${owner}.${name}`]), fieldNames[name], extraFieldNames[name]])
      if (label) return label;
  // Common names of the vehicle files, in Chinese and English; the other languages have a file each (own-field-names.ts).
  const chinese = siteLanguage === 'zh-TW' ? 1 : siteLanguage.startsWith('zh') ? 0 : siteLanguage === 'en' ? 2 : -1;
  // Which picture a head-up display, a helmet or a screen of the cockpit shows: a field for each kind of them.
  const picture = key.match(/^(ils|hmd|mfdCam)(?!Has|Have|Need|FontScale|LineScale)([A-Z\d].*)$/), pictures = picture && '@' + picture[1];
  if (pictures) return ((chinese < 0 ? ownFieldNames[pictures] : commonFieldNames[pictures]?.[chinese]) ?? '').replace('#', picture![2]);
  if (chinese < 0) {
    const numbered = key.match(/^(velocity|slopeEffect)(\d+)(?:m|deg)$/), broken = key.match(/^_?emtr_break_(wing|stab|fin)\w*_(from|to)$/);
    if (numbered) return (ownFieldNames['@' + numbered[1]] ?? '').replace('#', numbered[2]);
    if (broken) return ownFieldNames[`@${broken[1]}.${broken[2]}`] ?? '';
    for (const name of [key, key.replace(/\d*$/, '#')])
      for (const full of [...owners.map(owner => `${owner}.${name}`), name])
        if (ownFieldNames[full]) return ownFieldNames[full];
    return '';
  }
  const numbered = key.match(/^(velocity|slopeEffect)(\d+)(?:m|deg)$/);
  if (numbered && chinese === 2) return numbered[1] === 'velocity' ? `Velocity at ${numbered[2]} m` : `Slope effect at ${numbered[2]}°`;
  if (numbered) return numbered[1] === 'velocity' ? `${numbered[2]} 米处${chinese ? '彈速' : '弹速'}` : `${numbered[2]}° ${chinese ? '傾斜效應' : '倾斜效应'}`;
  const broken = key.match(/^_?emtr_break_(wing|stab|fin)\w*_(from|to)$/);
  if (broken && chinese === 2) return `${{ wing: 'Wing', stab: 'Stabilizer', fin: 'Fin' }[broken[1]]} break effect, ${broken[2] === 'from' ? 'start' : 'end'}`;
  if (broken) return `${{ wing: chinese ? '機翼' : '机翼', stab: '平尾', fin: '垂尾' }[broken[1]]}${chinese ? '斷裂' : '断裂'}特效${broken[2] === 'from' ? (chinese ? '起點' : '起点') : chinese ? '終點' : '终点'}`;
  for (const name of [key, key.replace(/\d*$/, '#')])
    for (const full of [...owners.map(owner => `${owner}.${name}`), name])
      if (commonFieldNames[full]) return commonFieldNames[full][chinese];
  return '';
}
/** A value as text: short ones in one line, longer lists and objects indented, one entry a line. */
export function rawText(value: unknown, pad = ''): string {
  const flat = JSON.stringify(value) ?? '';
  if (!value || typeof value !== 'object' || pad.length + flat.length <= 52) return flat;
  const inner = `${pad}  `;
  const rows = Array.isArray(value)
    ? value.map(item => inner + rawText(item, inner))
    : Object.entries(value).map(([key, item]) => `${inner}${JSON.stringify(key)}: ${rawText(item, inner)}`);
  return `${Array.isArray(value) ? '[' : '{'}\n${rows.join(',\n')}\n${pad}${Array.isArray(value) ? ']' : '}'}`;
}
/** The part of a path that groups its field: '' for plain values and for objects that hold a single field. */
export function fieldGroups(fields: { path: string; value: unknown }[]) {
  const first = (path: string) => (path.includes('.') ? path.slice(0, path.indexOf('.')) : '');
  const sizes = new Map<string, number>();
  for (const field of fields) sizes.set(first(field.path), (sizes.get(first(field.path)) ?? 0) + 1);
  const groups = new Map<string, typeof fields>([['', []]]);
  const alone: typeof fields = [];
  for (const field of fields) {
    const key = first(field.path);
    if (key && sizes.get(key) === 1) alone.push(field);
    else if (groups.has(key)) groups.get(key)!.push(field);
    else groups.set(key, [field]);
  }
  groups.get('')!.push(...alone);
  return [...groups].map(([key, fields]) => ({ key, fields })).filter(group => group.fields.length);
}
// The names of ammunition packs that only say which shell they hold ("尾翼稳定脱壳穿甲"), not of a belt ("通用", "对空").
const shellWords = /^(?:尾翼稳定|脱壳|硬芯|高速|被帽|风帽|半|近炸|定距引信|时间引信|多用途|可编程|空对空|地对空|反坦克|穿甲|破甲|碎甲|高爆|燃烧|曳光|烟雾|榴霰|训练|空爆|普通|榴弹|导弹|箔条)+弹?$/;
const packOf = (use: AmmoUse) => `${use.file}|${use.path[0]}`;
/** Packs that hold one type of ammunition only; belts mix several. */
export function singleTypePacks(entries: AmmoEntry[]) {
  const types = new Map<string, string | null>();
  for (const entry of entries)
    for (const use of entry.usedBy ?? []) {
      const pack = packOf(use), type = typeLabel(entry.type), known = types.get(pack);
      types.set(pack, known === undefined || known === type ? type : null);
    }
  return new Set([...types].filter(([, type]) => type !== null).map(([pack]) => pack));
}
/**
 * The weapons and belts of a shell. The same gun from several files is one row with all its files, and a
 * pack named after its shell carries the shell's own type name, as in the page's heading.
 */
export function weaponUses(entry: AmmoEntry, single: ReadonlySet<string>, typeName: string, beltName: (belt: string) => string = belt => belt) {
  const files = new Map<string, { weapon: string; file: string; belts: string[]; count: number }>();
  for (const use of entry.usedBy ?? []) {
    const item = files.get(use.file) ?? files.set(use.file, { weapon: use.weapon, file: use.file, belts: [], count: 0 }).get(use.file)!;
    item.count++;
    if (!use.belt) continue;
    const belt = use.group !== 'aircraft' && shellWords.test(use.belt) && single.has(packOf(use)) ? typeName : beltName(use.belt);
    if (!item.belts.includes(belt)) item.belts.push(belt);
  }
  const rows = new Map<string, { weapon: string; files: string[]; belts: string[]; count: number }>();
  for (const { weapon, file, belts, count } of files.values()) {
    const key = JSON.stringify([weapon, [...belts].sort()]), row = rows.get(key);
    if (row) { row.files.push(file); row.count += count; }
    else rows.set(key, { weapon, files: [file], belts, count });
  }
  return [...rows.values()];
}
export function numberValue(value: number | undefined, unit: string, multiplier = 1) {
  return typeof value === 'number' && Number.isFinite(value) ? `${Number((value * multiplier).toFixed(4))} ${uiText(unit)}` : '—';
}
