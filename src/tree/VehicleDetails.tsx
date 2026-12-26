import { chineseSite, siteLanguage, uiText } from '../shared/site-language';
import { Cost, GoldenEagles, PurchasePrice, SilverSale } from './storePrices';
import { modSale } from './sales';
import { bestText, bestValue } from './bestState';
import { canResearch } from './planner';
import { hasAircraftFlightPerformance } from './specificationSource';
import {
  Check,
  Copy,
  Crosshair,
  ExternalLink,
  LockKeyhole,
  Route,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { modDescriptions } from './modDescriptions';
import { loadoutName, matchesLoadout } from './loadoutNames';
import { formatLoadoutWeight } from './loadoutWeight';
import { characteristicValue, chineseModification, chineseWeapon, modificationName } from './displayNames';
import { formatLoadoutParameter, visibleLoadoutParameters } from './loadoutParameterDisplay';
import { equipmentCards } from './equipmentCards';
import { modificationAmmunitionRows, modificationStoreRows } from './modificationAmmunition';
import { releaseMachBySlot, releaseSpeedLabel, releaseSpeedDetails } from './releaseLimits';
import { useTouchDetails } from '../shared/touchDetails';
import ModConnections from './ModConnections';
import { planModifications, type TierRequirements } from './modPlanner';
import { availableModes, modeLabel, performanceMode } from './modes';
import { battleRatingLabel, modificationBattleRating } from './battleRatings';
import {
  armamentRoles,
  armourParts,
  beltNames,
  featureNames,
  labels,
  navalRoles,
  penetrationTitles,
} from './detailNames';
import { formatNumber, loadDetail, loadModNames, vehicleName } from './data';
import type {
  DetailTab,
  Json,
  JsonObject,
  Mode,
  ModNames,
  NameIndex,
  Vehicle,
  VehicleType,
} from './types';
import { isNaval } from './types';
import { vehicleClassIcon, vehicleClassName } from './vehicleClass';
import VehicleClassIcon from './VehicleClassIcon';
import CustomLoadoutPanel from './CustomLoadoutPanel';
import AircraftRadarDetails from './AircraftRadarDetails';

const allTabs: { id: DetailTab; label: string }[] = [
  { id: 'basic', label: '载具资料' },
  { id: 'equipment', label: '辅助设备' },
  { id: 'specifications', label: '载具性能' },
  { id: 'ammunition', label: '弹药数据' },
  { id: 'loadouts', label: '挂载数据' },
  { id: 'modifications', label: '改装件' },
];
function object(value: Json | undefined): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}
function items(value: Json | undefined): JsonObject[] {
  return Array.isArray(value) ? value.map(object) : [];
}
function text(value: Json | undefined): string {
  if (value == null) return '—';
  if (typeof value === 'boolean') return value ? '有' : '无';
  if (Array.isArray(value)) return value.map(text).join(' / ');
  if (typeof value === 'object')
    return Object.entries(value)
      .filter(([key]) => key !== 'unit')
      .map(([key, value]) => `${labels[key] || key}: ${text(value)}`)
      .join(' · ');
  return String(value);
}
function numeric(value: Json | undefined) {
  return typeof value === 'number' ? value : 0;
}
function modeValue(value: Json, mode: Mode, field?: string) {
  const record = object(value);
  if (!Object.keys(record).length) return text(value);
  const key = performanceMode(mode);
  // Figures from the game files are the realistic-mode ones only (arcade has a boost the files do
  // not give): shown as such in arcade.
  const fallback = record[key] === undefined && record.rb !== undefined;
  const current = record[key] ?? (fallback ? record.rb : value);
  const range = object(current);
  let result: string;
  if ('minimum' in range)
    // A range per mode goes from stock to upgraded; one without modes (gun elevation) is a real range.
    result =
      current !== value
        ? text(bestValue({ minimum: range.minimum, maximum: range.maximum }, field) as Json)
        : range.minimum === range.maximum
          ? text(range.minimum)
          : `${text(range.minimum)} – ${text(range.maximum)}`;
  else if ('basic' in range) result = text(range.aces);
  else result = text(current);
  return `${result} ${record.unit ?? ''}`.trim() + (fallback ? '（历史模式数值）' : key === 'ab' && record.ab_estimated ? bestText('estimate') : '');
}
function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="detail-rows">
      {rows.map(([label, value], index) => (
        <div key={`${label}-${index}`}>
          <dt>{uiText(label)}</dt>
          <dd>{uiText(value)}</dd>
        </div>
      ))}
    </dl>
  );
}
// Thermal generations by resolution: the first (500×300) is low resolution, later ones high.
const thermalGeneration: Record<string, { name: string; high: boolean }> = {
  '500x300': { name: '一代', high: false },
  '800x600': { name: '二代', high: true },
  '1200x800': { name: '三代', high: true },
};
const featureList = (value: Json | undefined) =>
  Array.isArray(value) && value.length
    ? value.map((name) => featureNames[text(name)] ?? text(name)).join('、')
    : value == null ? '未知' : '无';
const crewPositions: [string, string][] = [
  ['gunner', '炮手'],
  ['commander', '车长'],
  ['driver', '驾驶员'],
];
const flapNames: Record<string, string> = {
  'Landing flaps': '降落襟翼',
  'Take-off flaps': '起飞襟翼',
  'Combat flaps': '战斗襟翼',
  'Air brake': '减速板',
};
// Unit words the wiki writes in English.
const units = (value: string) =>
  value
    .replace(/(\d)h\s*(\d+)m/g, '$1 小时 $2 分')
    .replace(/(\d)h\b/g, '$1 小时')
    .replace(/(\d)m\)/g, '$1 分钟)')
    .replace(/\s+x\s+/g, ' × ');
const flapPositions: Record<string, string> = { L: '降落', T: '起飞', C: '战斗' };
function AircraftSpecifications({
  data,
  mode,
  chinese,
}: {
  data: JsonObject;
  mode: Mode;
  chinese: boolean;
}) {
  const positions = Array.isArray(data.flap_speed_positions)
    ? data.flap_speed_positions.map((p) => flapPositions[text(p)] ?? text(p)).join(' / ')
    : '';
  const value = (key: string) => (data[key] == null ? null : units(modeValue(data[key], mode, key)));
  const rows = (entries: [string, string | null][]) =>
    entries.filter((entry): entry is [string, string] => entry[1] != null);
  const flaps = object(data.flaps);
  const armament = items(data.armament);
  const speedAltitude = numeric(data.max_speed_altitude);
  return (
    <>
      {hasAircraftFlightPerformance(data) ? (<>
      <p className="detail-note">{uiText(`当前为${modeLabel(mode)}模式。`)}{sentenceGap}{bestText('note')}</p>
      <h3>{uiText("飞行性能")}</h3>
      <Rows
        rows={rows([
          [
            speedAltitude ? `最大速度（${formatNumber(speedAltitude)} m 高度）` : '最大速度',
            value('maximum_speed'),
          ],
          ['爬升率', value('climb_rate')],
          ['盘旋时间', value('turn_time')],
          ['最大升限', value('max_altitude')],
          ['起飞滑跑距离', value('takeoff_run')],
        ])}
      />
      </>) : null}
      <h3>{uiText("基本参数")}</h3>
      <Rows
        rows={rows([
          ['乘员', data.crew == null ? null : `${text(data.crew)} 人`],
          ['发动机', value('engine')],
          ['机身长度', value('length')],
          ['翼展', value('wingspan')],
          ['旋翼直径', value('rotor_diameter')],
          ['翼载荷', value('wing_loading')],
          ['基础重量', value('base_weight')],
          ['主油箱燃油', value('fuel')],
          ...(Object.keys(flaps).length
            ? ([
                [
                  '襟翼与减速板',
                  Object.entries(flaps)
                    .filter(([, present]) => present === true)
                    .map(([name]) => flapNames[name] ?? name)
                    .join('、') || '无',
                ],
              ] as [string, string][])
            : []),
        ])}
      />
      {(data.speed_limit ?? data.mach_limit ?? data.g_limit) != null && (
        <>
          <h3>{uiText("结构限制")}</h3>
          <Rows
            rows={rows([
              ['极限速度（表速）', value('speed_limit')],
              ['极限马赫数', value('mach_limit')],
              ['过载限制', value('g_limit')],
              [
                positions ? `襟翼限速（${positions}，表速）` : '襟翼限速（表速）',
                value('flap_speed_limit'),
              ],
              ['起落架限速（表速）', value('gear_speed_limit')],
            ])}
          />
        </>
      )}
      {armament.length > 0 && (
        <>
          <h3>{uiText("机载武器")}</h3>
          <Rows
            rows={armament.map((gun) => {
              const name = text(chinese && gun.name_zh ? gun.name_zh : gun.name);
              // Defensive turrets: "炮塔 — 2 × …" is what one turret carries.
              const turret = name.match(/^(?:炮塔|Turret) — (.+)$/);
              return [
                turret
                  ? `自卫炮塔 × ${text(gun.count)}（每座 ${turret[1]}）`
                  : `${gun.role === 'defensive' ? '自卫 · ' : ''}${name} × ${text(gun.count)}`,
                [
                  gun.ammunition == null
                    ? null
                    : `备弹 ${formatNumber(numeric(gun.ammunition))} 发`,
                  gun.fire_rate == null
                    ? null
                    : `射速 ${formatNumber(numeric(gun.fire_rate))} 发/分`,
                  gun.burst_mass == null ? null : `每秒投射量 ${text(gun.burst_mass)} kg`,
                ]
                  .filter(Boolean)
                  .join(' · ') || '—',
              ] as [string, string];
            })}
          />
        </>
      )}
    </>
  );
}
// "3 × Turret" on the wiki: three turrets.
const mountName = (mount: Json | undefined) =>
  typeof mount === 'string' ? mount.replace(/^(\d+) × Turret$/, '$1 座炮塔') : '';
function NavalSpecifications({
  data,
  mode,
  chinese,
}: {
  data: JsonObject;
  mode: Mode;
  chinese: boolean;
}) {
  const value = (key: string) => (data[key] == null ? '—' : modeValue(data[key], mode));
  const armament = items(data.armament);
  const roles = [...new Set(armament.map((gun) => text(gun.role)))];
  const setups = items(data.additional_armament);
  const name = (item: JsonObject) => text(chinese && item.name_zh ? item.name_zh : item.name);
  return (
    <>
      <p className="detail-note">{uiText(`当前为${modeLabel(mode)}模式。`)}{sentenceGap}{bestText('note')}</p>
      <h3>{uiText("基本参数")}</h3>
      <Rows
        rows={[
          ['排水量', text(data.displacement)],
          ...(data.model_empty_mass ? [['游戏模型空载质量', text(data.model_empty_mass)] as [string, string]] : []),
          ['乘员', data.crew == null ? '—' : `${formatNumber(numeric(data.crew))} 人`],
          [data.sections_source === 'shipCover.cover' ? '船体水密舱（模型）' : '舱段数', text(data.sections)],
          ['前进极速', value('forward_speed')],
          ['倒车极速', value('reverse_speed')],
          ['舰船特性', featureList(data.features)],
        ]}
      />
      {items(data.armour).length > 0 && (
        <>
          <h3>{uiText(data.source === 'datamine' || data.source === 'game+wiki' ? '已核实装甲厚度' : '装甲（前 / 侧 / 后）')}</h3>
          <Rows
            rows={items(data.armour).map((zone): [string, string] => [
              armourParts[text(zone.part)] ?? text(zone.part),
              text(zone.value).replace('(steel)', '（钢）').replace('(wood)', '（木）').replace('(armor)', '（装甲钢）').replace('(aluminum)', '（铝合金）'),
            ])}
          />
        </>
      )}
      {roles.map((role) => {
        const guns = armament.filter((gun) => text(gun.role) === role);
        return (
          <div key={role}>
            <h3>{uiText(armamentRoles[role] ?? text(guns[0].role_name))}</h3>
            <Rows
              rows={guns.map((gun): [string, string] => {
                const reload = object(gun.reload);
                const guidance = object(gun.vertical_guidance);
                return [
                  `${mountName(gun.mount) ? `${mountName(gun.mount)} · ` : ''}${name(gun)} × ${text(gun.per_mount)}`,
                  [
                    gun.ammunition == null
                      ? null
                      : `备弹 ${formatNumber(numeric(gun.ammunition))} 发`,
                    'basic' in reload
                      ? `${bestText('reloadShort')} ${text(reload.aces)} ${text(reload.unit)}`
                      : null,
                    gun.fire_rate == null
                      ? null
                      : `射速 ${formatNumber(numeric(gun.fire_rate))} 发/分`,
                    gun.belt_capacity == null ? null : `弹链 ${text(gun.belt_capacity)} 发`,
                    'minimum' in guidance
                      ? `俯仰 ${text(guidance.minimum)}° / ${text(guidance.maximum)}°`
                      : null,
                    gun.turret_horizontal == null
                      ? null
                      : `水平转速 ${modeValue(gun.turret_horizontal, mode)}`,
                    gun.turret_vertical == null
                      ? null
                      : `垂直转速 ${modeValue(gun.turret_vertical, mode)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ') || '—',
                ];
              })}
            />
          </div>
        );
      })}
      {setups.length > 0 && (
        <>
          <h3>{uiText("附加武器（可选方案）")}</h3>
          <Rows
            rows={setups.map((setup): [string, string] => [
              text(setup.setup).replace(/^Setup (\d+)$/, '方案 $1'),
              items(setup.items)
                .map((item) => {
                  const traits = items(item.characteristics)
                    .map((c) => `${labels[text(c.label)] || text(c.label)} ${characteristicValue(text(c.label), text(c.value), siteLanguage)}`)
                    .join('，');
                  return `${text(item.count)} × ${name(item)}${traits ? `（${traits}）` : ''}`;
                })
                .join('；'),
            ])}
          />
        </>
      )}
    </>
  );
}
function Specifications({ data, mode }: { data: JsonObject; mode: Mode }) {
  const protection = object(data.protection),
    optics = object(data.optics),
    gun = object(data.main_gun);
  const zoom = object(optics.zoom),
    device = object(optics.device),
    resolution = object(optics.resolution);
  const opticalDevice = (who: string) => {
    if (device[who] == null) return '无';
    const name = featureNames[text(device[who])] ?? text(device[who]);
    const size = resolution[who] == null ? '' : text(resolution[who]);
    if (!size) return name;
    const generation = thermalGeneration[size];
    return (
      <span className="optic-device">
        {generation && (
          <span className={`quality-tag ${generation.high ? 'high' : 'low'}`}>
            {uiText(generation.high ? '高清' : '低清')}
          </span>
        )}
        {uiText(name)}（{uiText(generation ? `${generation.name} ` : '')}
        {uiText(size.replace('x', '×'))}）
      </span>
    );
  };
  const basics = Object.entries(data).filter(
    ([key]) =>
      ![
        'vehicle',
        'source_url',
        'fetch_status',
        'protection',
        'optics',
        'main_gun',
        'aps',
        'source',
        'performance_from',
        'performance_from_name',
      ].includes(key),
  );
  return (
    <>
      <p className="detail-note">{uiText(`当前为${modeLabel(mode)}模式。`)}{sentenceGap}{bestText('note')}</p>
      <Rows rows={basics.map(([key, value]) => [key === 'reload' ? bestText('reload') : labels[key] || key, modeValue(value, mode, key)])} />
      {data.protection != null && (
        <>
          <h3>{uiText("防护")}</h3>
          <Rows
            rows={[
              [
                '车体装甲（前 / 侧 / 后）',
                protection.hull == null ? '—' : `${text(protection.hull)} mm`,
              ],
              [
                '炮塔装甲（前 / 侧 / 后）',
                protection.turret == null ? '—' : `${text(protection.turret)} mm`,
              ],
              ['被发现度', protection.visibility == null ? '—' : `${text(protection.visibility)}%`],
              ['乘员', protection.crew == null ? '—' : `${text(protection.crew)} 人`],
              ['装甲特性', featureList(protection.features)],
              ['辅助系统', featureList(protection.support)],
            ]}
          />
        </>
      )}
      {data.aps != null && <ActiveProtection aps={object(data.aps)} />}
      {data.optics != null && (
        <>
          <h3>{uiText("光学")}</h3>
          <Rows
            rows={[
              ['光学特性', featureList(optics.features)],
              ...crewPositions.flatMap(([who, name]): [string, ReactNode][] => [
                [`${name}镜倍率`, zoom[who] == null ? '无' : text(zoom[who])],
                [`${name}光学设备`, opticalDevice(who)],
              ]),
            ]}
          />
        </>
      )}
      {data.main_gun != null && (
        <>
          <h3>{uiText("主武器")}</h3>
          <Rows
            rows={[
              ['名称', text(gun.name)],
              ['稳定器与装填', featureList(gun.features)],
              [
                '载弹量',
                gun.ammunition == null
                  ? '—'
                  : `${text(gun.ammunition)} 发${gun.first_order == null ? '' : `（首轮弹架 ${text(gun.first_order)} 发）`}`,
              ],
            ]}
          />
        </>
      )}
    </>
  );
}
const apsModels: Record<string, string> = {
  trophy_hv: 'Trophy HV（战利品）',
  iron_fist: 'Iron Fist（铁拳）',
  iron_fist_ld: 'Iron Fist LD（铁拳轻型）',
  arena_e: 'Arena-E（竞技场）',
  arena_m: 'Arena-M（竞技场-M）',
  drozd: 'Drozd（鸫）',
  amap_ads: 'AMAP-ADS',
  gl_6: 'GL-6',
  muss: 'MUSS',
};
const apsTargets: Record<string, string> = {
  fpv: 'FPV 无人机',
  lowspeed: '低速弹药',
  mediumspeed: '中速弹药',
  highspeed: '高速弹药',
  all: '来袭弹药',
  shells: '来袭弹药',
};
const apsModuleNames: [RegExp, string][] = [
  [/^LeftModule_?/, '左侧模块'],
  [/^RightModule_?/, '右侧模块'],
  [/^FrontMiddle/, '前中'],
  [/^FrontRight/, '前右'],
  [/^FrontLeft/, '前左'],
  [/^BackCentral/, '后中'],
  [/^BackLeft/, '后左'],
  [/^BackRight/, '后右'],
  [/^Left/, '左侧'],
  [/^Right/, '右侧'],
  [/^IRCM/, '红外干扰器'],
];
function apsModuleName(name: string) {
  for (const [pattern, zh] of apsModuleNames) {
    if (!pattern.test(name)) continue;
    const digits = name.replace(pattern, '');
    if (!/^\d+$/.test(digits)) return digits ? name : zh;
    // Numbered from 0 in the game files except the side rows (Left1…Left5).
    const zeroBased = !/^(Left|Right)\d/.test(name);
    return `${zh} ${Number(digits) + (zeroBased ? 1 : 0)}`;
  }
  return name;
}
const pairOf = (value: Json | undefined) =>
  Array.isArray(value) && value.length === 2 ? (value.map(numeric) as [number, number]) : null;
const signedDegrees = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}°`;
function horizontalArc(value: Json | undefined) {
  const arc = pairOf(value);
  if (!arc) return '—';
  const width = (((arc[1] - arc[0]) % 360) + 360) % 360 || 360;
  return width >= 360
    ? '360°（全向）'
    : `${signedDegrees(arc[0])} ~ ${signedDegrees(arc[1])}（${width}°）`;
}
function verticalArc(value: Json | undefined) {
  const arc = pairOf(value);
  return arc ? `${signedDegrees(arc[0])} ~ ${signedDegrees(arc[1])}` : '—';
}
const speedRange = ([low, high]: [number, number]) =>
  `${formatNumber(low)}–${formatNumber(high)} m/s`;
const seconds = (value: Json | undefined) => {
  if (value == null) return null;
  const n = numeric(value);
  return n < 0.01 ? `${formatNumber(Math.round(n * 1e5) / 100)} ms` : `${formatNumber(n)} s`;
};
function ActiveProtection({ aps }: { aps: JsonObject }) {
  const modules = Array.isArray(aps.modules) ? (aps.modules as JsonObject[]) : [];
  const turret = modules.some((m) => m.mount === 'turret');
  // The same target classes repeat on every module; list each class once.
  const targets = new Map<string, string>();
  for (const m of modules)
    for (const target of (Array.isArray(m.targets) ? m.targets : []) as JsonObject[]) {
      const range = pairOf(target.speed);
      const name = apsTargets[text(target.type)] ?? text(target.type);
      if (range && !targets.has(`${name}${range}`))
        targets.set(`${name}${range}`, `${name} ${speedRange(range)}`);
    }
  const overall = pairOf(aps.targetSpeed);
  const shots = numeric(aps.shotCount ?? 0);
  return (
    <>
      <h3>{uiText("主动防护系统")}</h3>
      <Rows
        rows={[
          ['型号', apsModels[text(aps.model)] ?? text(aps.model)],
          [
            `水平防御角度（${turret ? '炮塔' : '车体'}正前方为 0°，负值向左）`,
            horizontalArc(aps.horizontal),
          ],
          ['垂直防御角度', verticalArc(aps.vertical)],
          [
            '拦截目标速度',
            targets.size ? [...targets.values()].join('；') : overall ? speedRange(overall) : '—',
          ],
          [
            '拦截次数',
            shots > 0
              ? `${shots} 次${modules.length > 1 ? `（${modules.length} 个模块）` : ''}`
              : '软杀伤，干扰来袭导弹，不发射拦截弹',
          ],
          [
            '反应时间 / 再次拦截间隔',
            [seconds(aps.reactionTime), seconds(aps.reloadTime)].map((v) => v ?? '—').join(' / '),
          ],
          ['补充拦截弹', seconds(aps.rearmTime) ?? '—'],
        ]}
      />
      {modules.length > 1 && (
        <>
          <h3>{uiText("拦截模块")}</h3>
          <Rows
            rows={modules.map((m): [string, ReactNode] => [
              `${apsModuleName(text(m.name))}（${m.mount === 'hull' ? '车体' : '炮塔'}）`,
              [
                `水平 ${horizontalArc(m.horizontal)}`,
                `垂直 ${verticalArc(m.vertical)}`,
                numeric(m.shotCount ?? 0) > 0 ? `${numeric(m.shotCount)} 发` : null,
              ]
                .filter(Boolean)
                .join(' · '),
            ])}
          />
        </>
      )}
      <p className="detail-note">{uiText("速度为来袭弹药的飞行速度。")}</p>
    </>
  );
}
function calibres(counts: JsonObject) {
  const tags = (
    [
      ['large', '大口径'],
      ['small', '小口径'],
    ] as const
  ).filter(([key]) => numeric(counts[key]) > 0);
  if (!tags.length) return '无';
  return (
    <span className="optic-device">
      {tags.map(([key, name]) => (
        <span key={key} className="calibre">
          <span className={`quality-tag ${key === 'large' ? 'high' : 'neutral'}`}>{uiText(name)}</span>
          {numeric(counts[key])}{uiText(" 发")}</span>
      ))}
    </span>
  );
}
/** The countermeasure cartridges, shown in the dispenser's card. */
function countermeasureRows(data: JsonObject): [string, ReactNode][] {
  const optional = object(data.optional);
  return [
    ['机载投放器', calibres(object(data.builtin))],
    ...(numeric(optional.large) + numeric(optional.small) > 0 ? ([['可选挂舱 / 挂架', calibres(optional)]] as [string, ReactNode][]) : []),
  ];
}
/** The thermal imagers by station, shown in the night vision (or thermal imager) card. */
function thermalRows(thermals: JsonObject[]): [string, ReactNode][] {
  return thermals.map((entry) => [
    text(entry.label),
    <span className="optic-device">
      <span className={`quality-tag ${entry.quality === 'high' ? 'high' : 'low'}`}>{uiText(entry.quality === 'high' ? '高清' : '低清')}</span>
      {uiText([entry.generation, entry.resolution].filter(Boolean).map(text).join(' · '))}
    </span>,
  ]);
}
function CardRows({ rows, title }: { rows: [string, ReactNode][]; title?: string }) {
  return (
    <span className="equipment-specs">
      {uiText(title && <em>{uiText(title)}</em>)}
      {rows.map(([label, value]) => (
        <span key={label}>
          <small>{uiText(label)}</small>
          <span>{uiText(value)}</span>
        </span>
      ))}
    </span>
  );
}
function Equipment({ data }: { data: JsonObject }) {
  const thermals = items(data.thermal_imaging);
  const ground = data.platform === 'ground';
  let equipment = equipmentCards(items(data.equipment));
  if (!equipment.length && !thermals.length) return <Empty />;
  // Details shown inside a card: the cartridges in the dispenser's, the thermal imagers in the night
  // vision one (user, 2026-11-07), else in a thermal imager card of their own.
  const extra = new Map<string, [string, ReactNode][]>();
  const has = (id: string) => equipment.some((entry) => entry.id === id);
  if (data.countermeasures != null) {
    const id = has('countermeasure-dispenser') ? 'countermeasure-dispenser' : 'countermeasures';
    if (!has(id)) equipment = [...equipment, { id, label: '干扰弹', present: true }];
    extra.set(id, countermeasureRows(object(data.countermeasures)));
  }
  if (thermals.length || ground) {
    const id = has('night-vision') ? 'night-vision' : 'thermal-imager';
    if (!has(id)) equipment = [...equipment, { id, label: '热成像仪', present: thermals.length > 0 }];
    if (thermals.length) extra.set(id, thermalRows(thermals));
  }
  return (
    <>
      <h3>{uiText(ground ? '车载设备' : '机载设备')}</h3>
      <div className="equipment-grid">
        {equipment.map((entry, index) => (
          <div key={text(entry.id) || index} data-equipment-id={text(entry.id)} className={`equipment-item ${entry.present ? 'present' : ''}`}>
            <span>
              {uiText(text(entry.label))}
              {Array.isArray(entry.modes) && entry.modes.length > 0 && (
                <span className="equipment-modes">
                  {entry.modes.map((mode) => (
                    <small key={text(mode)}>{uiText(text(mode))}</small>
                  ))}
                </span>
              )}
              {items(entry.specs).map((spec) => (
                // A warning receiver's bands, ranges and angles, from its game file.
                <CardRows
                  key={text(spec.name) || 'specs'}
                  title={uiText(text(spec.name) && !text(entry.label).includes(text(spec.name)) ? text(spec.name) : undefined)}
                  rows={(Array.isArray(spec.rows) ? spec.rows : []).flatMap((row) => (Array.isArray(row) ? [[text(row[0]), text(row[1])] as [string, ReactNode]] : []))}
                />
              ))}
              {entry.detailLabel || extra.has(text(entry.id)) ? (
                <CardRows title={uiText(entry.detailLabel ? text(entry.detailLabel) : undefined)} rows={extra.get(text(entry.id)) ?? []} />
              ) : null}
            </span>
            <b>
              {uiText(entry.present ? <Check size={17} /> : '无')}
              {entry.present && entry.quantity ? (
                <small>
                  {uiText(text(object(entry.quantity).perSalvo))} / {uiText(text(object(entry.quantity).total))}
                </small>
              ) : null}
            </b>
          </div>
        ))}
      </div>
      {uiText(data.infrared_countermeasures && (
        <p className="detail-note">{uiText("IRCCM 是导弹的抗干扰能力，并不表示能抵抗所有红外对抗设备。")}</p>
      ))}
    </>
  );
}
const weaponRoles: Record<string, string> = {
  main: '主武器',
  secondary: '副武器',
  special: '特殊武器',
  coaxial: '同轴武器',
  machinegun: '机枪',
  commander: '车长武器',
  anti_aircraft: '防空武器',
  additional: '附加武器',
};
function Ammunition({ data, chinese }: { data: JsonObject; chinese: boolean }) {
  const rounds = items(data.ammunition);
  if (data.no_weapons === true)
    return (
      <div className="empty-detail">
        <p>{uiText("该载具本身不携带武器")}</p>
        <span>{uiText("雷达、指挥车等由配套的发射车或其他载具开火。")}</span>
      </div>
    );
  if (!rounds.length) return <Empty />;
  const weapons = items(data.weapons);
  // Older entries (the official wiki's main gun only).
  if (!weapons.length)
    return (
      <>
        <div className="detail-note">
          {uiText(text(data.weapon))} <span>{uiText("穿深单位：mm · 距离单位：m")}</span>
        </div>
        {rounds.map((round, index) => (
          <RoundCard key={index} round={round} open={index === 0} chinese={chinese} />
        ))}
      </>
    );
  return (
    <>
      <div className="detail-note">{uiText("全部 ")}{weapons.length}{uiText(" 件武器及可用弹药 ")}<span>{uiText("穿深单位：mm · 距离单位：m")}</span>
      </div>
      {weapons.map((weapon, index) => {
        const own = rounds.filter((round) => numeric(round.weapon_index) === index);
        const count = numeric(weapon.count);
        return (
          <section className="ammo-weapon" key={index}>
            <h3>
              {uiText(weaponRoles[text(weapon.role)] ?? '武器')} ·{' '}
              {uiText(text(chinese && weapon.name_zh ? weapon.name_zh : weapon.name))}
              {uiText(count > 1 && ` × ${count}`)}
              {weapon.ammunition != null && numeric(weapon.ammunition) > 0 && (
                <small>{uiText("备弹 ")}{uiText(formatNumber(numeric(weapon.ammunition)))}{uiText(" 发")}</small>
              )}
            </h3>
            {own.map((round, roundIndex) => (
              <RoundCard
                key={roundIndex}
                round={round}
                open={index === 0 && roundIndex === 0}
                chinese={chinese}
              />
            ))}
          </section>
        );
      })}
    </>
  );
}
function PenetrationTable({ rows, angles }: { rows: JsonObject[]; angles: string[] }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>{uiText("距离 m")}</th>
            {angles.map((angle) => (
              <th key={angle}>{uiText(angle)}°</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              <th>{uiText(text(row.distance_m))}</th>
              {angles.map((angle) => (
                <td key={angle}>{uiText(text(object(row.by_angle)[angle]))}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function RoundCard({
  round,
  open,
  chinese,
}: {
  round: JsonObject;
  open: boolean;
  chinese: boolean;
}) {
  const beltRounds = items(round.rounds);
  const name = text(chinese && round.name_zh ? round.name_zh : round.name);
  return (
    <details className="round-card" open={open}>
      <summary>
        <b>{uiText(round.belt && (name === 'Default' || name === '默认') ? '默认弹链' : name)}</b>
        <span className="tag">{uiText(text(round.type))}</span>
        <span>{uiText(round.belt ? `弹链 · ${beltRounds.length} 发一组` : text(round.muzzle_velocity))}</span>
      </summary>
      <div className="round-body">
        {beltRounds.length > 0 ? (
          <ol className="belt-rounds" aria-label={uiText("弹链组成（按发射顺序）")}>
            {beltRounds.map((entry, index) => {
              const explosive = items(entry.characteristics).find(
                (c) => text(c.label) === 'TNT equivalent' || text(c.label) === 'Explosive Mass',
              );
              return (
                <li key={index}>
                  <span className="tag">{uiText(text(entry.type))}</span>
                  <b>{uiText(text(chinese && entry.name_zh ? entry.name_zh : entry.name))}</b>
                  <span>
                    {uiText([
                      text(entry.projectile_mass),
                      text(entry.muzzle_velocity),
                      explosive ? `装药 ${text(explosive.value)}` : null,
                    ]
                      .filter((part) => part && part !== '—')
                      .join(' · '))}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <Rows
            rows={[
              ['弹体质量', text(round.projectile_mass)],
              ['初速', text(round.muzzle_velocity)],
              ...items(round.characteristics).map((entry): [string, string] => [
                labels[text(entry.label)] || text(entry.label),
                characteristicValue(text(entry.label), text(entry.value), siteLanguage),
              ]),
              ...(round.fragmentation_penetration_mm != null
                ? [['破片穿深', `${text(round.fragmentation_penetration_mm)} mm`] as [string, string]]
                : []),
            ]}
          />
        )}
        {round.seeker_ranges != null && (
          <p className="detail-note">{uiText("锁定距离为导引头上限，动目标锁定距离为识别基准；实际距离受目标特征、天气和遮挡影响。")}</p>
        )}
        {items(round.penetration_profiles).map((profile, profileIndex) => (
          <div className="penetration" key={profileIndex}>
            <h4>{uiText(penetrationTitles[text(profile.mechanism)] ?? '穿深')}</h4>
            <PenetrationTable
              rows={items(profile.penetration_mm)}
              angles={Array.isArray(profile.angles_deg) ? profile.angles_deg.map(text) : []}
            />
          </div>
        ))}
      </div>
    </details>
  );
}
// Ship guns: every armament group with its shells (or belts of the automatic cannons).
function NavalAmmunition({ data, chinese }: { data: JsonObject; chinese: boolean }) {
  const weapons = items(data.weapons);
  if (!weapons.length) return <Empty />;
  return (
    <>
      <div className="detail-note">{uiText("各武器的可用弹药 ")}<span>{uiText("穿深单位：mm · 距离单位：m")}</span>
      </div>
      {weapons.map((weapon, index) => (
        <section className="naval-weapon" key={index}>
          <h3>
            {uiText(armamentRoles[text(weapon.role)] ?? text(weapon.role_name))} ·{' '}
            {uiText(text(chinese && weapon.weapon_zh ? weapon.weapon_zh : weapon.weapon))}
          </h3>
          {items(weapon.ammunition).map((round, roundIndex) => (
            <RoundCard
              key={roundIndex}
              round={round}
              open={index === 0 && roundIndex === 0}
              chinese={chinese}
            />
          ))}
          {items(weapon.belts).map((belt, beltIndex) => {
            const rows = items(belt.penetration_mm);
            const angles = Object.keys(object(rows[0]?.by_angle));
            return (
              <details className="round-card" key={beltIndex}>
                <summary>
                  <b>
                    {uiText(chinese ? (beltNames[text(belt.name)] ?? text(belt.name)) : text(belt.name))}
                  </b>
                  <span className="tag">{uiText("弹链")}</span>
                  <span>{uiText(text(belt.filling))}</span>
                </summary>
                <div className="round-body">
                  <Rows
                    rows={items(belt.rounds).map((r): [string, string] => [
                      text(r.code),
                      text(chinese && r.name_zh ? r.name_zh : r.name),
                    ])}
                  />
                  {rows.length > 0 && (
                    <div className="penetration">
                      <h4>{uiText("最大穿深")}</h4>
                      <PenetrationTable rows={rows} angles={angles} />
                    </div>
                  )}
                </div>
              </details>
            );
          })}
        </section>
      ))}
    </>
  );
}
// "60 × Countermeasures30 × Large caliber countermeasures": one calibre tag per dispenser in the name.
function dispenserCalibres(entry: JsonObject, calibres: JsonObject) {
  const name = text(entry.name);
  const known = Object.keys(calibres).sort((a, b) => b.length - a.length);
  const tags: { kind: string; count: string }[] = [];
  for (const match of name.matchAll(/(\d+) × ([^×]*?countermeasures(?: \(BOL\))?)/gi)) {
    const label = known.find((key) => match[2].toLowerCase().endsWith(key.toLowerCase()));
    if (label) tags.push({ kind: text(calibres[label]), count: match[1] });
  }
  if (!tags.length) return null;
  return (
    <span className="optic-device">
      {tags.map((tag, index) => (
        <span key={index} className={`quality-tag ${tag.kind === 'large' ? 'high' : 'neutral'}`}>
          {uiText(tag.kind === 'large' ? '大口径' : '小口径')} {uiText(tag.count)}
        </span>
      ))}
    </span>
  );
}
/** Between two sentences: a space, but not in Chinese and Japanese. */
const sentenceGap = /^(?:zh|ja)/.test(siteLanguage) ? '' : ' ';
const weaponLabel = (item: JsonObject, chinese: boolean) =>
  (chinese ? chineseWeapon(text(item.name_zh || item.name)) : text(item.name)).replace(/\s+/g, ' ');
function PresetLoadouts({ data, chinese }: { data: JsonObject; chinese: boolean }) {
  const fixed = items(data.fixed_armament);
  const presets = items(data.presets);
  if (!fixed.length && !presets.length) return <Empty />;
  return (
    <>
      <p className="detail-note">{uiText("该机没有自定义挂载，按游戏数据列出固定武装与可选挂载方案。")}</p>
      <h3>{uiText("固定武装")}</h3>
      {fixed.length ? (
        <Rows
          rows={fixed.map((item) => [
            `${weaponLabel(item, chinese)} × ${text(item.count)}`,
            item.ammo ? `备弹 ${formatNumber(numeric(item.ammo))} 发` : '—',
          ])}
        />
      ) : (
        <p className="muted">{uiText("无固定武装。")}</p>
      )}
      <h3>{uiText("挂载方案")}</h3>
      <Rows
        rows={presets.map((preset) => {
          const guns = items(preset.items).filter((item) => item.kind === 'gun');
          const mod = text(
            (chinese ? preset.required_mod_name_zh : null) ?? preset.required_mod_name ?? preset.required_mod,
          );
          return [
            chinese ? text(preset.name_zh) : text(preset.name),
            [
              ...guns.map((item) => `${weaponLabel(item, chinese)} × ${text(item.count)}`),
              preset.required_mod != null ? `需改装件：${mod}` : '默认',
            ].join(' · '),
          ];
        })}
      />
    </>
  );
}
function Loadouts({ data, chinese }: { data: JsonObject; chinese: boolean }) {
  const [search, setSearch] = useState('');
  const [slot, setSlot] = useState('all');
  const [active, setActive] = useState<{
    weapon: JsonObject;
    anchor: HTMLButtonElement;
    slot?: number;
  } | null>(null);
  function openWeapon(weapon: JsonObject, anchor: HTMLButtonElement, slot?: number) {
    setActive((previous) => (previous?.anchor === anchor ? null : { weapon, anchor, slot }));
  }
  const weapons = items(data.weapons);
  const fixedPreset = data.mounting_type === 'fixed_preset';
  const slots = Array.from({ length: numeric(data.slot_count) }, (_, index) => index + 1);
  const filtered = weapons.filter(
    (entry) =>
      matchesLoadout(entry, search) &&
      (slot === 'all' ||
        (Array.isArray(entry.available_slots) && entry.available_slots.includes(Number(slot)))),
  );
  if (!weapons.length) return <PresetLoadouts data={data} chinese={chinese} />;
  return (
    <>
      <div className="loadout-limits">
        <span>{uiText("最大挂载 ")}<b>{uiText(text(data.maximum_load))}</b>
        </span>
        <span>{uiText("单侧机翼 ")}<b>{uiText(text(data.wing_load_maximum))}</b>
        </span>
        <span>{uiText("最大左右差 ")}<b>{uiText(text(data.maximum_imbalance))}</b>
        </span>
      </div>
      <div className="loadout-filters">
        <label className="search-field">
          <Search size={15} />
          <input
            aria-label={uiText("搜索挂载武器")}
            placeholder={uiText("搜索武器名称…")}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setActive(null);
            }}
          />
        </label>
        <select
          aria-label={uiText("挂点筛选")}
          value={slot}
          onChange={(event) => {
            setSlot(event.target.value);
            setActive(null);
          }}
        >
          <option value="all">
            {uiText(slots.length
              ? `全部 ${slots.length} 个${fixedPreset ? '位置' : '挂点'}`
              : '全部挂载方案')}
          </option>
          {slots.map((slot) => (
            <option key={slot} value={slot}>
              {uiText(fixedPreset ? '发射位置' : '挂点')} {slot}
            </option>
          ))}
        </select>
      </div>
      {fixedPreset && (
        <p className="muted">{uiText("固定挂载方案：编号表示武器发射位置，每个位置装载 1 枚导弹，不能独立混装。")}</p>
      )}
      <div className={`table-scroll loadout-table${fixedPreset ? ' fixed-loadout-table' : ''}`}>
        <table>
          <thead>
            <tr>
              <th>{uiText("挂载武器")}</th>
              <th>{uiText(fixedPreset ? '弹药总重' : '重量')}</th>
              <th>{uiText("投放极速")}</th>
              {slots.map((slot) => (
                <th key={slot}>{slot}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((entry, index) => (
              <tr key={`${text(entry.name)}-${index}`}>
                <th>
                  <button
                    aria-haspopup="dialog"
                    aria-expanded={active?.weapon === entry && active.slot == null}
                    onClick={(event) => openWeapon(entry, event.currentTarget)}
                  >
                    <WeaponIcon url={entry.icon_url} />
                    <span>{uiText(loadoutName(entry, chinese))}</span>
                    {dispenserCalibres(entry, object(data.countermeasure_calibres))}
                  </button>
                </th>
                <td>{uiText(formatLoadoutWeight(text(entry.weight)))}</td>
                <td>{uiText(releaseSpeedLabel(entry))}</td>
                {slots.map((slot) => (
                  <td key={slot}>
                    {uiText(Array.isArray(entry.available_slots) &&
                    entry.available_slots.includes(slot) ? (
                      <button
                        className="compatible"
                        aria-label={uiText(`${loadoutName(entry, chinese)} ${fixedPreset ? '发射位置' : '挂点'} ${slot} 参数`)}
                        aria-haspopup="dialog"
                        aria-expanded={active?.weapon === entry && active.slot === slot}
                        onClick={(event) => openWeapon(entry, event.currentTarget, slot)}
                      >
                        <WeaponIcon url={entry.icon_url} />
                      </button>
                    ) : (
                      '·'
                    ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="detail-note">{uiText("速度上限按马赫数显示；“—”表示数据未明确记录。")}</p>
      {!filtered.length && <p className="muted">{uiText("没有匹配的挂载武器。")}</p>}
      {active && (
        <DetailPopover
          className="weapon-detail-popover"
          anchor={active.anchor}
          title={uiText(loadoutName(active.weapon, chinese))}
          label={uiText(`${loadoutName(active.weapon, chinese)} 挂载详情`)}
          closeLabel="关闭挂载详情"
          icon={<WeaponIcon key={text(active.weapon.icon_url)} url={active.weapon.icon_url} />}
          onClose={() => setActive(null)}
        >
          <Rows
            rows={[
              ...(active.slot != null
                ? [
                    [fixedPreset ? '当前发射位置' : '当前挂点', String(active.slot)] as [
                      string,
                      string,
                    ],
                  ]
                : []),
              [fixedPreset ? '弹药总重' : '挂载重量', formatLoadoutWeight(text(active.weapon.weight))],
              [fixedPreset ? '发射位置' : '可用挂点', text(active.weapon.available_slots)],
              ['投放极速', releaseSpeedDetails(active.weapon, active.slot)],
              ...(fixedPreset && active.slot != null
                ? [
                    [
                      '该位置弹药数',
                      text(object(active.weapon.slot_ammunition_count)[String(active.slot)]),
                    ] as [string, string],
                  ]
                : []),
              ...visibleLoadoutParameters(items(active.weapon.parameters)).map((entry): [string, string] => [
                labels[text(entry.label)] || text(entry.label),
                formatLoadoutParameter(text(entry.label), text(entry.value)),
              ]),
            ]}
          />
          {Object.keys(releaseMachBySlot(active.weapon)).length > 0 && (
            <p className="detail-note">{uiText("投放速度限制按马赫数显示；换算为公里/小时会随飞行高度和温度变化。")}</p>
          )}
          {active.weapon.man_in_the_loop === true && (
            <p className="detail-note">{uiText("人在回路：投放后可切换到弹体视角，通过数据链手动选择或修正目标。")}</p>
          )}
          {active.weapon.seeker_ranges != null && (
            <p className="detail-note">{uiText("锁定距离为导引头上限，动目标锁定距离为识别基准；实际距离受目标特征、天气和遮挡影响。")}</p>
          )}
          {!items(active.weapon.parameters).length && (
            <p className="detail-note">{uiText("暂无其他武器参数")}</p>
          )}
          {active.weapon.battle_zone_damage != null && (
            <p className="detail-note">{uiText("战区伤害：")}{uiText(text(active.weapon.battle_zone_damage))}</p>
          )}
        </DetailPopover>
      )}
    </>
  );
}
function WeaponIcon({ url }: { url: Json | undefined }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="weapon-icon" aria-hidden="true">
      {typeof url === 'string' && url && !failed ? (
        <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        <Crosshair size={20} />
      )}
    </span>
  );
}
function ModIcon({ url }: { url: Json | undefined }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="mod-icon" aria-hidden="true">
      {typeof url === 'string' && url && !failed ? (
        <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        <Wrench size={24} />
      )}
    </span>
  );
}
interface ModPopoverProps {
  vehicle: Vehicle;
  mod: JsonObject;
  name: string;
  anchor: HTMLButtonElement;
  allUnlocked: boolean;
  chosen: boolean;
  autoIncluded: boolean;
  tierRequirement: string;
  prerequisites: string[];
  ratingRows: [string, string][];
  onClose: () => void;
}
interface DetailPopoverProps {
  anchor: HTMLButtonElement;
  className: string;
  title: string;
  subtitle?: string;
  label: string;
  closeLabel: string;
  icon: ReactNode;
  children: ReactNode;
  onClose: () => void;
}
function DetailPopover({
  anchor,
  className,
  title,
  subtitle,
  label,
  closeLabel,
  icon,
  children,
  onClose,
}: DetailPopoverProps) {
  const panel = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    if (!element.matches(':popover-open')) element.showPopover();
    const update = () => {
      const rect = anchor.getBoundingClientRect();
      const hosts = [anchor.closest('.detail-content'), anchor.closest('.table-scroll')];
      if (
        !anchor.isConnected ||
        hosts.some((host) => {
          if (!host) return false;
          const bounds = host.getBoundingClientRect();
          return (
            rect.bottom < bounds.top ||
            rect.top > bounds.bottom ||
            rect.right < bounds.left ||
            rect.left > bounds.right
          );
        })
      ) {
        element.hidePopover();
        return;
      }
      const bounds = element.getBoundingClientRect();
      const below = innerHeight - rect.bottom;
      const top =
        below < bounds.height + 8 && rect.top > below
          ? rect.top - bounds.height - 8
          : rect.bottom + 8;
      const next = {
        left: Math.max(8, Math.min(rect.left, innerWidth - bounds.width - 8)),
        top: Math.max(8, Math.min(top, innerHeight - bounds.height - 8)),
      };
      setPosition((previous) =>
        previous.left === next.left && previous.top === next.top ? previous : next,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [anchor]);
  return (
    <div
      ref={panel}
      popover="auto"
      className={`detail-popover ${className}`}
      role="dialog"
      aria-label={uiText(label)}
      style={position}
      onToggle={(event) => {
        if ((event.nativeEvent as ToggleEvent).newState === 'closed') {
          onClose();
          if (anchor.isConnected) anchor.focus({ preventScroll: true });
        }
      }}
    >
      <header>
        {uiText(icon)}
        <div>
          <h3>{uiText(title)}</h3>
          {uiText(subtitle && <small>{uiText(subtitle)}</small>)}
        </div>
        <button aria-label={uiText(closeLabel)} onClick={() => panel.current?.hidePopover()}>
          <X size={16} />
        </button>
      </header>
      {uiText(children)}
    </div>
  );
}
function ModPopover({
  vehicle,
  mod,
  name,
  anchor,
  allUnlocked,
  chosen,
  autoIncluded,
  tierRequirement,
  prerequisites,
  ratingRows,
  onClose,
}: ModPopoverProps) {
  const description =
    typeof mod.description === 'string' ? mod.description : modDescriptions[text(mod.name)];
  const tier = ['', 'I', 'II', 'III', 'IV', 'V'][numeric(mod.tier)] || text(mod.tier);
  const ammunitionRows = modificationAmmunitionRows(mod.ammunition);
  const storeRows = modificationStoreRows(mod.stores);
  const sale = modSale(vehicle, numeric(mod.purchase_sl));
  return (
    <DetailPopover
      anchor={anchor}
      className="mod-detail-popover"
      title={uiText(name)}
      label={uiText(`${name} 改装件详情`)}
      closeLabel="关闭改装件详情"
      icon={<ModIcon url={mod.icon_url} />}
      onClose={onClose}
    >
      {uiText(description && <p className="mod-description">{uiText(description)}</p>)}
      {storeRows.length > 0 && <section aria-label={uiText("可用挂载")}><h4>{uiText("可用挂载")}</h4><Rows rows={storeRows}/></section>}
      {ammunitionRows.length > 0 && <section aria-label={uiText("使用弹药")}><h4>{uiText("使用弹药")}</h4><Rows rows={ammunitionRows}/></section>}
      <Rows
        rows={[
          ['等级', tier],
          ...ratingRows,
          ...(allUnlocked
            ? ([['解锁状态', '已解锁']] as [string, string][])
            : ([
                ['计划状态', chosen ? '已选为目标' : autoIncluded ? '自动补齐' : '未选择'],
                ['本层解锁', tierRequirement],
              ] as [string, string][])),
          ...(!allUnlocked && prerequisites.length
            ? [['前置改装件', prerequisites.join(' / ')] as [string, string]]
            : []),
          [
            '研发点',
            allUnlocked
              ? <Cost kind="rp" value={0} />
              : mod.research_rp == null
                ? text(mod.research_display)
                : <Cost kind="rp" value={numeric(mod.research_rp)} />,
          ] as [string, ReactNode],
          [
            '购买费用',
            allUnlocked
              ? <Cost kind="sl" value={0} />
              : sale
                ? <SilverSale sale={sale} />
                : mod.purchase_sl == null
                  ? text(mod.purchase_display)
                  : <Cost kind="sl" value={numeric(mod.purchase_sl)} />,
          ] as [string, ReactNode],
          ...(!allUnlocked && mod.ge_cost != null
            ? [['金鹰替代费用', <GoldenEagles value={numeric(mod.ge_cost)} />] as [string, ReactNode]]
            : []),
        ]}
      />
      {ratingRows.length > 0 && <p className="detail-note">{uiText("选择以上或更高的权重档位后才可装用此改装件。多项同时装用按所需的最高档位，不累加；仅研发解锁不会强制提高权重。")}</p>}
      {autoIncluded && <p className="detail-note">{uiText("已作为前置配件或层级解锁条件自动加入计划。")}</p>}
    </DetailPopover>
  );
}
function Modifications({
  data,
  dictionary,
  allUnlocked,
  vehicle,
  mode,
  type,
}: {
  data: JsonObject;
  dictionary: ModNames | null;
  allUnlocked: boolean;
  vehicle: Vehicle;
  mode: Mode;
  type: VehicleType;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const hasDynamicRating = !!vehicle.dynamic_battle_rating;
  const modRating = (mod: JsonObject) => modificationBattleRating(vehicle, text(mod.mod_id), mode);
  const [targets, setTargets] = useState(new Set<string>());
  const [active, setActive] = useState<{ mod: JsonObject; anchor: HTMLButtonElement } | null>(null);
  const touchDetails = useTouchDetails<JsonObject>((mod, anchor) => setActive({ mod, anchor }));
  const categories = items(data.categories);
  let columnCount = 0;
  const positionedMods = categories.flatMap((category) => {
    const entries = items(category.mods);
    if (!entries.length) return [];
    const offset = columnCount;
    columnCount += Math.max(...entries.map((mod) => numeric(mod.column)), 1);
    return entries.map((mod) => ({ mod, column: offset + Math.max(numeric(mod.column), 1) }));
  });
  const mods = positionedMods.map(({ mod }) => mod);
  if (!mods.length) return <Empty />;
  const requirements = object(data.tier_requirements) as TierRequirements;
  const planMods = mods.map((mod) => ({
    id: text(mod.mod_id),
    tier: numeric(mod.tier),
    researchRp: numeric(mod.research_rp),
    prerequisites: Array.isArray(mod.requirement_ids) ? mod.requirement_ids.map(text) : [],
  }));
  const maxTier = Math.max(...mods.map((mod) => numeric(mod.tier)), 1);
  const plan = allUnlocked
    ? {
        selected: new Set(mods.map((mod) => text(mod.mod_id))),
        extraCount: 0,
        tiers: Array.from({ length: maxTier }, (_, index) => ({
          tier: index + 1,
          required: 0,
          count: 0,
          unlocked: true,
          nextUnlocked: true,
        })),
      }
    : planModifications(planMods, targets, requirements);
  const chosen = plan.selected;
  const toggleTarget = (mod: JsonObject) => {
    if (allUnlocked) return;
    setTargets((previous) => {
      const next = new Set(previous);
      const id = text(mod.mod_id);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const rp = allUnlocked
    ? 0
    : mods
        .filter((mod) => chosen.has(text(mod.mod_id)))
        .reduce((sum, mod) => sum + numeric(mod.research_rp), 0);
  const prices = allUnlocked ? [] : mods.filter((mod) => chosen.has(text(mod.mod_id))).map((mod) => numeric(mod.purchase_sl));
  const fullSl = prices.reduce((sum, price) => sum + price, 0);
  const sl = prices.reduce((sum, price) => sum + (modSale(vehicle, price)?.now ?? price), 0);
  const translated = (mod: JsonObject) => {
    const name = modificationName(mod);
    // Other languages have the game's names by id or English name; without one the English name stays.
    if (siteLanguage !== 'zh') return dictionary?.ids?.[text(mod.mod_id)] || dictionary?.mods[name] || name;
    // Modifications taken from the game files carry the game's own Chinese name.
    if (typeof mod.name_zh === 'string' && /\p{Script=Han}/u.test(mod.name_zh)) return mod.name_zh;
    const fromDictionary = dictionary?.mods[name] || dictionary?.mods[text(mod.mod_id)];
    if (fromDictionary) return fromDictionary;
    return chineseModification(name);
  };
  const byId = new Map(mods.map((mod) => [text(mod.mod_id), mod]));
  const requiredMods = (mod: JsonObject) =>
    (Array.isArray(mod.requirement_ids) ? mod.requirement_ids : [])
      .map((id) => byId.get(text(id)))
      .filter((entry): entry is JsonObject => !!entry);
  const connections = allUnlocked
    ? []
    : mods.flatMap((mod) =>
        requiredMods(mod).map((required) => ({
          from: text(required.mod_id),
          to: text(mod.mod_id),
          label: `${translated(required)} → ${translated(mod)}`,
        })),
      );
  const roman = ['', 'I', 'II', 'III', 'IV'];
  const tierRequirement = (mod: JsonObject) => {
    const tier = numeric(mod.tier);
    if (tier <= 1) return '首层可直接研发';
    const previous = plan.tiers[tier - 2];
    return `第 ${roman[tier - 1]} 层需 ${previous.required} 项，计划已选 ${previous.count} 项`;
  };
  return (
    <>
      <div className="detail-note">{uiText("全部配件 ")}{mods.length}{uiText(" 项 · ")}{uiText(allUnlocked ? '全部已解锁' : `已选择 ${chosen.size} 项`)}{' '}
        <em className="mod-order-note">
          {uiText(connections.length > 0 && '箭头表示前置研发顺序')}
          <span className="mobile-hint">{uiText(" · 长按配件查看详情")}</span>
        </em>
        <span>{uiText(allUnlocked ? '右键查看详情' : '左键选择 / 取消 · 右键查看详情')}</span>
      </div>
      <div className="mod-scroll">
        <div
          className="mod-grid"
          ref={grid}
          aria-label={uiText("改装件网格")}
          style={{
            gridTemplateColumns: `92px repeat(${columnCount}, minmax(118px, 1fr))`,
            gridTemplateRows: `repeat(${maxTier}, ${hasDynamicRating ? 60 : 46}px)`,
            minWidth: 92 + columnCount * 118 + columnCount * 9 + 26,
          }}
        >
          {plan.tiers.map((tier) => (
            <div
              key={tier.tier}
              className={`mod-tier-progress ${tier.nextUnlocked ? 'ready' : ''}`}
              style={{ gridColumn: 1, gridRow: tier.tier }}
            >
              <b>{uiText("等级 ")}{uiText(roman[tier.tier])}</b>
              {allUnlocked ? (
                <span>
                  <Check size={10} />{uiText("全部已解锁")}</span>
              ) : tier.tier < maxTier ? (
                <>
                  <small>{uiText("解锁 ")}{uiText(roman[tier.tier + 1])}{uiText(" 需 ")}{tier.required}{uiText(" 项")}</small>
                  <span>
                    {tier.nextUnlocked ? <Check size={10} /> : <LockKeyhole size={10} />}{uiText("计划")}{' '}
                    {tier.count} / {tier.required}
                  </span>
                </>
              ) : (
                <small>{uiText("末层 · 计划 ")}{tier.count}{uiText(" 项")}</small>
              )}
            </div>
          ))}
          {positionedMods.map(({ mod, column }) => (
            <button
              key={text(mod.mod_id)}
              data-mod-id={text(mod.mod_id)}
              {...touchDetails(mod)}
              aria-label={
                uiText(allUnlocked
                  ? `查看 ${translated(mod)} 改装件详情`
                  : `选择 ${translated(mod)} 改装件`)
              }
              aria-pressed={allUnlocked ? undefined : targets.has(text(mod.mod_id))}
              title={
                uiText(allUnlocked
                  ? '金币载具配件已解锁，右键查看详情'
                  : chosen.has(text(mod.mod_id)) && !targets.has(text(mod.mod_id))
                    ? '已自动补齐，左键设为计划目标；右键查看详情'
                    : '左键选择或取消；右键查看详情')
              }
              aria-haspopup="dialog"
              aria-expanded={active?.mod === mod}
              className={`${allUnlocked ? 'unlocked' : chosen.has(text(mod.mod_id)) ? 'chosen' : ''} ${active?.mod === mod ? 'active' : ''} ${plan.tiers[numeric(mod.tier) - 1]?.unlocked ? '' : 'tier-locked'}`}
              style={{
                gridColumn: column + 1,
                gridRow: Math.max(numeric(mod.tier), 1),
              }}
              onClick={() => {
                setActive(null);
                toggleTarget(mod);
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                setActive({ mod, anchor: event.currentTarget });
              }}
              onKeyDown={(event) => {
                if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
                  event.preventDefault();
                  setActive({ mod, anchor: event.currentTarget });
                }
              }}
            >
              <ModIcon url={mod.icon_url} />
              <span className="mod-caption">
                <b>{uiText(translated(mod))}</b>
                {uiText(modRating(mod) && <small className="mod-br-badge" title={uiText(`${modeLabel(mode)}：装用此改装件所需的最低权重`)}>{uiText("需 BR ")}{uiText(modRating(mod))}</small>)}
              </span>
              {chosen.has(text(mod.mod_id)) && <Check size={12} className="mod-chosen-mark" />}
            </button>
          ))}
          <ModConnections grid={grid} connections={connections} />
        </div>
      </div>
      <section className="mod-resource-summary" aria-label={uiText("改装件所需资源")} aria-live="polite">
        <div>
          <b>{uiText("所需资源")}</b>
          {allUnlocked ? (
            <p>{uiText("金币载具全部改装件已解锁，无需研发或购买。")}</p>
          ) : plan.extraCount > 0 ? (
            <p className="mod-plan-note">{uiText("目标 ")}{targets.size}{uiText(" 项 · 自动补齐 ")}{plan.extraCount}{uiText(" 项（前置关系及层级解锁）")}</p>
          ) : (
            <p>
              {uiText(targets.size
                ? `已选择 ${targets.size} 项目标配件`
                : '左键选择配件，在此查看资源合计')}
            </p>
          )}
        </div>
        <div className="mod-resource-totals">
          <span>{uiText("研发点 ")}<strong><Cost kind="rp" value={rp} /></strong>
          </span>
          <span>{uiText("购买银狮 ")}<strong><Cost kind="sl" value={sl} sale={sl < fullSl ? { percent: 0, end: 0, now: sl, full: fullSl } : null} /></strong>
          </span>
        </div>
      </section>
      {active && (
        <ModPopover
          vehicle={vehicle}
          mod={active.mod}
          name={translated(active.mod)}
          anchor={active.anchor}
          allUnlocked={allUnlocked}
          chosen={targets.has(text(active.mod.mod_id))}
          autoIncluded={
            !allUnlocked &&
            chosen.has(text(active.mod.mod_id)) &&
            !targets.has(text(active.mod.mod_id))
          }
          tierRequirement={tierRequirement(active.mod)}
          prerequisites={requiredMods(active.mod).map(translated)}
          ratingRows={availableModes(type).flatMap(({ code, label }) => {
            const rating = modificationBattleRating(vehicle, text(active.mod.mod_id), code);
            return rating ? [[`所需权重 · ${label}`, `BR ${rating}`] as [string, string]] : [];
          })}
          onClose={() => setActive(null)}
        />
      )}
    </>
  );
}
function Empty({ development = false }: { development?: boolean }) {
  return (
    <div className="empty-detail">
      {development ? (
        <>
          <p>{uiText("该载具尚未在正式服上线")}</p>
          <span>{uiText("这类资料会在载具正式上线、游戏文件定型后补充。")}</span>
        </>
      ) : (
        <>
          <p>{uiText("该载具暂无这类资料")}</p>
          <span>{uiText("可以打开 Wiki 查看原始信息。")}</span>
        </>
      )}
    </div>
  );
}

interface Props {
  vehicle: Vehicle;
  country: string;
  type: VehicleType;
  mode: Mode;
  chinese: boolean;
  names: NameIndex | null;
  onClose: () => void;
  onPlan: () => void;
}
export default function VehicleDetails({
  vehicle,
  country,
  type,
  mode,
  chinese,
  names,
  onClose,
  onPlan,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const naval = isNaval(type);
  const tabs = allTabs.filter((item) =>
    naval
      ? item.id !== 'loadouts' && item.id !== 'equipment'
      : type === 'ground'
        ? item.id !== 'loadouts'
        : item.id !== 'ammunition',
  );
  const [tab, setTab] = useState<DetailTab>('basic');
  const [data, setData] = useState<JsonObject | null>(null);
  const [dictionary, setDictionary] = useState<ModNames | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [copied, setCopied] = useState('');
  useEffect(() => {
    const current = dialog.current;
    current?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      current?.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  useEffect(() => {
    let alive = true;
    setData(null);
    setError('');
    setLoading(tab !== 'basic');
    if (tab !== 'basic') {
      Promise.all([
        loadDetail(country, type, vehicle, tab),
        tab === 'modifications' ? loadModNames() : Promise.resolve(null),
      ])
        .then(([detail, translations]) => {
          if (alive) {
            setData(detail);
            if (translations) setDictionary(translations);
            setLoading(false);
          }
        })
        .catch((error) => {
          if (alive) {
            setError(error.message);
            setLoading(false);
          }
        });
    }
    return () => {
      alive = false;
    };
  }, [country, type, vehicle, tab, retry]);
  const name = vehicleName(vehicle, names, chinese);
  const classification = vehicleClassName(vehicle, chinese);
  const classIcon = classification ? vehicleClassIcon(vehicle) : null;
  async function copyId() {
    try {
      await navigator.clipboard.writeText(vehicle.unit_id);
      setCopied('已复制');
    } catch {
      setCopied('复制失败，请手动复制下方 ID');
    }
  }
  const chineseName = names?.vehicles[vehicle.unit_id] || vehicle.vehicle;
  const basicRows: [string, ReactNode][] = [
    // Pages in other languages show their own name above and the English one here, never the Chinese one.
    ...(chineseSite ? [['中文名称', chineseName] as [string, ReactNode]] : []),
    ['英文名称', <span lang="en">{vehicle.vehicle_en ?? vehicle.vehicle}</span>],
    ['载具 ID', vehicle.unit_id],
    ['等级', vehicle.rank],
    ['街机权重 AB', battleRatingLabel(vehicle, 'ab')],
    ['历史权重 RB', battleRatingLabel(vehicle, 'rb')],
    ...(naval
      ? ([['舰种', navalRoles[vehicle.role ?? ''] ?? vehicle.role ?? '—']] as [string, string][])
      : ([['全真权重 SB', battleRatingLabel(vehicle, 'sb')]] as [string, string][])),
    ...(type === 'aviation'
      ? ([
          ['历史（陆战）权重 TRB', battleRatingLabel(vehicle, 'trb')],
          ['全真（陆战）权重 TSB', battleRatingLabel(vehicle, 'tsb')],
        ] as [string, string][])
      : []),
    [
      '研发点',
      vehicle.research_rp == null
        ? '—'
        : vehicle.research_rp === 0
          ? '免费'
          : <Cost kind="rp" value={vehicle.research_rp} />,
    ],
    [
      '购买费用',
      <PurchasePrice vehicle={vehicle} />,
    ],
    [
      '前置载具',
      (chinese && vehicle.requirement_id
        ? names?.vehicles[vehicle.requirement_id] || names?.groups[vehicle.requirement_id]
        : null) ||
        (vehicle.requirement_id && names?.english?.[vehicle.requirement_id]) ||
        vehicle.requirement_name ||
        '无',
    ],
  ];
  return (
    <dialog
      ref={dialog}
      className="vehicle-dialog"
      aria-labelledby="vehicle-dialog-title"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-inner">
        <header className="dialog-header">
          <div className="detail-hero-art">
            {uiText(vehicle.image_url && (
              <img
                src={vehicle.image_url}
                alt=""
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                }}
              />
            ))}
          </div>
          <div className="detail-heading">
            <div className="eyebrow">{uiText("载具档案 ")}<span>/</span>{uiText(" 等级 ")}{uiText(vehicle.rank)}
            </div>
            <h2 id="vehicle-dialog-title">{uiText(name)}</h2>
            <p className="detail-meta">
              <span className="detail-english-name">{uiText(vehicle.vehicle)}</span>
              <span>
                {uiText(mode.toUpperCase())} {uiText(battleRatingLabel(vehicle, mode))}
              </span>
              {uiText(classification && (
                <span className="vehicle-class-badge" title={uiText(classification)} aria-label={uiText(`载具类型：${classification}`)}>
                  {classIcon && <VehicleClassIcon icon={classIcon} color={vehicle.classification?.color} />}
                  <span className="vehicle-class-label">{uiText(classification)}</span>
                </span>
              ))}
              {vehicle.in_development && (
                <span className="development-badge" title={uiText("游戏文件里已有、正式服尚未上线的载具")}>{uiText("未上线")}</span>
              )}
            </p>
          </div>
          <button className="dialog-close" aria-label={uiText("关闭载具详情")} onClick={onClose}>
            <X size={21} />
          </button>
        </header>
        <div className="detail-tabs" role="tablist" aria-label={uiText("载具资料类别")}>
          {tabs.map((item) => (
            <button
              role="tab"
              id={`tab-${item.id}`}
              aria-controls="detail-tab-panel"
              aria-selected={tab === item.id}
              tabIndex={tab === item.id ? 0 : -1}
              key={item.id}
              className={tab === item.id ? 'active' : ''}
              onClick={() => setTab(item.id)}
              onKeyDown={(event) => {
                if (
                  event.key === 'ArrowLeft' ||
                  event.key === 'ArrowRight' ||
                  event.key === 'Home' ||
                  event.key === 'End'
                ) {
                  event.preventDefault();
                  const index = tabs.findIndex((entry) => entry.id === item.id);
                  const next =
                    event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? tabs.length - 1
                        : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) %
                          tabs.length;
                  setTab(tabs[next].id);
                  document.getElementById(`tab-${tabs[next].id}`)?.focus();
                }
              }}
            >
              {uiText(item.label)}
            </button>
          ))}
        </div>
        <div
          className="detail-content"
          key={tab}
          id="detail-tab-panel"
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
          aria-busy={loading}
        >
          {loading ? (
            <div className="empty-detail">
              <span className="spinner" />
              <p>{uiText("正在读取资料…")}</p>
            </div>
          ) : error ? (
            <div role="alert" className="empty-detail">
              <p>{uiText(error)}</p>
              <button onClick={() => setRetry((value) => value + 1)}>{uiText("重试")}</button>
            </div>
          ) : tab === 'basic' ? (
            <>
              {vehicle.in_development && (
                <p className="development-note">{uiText("该载具来自开发服的游戏文件，尚未在正式服上线；上线前数值可能调整，部分资料会在上线后补充。")}</p>
              )}
              <Rows rows={basicRows} />
            </>
          ) : tab === 'loadouts' ? (
            <CustomLoadoutPanel key={vehicle.unit_id} unitId={vehicle.unit_id} chinese={chinese}>
              {data ? <Loadouts data={data} chinese={chinese} /> : <Empty development={!!vehicle.in_development} />}
            </CustomLoadoutPanel>
          ) : !data ? (
            <Empty development={!!vehicle.in_development} />
          ) : tab === 'equipment' ? (
            <Equipment data={data} />
          ) : tab === 'specifications' ? (
            data.aircraft ? (
              <AircraftSpecifications data={data} mode={mode} chinese={chinese} />
            ) : data.naval ? (
              <NavalSpecifications data={data} mode={mode} chinese={chinese} />
            ) : (
              <Specifications data={data} mode={mode} />
            )
          ) : tab === 'ammunition' ? (
            data.naval ? (
              <NavalAmmunition data={data} chinese={chinese} />
            ) : (
              <Ammunition data={data} chinese={chinese} />
            )
          ) : (
            <Modifications
              data={data}
              dictionary={dictionary}
              allUnlocked={vehicle.premium_kind === 'premium'}
              vehicle={vehicle}
              mode={mode}
              type={type}
            />
          )}
          {tab === 'equipment' && type === 'aviation' && (
            <AircraftRadarDetails key={vehicle.unit_id} unitId={vehicle.unit_id} />
          )}
        </div>
        <footer className="dialog-footer">
          <div className="detail-links">
            <button onClick={copyId}>
              <Copy size={15} />
              {uiText(copied || '复制 ID')}
            </button>
            {uiText(vehicle.url && (
              <a href={vehicle.url} target="_blank" rel="noopener noreferrer">
                War Thunder Wiki <ExternalLink size={14} />
              </a>
            ))}
          </div>
          {canResearch(vehicle) && (
            <button className="primary-button" onClick={onPlan}>
              <Route size={16} />{uiText("选择最快研发路径")}</button>
          )}
        </footer>
      </div>
    </dialog>
  );
}
