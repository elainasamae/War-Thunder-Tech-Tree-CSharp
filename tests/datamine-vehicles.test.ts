import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchEntries, resolveBlock, fieldLabel, rawText, type AmmoIndex } from '../src/datamine/core';
import { summary, entryName } from '../src/datamine/catalogues';
import { valueLabel, typeLabel, eraLabel, eraSearchNames } from '../src/datamine/translations';
// @ts-expect-error Native ESM importer.
import { eraMaterialIds, eraModules } from '../tools/datamine-vehicles.mjs';
const vehicles: AmmoIndex = JSON.parse(readFileSync('Data/datamine/vehicles/index.json', 'utf8'));
const era: AmmoIndex = JSON.parse(readFileSync('Data/datamine/era/index.json', 'utf8'));
const raw = (url: string) => JSON.parse(readFileSync('Data' + url, 'utf8'));

test('vehicle snapshot covers all three source directories and every raw and FM file resolves', () => {
  assert.equal(vehicles.entries.length, 3742);
  assert.equal(new Set(vehicles.entries.map(e => e.id)).size, vehicles.entries.length);
  assert.equal(vehicles.commit, era.commit);
  assert.equal(vehicles.commit, JSON.parse(readFileSync('Data/datamine/ammunition/index.json', 'utf8')).commit);
  for (const group of ['ground', 'aircraft', 'naval']) assert.ok(vehicles.entries.some(e => e.group === group));
  for (const entry of vehicles.entries) {
    assert.ok(resolveBlock(raw(entry.detailUrl), entry.path));
    assert.ok(entry.source.includes(vehicles.commit));
    assert.notEqual(typeLabel(entry.type), entry.type);
    for (const fm of entry.related ?? []) { assert.ok(resolveBlock(raw(fm.detailUrl), fm.path)); assert.ok(fm.source.includes(vehicles.commit)); }
  }
  assert.deepEqual(vehicles.entries.filter(e => e.missingRelated).map(e => e.id), ['dji_mavic_2']);
  assert.equal(searchEntries(vehicles.entries, 'T90M', 'ground', 'all').some(e => e.id === 'ussr_t_90m_2020'), true);
  assert.equal(searchEntries(vehicles.entries, '卡52', 'aircraft', 'all').some(e => e.id === 'ka_52'), true);
  assert.equal(vehicles.entries.find(e => e.id === 'ussr_t_90m_2020')?.emptyMass, 49500);
});
test('ERA module summaries preserve actual position overrides and material references', () => {
  assert.equal(era.entries.length, 241);
  assert.equal(era.entries.filter(e => e.group === 'material').length, 21);
  const cache = new Map<string, unknown>();
  for (const entry of era.entries) {
    if (!cache.has(entry.detailUrl)) cache.set(entry.detailUrl, raw(entry.detailUrl));
    const block = resolveBlock(cache.get(entry.detailUrl), entry.path) as Record<string, unknown>;
    if (entry.group === 'module') {
      assert.equal(block.armorClass, entry.type);
      assert.equal(block.kineticProtectionEquivalent, entry.kineticProtection);
      assert.equal(block.cumulativeProtectionEquivalent, entry.cumulativeProtection);
      assert.ok(era.entries.some(e => e.id === entry.materialId));
    }
  }
  const modules = era.entries.filter(e => e.vehicleId === 'ussr_t_90m_2020');
  assert.equal(modules.length, 5);
  assert.ok(modules.some(e => e.kineticProtection === 250 && e.cumulativeProtection === 600));
  assert.ok(modules.some(e => e.kineticProtection === 20 && e.cumulativeProtection === 400));
  assert.ok(searchEntries(era.entries, '接触1', 'material', 'all').length);
  assert.equal(summary(era.entries.find(e => e.id === 'material-ERA_Relict')!, 'era')[1][0], '聚能装甲品质系数');
  assert.match(entryName(modules[0], 'era'), /车体|炮塔/);
});
test('ERA extraction excludes NERA, lookalike names and unassigned armor, preserves zero', () => {
  const materials = { ERA_Relict: {}, leopard_2a5_turret_nera: {}, armor_jet_engine: {} };
  const ids = eraMaterialIds(materials);
  assert.deepEqual(ids, ['ERA_Relict']);
  const document = { DamageParts: { nera: { armorClass: 'leopard_2a5_turret_nera' }, named_era: { armorClass: 'steel' },
    actual: { armorClass: 'ERA_Relict', kineticProtectionEquivalent: 0, child: { armorClass: 'ERA_Relict', kineticProtectionEquivalent: 10 } } } };
  const blocks = eraModules(document, new Set(ids));
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].raw.kineticProtectionEquivalent, 0);
  for (const block of blocks) assert.deepEqual(resolveBlock(document, block.path), block.raw);
});
test('vehicle and ERA field explanations translate known values without replacing source JSON', () => {
  assert.equal(fieldLabel('VehiclePhys.engine.horsePowers'), '发动机功率（马力）');
  assert.equal(fieldLabel('DamageParts.era.kineticProtectionEquivalent'), '动能防护等效参数（毫米）');
  // ERA materials use the game's own Chinese name (menu.csv armor_class/<id>).
  assert.equal(valueLabel('armorClass', 'ERA_K_I'), '“接触”-1 爆炸反应装甲');
  assert.equal(eraLabel('ERA_Relict'), '“化石”爆炸反应装甲');
  assert.equal(eraLabel('us_era_m_60'), '爆炸反应装甲（M60）');
  assert.equal(eraLabel('fcv_light_era'), '轻型活动载具爆反');
  // The old names and the English game name still find the material.
  for (const word of ['Relikt', 'Relict', '化石', 'Kontakt-1']) assert.ok(eraSearchNames(word === 'Kontakt-1' ? 'ERA_K_I' : 'ERA_Relict').includes(word), word);
  assert.equal(valueLabel('armorClass', 'unrecognized_material'), '');
  assert.equal(typeLabel('typeDestroyer'), '驱逐舰');
});

test('common fields of the vehicle files have Chinese names, and long lists one entry a line', () => {
  for (const [path, name] of [['hasDmg2', '有第二阶段损伤模型'], ['bladeAnimVar', '推土铲动画变量'], ['tracePattern', '命中采样图案'], ['tracePattern.caliber', '采样口径参数'],
    ['hitpower', '各距离伤害参数'], ['damage', '伤害参数'], ['ballisticsTable.velocity500m', '500 米处弹速'], ['smokeVisibilityType2', '烟幕遮蔽类型'], ['PhysSys.constraints.edge.from', '连接起点'],
    ['chainIK.points', '联动骨骼节点'], ['counterMeasures.counterMeasure', '对抗措施装置'], ['cutting.emtr_break_wing1_l_to', '机翼断裂特效终点']])
    assert.equal(fieldLabel(path), name, path);
  assert.equal(rawText([1, 2, 3]), '[1,2,3]');
  const list = [{ name: 'pak_forest_fourcolor', nameLocId: 'skin/pak_forest_fourcolor' }, { name: 'second' }];
  assert.equal(rawText(list), '[\n  {\n    "name": "pak_forest_fourcolor",\n    "nameLocId": "skin/pak_forest_fourcolor"\n  },\n  {"name":"second"}\n]');
  assert.deepEqual(JSON.parse(rawText(list)), list);
});
