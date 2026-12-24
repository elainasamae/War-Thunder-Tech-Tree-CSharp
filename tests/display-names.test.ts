import assert from 'node:assert/strict';
import test from 'node:test';
import { characteristicValue, chineseModification, chineseWeapon, modificationName, nameRounds, parameterValue, scanPatternLabel } from '../src/tree/displayNames.ts';
import { readFileSync, readdirSync } from 'node:fs';

test('scan patterns, rounds and guidance values have names', () => {
  assert.equal(scanPatternLabel('radarSearchManualMedium2', 'pyramide'), '手动搜索 · 中扫描 · 2 行 · 逐行扫描');
  assert.equal(scanPatternLabel('twsWide', 'no'), '边扫边跟（TWS） · 宽扫描');
  assert.equal(scanPatternLabel('search135', 'cone'), '搜索 · 135° · 圆锥扫描');
  assert.equal(scanPatternLabel('searchWide4Bars'), '搜索 · 宽扫描 · 4 行');
  assert.deepEqual(nameRounds({ rounds: [{ name: 'ap_i_t', name_zh: 'ap_i_t' }, { name: 'DM13' }] }), { rounds: [{ name: '穿甲燃烧曳光弹', name_zh: '穿甲燃烧曳光弹' }, { name: 'DM13' }] });
  assert.equal(parameterValue('All-aspects'), '全向');
  assert.equal(parameterValue('Laser+IOG+GNSS'), '激光 + IOG + GNSS');
  assert.equal(parameterValue('ARH + IOG + DL'), 'ARH + IOG + DL');
  assert.equal(parameterValue('I（8–10 GHz）'), 'I（8–10 GHz）');
});

test('modifications without a name are named by what they are', () => {
  assert.equal(modificationName({ name: '356mm_uk_45_mark1b_navy_apcbc_ammo_pack' }), '356 mm APCBC');
  const gun = [{ weapon: '25 毫米 GAU-22/A 机炮' }];
  assert.equal(modificationName({ name: 'gau_22_new_gun', ammunition: gun }), 'New 25 mm cannons');
  assert.equal(modificationName({ name: 'bmg50_belt_pack', ammunition: [{ weapon: '12.7 毫米 M2 勃朗宁 机枪' }] }), 'Offensive 12.7 mm belts');
  assert.equal(modificationName({ name: '105mm_usa_HEAT_FS_ammo_pack' }), '105 mm HEAT-FS');
  assert.equal(modificationName({ name: '105mm_usa_HESH_ammo_pack' }), '105 mm HESH');
  assert.equal(chineseModification('Turret 12.7 mm belts'), '12.7 毫米炮塔弹链');
  assert.equal(chineseModification('New 20 mm cannons (turret)'), '新 20 毫米炮塔机炮');
  assert.equal(chineseModification('20.3 cm Type 91 AP'), '20.3 厘米 九一式穿甲弹');
  assert.equal(chineseModification('M829A3'), 'M829A3');
  const left = new Set<string>();
  for (const file of readdirSync('Data').filter((name) => /-mods\.json$/.test(name))) for (const vehicle of Object.values(JSON.parse(readFileSync(`Data/${file}`, 'utf8')).vehicles as Record<string, { categories?: { mods?: { name: string }[] }[] }>))
    for (const category of vehicle.categories ?? []) for (const mod of category.mods ?? []) if (/_(?:new_gun|belt_pack|ammo_pack)$/.test(modificationName(mod))) left.add(mod.name);
  assert.deepEqual([...left], []);
});

test('explosives and weapons without a Chinese name get one on the Chinese pages', () => {
  assert.equal(characteristicValue('Explosive Type', 'Shimose', 'zh'), '下濑火药');
  assert.equal(characteristicValue('Explosive Type', 'Shimose', 'de'), 'Shimose');
  assert.equal(characteristicValue('Explosive Type', 'Fp.10 and Np.10', 'de'), 'Fp.10 + Np.10');
  assert.equal(characteristicValue('Explosive Type', 'Fp.10 and Np.10', 'en'), 'Fp.10 and Np.10');
  assert.equal(characteristicValue('Caliber', '140 mm', 'zh'), '140 mm');
  assert.equal(chineseWeapon('4 × GB6A cluster missile'), '4 × GB6A 集束弹头导弹');
  assert.equal(chineseWeapon('2 × HVAR rockets + 1 × AGM-154C1 JSOW guided bomb'), '2 × HVAR 火箭弹 + 1 × AGM-154C1 JSOW 制导炸弹');
  assert.equal(chineseWeapon('PL-10 空空导弹'), 'PL-10 空空导弹');
});
