// Display translations only. Source IDs, numeric values and downloadable JSON stay intact.
const projectileNames: Record<string, string> = {
  sam: '地对空导弹', aam: '空对空导弹', atgm: '反坦克导弹', atgm_tandem: '串联战斗部反坦克导弹',
  atgm_he: '高爆战斗部反坦克导弹', atgm_vt_fuze: '近炸引信反坦克导弹', atgm_ke: '动能反坦克导弹',
  rocket: '火箭弹', bomb: '炸弹', he_bomb: '高爆炸弹', ke_bomb: '动能炸弹', torpedo: '鱼雷',
  ap: '穿甲弹', apc: '被帽穿甲弹', apbc: '风帽穿甲弹', apcbc: '被帽风帽穿甲弹',
  aphe: '穿甲高爆弹', aphebc: '风帽穿甲高爆弹', apcr: '硬芯穿甲弹', apds: '脱壳穿甲弹',
  apds_fs: '尾翼稳定脱壳穿甲弹', apds_fs_long: '长杆尾翼稳定脱壳穿甲弹',
  apds_fs_long_l30: 'L30 长杆尾翼稳定脱壳穿甲弹',
  apds_fs_tungsten_small_core: '小钨芯尾翼稳定脱壳穿甲弹',
  apds_fs_tungsten_l10_l15: 'L10/L15 钨芯尾翼稳定脱壳穿甲弹',
  apds_fs_full_body_steel: '全钢弹体尾翼稳定脱壳穿甲弹',
  apds_fs_tungsten_caliber_fins: '钨芯尾翼稳定脱壳穿甲弹（全口径尾翼）',
  apds_early: '早期脱壳穿甲弹', apds_l15: 'L15 脱壳穿甲弹', apds_autocannon: '自动炮脱壳穿甲弹',
  apc_solid_medium_caliber: '中口径实心被帽穿甲弹', apcbc_solid_medium_caliber: '中口径实心被帽风帽穿甲弹',
  apbc_usa: '美式风帽穿甲弹', heat: '破甲弹', heat_fs: '尾翼稳定破甲弹',
  heat_fs_rocket: '尾翼稳定破甲火箭弹', heat_grenade: '破甲榴弹', heat_mp_vt: '多用途近炸破甲弹',
  hesh: '碎甲弹', he: '高爆弹', he_frag: '高爆破片弹', he_frag_radio_fuse: '无线电近炸高爆破片弹',
  he_frag_dist_fuse: '定距引信高爆破片弹', he_frag_base_fuse: '底部引信高爆破片弹',
  he_frag_fs: '尾翼稳定高爆破片弹', he_grenade: '高爆榴弹', he_at: '高爆反坦克弹',
  he_at_grenade: '高爆反坦克榴弹', he_vt: '近炸高爆弹', he_tf: '定时引信高爆弹',
  he_dp: '两用高爆弹', he_or: '破片榴弹', he_frag_vog: 'VOG 高爆破片榴弹',
  sap: '半穿甲弹', sapbc: '风帽半穿甲弹', sapcbc: '被帽风帽半穿甲弹',
  sapbc_flat_nose: '平头风帽半穿甲弹', sapi: '半穿甲燃烧弹', sap_hei: '半穿甲高爆燃烧弹',
  sap_hei_t_m_pzgr: '曳光半穿甲高爆燃烧弹（M-Pzgr）',
  he_i: '高爆燃烧弹', he_i_mine: '薄壁高爆燃烧弹', he_i_t_mine: '曳光薄壁高爆燃烧弹',
  he_i_t_n_mine: '曳光薄壁高爆燃烧弹（N）', he_frag_i: '高爆破片燃烧弹', frag_i: '破片燃烧弹',
  ap_i: '穿甲燃烧弹', apcr_i: '硬芯穿甲燃烧弹', apcr_i_ball_bs41: 'BS-41 硬芯穿甲燃烧弹',
  apds_he_i: '脱壳高爆燃烧弹', ball_M2: 'M2 普通弹',
  slap: '轻型脱壳穿甲弹', smoke: '烟雾弹', smoke_grenade: '烟雾榴弹',
  incendiary: '燃烧弹', i: '燃烧弹', ball: '普通弹', ball_shell: '普通炮弹',
  t: '曳光弹', t_shell: '曳光炮弹', ball_t_shell: '曳光普通炮弹', apt: '穿甲曳光弹',
  tp: '练习弹', tphv: '高速练习弹', practice: '练习弹', shrapnel: '榴霰弹',
  common: '普通半穿甲弹', special_common: '特种半穿甲弹', cannon_ball: '实心炮弹',
  pele_t: '曳光横向效应增强穿甲弹', ahead: '可编程空爆弹', napalm: '凝固汽油弹',
  flare: '热焰弹', flr: '热焰弹', chff: '箔条干扰弹', ac_shell: '反混凝土弹',
  football_jump: '足球（跳跃）', football_kick: '足球（踢击）', snowball: '雪球', sonicWave: '声波',
  unknown: '类型未标注',
};

// Official Chinese type names from the game's localization, published with the ammunition index.
let officialTypeNames: Record<string, string> = {};
export function setOfficialTypeNames(names: Record<string, string> = {}) { officialTypeNames = names; }

// Event items carry joke names in the game files; keep plain descriptions for those.
const plainEventTypes = /^(?:football_(?:jump|kick)|snowball|sonicWave)(?:_tank)?$/;
export function typeLabel(type: string, preferOfficial = true): string {
  if (preferOfficial && officialTypeNames[type] && !plainEventTypes.test(type)) return officialTypeNames[type];
  if (plainEventTypes.test(type)) return projectileNames[type.replace(/_tank$/, '')] ?? type;
  const vehicleTypes: Record<string, string> = { tank: '坦克', aircraft: '飞机', helicopter: '直升机', ship: '舰船', ground: '陆战载具', naval: '海战载具', fighter: '战斗机', bomber: '轰炸机', assault: '攻击机', heavy_tank: '重型坦克', medium_tank: '中型坦克', light_tank: '轻型坦克', tank_destroyer: '坦克歼击车', spaa: '自行防空车' };
  const classTypes: Record<string, string> = { typeFighter: '战斗机配置', typeBomber: '轰炸机配置', typeStormovik: '攻击机配置', typeTransport: '运输机配置', typeLightTank: '轻型坦克', typeMediumTank: '中型坦克 / 主战坦克', typeHeavyTank: '重型坦克', typeTankDestroyer: '坦克歼击车', typeSPAA: '自行防空车', typeDestroyer: '驱逐舰', typeTorpedoBoat: '鱼雷艇', typeTorpedoGunBoat: '鱼雷炮艇', typeSubmarineChaser: '猎潜艇', typeGunBoat: '炮艇', typeNavalFerryBarge: '渡船 / 武装驳船', typeMinelayer: '布雷舰', typeShip: '舰船' };
  if (vehicleTypes[type] || classTypes[type]) return vehicleTypes[type] ?? classTypes[type];
  if (/^ERA_|_era_|_era$/i.test(type)) return eraLabel(type);
  if (type.includes(' / ')) return type.split(' / ').map((part) => typeLabel(part, preferOfficial)).join(' / ');
  if (projectileNames[type]) return projectileNames[type];
  const base = type.replace(/_tank$/, '').replace(/_ball_(M\d+)$/, '_ball');
  let label = projectileNames[base];
  if (!label && base.endsWith('_ball')) label = typeLabel(base.slice(0, -5), preferOfficial);
  if (!label && base.endsWith('_t')) {
    const inner = base.slice(0, -2);
    if (projectileNames[inner]) label = `曳光${projectileNames[inner]}`;
  }
  if (!label || label === base.replace(/_ball$/, '')) return type;
  const model = type.match(/_ball_(M\d+)$/)?.[1];
  return model ? `${model} ${label}` : label;
}

export const extraFieldNames: Record<string, string> = {
  mod0: '修正点 0', mod1: '修正点 1', mod2: '修正点 2', mod3: '修正点 3', selfDestructionFx: '自毁特效', traceFreq: '曳光频率',
  range_percent_of_ammo: '按剩余弹量的曳光比例', fresnel: '菲涅耳反射参数', onHitChanceMultFire: '命中起火概率倍率',
  gbufferModelName: '渲染模型资源', cartridgeCaseModelName: '弹壳模型资源', bulletCount: '弹丸数量',
  fuseOnWaterProbability: '触水引信生效概率', ricochetTimeToLive: '跳弹后存活时间（秒）', splashFallBySquare: '溅射伤害按平方衰减',
  time: '持续时间（秒）', fuseDelay: '引信延迟（秒）', fuseOnRicochet: '跳弹时引信触发', stucking: '嵌入概率', stuckingAngle: '嵌入角度',
  activateTime: '生效时间（秒）', blocksThermal: '遮挡热成像', dynamicKv: '动态阻力系数', checkIntegrityAfterExplosion: '爆炸后检查完整性',
  iconType: '图标类型', altitude: '高度（米）', fighterMach: '载机马赫数', targetMach: '目标马赫数', rangeMin: '最小射程（米）',
  midHitPower: '中距离伤害参数', farHitPower: '远距离伤害参数', endHitPower: '末端伤害参数', nearHitPower: '近距离伤害参数',
  targetMach2Mult: '目标 2 马赫倍率', modelName: '模型资源', effectOffset: '特效偏移', rangeMaxAltDiff: '高度差最大射程（米）',
  nearArmorPower: '近距离穿甲参数', midArmorPower: '中距离穿甲参数', farArmorPower: '远距离穿甲参数', damageCaliber: '伤害口径',
  explodeHitPower: '爆炸伤害参数', explodeRadius: '爆炸半径', endSmokeViscosity: '末端烟雾黏度', explodeArmorPower: '爆炸穿甲参数',
  timeMax: '最长时间（秒）', ballisticCaliber: '弹道计算口径', timeMaxAltDiff: '高度差最长时间（秒）', selfDestructionInAir: '空中自毁',
  distance: '距离（米）', hitPower: '伤害参数', ballisticsModel: '弹道模型', break_fuse: '引信损坏', destruction: '摧毁',
  onHitChanceMultExplFuel: '命中燃油爆炸概率倍率', rangeMaxDogfightAltDiff: '格斗高度差最大射程（米）', thrustDeviation: '推力偏差', thrustVectoringAngle: '推力矢量角（燃气舵 / 矢量喷管）', useThrustVectoring: '启用推力矢量', ruddersViscosity: '舵面阻尼',
  rangeMinDogfight: '格斗最小射程（米）', rangeMaxDogfight: '格斗最大射程（米）', waterExplosionEffect: '水面爆炸特效',
  damageMass: '伤害质量（千克）', circleCount: '环数', pointCount: '点数', explosionFx: '爆炸特效', fxGroundDust: '地面扬尘特效',
  fxGrassDust: '草地扬尘特效', fxSandDust: '沙地扬尘特效', fxSnowDust: '雪地扬尘特效', fxConcreteDust: '混凝土扬尘特效',
  fxWaterShockWave: '水面冲击波特效', fallToUnitFx: '落到载具特效', fallToWaterFx: '落水特效', drownFx: '沉没特效',
  underwaterExplosionEffect: '水下爆炸特效', shatterPatchRadius: '破片贴花半径', shutterDamage: '破片伤害',
  shutterDamageRadius: '破片伤害半径', shutterAmount: '破片数量', shutterArmorPower: '破片穿甲参数', shutterHit: '破片伤害参数',
  machMax: '最大马赫数', angleHalfSens: '半灵敏度角', sideLobesSensitivity: '旁瓣灵敏度', maxSpeed: '最大速度（米/秒）',
  explosionPatchHeightScale: '爆炸贴花高度倍率', breakingArmorThicknessEffective: '破碎等效装甲厚度',
  breakingArmorThickness: '破碎装甲厚度', breakingCriticalSpeed: '破碎临界速度', breakingDistance: '破碎距离',
  offsetForDemonstration: '展示偏移', precessionDamping: '进动阻尼', ricochetAnglePrecessionFactor: '跳弹角进动系数',
  ricochetAngleOmegaFactor: '跳弹角角速度系数', slopeToOmega: '倾角至角速度系数', angleLossStabilizationAfterRicochet: '跳弹后失稳角度',
  pnt: '曲线点', destabilization: '失稳参数', impulse: '冲量', range: '距离（米）', filterAlpha: '滤波系数 α', filterBetta: '滤波系数 β',
  hpThresholdForFuse: '引信触发生命值阈值', armDistance: '引信解保距离（米）', copyBulletTm: '复制弹丸变换', finsLatAccel: '尾翼横向加速度',
  segmentCount: '分段数量', startSeparateDist: '开始分离距离（米）', separateRelSpeed: '分离相对速度', separateTime: '分离时间（秒）',
  separateDeviation: '分离偏差', tumblingSpeed: '翻滚速度', hasTracerTrail: '有曳光尾迹',
  lanzOdermattMaterial: 'Lanz-Odermatt 材料参数', lanzOdermattWorkingLength: 'Lanz-Odermatt 有效长度',
  lanzOdermattDensity: 'Lanz-Odermatt 密度', amountPerTier: '每级数量', aiGroundOnly: '仅 AI 对地使用', aiAirOnly: '仅 AI 对空使用',
  smokeShell: '烟雾弹', smokeShellRad: '烟幕半径（米）', smokeActivateTime: '烟幕生效时间（秒）', smokeTime: '烟幕持续时间（秒）',
  tracerTrailEmitter: '曳光尾迹发射器', presents: '启用', minValue: '最小值', maxValue: '最大值', width: '宽度',
  signalWidthMin: '最小信号宽度', controlConeFov: '控制锥视场角', crossDistToReqCrossVelMult: '横向距离至指令横向速度倍率',
  reqCrossVelRationMax: '最大指令横向速度比', velDiffToReqAccelMult: '速度差至指令加速度倍率', explosionInAir: '空中爆炸', smokeFx: '烟雾特效',
  refWidth: '参考宽度', timeToGain0: '增益时间 0（秒）', timeToGain1: '增益时间 1（秒）', tracerTrail: '曳光尾迹', band: '波段',
  sideLobesAttenuation: '旁瓣衰减', multipathEffect: '多路径效应', power: '功率', rcs: '雷达反射截面', visRotationFreqX: '视觉旋转频率 X',
  angleGateRate: '角度门速率', velFrameReference: '速度参考系', waterFxScale: '水面特效倍率', smokeExplosionFx: '烟雾爆炸特效',
  smokeExplosionFxVolsmoke: '体积烟雾爆炸特效', timeFuseDistanceError: '定时引信距离误差',
  model: '模型资源', type: '配置类型', subclass: '子类别', fmFile: '飞行模型文件', moveType: '移动类型',
  VehiclePhys: '载具动力模型', ShipPhys: '舰船动力模型', PhysSys: '物理系统', Mass: '质量配置',
  Empty: '空载质量（千克）', EmptyMass: '空载质量（千克）', Fuel: '燃料质量（千克）',
  TakeOff: '总质量参数（千克）', Takeoff: '起飞质量参数（千克）', MaxFuelMass0: '最大燃油质量参数（千克）',
  horsePowers: '发动机功率（马力）', maxRPM: '最大转速', minRPM: '最小转速', manufacturer: '生产厂家',
  engine: '发动机', mechanics: '传动机构', suspension: '悬挂', tracks: '履带',
  maxFwdSpeed: '最大前进速度参数（原始单位）', maxRevSpeed: '最大倒车速度参数（原始单位）',
  maxAccel: '最大加速度参数', maxDecel: '最大减速度参数', maxAngSpeed: '最大角速度参数',
  momentOfInertia: '惯性矩', MomentOfInertia: '惯性矩', CenterOfGravity: '重心位置',
  CenterOfGravityClampY: '重心纵向限制', AdvancedMass: '高级质量模型',
  Crew: '乘员参数', tank_crew: '乘员配置', crew: '乘员', role: '职责', substitute: '替补职责',
  driver: '驾驶员', gunner: '炮手', commander: '车长', loader: '装填手', dmPart: '损伤部件',
  commonWeapons: '常规武器配置', weapon_presets: '武器预设', WeaponSlots: '挂载槽位',
  modifications: '改装件', sensors: '传感器', nightVision: '夜视设备', ammo: '弹药配置', ammoStowages: '弹药存放位置',
  Params: '基础参数', Range: '航程参数', Aerodynamics: '空气动力参数', Areas: '面积参数',
  Wingspan: '翼展参数', Length: '机身长度参数', SweptWingAngle: '后掠角', WingTaperRatio: '机翼梢根比',
  Vne: '最大允许速度参数', VneMach: '最大允许马赫数', MaxSpeedNearGround: '近地最大速度参数',
  MaxSpeedAtAltitude: '高空最大速度参数', CriticalSpeed: '临界速度参数',
  EngineType0: '发动机类型', Engine0: '发动机 1', Engine1: '发动机 2', Engine2: '发动机 3', Engine3: '发动机 4',
  Propeller0: '螺旋桨 1', Propeller1: '螺旋桨 2', FlyByWire: '电传控制',
  SelfSealingTanks: '自封油箱', Gear: '起落架', Passport: '性能配置', Autopilot: '自动驾驶',
  haveCCIPForRocket: '火箭弹连续计算命中点', haveCCIPForBombs: '炸弹连续计算命中点',
  haveCCRPForBombs: '炸弹连续计算投放点', haveCCIPForGun: '机炮连续计算命中点',
  laserDesignator: '激光指示器', hasHelmetDesignator: '头盔目标指示', rwrIndicator: '雷达告警显示',
  kineticProtectionEquivalent: '动能防护等效参数（毫米）', cumulativeProtectionEquivalent: '聚能防护等效参数（毫米）',
  genericArmorQuality: '动能装甲品质系数', cumulativeArmorQuality: '聚能装甲品质系数',
  tandemPrechargeArmorQuality: '串联前级装药装甲品质系数', explosiveFormedProjectileArmorQuality: '爆炸成型弹丸装甲品质系数',
  explosionArmorQuality: '爆炸装甲品质系数', shatterArmorQuality: '破片装甲品质系数',
  genericDamageMult: '动能伤害倍率', cumulativeDamageMult: '聚能伤害倍率', explosionDamageMult: '爆炸伤害倍率',
  genericEffectiveThicknessMax: '动能有效厚度上限', cumulativeEffectiveThicknessMax: '聚能有效厚度上限',
  armorThrough: '穿透厚度参数', restrainDamage: '伤害抑制参数', ricochetAngle: '跳弹角参数',
  ricochetCosinePower: '跳弹余弦指数', ricochetDamage: '跳弹伤害参数',
  createSecondaryShatters: '产生次生破片', hidableInViewer: '装甲查看器可隐藏', hidableInXrayViewer: '透视查看器可隐藏',
  stopChanceOnDeadPart: '失效部件阻挡概率', responseImpulse: '响应冲量', physMaterial: '物理材质',
  minDistance: '最小距离（米）', endSpeed: '末速（米/秒）', massEnd1: '第二阶段燃烧后质量（千克）',
  force1: '第二阶段推力（牛顿）', timeFire1: '第二阶段发动机工作时间（秒）', fireDelay: '点火延迟（秒）',
  useStartSpeed: '使用发射初速', isAam: '使用空对空导弹标记', rocket: '导弹 / 火箭弹参数', bullet: '弹药参数',
  guidance: '制导参数', opticalSeeker: '光学导引头', radarSeeker: '雷达导引头',
  inertialGuidance: '惯性制导参数', guidanceAutopilot: '制导自动驾驶仪',
  uncageBeforeLaunch: '发射前解除导引头锁定', inertialNavigation: '惯性导航',
  inertialNavigationMandatory: '强制使用惯性导航', useTargetVel: '使用目标速度',
  lockDistance: '锁定距离（米）', afterLaunchSpeedUp: '发射后加速参数', lockAfterLaunch: '发射后锁定',
  reacquireTarget: '重新捕获目标', lockMode: '锁定模式', breakLockMaxTime: '最大失锁时间（秒）',
  inertialNavigationDriftSpeed: '惯性导航漂移速度', datalink: '数据链',
  targetSignatureType: '目标特征类型', rangeBand0: '波段 0 探测距离（米）',
  rangeBand1: '波段 1 探测距离（米）', rangeBand2: '波段 2 探测距离（米）',
  rangeBand3: '波段 3 探测距离（米）', rangeBand7: '波段 7 探测距离（米）', rangeBand8: '波段 8 探测距离（米）',
  minAngleToSun: '与太阳的最小夹角', lockAngleMax: '最大锁定角', angleMax: '最大角度',
  rateMax: '最大跟踪角速度', prolongationTimeMax: '最大延续跟踪时间（秒）',
  designationSourceType: '目标指示来源', constantDesignationSourceType: '持续目标指示来源',
  surfaceAsTarget: '允许将地表作为目标', targetsResolution: '目标分辨功能',
  loftEnabled: '启用高抛弹道', loftElevation: '高抛仰角', loftTargetElevation: '高抛目标仰角',
  loftAngleToAccelMult: '高抛角度至加速度倍率', loftTargetOmegaMax: '高抛目标最大角速度',
  propNavMult: '比例导航倍率', reqAccelMax: '最大指令加速度', baseIndSpeed: '基准指示速度',
  accelControlProp: '加速度控制比例项', accelControlIntg: '加速度控制积分项',
  accelControlIntgLim: '加速度控制积分限制', accelControlDiff: '加速度控制微分项',
  proximityFuse: '近炸引信参数', timeOut: '延时（秒）', radius: '半径',
  detectAirUnits: '探测空中载具', detectShells: '探测弹药', detectGroundUnits: '探测地面载具',
  detectGround: '探测地面', minimalAltitude: '最低高度（米）', shellCaliberRange: '弹药口径范围',
  distanceFuse: '定距引信', fuseOnWater: '引信在水面生效', shellCollision: '弹药碰撞',
  explodeTreshold: '爆炸触发阈值', explodeOnRendinst: '碰撞场景物体时爆炸',
  recoilMultiplier: '后坐力倍率', dragCx: '阻力系数', wingAreaMult: '翼面积倍率',
  finsAoaHor: '尾翼水平攻角', finsAoaVer: '尾翼垂直攻角', distFromCmToStab: '重心至稳定器距离',
  WdK: '角阻尼参数', stabilityThreshold: '稳定性阈值', stabilityCaliberToArmorThreshold: '口径与装甲比稳定性阈值',
  stabilityReductionAfterRicochet: '跳弹后的稳定性降低', stabilityReductionAfterPenetration: '穿透后的稳定性降低',
  stabilityRicochetModifier: '跳弹稳定性修正', groundRicochetPreset: '地面跳弹预设',
  secondaryShattersPreset: '次生破片预设', cumulativeSecondaryShattersPreset: '聚能次生破片预设',
  slopeEffectPreset: '倾斜效应预设', armorpower: '穿甲参数', hitpower: '伤害参数',
  damageType: '伤害类型', pressureDamage: '超压伤害', damage: '伤害参数',
  kinetic: '动能伤害', explosive: '爆炸伤害', shatter: '破片参数', shatterDamage: '破片伤害',
  useRealShatters: '使用实体破片', countPortion: '数量比例', realShattersSplicing: '实体破片合并参数',
  segment: '分段参数', radiusScale: '半径倍率', penetrationScale: '穿透倍率', damageScale: '伤害倍率',
  angles: '角度范围', breachConeAngle: '破口锥角', offset: '偏移',
  DamageParts: '可损伤部件', DamageEffects: '损伤效果', body: '弹体', part: '部件',
  hp: '生命值', armorClass: '装甲材质', armorThickness: '装甲厚度', name: '内部名称',
  onHit: '命中效果', onKill: '摧毁效果', shellState: '弹药状态',
  fx: '特效', ricochetFx: '跳弹特效', pierceFx: '穿透特效', collisions: '碰撞参数',
  groundCollisionEffect: '地面碰撞特效', waterCollisionEffect: '水面碰撞特效',
  ricochetEffect: '跳弹特效', groundRicochetEffect: '地面跳弹特效', waterRicochetEffect: '水面跳弹特效',
  explosionEffect: '爆炸特效', fireEffect: '尾焰特效', smokeEffect: '烟雾特效', smokeEffect2: '第二烟雾特效',
  hazeEffect: '热扰流特效', explosionPatchRadius: '爆炸贴花半径', rendinstDamageRadius: '场景物体损伤半径',
  mesh: '模型资源', shellAnimation: '弹药动画资源', shellAnimChar: '弹药动画模型',
  sound: '声音资源', sound_inside: '内部声音资源', sound_path: '声音路径', sound_pathStudio: '声音事件路径',
  guidanceSfx: '制导声音资源', visual: '视觉参数', tracer: '曳光参数', trail: '尾迹参数',
  price: '价格参数', statType: '统计类型', maxDeltaAngle: '最大散布角',
  relativeVelArmorShift: '相对速度装甲修正', relativeVelHitShift: '相对速度伤害修正',
  useEffectiveArmorThicknessForShatter: '破片计算使用等效装甲厚度',
  visualShattersWaterOffset: '水面破片视觉偏移', visualShattersGroundOffset: '地面破片视觉偏移',
  shatterCollisions: '破片碰撞参数', hitPowerMult: '伤害倍率',
  default: '默认材质', steel: '钢', wood: '木材', metal: '金属', concrete: '混凝土',
  soil: '土壤', dirt: '泥土', sand: '沙地', snow: '雪地', ice: '冰面', glass: '玻璃',
  buildings: '建筑', ships: '舰船', ship_metal: '舰船金属', ship_armor: '舰船装甲',
  tank_structural_steel: '结构钢', aluminum_armor: '铝合金装甲', tank_rubber_screens: '橡胶侧裙',
  road: '道路', rocks: '岩石', fabric: '织物', rubber: '橡胶', plastic: '塑料', ceramic: '陶瓷',
};

const eraNames: Record<string, string> = {
  ERA_tank: '通用爆反', ERA_K_I: '接触-1（Kontakt-1）', ERA_K_V: '接触-5（Kontakt-5）',
  ERA_Nizh: 'Nizh 爆反', ERA_Duplet: 'Duplet 爆反', ERA_Relict: 'Relikt 爆反',
  ERA_FY_1D1: 'FY-1D1 爆反', ERA_FY_2: 'FY-2 爆反', ERA_FY_4: 'FY-4 爆反', ERA_FY_5: 'FY-5 爆反',
  ERA_ARAT: 'ARAT 爆反', ERA_ARAT_2: 'ARAT II 爆反', ERA_AZUR: 'AZUR 爆反',
  ERA_Blazer: 'Blazer 爆反', ERA_DYNAS: 'DYNAS 爆反', us_era_m_60: 'M60 爆反',
  uk_era_romor_a: 'ROMOR-A 爆反', cn_era_type_59d_hull: '59D 车体爆反',
  cn_era_type_59d_turret: '59D 炮塔爆反', fcv_light_era: '轻型活动载具爆反', fcv_heavy_era: '重型活动载具爆反',
};
export function eraLabel(id: string) { return eraNames[id] ?? id; }
export function moduleLabel(path: string) {
  const words: Record<string, string> = { era: '爆反', turret: '炮塔', hull: '车体', front: '正面', rear: '后部', side: '侧面', inner: '内层', outer: '外层', main: '主模块', driver: '驾驶员区域', bag: '软包', left: '左侧', right: '右侧', top: '顶部', bottom: '底部', upper: '上部', lower: '下部', relict: 'Relikt', kontakt: 'Kontakt', roof: '顶面', screen: '屏障', screens: '屏障' };
  return path.split(/[_.]/).map(word => words[word.toLowerCase()] ?? word).join(' · ');
}

const enumNames: Record<string, Record<string, string>> = {
  guidanceType: { optical: '光学制导', radar: '雷达制导', saclos: '半自动视线指令制导', mclos: '手动视线指令制导', laser: '激光制导', inertial: '惯性制导', gps: '卫星导航制导' },
  targetSignatureType: { infraRed: '红外特征', radar: '雷达特征', contrast: '对比度特征' },
  lockMode: { LOAL: '发射后锁定', LOBL: '发射前锁定', 'LOAL+LOBL': '发射前 / 发射后锁定' },
  designationSourceType: { radar: '雷达', sensor: '传感器', ins: '惯性导航系统', camera: '摄像机', laser: '激光', shellFpv: '弹体视角（人在回路）', helmet: '头盔瞄准具', crosshair: '瞄准准星', esm: '电子支援（被动雷达）' },
  damageType: { pressure: '超压', generic: '常规伤害', genericLongRod: '长杆弹伤害', hydroShock: '水下冲击', tandemPrecharge: '串联前级装药', explosion: '爆炸', cumulative: '聚能射流' },
  shellState: { inFlight: '飞行中', onUnit: '命中载具' },
  explosiveType: { tnt: '梯恩梯（TNT）', comp_b: 'B 混合炸药', comp_a: 'A 混合炸药', rdx: '黑索金（RDX）', rdx_tnt: '黑索金 / 梯恩梯混合炸药', smoke_composition: '发烟剂', pent: '太安（PETN）', amatol: '阿马托混合炸药', torpex: '托佩克斯混合炸药' },
};
export function valueLabel(path: string, value: unknown): string {
  if (typeof value === 'boolean') return value ? '是' : '否';
  const key = path.split('.').at(-1)!;
  if (Array.isArray(value)) {
    const translated = value.map(item => valueLabel(path, item));
    return translated.some(Boolean) ? value.map((item, i) => translated[i] || JSON.stringify(item)).join(' / ') : '';
  }
  if (typeof value !== 'string') return '';
  if (key === 'bulletType' || /Preset$/.test(key)) {
    const label = typeLabel(value.replace(/_ground$/, ''));
    return label !== value.replace(/_ground$/, '') ? label : '';
  }
  if (key === 'armorClass') return eraNames[value] ?? extraFieldNames[value] ?? '';
  if (key === 'type') { const translated = typeLabel(value); return translated !== value ? translated : ''; }
  return enumNames[key === 'constantDesignationSourceType' ? 'designationSourceType' : key]?.[value] ?? '';
}
