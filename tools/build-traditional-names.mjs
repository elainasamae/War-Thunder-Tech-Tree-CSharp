// The vehicle and weapon names of the Traditional Chinese pages: Data/names-zh-TW.json. The site's data carries the
// game's Simplified names; src/shared/traditional-names.ts replaces them with these while a page reads its data.
//   { vehicles: { "<unit id>": "…" }   where the name is not simply the translation of its Simplified text,
//     names:    { "<Simplified>": "…" }  vehicles, weapons, rounds and stores, one by one ("A + B" are two),
//     countries: { "<Simplified>": "…" }  for "Name（瑞典）",
//     characters: { "<Traditional>": "<Simplified>" }  for searches that the server answers with Simplified names,
//     simplified: ["<Simplified characters with one Traditional form>", "<these forms>"]  for names of the market }
// Names are the game's own (units*.csv, and missions*.csv for the maps; column TChinese). The rest (names
// the site puts together itself, stores the game does not translate) is converted character by character, the way
// the game and the site write the same words. Ordinary words that the site translates itself (中型坦克, 自行防空炮, 通用) have
// the site's form: the game's column has a wrong or an English text for them here and there. Rounds and their types (反坦克高爆彈,
// 黏著榴彈) are names and keep the game's.
// Runs in the nightly datamine update after the steps that write names (SITE_DATA):
//   node tools/build-traditional-names.mjs [folder with the CSV files]
import { readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseCsv } from './missile-catalog.mjs';

const han = /\p{Script=Han}/u;
const clean = (text) => String(text ?? '').replace(/\\[nt]/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/[\s\u00a0]+/g, ' ').trim();
// Nation signs of the game's font in front of a name; the pages' font has those of the Simplified names.
const SIGN = /^[^\p{L}\p{N}(（“"«'.【[]*/u;
export const splitSign = (name) => { const sign = SIGN.exec(name)[0]; return [sign, name.slice(sign.length)]; };
/** Words the pages compare the data with, or translate themselves (豹 2A6: the first target of /models/). */
export const KEEP = new Set(['豹 2A6', '指令', '半自动指令', '其他', '全部', '默认', '惯性导航', '卫星导航', '机库', '炮塔', '左侧', '右侧', '普通', '弹种', '武器默认']);

/** A row for a type of missiles, "atgm_tandem_tank/name": the site says 飛彈 there, the game 導彈 (which the names of missiles keep). */
const isMissileType = (key) => /^(?:aam|agm|sam|atgm)[_/](?:.*\/)?name$/.test(key);
/** A row for a round or a type of rounds: "76mm_gt4_he", "heat_tank/name". */
export const isRound = (key) => /^[^/]+\/name$|^\d[^/]*$/.test(key) && !isMissileType(key);
/** A word, not a designation: no letters and no figures. */
export const ordinary = (text) => !/[\p{Script=Latin}\d]/u.test(text);

const COUNTRIES = ['美国', '德国', '苏联', '英国', '日本', '中国', '意大利', '法国', '瑞典', '以色列'];

/** Weapons, rounds, stores, then maps and missions. */
const TABLES = ['units_weaponry.csv', 'units_modifications.csv', 'missions_locations.csv', 'missions_campaign.csv', 'missions_versus.csv', 'missions_chapters.csv', 'missions_single.csv', 'missions_dynamic.csv'];

/** key → { zh, tw } of a language table. */
export function tableRows(csv) {
  const [header, ...rows] = parseCsv(csv), at = (name) => header.findIndex((cell) => cell.replace(/[<>"]/g, '') === name), zh = at('Chinese'), tw = at('TChinese');
  if (zh < 0 || tw < 0) throw Error('A Chinese column is missing');
  return rows.filter((row) => row.length > Math.max(zh, tw) && row[0]).map((row) => ({ key: row[0], zh: clean(row[zh]), tw: clean(row[tw]) }));
}

/** The names a text is made of, the way traditional-names.ts takes it apart; undefined for a single name. */
export function split(text) {
  const joined = text.split(/ \+ | \/ | → | · |、/u);
  if (joined.length > 1) return joined;
  const part = /^(?:\d+ × |炮塔 — |默认：)(.+)$/u.exec(text)?.[1] ?? /^[\d.,/]+ 毫米 (.+)$/u.exec(text)?.[1] ?? /^(.+?)（[^（）]*）$/u.exec(text)?.[1];
  return part && [part];
}

// Simplified character → its Traditional forms, the usual one first, itself included when it is a Traditional
// character as well (里, 台); from the Windows character tables.
const FORMS = JSON.parse(readFileSync(new URL('./traditional-characters.json', import.meta.url), 'utf8'));
const SIMPLE = new Map(Object.entries(FORMS).flatMap(([zh, forms]) => [...forms].map((tw) => [tw, zh])));
/** Whether two characters are the same one, in either script: 发 and 發 are, 虎 and 豹 (another translation) are not. */
const sameCharacter = (zh, tw) => zh === tw || !!FORMS[zh]?.includes(tw);
const sameText = (zh, tw) => { const a = [...zh], b = [...tw]; return a.length === b.length && a.every((char, i) => sameCharacter(char, b[i])); };

/** convert(text): character by character, by the character before or after where one has several forms. */
export function singleForms() {
  const single = Object.entries(FORMS).filter(([character, forms]) => [...forms].length === 1 && forms !== character && !'狸痴琅准杆'.includes(character)); // characters Traditional texts use as well
  return [`${single.map(([character]) => character).join('')}药证`, `${single.map(([, form]) => form).join('')}藥證`]; // 葯 and 証 are rare variants
}

// New weapons stand in the Traditional column in English for a while ("AGM-154A JSOW guided cluster bomb").
const englishOnly = (zh, tw) => han.test(zh) && !han.test(tw) && /\b(?:bombs?|missiles?|cannon|gun|rockets?|torpedo|howitzer|munition|depth charge|machine gun|shell|mines?|pod)\b/i.test(tw);

export function characterConverter(pairs) {
  const single = new Map(), context = new Map(), add = (map, key, value) => { const counts = map.get(key) ?? map.set(key, new Map()).get(key); counts.set(value, (counts.get(value) ?? 0) + 1); };
  for (const [zh, tw] of pairs) {
    const a = [...zh], b = [...tw];
    if (a.length !== b.length) continue;
    a.forEach((char, i) => { if (!FORMS[char] || !sameCharacter(char, b[i])) return; add(single, char, b[i]); add(context, `${a[i - 1] ?? ''}${char}|`, b[i]); add(context, `|${char}${a[i + 1] ?? ''}`, b[i]); });
  }
  const usual = (counts) => [...counts].sort((x, y) => y[1] - x[1])[0];
  return (text) => { const a = [...text]; return a.map((char, i) => {
    if (!FORMS[char]) return char;
    if (!single.has(char)) return [...FORMS[char]][0];
    const near = [context.get(`${a[i - 1] ?? ''}${char}|`), context.get(`|${char}${a[i + 1] ?? ''}`)].filter(Boolean).map(usual).sort((x, y) => y[1] - x[1])[0];
    return (near && near[1] > 1 ? near : usual(single.get(char)))[0];
  }).join(''); };
}

/**
 * `texts`: every text of the site's data that can be a name; `messages`: the site's own Simplified → Traditional strings;
 * `others`: names by id of the vehicles that are in no tree (/gamedata/ lists radars, launchers, ships of the missions).
 */
export function build({ units, weapons, vehicleNames, others = {}, trees = {}, texts, messages }) {
  const sitePairs = Object.entries(messages).filter(([zh]) => !/[{}]/.test(zh));
  // Forms the game's Traditional column gets wrong now and then (强盗, 梅莱拉): characters the site always converts.
  const forms = new Map();
  for (const [zh, tw] of sitePairs) { const a = [...zh], b = [...tw]; if (a.length === b.length) a.forEach((char, i) => { if (FORMS[char] && sameCharacter(char, b[i])) (forms.get(char) ?? forms.set(char, new Set()).get(char)).add(b[i]); }); }
  // … and Simplified characters left standing (霹雳, 回旋镖), but not those it uses on purpose (坦克炮).
  const uses = { zh: new Map(), tw: new Map() };
  for (const column of ['zh', 'tw']) for (const text of new Set([...units, ...weapons].map((row) => splitSign(row[column])[1]))) for (const char of new Set(text)) if (FORMS[char]) uses[column].set(char, (uses[column].get(char) ?? 0) + 1);
  const left = (char) => FORMS[char] && !FORMS[char].includes(char) && !forms.get(char)?.has(char) && ((uses.tw.get(char) ?? 0) * 4 < (uses.zh.get(char) ?? 0) || (uses.tw.get(char) ?? 0) < 8);
  const byCharacter = characterConverter([...sitePairs, ...sitePairs, ...[...units, ...weapons].map(({ zh, tw }) => [zh, tw])]);
  const convert = (text) => byCharacter(text).replaceAll('后坐力', '後座力'); // the game's word; 后 is no Simplified character by itself
  // A character that is a Traditional one itself is right the way the game writes it (羽切松雄, 筑波, 御夫座).
  // Characters that are Simplified only: the game's column has 盗 and 秃 beside 盜 and 禿.
  const [simplified, traditional] = singleForms().map((text) => [...text]), sure = new Map(simplified.map((char, i) => [char, traditional[i]]));
  const correct = (text) => { const whole = [...convert(text)]; return [...text].map((char, i) => { if (FORMS[char]?.includes(char)) return char; if (sure.has(char)) return sure.get(char); const only = forms.get(char); return only?.size === 1 ? [...only][0] : left(char) ? whole[i] : char; }).join(''); };

  /** The site's own form of an ordinary word; the game's of a name, and so of a round if it is in Chinese at all. */
  const formOf = (zh, tw, round = false) => (ordinary(zh) && Object.hasOwn(messages, zh) && !(round && han.test(tw)) ? messages[zh] : tw);
  const names = new Map(), vehicles = {}, byKey = new Map([...units.map((row) => [row.key.toLowerCase(), row]), ...units.map((row) => [row.key, row])]);
  const put = (zh, tw) => { if (zh !== tw && han.test(zh) && !KEEP.has(zh) && !names.has(zh)) names.set(zh, tw); };
  // Vehicles: the game's name in the tree first, then its other forms (scoreboard, full and short names).
  // The last form (_2) of tanks and ships is their class, shared by hundreds: one wrong row (Ikv 73: 中型坦克 → 自行火炮) must
  // not rename all of them. The same word in Traditional characters counts, else the usual one.
  const chosen = new Map(), classes = new Map(), own = new Set();
  for (const [id, zh] of Object.entries(vehicleNames)) {
    const rows = ['shop', '0', '1', '2'].map((suffix) => byKey.get(`${id}_${suffix}`)).filter((row) => row?.tw);
    const row = rows.find((entry) => entry.zh === clean(zh));
    const [sign, bare] = splitSign(zh);
    // Designations in letters stay as they are; the game's columns differ there only in dots and spaces.
    let tw = row && (han.test(row.zh) || han.test(row.tw)) ? sign + correct(splitSign(row.tw)[1]) : sign + convert(bare);
    chosen.set(id, { zh, tw, sign, bare });
    for (const other of rows) if (han.test(other.zh)) {
      const official = splitSign(other.zh)[0] + correct(splitSign(other.tw)[1]);
      put(other.zh, official);
      if (!other.key.endsWith('_2') || !ordinary(other.zh)) { own.add(other.zh); continue; }
      const counts = classes.get(other.zh) ?? classes.set(other.zh, new Map()).get(other.zh);
      counts.set(official, (counts.get(official) ?? 0) + 1);
    }
  }
  for (const [zh, counts] of classes) if (!own.has(zh)) { names.delete(zh); put(zh, formOf(zh, [...counts].sort((a, b) => sameText(zh, b[0]) - sameText(zh, a[0]) || b[1] - a[1])[0][0])); }
  // Two vehicles of a tree that only the Simplified names tell apart keep that difference.
  for (const ids of Object.values(trees)) {
    const same = new Map();
    for (const id of ids) if (chosen.has(id)) (same.get(chosen.get(id).tw) ?? same.set(chosen.get(id).tw, []).get(chosen.get(id).tw)).push(id);
    for (const group of same.values()) if (new Set(group.map((id) => chosen.get(id).zh)).size > 1) for (const id of group) { const entry = chosen.get(id); entry.tw = entry.sign + convert(entry.bare); }
  }
  for (const { zh, tw } of chosen.values()) if (han.test(zh)) { names.delete(zh); }
  for (const { zh, tw } of chosen.values()) put(zh, tw);
  // /models/ has the same names without the nation sign; not where another vehicle has that very name (␗米格-17 is 殲-4, 米格-17 is not).
  const taken = new Set([...chosen.values()].map((entry) => entry.zh));
  for (const { tw, sign, bare } of chosen.values()) if (sign && tw.startsWith(sign) && !taken.has(bare)) put(bare, tw.slice(sign.length));
  // Where the game has these in English only (3K60 "Bal" coastal defense missile system), the Chinese name is converted.
  // Names that are the same in both scripts stay as they are.
  for (const [id, zh] of Object.entries(others)) {
    if (![...zh].some((char) => FORMS[char] && !FORMS[char].includes(char)) || Object.hasOwn(messages, zh)) continue;
    const row = ['shop', '0', '1'].map((suffix) => byKey.get(`${id}_${suffix}`)).find((entry) => entry?.zh === clean(zh) && han.test(entry.tw)), [sign, bare] = splitSign(zh);
    put(zh, sign + (row ? correct(splitSign(row.tw)[1]) : convert(bare)));
  }
  for (const [id, { zh, tw }] of chosen) if (!KEEP.has(zh) && (names.get(zh) ?? zh) !== tw) vehicles[id] = tw;

  // Weapons, rounds and stores that the site's data names.
  const plain = (key) => (/^weapons\/[^/]+$|^[^/]+\/name$|^modification\/[^/]+$/.test(key) ? 0 : 1), official = new Map();
  for (const row of weapons) if (han.test(row.zh) && row.tw && !/\/desc|%s/.test(row.key + row.zh)) (official.get(row.zh) ?? official.set(row.zh, []).get(row.zh)).push(row);
  // The site drops the kind from missile names: AIM-9L 响尾蛇 [空对空导弹], 9M120 攻击 反坦克[导弹].
  const endings = [[/ ?(?:空对空|空对地|地对空|反舰|反坦克)导弹$/u, / ?(?:空對空|空對地|地對空|反艦|反坦克|反戰車)(?:導彈|飛彈)$/u], [/ ?导弹$/u, / ?(?:導彈|飛彈)$/u]];
  const shortened = new Map();
  for (const [zh, rows] of official) for (const [ending, traditional] of endings) if (ending.test(zh) && traditional.test(rows[0].tw)) shortened.set(zh.replace(ending, ''), rows[0].tw.replace(traditional, ''));
  // Several rows for one text: a plain name first, and not one with a remark of its own (尾翼穩定脫殼穿甲彈（鎢芯短桿）) or without Chinese.
  const remark = (row) => (!han.test(row.tw) || (/[（(]/.test(row.tw) && !/[（(]/.test(row.zh)) ? 1 : 0);
  /** The game's name for a text, if it has one in Chinese. */
  const officialName = (text) => {
    const rows = official.get(text) ?? [], row = rows.toSorted((a, b) => plain(a.key) - plain(b.key) || remark(a) - remark(b))[0];
    if (!row || englishOnly(text, row.tw)) return;
    let tw = correct(row.tw);
    // The game writes 炮 and now and then 砲; modifications stand between texts of the site, which has 炮 only.
    if (row.key.startsWith('modification/')) tw = tw.replaceAll('砲', '炮');
    if (isMissileType(row.key)) tw = tw.replaceAll('導彈', '飛彈');
    return { tw: formOf(text, tw, rows.some((entry) => isRound(entry.key))), round: rows.some((entry) => isRound(entry.key)) };
  };
  const converted = [];
  const add = (text) => {
    if (!han.test(text) || names.has(text) || KEEP.has(text)) return;
    const known = officialName(text);
    if (known) return put(text, known.tw);
    // A text made of other names is put together on the page.
    const parts = split(text);
    if (parts) return parts.forEach(add);
    if (Object.hasOwn(messages, text)) return;
    // "M-PzGr 半穿甲燃烧曳光榴弹": the type at the end has its name.
    const space = text.lastIndexOf(' '), type = space > 0 ? officialName(text.slice(space + 1)) : undefined;
    const tw = shortened.has(text) ? correct(shortened.get(text)) : type?.round ? `${convert(text.slice(0, space))} ${type.tw}` : convert(text);
    if (tw !== text) { put(text, tw); if (!shortened.has(text)) converted.push(text); }
  };
  for (const text of texts) add(clean(text));
  // The pages look for a name as the data writes it, some with a double or a fixed space ("NOMADS  地对空导弹").
  for (const text of texts) if (text !== clean(text)) for (const raw of [text, text.replace(/^[\d.,/]+ 毫米 /u, '')]) { const tw = names.get(clean(raw)); if (tw) put(raw, tw); }
  const characters = {};
  for (const tw of [...names.values(), ...Object.values(vehicles)]) for (const char of tw) if (SIMPLE.has(char)) characters[char] = SIMPLE.get(char);
  const sorted = (object) => Object.fromEntries(Object.entries(object).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return { vehicles: sorted(vehicles), names: sorted(Object.fromEntries(names)), countries: Object.fromEntries(COUNTRIES.filter((name) => messages[name]).map((name) => [name, messages[name]])), characters: sorted(characters), converted };
}

const NAME_FIELDS = /^(?:name|name_zh|nameZh|zh|weapon|weapon_zh|belt|rounds|options|presets|required_mod_name_zh|modelZh)$/;
/** Texts under the name fields of a data file. */
export function namesIn(value, found = new Set(), field = '') {
  if (typeof value === 'string') { if (NAME_FIELDS.test(field) && han.test(value) && value.length < 160) found.add(value); }
  else if (Array.isArray(value)) for (const entry of value) namesIn(entry, found, field);
  else if (value && typeof value === 'object') for (const [key, entry] of Object.entries(value)) namesIn(entry, found, field === 'missionNames' ? 'name' : key);
  return found;
}

/** The map files with names. A run of single steps has none in its folder: then those of the live release (MAP_IMAGE_ROOT). */
export function mapFiles(folders = ['Data', process.env.MAP_IMAGE_ROOT]) {
  return ['ground', 'air-sim', 'air-replay'].map((name) => folders.filter(Boolean).map((folder) => `${folder}/maps/${name}.json`).find((file) => existsSync(file))).filter(Boolean);
}

export async function main(folder) {
  const read = async (file) => JSON.parse(await readFile(file, 'utf8'));
  const { commit, entries } = await read('Data/datamine/vehicles/index.json');
  const table = async (name) => {
    if (folder) return tableRows(await readFile(`${folder}/${name}`, 'utf8'));
    const response = await fetch(`https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/lang.vromfs.bin_u/lang/${name}`);
    if (!response.ok) throw Error(`${name}: ${response.status}`);
    return tableRows(await response.text());
  };
  const messages = existsSync('src/shared/site-messages.zh-TW.json') ? await read('src/shared/site-messages.zh-TW.json') : await read(new URL('./site-messages.zh-TW.json', import.meta.url));
  const texts = new Set(), trees = {};
  for (const file of (await readdir('Data')).filter((name) => name.endsWith('.json') && !/^(?:mod-names-|names-|vehicle-names-)/.test(name))) {
    const data = await read(`Data/${file}`);
    namesIn(data, texts);
    if (/-(?:ground|aviation|helicopter|ship|boat)\.json$/.test(file)) trees[file] = data.vehicles.map((vehicle) => vehicle.unit_id);
  }
  for (const file of mapFiles()) namesIn(await read(file), texts);
  // Guns on /models/ that are in no tree (73 毫米 SPG-9 …).
  for (const name of ['targets', 'attackers']) {
    const file = ['Data', process.env.MAP_IMAGE_ROOT].filter(Boolean).map((folder) => `${folder}/shot/${name}.json`).find((path) => existsSync(path));
    if (file) namesIn(await read(file), texts);
  }
  const ammunition = await read('Data/datamine/ammunition/index.json');
  namesIn(ammunition, texts);
  for (const name of Object.values(ammunition.typeNames ?? {})) texts.add(name);
  for (const name of Object.values((await read('Data/loadout-names-zh.json')).names)) texts.add(name);
  const result = build({ units: await table('units.csv'), weapons: (await Promise.all(TABLES.map(table))).flat(),
    vehicleNames: (await read('Data/vehicle-names-zh.json')).vehicles, others: Object.fromEntries(entries.map((entry) => [entry.id.toLowerCase(), entry.name])), trees, texts, messages });
  if (Object.keys(result.names).length < 4000) throw Error(`Only ${Object.keys(result.names).length} names`);
  const { converted, ...file } = result, target = 'Data/names-zh-TW.json';
  await writeFile(`${target}.next`, `${JSON.stringify({ source: 'units*.csv, missions*.csv (TChinese)', commit, ...file, simplified: singleForms() }, null, 1)}\n`);
  await rename(`${target}.next`, target);
  console.log(`names ${Object.keys(file.names).length}, vehicles by id ${Object.keys(file.vehicles).length}, characters ${Object.keys(file.characters).length}, converted by character ${converted.length}`);
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2]);
