// Auxiliary equipment of every tree vehicle (Data/vehicle-auxiliary-equipment.json, the 辅助设备 tab)
// from the game files of the datamine snapshot: the tank and flight models (with the effects of
// their modifications, as a fully upgraded vehicle has them) and the sensor files they refer to.
//   Ground: gun stabilizer, laser or optical rangefinder, smoke grenade launchers, engine smoke (ESS), the
//   commander's override, active protection, laser warning, radars, and the gunner's and commander's
//   thermal imagers.
//   Aircraft and helicopters: countermeasures and their dispensers, warning receivers (RWR with the
//   game's name for it, MAWS, LWS), IRCM / DIRCM, radar and optical detection, fire-control radar,
//   ballistic computer, helmet sight, night vision, thermal imagers, voice warnings, laser designator.
// The countermeasure cartridges (countermeasures field) are added by update-countermeasure-calibers.mjs.
// Runs in the nightly datamine update (datamine-auto-update.mjs, SITE_DATA) and by hand:
//   node tools/update-auxiliary-equipment.mjs        (snapshot: Data/datamine/vehicles/index.json)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { countermeasures, fixedWeapons } from './update-countermeasure-calibers.mjs';
import { TREE_FILES } from './update-tech-trees.mjs';
import { bandText } from './radar-bands.mjs';

const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
/** The model and the effects of each of its modifications: what a fully upgraded vehicle carries. */
const layers = (model) => [model, ...Object.values(model.modifications ?? {}).map((m) => m?.effects ?? {})];
const real = (weapon) => !/dummy_weapon/i.test(weapon.blk ?? '');
/**
 * The sensors of the fully upgraded vehicle. A modification that changes them states the whole new list,
 * kept items included, so its list replaces the stock one (AH-64E of Britain: AN/APR-39A(V)4 and
 * AN/AVR-2B(V) instead of the stock Sky Guardian 200 and S1223).
 */
export function upgradedSensors(model) {
  const [stock, ...upgrades] = layers(model).map((layer) => list(layer.sensors?.sensor).filter((s) => s?.blk));
  const merged = new Map(upgrades.flat().map((s) => [s.blk.toLowerCase(), s]));
  return merged.size ? [...merged.values()] : stock;
}
/** The model with those sensors in place of the stock list and the modifications' own lists. */
export function withUpgradedSensors(model) {
  const modifications = Object.fromEntries(Object.entries(model.modifications ?? {}).map(([name, mod]) => {
    if (!mod?.effects?.sensors) return [name, mod];
    const { sensors: _, ...effects } = mod.effects;
    return [name, { ...mod, effects }];
  }));
  return { ...model, sensors: { ...(model.sensors ?? {}), sensor: upgradedSensors(model) }, modifications };
}

// Thermal imagers by resolution, as the game's generations go.
const THERMAL = {
  '500×300': ['low', '第一代'],
  '640×512': ['low', '第一代'],
  '800×600': ['high', '第二代'],
  '1200×800': ['high', '第三代'],
  '1600×1200': ['high', '第三代+'],
  '1920×1080': ['high', '第三代+'],
};
function thermal(station, label, sight) {
  const resolution = sight?.resolution?.join('×');
  if (!resolution) return [];
  const [quality, generation] = THERMAL[resolution] ?? [sight.resolution[0] >= 800 ? 'high' : 'low', null];
  return [{ station, label, quality, generation, resolution }];
}

/**
 * The radars of a ground vehicle (air defence mostly): name, nominal range and where it scans. Optical
 * trackers are no radars; a second file of the same radar is the one its AI gunner uses.
 */
export function groundRadars(sensors) {
  const found = new Map();
  for (const s of sensors) {
    if (s.type !== 'radar') continue;
    const range = Math.max(0, ...Object.entries(s.transivers ?? { radar: s.transiver })
      .filter(([name, t]) => !/irst/i.test(name) && !/^(infraRed|optic|radarIntercept)/.test(t?.targetSignatureType ?? t?.visibilityType ?? ''))
      .map(([, t]) => t?.range ?? 0));
    if (!range || range <= (found.get(s.name)?.range ?? 0)) continue;
    // A key given twice in a game file is a list of pairs.
    const limits = (key) => Object.entries(s.scanPatterns ?? {}).filter(([name]) => !/irst|tv|laser/i.test(name))
      .map(([, p]) => (Array.isArray(p?.[key]?.[0]) ? p[key].at(-1) : p?.[key])).filter((v) => Array.isArray(v) && v.every(Number.isFinite));
    const span = (list) => (list.length ? [Math.min(...list.map((v) => v[0])), Math.max(...list.map((v) => v[1]))] : null);
    found.set(s.name, { range, azimuth: span(limits('azimuthLimits')), elevation: span(limits('elevationLimits')) });
  }
  return [...found].map(([name, r]) => ({
    name: name ?? '',
    rows: [
      ['最大探测距离', km(r.range)],
      ...(r.azimuth && r.elevation ? [['覆盖范围', scanText(r.azimuth, r.elevation)]] : []),
    ],
  }));
}
const signedDegrees = (n) => (n > 0 ? `+${decimal(n)}` : decimal(n));
const scanText = ([left, right], [low, high]) => [
  right - left >= 360 ? '水平 360°' : `水平 ${decimal(right - left)}°${left === -right && right <= 90 ? '（前方）' : ''}`,
  // A search radar with one fixed bar has no elevation range of its own (Gepard TA: 8.5°).
  low === high ? null : low === -high ? `俯仰 ±${decimal(high)}°` : `俯仰 ${signedDegrees(low)}° ～ ${signedDegrees(high)}°`,
].filter(Boolean).join('，');

/** The equipment of a tank model. */
export function groundEquipment(model, sensor = () => null) {
  const all = layers(model);
  const weapons = all.flatMap((l) => list(l.commonWeapons?.Weapon));
  const mods = Object.keys(model.modifications ?? {});
  // The main gun's stabilizer, else any real weapon's (a launcher's turret on some air defence).
  let stabilizers = weapons.filter((w) => w.trigger === 'gunner0' && real(w)).map((w) => w.gunStabilizer).filter(Boolean);
  if (!stabilizers.length) stabilizers = weapons.filter(real).map((w) => w.gunStabilizer).filter(Boolean);
  const stabilizer = stabilizers.some((s) => s.hasHorizontal && s.hasVertical) ? '双向稳定器' : stabilizers.some((s) => s.hasHorizontal || s.hasVertical) ? '单向稳定器' : null;
  // The smoke grenade launchers, the largest load first. A modification repeats the whole weapon list, so
  // its launchers replace the stock ones (M1A2 SEP V2: 4/30 instead of 4/12), and two equal ones are two.
  const [stockSmoke, ...upgradedSmoke] = all.map((l) => list(l.commonWeapons?.Weapon).filter((w) => w.triggerGroup === 'smoke')
    .map((w) => ({ perSalvo: w.salvo ?? 1, total: w.bullets ?? 0 })));
  const load = (set) => set.reduce((sum, launcher) => sum + launcher.total, 0);
  const fullest = upgradedSmoke.reduce((best, set) => (load(set) > load(best) ? set : best), []);
  const launchers = [...(fullest.length ? fullest : stockSmoke)].sort((a, b) => b.total - a.total);
  const sensors = all.flatMap((l) => list(l.sensors?.sensor)).map((s) => s.blk ?? '');
  // The sensor files themselves (modifications included: a fully upgraded vehicle).
  const files = sensorFiles(withUpgradedSensors(model)).map(sensor).filter(Boolean);
  const laserWarning = specsOf(files, 'lws');
  const radars = groundRadars(files);
  // The modification's own effect decides: the Leopard 2 (PT-14)'s "stereo rangefinder" is a laser one.
  const laser = mods.some((m) => /laser_rangefinder/i.test(m)) || all.some((l) => l.isLaser === true);
  const nightVision = Object.assign({}, ...all.map((l) => l.nightVision ?? {}));
  return {
    platform: 'ground',
    equipment: [
      { id: 'stabilizer', label: stabilizer ?? '火炮稳定器', present: !!stabilizer },
      { id: 'laser-rangefinder', label: '激光测距仪', present: laser },
      ...(!laser && all.some((l) => l.rangefinderMounted === true) ? [{ id: 'optical-rangefinder', label: '光学测距仪', present: true }] : []),
      ...(launchers.length
        ? launchers.map((quantity, i) => ({ id: i ? `smoke-grenades-${i + 1}` : 'smoke-grenades', label: i ? `烟雾弹 ${i + 1}` : '烟雾弹', present: true, quantity }))
        : [{ id: 'smoke-grenades', label: '烟雾弹', present: false }]),
      { id: 'ess', label: '引擎烟幕系统（ESS）', present: mods.includes('tank_engine_smoke_screen_system') },
      { id: 'commander-weapon-control', label: '车长超越控制武器', present: weapons.some((w) => w.turret?.secondGunnerDm === 'commander_dm') },
      { id: 'active-protection-system', label: '主动防御系统', present: all.some((l) => l.ActiveProtectionSystem) },
      {
        id: 'laser-warning-system',
        label: '激光告警系统',
        present: mods.some((m) => /lws/i.test(m)) || sensors.some((b) => /lws|ralm|lwr/i.test(b)) || files.some((f) => f.type === 'lws'),
        ...(laserWarning.length ? { specs: laserWarning } : {}),
      },
      ...(radars.length ? [{ id: 'radar', label: '雷达', present: true, specs: radars }] : []),
    ],
    thermal_imaging: [...thermal('gunner', '炮长', nightVision.gunnerThermal), ...thermal('commander', '车长', nightVision.commanderViewThermal)],
  };
}

const isCountermeasure = (blk = '') => /rocketGuns\/countermeasure/i.test(blk);
/** Launchers of chaff only (older aircraft and the AH-1F / AH-1S), told apart by the game's launcher files. */
const chaffOnly = (model) => {
  const files = [...new Set([...JSON.stringify(model).matchAll(/rocketGuns\/(countermeasure[^"]*)"/gi)].map((m) => m[1]))];
  return files.length > 0 && files.every((file) => /chaff_only|only_chaff/i.test(file));
};
/** "4×120": built-in launchers of one size; else the total cartridges, pods included ("共 192"). */
function dispensers(model) {
  const loads = fixedWeapons(model).filter((w) => isCountermeasure(w.blk)).map((w) => w.bullets ?? 0);
  const counts = countermeasures(model);
  if (!counts) return null;
  const optional = counts.optional.large + counts.optional.small;
  const total = counts.builtin.large + counts.builtin.small + optional;
  return loads.length && !optional && new Set(loads).size === 1 ? `${loads.length}×${loads[0]}` : `共 ${total}`;
}

/**
 * A tank model whose modifications listed without effects take them from the game's shared
 * definitions (char.vromfs.bin_u/config/modifications.blk), as the game does: e.g. laser_rangefinder_lws
 * is "{}" on the Ariete or Merkava Mk.2D and brings its laser warning sensor (it_ralm-101) from there.
 */
export function withSharedModifications(model, shared) {
  if (!shared || !model.modifications) return model;
  const modifications = Object.fromEntries(
    Object.entries(model.modifications).map(([name, mod]) =>
      [name, mod?.effects || !shared[name]?.effects ? mod : { ...(mod ?? {}), effects: shared[name].effects }]),
  );
  return { ...model, modifications };
}
/** Every sensor file a model refers to. */
export const sensorFiles = (model) => [...new Set([...JSON.stringify(model).matchAll(/gameData\/sensors\/[^"]+?\.blk/gi)].map((m) => m[0]))];
/** The finer of a sight's thermal imager and its targeting pod's. */
const sharpest = (...sights) =>
  sights.filter((s) => s?.resolution).sort((a, b) => b.resolution[0] * b.resolution[1] - a.resolution[0] * a.resolution[1])[0];

const AIR_ORDER = [
  'countermeasures', 'missile-approach-warning', 'distributed-aperture-system', 'ircm', 'dircm', 'ldircm', 'ircm-unknown', 'radar-optical-detection', 'fire-control-radar',
  'radar-warning-receiver', 'laser-warning-system', 'ballistic-computer', 'helmet-designator', 'night-vision',
  'thermal-imager', 'voice-warning-system', 'laser-designator', 'countermeasure-dispenser',
];
/**
 * What the aircraft's ballistic computer and sights compute, from the flight model and its modifications'
 * effects: gyro (lead-computing) gunsight; continuously computed impact point (CCIP, the game's 命中计算)
 * and release point (CCRP, 投放计算) for guns, defensive turrets, rockets and bombs.
 */
const BALLISTIC_MODES = [
  ['gyroSight', '陀螺瞄准具（自动计算提前量）'],
  ['haveCCIPForGun', '机炮 CCIP（连续计算命中点）'],
  ['haveCCRPForGun', '机炮 CCRP（连续计算开火点）'],
  ['haveCCIPForTurret', '自卫炮塔 CCIP'],
  ['haveCCRPForTurret', '自卫炮塔 CCRP'],
  ['haveCCIPForRocket', '火箭弹 CCIP（连续计算命中点）'],
  ['haveCCRPForRocket', '火箭弹 CCRP（连续计算发射点）'],
  ['haveCCIPForBombs', '炸弹 CCIP（连续计算落点）'],
  ['haveCCRPForBombs', '炸弹 CCRP（连续计算投放点）'],
];
export function ballisticModes(model) {
  const all = layers(model);
  const has = (key) => all.some((layer) => layer[key] === true);
  // The AN/AVQ-7 head-up display's own bomb modes.
  const avq7 = { haveCCIPForBombs: has('ilsHaveAVQ7CCIP'), haveCCRPForBombs: has('ilsHaveAVQ7CCRP') };
  return BALLISTIC_MODES.filter(([key]) => has(key) || avq7[key]).map(([, label]) => label);
}
const isTrue = (v) => (Array.isArray(v) ? v.some((x) => x === true) : v === true);
/** A yes/no setting; given twice with different values it is unclear, so null. */
const setting = (v) => (Array.isArray(v) ? (v.every((x) => x === v[0]) ? v[0] : null) : v ?? null);
const decimal = (n) => String(Number(n.toFixed(2)));
/** Radar bands of a warning receiver (bandN keys; a key given twice in a file appears as a list). */
export function radarBands(sensor) {
  const text = bandText(Object.keys(sensor).filter((k) => /^band\d+$/.test(k) && isTrue(sensor[k])).map((k) => Number(k.slice(4))));
  return text && text.replace('（', ' 波段（');
}
/** Where a sensor's receivers look: total azimuth (union, whole degrees) and the elevation it covers. */
export function coverage(sensor) {
  const receivers = list(sensor.receivers?.receiver).filter((r) => Number.isFinite(r?.azimuthWidth));
  if (!receivers.length) return null;
  const covered = new Set();
  for (const r of receivers)
    for (let d = Math.ceil(r.azimuth - r.azimuthWidth / 2); d < r.azimuth + r.azimuthWidth / 2; d++) covered.add(((d % 360) + 360) % 360);
  const azimuth = covered.size;
  const front = receivers.every((r) => offFront(r.azimuth) + r.azimuthWidth / 2 <= 90);
  // Each receiver looks from its elevation − width/2 to + width/2 (tank sensors are often tilted up).
  const vertical = receivers.filter((r) => Number.isFinite(r.elevationWidth) && r.elevationWidth > 0);
  const low = Math.min(...vertical.map((r) => (r.elevation ?? 0) - r.elevationWidth / 2));
  const high = Math.max(...vertical.map((r) => (r.elevation ?? 0) + r.elevationWidth / 2));
  const signed = (n) => (n > 0 ? `+${decimal(n)}` : decimal(n));
  return [
    azimuth >= 360 ? '水平 360°' : `水平 ${azimuth}°${front ? '（前方）' : ''}`,
    !vertical.length ? null : low === -high ? `俯仰 ±${decimal(high)}°` : `俯仰 ${signed(low)}° ～ ${signed(high)}°`,
  ].filter(Boolean).join('，');
}
/** How far a direction is from straight ahead, 0–180°. */
const offFront = (azimuth) => Math.abs((((azimuth % 360) + 540) % 360) - 180);
/**
 * How a warning sensor tells the direction: precisely where its receivers find the angle, else only
 * which sector (receiver) saw the signal.
 */
export function direction(sensor) {
  const receivers = list(sensor.receivers?.receiver).filter((r) => Number.isFinite(r?.azimuthWidth));
  if (!receivers.length) return null;
  const precise = receivers.filter((r) => r.angleFinder === true);
  const widths = [...new Set(receivers.filter((r) => r.angleFinder !== true).map((r) => decimal(r.azimuthWidth)))];
  const sectors = `按 ${receivers.length - precise.length} 个扇区指示方向（每个 ${widths.join('–')}°）`;
  if (precise.length === receivers.length) return '精确测向';
  if (!precise.length) return sectors;
  const span = precise.reduce((sum, r) => sum + r.azimuthWidth, 0);
  const ahead = precise.every((r) => offFront(r.azimuth) + r.azimuthWidth / 2 <= 90);
  return `${ahead ? '前方 ' : ''}${decimal(span)}° 精确测向，其余${sectors}`;
}
const km = (m) => `${decimal(m / 1000)} 公里`;
/** The details of one warning sensor (RWR, MAWS, LWS) as label/value rows, from its sensor file. */
export function sensorSpecs(sensor) {
  const rows = [];
  const add = (label, value) => value != null && value !== '' && rows.push([label, value]);
  if (sensor.type === 'rwr') add('频段', radarBands(sensor));
  if (sensor.type === 'lws') {
    // Our reading of the field names: the laser's source may be this far away, and its spot must fall
    // this close to the vehicle for the warning.
    if (Number.isFinite(sensor.rangeTargetToSpot)) add('探测距离', `${km(sensor.rangeTargetToSpot)}（激光照射源距离）`);
    if (Number.isFinite(sensor.rangeOwnerToSpot)) add('告警条件', `激光光斑落在本车 ${decimal(sensor.rangeOwnerToSpot)} 米以内`);
  }
  if (Number.isFinite(sensor.range)) add(sensor.type === 'mlws' ? '告警距离' : '探测距离', km(sensor.range));
  add('覆盖范围', coverage(sensor));
  if (sensor.type === 'lws') add('测向', direction(sensor));
  if (sensor.type === 'mlws') {
    add('探测方式', sensor.targetSignatureType === 'radar' ? '雷达（主动探测来袭导弹）' : '被动光电（探测导弹发动机）');
    const rules = [
      Number.isFinite(sensor.closureRateMin) ? `接近速度 ≥ ${decimal(sensor.closureRateMin)} 米/秒` : null,
      Number.isFinite(sensor.angularRateMax) ? `视线角速度 ≤ ${decimal(sensor.angularRateMax)}°/秒` : null,
    ].filter(Boolean);
    add('告警条件', rules.join('，'));
  }
  if (sensor.type === 'rwr') {
    const groups = list(sensor.groups?.group);
    const features = [
      list(sensor.receivers?.receiver).some((r) => r?.angleFinder) ? '精确测向' : null,
      setting(sensor.detectTracking) === true ? '被锁定告警' : null,
      setting(sensor.detectLaunch) === true || groups.some((g) => g?.launch === true) ? '导弹发射告警' : null,
      setting(sensor.targetRangeFinder) === true ? '估算距离' : null,
      setting(sensor.friendFoeId) === true ? '敌我识别' : null,
    ].filter(Boolean);
    add('功能', features.join('、'));
    if (Number.isFinite(sensor.trackedTargetsMax)) add('同时显示', `${sensor.trackedTargetsMax} 个信号源`);
    const threats = new Set(groups.map((g) => String(g?.name ?? '').replace(/\s+LAUNCH$/i, '')).filter(Boolean));
    if (threats.size) add('威胁识别库', `${threats.size} 类`);
  } else if (setting(sensor.targetRangeFinder) === true) add('功能', '估算距离');
  return rows;
}
/** Each differently named sensor of a type once, with its details. */
// World markers distinguish DAS from ordinary MLWS. displayDistance sets the
// marker cutoff, while targetRangeFinder controls the target range readout.
export function distributedApertureSpecs(sensors) {
  const specs = new Map();
  for (const s of sensors) {
    if (s.type !== 'mlws' || setting(s.showWorldMarkers) !== true) continue;
    const supported = flag => setting(flag) === true ? '支持' : '不支持';
    const distance = metres => Number.isFinite(metres) && metres > 0 ? km(metres) : '未标明';
    const limit = setting(s.targetsMax);
    const rows = [
      ['导弹识别', '支持'],
      ['飞机识别', supported(s.aircraftAsTarget)],
      ['敌我识别', supported(s.friendFoeId)],
      ['目标距离显示', supported(s.targetRangeFinder)],
      ['探测距离', distance(setting(s.range))],
      ['标记显示距离', distance(setting(s.displayDistance))],
      ['最大同时跟踪目标数', Number.isSafeInteger(limit) && limit > 0 ? `${limit} 个` : '未标明'],
    ];
    const name = s.name === 'MLWS' ? '' : s.name ?? '';
    specs.set(JSON.stringify([name, rows]), { name, rows });
  }
  return [...specs.values()];
}

const specsOf = (sensors, type) => {
  const seen = new Set();
  return sensors
    .filter((s) => s.type === type)
    .map((s) => ({ name: s.name ?? '', rows: sensorSpecs(s) }))
    // Tank sensor files have no name: identical details are shown once.
    .filter((s) => s.rows.length && !seen.has(s.name || JSON.stringify(s.rows)) && seen.add(s.name || JSON.stringify(s.rows)));
};

/** Countermeasure definitions, not filenames, distinguish ordinary, directional and laser IRCM.
 * band3 = ordinary IRCM; band6 = DIRCM; band8 = laser DIRCM. These are game signature
 * channels, not physical wavelengths or real-world range/performance guarantees.
 * References include modifications and turret emitters in current flight models.
 */
export const countermeasureFiles = (model) => [...new Set(
  [...JSON.stringify(model).matchAll(/gamedata\/countermeasures\/[^"]+?\.blk/gi)].map((m) => m[0].toLowerCase()),
)];
const IR_PROFILES = {
  ircm: {
    label: '普通红外对抗系统（IRCM）',
  },
  dircm: {
    label: '定向红外对抗系统（DIRCM）',
  },
  ldircm: {
    label: '激光定向红外对抗系统（LDIRCM）',
  },
  'ircm-unknown': {
    label: '红外对抗系统（类型待核实）',
  },
};
export function infraredType(definition) {
  if (!definition) return 'ircm-unknown';
  if (definition.type !== 'ircm') return null;
  const active = (n) => Number.isFinite(definition['visibilityBand' + n]) && definition['visibilityBand' + n] > 0 &&
    Number.isFinite(definition['deceptionBand' + n]) && definition['deceptionBand' + n] > 0;
  return active(8) ? 'ldircm' : active(6) ? 'dircm' : active(3) ? 'ircm' : 'ircm-unknown';
}
/** Numeric game parameters only. Match APS modules to this card's actual IR emitters:
 * a model can also contain unrelated protection systems, disabled base stubs and optional pods.
 * targetHoldTime is the threat-retention interval, not a reload/cooldown duration.
 */
function infraredRows(model, definitions) {
  const files = new Set(definitions.map(({ file }) => file));
  const emitters = [];
  const systems = [];
  const visit = (value) => {
    if (!value || typeof value !== 'object') return;
    if (value.counterMeasures) {
      emitters.push(...list(value.counterMeasures.counterMeasure).filter((e) => files.has(e?.blk?.toLowerCase())));
    }
    if (value.ActiveProtectionSystem) systems.push(value.ActiveProtectionSystem);
    for (const child of Object.values(value)) visit(child);
  };
  visit(model);
  const byMount = new Map();
  for (const system of systems) {
    for (const module of Object.values(system)) {
      if (!module || typeof module !== 'object' || Array.isArray(module)) continue;
      if (!emitters.some((e) =>
        (e.dmPart && e.dmPart === module.dmPart) ||
        (e.node && (e.node === module.emitter || e.node === module.turretNodeName)))) continue;
      const key = module.turretNodeName || module.emitter || module.dmPart;
      const defaults = Object.fromEntries(['targetHoldTime', 'reactionTime', 'reloadTime', 'maxTargets', 'sensorDistance', 'angularRateMax']
        .filter((field) => system[field] != null).map((field) => [field, system[field]]));
      byMount.set(key, { ...byMount.get(key), ...defaults, ...module });
    }
  }
  const modules = [...byMount.values()];
  const rows = [];
  const addNumbers = (label, values, format) => {
    if (values.length && values.every((v) => Number.isFinite(v) && v >= 0))
      rows.push([label, [...new Set(values)].map(format).join(' / ')]);
  };
  const capacities = modules.map((m) => m.maxTargets);
  if (capacities.length && capacities.every((n) => Number.isInteger(n) && n > 0)) {
    const total = capacities.reduce((a, b) => a + b, 0);
    rows.push(['同时干扰目标', `最多 ${total} 个（${modules.length} 套${new Set(capacities).size === 1 ? `，每套 ${capacities[0]} 个` : ''}）`]);
  }
  const seconds = (n) => `${decimal(n)} 秒`;
  addNumbers('反应时间', modules.map((m) => m.reactionTime), seconds);
  addNumbers('目标保持时间', modules.map((m) => m.targetHoldTime), seconds);
  // Missing cooldown is not zero. Only display an explicitly configured reloadTime.
  addNumbers('冷却时间', modules.map((m) => m.reloadTime), seconds);
  addNumbers('接战距离上限', modules.map((m) => m.sensorDistance), km);
  const speeds = modules.map((m) => m.targets?.missile?.speed);
  if (speeds.length && speeds.every((v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)))
    rows.push(['目标速度范围', [...new Set(speeds.map(([low, high]) => `${decimal(low)}–${decimal(high)} 米/秒`))].join(' / ')]);
  addNumbers('目标角速度上限', modules.map((m) => m.angularRateMax), (n) => `${decimal(n)}°/秒`);
  const beams = definitions.map(({ value }) => value);
  if (beams.length && beams.every((v) => v && Number.isFinite(v.azimuthSector) && Number.isFinite(v.elevationSector))) {
    rows.push([beams.every((v) => v.enableOnTurretEngage === true) ? '干扰波束' : '照射扇区',
      [...new Set(beams.map((v) => `水平 ${decimal(v.azimuthSector)}°，俯仰 ${decimal(v.elevationSector)}°`))].join(' / ')]);
  }
  return rows;
}
export function infraredEquipment(model, definition = () => null) {
  const groups = new Map();
  for (const file of countermeasureFiles(model)) {
    const value = definition(file);
    const id = infraredType(value);
    if (!id) continue; // Radar jammers and other countermeasures are not infrared equipment.
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push({ file, value });
  }
  return ['ircm', 'dircm', 'ldircm', 'ircm-unknown'].filter((id) => groups.has(id)).map((id) => {
    const profile = IR_PROFILES[id];
    const definitions = groups.get(id);
    const rows = infraredRows(model, definitions);
    return {
      id, label: profile.label, present: true,
      ...(rows.length ? { specs: [{ name: '', rows }] } : {}),
      source_files: definitions.map(({ file }) => file),
    };
  });
}
/** Fixed-commit definitions are cached separately from sensors; a missing/invalid file stops
 * generation before any public data is overwritten instead of guessing from its filename.
 */
async function countermeasureLoader(commit) {
  if (!/^[a-f0-9]{40}$/.test(commit ?? '')) throw Error('Invalid countermeasure source commit');
  const dir = 'artifacts/equipment/' + commit + '/countermeasures';
  await mkdir(dir, { recursive: true });
  const loaded = new Map();
  return {
    get: (blk) => loaded.get(blk.toLowerCase()) ?? null,
    load: async (blk) => {
      const key = blk.toLowerCase();
      if (!/^gamedata\/countermeasures\/[a-z0-9_-]+\.blk$/.test(key)) throw Error('Invalid countermeasure path: ' + blk);
      if (loaded.has(key)) return;
      const cache = dir + '/' + key.split('/').pop() + '.json';
      let text = await readFile(cache, 'utf8').catch((e) => { if (e.code !== 'ENOENT') throw e; return null; });
      if (text === null) {
        const response = await fetch('https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/' + commit + '/aces.vromfs.bin_u/' + key + 'x', { signal: AbortSignal.timeout(60000) });
        if (!response.ok) throw Error(blk + ': HTTP ' + response.status);
        text = await response.text();
        const value = JSON.parse(text);
        if (!value || typeof value !== 'object' || typeof value.type !== 'string') throw Error('Invalid countermeasure definition: ' + blk);
        await writeFile(cache, text);
      }
      const value = JSON.parse(text);
      if (!value || typeof value.type !== 'string') throw Error('Invalid countermeasure definition: ' + blk);
      loaded.set(key, value);
    },
  };
}
/** Refresh only these cards from a newer snapshot, preserving every unrelated data field. */
export async function refreshInfraredEquipment(dataDir = 'Data', snapshotDir = dataDir) {
  const index = JSON.parse(await readFile(snapshotDir + '/datamine/vehicles/index.json', 'utf8'));
  const loader = await countermeasureLoader(index.commit);
  const models = new Map(index.entries.filter((e) => e.group === 'aircraft').map((e) => [e.id.toLowerCase(), e]));
  const file = dataDir + '/vehicle-auxiliary-equipment.json';
  const data = JSON.parse(await readFile(file, 'utf8'));
  const counts = {};
  let vehicles = 0;
  for (const [id, vehicle] of Object.entries(data.vehicles)) {
    if (vehicle.platform !== 'helicopter' && !(vehicle.platform === 'aviation' && vehicle.equipment?.some((e) => /^(ircm|dircm|ldircm|ircm-unknown)$/.test(e.id)))) continue;
    const entry = models.get(id.toLowerCase());
    if (!entry) {
      if (vehicle.equipment?.some((e) => /^(ircm|dircm|ldircm|ircm-unknown)$/.test(e.id))) throw Error('Missing infrared carrier model: ' + id);
      continue;
    }
    const model = JSON.parse(await readFile(snapshotDir + entry.detailUrl, 'utf8'));
    await Promise.all(countermeasureFiles(model).map(loader.load));
    const cards = infraredEquipment(model, loader.get);
    if (cards.some((e) => e.id === 'ircm-unknown')) throw Error('Unclassified infrared countermeasure: ' + id);
    const old = vehicle.equipment ?? [];
    const before = old.findIndex((e) => /^(ircm|dircm|ldircm|ircm-unknown)$/.test(e.id));
    if (!cards.length && before < 0) continue;
    const equipment = old.filter((e) => !/^(ircm|dircm|ldircm|ircm-unknown)$/.test(e.id));
    const position = before >= 0 ? before : equipment.findIndex((e) => AIR_ORDER.indexOf(e.id) > AIR_ORDER.indexOf('ldircm'));
    equipment.splice(position < 0 ? equipment.length : position, 0, ...cards);
    vehicle.equipment = equipment;
    vehicle.infrared_countermeasures = { version: index.version, commit: index.commit };
    for (const card of cards) counts[card.id] = (counts[card.id] ?? 0) + 1;
    vehicles++;
  }
  data.infrared_countermeasures = { version: index.version, commit: index.commit, vehicles, counts };
  await writeFile(file, JSON.stringify(data, null, 2) + '\n');
  return data.infrared_countermeasures;
}

// Cockpit device keys are the game's instrument animations. Multiple needles or engines
// can describe the same instrument type; only count an explicitly calibrated channel.
const cockpitInstruments = [
  ['flight-instruments', '飞行与导航仪表', [
    [/^speed\d*$/, '空速表'], [/^altitude_(hour|min|10k)\d*$/, '高度表'],
    [/^vario\d*$/, '升降速度表'], [/^compass\d*$/, '罗盘'],
    [/^aviahorizon_(pitch|roll)\d*$/, '姿态仪'], [/^turn\d*$/, '转弯指示仪'],
    [/^mach\d*$/, '马赫数表'], [/^g_meter\d*$/, '过载表'], [/^clock_(hour|min|sec)\d*$/, '座舱时钟'],
  ]],
  ['engine-instruments', '发动机与燃油仪表', [
    [/^rpm\d*(?:_(?:hour|min))?$/, '发动机转速表'], [/^manifold_pressure\d*$/, '进气压力表'],
    [/^oil_pressure\d*$/, '滑油压力表'], [/^oil_temperature\d*$/, '滑油温度表'],
    [/^water_temperature\d*$/, '冷却液温度表'], [/^head_temperature\d*$/, '气缸头温度表'],
    [/^fuel_pressure\d*$/, '燃油压力表'], [/^fuel\d*$/, '燃油量表'],
  ]],
];

export function cockpitEquipment(model) {
  const cockpit = model.cockpit;
  const channels = Object.entries(cockpit?.devices ?? {}).filter(([, range]) =>
    Array.isArray(range) && range.length === 2 && range.every(Number.isFinite) && range[0] !== range[1]
  ).map(([key]) => key);
  const cards = [];
  const gyro = layers(model).some(layer => layer.gyroSight === true);
  if (gyro || model.gyroSight === false)
    cards.push({ id:'gyro-sight', label:'陀螺瞄准具', present:gyro });
  for (const [id, label, instruments] of cockpitInstruments) {
    const modes = instruments.filter(([pattern]) => channels.some(key => pattern.test(key))).map(([, name]) => name);
    if (modes.length) cards.push({ id, label, present:true, modes });
  }
  if (Number.isFinite(cockpit?.lightRadius) && cockpit.lightRadius > 0 && Array.isArray(cockpit.lightColor) && cockpit.lightColor.some(v => Number.isFinite(v) && v > 0))
    cards.push({ id:'cockpit-light', label:'座舱照明', present:true });
  return cards;
}

/** The equipment of a flight model; `sensor` reads a sensor file (gameData/sensors/…). */
export function aircraftEquipment(model, sensor, platform, countermeasure = () => null) {
  const all = layers(model);
  // Sensors and countermeasure systems anywhere in the model: its own, its modifications', and those
  // of pods and pylons in its weapon slots.
  // A fully upgraded aircraft: a modification's sensor list replaces the stock one.
  const sensors = sensorFiles(withUpgradedSensors(model)).map(sensor).filter(Boolean);
  const names = (type, test = () => true) => [...new Set(sensors.filter((s) => s.type === type && test(s)).map((s) => s.name).filter(Boolean))];
  const optical = (s) => /infraRed|optic/i.test(JSON.stringify(s.transivers ?? {}));
  const nightVision = Object.assign({}, ...all.map((l) => l.nightVision ?? {}));
  const infrared = infraredEquipment(model, countermeasure);
  const found = {};
  const dispenser = dispensers(model);
  if (dispenser) {
    const chaff = chaffOnly(model);
    found.countermeasures = chaff ? '箔条' : '红外干扰弹/箔条';
    found['countermeasure-dispenser'] = `干扰弹投放器（${dispenser}）`;
  }
  if (sensors.some((s) => s.type === 'mlws')) found['missile-approach-warning'] = '导弹逼近告警系统（MAWS）';
  const das = distributedApertureSpecs(sensors);
  if (das.length) found['distributed-aperture-system'] = '分布式孔径系统（DAS）';
  for (const item of infrared) found[item.id] = item.label;
  if (names('lds').length || sensors.some((s) => s.type === 'radar' && optical(s))) found['radar-optical-detection'] = '雷达/光电探测系统';
  // A helicopter's own radar (not an optical tracker): the Longbow's AN/APG-78.
  const radars = names('radar', (s) => !optical(s) && !/tracker/i.test(s.name ?? ''));
  if (platform === 'helicopter' && radars.length) found['fire-control-radar'] = `火控雷达（${radars.join(' / ')}）`;
  const rwr = names('rwr');
  if (rwr.length) found['radar-warning-receiver'] = `雷达告警接收机（${rwr.join(' / ')}）`;
  // Some of these sensor files have no name (it_ralm-101 of the A129 and T129).
  if (sensors.some((s) => s.type === 'lws')) found['laser-warning-system'] = '激光告警系统（LWS）';
  // A ballistic computer computes impact or release points; a gyro sight alone is not one.
  const modes = ballisticModes(model);
  if (modes.some((mode) => /CC(IP|RP)/.test(mode))) found['ballistic-computer'] = '弹道计算机';
  if (model.hasHelmetDesignator) found['helmet-designator'] = '头盔瞄准系统（HMD）';
  if (Object.keys(nightVision).some((k) => /Ir$/.test(k))) found['night-vision'] = '夜视仪';
  // A thermal targeting pod without a thermal sight of its own.
  if (nightVision.sightTPodThermal && !nightVision.sightThermal) found['thermal-imager'] = '热成像仪';
  if (model.Sound?.voiceWarningSystem) found['voice-warning-system'] = '语音告警系统';
  if (all.some((l) => l.laserDesignator)) found['laser-designator'] = '激光目标指示器';
  // Ranges, angles, bands and what the warning receivers tell, from their sensor files.
  const specs = {
    'missile-approach-warning': specsOf(sensors, 'mlws'),
    'distributed-aperture-system': das,
    'radar-warning-receiver': specsOf(sensors, 'rwr'),
    'laser-warning-system': specsOf(sensors, 'lws'),
  };
  return {
    platform,
    equipment: AIR_ORDER.filter((id) => found[id]).map((id) => ({
      id,
      label: found[id],
      present: true,
      ...(infrared.find((item) => item.id === id) ?? {}),
      ...(id === 'ballistic-computer' ? { modes } : {}),
      ...(specs[id]?.length ? { specs: specs[id] } : {}),
    })).concat(cockpitEquipment(model)),
    thermal_imaging: nightVision.sightThermal || (platform === 'helicopter' && nightVision.gunnerThermal)
      ? platform === 'helicopter'
        ? thermal('gunner', '炮手', sharpest(nightVision.sightThermal ?? nightVision.gunnerThermal, nightVision.sightTPodThermal))
        : thermal('sight', '瞄准系统', sharpest(nightVision.sightThermal, nightVision.sightTPodThermal))
      : [],
  };
}

async function main() {
  const index = JSON.parse(await readFile('Data/datamine/vehicles/index.json', 'utf8'));
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  const countermeasures = await countermeasureLoader(commit);
  const models = new Map(index.entries.filter((e) => e.group !== 'naval').map((e) => [e.id.toLowerCase(), e]));
  // Sensor files are not in the snapshot: each is read once from the datamine at the same commit.
  const sensorDir = `artifacts/equipment/${commit}/sensors`;
  await mkdir(sensorDir, { recursive: true });
  const loaded = new Map();
  const loadSensor = async (blk) => {
    const name = blk.toLowerCase().split('/').pop();
    if (loaded.has(name)) return;
    let text = await readFile(`${sensorDir}/${name}.json`, 'utf8').catch(() => null);
    if (text == null) {
      const response = await fetch(`https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/aces.vromfs.bin_u/${blk.toLowerCase()}x`, { signal: AbortSignal.timeout(60000) });
      if (!response.ok && response.status !== 404) throw Error(`${blk}: HTTP ${response.status}`);
      text = response.ok ? await response.text() : 'null';
      await writeFile(`${sensorDir}/${name}.json`, text);
    }
    loaded.set(name, JSON.parse(text));
  };
  const sensor = (blk) => loaded.get(blk.toLowerCase().split('/').pop()) ?? null;
  // The shared modification definitions, once per commit.
  const sharedFile = `artifacts/equipment/${commit}/modifications.json`;
  let sharedText = await readFile(sharedFile, 'utf8').catch(() => null);
  if (sharedText == null) {
    const response = await fetch(`https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/char.vromfs.bin_u/config/modifications.blkx`, { signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw Error(`modifications.blkx: HTTP ${response.status}`);
    sharedText = await response.text();
    await writeFile(sharedFile, sharedText);
  }
  const shared = JSON.parse(sharedText).modifications ?? null;

  const file = 'Data/vehicle-auxiliary-equipment.json';
  const data = JSON.parse(await readFile(file, 'utf8'));
  const vehicles = {};
  let built = 0;
  const kept = [];
  for (const treeFile of TREE_FILES) {
    const type = treeFile.replace('.json', '').split('-')[1];
    if (type === 'ship' || type === 'boat') continue;
    for (const v of JSON.parse(await readFile(`Data/${treeFile}`, 'utf8')).vehicles) {
      const old = data.vehicles[v.unit_id];
      const entry = models.get(v.unit_id.toLowerCase());
      if (!entry) {
        if (old) vehicles[v.unit_id] = old;
        kept.push(v.unit_id);
        continue;
      }
      const model = JSON.parse(await readFile(`Data${entry.detailUrl}`, 'utf8'));
      let equipment;
      const full = type === 'ground' ? withSharedModifications(model, shared) : model;
      await Promise.all(sensorFiles(full).map(loadSensor));
      if (type === 'ground') equipment = groundEquipment(full, sensor);
      else {
        await Promise.all(countermeasureFiles(model).map(countermeasures.load));
        equipment = aircraftEquipment(model, sensor, type === 'helicopter' ? 'helicopter' : 'aviation', countermeasures.get);
        if (equipment.equipment.some((e) => e.id === 'ircm-unknown')) throw Error('Unclassified infrared countermeasure: ' + v.unit_id);
        if (equipment.equipment.some((e) => /^(ircm|dircm|ldircm)$/.test(e.id)))
          equipment.infrared_countermeasures = { version: index.version, commit };
      }
      // The countermeasure cartridges stay until update-countermeasure-calibers.mjs counts them again.
      vehicles[v.unit_id] = {
        vehicle: v.vehicle,
        source_url: `https://wiki.warthunder.com/unit/${v.unit_id}`,
        ...equipment,
        ...(old?.countermeasures ? { countermeasures: old.countermeasures } : {}),
      };
      built++;
    }
  }
  const output = {
    ...data,
    source: 'https://github.com/gszabi99/War-Thunder-Datamine',
    source_version: index.version,
    source_revision: commit,
    generated_at: new Date().toISOString(),
    cockpit_instruments: { version: index.version, commit },
    infrared_countermeasures: { version: index.version, commit },
    vehicle_count: Object.keys(vehicles).length,
    vehicles,
  };
  await writeFile(file, JSON.stringify(output, null, 2) + '\n');
  console.log(`auxiliary equipment of ${built} vehicles from the game files ${index.version}${kept.length ? `; ${kept.length} not in the snapshot kept as they were (${kept.slice(0, 5).join(' ')})` : ''}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === '--infrared-only') console.log(JSON.stringify(await refreshInfraredEquipment(process.argv[3] ?? 'Data', process.argv[4] ?? process.argv[3] ?? 'Data')));
  else await main();
}

