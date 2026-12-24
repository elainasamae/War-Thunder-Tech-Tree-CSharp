import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { damageModelArmour, enrichGroundSpecifications, enrichNavalSpecifications, groundArmour, gunReload, navalCrew, uniformNavalArmour } from '../tools/missing-ground-naval-specs.mjs';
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
  assert.deepEqual(result.protection.features, ['LWS']);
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

test('a single-shot gun reloads in the interval of its fire rate, a launcher or a belt does not', () => {
  // Strv 81 (RB 52): the vehicle's own rate, slower with a basic crew. T-80BV-RM: an autoloader.
  assert.deepEqual(gunReload({ shotFreq: 0.16 }, { shotFreq: 0.13 }, 6.3), { basic: 8.1, aces: 6.3, unit: 's' });
  assert.deepEqual(gunReload({ autoLoader: true }, { shotFreq: 1 / 6 }, 6), { basic: 6, aces: 6, unit: 's' });
  // 12.5 s x 1.3 is 16.25: the card shows 16.2.
  assert.deepEqual(gunReload({}, { shotFreq: 0.08 }, 12.5), { basic: 16.2, aces: 12.5, unit: 's' });
  assert.equal(gunReload({}, { shotFreq: 2, bulletsCartridge: 2 }, 10), null);
  assert.equal(gunReload({}, { shotFreq: 0.45 }, 1), null);
  assert.equal(gunReload({}, { shotFreq: 0.2 }, undefined), null);
  assert.equal(gunReload({}, undefined, 5), null);
});
