// Modification names, and the weapons, belts, rounds and stores named in the modification data, in every page
// language: Data/mod-names-<language>.json. The data itself carries the wiki's English names (mods[].name) and the
// game's Chinese ones (mods[].name_zh, ammunition, stores); all other languages come from the game's own tables
// (units_modifications.csv, units_weaponry.csv). A name the game does not translate is left out: the page then
// shows the English one.
// mod-names-zh.json is keyed by English name, or by mod_id where vehicles share an English name for different things.
// The site's own Chinese wording stays only where the game has no Chinese text (TUSK → 城市生存套件).
//   { mods: { "<English name>": "…" }, ids: { "<mod_id>": "…" (where a shared name has another translation) },
//     terms: { "<Chinese name>": "…" } }
// Runs in the nightly datamine update after update-modifications.mjs (SITE_DATA), by hand:
//   node tools/build-mod-names.mjs [folder with the two CSV files]
import { readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isRound, ordinary, singleForms } from './build-traditional-names.mjs';
import { parseCsv } from './missile-catalog.mjs';

export const LANGUAGES = { en: 'English', de: 'German', es: 'Spanish', fr: 'French', ja: 'Japanese', ko: 'Korean', pl: 'Polish', pt: 'Portuguese', ru: 'Russian', 'zh-TW': 'TChinese' };
const han = /\p{Script=Han}/u;
const clean = (text) => String(text ?? '').replace(/\\[nt]/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/[\s\u00a0]+/g, ' ').trim();

// In the Japanese columns \t marks where a line may break inside a word; it is no space (貨物\tトラック).
const cleanFor = (code, text) => clean(code === 'ja' ? String(text ?? '').replace(/\\t/g, '') : text);

/** The rows of a language table: key → { zh, en, de, … }. */
export function languageRows(csv) {
  const [header, ...rows] = parseCsv(csv), at = (name) => header.findIndex((cell) => cell.replace(/[<>"]/g, '') === name);
  const columns = Object.entries({ ...LANGUAGES, zh: 'Chinese' }).map(([code, name]) => [code, at(name)]);
  if (columns.some(([, index]) => index < 0)) throw Error('A language column is missing');
  return new Map(rows.filter((row) => row.length > 2 && row[0]).map((row) => [row[0], Object.fromEntries(columns.map(([code, index]) => [code, cleanFor(code, row[index])]))]));
}

// The game's Traditional column has some Simplified characters left (附加装甲套件, 奥托), and 砲 here and there for its usual 炮:
// modifications stand between texts of the site, which has 炮 only. Names of weapons keep theirs.
const [simplified, traditional] = singleForms().map((text) => [...text]), FORMS = new Map(simplified.map((character, index) => [character, traditional[index]]));
export const traditionalName = (text, modification = false) => { const name = [...text].map((character) => FORMS.get(character) ?? character).join(''); return modification ? name.replaceAll('砲', '炮') : name; };

// "Offensive 20 mm belts": the game builds these names from a pattern and the caliber.
const PATTERNS = ['_belt_pack', '_turret_belt_pack', '_new_gun', '_new_gun/cannon', '_turret_new_gun', '_turret_new_gun/cannon'].map((id) => `modification/${id}`);
const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** name(mod_id, English name) → the game's row for a modification, or undefined. Ammunition packs have names of rounds (M61 shot), rows of `weaponRows`. */
export function modificationNames(rows, weaponRows = new Map()) {
  const byEnglish = new Map(), byId = new Map(), rounds = new Map();
  for (const [key, row] of weaponRows) if (row.en && !/\/(?:short|desc)$/.test(key) && !rounds.has(row.en)) rounds.set(row.en, row);
  for (const [key, row] of rows) {
    byId.set(key.toLowerCase(), row);
    if (row.en && (key.startsWith('modification/') || key.endsWith('/name')) && !byEnglish.has(row.en)) byEnglish.set(row.en, row);
  }
  const patterns = PATTERNS.map((key) => rows.get(key)).filter(Boolean).map((row) => ({ row, test: new RegExp(`^${row.en.split('%s').map(literal).join('([\\d.,]+)')}$`) }));
  return (id, name) => {
    const own = [`modification/${id}`, `${id}/name`].map((key) => byId.get(key.toLowerCase())).find((row) => row?.en === name) ?? byEnglish.get(name);
    if (own) return own;
    for (const { row, test } of patterns) {
      const caliber = test.exec(name)?.[1];
      if (caliber) return Object.fromEntries(Object.entries(row).map(([code, text]) => [code, text.replace('%s', caliber)]));
    }
    return rounds.get(name);
  };
}

/** mod-names-zh.json: the page looks for the English name first, then for the mod_id. */
export function chineseNames(vehicles, modificationRows, weaponRows, previous) {
  const nameOf = modificationNames(modificationRows, weaponRows), found = new Map(), mods = { ...previous.mods };
  for (const vehicle of vehicles) for (const category of vehicle.categories ?? []) for (const { mod_id, name } of category.mods ?? []) {
    const text = nameOf(mod_id, name)?.zh;
    if (text && han.test(text)) (found.get(name) ?? found.set(name, new Map()).get(name)).set(mod_id, text);
  }
  for (const [name, byId] of found) {
    if (new Set(byId.values()).size === 1) { mods[name] = [...byId.values()][0]; continue; }
    delete mods[name];
    for (const [id, text] of byId) mods[id] = text;
  }
  const { commit, ...rest } = previous;
  return { ...rest, keepEnglish: (previous.keepEnglish ?? []).filter((name) => !Object.hasOwn(mods, name)), mods: Object.fromEntries(Object.entries(mods).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) };
}

const chinese = (list) => list.filter((text) => typeof text === 'string').map((text) => text.trim()).filter((text) => han.test(text));
/** The Chinese weapon and store names of a modification, one by one ("A + B" are two), and its belts and rounds. */
export const termsOf = (mod) => chinese([...(mod.ammunition ?? []).map((gun) => gun.weapon), ...Object.values(mod.stores ?? {}).flat()]
  .flatMap((text) => (typeof text === 'string' ? [text, ...text.split(/ \+ | \/ /)] : [])));
export const roundsOf = (mod) => chinese((mod.ammunition ?? []).flatMap((gun) => (gun.belts ?? []).flatMap((belt) => [belt.name, ...(belt.rounds ?? [])])));

// "460 mm Type 91 APCBC", "460-мм …": Chinese round names leave the caliber out, and guns of several calibers share them.
const CALIBER = /^[\d.,/]+[\s-]*(?:mm|cm|in(?:ch(?:es)?)?|мм|см|дюйм\p{L}*|Zoll|インチ|인치|吋|英寸|英吋|公釐|毫米)(?:[\s-]+|(?=\p{L}))/iu;
export const withoutCaliber = (text) => text.replace(CALIBER, '') || text;
/** The caliber at the start of an English round name in millimetres. */
export function caliberOf(text) {
  const [, number, unit] = /^([\d.,]+)[\s-]*(mm|cm|in)/i.exec(text) ?? [];
  return number && Number(number.replace(',', '.')) * { mm: 1, cm: 10, in: 25.4 }[unit.toLowerCase()];
}
const MILLIMETRES = { ru: 'мм', 'zh-TW': '毫米' };

/** `words`: the site's own Simplified → Traditional strings; ordinary words have their form (推土铲, in the game's column 鏟鏟; 夜视仪: NVD), rounds the game's (碎甲弹: 黏著榴彈). */
export function build(vehicles, modificationRows, weaponRows, words = {}) {
  const nameOf = modificationNames(modificationRows, weaponRows), names = new Map(), terms = new Set(), rounds = new Set(), modificationTerms = new Set();
  for (const vehicle of vehicles) for (const category of vehicle.categories ?? []) for (const mod of category.mods ?? []) {
    const byId = names.get(mod.name) ?? names.set(mod.name, new Map()).get(mod.name);
    byId.set(mod.mod_id, (byId.get(mod.mod_id) ?? 0) + 1);
    for (const term of termsOf(mod)) terms.add(term);
    for (const round of roundsOf(mod)) rounds.add(round);
    if (typeof mod.name_zh === 'string' && han.test(mod.name_zh)) { terms.add(mod.name_zh); modificationTerms.add(mod.name_zh); }
  }
  // The game's rows by their Chinese text; plain weapon names before the short and descriptive ones.
  const byChinese = new Map(), plain = (key) => (/^weapons\/[^/]+$|^[^/]+\/name$|^modification\/[^/]+$/.test(key) ? 0 : 1);
  for (const [key, row] of [...weaponRows, ...modificationRows]) if (row.zh && han.test(row.zh)) (byChinese.get(row.zh) ?? byChinese.set(row.zh, []).get(row.zh)).push([key, row]);
  const candidates = (term) => (byChinese.get(term) ?? []).toSorted((a, b) => plain(a[0]) - plain(b[0]) || a[1].en.length - b[1].en.length).map(([, row]) => row);
  const remark = (row) => (/[（(]/.test(row['zh-TW']) && !/[（(]/.test(row.zh) ? 1 : 0); // 尾翼穩定脫殼穿甲彈（鎢芯短桿）
  const result = {}, unknown = new Set();
  for (const code of Object.keys(LANGUAGES)) {
    const mods = {}, ids = {}, translated = {};
    const textOf = (row) => (row && code === 'zh-TW' && ordinary(row.zh) && Object.hasOwn(words, row.zh) && !(han.test(row[code]) && byChinese.get(row.zh)?.some(([key]) => isRound(key))) ? words[row.zh] : row?.[code]);
    if (code !== 'en') for (const [name, byId] of names) {
      const texts = new Map();
      for (const [id, count] of byId) { const text = textOf(nameOf(id, name)); if (text) texts.set(text, (texts.get(text) ?? 0) + count); }
      const usual = [...texts].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (!usual) continue;
      if (usual !== name) mods[name] = usual;
      for (const id of byId.keys()) { const text = textOf(nameOf(id, name)); if (text && text !== usual) ids[id] = text; }
    }
    for (const term of terms) {
      const text = candidates(term)[0]?.[code];
      if (text) translated[term] = text;
      else unknown.add(term);
    }
    // "20 毫米 穿甲曳光弹": the page puts caliber and kind together, so the kind is enough, without a caliber of its
    // own. Where the gun's caliber has another round of that name, the whole text gets a line as well.
    for (const round of rounds) {
      const [, caliber, kind = round] = /^([\d.,/]+) 毫米 (.+)$/u.exec(round) ?? [], rows = candidates(kind).toSorted((a, b) => (code === 'zh-TW' ? remark(a) - remark(b) : 0));
      const usual = rows.find((row) => !CALIBER.test(row.en)) ?? rows[0];
      if (!usual?.[code]) { if (!han.test(kind)) continue; unknown.add(round); continue; }
      translated[kind] = withoutCaliber(usual[code]);
      const own = caliber && rows.find((row) => Math.abs((caliberOf(row.en) ?? 0) - Number(caliber.replace(',', '.'))) < 1.5);
      if (own?.[code] && withoutCaliber(own[code]) !== translated[kind]) translated[round] = `${caliber} ${MILLIMETRES[code] ?? 'mm'} ${withoutCaliber(own[code])}`;
    }
    if (code === 'zh-TW') for (const [names, modification] of [[mods, () => true], [ids, () => true], [translated, (term) => modificationTerms.has(term)]]) for (const key in names) names[key] = traditionalName(names[key], modification(key));
    const sorted = (object) => Object.fromEntries(Object.entries(object).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    result[code] = { mods: sorted(mods), ids: sorted(ids), terms: sorted(translated) };
  }
  return { result, unknown: [...unknown] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const commit = process.env.DATAMINE_COMMIT || JSON.parse(await readFile('Data/datamine/vehicles/index.json', 'utf8')).commit, folder = process.argv[2];
  const table = async (name) => {
    if (folder) return languageRows(await readFile(`${folder}/${name}`, 'utf8'));
    const response = await fetch(`https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/lang.vromfs.bin_u/lang/${name}`);
    if (!response.ok) throw Error(`${name}: ${response.status}`);
    return languageRows(await response.text());
  };
  const dir = process.env.MOD_DATA_DIR || 'Data', vehicles = [];
  for (const file of (await readdir(dir)).filter((name) => name.endsWith('-mods.json'))) vehicles.push(...Object.values(JSON.parse(await readFile(`${dir}/${file}`, 'utf8')).vehicles));
  const messages = existsSync('src/shared/site-messages.zh-TW.json') ? 'src/shared/site-messages.zh-TW.json' : new URL('./site-messages.zh-TW.json', import.meta.url);
  const rows = [await table('units_modifications.csv'), await table('units_weaponry.csv')];
  const { result, unknown } = build(vehicles, ...rows, JSON.parse(await readFile(messages, 'utf8')));
  const write = async (code, data) => { const target = `Data/mod-names-${code}.json`; await writeFile(`${target}.next`, JSON.stringify(data, null, 1) + '\n'); await rename(`${target}.next`, target); };
  for (const [code, names] of Object.entries(result)) await write(code, { source: 'units_modifications.csv, units_weaponry.csv', commit, ...names });
  const chinese = chineseNames(vehicles, ...rows, JSON.parse(await readFile('Data/mod-names-zh.json', 'utf8')));
  await write('zh', { ...chinese, commit });
  console.log(`zh: ${Object.keys(chinese.mods).length} modifications`);
  console.log(Object.entries(result).map(([code, names]) => `${code}: ${Object.keys(names.mods).length} modifications, ${Object.keys(names.ids).length} by id, ${Object.keys(names.terms).length} other names`).join('\n'));
  console.log(`without an official name: ${unknown.length}: ${unknown.slice(0, 40).join(' | ')}`);
}
