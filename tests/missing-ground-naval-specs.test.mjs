import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { damageModelArmour, enrichGroundSpecifications, enrichNavalSpecifications, firstOrderRounds, groundArmour, groundFigures, groundReload, gunFeatures, navalArmament, navalCrew, navalFigures, sightZoom, stateRules, uniformNavalArmour } from '../tools/missing-ground-naval-specs.mjs';
const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/missing-ground-naval-specs.json', import.meta.url), 'utf8'));

test('ground and naval enrichers never modify real Wiki specifications', () => {
  for (const source of [undefined, 'wiki']) {
    const spec = { source, crew: 4, protection: { features: [] } };
    assert.equal(enrichGroundSpecifications(spec, fixture.germ_leopard_2a8.doc), spec);
    assert.equal(enrichNavalSpecifications(spec, fixture.jp_cruiser_takao.doc), spec);
  }
});

test('unavailable features remain unknown, not a confirmed absence', () => {
  const source = { source: 'datamine', protection: { features: [], support: [] }, optics: { features: [] }, main_gun: { features: [] } };
  const original = structuredClone(source);
  const ground = enrichGroundSpecifications(source);
  assert.equal(ground.protection.features, null);
  assert.equal(ground.protection.support, null);
  assert.equal(ground.optics.features, null);
  assert.equal(ground.main_gun.features, null);
  assert.deepEqual(source, original);
  const naval = enrichNavalSpecifications({ source: 'datamine', armour: [], features: [] });
  assert.equal(naval.armour, null);
  assert.equal(naval.features, null);
  for (const key of ['crew', 'sections', 'displacement', 'model_empty_mass', 'reverse_speed']) assert.equal(naval[key], undefined);
});

test('naval crew sums repeated BLK keys, not just non-array members', () => {
  assert.equal(navalCrew(fixture.jp_cruiser_agano.doc), 700);
  assert.equal(navalCrew({ tank_crew: { sailor: [{ dmPart: 'a', crew: 3 }, { dmPart: 'b', crew: 2 }], minCrewMemberAliveCount: 999 } }), 5);
  assert.equal(navalCrew({ tank_crew: { sailor: { dmPart: 'a' } } }), null);
  assert.equal(navalCrew({ tank_crew: { sailor: { dmPart: 'a', crew: -2 } } }), null);
});

test('Takao has directly specified crew, water sections, empty mass and scout plane', () => {
  const result = enrichNavalSpecifications({ source: 'datamine', naval: true, features: [], armour: [] }, fixture.jp_cruiser_takao.doc);
  assert.equal(result.crew, 990);
  assert.equal(result.sections, 9);
  assert.equal(result.sections_source, 'shipCover.cover');
  assert.equal(result.model_empty_mass, '15244.854 t');
  assert.equal(result.displacement, undefined);
  assert.deepEqual(result.reverse_speed, { rb: 20, sb: 20, unit: 'km/h' });
  assert.deepEqual(result.features, ['Scout plane']);
  assert.deepEqual(result.armour, [{ part: 'Hull', value: '25.4 mm (steel)' }, { part: 'Superstructure', value: '8 mm (steel)' }]);
});

test('boat armour respects leaf material overrides and mixed thickness stays unknown', () => {
  const vc1 = enrichNavalSpecifications({ source: 'datamine' }, fixture.fr_vc1.doc);
  assert.equal(vc1.crew, 15);
  assert.deepEqual(vc1.armour, [{ part: 'Hull', value: '40 mm (wood)' }, { part: 'Superstructure', value: '4 mm (steel)' }]);
  const monitor = enrichNavalSpecifications({ source: 'datamine' }, fixture.fr_l990_monitor.doc);
  assert.equal(monitor.crew, 8);
  assert.equal(monitor.armour.some((part) => part.part === 'Superstructure'), false);
  assert.equal(uniformNavalArmour({ armorThickness: 20, armorClass: 'ship_structural_steel' }), null);
  assert.equal(uniformNavalArmour({ armorThickness: 20, armorClass: 'ship_structural_steel', a_dm: {}, b_dm: { armorThickness: 30 } }), null);
});

test('ground optics include upgrade effects and the driver thermal imager', () => {
  const { doc, equipment } = fixture.germ_leopard_2a8;
  const result = enrichGroundSpecifications({ source: 'datamine', protection: { crew: 4 }, optics: { zoom: { gunner: '3.0x–12.0x' } } }, doc, equipment);
  assert.deepEqual(result.protection.features, ['APS']);
  assert.deepEqual(result.protection.support, ['Smoke grenades', 'Dual control']);
  assert.deepEqual(result.optics.features, ['Laser rangefinder']);
  assert.equal(result.optics.device.driver, 'Thermal imager');
  assert.equal(result.optics.resolution.driver, '500x300');
  assert.equal(result.optics.resolution.commander, '1200x800');
  assert.equal(result.optics.zoom.gunner, '3.0x–12.0x');
  assert.equal(result.optics.zoom.commander, undefined);
});

test('positive support and LWS evidence is retained without inferring absent gear', () => {
  const { doc, equipment } = fixture.cn_zbd_04;
  const result = enrichGroundSpecifications({ source: 'datamine' }, doc, equipment);
  assert.equal(result.protection.features, null);
  assert.equal(result.protection.support.includes('LWS'), true);
  assert.deepEqual(result.optics.features, ['Laser rangefinder', 'Scout UAV']);
  assert.equal(result.optics.device.driver, 'Night vision device');
  assert.equal(result.protection.support.includes('ESS'), false);
});

test('enrichment preserves existing values and is idempotent', () => {
  const source = { source: 'datamine', crew: 123, sections: 20, displacement: '999 t', features: ['Radar'], armour: [{ part: 'Hull', value: 'known' }] };
  const result = enrichNavalSpecifications(source, fixture.jp_cruiser_takao.doc);
  assert.equal(result.crew, 123);
  assert.equal(result.sections, 20);
  assert.equal(result.sections_source, undefined);
  assert.equal(result.displacement, '999 t');
  assert.equal(result.armour[0].value, 'known');
  assert.deepEqual(enrichNavalSpecifications(result, fixture.jp_cruiser_takao.doc), result);
  const { doc, equipment } = fixture.germ_leopard_2a8;
  const ground = enrichGroundSpecifications({ source: 'datamine' }, doc, equipment);
  assert.deepEqual(enrichGroundSpecifications(ground, doc, equipment), ground);
});

test('ground armour is the shop table in whole millimetres, as on the official card', () => {
  assert.deepEqual(groundArmour({}, { armorThicknessHull: [25.4, 38.1, 25.4], armorThicknessTurret: [57.15, 25.4, 0] }), { hull: '25 / 38 / 25', turret: '57 / 25 / 0' });
  // A table without the turret does not mean that the damage model may be asked for it.
  assert.deepEqual(groundArmour({ DamageParts: { t: { armorClass: 'RHA_tank', armorThickness: 9, turret_front_dm: {}, turret_side_dm: {}, turret_back_dm: {} } } }, { armorThicknessHull: [76, 51, 38] }), { hull: '76 / 51 / 38', turret: null });
  assert.deepEqual(groundArmour({}, undefined), { hull: null, turret: null });
});

test('the damage model stands in only where it can be read in one way', () => {
  // NKL-26: a 5 mm plate in front of a plywood hull on sheet metal.
  const sled = { DamageParts: {
    hull: { armorClass: 'tank_structural_steel', armorThickness: 2, body_back_dm: {}, turret_back_dm: {}, turret_front_dm: {}, turret_01_side_dm: { armorThickness: 10 } },
    wood_parts: { armorClass: 'ship_wood', armorThickness: 9, body_front_dm: {}, body_side_dm: {}, superstructure_side_dm: {}, superstructure_back_dm: {} },
    armour_part: { armorClass: 'RHA_tank', superstructure_front_dm: { armorThickness: 5 } },
  } };
  assert.deepEqual(groundArmour(sled), { hull: '5 / 0 / 0', turret: '0 / 0 / 0' });
  const plate = (front) => ({ DamageParts: { hull: { armorClass: 'RHA_tank', armorThickness: 10, body_side_dm: {}, body_back_dm: {}, ...front } } });
  assert.equal(damageModelArmour(plate({ body_front_dm: {} }), 'body|superstructure'), '10 / 10 / 10');
  assert.equal(damageModelArmour(plate({ body_front_dm: {}, superstructure_front_dm: { armorThickness: 14 } }), 'body|superstructure'), null);
  assert.equal(damageModelArmour(plate({}), 'body|superstructure'), null);
});

test('the main gun reloads in the shop time for an ace crew, 1.3 times that for a basic one', () => {
  // Strv 81 (RB 52): the vehicle's own rate, slower with a basic crew. T-80BV-RM: an autoloader.
  assert.deepEqual(groundReload({ shotFreq: 0.16 }, { shotFreq: 0.13 }, 6.3), { basic: 8.1, aces: 6.3, unit: 's' });
  assert.deepEqual(groundReload({ autoLoader: true }, { shotFreq: 1 / 6 }, 6), { basic: 6, aces: 6, unit: 's' });
  // 12.5 s x 1.3 is 16.25: the card shows 16.2.
  assert.deepEqual(groundReload({}, { shotFreq: 0.08 }, 12.5), { basic: 16.2, aces: 12.5, unit: 's' });
  // PGZ-625: a new magazine. ZSU-23-4: all its rounds are in the gun. BM-13: the salvo is gone.
  assert.deepEqual(groundReload({ bullets: 500 }, { shotFreq: 66.66, reloadTime: 4, bulletsCartridge: 800 }, 4), { basic: 5.2, aces: 4, unit: 's' });
  assert.equal(groundReload({ bullets: 500 }, { shotFreq: 14.166, reloadTime: 4, bulletsCartridge: 500 }, 4), null);
  assert.equal(groundReload({ bullets: 16 }, { shotFreq: 2, reloadTime: 8 }, 8), null);
  // Nothing known is not "never reloads".
  assert.equal(groundReload({}, { shotFreq: 0.2 }, undefined), undefined);
  assert.equal(groundReload({}, undefined, 5), undefined);
});

// config/gameparams.blkx and config/modifications.blkx of 2.63.0.32, trimmed.
const penalty = (effects) => ({ invertEnableLogic: true, effects });
const rules = stateRules({ difficulty_settings: {
  baseDifficulty: { easy: { tankMainGearRatioMult: 0.9, mediumTankArcadeBoostInfluence: 1, heavyTankArcadeBoostInfluence: 0.6, tankDestroyerArcadeBoostInfluence: 0.8, spaaArcadeBoostInfluence: 0.8 } },
  noArcadeBoost: {
    off: { arcadePowerMult: 1.716, arcadeTurretBoostHorz: 1.6, arcadeTurretBoostVert: 2.8, modificationsEffect: 1, wholeModificationsEffect: 0.5, shipThrustMultShip: 1, shipThrustMultTorpedoBoat: 1.2,
      shipThrustMultGunBoat: 1.15, shipThrustMultTorpedoGunBoat: 1.2, shipThrustMultSubmarineChaser: 1.3, shipThrustMultDestroyer: 1.05, shipThrustMultFerryBarge: 1.3 },
    on: { modificationsEffect: 0.6, wholeModificationsEffect: 1 },
  } } }, { modifications: {
  new_tank_engine: penalty({ mulHorsePowers: 0.9 }), new_tank_filter: penalty({ mulHorsePowers: 0.95 }), new_tank_transmission: penalty({ mulTransmissionEfficiency: 0.95 }),
  new_tank_horizontal_aiming: penalty({ mulSpeedYaw: 0.85 }), new_tank_vertical_aiming: penalty({ mulSpeedPitch: 0.8 }), tank_additional_armor: penalty({}),
  new_ship_hull: penalty({ mulMaxSpeed: 0.97, mulMaxReverseSpeed: 0.97 }), new_ship_screw: penalty({ mulMaxSpeed: 0.95, mulMaxReverseSpeed: 0.95 }), new_ship_engine: penalty({ mulMaxSpeed: 0.93, mulMaxReverseSpeed: 0.93 }),
  new_main_caliber_turrets: penalty({ mainSpeedYawK: 0.85, mainSpeedPitchK: 0.85 }), new_aux_caliber_turrets: penalty({ auxSpeedYawK: 0.85, auxSpeedPitchK: 0.85 }) } });
const modules = { new_tank_engine: {}, new_tank_filter: {}, new_tank_transmission: {}, new_tank_horizontal_aiming: {}, new_tank_vertical_aiming: {} };
const same = (ab, rb, unit) => ({ ab, rb, sb: rb, unit });
const range = (minimum, maximum) => ({ minimum, maximum });
const abrams = () => ({ expClass: 'exp_tank', arcadePowerMult: 1.5,
  modifications: { ...modules, abrams_protection_improvement: { effects: { changeMass: 3000 } } },
  commonWeapons: { Weapon: [{ blk: 'gun.blk', trigger: 'gunner0', speedYaw: 40, speedPitch: 24, bullets: 42, limits: { yaw: [-180, 180], pitch: [-10, 20] } }] },
  VehiclePhys: { Mass: { Empty: 65760, Fuel: 1000, TakeOff: 66760 }, engine: { horsePowers: 1519, maxRPM: 3000 }, mechanics: { driveGearRadius: 0.32, mainGearRatio: 0.888, sideGearRatio: 4.67, gearRatios: { ratio: [-2.289, -8.305, 0, 5.887, 1.278] } } } });

test('M1A2 SEPv3 has the figures of its official card, stock and with all modifications', () => {
  // https://wiki.warthunder.com/unit/us_m1a2_sep3_abrams, read 2026-12-24 (ace crew for the turret).
  const { figures } = groundFigures(abrams(), rules);
  assert.deepEqual(figures.engine_power, same(range(2058, 2533), range(1343, 1519), 'hp'));
  assert.deepEqual(figures.weight, same(range(66.8, 69.8), range(66.8, 69.8), 't'));
  assert.deepEqual(figures.power_to_weight, same(range(30.8, 36.3), range(20.1, 21.8), 'hp/t'));
  assert.deepEqual(figures.turret_horizontal, same(range(54.4, 75.3), range(34, 40), '°/s'));
  assert.deepEqual(figures.turret_vertical, same(range(53.8, 84), range(19.2, 24), '°/s'));
  assert.deepEqual(figures.forward_speed, same(76, 68, 'km/h'));
  assert.deepEqual(figures.reverse_speed, same(42, 38, 'km/h'));
  assert.deepEqual(figures.vertical_guidance, { minimum: -10, maximum: 20, unit: '°' });
});

test('improvements count for the modified vehicle only, and the last of several rivals', () => {
  // T-72B3: the 2017 kit brings another engine. A stripped engine modification is a penalty of the stock tank.
  const doc = abrams();
  doc.arcadePowerMult = undefined;
  doc.VehiclePhys.engine.horsePowers = 840;
  doc.modifications = { ...modules, kit: { effects: { engine: { horsePowers: 1130 }, changeMass: 1000 } } };
  assert.deepEqual(groundFigures(doc, rules).figures.engine_power, same(range(1302, 2156), range(743, 1130), 'hp'));
  // Certezza: net, then net with the war kit; both state the whole weight and exclude each other.
  doc.modifications = { net: { group: 'armour', effects: { changeMass: 5500 } }, war: { group: 'armour', reqModification: 'net', effects: { changeMass: 5500 } } };
  assert.deepEqual(groundFigures(doc, rules).figures.weight.rb, range(66.8, 72.3));
  // Side skirts are the original vehicle's: the stock one is lighter. Vismod: the modified one is.
  doc.modifications = { tank_additional_armor: { effects: { changeMass: -500 } } };
  assert.deepEqual(groundFigures(doc, rules).figures.weight.rb, range(66.3, 66.8));
  doc.modifications = { vismod: { effects: { changeMass: -800 } } };
  assert.deepEqual(groundFigures(doc, rules).figures.weight.rb, range(66.8, 66));
  // Type 86: the improved turret replaces the gun of the same trigger; its drive is faster.
  doc.modifications = { ...modules, turret: { effects: { commonWeapons: { Weapon: { blk: 'gun.blk', trigger: 'gunner0', speedYaw: 80, speedPitch: 24, limits: { yaw: [-180, 180], pitch: [-10, 20] } } } } } };
  assert.deepEqual(groundFigures(doc, rules).figures.turret_horizontal.rb, range(34, 80));
});

test('a figure without modifications is one number, a fixed gun has no traverse', () => {
  const doc = abrams();
  doc.modifications = {};
  doc.commonWeapons.Weapon[0].limits.yaw = [0, 0];
  const { figures } = groundFigures(doc, rules);
  assert.equal(figures.engine_power.rb, 1519);
  assert.equal(figures.turret_vertical.rb, 24);
  assert.equal(figures.turret_horizontal, null);
  assert.throws(() => stateRules({ difficulty_settings: {} }, { modifications: {} }), /gameparams/);
});

test('sights, ready rack and stabilizer labels as the game client shows them', () => {
  assert.equal(sightZoom(24.744, 5.67), '3.0x–13.0x');
  assert.equal(sightZoom([37.5, 40], [12.3, 21]), '2.0x–6.0x');
  assert.equal(sightZoom(20, 20), '3.7x');
  assert.equal(sightZoom(undefined, undefined), null);
  const rack = { ammoStowages: { ammo1: { weaponTrigger: 'gunner0', shells: [{ a_dm: { count: 2 }, firstStage: true, autoLoad: true }, { b_dm: { count: 58 }, autoLoad: true }, { c_dm: { count: 15 } }] } } };
  assert.equal(firstOrderRounds(rack, 'gunner0'), 60);
  assert.equal(firstOrderRounds(rack, 'gunner1'), null);
  assert.deepEqual(gunFeatures({ gunStabilizer: { hasVertical: true, hasHorizontal: true }, autoLoader: true }), ['Two-plane stabilizer', 'Autoloader']);
  assert.deepEqual(gunFeatures({ gunStabilizer: { hasVertical: true, hasVerticalGunFreeMode: true } }), ['Shoulder stabilizer']);
});

test('USS Fletcher has the figures and guns of its official card', () => {
  const mount = (n, triggerGroup, blk, rest) => ({ trigger: `gunner${n}`, triggerGroup, blk, turret: { head: `${triggerGroup}_${n}` }, ...rest });
  const mk12 = { bullets: 360, speedYaw: 28.75, speedPitch: 15, limits: { yaw: [-150, 150], pitch: [-15, 85] } };
  const bofors = { bullets: 2000, speedYaw: 30, speedPitch: 24, limits: { yaw: [-180, 180], pitch: [-15, 85] } };
  const doc = { expClass: 'exp_destroyer', type: 'typeDestroyer', modifications: { new_ship_hull: {}, new_ship_screw: {}, new_ship_engine: {}, new_main_caliber_turrets: {} },
    ShipPhys: { engines: { maxSpeed: 18, maxReverseSpeed: 7 } }, shipCover: { cover: [{ part: 'a' }, { part: 'b' }] },
    commonWeapons: { Weapon: [...[0, 1, 2, 3, 4].map((n) => mount(n, 'primary', 'x/127mm_mk30.blk', mk12)), mount(5, 'secondary', 'x/40mm_mk1.blk', bofors), mount(5, 'secondary', 'x/40mm_mk1.blk', bofors), { triggerGroup: 'depth_charge', blk: 'dummy_weapon.blk', dummy: true }] } };
  const cost = { crewTotalCount: 273, Shop: { hullMaterial: 'steel', hullThickness: 16, superstructureMaterial: 'steel', superstructureThickness: 4 }, shipMainCaliberReloadTime_127mm_mk30: 2.8, shipAuxCaliberReloadTime_40mm_mk1: 0.375 };
  const figures = navalFigures(doc, rules, { maxSpeed: 18, displacement: 2924000, armorThicknessTurretMainCaliber: [3.2, 3.2, 3.2] }, cost);
  assert.deepEqual(figures.forward_speed, same(range(58, 79), range(56, 65), 'km/h'));
  assert.deepEqual(figures.reverse_speed, same(range(23, 31), range(22, 25), 'km/h'));
  assert.equal(figures.displacement, '2,924 t');
  assert.equal(figures.crew, 273);
  assert.equal(figures.sections, 2);
  assert.deepEqual(figures.armour, [{ part: 'Main fire tower', value: '3 / 3 / 3 mm' }, { part: 'Hull', value: '16 mm (steel)' }, { part: 'Superstructure', value: '4 mm (steel)' }]);
  const guns = navalArmament(doc, rules, cost, (blk) => (blk.includes('40mm') ? { shotFreq: 2.6, reloadTime: 0.375, bulletsCartridge: 4 } : { shotFreq: 0.357 }), (blk) => ({ en: blk, zh: blk }));
  assert.equal(guns.length, 2);
  assert.deepEqual([guns[0].mount, guns[0].mounts, guns[0].per_mount, guns[0].ammunition], ['5 × Turret', 5, 1, 1800]);
  assert.deepEqual(guns[0].reload, { basic: 3.6, aces: 2.8, unit: 's' });
  assert.deepEqual(guns[0].turret_horizontal, same(range(24.4, 28.8), range(24.4, 28.8), '°/s'));
  assert.deepEqual([guns[1].mount, guns[1].mounts, guns[1].per_mount, guns[1].ammunition, guns[1].belt_capacity, guns[1].fire_rate], [null, 1, 2, 4000, 4, 156]);
  // No modification for the secondary turrets: one number.
  assert.equal(guns[1].turret_horizontal.rb, 30);
});
