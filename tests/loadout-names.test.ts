import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import path from 'node:path';
import { chineseWeapon } from '../src/tree/displayNames';
// @ts-expect-error Shared data-import utility uses native ESM.
import { generateLoadoutNames } from '../tools/update-loadout-names.mjs';
import { loadoutName, matchesLoadout } from '../src/tree/loadoutNames';

const dataDir = process.env.LOADOUT_TEST_DATA_DIR || 'Data';
const labels = JSON.parse(fs.readFileSync(path.join(dataDir, 'loadout-names-zh.json'), 'utf8')).names;
const vehicles = JSON.parse(fs.readFileSync(path.join(dataDir, 'aircraft-loadouts.json'), 'utf8')).vehicles;
// Reviewed against 2.61.0.9: the Chinese game column is still English for this weapon.
const untranslatedGameNames = new Set(['1 × 250 kg 250-3 cluster bomb']);
test('every current loadout has Chinese or a reviewed untranslated game name', () => {
  for (const vehicle of Object.values(vehicles) as { weapons: { name: string }[] }[]) {
    for (const weapon of vehicle.weapons || []) {
      const label = chineseWeapon(labels[weapon.name]);
      if (untranslatedGameNames.has(weapon.name) && label === weapon.name) continue;
      assert.match(label, /[\u3400-\u9fff]/u, weapon.name);
      assert.doesNotMatch(
        label,
        /air-to|missiles?|rockets?|bombs?|countermeasures?|drop tank|left wing|right wing|machine gun|cannon|targeting pod/i,
        weapon.name,
      );
    }
  }
});
test('missiles, combined loads and weight prefixes keep the correct equipment and quantities', () => {
  assert.equal(labels['AIM-120A AMRAAM air-to-air missiles'], 'AIM-120A AMRAAM 空对空导弹');
  assert.equal(labels['4 × AS.11 missiles'], '4 × AS.11 反坦克导弹');
  assert.equal(
    labels['160 × Countermeasures (BOL) + AIM-120A AMRAAM air-to-air missiles'],
    '160 × 干扰弹 (BOL 复合干扰系统) + AIM-120A AMRAAM 空对空导弹',
  );
  assert.equal(labels['1500 kg KAB-1500L guided bomb'], '1500 千克 KAB-1500L 制导炸弹');
  assert.equal(
    [labels['Conformal fuel tank'], labels['GBU-10 Paveway II guided bomb']].join(' + '),
    '保形油箱 + GBU-10 宝石路 II 制导炸弹',
  );
  // The wiki now names this load properly instead of the raw "ter us mk77 mod4 x2 left wing".
  assert.equal(labels['2 × Mk 77 mod 4 incendiary bomb'], '2 × Mk 77 Mod 4 燃烧弹');
});
test('both languages and punctuation-free model searches work in either display mode', () => {
  const weapon = {
    name: 'AIM-120A AMRAAM air-to-air missiles',
    name_zh: labels['AIM-120A AMRAAM air-to-air missiles'],
  };
  assert.equal(loadoutName(weapon, true), weapon.name_zh);
  assert.equal(loadoutName(weapon, false), weapon.name);
  for (const query of ['空对空', 'aim120a', 'AIM-120A', 'AMRAAM', 'air-to-air'])
    assert.equal(matchesLoadout(weapon, query), true, query);
  assert.equal(matchesLoadout(weapon, '反坦克'), false);
});

test('new single and multi-rack game labels survive exact dictionary lookup in both UI languages', () => {
  const csv = 'key;<English>;<Chinese>\nagm;AGM-65D air-to-ground missile;AGM-65D 小牛 空对地导弹';
  const weapons = [1, 3].map((count) => ({ name: `${count} × AGM-65D air-to-ground missile` }));
  const result = generateLoadoutNames({ vehicles: { f_15ex: { weapons } } }, csv);
  for (const [index, weapon] of weapons.entries()) {
    // This is the exact merge used by loadDetail. A missing full-name key previously
    // replaced even a correct embedded translation with English.
    const resolved = { ...weapon, name_zh: result.names[weapon.name] ?? weapon.name };
    assert.equal(loadoutName(resolved, true), `${index === 0 ? 1 : 3} × AGM-65D 小牛 空对地导弹`);
    assert.equal(loadoutName(resolved, false), weapon.name);
    assert.equal(matchesLoadout(resolved, '小牛'), true);
    assert.equal(matchesLoadout(resolved, 'AGM65D'), true);
  }
});
