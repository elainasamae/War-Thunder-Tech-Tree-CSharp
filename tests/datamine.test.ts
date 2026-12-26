import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchEntries, resolveBlock, flattenFields, numberValue, fieldGroups, fieldLabel, findEntry, singleTypePacks, weaponCount, weaponUses, type AmmoEntry, type AmmoIndex } from '../src/datamine/core';
import { setOfficialTypeNames, typeLabel, valueLabel } from '../src/datamine/translations';
// @ts-expect-error Shared data-import utility uses native ESM.
import { projectileBlocks, projectileType } from '../tools/datamine-ammunition.mjs';

test('extracts distinct projectile variants, nested missile blocks and bomb/torpedo blocks', () => {
  const data = { bullet: { mass: 1, caliber: .02 }, M829: { bullet: { mass: 4.8, caliber: .12 } },
    belt: { bullet: [{ mass: .3, caliber: .03 }, { mass: .4, caliber: .03 }] },
    missile: { bullet: { bulletName: 'FB-10A', rocket: { mass: 14, caliber: .1 } } },
    bomb: { mass: 100, caliber: .4 }, torpedo: { mass: 500, caliber: .45 }, damage: { mass: 123 } };
  const blocks = projectileBlocks(data);
  assert.equal(blocks.length, 7);
  for (const block of blocks) assert.deepEqual(resolveBlock(data, block.path), block.raw);
  assert.equal(blocks.find((block: { projectile: { mass: number } }) => block.projectile.mass === 14).path.join('.'), 'missile.bullet');
  assert.throws(() => resolveBlock(data, ['missing']), /未找到/);
  assert.equal(projectileType(['he_frag_i', 'he_frag_i']), 'he_frag_i');
});

test('original values and arrays survive field display; units only change summaries', () => {
  assert.deepEqual(flattenFields({ guidance: { gateWidth: 0, useTargetVel: false, table: [1, 2] } }), [
    { path: 'guidance.gateWidth', value: 0 }, { path: 'guidance.useTargetVel', value: false }, { path: 'guidance.table', value: [1, 2] },
  ]);
  assert.equal(numberValue(.12, 'mm', 1000), '120 mm');
  assert.equal(numberValue(0, 'kg'), '0 kg');
  assert.equal(numberValue(undefined, 'kg'), '—');
});

test('published index resolves every raw block and searches names, files and categories', () => {
  const index: AmmoIndex = JSON.parse(readFileSync('Data/datamine/ammunition/index.json', 'utf8'));
  assert.equal(new Set(index.entries.map(entry => entry.id)).size, index.entries.length);
  assert.equal(index.commit, '277035c4005078f5d142ec6717e416bbb2300fd4');
  const cache = new Map<string, unknown>();
  for (const entry of index.entries) {
    assert.equal(typeof entry.type, 'string');
    assert.notEqual(typeLabel(entry.type), entry.type, entry.type);
    if (!cache.has(entry.detailUrl)) cache.set(entry.detailUrl, JSON.parse(readFileSync('Data' + entry.detailUrl, 'utf8')));
    const raw = resolveBlock(cache.get(entry.detailUrl), entry.path);
    assert.ok(raw);
    assert.ok(entry.source.includes(index.commit));
  }
  for (const group of ['ground', 'aircraft', 'naval', 'rocket', 'bomb', 'torpedo']) assert.ok(index.entries.some(entry => entry.group === group), group);
  assert.ok(searchEntries(index.entries, 'M829', 'ground', 'all').length);
  assert.ok(searchEntries(index.entries, '地对空导弹', 'ground', 'all').length);
  assert.equal(searchEntries(index.entries, 'nonexistentammo987654', 'all', 'all').length, 0);
});

test('Chinese display retains unknown identifiers and preserves original values', () => {
  assert.equal(typeLabel('sam_tank'), '地对空导弹');
  assert.equal(typeLabel('ap_i_t_ball_M20'), 'M20 曳光穿甲燃烧弹');
  assert.equal(typeLabel('new_unknown_projectile'), 'new_unknown_projectile');
  assert.equal(fieldLabel('rocket.guidance.opticalSeeker.bandMaskToReject'), '拒绝波段掩码');
  assert.equal(fieldLabel('rocket.armorpower.ArmorPower100m'), '100 米处穿甲参数');
  assert.equal(valueLabel('guidance.lockMode', 'LOAL+LOBL'), '发射前 / 发射后锁定');
  assert.equal(valueLabel('guidance.designationSourceType', ['radar', 'ins', 'camera']), '雷达 / 惯性导航系统 / 摄像机');
  assert.equal(valueLabel('guidance.inertialNavigation', false), '否');
  assert.equal(valueLabel('guidance.gateWidth', 0), '');
  assert.equal(valueLabel('explosiveType', 'unknown_explosive'), '');
});

test('name search finds localized and internal Zuni variants and tolerates name formatting', () => {
  const index: AmmoIndex = JSON.parse(readFileSync('Data/datamine/ammunition/index.json', 'utf8'));
  const ids = (query: string, group = 'all', type = 'all') => searchEntries(index.entries, query, group, type).map(entry => entry.id).sort();
  assert.equal(ids('Zuni').length, 9);
  for (const query of ['祖尼', '祖尼人', '阻尼', '祖\u200b尼', 'ＺＵＮＩ']) assert.deepEqual(ids(query), ids('Zuni'), query);
  assert.deepEqual(ids('祖尼Mk32'), ids('Zuni Mk32'));
  assert.equal(ids('祖尼Mk32').length, 2);
  assert.deepEqual(ids('AIM120'), ids('AIM-120'));
  assert.ok(ids('AIM120').length);
  assert.deepEqual(ids('ＦＢ－１０Ａ'), ids('FB-10A'));
  assert.deepEqual(ids('FB10A'), ids('FB-10A'));
  assert.equal(ids('阻尼', 'rocket', 'aam').length, 0);
  assert.equal(ids('阻尼', 'bomb').length, 0);
  assert.ok(searchEntries(index.entries, '阻尼', 'all', 'all').every(entry => /zuni/i.test(entry.file)));
});

test('identical projectiles are merged once, keep every use and resolve their old ids', () => {
  const index: AmmoIndex = JSON.parse(readFileSync('Data/datamine/ammunition/index.json', 'utf8'));
  const uses = index.entries.flatMap(entry => entry.usedBy ?? []);
  assert.equal(uses.length, index.referenceCount);
  assert.equal(new Set(uses.map(use => use.id)).size, uses.length);
  assert.ok(index.entries.length < uses.length / 3);
  const m20 = index.entries.filter(entry => entry.type === 'ap_i_t_ball_M20' && entry.caliber === 0.0127).sort((a, b) => weaponCount(b) - weaponCount(a))[0];
  assert.equal(m20.name, '12.7 毫米 M20 穿甲燃烧曳光弹');
  assert.ok(weaponCount(m20) > 1);
  for (const use of m20.usedBy!) assert.equal(findEntry(index.entries, use.id), m20);
  assert.equal(index.typeNames?.ball, '通用弹');
  setOfficialTypeNames(index.typeNames);
  assert.equal(typeLabel('slap'), '次口径脱壳穿甲弹');
  setOfficialTypeNames({});
});
test('fields are grouped by the first part of their path, plain values and single fields first', () => {
  const fields = flattenFields({ Mass: { Empty: 1, Fuel: 2 }, model: 'a', alone: { deep: { x: 1 } }, sound: { a: 1, b: 2 }, type: 'b' });
  const groups = fieldGroups(fields);
  assert.deepEqual(groups.map(group => [group.key, group.fields.map(field => field.path)]), [
    ['', ['model', 'type', 'alone.deep.x']], ['Mass', ['Mass.Empty', 'Mass.Fuel']], ['sound', ['sound.a', 'sound.b']]]);
  assert.equal(groups.flatMap(group => group.fields).length, fields.length);
  assert.deepEqual(fieldGroups([]), []);
});
test('field explanations read the owner and the number of a name where it says too little alone', () => {
  assert.equal(fieldLabel('collisionSphere1'), '碰撞球（中心坐标与半径）');
  assert.equal(fieldLabel('cockpit.devices.fuel1'), '燃油表');
  assert.equal(fieldLabel('modifications.new_engine.tier'), '改装等级');
  assert.equal(fieldLabel('Engine0.Main.Power'), '功率参数');
  assert.equal(fieldLabel('proximityFuse.power'), '功率');
  assert.equal(fieldLabel('Engine0'), '发动机 1');
  assert.equal(fieldLabel('customUpdateDiv'), '');
});
test('the same gun from several files is one row; a pack named after its shell carries the shell type name', () => {
  const use = (file: string, belt: string, path: (string | number)[], group = 'ground') => ({ id: `${file}${path}`, weapon: 'M256', group, belt, file, path });
  const shell = (type: string, usedBy: ReturnType<typeof use>[]) => ({ type, weapon: 'M256', usedBy }) as unknown as AmmoEntry;
  const apfsds = shell('apds_fs_long_tank', [use('a.blkx', '尾翼稳定脱壳穿甲', ['x', 'bullet']), use('a.blkx', '尾翼稳定脱壳穿甲', ['y', 'bullet']), use('b.blkx', '尾翼稳定脱壳穿甲', ['x', 'bullet'])]);
  const ap = shell('ap_t', [use('c.blkx', '穿甲', ['ap', 'bullet', 0]), use('d.blkx', '通用', ['all', 'bullet', 0]), use('e.blkx', '曳光', ['t', 'bullet'], 'aircraft')]);
  const heat = shell('heat', [use('c.blkx', '穿甲', ['ap', 'bullet', 1])]);
  const single = singleTypePacks([apfsds, ap, heat]);
  assert.deepEqual(weaponUses(apfsds, single, '尾翼稳定脱壳穿甲弹'), [{ weapon: 'M256', files: ['a.blkx', 'b.blkx'], belts: ['尾翼稳定脱壳穿甲弹'], count: 3 }]);
  // Belts that mix types and the belts of aircraft guns keep their own names.
  assert.deepEqual(weaponUses(ap, single, '穿甲曳光弹').map(row => row.belts), [['穿甲'], ['通用'], ['曳光']]);
});
