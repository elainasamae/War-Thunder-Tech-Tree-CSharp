import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { weaponLocales } from './missile-catalog.mjs';
import { projectileBlocks, projectileType } from './datamine-ammunition.mjs';

const snapshot = JSON.parse(await fs.readFile('Data/air-to-air-ballistics.json', 'utf8'));
const repo = 'gszabi99/War-Thunder-Datamine';
const commit = process.env.DATAMINE_COMMIT || snapshot.commit;
const prefix = 'aces.vromfs.bin_u/gamedata/weapons';
const rawBase = `https://raw.githubusercontent.com/${repo}/${commit}/`;
const cache = `artifacts/datamine/cache/${commit}`;
const out = `Data/datamine/ammunition/${commit}`;
await fs.mkdir(cache, { recursive: true });
await fs.mkdir(out, { recursive: true });
async function request(url, text = false) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'WTWIKI-ammunition' }, signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw Error(`${response.status}: ${url}`);
      return text ? await response.text() : await response.json();
    } catch (error) { if (attempt >= 2) throw error; }
  }
}
async function cached(url, key, text = false) {
  const file = `${cache}/${key}`;
  try { const contents = await fs.readFile(file, 'utf8'); return text ? contents : JSON.parse(contents); }
  catch { const data = await request(url, text); await fs.writeFile(file, text ? data : JSON.stringify(data)); return data; }
}
const [head, version, localeText, modificationText] = await Promise.all([
  cached(`https://api.github.com/repos/${repo}/commits/${commit}`, 'commit.json'),
  cached(rawBase + 'version', 'version.txt', true),
  cached(rawBase + 'lang.vromfs.bin_u/lang/units_weaponry.csv', 'names.csv', true),
  cached(rawBase + 'lang.vromfs.bin_u/lang/units_modifications.csv', 'modifications.csv', true),
]);
if (head.sha !== commit) throw Error('Snapshot mismatch');
const locales = weaponLocales(localeText);
const modificationLocales = weaponLocales(modificationText);
// Templates such as "%s mm ammunition belt" are not usable as standalone names.
const usable = value => (value?.zh || value?.en) && !/%[sd]/.test(value.zh + value.en) ? value : undefined;
const lookup = key => usable(locales.get(key) ?? locales.get(key.toLowerCase()));
const names = (...keys) => keys.filter(key => typeof key === 'string').map(lookup).find(Boolean);
// Shells use "<id>/name"; weapons use "weapons/<id>"; a few legacy shells use the bare id.
const shellName = id => names(`${id}/name`, `weapons/${id}`, id, `weapons/${id}/short`);
const typeName = type => names(`${type}/name`, `${type.replace(/_tank$/, '')}/name`);
const beltAbbreviations = {
  APDS_FS: '尾翼稳定脱壳穿甲', HEAT_FS: '尾翼稳定破甲', HE_VT: '近炸高爆', HE_TF: '时间引信高爆', HE_DF: '定距引信高爆',
  APFSDS: '尾翼稳定脱壳穿甲', APDSFS: '尾翼稳定脱壳穿甲', APDS: '脱壳穿甲', APCR: '硬芯穿甲', APCR1: '硬芯穿甲', APCR2: '硬芯穿甲',
  HVAP: '高速穿甲', APHV: '高速穿甲', APCBC: '被帽风帽穿甲', APBC: '风帽穿甲', APC: '被帽穿甲', APHEBC: '风帽穿甲榴弹',
  APHEI: '穿甲高爆燃烧', APHE: '穿甲榴弹', APIT: '穿甲燃烧曳光', 'API-T': '穿甲燃烧曳光', API: '穿甲燃烧', APT: '穿甲曳光', AP: '穿甲',
  SAPHEI: '半穿甲高爆燃烧', SAPCBC: '被帽风帽半穿甲', SAPC: '被帽半穿甲', SAP: '半穿甲', HEAT: '破甲', HESH: '碎甲',
  HEIT: '高爆燃烧曳光', HEI: '高爆燃烧', HET: '高爆曳光', 'HE-TF': '时间引信高爆', HEMP: '多用途高爆', MPHE: '多用途高爆',
  HC: '高爆', HE: '高爆', FRAG: '破片', SHRAPNEL: '榴霰', AHEAD: '可编程空爆', VT: '近炸', PROX: '近炸', RADIOFUSE: '近炸',
  SMOKE: '烟雾', INCENDIARY: '燃烧', T: '曳光', PRACTICE: '训练', COMMON: '普通', CHAFF: '箔条', KE: '动能',
  AAM: '空对空导弹', ATGM: '反坦克导弹',
};
// Belt ids such as "12mm_usa_M2HB_universal" share generic names ("universal/name/short" = 通用).
const beltName = id => {
  const exact = usable(modificationLocales.get(`modification/${id}/short`)) ?? usable(modificationLocales.get(`modification/${id}`));
  if (exact) return exact;
  const parts = id.split('_');
  for (let start = 1; start < parts.length; start++) {
    const found = lookup(`${parts.slice(start).join('_')}/name/short`);
    if (found?.zh && /\p{Script=Han}/u.test(found.zh)) return found;
  }
  // Otherwise the id ends in a standard shell abbreviation ("..._M2HB_APIT", "..._APDS_FS", "..._HE_navy").
  const tokens = parts.map(part => part.toUpperCase());
  for (let end = tokens.length - 1; end > 0; end--) {
    const zh = beltAbbreviations[`${tokens[end - 1]}_${tokens[end]}`] ?? beltAbbreviations[tokens[end]];
    if (zh) return { zh, en: id };
  }
};
// A few shells only have English names; translate their generic class words.
const englishTerms = [[/anti-ship missiles?/i, '反舰导弹'], [/anti-radiation missiles?/i, '反辐射导弹'],
  [/air-to-air missiles?/i, '空对空导弹'], [/air-to-surface missiles?/i, '空对地导弹'], [/missiles?/i, '导弹'],
  [/rockets?/i, '火箭弹'], [/launcher/i, '发射器'], [/chaff/i, '箔条'], [/flare/i, '热焰弹'],
  [/bullet/i, '弹'], [/cannon/i, '炮'], [/torpedo/i, '鱼雷'], [/bomb/i, '炸弹']];
const chinese = name => /\p{Script=Han}/u.test(name) ? name : englishTerms.reduce((text, [pattern, zh]) => text.replace(pattern, zh), name);
// Weapons absent from the localization file (AI, event and variant guns) still get a readable name.
function weaponFallback(stem) {
  const kind = /machinegun|mgun|_mg\d|browning/i.test(stem) ? ' 机枪' : /cannon|gun|flak|naval/i.test(stem) ? ' 炮' : '';
  const body = stem.replace(/^(\d+(?:_\d+)?)mm_/i, (_, size) => `${size.replace('_', '.')} 毫米 `)
    .replace(/_?(?:user_)?(?:cannon|machinegun)(?:_\d+)?$/i, '').replace(/_naval$/i, '')
    .split('_').map(part => /\d/.test(part) || part.length <= 4 ? part.toUpperCase() : part).join(' ');
  return body + kind;
}
const caliberText = caliber => typeof caliber === 'number' && caliber >= 0.003 ? `${Number((caliber * 1000).toFixed(1))} 毫米 ` : '';
// "125mm_3bk_29m" -> "3BK 29M": the game itself shows such shells by internal designation.
function designation(id) {
  const stem = id.replace(/^(?:\d+(?:_\d+)?(?:mm|cal)|\d+_\d+)_/i, '') || id;
  return stem.split('_').map(part => /\d/.test(part) || part.length <= 4 ? part.toUpperCase() : part).join(' ');
}
const dirs = [['', 'aircraft'], ['groundmodels_weapons', 'ground'], ['navalmodels_weapons', 'naval'], ['rocketguns', 'rocket'], ['bombguns', 'bomb'], ['torpedoes', 'torpedo'], ['mines', 'naval']];
// The contents API lists at most 1000 entries (groundmodels_weapons passed that in 2.60.0.31), so each
// folder is listed through its git tree, found in its parent's listing.
const lists = await Promise.all(dirs.map(async ([dir, group]) => {
  const path = `${prefix}${dir ? '/' + dir : ''}`;
  const parent = path.slice(0, path.lastIndexOf('/')), name = path.split('/').at(-1);
  const siblings = await cached(`https://api.github.com/repos/${repo}/contents/${parent}?ref=${commit}`, `parent-${dir === 'mines' ? dir : group}.json`);
  const folder = Array.isArray(siblings) && siblings.find(f => f.name === name && f.type === 'dir');
  if (!folder) throw Error(`找不到目录: ${path}`);
  const tree = await cached(`https://api.github.com/repos/${repo}/git/trees/${folder.sha}`, `tree-${dir === 'mines' ? dir : group}.json`);
  if (tree.truncated || !Array.isArray(tree.tree)) throw Error(`目录列表被截断: ${path}`);
  return tree.tree.filter(f => f.type === 'blob' && f.path.endsWith('.blkx'))
    .map(f => ({ type: 'file', name: f.path, path: `${path}/${f.path}`, sha: f.sha, size: f.size, group }));
}));
const files = lists.flat(), blocksFound = [], excluded = [];
let cursor = 0, completed = 0;
await Promise.all(Array.from({ length: 12 }, async () => {
  while (cursor < files.length) {
    const file = files[cursor++];
    const key = createHash('sha256').update(file.path).digest('hex').slice(0, 24);
    const document = await cached(rawBase + file.path, `${key}.json`);
    const blocks = projectileBlocks(document);
    if (!blocks.length) excluded.push(file.path);
    else {
      await fs.writeFile(`${out}/${key}.json`, JSON.stringify(document));
      const stem = file.name.replace(/\.blkx$/, '');
      const weapon = names(`weapons/${stem}`, `weapons/${stem}/short`);
      blocks.forEach((block, i) => blocksFound.push({ ...block, i, key, file, stem, weapon }));
    }
    completed++;
    if (completed % 200 === 0) console.log(`已处理 ${completed}/${files.length} 个武器文件`);
  }
}));
// The same projectile is repeated in every belt and every weapon that fires it.
// Byte-identical blocks become one entry that lists all of its uses.
const merged = new Map();
for (const block of blocksFound.sort((a, b) => a.file.path.localeCompare(b.file.path) || a.i - b.i)) {
  const hash = createHash('sha256').update(JSON.stringify(block.raw)).digest('hex');
  (merged.get(hash) ?? merged.set(hash, []).get(hash)).push(block);
}
const typeNames = {};
const entries = [...merged.values()].map(uses => {
  const { path, raw, projectile, i, key, file, stem, weapon } = uses[0];
  const originalName = raw.bulletName ?? projectile.bulletName;
  const bulletName = typeof originalName === 'string' ? originalName : undefined;
  // Naval mines are bomb blocks that state their kind as bombType and have no calibre.
  const mine = file.path.includes('/weapons/mines/');
  const type = projectileType(raw.bulletType ?? projectile.bulletType, mine ? 'he_bomb' : file.group === 'bomb' ? 'bomb' : file.group === 'torpedo' ? 'torpedo' : 'unknown');
  for (const part of type.split(' / ')) { const official = typeName(part)?.zh; if (official) typeNames[part] = official; }
  const variantName = path.filter(part => typeof part === 'string' && !['bullet', 'rocket', 'bomb', 'torpedo'].includes(part)).at(-1);
  // Some missiles reuse the bullet name of another one (the Exocet is "swd_rb15f"): the weapon file's own name counts.
  const letters = text => (text ?? '').toLowerCase().replace(/ (?:air-to-air|air-to-ground|anti-ship) missiles?$| missiles?$/, '').replace(/[^a-z0-9]/g, '');
  const named = bulletName ? shellName(bulletName) : undefined;
  const borrowed = file.group === 'rocket' && (projectile.guidanceType || projectile.guidance) && weapon?.en && named?.en && !letters(weapon.en).startsWith(letters(named.en));
  const official = borrowed ? weapon : named;
  const officialType = type.split(' / ').map(part => typeName(part)).find(Boolean);
  const weaponName = chinese(weapon?.zh || weapon?.en || weaponFallback(stem));
  // Belt bullets carry no own name; their official type name ("M20 穿甲燃烧曳光弹") identifies them.
  // Bombs, torpedoes and most rockets are named by their own weapon file.
  const ownWeapon = (mine || ['bomb', 'torpedo', 'rocket'].includes(file.group) || /rocket|atgm|sam|aam|agm|missile/.test(type)) && weapon ? weapon : undefined;
  // Generic official names ("榴弹", "烟雾弹") need the caliber to tell shells apart.
  // Chinese names get the caliber unless they already state a size, so one family reads alike.
  const sized = name => /\p{Script=Han}/u.test(name) && !/毫米|英寸|磅|千克|公斤/.test(name) ? caliberText(projectile.caliber) + name : name;
  const zh = official?.zh ? sized(official.zh) : ownWeapon?.zh || (bulletName ? designation(bulletName)
    : officialType?.zh ? caliberText(projectile.caliber) + officialType.zh
    : variantName && shellName(variantName)?.zh || `${caliberText(projectile.caliber)}${weaponName} 弹药`);
  const en = official?.en || ownWeapon?.en || (bulletName ? designation(bulletName)
    : officialType?.en ? caliberText(projectile.caliber).replace(' 毫米 ', ' mm ') + officialType.en : zh);
  const zhName = chinese(zh);
  const usedBy = uses.map(use => {
    const belt = use.path.filter(part => typeof part === 'string' && !['bullet', 'rocket', 'bomb', 'torpedo'].includes(part)).at(-1);
    return { id: `${use.key}-${use.i}`, weapon: chinese(use.weapon?.zh || use.weapon?.en || weaponFallback(use.stem)), group: use.file.group,
      ...(belt ? { belt: beltName(belt)?.zh || belt } : {}), file: use.file.path, path: use.path };
  });
  return { id: `${key}-${i}`, group: file.group, groups: [...new Set(usedBy.map(use => use.group))], name: zhName, nameEn: en,
    weapon: weaponName, file: file.path, path, bulletName, type,
    caliber: projectile.caliber, mass: projectile.mass, speed: projectile.speed ?? projectile.startSpeed,
    explosiveMass: projectile.explosiveMass, guidanceType: projectile.guidanceType,
    detailUrl: `/datamine/ammunition/${commit}/${key}.json`,
    source: `https://github.com/${repo}/blob/${commit}/${file.path}`, usedBy };
});
entries.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN') || a.id.localeCompare(b.id));
const index = { repository: `https://github.com/${repo}`, commit, version: version.trim(), sourceDate: head.commit.committer.date,
  fetchedAt: new Date().toISOString(), fileCount: files.length - excluded.length, referenceCount: blocksFound.length,
  typeNames, excludedFiles: excluded.sort(), entries };
await fs.writeFile('Data/datamine/ammunition/index.json.tmp', JSON.stringify(index));
await fs.rename('Data/datamine/ammunition/index.json.tmp', 'Data/datamine/ammunition/index.json');
console.log(JSON.stringify({ entries: entries.length, references: blocksFound.length, files: index.fileCount, version: index.version, excluded: excluded.length }));
