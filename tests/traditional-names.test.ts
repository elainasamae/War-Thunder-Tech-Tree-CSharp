import { test } from 'node:test';
import assert from 'node:assert/strict';
import { traditionalData, traditionalName, type TraditionalNames, traditionalText } from '../src/shared/traditional-names';
// @ts-expect-error a plain module
import { build, characterConverter, isRound, mapFiles, namesIn, splitSign, tableRows, singleForms } from '../tools/build-traditional-names.mjs';

const table: TraditionalNames = {
  vehicles: { 'b-17e': 'B-17E 空中堡壘' }, countries: { 瑞典: '瑞典', 德国: '德國' }, characters: { 殲: '歼' },
  names: { '歼-10A': '殲-10A', '20 毫米 M61A1 机炮': '20 毫米 M61A1 機炮', 太空飞鼠火箭弹: '太空飛鼠火箭彈', 穿甲弹: '穿甲彈', 豹2: '豹2 改' },
};

test('names put together by the site are replaced part by part, unknown parts stay', () => {
  for (const [text, expected] of [['歼-10A', '殲-10A'], ['7 × 太空飞鼠火箭弹 + 20 毫米 M61A1 机炮', '7 × 太空飛鼠火箭彈 + 20 毫米 M61A1 機炮'], ['默认：太空飞鼠火箭弹', '默认：太空飛鼠火箭彈'],
    ['炮塔 — 2 × 20 毫米 M61A1 机炮', '炮塔 — 2 × 20 毫米 M61A1 機炮'], ['35 毫米 穿甲弹', '35 毫米 穿甲彈'], ['歼-10A（德国）', '殲-10A（德國）'], ['没有的名称', '没有的名称'], ['M1A2', 'M1A2']])
    assert.equal(traditionalName(table, text), expected);
});

test('data keeps its shape; vehicles without Chinese in their Simplified name go by id', () => {
  assert.deepEqual(traditionalData(table, { targets: [{ id: 'b-17e', name: 'B-17E', rank: 1 }, { unit_id: 'b-17e', name: 'B-17E', name_zh: 'B-17E' }, { id: 'x', name: '歼-10A', list: [null, 3, '穿甲弹'] }] }),
    { targets: [{ id: 'b-17e', name: 'B-17E 空中堡壘', rank: 1 }, { unit_id: 'b-17e', name: 'B-17E', name_zh: 'B-17E 空中堡壘' }, { id: 'x', name: '殲-10A', list: [null, 3, '穿甲彈'] }] });
  assert.deepEqual(traditionalData(table, { vehicles: { 'b-17e': 'B-17E', j_10a: '歼-10A' }, english: { 'b-17e': 'B-17E' } }, true),
    { vehicles: { 'b-17e': 'B-17E 空中堡壘', j_10a: '殲-10A' }, english: { 'b-17e': 'B-17E' } });
});

test('the generator takes the official names, keeps signs and designations, and converts the rest', () => {
  const row = (key: string, zh: string, tw: string) => ({ key, zh, tw });
  const units = [row('j_10a_shop', '歼-10A', '殲-10A'), row('b-17e_shop', 'B-17E', 'B-17E 空中堡壘'), row('bf-110c-7_shop', 'Bf 110 C-7', 'Bf 110 C-4'), row('f_16_x_shop', '▄战隼', '▀ 戰隼'),
    row('a_1_shop', '豹 IIN(C)', '豹 IIN'), row('a_2_shop', '豹 IIN(M)', '豹 IIN'), row('j_10a_0', '歼十甲', '殲十甲')];
  const weapons = [row('weapons/aim9', 'AIM-9L 响尾蛇 空对空导弹', 'AIM-9L 響尾蛇 空對空飛彈'), row('weapons/browning', '勃朗宁 机枪', '白朗寧 機槍')];
  const vehicleNames = { j_10a: '歼-10A', 'b-17e': 'B-17E', 'bf-110c-7': 'Bf 110 C-7', f_16_x: '▄战隼', a_1: '豹 IIN(C)', a_2: '豹 IIN(M)' };
  const { vehicles, names, characters } = build({ units, weapons, vehicleNames, trees: { 'usa-aviation.json': ['a_1', 'a_2'] }, texts: new Set(['2 × AIM-9L 响尾蛇', '勃朗宁 机枪', '指令', '发射']), messages: { 机炮发射: '機炮發射', 德国: '德國' } });
  assert.deepEqual(vehicles, { 'b-17e': 'B-17E 空中堡壘' });
  assert.deepEqual(names, { 'AIM-9L 响尾蛇': 'AIM-9L 響尾蛇', '▄战隼': '▄戰隼', 战隼: '戰隼', "勃朗宁 机枪": '白朗寧 機槍', 发射: '發射', '歼-10A': '殲-10A', 歼十甲: '殲十甲' });
  assert.equal(characters['殲'], '歼');
  assert.deepEqual(splitSign('␗歼-10A'), ['␗', '歼-10A']);
});

test('only forms of the same character are learned, by their neighbours', () => {
  const convert = characterConverter([['头发', '頭髮'], ['头发', '頭髮'], ['发射', '發射'], ['发射', '發射'], ['虎式', '豹式'], ['机炮', '機炮']]);
  assert.equal(convert('理发、发射、头发、虎式机炮'), '理髮、發射、頭髮、虎式機炮');
});

test('rounds keep the game\'s names, missiles and ordinary words have the site\'s', async () => {
  const { readFileSync } = await import('node:fs');
  const row = (key: string, zh: string, tw: string) => ({ key, zh, tw });
  const weapons = [row('hesh_tank/name', '碎甲弹', '黏著榴彈'), row('60mm_oto_he', '榴弹', '高爆彈'), row('100mm_gr_mod914', '榴弹', '榴彈'), row('atgm_tank/name', '反坦克导弹', '反坦克導彈'), row('modification/tank_bulldozer_blade', '推土铲', '鏟鏟'),
    // Several rows for one text: neither the one with a remark nor the one in English.
    row('apds_fs_tungsten_l10_l15_tank/name', '尾翼稳定脱壳穿甲弹', '尾翼穩定脫殼穿甲彈（鎢芯短杆）'), row('apds_fs_tank/name', '尾翼稳定脱壳穿甲弹', '尾翼穩定脫殼穿甲彈'), row('dt_aero/name', '通用', 'Universal'), row('sap_hei_t/name', '半穿甲燃烧曳光榴弹', '半穿甲燃燒曳光高爆彈'), row('sap_hei_t_m_pzgr/name', 'M-PzGr 半穿甲燃烧曳光榴弹', 'SAPHEI-T shell M-PzGr'), row('atgm_vt_fuze_tank/name', '反坦克导弹 (近炸引信)', '反坦克導彈 (VT)')];
  const own = { 碎甲弹: '碎甲彈', 榴弹: '榴彈', 反坦克导弹: '反坦克飛彈', 推土铲: '推土鏟', 尾翼稳定脱壳穿甲弹: '尾翼穩定脫殼穿甲彈', 通用: '通用' };
  const { names } = build({ units: [], weapons, vehicleNames: {}, texts: new Set(weapons.map((entry) => entry.zh)), messages: own });
  assert.deepEqual(names, { 碎甲弹: '黏著榴彈', 榴弹: '高爆彈', 反坦克导弹: '反坦克飛彈', 推土铲: '推土鏟', 尾翼稳定脱壳穿甲弹: '尾翼穩定脫殼穿甲彈', 半穿甲燃烧曳光榴弹: '半穿甲燃燒曳光高爆彈', 'M-PzGr 半穿甲燃烧曳光榴弹': 'M-PzGr 半穿甲燃燒曳光高爆彈', '反坦克导弹 (近炸引信)': '反坦克飛彈 (VT)' });
  assert.deepEqual(['76mm_gt4_he', 'heat_tank/name', 'sam_tank/name', 'aam/name', 'modification/76mm_he', 'weapons/rocket'].map(isRound), [true, true, false, false, false, false]);

  // The site's own texts name them the same way.
  const messages = JSON.parse(readFileSync(new URL('../src/shared/site-messages.zh-TW.json', import.meta.url), 'utf8')) as Record<string, string>;
  const official = { 破甲弹: '反坦克高爆彈', 尾翼稳定破甲弹: '尾翼穩定反坦克高爆彈', 榴弹: '高爆彈', 杀伤榴弹: '高爆破片榴彈', 碎甲弹: '黏著榴彈', 半穿甲燃烧榴弹: '半穿甲燃燒高爆彈', '榴弹 (时间引信)': '高爆彈（定時引信）', '榴弹 (近炸引信)': '高爆彈（近炸引信）', 尾翼稳定脱壳穿甲弹: '尾翼穩定脫殼穿甲彈' };
  assert.deepEqual(Object.fromEntries(Object.keys(official).map((zh) => [zh, messages[zh]])), official);
  assert.deepEqual(Object.values(messages).filter((text) => /破甲彈|碎甲/.test(text)), []);
});

test('language tables and name fields are read', () => {
  assert.deepEqual(tableRows('"<ID|readonly|noverify>";"<English>";"<Chinese>";"<TChinese>"\n"x_shop";"X";"战\u200b机";"戰機"'), [{ key: 'x_shop', zh: '战机', tw: '戰機' }]);
  assert.deepEqual([...namesIn({ name: '甲', note: '乙', list: [{ name_zh: '丙' }], rounds: ['丁'] })], ['甲', '丙', '丁']);
});

test('official names keep characters that are Traditional already, Simplified ones left in them are put right', () => {
  const row = (key: string, zh: string, tw: string) => ({ key, zh, tw });
  const weapons = [row('location/korsun', '科尔松', '科爾松'), row('location/tsukuba', '筑波强盗', '筑波强盗')];
  const { names } = build({ units: [], weapons, vehicleNames: {}, texts: new Set(['科尔松', '筑波强盗']), messages: { 放松: '放鬆', 建筑: '建築', 强度: '強度' } });
  assert.deepEqual(names, { 科尔松: '科爾松', 筑波强盗: '筑波強盜' });
});

test('map names come from the live release when the folder has no maps', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os');
  const root = mkdtempSync(`${tmpdir()}/maps-`);
  try {
    for (const folder of ['live', 'work']) mkdirSync(`${root}/${folder}/maps`, { recursive: true });
    for (const file of ['live/maps/ground', 'live/maps/air-sim', 'work/maps/ground']) writeFileSync(`${root}/${file}.json`, '{}');
    assert.deepEqual(mapFiles([`${root}/work`, `${root}/live`]), [`${root}/work/maps/ground.json`, `${root}/live/maps/air-sim.json`]);
    assert.deepEqual(mapFiles([`${root}/none`, undefined]), []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('Simplified characters left in the market\'s Traditional names are converted', () => {
  const table = { vehicles: {}, names: {}, countries: {}, characters: {}, simplified: singleForms() as [string, string] };
  assert.deepEqual(traditionalText(table, { names: { 52: '幼狮 C.10 (以色列)', 61: '“X 计划”I 號 驗收鑰匙', 189: '“夜视”作戰物資', 2822: '角斗士頭盔（金色）', 1: '松型驅逐艦', 2: 'F-16C' } }),
    { names: { 52: '幼獅 C.10 (以色列)', 61: '“X 計劃”I 號 驗收鑰匙', 189: '“夜視”作戰物資', 2822: '角鬥士頭盔（金色）', 1: '松型驅逐艦', 2: 'F-16C' } });
});

test('ordinary words have the site\'s form, class words not the first row\'s, modifications 炮', async () => {
  const { readFileSync } = await import('node:fs');
  const row = (key: string, zh: string, tw: string) => ({ key, zh, tw });
  // The class of tanks and ships stands in the last row of each vehicle; the first one here is wrong in the game's column.
  const units = [row('ikv_73_shop', 'Ikv 73', 'Ikv 73'), row('ikv_73_2', '中型坦克', '自行火炮'), row('t_28_2', '中型坦克', '中型坦克'), row('t_34_2', '中型坦克', '中型坦克'), row('t_35_2', '重型坦克', 'Heavy tank'),
    row('meteor_2', '流星改', '流星改'), row('meteor_0', '流星', '流星'), row('tpz_2', '装甲车', 'Armored car'), row('kfz_2', '装甲车', '裝甲車')];
  const vehicleNames = { ikv_73: 'Ikv 73', t_28: 'T-28', t_34: 'T-34', t_35: 'T-35', meteor: '流星改', tpz: 'TPz', kfz: 'Kfz' };
  const weapons = [row('modification/night_vision', '夜视仪', 'NVD'), row('modification/elevation', '高低机', '火砲俯仰機構'), row('weapons/howitzer', 'M1 榴弹炮', 'M1 榴彈砲')];
  const { names } = build({ units, weapons, vehicleNames, texts: new Set(['夜视仪', '高低机', 'M1 榴弹炮']), messages: { 中型坦克: '中型坦克', 重型坦克: '重型坦克', 夜视仪: '夜視儀' } });
  assert.deepEqual(names, { 夜视仪: '夜視儀', 高低机: '火炮俯仰機構', 'M1 榴弹炮': 'M1 榴彈砲', 装甲车: '裝甲車' });

  // A name without its nation sign (/models/) goes along, but not where another vehicle has it.
  const signs = build({ units: [row('mig_17_shop', '米格-17', '米格-17'), row('cn_17_shop', '␗米格-17', '␗殲-4'), row('m3_shop', '▄斯图亚特', '▄斯圖亞特')], weapons: [], vehicleNames: { mig_17: '米格-17', cn_17: '␗米格-17', m3: '▄斯图亚特' }, texts: new Set(), messages: {} });
  assert.deepEqual(signs.names, { '␗米格-17': '␗殲-4', '▄斯图亚特': '▄斯圖亞特', 斯图亚特: '斯圖亞特' });

  // Vehicles in no tree: the game's name, or the Chinese one converted where the game has English only.
  const others = build({ units: [row('radar_0', '3K60 舞会', '3K60 "Bal"'), row('liner_0', '图-4', '圖-4'), row('gaz_0', '嘎斯-AAA', 'GAZ-防空炮')], weapons: [], vehicleNames: {}, others: { radar: '3K60 舞会', liner: '图-4', gaz: '嘎斯-AAA' }, texts: new Set(), messages: {} });
  assert.deepEqual(others.names, { '3K60 舞会': '3K60 舞會', '图-4': '圖-4' });

  // The site's own texts: one form of 炮, and every class of the five branches.
  const messages = JSON.parse(readFileSync(new URL('../src/shared/site-messages.zh-TW.json', import.meta.url), 'utf8')) as Record<string, string>;
  assert.deepEqual(Object.values(messages).filter((text) => text.includes('砲')), []);
  for (const word of ['轻型坦克', '中型坦克', '重型坦克', '坦克歼击车', '自行防空炮', '战斗机', '轰炸机', '攻击机', '攻击直升机', '通用直升机', '驱逐舰', '轻巡洋舰', '重巡洋舰', '战列巡洋舰', '战列舰', '潜艇',
    '鱼雷艇', '炮艇', '猎潜艇', '护卫舰', '布雷艇', '鱼雷炮艇', '装甲炮艇', '防空渡船', '海军驳渡船']) assert.match(messages[word] ?? '', /^\p{Script=Han}+$/u, word);
});
