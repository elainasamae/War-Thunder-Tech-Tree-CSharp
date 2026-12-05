import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateGroundWeaponDamage, validateBombingZone } from '../tools/physical-explosion.mjs';

// Pinned ecbd610ff9aa0248bee3095db0cf28bde9ea5aee explosive.blkx inputs.
// These ten independent weapon families match all 537 matching wpcost entries.
const config = {
  explosiveTypes: { comp_h6: { strengthEquivalent: 1.35 }, comp_b: { strengthEquivalent: 1.31 },
    tgaf_5: { strengthEquivalent: 1.6 }, tnt: { strengthEquivalent: 1 },
    a_ix_1: { strengthEquivalent: 1.25 }, hta: { strengthEquivalent: 1.2 },
    rdx_tnt: { strengthEquivalent: 1.28 }, dhl_1: { strengthEquivalent: 1.54 },
    hmx: { strengthEquivalent: 1.656 } },
  explosiveTypeToSplashParams: { explosiveMassToDamage: Object.fromEntries([
    [0.002, 15], [0.005, 20], [0.008, 25], [0.01, 30], [0.013, 35], [0.03, 70],
    [0.1, 110], [0.2, 130], [0.6, 250], [3, 350], [8, 450], [15, 550], [25, 1100],
    [40, 1500], [80, 1900], [120, 2500], [250, 4200], [500, 10000], [700, 12500],
    [1000, 15000], [1500, 21000], [3500, 30000], [5000, 30500], [6000, 31000],
  ].map((point, i) => [`p${i}`, point])), explosiveMassToPenetration: Object.fromEntries([
    [0.005, 2], [0.1, 4], [0.2, 5], [2, 25], [3, 35], [5, 40], [6, 50],
    [8, 60], [9, 61], [10, 62], [11, 63], [25, 65], [40, 70], [120, 82],
    [300, 96], [500, 111], [700, 127], [1500, 191], [3500, 320], [5000, 350], [6000, 365],
  ].map((point, i) => [`p${i}`, point])) },
};
const bombingZone = { armorThickness: 25, armorThrough: 1, restrainExplosionDamage: 0.6,
  splashPenetrationToArmorThreshold: 0, napalmDamageMult: 13 };
const bomb = (explosiveType = 'comp_h6', explosiveMass = 428.6, extra = {}) => ({ bombGun: true,
  bomb: { bulletType: 'he_bomb', explosiveType, explosiveMass, ...extra } });
const rocket = (explosiveType = 'tnt', explosiveMass = 25.5, extra = {}) => ({ rocketGun: true,
  rocket: { bulletType: 'rocket_tank', explosiveType, explosiveMass, ...extra } });
const rounded = ({ rawDamage, ...result }) => result;
const estimate = document => rounded(estimateGroundWeaponDamage(document, null, config, bombingZone));

test('current physical curve reproduces ten bomb and rocket economic families', () => {
  for (const [name, document, expected] of [
    ['GBU-15v22', bomb(), 10983], ['Mk84', bomb(), 10983],
    ['Mk82', bomb('comp_h6', 87.1), 2464], ['Mk83', bomb('comp_h6', 201.8), 4720],
    ['FAB-500M-62', bomb('tgaf_5', 213), 6307], ['FAB-100M-43', bomb('tnt', 49.93), 1599],
    ['HVAR', rocket('comp_b', 3.45, { hitPowerMult: [1, 400] }), 380],
    ['S-24B', rocket('tnt', 25.5, { damage: { explosive: { offset: 0.3 } } }), 1113],
    ['S-25OFM', rocket('tnt', 20, { damage: { explosive: { offset: 0.3 } } }), 825],
    ['RP-3', rocket('tnt', 6.35, { hitPowerMult: [1, 400] }), 417],
  ]) assert.deepEqual(estimate(document), { damage: expected, explosive: true, estimated: true }, name);
});

test('AGM-130 uses its actual H6 warhead curve and remains explicitly estimated', () => {
  const document = rocket('comp_h6', 428.6, {
    warheadMass: 893.6, mass: 1323, hitPowerMult: 400, damage: { explosive: { offset: 0.75 } },
  });
  // 428.6 * 1.35 = 578.61; (500,10000)..(700,12500) gives 10982.625.
  assert.deepEqual(estimate(document), { damage: 10983, explosive: true, estimated: true });
  assert.deepEqual(rounded(estimateGroundWeaponDamage(document, document.rocket, config, bombingZone)), estimate(document));
  assert.equal(estimate({ ...document, bullets: 12 }).damage, 10983, 'caller owns projectile count');
});

test('the supplied version curve and strength are read instead of hardcoded TNT ratios', () => {
  const changed = structuredClone(config);
  changed.explosiveTypeToSplashParams.explosiveMassToDamage.p18[1] = 15000;
  assert.equal(estimateGroundWeaponDamage(bomb(), null, changed, bombingZone).damage, 11965);
  const changedStrength = structuredClone(config);
  changedStrength.explosiveTypes.comp_h6.strengthEquivalent = 1;
  assert.equal(estimateGroundWeaponDamage(bomb(), null, changedStrength, bombingZone).damage, 8344);
  const boundary = [0.005, 500, 700, 6000];
  for (const mass of boundary) assert.equal(estimate(rocket('tnt', mass)).estimated, true);
  for (const mass of [0.0001, 6001]) assert.equal(estimate(rocket('tnt', mass)).reason, 'outside-damage-curve');
});

test('fuel, solid AP, smoke, countermeasures and air missiles do not acquire invented base damage', () => {
  const zero = { damage: 0, explosive: false, estimated: false };
  assert.deepEqual(estimate({ fuelTankGun: true }), zero);
  assert.deepEqual(estimate({ rocketGun: true, rocket: { bulletType: 'ap_tank' } }), zero);
  // fr_tba_multidart_ab.blkx: explicit kinetic darts, mass 40.5, no explosive fields.
  assert.deepEqual(estimate({ rocketGun: true, rocket: { bulletType: 'apds_fs_long_tank', mass: 40.5 } }), zero);
  assert.deepEqual(estimate(rocket('tnt', 0)), zero);
  for (const bulletType of ['aam', 'sam_tank', 'flare', 'flr', 'chaff', 'chff', 'smoke'])
    assert.deepEqual(estimate(rocket('tnt', 25, { bulletType })), zero, bulletType);
  assert.deepEqual(estimate(rocket('smoke_composition', 25)), zero);
  assert.deepEqual(estimate({ bullet: { bulletType: 'he_i', explosiveMass: 0.05, explosiveType: 'tnt' } }), zero);
});

test('unsupported burning, cluster, nuclear and squash-head effects remain unknown', () => {
  for (const document of [bomb('napalm', 358.3), bomb('tnt', 20, { fireDamage: { damage: 10 } })])
    assert.equal(estimate(document).reason, 'incendiary-requires-economic-damage');
  for (const extra of [{ clusterMunition: { count: 202 } }, { bulletType: 'heat_cluster_bomb' },
    { nuclearYield: 15000 }, { submunitions: [] }]) {
    assert.equal(estimate(bomb('tnt', 20, extra)).damage, null);
    assert.equal(estimate(bomb('tnt', 20, extra)).explosive, true);
  }
  assert.equal(estimate(rocket('tnt', 20, { bulletType: 'hesh_tank' })).reason, 'unsupported-squash-head');
});

test('missing explosive fields do not turn ordinary bombs or missiles into inert zero', () => {
  for (const document of [
    { bombGun: true, bomb: { mass: 250 } },
    { bombGun: true, bomb: { bulletType: 'he_bomb', mass: 250 } },
    { rocketGun: true, rocket: { mass: 500 } },
    { rocketGun: true, rocket: { bulletType: 'rocket_tank', mass: 500 } },
    { rocketGun: true, rocket: { bulletType: 'ap_tank', explosiveType: 'tnt' } },
  ]) assert.deepEqual(estimate(document), {
    damage: null, explosive: true, estimated: false, reason: 'missing-explosive-mass',
  });
  // Exact real marker from uk_25lb_ap_mk1/mk2.blkx, not a missing-data default.
  assert.equal(estimate({ rocketGun: true, rocket: { bulletType: 'ap_tank', mass: 27.26 } }).damage, 0);
});

test('explicit splash or explosive overrides are never silently replaced by the default curve', () => {
  for (const extra of [{ splashDamage: { damage: 999 } }, { splash: { damage: 999 } },
    { damage: { explosive: { damage: 999 } } }, { damage: { explosive: { penetration: 20 } } },
    { damage: { explosive: { offset: NaN } } }, { explosiveStrength: 2 }])
    assert.equal(estimate(rocket('tnt', 25, extra)).reason, 'custom-explosion-override');
  assert.equal(estimate({ ...bomb(), splashDamage: { damage: 999 } }).reason, 'custom-explosion-override');
});

test('missing explosive facts and invalid configuration fail closed with a diagnostic reason', () => {
  const cases = [
    [null, config, 'missing-weapon-document'],
    [{ rocketGun: true }, config, 'missing-projectile'],
    [{ rocketGun: true, rocket: { explosiveType: 'tnt' } }, config, 'missing-explosive-mass'],
    [rocket(undefined, 25, { explosiveType: undefined }), config, 'missing-explosive-type'],
    [rocket('new_type', 25), config, 'unknown-explosive-type'],
    [rocket('tnt', 25), null, 'unknown-explosive-type'],
    [rocket('tnt', -1), config, 'invalid-explosive-mass'],
    [rocket('tnt', Infinity), config, 'invalid-explosive-mass'],
    [rocket('tnt', 25), { ...config, explosiveTypes: { tnt: { strengthEquivalent: -1 } } }, 'invalid-strength-equivalent'],
    [rocket('tnt', 25), { explosiveTypes: config.explosiveTypes }, 'invalid-damage-curve'],
  ];
  for (const [document, cfg, reason] of cases)
    assert.deepEqual(estimateGroundWeaponDamage(document, null, cfg, bombingZone), { damage: null, explosive: true, estimated: false, reason });
  const broken = structuredClone(config);
  broken.explosiveTypeToSplashParams.explosiveMassToDamage.p18[0] = 400;
  assert.equal(estimateGroundWeaponDamage(bomb(), null, broken, bombingZone).reason, 'invalid-damage-curve');
});

test('HEAT and HE use calibrated blast penetration against the versioned base armor', () => {
  // Pinned HEAT economic racks, including TBA ECC above armor but below 25/.6.
  // A global min(1, .6*P/25) would incorrectly reduce TBA ECC and HVAR.
  for (const [name, type, mass, count, expected] of [
    ['FFAR', 'comp_b', 0.907185, 19, 2001], ['S-8KO', 'a_ix_1', 1.1, 20, 2447],
    ['S-5KP', 'hta', 0.44, 16, 758], ['Zuni', 'comp_b', 6.803886, 4, 1852],
    ['Hydra M247', 'comp_b', 0.91, 7, 739], ['SNEB', 'rdx_tnt', 0.34, 18, 660],
    ['SURA', 'comp_b', 0.7, 4, 328], ['M15 HEAT', 'rdx_tnt', 6, 4, 1774],
    ['FS70', 'dhl_1', 1.1, 7, 1073], ['TBA ECC', 'rdx_tnt', 2.8, 4, 1447],
  ]) {
    const document = rocket(type, mass, { bulletType: 'heat_fs_rocket',
      cumulativeDamage: { armorPower: 400, distance: 3, damage: 300, onHitChanceMultFire: 15 },
      damage: { explosive: { radius: 0.3, offset: 0.2 },
        shatter: { useRealShatters: true, countPortion: 0.15, segment: [
          { radiusScale: 1, penetrationScale: 1.5, damageScale: 1.5, angles: [0, 9], countPortion: 0.1 },
          { angles: [10, 29], countPortion: 0 },
        ] } } });
    const result = estimateGroundWeaponDamage(document, null, config, bombingZone);
    assert.equal(result.estimated, true, name);
    assert.equal(Math.round(result.rawDamage * count), expected, name);
    assert.equal(result.damage, Math.round(result.rawDamage), name);
  }
  assert.equal(estimate(rocket('tnt', 1.35)).damage, 120, 'RBS-132 is HE, same reduction');
  assert.equal(estimate(rocket('tnt', 0.48)).damage, 42, 'RBS-82 is HE, same reduction');
  assert.equal(estimate(rocket('tnt', 2)).damage, 308, 'at exact armor penetration, full blast');
});

test('armor, attenuation and penetration are supplied data, with no silent fallback', () => {
  assert.equal(validateBombingZone(bombingZone), true);
  const document = rocket('comp_b', 3.45);
  const thicker = { ...bombingZone, armorThickness: 50 };
  assert.equal(estimateGroundWeaponDamage(document, null, config, thicker).damage,
    Math.round(380.39 * 38.79875 / 50 * 0.6));
  const changed = structuredClone(config);
  changed.explosiveTypeToSplashParams.explosiveMassToPenetration.p3[1] = 20;
  assert.notEqual(estimateGroundWeaponDamage(rocket('tnt', 1.35), null, changed, bombingZone).damage, 120);
  for (const zone of [undefined, null, {}, { ...bombingZone, armorThickness: 0 },
    { ...bombingZone, restrainExplosionDamage: NaN }, { ...bombingZone, armorThrough: 0.5 },
    { ...bombingZone, splashPenetrationToArmorThreshold: 0.33 }, { ...bombingZone, explosionDamageMult: 2 }]) {
    assert.equal(validateBombingZone(zone), false);
    assert.equal(estimateGroundWeaponDamage(document, null, config, zone).reason, 'invalid-bombing-zone');
  }
  const missing = structuredClone(config);
  delete missing.explosiveTypeToSplashParams.explosiveMassToPenetration;
  assert.equal(estimateGroundWeaponDamage(document, null, missing, bombingZone).reason, 'invalid-penetration-curve');
  assert.equal(estimate(rocket('tnt', 0.002)).reason, 'outside-penetration-curve');
});

test('separate kinetic and shatter definitions do not invent additional base damage', () => {
  const document = rocket('comp_h6', 428.6, { bulletType: 'atgm_tank',
    cumulativeDamage: { armorPower: 500, distance: 3, damage: 300 }, damage: {
      offset: 1, kinetic: { damageType: 'generic', demarrePenetrationK: 0.9,
        demarreSpeedPow: 1.43, demarreMassPow: 0.71, demarreCaliberPow: 1.07 },
    } });
  assert.equal(estimate(document).damage, 10983);
  assert.equal(estimate(rocket('tnt', 25.8, { damage: { kinetic: { damageType: 'generic' },
    shatter: { useRealShatters: true, countPortion: 0.05, segment: {
      radiusScale: 1, penetrationScale: 1, damageScale: 1, angles: [0, 180], countPortion: 1,
    } } } })).damage, 1121, 'BLK single shatter segment is an object');
  assert.equal(estimate({ ...document, rocket: { ...document.rocket, bulletType: 'atgm_tandem_tank' } }).damage, 10983);
  for (const damage of [ { kinetic: { damage: 999 } }, { shatter: { newDamage: 999 } },
    { explosive: { radius: NaN } }, { newEffect: {} }, { shatter: { segment: [{ damage: 9 }] } } ])
    assert.equal(estimate(rocket('tnt', 25, { damage })).reason, 'custom-explosion-override');
  assert.equal(estimate(rocket('tnt', 25, { cumulativeDamage: { newEffect: 5 } })).reason, 'custom-cumulative-override');
  const agm = estimateGroundWeaponDamage(document, null, config, bombingZone);
  assert.equal(agm.rawDamage, 10982.625);
  assert.equal(Math.round(agm.rawDamage * 2), 21965, 'round after the complete rack count');
});

test('passive ground-only ARM seekers are not mistaken for AAMs by their shared bullet type', () => {
  const radarSeeker = { groundVehiclesAsTarget: true, aircraftAsTarget: false,
    targetSignatureType: 'radarIntercept', active: false };
  const guidance = { radarSeeker };
  const extra = { bulletType: 'aam', guidanceType: 'radar', guidance,
    damage: { explosive: { offset: 0.75 } } };
  assert.equal(estimate(rocket('hmx', 2.94835, extra)).damage, 388, 'AGM-122');
  assert.equal(estimate(rocket('dhl_1', 12, extra)).damage, 741, 'LD-10');
  for (const [key, value] of [['groundVehiclesAsTarget', false], ['aircraftAsTarget', true],
    ['targetSignatureType', 'aircraft'], ['active', true]]) {
    assert.equal(estimate(rocket('hmx', 2.94835, { ...extra,
      guidance: { radarSeeker: { ...radarSeeker, [key]: value } } })).damage, 0, key);
  }
  assert.equal(estimate(rocket('hmx', 2.94835, { ...extra, guidanceType: 'ir' })).damage, 0);
});
