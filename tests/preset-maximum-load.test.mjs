import test from 'node:test';
import assert from 'node:assert/strict';
import { applyLoads, presetLoads } from '../tools/update-preset-maximum-load.mjs';
import { SITE_DATA } from '../tools/datamine-auto-update.mjs';

const docs = {
  'gamedata/weapons/bombguns/lb500.blk': { bombGun: true, bomb: { mass: 242.6 } },
  'gamedata/weapons/bombguns/lb1000.blk': { bombGun: true, bomb: { mass: 500.77 } },
  'gamedata/weapons/gun20.blk': { bullet: { mass: 0.1 }, mass: 40 },
  'gamedata/weapons/bombguns/odd.blk': { bombGun: true, bomb: {} },
  'gamedata/flightmodels/weaponpresets/none.blk': {},
  'gamedata/flightmodels/weaponpresets/lb500x2.blk': { Weapon: [{ blk: 'gamedata/Weapons/BombGuns/lb500.blk', trigger: 'bombs', bullets: 1 }, { blk: 'gamedata/Weapons/BombGuns/lb500.blk', trigger: 'bombs', bullets: 1 }] },
  // One file of the game names the bomb without its extension.
  'gamedata/flightmodels/weaponpresets/mixed.blk': { Weapon: [{ blk: 'gamedata/Weapons/BombGuns/lb1000', trigger: 'bombs', bullets: 1 }, { blk: 'gamedata/Weapons/BombGuns/lb500.blk', trigger: 'bombs', bullets: 2 }] },
  'gamedata/flightmodels/weaponpresets/guns.blk': { Weapon: [{ blk: 'gamedata/weapons/gun20.blk', trigger: 'cannon', bullets: 100 }, { blk: 'gamedata/weapons/gun20.blk', trigger: 'cannon', bullets: 100 }] },
  'gamedata/flightmodels/weaponpresets/odd.blk': { Weapon: { blk: 'gamedata/weapons/bombguns/odd.blk', trigger: 'bombs', bullets: 1 } },
};
const context = { read: async (path) => structuredClone(docs[path.replace(/^aces\.vromfs\.bin_u\//, '').replace(/\.blkx$/, '.blk')]),
  locales: new Map([['weapons/lb500', { en: '500 lb bomb', zh: '500 磅炸弹' }], ['weapons/lb1000', { en: '1000 lb bomb', zh: '1000 磅炸弹' }], ['weapons/gun20', { en: '20 mm cannon', zh: '20 毫米机炮' }]]) };
const model = (...names) => ({ weapon_presets: { preset: names.map((name) => ({ name, blk: `gamedata/flightmodels/weaponpresets/${name}.blk` })) } });
const wiki = (...names) => ({ maximum_load: null, weapons: names.map((name, i) => ({ name, weight: null, preset_names: [`Setup ${i + 1}`] })) });

test('the maximum is the heaviest whole preset, and every line gets the weight of its stores', async () => {
  const vehicle = wiki('2 × 500 lb bomb', '1000 lb bomb', '2 × 20 mm cannon', '3 × 60 kg bomb');
  assert.equal(applyLoads(vehicle, await presetLoads(model('none', 'lb500x2', 'mixed', 'guns'), context)), 3);
  assert.equal(vehicle.maximum_load, '985 kg'); // 500.77 + 2 × 242.6
  assert.equal(vehicle.maximum_load_source, 'heaviest_preset');
  assert.deepEqual(vehicle.maximum_load_preset, { id: 'mixed', name: '1 × 1000 lb bomb + 2 × 500 lb bomb', name_zh: '1 × 1000 磅炸弹 + 2 × 500 磅炸弹', mass_kg: 985.97 });
  // Two guns of 100 rounds each: the wiki counts guns, the game rounds. Nothing in the game answers the last line.
  assert.deepEqual(vehicle.weapons.map((w) => w.weight), ['485.2 kg', '500.8 kg', '100 kg', null]);
});

test('a limit stated by the game stays, and an aircraft that carries nothing gets none', async () => {
  const limited = { maximum_load: '7257 kg', weapons: [{ name: '2 × 500 lb bomb', weight: '500 kg', available_slots: [1] }] };
  applyLoads(limited, await presetLoads(model('lb500x2'), context));
  assert.deepEqual(limited, { maximum_load: '7257 kg', weapons: [{ name: '2 × 500 lb bomb', weight: '500 kg', available_slots: [1] }] });
  const empty = { maximum_load: null, weapons: [] };
  applyLoads(empty, await presetLoads(model('none'), context));
  assert.deepEqual(empty, { maximum_load: null, weapons: [] });
});

test('a second run replaces its own values, and removes what the game no longer offers', async () => {
  const vehicle = wiki('2 × 500 lb bomb');
  applyLoads(vehicle, await presetLoads(model('lb500x2'), context));
  const first = structuredClone(vehicle);
  applyLoads(vehicle, await presetLoads(model('lb500x2'), context));
  assert.deepEqual(vehicle, first);
  applyLoads(vehicle, await presetLoads(model('none'), context));
  assert.deepEqual(vehicle, wiki('2 × 500 lb bomb'));
});

test('a preset the economy file does not offer is no maximum (Do 17 E-1: 10 × SC50 + SC250)', async () => {
  const loads = await presetLoads(model('none', 'lb500x2', 'mixed'), { ...context, offered: new Set(['none', 'lb500x2']) });
  assert.deepEqual([loads.heaviest.id, loads.heaviest.mass_kg], ['lb500x2', 485.2]);
});

test('an unknown weight stops the aircraft: a maximum of the known presets could be too low', async () => {
  await assert.rejects(presetLoads(model('lb500x2', 'odd'), context), /odd: weight unknown/);
});

test('the nightly step runs after the grids and before the names', () => {
  const at = (script) => SITE_DATA.findIndex((step) => step.script === script);
  assert.ok(at('update-preset-maximum-load.mjs') > at('update-loadout-grid.mjs'));
  assert.ok(at('update-preset-maximum-load.mjs') < at('update-loadout-names.mjs'));
});
