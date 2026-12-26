import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { createLoadoutTranslator, generateLoadoutNames, main } from '../tools/update-loadout-names.mjs';

const csv = [
  'key;<English>;<Chinese>',
  'agm65;AGM-65D air-to-ground missile;AGM-65D 小牛 空对地导弹',
  'aim120;AIM-120C-5 AMRAAM air-to-air missiles;AIM-120C-5 AMRAAM 空对空导弹',
  'rb74;RB 74 air-to-air missiles;Rb 74 空对空导弹',
  'tank;Drop tank (610 gal.);副油箱 (610 加仑)',
  'gbu10;GBU-10 Paveway II guided bomb;GBU-10 宝石路 II 制导炸弹',
  'unknown;Mystery missile;Mystery missile',
  'blank;Unreleased bomb;',
].join('\n');
const data = (...weapons) => ({ vehicles: { test: { weapons } } });
const official = createLoadoutTranslator(csv);

test('official names keep the exact single/multiple quantities and model variants', () => {
  for (const n of [1, 3, 12]) {
    assert.equal(official(`${n} × AGM-65D air-to-ground missile`), `${n} × AGM-65D 小牛 空对地导弹`);
    assert.equal(official(`${n} × AIM-120C-5 AMRAAM air-to-air missiles`), `${n} × AIM-120C-5 AMRAAM 空对空导弹`);
  }
  assert.equal(official('1 × AGM-65G air-to-ground missile'), null);
  assert.equal(official('1 × Drop tank (610 gal.)'), '1 × 副油箱 (610 加仑)');
});

test('both Wiki concatenations and explicit game-grid plus separators keep every component', () => {
  assert.equal(official('60 × Countermeasures + 30 × Large caliber countermeasures'), '60 × 干扰弹 + 30 × 大口径干扰弹');
  assert.equal(official('160 × Countermeasures (BOL) + 1 × RB 74 air-to-air missiles'), '160 × BOL 干扰弹 + 1 × Rb 74 空对空导弹');
  assert.equal(official('160 × Countermeasures (BOL)AIM-120C-5 AMRAAM air-to-air missiles'), '160 × BOL 干扰弹 + AIM-120C-5 AMRAAM 空对空导弹');
  assert.equal(official('Conformal fuel tankGBU-10 Paveway II guided bomb'), '保形油箱 + GBU-10 宝石路 II 制导炸弹');
});

test('unknown or malformed components are not silently dropped or guessed', () => {
  for (const name of ['1500 kg', 'ter unknown rack', 'Mystery missile', 'Unreleased bomb', 'AGM-65D air-to-ground missile + Mystery missile', 'AGM-65D air-to-ground missile +', 'AGM-65D air-to-ground missile ++ RB 74 air-to-air missiles'])
    assert.equal(official(name), null, name);
});

test('the present game name replaces an older one; reviewed names stay where the game has none', () => {
  const renamed = '4 × AGM-65D air-to-ground missile', reviewed = '1 × Mystery missile';
  const result = generateLoadoutNames(data({ name: renamed }, { name: reviewed }), csv, { [renamed]: '4 × AGM-65D 旧译名', [reviewed]: '1 × 人工中文' });
  assert.equal(result.names[renamed], '4 × AGM-65D 小牛 空对地导弹');
  assert.equal(result.names[reviewed], '1 × 人工中文');
  // A hand-written alias gives way as soon as the game names the weapon.
  assert.equal(createLoadoutTranslator(csv + '\nbol;Countermeasures (BOL);干扰弹 (BOL)')('2 × Countermeasures (BOL)'), '2 × 干扰弹 (BOL)');
});

test('names are generated without changing the input', () => {
  const name = '1 × AGM-65D air-to-ground missile';
  const input = data({ name, name_zh: '1 × 游戏中文', weight: '211 kg', available_slots: [1, 3], release_speed: 1.5, game_options: [{ slot: 1, option: 'agm' }] });
  input.vehicles.test.presets = [{ name: 'Custom', items: [{ count: 3 }] }];
  const before = structuredClone(input);
  const result = generateLoadoutNames(input, csv, { [name]: '1 × AGM-65D 人工中文' });
  assert.deepEqual(result.counts, { previous: 0, restored: 0, embedded: 0, game: 1, untranslated: 0 });
  assert.deepEqual(input, before);
});

test('reliable Chinese embedded in game grids is published for exact loadDetail lookup', () => {
  const name = '1 × Mystery missile';
  const weapon = { name, name_zh: '1 × 神秘导弹' };
  const result = generateLoadoutNames(data(weapon), csv, { [name]: name });
  const resolved = { ...weapon, name_zh: result.names[weapon.name] ?? weapon.name };
  assert.equal(resolved.name_zh, weapon.name_zh);
  assert.equal(resolved.name, name);
  assert.equal(result.counts.embedded, 1);
});

test('new translations use the game locale if no previous or embedded Chinese exists', () => {
  const name = '3 × AGM-65D air-to-ground missile';
  const result = generateLoadoutNames(data({ name }), csv);
  assert.equal(result.names[name], '3 × AGM-65D 小牛 空对地导弹');
  assert.equal(result.counts.game, 1);
});

test('missing game Chinese stays in the original language and is reported honestly', () => {
  const name = '1 × Mystery missile';
  const result = generateLoadoutNames(data({ name, name_zh: name }), csv);
  assert.equal(result.names[name], name);
  assert.deepEqual(result.untranslated, [name]);
  assert.equal(result.counts.untranslated, 1);
});

test('conflicting embedded Chinese uses an unambiguous game translation instead of vehicle order', () => {
  const name = '1 × AGM-65D air-to-ground missile';
  const result = generateLoadoutNames(data({ name, name_zh: '译名甲' }, { name, name_zh: '译名乙' }), csv);
  assert.equal(result.names[name], '1 × AGM-65D 小牛 空对地导弹');
  assert.equal(result.counts.game, 1);
  const unnamed = '1 × Mystery missile';
  assert.deepEqual(generateLoadoutNames(data({ name: unnamed, name_zh: '译名甲' }, { name: unnamed, name_zh: '译名乙' }), csv).conflictingEmbedded, [unnamed]);
});

test('invalid source names and malformed locale headers fail rather than publishing corrupt data', () => {
  assert.throws(() => generateLoadoutNames(data({ name: null }), csv), /no name/);
  assert.throws(() => createLoadoutTranslator('key;English;Chinese'), /中英文列/);
});

test('main only writes its translation output, records the requested commit, and is repeatable', async (t) => {
  const root = path.resolve('artifacts/loadout-name-tests');
  await fs.mkdir(root, { recursive: true });
  const dir = await fs.mkdtemp(path.join(root, 'case-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const input = JSON.stringify(data({ name: '1 × AGM-65D air-to-ground missile', weight: '211 kg', available_slots: [1, 2] }));
  await fs.writeFile(path.join(dir, 'aircraft-loadouts.json'), input);
  const locale = path.join(dir, 'units_weaponry.csv');
  await fs.writeFile(locale, csv);
  const commit = 'a'.repeat(40);
  await main({ csvFile: locale, dataDir: dir, commit });
  const first = await fs.readFile(path.join(dir, 'loadout-names-zh.json'), 'utf8');
  assert.equal(JSON.parse(first).commit, commit);
  assert.match(JSON.parse(first).source, new RegExp(commit));
  await main({ csvFile: locale, dataDir: dir, commit });
  assert.equal(await fs.readFile(path.join(dir, 'loadout-names-zh.json'), 'utf8'), first);
  assert.equal(await fs.readFile(path.join(dir, 'aircraft-loadouts.json'), 'utf8'), input);
});

test('only exact legacy mixed-English values restore the project reviewed LMUR translations', () => {
  for (const prefix of ['', '2 × ']) {
    const name = `${prefix}LMUR "Izdeliye 305" missiles`;
    const broken = `${name} 导弹`;
    const result = generateLoadoutNames(data({ name }), csv, { [name]: broken });
    assert.equal(result.names[name], `${prefix}LMUR“产品 305”空对地导弹`);
    assert.equal(result.counts.restored, 1);
    const custom = `${prefix}LMUR 人工中文`;
    assert.equal(generateLoadoutNames(data({ name }), csv, { [name]: custom }).names[name], custom);
  }
});
