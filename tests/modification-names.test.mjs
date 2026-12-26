import test from 'node:test';
import assert from 'node:assert/strict';
import { costs, firstRounds, packName, patternName, rename } from '../tools/update-modifications.mjs';

const locales = new Map([
  ['modification/_belt_pack', { en: 'Offensive %s mm belts', zh: '%s 毫米前射武器弹链' }],
  ['modification/_new_gun', { en: 'New %s mm MGs', zh: '%s 毫米前射机枪翻新' }],
  ['modification/_new_gun/cannon', { en: 'New %s mm cannons', zh: '%s 毫米前射机炮翻新' }],
  ['modification/_turret_new_gun', { en: 'New %s mm MGs (turret)', zh: '%s 毫米炮塔机枪翻新' }],
]);

test('belts and guns get one name with the caliber, cannons from 15 mm on', () => {
  assert.deepEqual(patternName('bmg50_belt_pack', 12.7, locales), { en: 'Offensive 12.7 mm belts', zh: '12.7 毫米前射武器弹链' });
  assert.equal(patternName('bmg50_new_gun', 12.7, locales).en, 'New 12.7 mm MGs');
  assert.equal(patternName('gau_22_new_gun', 25, locales).en, 'New 25 mm cannons');
  assert.equal(patternName('ho103_turret_new_gun', 12.7, locales).en, 'New 12.7 mm MGs (turret)');
  assert.equal(patternName('gau_22_new_gun', undefined, locales), undefined);
  assert.equal(patternName('new_tank_engine', 25, locales), undefined);
});

test('an ammunition pack has the name of the first round it opens on this vehicle, else of its belt', () => {
  const rounds = firstRounds([
    { bulletName: '125mm_3bm60', usedBy: [{ file: 'Weapons/Gun.blkx', path: ['125mm_3BM42', 'bullet'] }] },
    { bulletName: 'second', usedBy: [{ file: 'weapons/gun.blkx', path: ['125mm_3BM42', 'bullet', 1] }] },
    { usedBy: [{ file: 'weapons/gun.blkx', path: ['mg_api', 'bullet', 0] }] },
  ]);
  const definitions = { round: { reqModification: 'round_ammo_pack', effects: { additiveBulletMod: '125mm_3BM42' } }, belt: { reqModification: 'belt_ammo_pack', effects: { additiveBulletMod: 'mg_api' } } };
  const names = { '125mm_3bm60': { en: '3BM60', zh: '3BM60' }, 'belt/name': { en: '.50 API', zh: '穿甲燃烧弹' } };
  const locale = (...keys) => keys.map((key) => names[key]).find(Boolean), model = { modifications: { round: {}, belt: {} } }, guns = new Set(['weapons/gun.blkx']);
  assert.equal(packName('round_ammo_pack', model, definitions, guns, rounds, locale).en, '3BM60');
  assert.equal(packName('belt_ammo_pack', model, definitions, guns, rounds, locale).en, '.50 API');
  assert.equal(packName('other_ammo_pack', model, definitions, guns, rounds, locale), undefined);
});

test('renaming touches the Chinese name only where the entry carries one', () => {
  const wiki = { name: 'AIM-9L/I-1' }, built = { name: 'x_ammo_pack', name_zh: 'x_ammo_pack' };
  assert.equal(rename(wiki, { en: 'AIM-9L/I', zh: 'AIM-9L/I 响尾蛇' }), true);
  assert.deepEqual(wiki, { name: 'AIM-9L/I' });
  assert.equal(rename(built, { en: 'M61 shot', zh: 'M61 穿甲弹' }), true);
  assert.deepEqual(built, { name: 'M61 shot', name_zh: 'M61 穿甲弹' });
  assert.equal(rename(built, { en: 'M61 shot', zh: 'M61 穿甲弹' }), false);
});

test('a modification the game gives for free has no price', () => {
  assert.deepEqual(Object.values(costs({ tier: 4, value: 0, costGold: 0 })), [null, null, null, null, null, null]);
});
