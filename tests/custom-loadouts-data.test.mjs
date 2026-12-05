import test from 'node:test';
import assert from 'node:assert/strict';
import { customLoadout, customOption, resolveWeapon, weaponPath, customIconUrl } from '../tools/update-custom-loadouts.mjs';

const commit = 'a'.repeat(40);
const documents = {
  'gamedata/weapons/a.blk': { rocketGun: true, bullets: 1, rocket: { mass: 80 } },
  'gamedata/weapons/b.blk': { bombGun: true, bomb: { mass: 250 } },
  'gamedata/weapons/pod.blk': { targetingPodGun: true, payload: { mass: 202 } },
};
const readDocuments = (entries) => async (path) => entries[path.replace(/^aces\.vromfs\.bin_u\//, '').replace(/\.blkx$/, '.blk')];
const context = {
  commit, read: readDocuments(documents),
  locales: new Map([
    ['weapons/a', { en: 'AIM-9L', zh: 'AIM-9L' }],
    ['weapons/b', { en: 'GBU-12', zh: 'GBU-12' }],
    ['weapons/pod', { en: 'Sniper targeting pod', zh: '狙击手瞄准吊舱' }],
  ]),
};
const option = (name, blk, rest = {}) => ({ name, Weapon: { blk, bullets: 1 }, ...rest });

test('filters synchronized Air RB target profiles per aircraft and omits helicopters', async () => {
  const model = { WeaponSlots: { WeaponSlot: { index: 1, tier: 0,
    WeaponPreset: option('gbu_12', 'gamedata/weapons/b.blk') } } };
  const battleZoneTargetCatalog = { rankCeiling: 42, bands: [
    { min: 0, max: 20, health: 22000, label: '重生战区' },
    { min: 21, max: Infinity, health: 25900, label: '重生战区' },
  ] };
  const unitCosts = { unitClass: 'exp_fighter', economicRankHistorical: 21 };
  const plane = await customLoadout('plane', model, { ...context, unitCosts, battleZoneTargetCatalog });
  assert.deepEqual(plane.battle_zone_targets.variants, [
    { id: 'hp_25900', label: '重生战区', health: 25900, room_br_min: 8, room_br_max: 9 },
  ]);
  const heli = await customLoadout('heli', model, { ...context, unitCosts: { unitClass: 'exp_helicopter' }, battleZoneTargetCatalog });
  assert.equal(heli.battle_zone_targets, undefined);
  await assert.rejects(() => customLoadout('missing_rank', model, { ...context,
    unitCosts: { unitClass: 'exp_fighter' }, battleZoneTargetCatalog }), /economic rank/);
  const dynamic = await customLoadout('dynamic', model, { ...context, unitCosts: { ...unitCosts,
    economicRankHistorical: 18, modifications: { optional: { addMrank: 3 } } }, battleZoneTargetCatalog });
  assert.deepEqual(dynamic.battle_zone_targets.variants.map(v => [v.health, v.room_br_min, v.room_br_max]),
    [[22000, 7, 7.7], [25900, 8, 9]]);
});

test('exports actual editable slot IDs, display tiers and game restrictions without inventing fixed mounts', async () => {
  const model = { WeaponSlots: {
    maxloadMass: 11793, maxloadMassLeftConsoles: 5896, maxloadMassRightConsoles: 5896, maxDisbalance: 1900,
    WeaponSlot: [
      { index: 0, WeaponPreset: option('fixed', 'gamedata/weapons/does_not_exist.blk') },
      { index: 1, tier: 12, order: 1, WeaponPreset: option('aim_9l', 'gamedata/weapons/a.blk') },
      { index: 2, tier: 11, order: 3, WeaponPreset: option('gbu_12', 'gamedata/weapons/b.blk', {
        DependentWeaponPreset: { slot: 6, preset: 'sniper' }, BannedWeaponPreset: { slot: 1, preset: 'aim_9l' },
        reqModification: ['bomb_mod', 'pod_mod'],
      }) },
      { index: 6, tier: 7, notUseforDisbalanceCalculation: true, WeaponPreset: option('sniper', 'gamedata/weapons/pod.blk') },
      { index: 8, tier: 5, notUseforDisbalanceCalculation: true },
    ],
  } };
  const data = await customLoadout('f_15e', model, context);
  assert.equal(data.slot_count, 13);
  assert.deepEqual(data.slots.map(({ id, tier }) => [id, tier]), [[1, 12], [2, 11], [6, 7], [8, 5]]);
  assert.deepEqual(data.slots[1].options[0].requires, [{ slot: 6, option: 'sniper' }]);
  assert.deepEqual(data.slots[1].options[0].excludes, [{ slot: 1, option: 'aim_9l' }]);
  assert.deepEqual(data.slots[1].options[0].required_mods, ['bomb_mod', 'pod_mod']);
  assert.equal(data.slots[2].not_for_imbalance, true);
  assert.deepEqual(data.slots[3].options, []);
  assert.deepEqual(data.limits, { max_mass_kg: 11793, max_left_mass_kg: 5896, max_right_mass_kg: 5896, max_imbalance_kg: 1900 });
  assert.equal(data.slots[2].options[0].mass_kg, 202);
});

test('nested containers follow the client count override and rack mass formulas', async () => {
  const read = readDocuments({
    'gamedata/weapons/outer.blk': { container: true, blk: 'gamedata/weapons/inner.blk', bullets: 2, mass: 20 },
    'gamedata/weapons/inner.blk': { container: true, blk: 'gamedata/weapons/rocket.blk', bullets: 4, mass: 3 },
    'gamedata/weapons/rocket.blk': { rocketGun: true, bullets: 1, rocket: { mass: 5 } },
  });
  const preset = { name: 'rack', Weapon: { blk: 'gamedata/weapons/outer.blk', trigger: 'rockets' } };
  const data = await customOption(preset, { ...context, read });
  assert.equal(data.stores[0].count, 8);
  assert.equal(data.mass_kg, 66); // 8 * 5 + 20 + 2 * 3
  assert.equal(data.weight_complete, true);
  preset.Weapon.bullets = 1;
  const override = await customOption(preset, { ...context, read });
  assert.equal(override.stores[0].count, 1);
  assert.equal(override.mass_kg, 31);
  preset.Weapon.mass = 7;
  assert.equal((await customOption(preset, { ...context, read })).mass_kg, 38);
});

test('bomb count opens containers while battle-zone damage keeps the exact whole-rack cost', async () => {
  const read = readDocuments({
    'gamedata/weapons/containers/pair.blk': { container: true, blk: 'gamedata/weapons/bombguns/bomb.blk', bullets: 2, mass: 10 },
    'gamedata/weapons/bombguns/bomb.blk': { bombGun: true, bomb: { mass: 508, explosiveType: 'tnt' } },
  });
  const ctx = { ...context, read, slotId: 7, unitCosts: { weapons: {
    custom_presets: { slot: { index: 7, pair: { containers_pair: 1 } } },
    containers_pair: { weaponDamage: 12613, totalBombCount: 2 },
  } } };
  const preset = { name: 'pair', Weapon: { blk: 'gamedata/weapons/containers/pair.blk', trigger: 'bombs' } };
  const result = await customOption(preset, ctx);
  assert.equal(result.bomb_count, 2);
  assert.equal(result.battle_zone_damage, 12613);
  assert.equal(result.battle_zone_complete, true);
  assert.equal(result.mass_kg, 1026);
  delete ctx.unitCosts.weapons.containers_pair.weaponDamage;
  const unknown = await customOption(preset, ctx);
  assert.equal(unknown.bomb_count, 2);
  assert.equal(unknown.battle_zone_damage, null);
  assert.equal(unknown.battle_zone_complete, false);
});

test('explicitly inert rocket payloads remain zero while economic damage still takes priority', async () => {
  const read = readDocuments({
    'gamedata/weapons/rocketguns/kh38.blk': { rocketGun: true, rocket: { mass: 500, bulletType: 'ap_tank' } },
  });
  const ctx = { ...context, read, slotId: 3, unitCosts: { weapons: {
    custom_presets: { slot: { index: 3, kh38: { rocketguns_kh38: 1 } } }, rocketguns_kh38: {},
  } } };
  const preset = { name: 'kh38', Weapon: { blk: 'gamedata/weapons/rocketguns/kh38.blk', trigger: 'atgm', bullets: 1 } };
  const result = await customOption(preset, ctx);
  assert.equal(result.bomb_count, 0);
  assert.equal(result.battle_zone_damage, 0);
  assert.equal(result.battle_zone_complete, true);
  ctx.unitCosts.weapons.rocketguns_kh38.weaponDamage = 123;
  assert.equal((await customOption(preset, ctx)).battle_zone_damage, 123);
  delete ctx.unitCosts.weapons.rocketguns_kh38.weaponDamage;
  preset.Weapon.trigger = 'rockets';
  assert.equal((await customOption(preset, ctx)).battle_zone_damage, 0);
  assert.equal((await customOption(preset, ctx)).battle_zone_complete, true);
  delete ctx.unitCosts.weapons.rocketguns_kh38;
  assert.equal((await customOption(preset, ctx)).battle_zone_complete, false);
});

// Pinned game curve segment used by the AGM-130A's 578.61 kg TNT-equivalent
// charge. The separate physical-explosion suite checks the complete table.
const explosiveConfig = { explosiveTypes: { comp_h6: { strengthEquivalent: 1.35 } },
  explosiveTypeToSplashParams: { explosiveMassToDamage: { p0: [500, 10000], p1: [700, 12500] },
    explosiveMassToPenetration: { p0: [500, 111], p1: [700, 127] } } };
const bombingZone = { armorThickness: 25, armorThrough: 1, restrainExplosionDamage: 0.6,
  splashPenetrationToArmorThreshold: 0, napalmDamageMult: 13 };
const agmDocument = { rocketGun: true, rocket: { mass: 1323, explosiveMass: 428.6,
  explosiveType: 'comp_h6', bulletType: 'rocket_tank', hitPowerMult: 400, damage: { explosive: { offset: 0.75 } } } };

test('AGM-130A in the bombguns directory estimates damage without inventing a reward input or bomb count', async () => {
  const read = readDocuments({ 'gamedata/weapons/bombguns/us_2000lb_agm_130a_12.blk': agmDocument });
  const ctx = { ...context, read, explosiveConfig, bombingZone, slotId: 3, unitCosts: { weapons: {
    custom_presets: { slot: { index: 3, agm_130: { bombguns_us_2000lb_agm_130a_12: 1 } } },
    bombguns_us_2000lb_agm_130a_12: { atgmVisibilityType: 'infraRedWithMITL' },
  } } };
  const preset = { name: 'agm_130', Weapon: { blk: 'gamedata/weapons/bombguns/us_2000lb_agm_130a_12.blk', trigger: 'atgm', bullets: 1 } };
  const result = await customOption(preset, ctx);
  assert.equal(result.battle_zone_damage, 10983);
  assert.equal(result.battle_zone_estimated, true);
  assert.equal(result.battle_zone_reward_damage, 0);
  assert.equal(result.battle_zone_reward_complete, true);
  assert.equal(result.battle_zone_damaging, true);
  assert.equal(result.bomb_count, 0);
  const missingConfig = await customOption(preset, { ...ctx, explosiveConfig: undefined });
  assert.equal(missingConfig.battle_zone_damage, null);
  assert.equal(missingConfig.battle_zone_complete, false);
  assert.equal(missingConfig.battle_zone_reward_damage, 0);
  const missingArmor = await customOption(preset, { ...ctx, bombingZone: undefined });
  assert.equal(missingArmor.battle_zone_damage, null);
  assert.equal(missingArmor.battle_zone_complete, false);
  assert.equal(missingArmor.battle_zone_damaging, true);
  preset.Weapon.trigger = 'aam';
  assert.equal((await customOption(preset, ctx)).battle_zone_damage, 0);
  assert.equal((await customOption(preset, ctx)).battle_zone_damaging, false);
});

test('a shaped-charge weapon estimates only its supported blast contribution', async () => {
  const shaped = structuredClone(agmDocument);
  shaped.rocket.bulletType = 'heat';
  const read = readDocuments({ 'gamedata/weapons/rocketguns/shaped.blk': shaped });
  const ctx = { ...context, read, explosiveConfig, bombingZone, slotId: 3, unitCosts: { weapons: {
    custom_presets: { slot: { index: 3, shaped: { rocketguns_shaped: 1 } } },
    rocketguns_shaped: { atgmVisibilityType: 'infraRed' },
  } } };
  const result = await customOption({ name: 'shaped', Weapon: {
    blk: 'gamedata/weapons/rocketguns/shaped.blk', trigger: 'atgm', bullets: 1,
  } }, ctx);
  assert.equal(result.battle_zone_damage, 10983);
  assert.equal(result.battle_zone_complete, true);
  assert.equal(result.battle_zone_estimated, true);
  assert.equal(result.battle_zone_damaging, true);
  assert.equal(result.battle_zone_reward_damage, 0);
  assert.equal(result.battle_zone_reward_complete, true);
});

test('a ground-only anti-radiation seeker is estimated despite its shared aam bullet type, while an aam mount stays excluded', async () => {
  const document = { rocketGun: true, rocket: { mass: 88, bulletType: 'aam', explosiveType: 'hmx', explosiveMass: 2.94835,
    guidanceType: 'radar', guidance: { radarSeeker: { groundVehiclesAsTarget: true, aircraftAsTarget: false,
      targetSignatureType: 'radarIntercept', active: false } } } };
  const read = readDocuments({ 'gamedata/weapons/rocketguns/us_agm_122.blk': document });
  const config = { explosiveTypes: { hmx: { strengthEquivalent: 1.656 } }, explosiveTypeToSplashParams: {
    explosiveMassToDamage: { p0: [3, 350], p1: [8, 450] }, explosiveMassToPenetration: { p0: [3, 35], p1: [5, 40] },
  } };
  const ctx = { ...context, read, explosiveConfig: config, bombingZone, slotId: 1, unitCosts: { weapons: {
    custom_presets: { slot: { index: 1, arm: { rocketguns_us_agm_122: 1 } } }, rocketguns_us_agm_122: { atgmVisibilityType: 'arm' },
  } } };
  const preset = { name: 'arm', Weapon: { blk: 'gamedata/weapons/rocketguns/us_agm_122.blk', trigger: 'atgm', bullets: 1 } };
  const result = await customOption(preset, ctx);
  assert.equal(result.battle_zone_damage, 388);
  assert.equal(result.battle_zone_damaging, true);
  assert.equal(result.battle_zone_reward_damage, 0);
  preset.Weapon.trigger = 'aam';
  const excluded = await customOption(preset, ctx);
  assert.equal(excluded.battle_zone_damage, 0);
  assert.equal(excluded.battle_zone_damaging, false);
});

test('F-15EX fuel plus six independent Mk82s uses 14784, retaining a zero reward input', async () => {
  const read = readDocuments({
    'gamedata/weapons/drop_tank/us_750_gal_fastpack_f_15c_left.blk': { fuelTankGun: true, payload: { mass: 100 } },
    'gamedata/weapons/bombguns/us_500lb_mk_82_ldgp.blk': { bombGun: true, bomb: { mass: 240.9 } },
  });
  const ctx = { ...context, read, slotId: 6, unitCosts: { weapons: {
    custom_presets: { slot: { index: 6, us_mk82_x6_tank_slot6_fuel_tank: {
      drop_tank_us_750_gal_fastpack_f_15c_left: 1, bombguns_us_500lb_mk_82_ldgp: 6,
    } } },
    drop_tank_us_750_gal_fastpack_f_15c_left: { weaponmask: 0 },
    bombguns_us_500lb_mk_82_ldgp: { weaponDamage: 2464, totalBombCount: 1 },
  } } };
  const result = await customOption({ name: 'us_mk82_x6_tank_slot6_fuel_tank', Weapon: [
    { trigger: 'fuel tanks', blk: 'gamedata/weapons/drop_tank/us_750_gal_fastpack_f_15c_left.blk', bullets: 1 },
    ...Array.from({ length: 6 }, () => ({ trigger: 'bombs', blk: 'gamedata/weapons/bombguns/us_500lb_mk_82_ldgp.blk', bullets: 1 })),
  ] }, ctx);
  assert.equal(result.battle_zone_damage, 14784);
  assert.equal(result.battle_zone_estimated, false);
  assert.equal(result.battle_zone_reward_damage, 0);
  assert.equal(result.bomb_count, 6);
});

test('fallback rack ammunition is counted once and ambiguous canonical paths fail closed', async () => {
  const read = readDocuments({
    'gamedata/weapons/containers/missiles.blk': { container: true, blk: 'gamedata/weapons/rocketguns/missile.blk', bullets: 3 },
    'gamedata/weapons/rocketguns/missile.blk': agmDocument,
    'gamedata/weapons/a/b.blk': agmDocument, 'gamedata/weapons/a_b.blk': agmDocument,
  });
  const ctx = { ...context, read, explosiveConfig, bombingZone, slotId: 1, unitCosts: { weapons: {
    custom_presets: { slot: { index: 1, racks: { containers_missiles: 2 }, collision: { a_b: 2 } } },
    containers_missiles: {}, a_b: {},
  } } };
  const rack = { blk: 'gamedata/weapons/containers/missiles.blk', trigger: 'atgm' };
  const result = await customOption({ name: 'racks', Weapon: [rack, rack] }, ctx);
  assert.equal(result.stores[0].count, 6);
  assert.equal(result.battle_zone_damage, 65896); // round(10982.625 * 6), once for this economic key
  const collision = await customOption({ name: 'collision', Weapon: [
    { blk: 'gamedata/weapons/a/b.blk', trigger: 'atgm' }, { blk: 'gamedata/weapons/a_b.blk', trigger: 'atgm' },
  ] }, ctx);
  assert.equal(collision.battle_zone_damage, null);
  assert.equal(collision.battle_zone_complete, false);
});

test('multi-weapon options sum all stores and explicit additional masses', async () => {
  const data = await customOption({ name: 'pair', Weapon: [
    { blk: 'gamedata/weapons/a.blk', bullets: 2, mass: 10 },
    { blk: 'gamedata/weapons/a.blk', bullets: 1 },
    { blk: 'gamedata/weapons/pod.blk', bullets: 1 },
    { dummy: true, blk: 'gamedata/weapons/missing.blk' },
  ] }, context);
  assert.equal(data.mass_kg, 452);
  assert.equal(data.stores.length, 2);
  assert.equal(data.stores[0].count, 3);
  assert.equal(data.name, '3 × AIM-9L + 1 × Sniper targeting pod');
});

test('repeated scalar masses use the first DataBlock parameter instead of becoming missing or using the last', async () => {
  const data = await customOption({ name: '25lb', Weapon: { blk: 'gamedata/weapons/uk_25lb.blk', bullets: 4, mass: [10, 9] } },
    { ...context, read: readDocuments({ 'gamedata/weapons/uk_25lb.blk': { rocketGun: true, rocket: { mass: [27.26, 26.7] } } }) });
  assert.equal(data.mass_kg, 119.04);
  assert.equal(data.weight_complete, true);
});

test('unknown mass stays unknown and untranslated names do not expose raw game identifiers', async () => {
  const data = await customOption({ name: 'new_pod', Weapon: { blk: 'gamedata/weapons/new_pod.blk', trigger: 'targetingPod' } },
    { ...context, read: readDocuments({ 'gamedata/weapons/new_pod.blk': { targetingPodGun: true, payload: {} } }) });
  assert.equal(data.mass_kg, null);
  assert.equal(data.weight_complete, false);
  assert.match(data.name_zh, /名称待补全/);
  assert.doesNotMatch(data.name, /new_pod|gamedata/);
});

test('hidden fuel equipment is omitted unless the game opts into the weapon menu', async () => {
  const ctx = { ...context, read: readDocuments({ 'gamedata/weapons/tank.blk': { fuelTankGun: true, payload: { mass: 200 } } }) };
  const preset = option('tank', 'gamedata/weapons/tank.blk');
  assert.equal(await customOption(preset, ctx), null);
  preset.showInWeaponMenu = true;
  assert.equal((await customOption(preset, ctx)).mass_kg, 200);
});

test('weight restrictions use fuel-tank payload mass and gun ammunition exactly as the client', async () => {
  const read = readDocuments({
    'gamedata/weapons/tank.blk': { fuelTankGun: true, payload: { mass: 564, type: 'fmModule', itemType1: 'fuelTank' }, fuelMass: 2400 },
    'gamedata/weapons/gun.blk': { mass: 120, bullet: [{ mass: 0.25 }, { mass: 0.5 }] },
    'gamedata/weapons/flare.blk': { rocketGun: true, rocket: { mass: 0.1 }, mass: 5 },
    'gamedata/weapons/cm.blk': { rocketGun: true, rocket: { mass: 0.1 } },
  });
  const ctx = { ...context, read };
  const tank = await customOption(option('tank', 'gamedata/weapons/tank.blk', { showInWeaponMenu: true }), ctx);
  assert.equal(tank.mass_kg, 564); // The loadout editor does not add fuel from the flight model.
  const gun = await customOption({ name: 'gun', Weapon: { blk: 'gamedata/weapons/gun.blk', trigger: 'cannon', bullets: 200 } }, ctx);
  assert.equal(gun.mass_kg, 170); // 120 kg gun + 200 * first bullet.mass.
  const flare = await customOption({ name: 'flare', Weapon: { blk: 'gamedata/weapons/flare.blk', trigger: 'flares', bullets: 60 } }, ctx);
  assert.equal(flare.mass_kg, 5); // needBulletParams=false, but the 5 kg rack remains.
  const cm = await customOption({ name: 'cm', Weapon: { blk: 'gamedata/weapons/cm.blk', trigger: 'countermeasures', bullets: 60 } }, ctx);
  assert.equal(cm.mass_kg, 0); // This category's explicit client default is known, not missing data.
  assert.equal(cm.weight_complete, true);
});

test('existing local weapon icons are reused with an official fallback and no new downloads', () => {
  const url = 'https://static.encyclopedia.warthunder.com/gui_skin/flir_container.png';
  assert.equal(customIconUrl('flir_container', { [url]: '/weapon-icons/cache/abcd-flir_container.png' }), '/weapon-icons/cache/abcd-flir_container.png');
  assert.equal(customIconUrl('flir_container'), url);
  assert.equal(customIconUrl('flir_container', { [url]: '/weapon-icons/../other.png' }), url);
});

test('unnamed source variants use their explicit payload/base locale without changing weapon identity', async () => {
  const ctx = { ...context, read: readDocuments({
    'gamedata/weapons/us_300gal_a_7k_aero_1d_drop_tank_left.blk': { fuelTankGun: true, payload: { mass: 120, bulletName: 'us_300gal_aero_1d_drop_tank' } },
    'gamedata/weapons/su_lmur_wo_mitl.blk': { rocketGun: true, rocket: { mass: 105, bulletName: 'lmur' } },
  }), locales: new Map([
    ['weapons/us_300gal_aero_1d_drop_tank_left', { en: 'Drop tank (300 gal.)', zh: '可抛副油箱 (300 加仑)' }],
    ['weapons/su_lmur', { en: 'LMUR "Izdeliye 305" missiles', zh: 'LMUR“产品 305”空对地导弹' }],
  ]) };
  const tank = await customOption(option('tank', 'gamedata/weapons/us_300gal_a_7k_aero_1d_drop_tank_left.blk', { showInWeaponMenu: true }), ctx);
  assert.equal(tank.stores[0].name_zh, '可抛副油箱 (300 加仑)');
  assert.equal(tank.stores[0].id, 'us_300gal_a_7k_aero_1d_drop_tank_left');
  const missile = await customOption(option('lmur', 'gamedata/weapons/su_lmur_wo_mitl.blk'), ctx);
  assert.equal(missile.stores[0].name_zh, 'LMUR“产品 305”空对地导弹');
  assert.equal(missile.stores[0].id, 'su_lmur_wo_mitl');
  assert.equal(missile.mass_kg, 105);
});

test('mutual dependencies are preserved and unresolved upstream references follow the client with an audit trail', async () => {
  const model = { WeaponSlots: { weaponsSlotCount: 4, maxloadMass: -1, WeaponSlot: [
    { index: 3, tier: 0, WeaponPreset: option('left', 'gamedata/weapons/a.blk', { DependentWeaponPreset: { slot: 8, preset: 'right' } }) },
    { index: 8, tier: 3, WeaponPreset: option('right', 'gamedata/weapons/a.blk', { DependentWeaponPreset: { slot: 3, preset: 'left' } }) },
  ] } };
  const result = await customLoadout('jh_7a', model, context);
  assert.equal(result.slot_count, 4);
  assert.equal(result.limits.max_mass_kg, null);
  assert.equal(result.slots[0].options[0].requires[0].slot, 8);
  model.WeaponSlots.WeaponSlot[0].WeaponPreset.DependentWeaponPreset.preset = 'nonexistent';
  model.WeaponSlots.WeaponSlot[0].WeaponPreset.BannedWeaponPreset = { slot: 90, preset: 'removed' };
  const unresolved = await customLoadout('jh_7a', model, context);
  assert.deepEqual(unresolved.slots[0].options[0].requires, []);
  assert.deepEqual(unresolved.slots[0].options[0].excludes, []);
  assert.deepEqual(unresolved.source_warnings, [
    { kind: 'unresolved_source_rule', slot: 3, option: 'left', rule: 'requires', target: { slot: 8, option: 'nonexistent' } },
    { kind: 'unresolved_source_rule', slot: 3, option: 'left', rule: 'excludes', target: { slot: 90, option: 'removed' } },
  ]);
  assert.deepEqual(unresolved.slots[1].options[0].requires, [{ slot: 3, option: 'left' }]);
});

test('identical duplicate preset definitions do not double selected ammunition or mass', async () => {
  const preset = option('lau_51', 'gamedata/weapons/a.blk');
  const result = await customLoadout('alpha_jet_a', { WeaponSlots: { WeaponSlot: {
    index: 1, tier: 0, WeaponPreset: [preset, structuredClone(preset)],
  } } }, context);
  assert.equal(result.slots[0].options.length, 1);
  assert.equal(result.slots[0].options[0].stores[0].count, 1);
  assert.equal(result.slots[0].options[0].mass_kg, 80);
  assert.deepEqual(result.source_warnings, [{ kind: 'identical_duplicate_preset', slot: 1, option: 'lau_51' }]);
});

test('missing files, invalid paths, container cycles and duplicate options fail explicitly', async () => {
  assert.throws(() => weaponPath('../secret.blk'), /Invalid game weapon path/);
  await assert.rejects(resolveWeapon({ blk: 'gamedata/weapons/missing.blk' }, context.read), /Missing game weapon/);
  const cyclic = readDocuments({ 'gamedata/weapons/cycle.blk': { container: true, blk: 'gamedata/weapons/cycle.blk' } });
  await assert.rejects(resolveWeapon({ blk: 'gamedata/weapons/cycle.blk' }, cyclic), /Cyclic\/deep weapon container/);
  await assert.rejects(customLoadout('test', { WeaponSlots: { WeaponSlot: { index: 1, tier: 0,
    WeaponPreset: [option('same', 'gamedata/weapons/a.blk'), option('same', 'gamedata/weapons/b.blk')] } } }, context), /duplicate options/);
});
