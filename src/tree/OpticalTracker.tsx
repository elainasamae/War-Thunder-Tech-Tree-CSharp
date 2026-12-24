import type { ReactNode } from 'react';
import { uiText } from '../shared/site-language';
import tracker from './irTrackerTgp.json';
import catalog from './esmSensors.json';

type Esm = {
  name: string; bands: string | null; range: number | null; maximum: number | null;
  scales: number[]; targetLimit: number | null; targets: string[]; ranging: boolean | null; iff: boolean | null;
  scans: { key: string; horizontal: number[]; vertical: number[]; period: number | null }[];
};
type Sensor = { sensorPath: string; trackingTargetsMax: number | null; configurations?: string[]; esm?: Esm };
const byPath: Record<string, Esm> = catalog.sensors;
const targets: Record<string,string> = {aircraft:'飞机',groundVehicles:'地面载具',ships:'舰船'};
const scanLabels: Record<string,string> = {searchWide:'宽域搜索',searchNarrow:'窄域搜索',search:'搜索'};

export function splitEsm<T extends Sensor>(sensors: T[]) {
  const cards = new Map<string, { data: Esm; configs: Set<string> }>();
  const remaining = sensors.filter(sensor => {
    const data = sensor.esm ?? byPath[sensor.sensorPath];
    if (!data) return true;
    const item = cards.get(sensor.sensorPath) ?? { data, configs: new Set<string>() };
    for (const c of sensor.configurations ?? []) item.configs.add(c);
    cards.set(sensor.sensorPath, item);
    return false;
  });
  return { cards, remaining };
}

const km = (m: number | null) => m == null ? uiText('未配置') : uiText(`${m / 1000} km`);
const angle = (limits: number[]) => limits.map(n => `${Number(n.toFixed(2))}°`).join(' ～ ');
const flag = (v: boolean | null) => uiText(v == null ? '未配置' : v ? '支持' : '不支持');

function EsmCard({ data, configs, path }: { data: Esm; configs: Set<string>; path: string }) {
  const name = path.endsWith('/su_spo_150_esm.blkx') ? 'L-150（SPO-150）' : data.name;
  const conditional = configs.size > 0 && [...configs].every(c => c.startsWith('WeaponSlots/'));
  const rows: [string, string][] = [
    ['接收频段', data.bands ?? uiText('未配置')],
    ['目标记录上限', data.targetLimit == null ? uiText('未配置') : String(data.targetLimit)],
    ['可截获的雷达来源', data.targets.map(t => uiText(targets[t] ?? t)).join(' / ')],
    ['测距功能', flag(data.ranging)], ['敌我识别', flag(data.iff)],
    ...data.scans.map((scan): [string, string] => [
      scanLabels[scan.key] ?? scan.key,
      [uiText('水平') + ' ' + angle(scan.horizontal), uiText('垂直') + ' ' + angle(scan.vertical),
        scan.period == null ? '' : uiText('周期') + ' ' + Number(scan.period.toFixed(3)) + ' s'].filter(Boolean).join(' · '),
    ]),
  ];
  return <article className="aircraft-radar-card" data-esm-path={path}>
    <header><h4>{name}</h4>{conditional && <small>{uiText('需对应挂载')}</small>}</header>
    <div className="radar-overview">
      <div><span>{uiText('标称接收距离')}</span><strong>{km(data.range)}</strong></div>
      <div><span>{uiText('最大接收距离')}</span><strong>{km(data.maximum)}</strong></div>
      <div><span>{uiText('显示量程')}</span><strong>{data.scales.map(km).join(' / ') || uiText('未配置')}</strong></div>
    </div>
    <dl className="radar-detail-rows">
      {rows.map(([label,value]) => <div key={label}><dt>{uiText(label)}</dt><dd>{uiText(value)}</dd></div>)}
    </dl>
  </article>;
}

export function splitOptics<T extends Sensor>(sensors: T[]) {
  const optical = sensors.find(s => s.sensorPath === tracker.sensorPath);
  return { optical, radars: optical ? sensors.filter(s => s.sensorPath !== tracker.sensorPath) : sensors };
}

export default function SensorSections<T extends Sensor>({ sensors, renderRadars }: {
  sensors: T[];
  renderRadars: (radars: T[]) => ReactNode;
}) {
  const { cards, remaining } = splitEsm(sensors);
  const { optical, radars } = splitOptics(remaining);
  return <>
    {radars.length > 0 && renderRadars(radars)}
    {cards.size > 0 && <section className="aircraft-radar-details esm-details" aria-label={uiText('电子支援系统（ESM）')}>
      <h3>{uiText('电子支援系统（ESM）')}</h3>
      <p className="radar-explainer">{uiText('被动截获目标发出的雷达信号。显示量程是屏幕刻度，实际接收距离取决于信号强度。')}</p>
      {[...cards].map(([path, item]) => <EsmCard key={path} path={path} {...item} />)}
    </section>}
    {optical && <OpticalCard optical={optical} />}
  </>;
}

function OpticalCard({ optical }: { optical: Sensor }) {
  const overview = [
    ['标称探测距离', `${tracker.rangeM / 1000} km`],
    ['最大探测距离', `${tracker.rangeMaxM / 1000} km`],
    ['锁定周期', `${tracker.lockPeriodS} s`],
  ];
  const rows = [
    ['探测方式', '被动红外'],
    ['跟踪目标', ['飞机', '地面载具'].map(name => uiText(name)).join(' / ')],
    ['测距功能', tracker.rangeFinder ? '支持' : '不支持'],
    ['最小测距距离', `${tracker.minRangeM} m`],
    ['导弹探测', tracker.detectWeapon ? '支持' : '不支持'],
    ['最大同时跟踪目标数', optical.trackingTargetsMax == null ? '未配置' : String(optical.trackingTargetsMax)],
  ];
  return <section className="aircraft-radar-details optical-tracker" aria-label={uiText('光电自动跟踪系统')}>
      <h3>{uiText('光电自动跟踪系统')}</h3>
      <article className="aircraft-radar-card">
        <div className="radar-overview">
          {overview.map(([label, value]) => <div key={label}><span>{uiText(label)}</span><strong>{uiText(value)}</strong></div>)}
        </div>
        <dl className="radar-detail-rows">
          {rows.map(([label, value]) => <div key={label}><dt>{uiText(label)}</dt><dd>{uiText(value)}</dd></div>)}
        </dl>
      </article>
    </section>;
}
