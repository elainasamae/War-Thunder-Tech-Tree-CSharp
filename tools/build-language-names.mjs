// The game's own vehicle, weapon, round and map names for the pages in other languages than Chinese and English:
// Data/names-<language>.json. The site's data carries English and Simplified Chinese names only; the pages in de, es,
// fr, ja, ko, pl, pt and ru show these instead (src/shared/site-names.ts). Traditional Chinese has its own table
// (build-traditional-names.mjs), English pages need the ones whose data is only Chinese.
//   { vehicles: { "<unit id>": "…" }, names: { "<English or Simplified Chinese>": "…" } }
// Left out, so that the page shows the English name: names the game leaves in English in that language, and names it
// does not have at all (put together by the site or by the wiki).
// Runs in the nightly datamine update after the steps that write names (SITE_DATA):
//   node tools/build-language-names.mjs [folder with the CSV files]
import { readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { LANGUAGES, languageRows } from './build-mod-names.mjs';
import { mapFiles, split as splitChinese, splitSign } from './build-traditional-names.mjs';

export const CODES = Object.keys(LANGUAGES).filter((code) => code !== 'zh-TW');
export const TABLES = ['units.csv', 'units_weaponry.csv', 'units_modifications.csv', 'missions_locations.csv', 'missions_campaign.csv', 'missions_versus.csv', 'missions_chapters.csv', 'missions_single.csv', 'missions_dynamic.csv', 'menu.csv'];
const han = /\p{Script=Han}/u, letters = /\p{L}{2}|\p{L}-?\d/u;

/** The names an English text is made of, the way site-names.ts takes it apart; undefined for a single name. */
export function splitEnglish(text) {
  const joined = text.split(/ \+ | \/ | → | · /u);
  if (joined.length > 1) return joined;
  const lead = /^(?:\d+ × |Turret — |Default: |[\d.,/]+ mm )(.+)$/u.exec(text) ?? /^(.+) #\d+$/u.exec(text);
  if (lead) return [lead[1]];
  return /^(.+?) \(([^()]*)\)$/u.exec(text)?.slice(1);
}

// Words of the site itself on /gamedata/ and /models/, which are no names of the game: translated here.
const SITE_WORDS = {
  de: ['HEAT-Streubombe', 'Bombe', 'Geschoss', 'Standard', 'Unbekannt'], es: ['Bomba de racimo HEAT', 'bomba', 'proyectil', 'predeterminado', 'desconocido'],
  fr: ['Bombe à sous-munitions HEAT', 'bombe', 'projectile', 'par défaut', 'inconnu'], ja: ['成形炸薬クラスター爆弾', '爆弾', '弾丸', 'デフォルト', '不明'],
  ko: ['대전차고폭 집속탄', '폭탄', '탄환', '기본', '알 수 없음'], pl: ['Bomba kasetowa HEAT', 'bomba', 'pocisk', 'domyślny', 'nieznany'],
  pt: ['Bomba de fragmentação HEAT', 'bomba', 'projétil', 'padrão', 'desconhecido'], ru: ['Кумулятивная кассетная бомба', 'бомба', 'снаряд', 'стандартный', 'неизвестно'],
};
const SITE_ENGLISH = ['HEAT cluster bomb', 'bomb', 'bullet', 'default', 'unknown'];

const NAME_FIELDS = /^(?:name|name_zh|nameZh|nameEn|name_en|en|zh|weapon|weapon_zh|belt|rounds|model|vehicle|group_name|requirement_name|required_mod_name|required_mod_name_zh|filling|role_name)$/;
/** Texts under the name fields of a data file. */
export function namesIn(value, found = new Set(), field = '') {
  if (typeof value === 'string') { if (NAME_FIELDS.test(field) && letters.test(value) && value.length < 160) found.add(value.trim()); }
  else if (Array.isArray(value)) for (const entry of value) namesIn(entry, found, field);
  // missionNames: { "<mission>": "【空域控制】阿富汗" }
  else if (value && typeof value === 'object') for (const [key, entry] of Object.entries(value)) namesIn(entry, found, field === 'missionNames' ? 'name' : key);
  return found;
}

// Designations (AIM-9L, HJ-8L). A translation that names another one is a slip of the game's table (HJ-8H, ZLT11):
// one of the English name is missing and another stands there. Numbers (No.6 → N.° 6), types, marks and hull numbers
// are written differently in every language and say nothing.
const LOOKALIKE = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', У: 'Y' };
const simple = (text) => text.toUpperCase().replace(/[АВЕКМНОРСТХУ]/g, (letter) => LOOKALIKE[letter]).replace(/[\s.,\-–‐/"“”'’*]/g, '');
const designations = (text) => (text.replace(/\([^()]*\)/g, ' ').match(/\p{Script=Latin}[\p{Script=Latin}.]*[-‐]?\d+[\p{Script=Latin}\d]*/gu) ?? [])
  .filter((token) => !/^(?:No|Nr|N|Mk|Mark|Mod|Typ|Type|Tipo|Site|Pr|Class|Modell?|mm|L)[.-]?\d/i.test(token)).map(simple);
// Polish spells Soviet designations its own way: Jak-9 (Yak-9), KW-1 (KV-1), Ił-2 (IL-2), Mi-8AMTSz (Mi-8AMTSh), Strieła (Strela).
const polish = (text) => text.replace(/Ł/g, 'L').replace(/W/g, 'V').replace(/J(?=[AE])/g, 'Y').replace(/SZ/g, 'SH').replace(/IE/g, 'E');
export function sameDesignation(english, text, code) {
  const fold = code === 'pl' ? (value) => polish(simple(value)) : simple, tokens = (value) => designations(value).map((token) => (code === 'pl' ? polish(token) : token));
  const whole = fold(text), source = fold(english);
  return tokens(english).every((token) => whole.includes(token)) || tokens(text).every((token) => source.includes(token));
}

// "AIM-9J Sidewinder", "Kh-31P anti-radiation": the site's short forms of "… air-to-air missile(s)".
const MISSILE = [' air-to-air missiles', ' air-to-air missile', ' air-to-ground missiles', ' air-to-ground missile', ' missiles', ' missile', ' anti-tank guided missile', ' anti-tank missiles', ' anti-tank missile', ' ATGM', ' anti-ship missile', ' SAM', ' guided bomb', ' bomb', ' rockets', ' rocket'];
const KIND = { ja: /\s*(?:空対空|空対地|地対空|対艦|対戦車)?\s*(?:誘導)?\s*(?:ミサイル|SAM|ロケット弾?|誘導爆弾|爆弾)$/u, ko: /\s*(?:공대공|공대지|지대공|대함|대전차)?\s*(?:유도)?\s*(?:미사일|로켓|유도 폭탄|폭탄)$/u,
  ru: /^(?:Противотанковая |Противокорабельная )?(?:[Уу]правляемая )?(?:ракета|Ракеты|ракеты|ЗУР|ПТУР|УР|бомба)(?: воздух-воздух| воздух-земля| воздух-поверхность)?\s+/u };

// "GB6A cluster missile": weapons the game has no name for in a language, or leaves in English there. The words are the
// ones the game's tables use for the same kinds of weapons; the designation stays.
const KINDS = ['air-to-air missiles', 'air-to-air missile', 'air-to-ground missiles', 'air-to-ground missile', 'anti-radiation missiles', 'anti-radiation missile', 'anti-ship missiles', 'anti-ship missile', 'penetrating warhead missile', 'cluster missile',
  'guided cluster bomb', 'guided bomb', 'cluster bomb', 'incendiary bomb', 'targeting pod', 'gun pod', 'machine gun', 'automatic cannon', 'autocannon', 'cannon', 'missiles', 'missile', 'rockets', 'rocket', 'bomb', 'gun'];
const KIND_NAMES = {
  de: ['{0} Luft-Luft-Raketen', '{0} Luft-Luft-Rakete', '{0} Luft-Boden-Raketen', '{0} Luft-Boden-Rakete', '{0} Antiradar-Lenkraketen', '{0} Antiradar-Lenkrakete', '{0} Seeziel-Lenkraketen', '{0} Seeziel-Lenkrakete', '{0} Rakete mit Penetrationsgefechtskopf', '{0} Rakete mit Streumunition',
    '{0} gelenkte Streubombe', '{0} Lenkbombe', '{0} Streubombe', '{0} Brandbombe', '{0} Zielbeleuchtungsbehälter', 'Gondelbewaffnung {0}', '{0} Maschinengewehr', '{0} Maschinenkanone', '{0} Maschinenkanone', '{0} Kanone', '{0} Raketen', '{0} Rakete', '{0} Raketen', '{0} Rakete', '{0} Bombe', '{0} Geschütz'],
  es: ['Misiles aire-aire {0}', 'Misil aire-aire {0}', 'Misiles aire-tierra {0}', 'Misil aire-tierra {0}', 'Misiles antirradiación {0}', 'Misil antirradiación {0}', 'Misiles antibuque {0}', 'Misil antibuque {0}', 'Misil con ojiva penetrante {0}', 'Misil de racimo {0}',
    'Bomba de racimo guiada {0}', 'Bomba guiada {0}', 'Bomba de racimo {0}', 'Bomba incendiaria {0}', 'Módulo de puntería {0}', 'Contenedor de cañón {0}', 'Ametralladora {0}', 'Cañón automático {0}', 'Cañón automático {0}', 'Cañón {0}', 'Misiles {0}', 'Misil {0}', 'Cohetes {0}', 'Cohete {0}', 'Bomba {0}', 'Cañón {0}'],
  fr: ['Missiles air-air {0}', 'Missile air-air {0}', 'Missiles air-sol {0}', 'Missile air-sol {0}', 'Missiles antiradar {0}', 'Missile antiradar {0}', 'Missiles antinavires {0}', 'Missile antinavire {0}', 'Missile à ogive pénétrante {0}', 'Missile à sous-munitions {0}',
    'Bombe à sous-munitions guidée {0}', 'Bombe guidée {0}', 'Bombe à sous-munitions {0}', 'Bombe incendiaire {0}', 'Pod de désignation {0}', 'Pod de canon {0}', 'Mitrailleuse {0}', 'Canon automatique {0}', 'Canon automatique {0}', 'Canon {0}', 'Missiles {0}', 'Missile {0}', 'Roquettes {0}', 'Roquette {0}', 'Bombe {0}', 'Canon {0}'],
  ja: ['{0} 空対空ミサイル', '{0} 空対空ミサイル', '{0} 空対地ミサイル', '{0} 空対地ミサイル', '{0} 対レーダーミサイル', '{0} 対レーダーミサイル', '{0} 対艦ミサイル', '{0} 対艦ミサイル', '{0} 貫通弾頭ミサイル', '{0} クラスターミサイル',
    '{0} 誘導クラスター爆弾', '{0} 誘導爆弾', '{0} クラスター爆弾', '{0} 焼夷弾', '{0} 照準ポッド', 'ガンポッド {0}', '{0} 機関銃', '{0} 機関砲', '{0} 機関砲', '{0} 砲', '{0} ミサイル', '{0} ミサイル', '{0} ロケット', '{0} ロケット', '{0} 爆弾', '{0} 砲'],
  ko: ['{0} 공대공 미사일', '{0} 공대공 미사일', '{0} 공대지 미사일', '{0} 공대지 미사일', '{0} 대레이더 미사일', '{0} 대레이더 미사일', '{0} 대함미사일', '{0} 대함미사일', '{0} 관통탄두 미사일', '{0} 집속탄두 미사일',
    '{0} 유도 집속탄', '{0} 유도폭탄', '{0} 집속탄', '{0} 소이탄', '{0} 타게팅 포드', '{0} 건 포드', '{0} 기관총', '{0} 기관포', '{0} 기관포', '{0} 포', '{0} 미사일', '{0} 미사일', '{0} 로켓', '{0} 로켓', '{0} 폭탄', '{0} 포'],
  pl: ['Pociski powietrze-powietrze {0}', 'Pocisk powietrze-powietrze {0}', 'Pociski powietrze-ziemia {0}', 'Pocisk powietrze-ziemia {0}', 'Pociski przeciwradarowe {0}', 'Pocisk przeciwradarowy {0}', 'Pociski przeciwokrętowe {0}', 'Pocisk przeciwokrętowy {0}', 'Pocisk z głowicą penetrującą {0}', 'Pocisk kasetowy {0}',
    'Kierowana bomba kasetowa {0}', 'Bomba kierowana {0}', 'Bomba kasetowa {0}', 'Bomba zapalająca {0}', 'Zasobnik celowniczy {0}', 'Zasobnik strzelecki {0}', 'Karabin maszynowy {0}', 'Działko automatyczne {0}', 'Działko automatyczne {0}', 'Działo {0}', 'Pociski {0}', 'Pocisk {0}', 'Rakiety {0}', 'Rakieta {0}', 'Bomba {0}', 'Działo {0}'],
  pt: ['Mísseis ar-ar {0}', 'Míssil ar-ar {0}', 'Mísseis ar-superfície {0}', 'Míssil ar-superfície {0}', 'Mísseis anti-radiação {0}', 'Míssil anti-radiação {0}', 'Mísseis anti-navio {0}', 'Míssil anti-navio {0}', 'Míssil com ogiva penetrante {0}', 'Míssil de fragmentação {0}',
    'Bomba de fragmentação guiada {0}', 'Bomba guiada {0}', 'Bomba de fragmentação {0}', 'Bomba incendiária {0}', 'Módulo de designação {0}', 'Pod de arma {0}', 'Metralhadora {0}', 'Autocanhão {0}', 'Autocanhão {0}', 'Canhão {0}', 'Mísseis {0}', 'Míssil {0}', 'Foguetes {0}', 'Foguete {0}', 'Bomba {0}', 'Canhão {0}'],
  ru: ['Управляемые ракеты воздух-воздух {0}', 'Управляемая ракета воздух-воздух {0}', 'Управляемые ракеты воздух-земля {0}', 'Управляемая ракета воздух-земля {0}', 'ПРР {0}', 'ПРР {0}', 'ПКР {0}', 'ПКР {0}', 'Ракета с проникающей БЧ {0}', 'Ракета с кассетной БЧ {0}',
    'Корректируемая кассетная бомба {0}', 'Корректируемая бомба {0}', 'Кассетная бомба {0}', 'Зажигательная бомба {0}', 'Контейнер целеуказания {0}', 'Пушечный контейнер {0}', 'Пулемёт {0}', 'Автоматическая пушка {0}', 'Автоматическая пушка {0}', 'Пушка {0}', 'Ракеты {0}', 'Ракета {0}', 'НУР {0}', 'НУР {0}', 'Бомба {0}', 'Орудие {0}'],
};
/** "GB6A cluster missile" with the language's words for a cluster missile; undefined for other names. */
export function kindName(code, text) {
  const index = KINDS.findIndex((words) => text.endsWith(` ${words}`));
  return index < 0 || !/\d/.test(text) || /\b[a-z]{4,}/.test(text.slice(0, -KINDS[index].length)) ? undefined : KIND_NAMES[code]?.[index].replace('{0}', text.slice(0, -KINDS[index].length - 1));
}

// A name in the script of the language: no Chinese outside Japanese, no Cyrillic outside Russian (the German column has
// a T-10M in Cyrillic letters). Mere designations (R-73) are written differently in Russian only.
const ownScript = (code, text) => (code === 'ja' || !han.test(text)) && (code === 'ru' || !/\p{Script=Cyrillic}/u.test(text));
const designationOnly = (text) => !/\p{L}{2}/u.test(text) && !han.test(text);

const usual = (list) => { const counts = new Map(); for (const text of list) counts.set(text, (counts.get(text) ?? 0) + 1); return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0]; };
const plain = (key) => (/^weapons\/[^/]+$|^[^/]+\/name$|^location\/[^/]+$|_shop$/.test(key) ? 0 : 1);

/** `tables`: rows of languageRows in the order of trust; `messages[code]`: the site's Chinese → own strings. */
export function build({ units, tables, vehicleIds, english, texts, messages }) {
  const byEnglish = new Map(), byChinese = new Map();
  const add = (map, text, key, row, rank) => { if (text) (map.get(text) ?? map.set(text, []).get(text)).push({ key, row, rank }); };
  [units, ...tables].forEach((rows, rank) => { for (const [key, row] of rows) {
    if (/\/desc|_desc$|\/short$|%s/.test(key + row.en)) continue;
    // Battle modes are written "[Defense In Depth #1]"; the maps name them without brackets and number.
    const mode = (text) => /^\[(.+?)(?: ?#\d+)?\]$/u.exec(text ?? '')?.[1];
    if (mode(row.en) && CODES.every((code) => mode(row[code]))) add(byEnglish, mode(row.en).toLowerCase(), key, Object.fromEntries(Object.entries(row).map(([code, text]) => [code, mode(text) ?? text])), rank);
    add(byEnglish, splitSign(row.en)[1].toLowerCase(), key, row, rank); if (han.test(row.zh)) add(byChinese, splitSign(row.zh)[1], key, row, rank);
  } });
  // Ids that differ only in case (fw-190a-5, fw-190A-5) keep their own row.
  const units_ = new Map([...[...units].map(([key, row]) => [key.toLowerCase(), row]), ...units]);
  const pick = (list, code) => {
    if (!list) return undefined;
    const best = Math.min(...list.map((x) => x.rank * 2 + plain(x.key))), rows = list.filter((x) => x.rank * 2 + plain(x.key) === best);
    return usual(rows.map((x) => splitSign(x.row[code])[1]).filter(Boolean));
  };
  const result = {}, unknown = new Set();
  // The site's words for classes and the like: English data text → the same string in the page's language.
  const siteChinese = new Map(Object.entries(messages.en ?? {}).filter(([zh, en]) => en && !/[{}]/.test(zh)).map(([zh, en]) => [en.toLowerCase(), zh]).reverse());
  for (const code of CODES) {
    const vehicles = {}, names = {};
    if (code !== 'en') for (const id of vehicleIds) {
      const row = ['shop', '0', '1', '2'].map((suffix) => units_.get(`${id}_${suffix}`)).find((entry) => entry?.[code]), now = english[id];
      if (!row || !now) continue;
      const text = splitSign(now)[0] + splitSign(row[code])[1];
      // Another script than the language's own is a gap in the game's table.
      if (text !== now && ownScript(code, text) && sameDesignation(now, text, code)) vehicles[id] = text;
    }
    // Two vehicles that only the English names tell apart (Fw 190 A-5, Fw 190 A-5/U12) keep that difference.
    const shared = new Map();
    for (const [id, text] of Object.entries(vehicles)) (shared.get(text) ?? shared.set(text, []).get(text)).push(id);
    for (const id of vehicleIds) if (!vehicles[id] && shared.has(english[id])) shared.get(english[id]).push(id);
    for (const [text, ids] of shared) if (new Set(ids.map((id) => english[id])).size > 1) for (const id of ids) if (simple(english[id]) !== simple(text)) delete vehicles[id];
    SITE_WORDS[code]?.forEach((word, index) => { names[SITE_ENGLISH[index]] = word; });
    // "【对地攻击 ⋣】柏林 • 市郊（1945 年春）": most mission titles are not in the game's tables, but the mode, the place and
    // the addition each are.
    const place = (text) => {
      const own = pick(byChinese.get(text), code) ?? messages[code]?.[text];
      if (own && ownScript(code, own)) return own;
      const year = /^(\d{4}) 年$/u.exec(text);
      if (year) return year[1];
      const [, main, addition] = /^(.+?) ?[（(]([^（）()]+)[）)]$/u.exec(text) ?? [];
      const parts = main ? [place(main), place(addition)] : text.includes(' • ') ? text.split(' • ').map(place) : [];
      return parts.length && parts.every(Boolean) ? (main ? `${parts[0]} (${parts[1]})` : parts.join(' • ')) : undefined;
    };
    const take = (text) => {
      const bare = splitSign(text)[1];
      if (Object.hasOwn(names, bare) || !letters.test(bare)) return;
      const chinese = han.test(bare);
      if (chinese && Object.hasOwn(messages[code] ?? {}, bare)) return;
      const found = pick(chinese ? byChinese.get(bare) : byEnglish.get(bare.toLowerCase()), code);
      const official = found && !bare.startsWith('[') ? found.replace(/^\[(.*)\]$/u, '$1') : found;
      const mission = !found && /^【(.+?)】(.+)$/u.exec(bare);
      if (mission) {
        const mode = place(`【${mission[1]}】`), where = place(mission[2]), addition = /^(.+?)（([^（）]+)）$/u.exec(bare), whole = addition && pick(byChinese.get(addition[1]), code), added = addition && place(addition[2]);
        if (whole && added && ownScript(code, whole)) names[bare] = `${whole} (${added})`;
        else if (mode && where) names[bare] = `${mode} ${where}`;
        return;
      }
      if (code !== 'ru' && designationOnly(bare)) return;
      // The Russian column leaves a few Soviet indices in Latin letters (9M120 beside 9М120-1).
      if (code === 'ru' && /^9M\d+[MF]?\d*$/.test(bare)) { names[bare] = bare.replace(/M/g, 'М').replace(/F/g, 'Ф'); return; }
      if (official && official !== bare && ownScript(code, official) && (chinese || sameDesignation(bare, official, code))) { names[bare] = official; return; }
      const form = chinese || splitEnglish(bare) ? undefined : kindName(code, bare);
      // Left in English by the game: "20 mm T31 cannon" by its parts, as the page puts it together.
      if (official) { if (form) names[bare] = form; else if (!chinese) splitEnglish(bare)?.forEach(take); return; }
      if (code !== 'en' && !chinese) for (const ending of MISSILE) {
        const full = pick(byEnglish.get((bare + ending).toLowerCase()), code);
        if (!full || !ownScript(code, full) || !sameDesignation(bare, full, code)) continue;
        // A kind in the short form ("anti-radiation", "guided") needs the whole name; a mere designation loses the kind.
        const short = / (?:anti-|guided|multipurpose|cruise|light)/.test(bare) ? full : KIND[code] ? full.replace(KIND[code], '') : bare;
        if (short !== bare) names[bare] = short;
        return;
      }
      if (code !== 'en' && !chinese) {
        const own = messages[code]?.[siteChinese.get(bare.toLowerCase())];
        if (own) { if (own !== bare) names[bare] = own; return; }
      }
      const parts = (chinese ? splitChinese : splitEnglish)(bare);
      if (form) { names[bare] = form; return; }
      if (parts) parts.forEach(take); else unknown.add(bare);
    };
    for (const text of texts) if (code !== 'en' || han.test(text)) take(text);
    const sorted = (object) => Object.fromEntries(Object.entries(object).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    result[code] = { vehicles: sorted(vehicles), names: sorted(names) };
  }
  return { result, unknown: [...unknown] };
}

/** Decorations and decals, English in lower case → Japanese: Gaijin's market has no Japanese names, the game does. */
export function marketNames(tables, code = 'ja') {
  const found = new Map();
  for (const rows of tables) for (const [key, row] of rows) if (row.en && row[code] && row[code] !== row.en && !/\/desc|_desc$/.test(key)) (found.get(row.en.toLowerCase()) ?? found.set(row.en.toLowerCase(), []).get(row.en.toLowerCase())).push(row[code]);
  return Object.fromEntries([...found].map(([en, list]) => [en, usual(list)]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

export async function main(folder) {
  const read = async (file) => JSON.parse(await readFile(file, 'utf8'));
  const { commit } = await read('Data/datamine/vehicles/index.json');
  const table = async (name) => {
    if (folder) return languageRows(await readFile(`${folder}/${name}`, 'utf8'));
    const response = await fetch(`https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/lang.vromfs.bin_u/lang/${name}`);
    if (!response.ok) throw Error(`${name}: ${response.status}`);
    return languageRows(await response.text());
  };
  const messages = {};
  for (const code of CODES) { const own = `src/shared/site-messages.${code}.json`; messages[code] = existsSync(own) ? await read(own) : await read(new URL(`./site-messages.${code}.json`, import.meta.url)); }
  const texts = new Set();
  for (const file of (await readdir('Data')).filter((name) => name.endsWith('.json') && !/^(?:mod-names-|names-|vehicle-names-|loadout-names-)|-mods\.json$/.test(name))) namesIn(await read(`Data/${file}`), texts);
  for (const file of mapFiles()) namesIn(await read(file), texts);
  const ammunition = await read('Data/datamine/ammunition/index.json');
  namesIn(ammunition, texts);
  for (const name of Object.values(ammunition.typeNames ?? {})) texts.add(name);
  const names = await read('Data/vehicle-names-zh.json');
  const [units, ...tables] = await Promise.all(TABLES.map(table));
  const { result, unknown } = build({ units, tables, vehicleIds: Object.keys(names.vehicles), english: names.english, texts, messages });
  result.ja.market = marketNames(await Promise.all(['unlocks_attachables.csv', 'unlocks_decals.csv'].map(table)));
  if (Object.keys(result.ru.vehicles).length < 300 || Object.keys(result.ru.names).length < 2000) throw Error('Too few names');
  for (const [code, entry] of Object.entries(result)) {
    await writeFile(`Data/names-${code}.json.next`, `${JSON.stringify({ commit, ...entry }, null, 1)}\n`);
    await rename(`Data/names-${code}.json.next`, `Data/names-${code}.json`);
  }
  console.log(Object.entries(result).map(([code, x]) => `${code} ${Object.keys(x.vehicles).length}+${Object.keys(x.names).length}`).join(', '), `| without an official name: ${unknown.length}`);
  return { result, unknown };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2]);
