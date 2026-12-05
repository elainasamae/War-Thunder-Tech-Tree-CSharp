import { Box3, Vector3 } from 'three';
import { eraLabel } from '../datamine/translations';
import { nominalArmorProtection, partProperties, type TankDoc } from './engine';
import type { DamageModel } from './game';
import type { MeshPart } from './model';

const names: [RegExp, string][] = [
  [/^track/, '履带'], [/wheel|roller|idler|sprocket/, '车轮'], [/^gun_mask/, '炮盾'],
  [/^composite_armor_turret/, '炮塔复合装甲'], [/^composite_armor_hull/, '车体复合装甲'],
  [/^firewall_armor/, '防火隔板'], [/^nbc_liner/, '三防衬层'], [/^ex_lantern/, '车灯'],
  [/^fire_control_system/, '火控系统'], [/^power_system/, '供电系统'], [/^autoloader/, '自动装弹机'],
  [/^gun_barrel|^barrel/, '炮管'], [/^turret.*front/, '炮塔正面装甲'], [/^turret.*(?:back|rear)/, '炮塔后部装甲'],
  [/^turret.*(?:top|roof)/, '炮塔顶部装甲'], [/^turret.*side/, '炮塔侧面装甲'], [/^turret/, '炮塔装甲'],
  [/^(body|superstructure).*front/, '车体正面装甲'], [/^(body|superstructure).*(?:back|rear)/, '车体后部装甲'],
  [/^(body|superstructure).*(?:top|roof)/, '车体顶部装甲'], [/^(body|superstructure).*bottom/, '车体底部装甲'],
  [/^(body|superstructure).*side/, '车体侧面装甲'], [/^(body|superstructure)/, '车体装甲'],
  [/^ex_armor/, '附加装甲'], [/^ex_decor/, '外部附件'], [/engine/, '发动机'], [/transmission|gearbox/, '变速箱'],
  [/radiator/, '散热器'], [/battery/, '蓄电池'], [/radio_station/, '电台'], [/optic|sight/, '光学设备'],
  [/^drive_turret/, '炮塔传动装置'], [/^(gun|cannon)_breech/, '炮闩'], [/^fuel/, '油箱'],
  [/^driver/, '驾驶员'], [/^gunner/, '炮手'], [/^loader/, '装填手'], [/^commander/, '车长'],
  [/^machine_gunner/, '机枪手'], [/^ammo/, '弹药架'],
];

const materials: [RegExp, string][] = [
  [/^RHAHH(?:_|$)/i, '高硬度轧制装甲'], [/^RHA(?:_|$)/i, '轧制均质装甲'], [/^CHA(?:_|$)/i, '铸造均质装甲'],
  [/alumin(?:um|ium)|^abt[-_]/i, '铝合金装甲'], [/rubber_metal/i, '橡胶与金属复合材料'],
  [/rubber_fabric/i, '橡胶织物'], [/aramid/i, '芳纶织物'], [/rubber/i, '橡胶'],
  [/structural_steel/i, '结构钢'], [/^tank_traks$/i, '履带钢'], [/^tank_steel_wheels$/i, '车轮钢'],
  [/^tank_barrel$/i, '炮管钢'], [/^armored_glass$/i, '装甲玻璃'], [/optics|^glass\d*$/i, '玻璃'],
  [/^titanium/i, '钛合金'], [/glass_fibre/i, '玻璃纤维'], [/textolite/i, '夹布酚醛层压板'],
  [/^spaced_armor_air$|^grille_air$/i, '空气间隙'], [/nera/i, '非爆炸反应装甲'],
  [/composite|special_armor|mexas/i, '复合装甲'], [/^ship_wood$/i, '木材'],
  [/^car_wheels$/i, '车轮材质'], [/^(?:side|roof)_pro_additional_armor$/i, '附加装甲材质'],
  [/^nbc_liner_tank$/i, '三防衬层'], [/^armor_tank_engine$/i, '发动机部件材质'], [/^tank_ultra_porcelain$/i, '陶瓷'],
];

function bounds(part: MeshPart) {
  const box = new Box3();
  const point = new Vector3();
  for (let i = 0; i < part.v.length; i += 3) box.expandByPoint(point.fromArray(part.v, i));
  return box;
}

// A modeled cover can enclose a separate game ERA mesh. Require a single,
// closely aligned three-dimensional match so nearby plates stay distinct.
const axes = ['x', 'y', 'z'] as const;
function wraps(cover: Box3, insert: Box3) {
  const size = cover.getSize(new Vector3());
  const inside = insert.getSize(new Vector3());
  return axes.every(axis => {
    return size[axis] > 0 && inside[axis] >= size[axis] * .7 &&
      insert.min[axis] >= cover.min[axis] - size[axis] * .12 &&
      insert.max[axis] <= cover.max[axis] + size[axis] * .12;
  });
}

// Some game assemblies use a thin cover plate instead of a box. Test their
// two broad axes and allow the meshes to sit next to each other on the thin axis.
function linesUp(cover: Box3, insert: Box3) {
  const a = cover.getSize(new Vector3());
  const b = insert.getSize(new Vector3());
  const [thin, ...broad] = [...axes].sort((x, y) => Math.max(a[x], b[x]) - Math.max(a[y], b[y]));
  const overlap = (axis: typeof thin) => Math.min(cover.max[axis], insert.max[axis]) - Math.max(cover.min[axis], insert.min[axis]);
  return overlap(thin) >= -35 && broad.every(axis =>
    overlap(axis) >= .75 * Math.max(a[axis], b[axis]) && Math.max(a[axis], b[axis]) > 0);
}

function isArmorCover(group: string) {
  return /^ex_armor_era_(?!.*(?:damper|load))|^(?:era_boxes?|side_screens_era|relict_.*(?:cover|plates))(?:_|$)/i.test(group);
}

function eraModelName(vehicleId: string, material: string) {
  if (material === 'ERA_tank') return undefined;
  if (material === 'us_era_m_60') {
    // These vehicles reuse the same game material class for different assemblies.
    if (/^uk_challenger_2_(?:tes|megatron(?:_sm)?)$/.test(vehicleId)) return 'Armor Shield R';
    if (/^germ_schutzenpanzer_puma(?:_|$)/.test(vehicleId)) return undefined;
  }
  const translated = eraLabel(material);
  return translated === material ? undefined : translated;
}

function protectionValue(value: unknown, embedded?: number) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
  // The mesh export also uses zero as a placeholder for an omitted value.
  return embedded !== undefined && Number.isFinite(embedded) && embedded > 0 ? embedded : undefined;
}

function sharedValue(values: (number | undefined)[]) {
  if (values.includes(undefined)) return undefined;
  return values.every(value => value === values[0]) ? values[0] : 'varies' as const;
}

type ProtectionValue = number | 'varies' | 'geometry' | undefined;

export function inspectionParts(vehicleId: string, parts: MeshPart[], doc?: TankDoc, classes?: DamageModel['classes']) {
  const groups = new Map<string, string>();
  const properties = partProperties(doc?.DamageParts, groups);
  const entries = parts.map(part => {
    const props = properties.get(part.n);
    const material = typeof props?.armorClass === 'string' ? props.armorClass : '';
    const isEra = /^ERA_|(?:^|_)era(?:_|$)/i.test(material);
    const era = part.ec ?? (isEra ? material : '');
    const kinetic = protectionValue(props?.kineticProtectionEquivalent, part.e?.[0]);
    const cumulative = protectionValue(props?.cumulativeProtectionEquivalent, part.e?.[1]);
    return { part, props, material, era, kinetic, cumulative };
  });
  const inserts = entries.filter(entry => entry.era && entry.part.g !== 'int').map(({ era, part, kinetic, cumulative }) => ({
    era, bounds: bounds(part), kinetic, cumulative,
  }));
  return entries.map(({ part, props, material, era, kinetic: baseKinetic, cumulative: baseCumulative }) => {
    const directEra = !!era && part.g !== 'int';
    let kinetic: ProtectionValue = directEra ? baseKinetic : undefined;
    let cumulative: ProtectionValue = directEra ? baseCumulative : undefined;
    const side = /_l(?:_|$)/.test(part.n) ? '左侧' : /_r(?:_|$)/.test(part.n) ? '右侧' : '';
    const group = groups.get(part.n) ?? '';
    const skirt = /skirt|body_side_screens|heavy_body_screens/i.test(group + ' ' + part.n) ||
      !!side && /body_screens/i.test(group);
    if (!era && part.g !== 'int' && inserts.length && (/^ex_decor_[lr]_/.test(part.n) || isArmorCover(group))) {
      const cover = bounds(part);
      const enclosed = inserts.filter(insert => wraps(cover, insert.bounds));
      const candidates = enclosed.length || !isArmorCover(group) ? enclosed :
        inserts.filter(insert => linesUp(cover, insert.bounds));
      if (candidates.length && candidates.every(candidate => candidate.era === candidates[0].era)) {
        era = candidates[0].era;
        kinetic = sharedValue(candidates.map(candidate => candidate.kinetic));
        cumulative = sharedValue(candidates.map(candidate => candidate.cumulative));
      }
    }
    const eraModel = eraModelName(vehicleId, era);
    const name = era ? side + (group.includes('turret') ? '炮塔爆反模块' : '爆反模块') :
      side + (skirt ? '裙板' : /turret_screens/i.test(group) ? '炮塔屏板' :
        (part.l ? '防崩落衬层' : names.find(([pattern]) => pattern.test(part.n))?.[1]) ??
        (part.g === 'int' ? '内部部件' : part.g === 'armor' ? '装甲分件' : '外部附件'));
    const thickness = protectionValue(props?.armorThickness);
    const variable = !props?.ignoreSolidDimension && !!(props?.variableThickness || props?.solidArmorTestDepth);
    const hasArmor = part.g !== 'int' && (part.g === 'armor' || !!thickness || variable);
    if (hasArmor && !era) {
      const usesDepth = variable || (!props?.ignoreSolidDimension && /composite|special_armor|nera|mexas/i.test(material));
      if (usesDepth) {
        kinetic = cumulative = 'geometry';
      } else if (props && thickness && classes?.[material]) {
        ({ kinetic, cumulative } = nominalArmorProtection(thickness, props, classes[material]));
      }
    }
    return {
      name, era, eraModel, directEra, kinetic, cumulative, hasArmor,
      hideableCover: !directEra && (!!era || props?.hidableInViewer === true),
      material: materials.find(([pattern]) => pattern.test(material))?.[1],
      thickness: variable ? '随模型形状变化' : thickness ? thickness + ' 毫米' : '未提供',
    };
  });
}
