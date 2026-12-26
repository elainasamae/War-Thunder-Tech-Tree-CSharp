import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, build, caliberOf, chineseNames, languageRows, termsOf, withoutCaliber } from '../tools/build-mod-names.mjs';

const header = ['ID|readonly|noverify', ...new Set(Object.values(LANGUAGES)), 'Chinese'].map((name) => `"<${name}>"`).join(';');
const line = (id, en, zh, other = (code) => `${code} ${en}`) => [id, ...Object.keys(LANGUAGES).map((code) => (code === 'en' ? en : other(code))), zh].map((text) => `"${text}"`).join(';');
const table = (...lines) => languageRows([header, ...lines].join('\n'));
const mods = table(line('modification/tracks', 'Tracks', '履带'), line('modification/other_tracks', 'Tracks', '履带', (code) => `${code} other`),
  line('modification/_belt_pack', 'Offensive %s mm belts', '%s 毫米前射武器弹链'));
const weapons = table(line('weapons/gun', '20 mm Gun cannon', '20 毫米 某 机炮'), line('weapons/gun/short', 'Gun', '20 毫米 某 机炮'), line('ap/name', 'AP', '穿甲弹'), line('weapons/aam', 'AAM', '某导弹'));
const mod = (mod_id, name, extra) => ({ mod_id, name, ...extra });
const vehicle = (...list) => ({ categories: [{ mods: list }] });

test('names come from the row of the modification, belts from the pattern with the caliber', () => {
  const { result } = build([vehicle(mod('tracks', 'Tracks'), mod('hispano_belt_pack', 'Offensive 20 mm belts'), mod('shell', 'M107 (PF)')), vehicle(mod('tracks', 'Tracks'), mod('other_tracks', 'Tracks'))], mods, weapons);
  assert.deepEqual(result.de.mods, { 'Offensive 20 mm belts': 'de Offensive 20 mm belts', Tracks: 'de Tracks' });
  assert.deepEqual(result.de.ids, { other_tracks: 'de other' });
  assert.deepEqual(result.en.mods, {});
});

test('weapons, rounds and stores are translated by their Chinese name, combined ones part by part', () => {
  const data = mod('x', 'X', { ammunition: [{ weapon: '20 毫米 某 机炮', belts: [{ name: 'AP', rounds: ['20 毫米 穿甲弹'] }] }], stores: { options: ['20 毫米 某 机炮 + 某导弹', '无名炸弹'] } });
  assert.ok(termsOf(data).includes('某导弹'));
  const { result, unknown } = build([vehicle(data)], mods, weapons);
  assert.deepEqual(result.fr.terms, { '20 毫米 某 机炮': 'fr 20 mm Gun cannon', 某导弹: 'fr AAM', 穿甲弹: 'fr AP' });
  assert.deepEqual(unknown, ['20 毫米 某 机炮 + 某导弹', '无名炸弹']);
});

test('a round name shared by several calibers never brings another caliber along', () => {
  const rows = table(line('a', '460 mm Type 91 AP', '九一式穿甲弹', () => '460 mm Type 91 AP'), line('b', '155 mm Type 91 APHE', '九一式穿甲弹', () => '155-мм Тип 91 APHE'));
  const guns = [410, 155].map((caliber) => ({ weapon: `${caliber} mm gun`, belts: [{ name: 'AP', rounds: [`${caliber} 毫米 九一式穿甲弹`] }] }));
  const { result } = build([vehicle(mod('x', 'X', { ammunition: guns }))], mods, rows);
  assert.deepEqual(result.ru.terms, { '155 毫米 九一式穿甲弹': '155 мм Тип 91 APHE', 九一式穿甲弹: 'Type 91 AP' });
  assert.equal(caliberOf('16-inch Mark IIb APCBC'), 406.4);
  assert.equal(withoutCaliber('12,7-мм БЗТ'), 'БЗТ');
});

test('ammunition packs are named after rounds, rows of the weapon table', () => {
  const { result } = build([vehicle(mod('75mm_ammo_pack', 'M61 shot'))], mods, table(line('75mm_m61/short', 'M61 shot', '短'), line('75mm_m61', 'M61 shot', 'M61')));
  assert.equal(result.ru.mods['M61 shot'], 'ru M61 shot');
});

test('Chinese pages show the game\'s names; the site\'s own stay where the game has no Chinese text', () => {
  const rows = table(line('modification/tracks', 'Tracks', '履带'), line('modification/tusk', 'TUSK', 'TUSK'), line('modification/_belt_pack', 'Offensive %s mm belts', '%s 毫米前射武器弹链'),
    line('modification/sight_a', 'Sight', '瞄准镜甲'), line('modification/sight_b', 'Sight', '瞄准镜乙'));
  const previous = { note: 'x', commit: 'old', categories: { Mobility: '机动性' }, keepEnglish: ['Tracks', 'M1'], mods: { Tracks: '旧履带', TUSK: '城市生存套件', Sight: '瞄准镜', Gone: '旧' } };
  const zh = chineseNames([vehicle(mod('tracks', 'Tracks'), mod('tusk', 'TUSK'), mod('gun_belt_pack', 'Offensive 20 mm belts'), mod('sight_a', 'Sight'), mod('sight_b', 'Sight'))], rows, new Map(), previous);
  // The page looks for the English name before the id, so a shared name with two meanings is listed by id only.
  assert.deepEqual(zh, { note: 'x', categories: { Mobility: '机动性' }, keepEnglish: ['M1'], mods: { Gone: '旧', 'Offensive 20 mm belts': '20 毫米前射武器弹链', TUSK: '城市生存套件', Tracks: '履带', sight_a: '瞄准镜甲', sight_b: '瞄准镜乙' } });
});
