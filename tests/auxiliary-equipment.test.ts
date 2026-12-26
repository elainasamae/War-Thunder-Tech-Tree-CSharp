import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
// @ts-expect-error The update tools are plain JavaScript modules.
import { aircraftEquipment, countermeasureFiles, infraredEquipment, infraredType, coverage, direction, groundEquipment, groundRadars, radarBands, sensorFiles, sensorSpecs, withSharedModifications } from '../tools/update-auxiliary-equipment.mjs';

type Item = { id: string; label: string; present: boolean; quantity?: unknown };
const present = (e: { equipment: Item[] }) => Object.fromEntries(e.equipment.filter((q) => q.present).map((q) => [q.id, q.quantity ?? q.label]));

test('DAS follows MLWS world markers and separates marker distance from range finding', () => {
  const model = { modifications: { MAW: { blk: 'gameData/sensors/example.blk' } } };
  const card = (fields: object) => aircraftEquipment(model,
    () => ({ type: 'mlws', name: 'MLWS', ...fields }), 'aviation')
    .equipment.find((e: Item) => e.id === 'distributed-aperture-system');
  assert.equal(card({}), undefined);
  assert.equal(card({ showWorldMarkers: false }), undefined);
  const flags = (fields: object) => Object.fromEntries(card(fields).specs[0].rows.slice(0, 4));
  const limits = (fields: object) => Object.fromEntries(card({ showWorldMarkers: true, ...fields }).specs[0].rows.slice(4));
  assert.deepEqual(limits({ range: 30000, displayDistance: 10000, targetsMax: 32 }),
    { '探测距离': '30 公里', '标记显示距离': '10 公里', '最大同时跟踪目标数': '32 个' });
  assert.deepEqual(limits({ range: 9200, displayDistance: 10000, targetRange: [100, 10000] }),
    { '探测距离': '9.2 公里', '标记显示距离': '10 公里', '最大同时跟踪目标数': '未标明' });
  assert.deepEqual(flags({ showWorldMarkers: true, displayDistance: 10000, aircraftAsTarget: true, friendFoeId: true }),
    { '导弹识别': '支持', '飞机识别': '支持', '敌我识别': '支持', '目标距离显示': '不支持' });
  assert.deepEqual(flags({ showWorldMarkers: [true, true], targetRangeFinder: true }),
    { '导弹识别': '支持', '飞机识别': '不支持', '敌我识别': '不支持', '目标距离显示': '支持' });
  assert.deepEqual(flags({ showWorldMarkers: true, aircraftAsTarget: false }),
    { '导弹识别': '支持', '飞机识别': '不支持', '敌我识别': '不支持', '目标距离显示': '不支持' });
});

test('Yak-9UT cockpit instruments and explicit sight configuration reach its equipment cards', () => {
  const root = 'Data';
  const index = JSON.parse(readFileSync(root + '/datamine/vehicles/index.json','utf8'));
  const entry = index.entries.find((e: {id:string}) => e.id === 'yak-9ut');
  const model = JSON.parse(readFileSync(root + entry.detailUrl,'utf8'));
  const cards = aircraftEquipment(model, () => null, 'aviation').equipment;
  const card = (id:string) => cards.find((c:Item) => c.id === id);
  assert.equal(card('gyro-sight').present,false);
  assert.equal(card('cockpit-light').present,true);
  assert.deepEqual(card('flight-instruments').modes,['空速表','高度表','升降速度表','罗盘','转弯指示仪','座舱时钟']);
  assert.ok(card('engine-instruments').modes.includes('冷却液温度表'));
  assert.equal(card('ballistic-computer'),undefined);
});

test('cockpit extraction distinguishes unknown devices, fixed channels and upgraded sights', () => {
  const model={cockpit:{devices:{compass:[0,0], speed:[], altitude_koef:1, fuel_pressure:[0,4], fuel_pressure2:[4,0]},lightRadius:1,lightColor:[0,0,0]}};
  const cards=aircraftEquipment(model,()=>null,'aviation').equipment;
  assert.deepEqual(cards,[{id:'engine-instruments',label:'发动机与燃油仪表',present:true,modes:['燃油压力表']}]);
  const upgraded={...model,gyroSight:false,modifications:{sight:{effects:{gyroSight:true}}}};
  assert.equal(present(aircraftEquipment(upgraded,()=>null,'aviation'))['gyro-sight'],'陀螺瞄准具');
});

test('a tank model gives its equipment, counting what its modifications add', () => {
  const cannon = (extra = {}) => ({
    trigger: 'gunner0',
    blk: 'gameData/Weapons/groundModels_weapons/30mm_2a42_user_cannon.blk',
    turret: { secondGunnerDm: 'commander_dm' },
    gunStabilizer: { hasHorizontal: true, hasVertical: true },
    ...extra,
  });
  const smoke = (salvo: number, bullets: number, blk = 'smoke_a.blk') => ({ trigger: 'gunner4', triggerGroup: 'smoke', blk, salvo, bullets });
  const model = {
    commonWeapons: { Weapon: [cannon()] },
    nightVision: {},
    modifications: {
      tank_engine_smoke_screen_system: {},
      laser_rangefinder_lws: { tier: 2 },
      // The smoke grenade module repeats the whole weapon list with the launchers added.
      tank_smoke_screen_system_mod: { effects: { commonWeapons: { Weapon: [cannon(), smoke(2, 6), smoke(1, 10, 'smoke_b.blk')] } } },
      night_vision_system: { effects: { nightVision: { gunnerThermal: { resolution: [1200, 800] }, commanderViewThermal: { resolution: [800, 600] }, driverThermal: { resolution: [500, 300] } } } },
    },
  };
  const ground = groundEquipment(model);
  assert.deepEqual(present(ground), {
    stabilizer: '双向稳定器',
    'laser-rangefinder': '激光测距仪',
    'smoke-grenades': { perSalvo: 1, total: 10 },
    'smoke-grenades-2': { perSalvo: 2, total: 6 },
    ess: '引擎烟幕系统（ESS）',
    'commander-weapon-control': '车长超越控制武器',
    'laser-warning-system': '激光告警系统',
  });
  assert.deepEqual(ground.thermal_imaging, [
    { station: 'gunner', label: '炮长', quality: 'high', generation: '第三代', resolution: '1200×800' },
    { station: 'commander', label: '车长', quality: 'high', generation: '第二代', resolution: '800×600' },
  ]);
  // An air defence vehicle aims with a dummy weapon; its launcher's turret is not a gun stabilizer.
  const sam = groundEquipment({ commonWeapons: { Weapon: [{ trigger: 'gunner0', blk: 'gameData/Weapons/dummy_weapon.blk', gunStabilizer: { hasHorizontal: true, hasVertical: true } }] } });
  assert.deepEqual(present(sam), {});
  assert.deepEqual(sam.equipment.map((q: Item) => q.id), ['stabilizer', 'laser-rangefinder', 'smoke-grenades', 'ess', 'commander-weapon-control', 'active-protection-system', 'laser-warning-system']);
});

test('a flight model gives its equipment, with the game names of its warning receivers', () => {
  const files: Record<string, unknown> = {
    'us_an_apr_39.blk': { type: 'rwr', name: 'AN/APR-39A(V)4' },
    'us_an_aar_57.blk': { type: 'mlws', name: 'AN/AAR-57' },
    'us_an_apg_78.blk': { type: 'radar', name: 'AN/APG-78', transivers: { search: { visibilityType: 'radar' } } },
    'ir_tracker.blk': { type: 'radar', name: 'Auto tracker', transivers: { track: { visibilityType: 'infraRed' } } },
  };
  const sensor = (blk: string) => files[blk.toLowerCase().split('/').pop()!] ?? null;
  const model = {
    haveCCRPForTurret: true,
    hasHelmetDesignator: true,
    Sound: { voiceWarningSystem: true },
    laserDesignator: true,
    nightVision: { gunnerIr: { resolution: [800, 600] }, sightThermal: { resolution: [1200, 800] }, sightTPodThermal: { resolution: [1920, 1080] } },
    sensors: { sensor: [{ blk: 'gameData/sensors/us_an_apg_78.blk' }, { blk: 'gameData/sensors/ir_tracker.blk' }] },
    commonWeapons: { Weapon: [1, 2, 3, 4, 5].map(() => ({ blk: 'gameData/Weapons/rocketGuns/countermeasure_split_launcher_jet.blk', bullets: 30 })) },
    // A warning receiver and an IR jammer that come with a modification, which repeats the stock sensors it keeps.
    modifications: { heli_counterMeasures: { effects: { sensors: { sensor: [{ blk: 'gameData/sensors/us_an_apg_78.blk' }, { blk: 'gameData/sensors/ir_tracker.blk' }, { blk: 'gameData/sensors/us_an_apr_39.blk' }, { blk: 'gameData/sensors/us_an_aar_57.blk' }] }, counterMeasures: { counterMeasure: { blk: 'gameData/counterMeasures/us_alq_144.blk' } } } } },
  };
  assert.equal(sensorFiles(model).length, 4);
  const heli = aircraftEquipment(model, sensor, 'helicopter', () => ({ type: 'ircm', visibilityBand3: 2000, deceptionBand3: 1 }));
  assert.deepEqual(present(heli), {
    countermeasures: '红外干扰弹/箔条',
    'missile-approach-warning': '导弹逼近告警系统（MAWS）',
    ircm: '普通红外对抗系统（IRCM）',
    'radar-optical-detection': '雷达/光电探测系统',
    'fire-control-radar': '火控雷达（AN/APG-78）',
    'radar-warning-receiver': '雷达告警接收机（AN/APR-39A(V)4）',
    'ballistic-computer': '弹道计算机',
    'helmet-designator': '头盔瞄准系统（HMD）',
    'night-vision': '夜视仪',
    'voice-warning-system': '语音告警系统',
    'laser-designator': '激光目标指示器',
    'countermeasure-dispenser': '干扰弹投放器（5×30）',
  });
  assert.deepEqual(heli.equipment.find((q: Item) => q.id === 'ballistic-computer').modes, ['自卫炮塔 CCRP']);
  // What the computer computes: gun, rocket and bomb modes (also from modifications), the gyro sight;
  // a gyro sight alone is no ballistic computer.
  const jet = aircraftEquipment({ gyroSight: true, haveCCIPForGun: true, haveCCIPForRocket: true, ilsHaveAVQ7CCRP: true,
    modifications: { mod: { effects: { haveCCIPForBombs: true } } } }, sensor, 'aviation');
  assert.deepEqual(jet.equipment.find((q: Item) => q.id === 'ballistic-computer').modes, [
    '陀螺瞄准具（自动计算提前量）', '机炮 CCIP（连续计算命中点）', '火箭弹 CCIP（连续计算命中点）', '炸弹 CCIP（连续计算落点）', '炸弹 CCRP（连续计算投放点）',
  ]);
  assert.equal(present(aircraftEquipment({ gyroSight: true }, sensor, 'aviation'))['ballistic-computer'], undefined);
  // The gunner sees through the finer of the sight's and the targeting pod's thermal imagers.
  assert.deepEqual(heli.thermal_imaging, [{ station: 'gunner', label: '炮手', quality: 'high', generation: '第三代+', resolution: '1920×1080' }]);
  // A thermal targeting pod alone on an aircraft is listed as a thermal imager.
  const pod = aircraftEquipment({ nightVision: { sightTPodThermal: { resolution: [500, 300] } } }, sensor, 'aviation');
  assert.deepEqual([present(pod), pod.thermal_imaging], [{ 'thermal-imager': '热成像仪' }, []]);
});

test('only the fully upgraded state is shown: replaced stock items are left out', () => {
  // AH-64E of Britain: the modification's sensor list replaces the stock receiver.
  const files: Record<string, unknown> = { 'old.blk': { type: 'rwr', name: 'Sky Guardian 200-D' }, 'new.blk': { type: 'rwr', name: 'AN/APR-39A(V)4' },
    // The A129's laser warning sensor file has no name.
    'lws.blk': { type: 'lws', rangeTargetToSpot: 15000 } };
  const sensor = (blk: string) => files[blk.split('/').pop()!] ?? null;
  const at = (name: string) => ({ blk: `gameData/sensors/${name}.blk` });
  const chaff = { blk: 'gameData/Weapons/rocketGuns/countermeasure_chaff_only.blk', bullets: 30 };
  const heli = present(aircraftEquipment({ sensors: { sensor: at('old') }, commonWeapons: { Weapon: chaff },
    modifications: { MAW: { effects: { sensors: { sensor: [at('new'), at('lws')] } } } } }, sensor, 'helicopter'));
  assert.equal(heli['radar-warning-receiver'], '雷达告警接收机（AN/APR-39A(V)4）');
  assert.equal(heli['laser-warning-system'], '激光告警系统（LWS）');
  assert.equal(heli.countermeasures, '箔条');
  // M1A2 SEP V2: 4/30 replaces the stock 4/12. Stormer AD: two equal launchers are two.
  const smoke = (salvo: number, bullets: number) => ({ triggerGroup: 'smoke', blk: 'smoke.blk', salvo, bullets });
  const tank = (stock: unknown[], upgraded: unknown[]) => present(groundEquipment({ commonWeapons: { Weapon: stock },
    modifications: { mod: { effects: { commonWeapons: { Weapon: upgraded } } } } }));
  assert.deepEqual(tank([smoke(4, 12)], [smoke(4, 30)]), { 'smoke-grenades': { perSalvo: 4, total: 30 } });
  assert.deepEqual(tank([], [smoke(2, 8), smoke(2, 8)]), { 'smoke-grenades': { perSalvo: 2, total: 8 }, 'smoke-grenades-2': { perSalvo: 2, total: 8 } });
  // A modification without launchers does not take the stock ones away.
  assert.deepEqual(tank([smoke(4, 16)], [{ blk: 'gun.blk' }]), { 'smoke-grenades': { perSalvo: 4, total: 16 } });
});

test('rangefinders by the modification effect, and the radars of air defence vehicles', () => {
  const mod = (effects: object) => ({ modifications: { modern_tank_stereo_rangefinder: { effects } } });
  assert.deepEqual(present(groundEquipment(mod({ rangefinderMounted: true, isLaser: true }))), { 'laser-rangefinder': '激光测距仪' });
  assert.deepEqual(present(groundEquipment(mod({ rangefinderMounted: true }))), { 'optical-rangefinder': '光学测距仪' });
  const radar = (name: string, range: number, signature: string | undefined, azimuthLimits: unknown, elevationLimits: number[]) =>
    ({ type: 'radar', name, transivers: { t: { range, targetSignatureType: signature } }, scanPatterns: { track: { azimuthLimits, elevationLimits } } });
  assert.deepEqual(groundRadars([radar('Gepard TA', 16000, undefined, [[-180, 180], [-180, 180]], [8.5, 8.5]), radar('Gepard TT', 15000, undefined, [-100, 100], [-15, 85]),
    radar('Gepard TT', 9000, undefined, [-100, 100], [-15, 85]), radar('Auto tracker', 10000, 'infraRed', [-180, 180], [-90, 90])]), [
    { name: 'Gepard TA', rows: [['最大探测距离', '16 公里'], ['覆盖范围', '水平 360°']] },
    { name: 'Gepard TT', rows: [['最大探测距离', '15 公里'], ['覆盖范围', '水平 200°，俯仰 -15° ～ +85°']] },
  ]);
});

test('warning receivers show their bands, ranges, angles and what they tell, from the sensor files', () => {
  // Game band n is NATO band A+n; a key given twice is a list; gaps split the range.
  assert.equal(radarBands({ band2: true, band3: true, band4: [true, true], band5: true, band9: true, band10: true }), 'C–F、J–K 波段（0.5–4、10–40 GHz）');
  assert.equal(radarBands({ band8: true }), 'I 波段（8–10 GHz）');
  assert.equal(radarBands({}), null);
  // Two receivers covering front and rear; four front sectors only.
  const halves = { receivers: { receiver: [{ azimuth: 0, azimuthWidth: 180, elevationWidth: 90 }, { azimuth: -180, azimuthWidth: 180, elevationWidth: 90 }] } };
  assert.equal(coverage(halves), '水平 360°，俯仰 ±45°');
  assert.equal(coverage({ receivers: { receiver: [{ azimuth: -30, azimuthWidth: 60, elevationWidth: 40 }, { azimuth: 30, azimuthWidth: 60, elevationWidth: 40 }] } }), '水平 120°（前方），俯仰 ±20°');
  const rwr = {
    type: 'rwr', name: 'Praetorian DASS', range: 100000, band2: true, band3: true, band4: [true, true], band10: true,
    detectTracking: true, detectLaunch: false, targetRangeFinder: true, friendFoeId: true, trackedTargetsMax: 12,
    receivers: { receiver: [{ azimuth: 0, azimuthWidth: 180, elevationWidth: 180, angleFinder: true }, { azimuth: -180, azimuthWidth: 180, elevationWidth: 180, angleFinder: true }] },
    groups: { group: [{ name: 'S-75' }, { name: 'S-75 LAUNCH', launch: true }, { name: 'HAWK' }] },
  };
  assert.deepEqual(sensorSpecs(rwr), [
    ['频段', 'C–E、K 波段（0.5–3、20–40 GHz）'],
    ['探测距离', '100 公里'],
    ['覆盖范围', '水平 360°，俯仰 ±90°'],
    ['功能', '精确测向、被锁定告警、导弹发射告警、估算距离、敌我识别'],
    ['同时显示', '12 个信号源'],
    ['威胁识别库', '2 类'],
  ]);
  // An unclear setting (given twice, differently) is left out.
  assert.equal(sensorSpecs({ type: 'rwr', detectTracking: [false, true] }).length, 0);
  const maws = { type: 'mlws', name: 'Praetorian DASS', targetSignatureType: 'radar', range: 9200, closureRateMin: 100, angularRateMax: 10, targetRangeFinder: true, band0: true, ...halves };
  assert.deepEqual(sensorSpecs(maws), [
    ['告警距离', '9.2 公里'],
    ['覆盖范围', '水平 360°，俯仰 ±45°'],
    ['探测方式', '雷达（主动探测来袭导弹）'],
    ['告警条件', '接近速度 ≥ 100 米/秒，视线角速度 ≤ 10°/秒'],
    ['功能', '估算距离'],
  ]);
  // On the aircraft the details go with their equipment, each sensor once.
  const files: Record<string, unknown> = { 'rwr.blk': rwr, 'rwr_pod.blk': rwr, 'maws.blk': maws };
  const jet = aircraftEquipment(
    { sensors: { sensor: ['rwr', 'rwr_pod', 'maws'].map((n) => ({ blk: `gameData/sensors/${n}.blk` })) } },
    (blk: string) => files[blk.toLowerCase().split('/').pop()!] ?? null,
    'aviation',
  );
  const byId = Object.fromEntries(jet.equipment.map((q: Item) => [q.id, q]));
  assert.equal(byId['radar-warning-receiver'].specs.length, 1);
  assert.equal(byId['radar-warning-receiver'].specs[0].name, 'Praetorian DASS');
  assert.equal(byId['missile-approach-warning'].specs[0].rows[0][1], '9.2 公里');
});

test('a tank laser warning system shows its range, trigger, coverage and direction finding, from its sensor file', () => {
  const sector = (azimuth: number, azimuthWidth: number, angleFinder: boolean) => ({ azimuth, elevation: 10, azimuthWidth, elevationWidth: 30, angleFinder });
  // Shtora: precise in front, two wide side sectors, tilted up.
  const shtora = { type: 'lws', rangeTargetToSpot: 15000, rangeOwnerToSpot: 24, band15: true,
    receivers: { receiver: [sector(22.5, 45, true), sector(112.5, 135, false), sector(247.5, 135, false), sector(337.5, 45, true)] } };
  assert.equal(coverage(shtora), '水平 360°，俯仰 -5° ～ +25°');
  assert.equal(direction(shtora), '前方 90° 精确测向，其余按 2 个扇区指示方向（每个 135°）');
  assert.deepEqual(sensorSpecs(shtora), [
    ['探测距离', '15 公里（激光照射源距离）'],
    ['告警条件', '激光光斑落在本车 24 米以内'],
    ['覆盖范围', '水平 360°，俯仰 -5° ～ +25°'],
    ['测向', '前方 90° 精确测向，其余按 2 个扇区指示方向（每个 135°）'],
  ]);
  // The modification that brings it; a nameless file's details are shown once.
  const files: Record<string, unknown> = { 'it_ralm-101.blk': shtora };
  const model = { modifications: { laser_rangefinder_lws: { effects: { sensors: { sensor: [{ blk: 'gameData/sensors/it_ralm-101.blk' }, { blk: 'gameData/sensors/IT_RALM-101.blk' }] } } } } };
  const tank = groundEquipment(model, (blk: string) => files[blk.toLowerCase().split('/').pop()!] ?? null);
  const lws = tank.equipment.find((q: Item) => q.id === 'laser-warning-system');
  assert.equal(lws.present, true);
  assert.equal(lws.specs.length, 1);
  assert.equal(lws.specs[0].name, '');
  // Without the sensor files (or none referenced) nothing is added.
  assert.equal(groundEquipment(model).equipment.find((q: Item) => q.id === 'laser-warning-system').specs, undefined);
});

test('a modification listed without effects takes the game shared definition, one with its own effects keeps them', () => {
  const shared = { laser_rangefinder_lws: { effects: { sensors: { sensor: [{ blk: 'gamedata/sensors/it_ralm-101.blk' }] } } }, own: { effects: { a: 1 } } };
  const model = { modifications: { laser_rangefinder_lws: {}, own: { effects: { b: 2 } }, ammo_pack: {} } };
  const full = withSharedModifications(model, shared);
  assert.deepEqual(sensorFiles(full), ['gamedata/sensors/it_ralm-101.blk']);
  assert.deepEqual(full.modifications.own, { effects: { b: 2 } });
  assert.deepEqual(full.modifications.ammo_pack, {});
  assert.equal(withSharedModifications(model, null), model);
});

// Same-commit parameters: 7897e5c17bfb66ed6582772f4bba3ab1db1de9f3 (2.61.0.9).
// Ordinary ALQ-144/L-166 have band3; L-370V52 has band3+6; L-370V28-5L,
// CIRCM B-kit and Z-10ME have band3+6+8. Filenames are not a classification rule.
const ordinaryIR = { type: 'ircm', visibilityBand3: 2000, deceptionBand3: 1, azimuthSector: 240, elevationSector: 150 };
const directionalIR = { type: 'ircm', visibilityBand3: 500, deceptionBand3: 3,
  visibilityBand6: 10000, deceptionBand6: 3, enableOnTurretEngage: true, azimuthSector: 4, elevationSector: 4 };
const laserIR = { ...directionalIR, visibilityBand8: 50000, deceptionBand8: 1, azimuthSector: 2, elevationSector: 2 };

test('infrared capability comes from positive game signature channels, never a filename', () => {
  assert.equal(infraredType(ordinaryIR), 'ircm');
  assert.equal(infraredType(directionalIR), 'dircm');
  assert.equal(infraredType(laserIR), 'ldircm');
  assert.equal(infraredType({ ...laserIR, deceptionBand8: 0 }), 'dircm');
  assert.equal(infraredType({ ...ordinaryIR, visibilityBand8: 50000 }), 'ircm');
  assert.equal(infraredType({ ...ordinaryIR, deceptionBand3: -1 }), 'ircm-unknown');
  assert.equal(infraredType({ type: 'ircm', visibilityBand3: [2000, 0], deceptionBand3: 1 }), 'ircm-unknown');
  assert.equal(infraredType({ type: 'radar' }), null);
  assert.equal(infraredType(null), 'ircm-unknown');
  const model = { counterMeasures: { counterMeasure: { blk: 'gameData/counterMeasures/no_dircm_in_the_name.blk' } } };
  assert.equal(infraredEquipment(model, () => ordinaryIR)[0].id, 'ircm');
  assert.equal(infraredEquipment(model, () => laserIR)[0].id, 'ldircm');
  assert.equal(infraredEquipment(model)[0].id, 'ircm-unknown');
  assert.deepEqual(infraredEquipment(model, () => ({ type: 'radar' })), []);
});

test('modified and turreted emitters are found once, case-insensitively, with distinct categories', () => {
  const model = {
    counterMeasures: { counterMeasure: { blk: 'GameData/CounterMeasures/L_370V52.blk' } },
    modifications: { module: { effects: { counterMeasures: { counterMeasure: [
      { blk: 'gamedata/countermeasures/l_370v52.blk' }, { blk: 'gamedata/counterMeasures/circm_b_kit.blk' },
    ] } } } },
  };
  assert.deepEqual(countermeasureFiles(model), ['gamedata/countermeasures/l_370v52.blk', 'gamedata/countermeasures/circm_b_kit.blk']);
  const reader = (file: string) => file.includes('circm_b_kit') ? laserIR : directionalIR;
  const cards = infraredEquipment(model, reader);
  assert.deepEqual(cards.map((e: Item) => e.id), ['dircm', 'ldircm']);
  assert.equal(cards[0].source_files.length, 1);
  const equipment = aircraftEquipment(model, () => null, 'helicopter', reader).equipment;
  assert.deepEqual(equipment, cards);
  assert.deepEqual(cards[0].specs[0].rows, [['干扰波束', '水平 4°，俯仰 4°']]);
  assert.deepEqual(cards[1].specs[0].rows, [['干扰波束', '水平 2°，俯仰 2°']]);
  assert.deepEqual(infraredEquipment(model, () => ordinaryIR)[0].specs[0].rows, [['照射扇区', '水平 240°，俯仰 150°']]);
});

test('game module parameters count physical emitters, including optional pods and disabled base stubs', () => {
  const fixture = JSON.parse(readFileSync('tests/fixtures/infrared-modules.json', 'utf8'));
  // Exact counterMeasures / ActiveProtectionSystem subtrees from the pinned game models.
  assert.equal(fixture.version, '2.61.0.15');
  for (const [unit, count] of Object.entries({ ah_64e: 2, ah_64e_china: 2, ka_52: 2, mi_28nm: 1 })) {
    const definition = unit === 'ka_52' ? directionalIR : laserIR;
    const rows = Object.fromEntries(infraredEquipment(fixture.models[unit], () => definition)[0].specs[0].rows);
    assert.equal(rows['同时干扰目标'], `最多 ${count} 个（${count} 套，每套 1 个）`, unit);
    assert.equal(rows['反应时间'], '0.3 秒', unit);
    assert.equal(rows['目标保持时间'], '1.5 秒', unit);
    assert.equal(rows['接战距离上限'], '8 公里', unit);
    assert.equal(rows['目标速度范围'], '50–1000 米/秒', unit);
    assert.equal(rows['目标角速度上限'], '4°/秒', unit);
    assert.equal(rows['冷却时间'], undefined, 'no independent cooldown is configured');
    for (const label of ['可干扰目标', '能力限制', '作用条件']) assert.equal(rows[label], undefined);
  }
});

test('unrelated APS modules never add infrared targets and a declared zero cooldown is preserved', () => {
  const module = { turretNodeName: 'ir', dmPart: 'ir_dm', maxTargets: 1, reactionTime: 0.2, reloadTime: 0 };
  const model = {
    counterMeasures: { counterMeasure: { blk: 'gamedata/countermeasures/ir.blk', dmPart: 'ir_dm' } },
    ActiveProtectionSystem: { targetHoldTime: 1.5, IRModule: module, HardKillModule: { dmPart: 'aps_dm', maxTargets: 4 } },
    modifications: { duplicate: { effects: { ActiveProtectionSystem: { IRModule: module } } } },
  };
  const rows = Object.fromEntries(infraredEquipment(model, () => laserIR)[0].specs[0].rows);
  assert.equal(rows['同时干扰目标'], '最多 1 个（1 套，每套 1 个）');
  assert.equal(rows['冷却时间'], '0 秒');
  assert.equal(rows['目标保持时间'], '1.5 秒');
  assert.equal(infraredEquipment(model)[0].specs[0].rows.some(([label]: string[]) => label === '干扰波束'), false);
});

test('shipped equipment correctly distinguishes helicopters whose preset names omit dircm', () => {
  const data = JSON.parse(readFileSync('Data/vehicle-auxiliary-equipment.json', 'utf8'));
  const expected: Record<string, string> = { ah_1f: 'ircm', ah_64d: 'ircm', ka_52: 'dircm',
    mi_28nm: 'ldircm', mi_8amtsh_vn: 'ldircm', ah_64e: 'ldircm', z_10me: 'ldircm' };
  for (const [id, type] of Object.entries(expected)) {
    const vehicle = data.vehicles[id];
    assert.deepEqual(vehicle.equipment.filter((e: Item) => /ircm/.test(e.id)).map((e: Item) => e.id), [type], id);
    assert.match(vehicle.infrared_countermeasures.commit, /^[a-f0-9]{40}$/);
    assert.ok(vehicle.equipment.find((e: Item) => e.id === type).source_files.length > 0);
  }
  for (const vehicle of Object.values(data.vehicles) as { equipment: Item[] }[]) {
    assert.ok(!vehicle.equipment.some(e => e.id === 'ircm-unknown'));
  }
});
