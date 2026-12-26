import { uiText } from '../shared/site-language';
import { radarArrayType } from './radarArrayType';
import SensorSections from './OpticalTracker';
import { useEffect, useState } from 'react';
import { readJson } from './data';
import { readVehicleDetail } from './detailData';
import './aircraftRadarDetails.css';
import { scanPatternLabel } from './displayNames';
import { radarModeLabel, isVisibleRadarMode, angularExtent, radarScanExtent, radarModelLabel } from './radarModeLabel';

type Limits = [number, number] | null;
interface ScanPattern {
  id: string; type: string; configuredWidthDeg?: number | null; barHeightDeg?: number | null; rowMajor?: boolean | null; azimuthWidthDeg: number | null; elevationHeightDeg: number | null;
  azimuthLimitsDeg: Limits; elevationLimitsDeg: Limits; bars: number | null; periodS: number | null; source: string; sourcePointer?: string;
}
interface RadarMode {
  id: string; name: string; scanPatternContext?: string; source: string; sourcePointer?: string; kind: string; targetTypes: string[];
  iff: boolean | null; pd: boolean | null; tws: boolean | null; trackingTargetsMax: number | null;
  rangeScalesM: number[]; referenceDetection: { rangeM: number; rcsM2: number | null } | null; scanPatterns: ScanPattern[];
}
interface AircraftRadar {
  configurations?: string[]; unresolvedModes?: { id: string; name: string; scanPatternContext?: string; source: string; sourcePointer?: string }[];
  model: string; modelZh?: string | null; modelSource?: string | null; modelSourceKey?: string | null; configName?: string | null; sensorPath: string; source: string; sourcePointer?: string; weaponTargetsMax: number | null; trackingTargetsMax: number | null;
  targetTypes: string[]; capabilities: { iff: boolean | null; pd: boolean | null; tws: boolean | null }; modes: RadarMode[];
}
interface RadarData { version: string; commit: string; radars: AircraftRadar[] }
const unknown = '未提供';
const number = (value: number) => value.toLocaleString('zh-CN', { maximumFractionDigits: 3 });
const quantity = (value: number | null | undefined, unit: string) => value == null ? unknown : `${number(value)} ${unit}`;
const distance = (value: number) => `${number(value / 1000)} km`;
const targetLabels: Record<string, string> = { air: '空中目标', aircraft: '飞机', ground: '地面目标', tank: '地面载具', ship: '舰船', ships: '舰船', groundVehicles: '地面载具', missile: '导弹', helicopter: '直升机' };
const targets = (values: string[]) => values.length ? values.map((value) => targetLabels[value] || value).join(' / ') : unknown;
const kinds: Record<string, string> = { search: '搜索', track: '跟踪', acquisition: '截获', ranging: '测距', unknown: '未分类' };
const limits = (value: Limits) => value ? `${number(value[0])}° ～ ${number(value[1])}°` : unknown;
const flag = (value: boolean | null) => value == null ? unknown : value ? '支持' : '不支持';
function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  return <dl className="radar-detail-rows">{rows.map(([label, value]) => <div key={label}><dt>{uiText(label)}</dt><dd>{uiText(value)}</dd></div>)}</dl>;
}
function Mode({ mode }: { mode: RadarMode }) {
  const scanRanges = [...new Set(mode.scanPatterns.map(radarScanExtent).filter((value) => value !== unknown))];
  return <details className="radar-mode">
    <summary><span>{uiText(radarModeLabel(mode.name || mode.id))}</span><small>{uiText(kinds[mode.kind] || mode.kind)}{uiText(mode.pd ? ' · 多普勒' : '')}{uiText(mode.tws ? ' · TWS' : '')}</small></summary>
    <div className="radar-mode-body">
      {uiText(mode.scanPatternContext && <p className="radar-explainer">{uiText("按模式上下文存在多种扫描配置，下列图样并非同时启用。")}</p>)}
      <Rows rows={[
        ['可选扫描范围（水平 × 垂直）', mode.scanPatternContext === 'possible activation contexts' ? unknown : scanRanges.length ? scanRanges.join(' / ') : unknown],
        ['目标类型', targets(mode.targetTypes)],
        ['同时跟踪上限（模式配置）', quantity(mode.trackingTargetsMax, '个')],
        ['距离显示档位', mode.rangeScalesM.length ? mode.rangeScalesM.map(distance).join(' / ') : unknown],
        ['参考探测距离', mode.referenceDetection ? `${distance(mode.referenceDetection.rangeM)}（目标 RCS ${mode.referenceDetection.rcsM2 == null ? '未提供' : `${number(mode.referenceDetection.rcsM2)} m²`}）` : unknown],
        ['敌我识别 IFF', flag(mode.iff)], ['多普勒处理', flag(mode.pd)], ['边扫描边跟踪 TWS', flag(mode.tws)],
      ]} />
      <p className="radar-explainer">{uiText("距离档位是显示范围，不等于实际探测距离；参考探测距离对应给定雷达反射面积（RCS），实战距离受目标与环境影响。")}</p>
      {mode.scanPatterns.length ? mode.scanPatterns.map((pattern, index) => <div className="radar-scan" key={`${pattern.id}-${index}`}>
        <h5>{uiText(mode.kind === 'track' ? '跟踪 / 锁定' : '扫描')}{uiText("图样 ")}{index + 1}<small>{uiText(scanPatternLabel(pattern.id, pattern.type))}</small></h5>
        <Rows rows={[
          ['扫描范围（水平 × 垂直）', radarScanExtent(pattern)],
          ['扫描可转动范围（水平 × 垂直）', angularExtent(pattern.azimuthLimitsDeg ? pattern.azimuthLimitsDeg[1] - pattern.azimuthLimitsDeg[0] : null, pattern.elevationLimitsDeg ? pattern.elevationLimitsDeg[1] - pattern.elevationLimitsDeg[0] : null)],
          ['方位运动界限', limits(pattern.azimuthLimitsDeg)], ['俯仰运动界限', limits(pattern.elevationLimitsDeg)],
          ['扫描宽度参数（非确认角宽）', quantity(pattern.configuredWidthDeg, '°')],
          ['扫描条带', pattern.bars != null && pattern.barHeightDeg != null ? `${quantity(pattern.bars, '线')} × ${quantity(pattern.barHeightDeg, '°')}` : unknown],
          ['扫描线数', quantity(pattern.bars, '线')], ['扫描周期', quantity(pattern.periodS, 's')],
        ]} />
      </div>) : <p className="radar-explainer">{uiText("未提供可确认的扫描图样。")}</p>}
      <p className="radar-explainer">{uiText("运动界限与扫描角宽不同；跟踪 / 锁定角度不代表搜索覆盖范围。未提供的字段不代表数值为零。")}</p>
    </div>
  </details>;
}
function Radar({ radar }: { radar: AircraftRadar }) {
  const arrayType = radarArrayType(radar);
  const visibleModes = radar.modes.filter(isVisibleRadarMode);
  const searches = visibleModes.filter((mode) => mode.kind === 'search');
  const scales = [...new Set(searches.flatMap((mode) => mode.rangeScalesM))].sort((a, b) => a - b);
  const azimuthLimits = [...new Set((searches.length ? searches : visibleModes).flatMap((mode) => mode.scanPatterns.flatMap((pattern) => pattern.azimuthLimitsDeg && pattern.azimuthLimitsDeg.every(Number.isFinite) && pattern.azimuthLimitsDeg[1] >= pattern.azimuthLimitsDeg[0] ? [`${number(pattern.azimuthLimitsDeg[1] - pattern.azimuthLimitsDeg[0])}°`] : [])))];
  const selectableRanges = [...new Set(searches.filter((mode) => mode.scanPatternContext !== 'possible activation contexts').flatMap((mode) => mode.scanPatterns.map(radarScanExtent)).filter((value) => value !== unknown))];
  return <article className="aircraft-radar-card">
    <header><h4><small className="radar-model-label">{uiText(radar.modelSource ? '雷达型号' : '配置名称')}</small>{uiText(radarModelLabel(radar))}{arrayType && <span className={`radar-array-badge radar-array-badge--${arrayType.toLowerCase()}`} title={uiText(arrayType === 'AESA' ? '有源电子扫描阵列' : '无源电子扫描阵列')}>{uiText(arrayType)}</span>}</h4></header>
    <div className="radar-overview">
      <div><span>{uiText("水平可转动总角度")}</span><strong>{uiText(azimuthLimits.length ? azimuthLimits.join(' / ') : unknown)}</strong></div>
      <div><span>{uiText("搜索距离档位")}</span><strong>{uiText(scales.length ? scales.map(distance).join(' / ') : unknown)}</strong></div>
      <div><span>{uiText("同时跟踪上限（配置）")}</span><strong>{uiText(quantity(radar.trackingTargetsMax, '个'))}</strong></div>
    </div>
    <Rows rows={[
      ['可选扫描范围（水平 × 垂直）', selectableRanges.length ? selectableRanges.join(' / ') : unknown],
      ['武器目标上限（配置）', quantity(radar.weaponTargetsMax, '个')],
    ]} />
    <div className="radar-modes" aria-label={uiText(`${radar.model} 模式详情`)}>{visibleModes.map((mode, index) => <Mode key={`${mode.id}-${index}`} mode={mode} />)}</div>
  </article>;
}
export default function AircraftRadarDetails({ unitId }: { unitId: string }) {
  const [state, setState] = useState<{ unitId: string; data: RadarData | null; error: boolean; loading: boolean }>({ unitId, data: null, error: false, loading: true });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setState({ unitId, data: null, error: false, loading: true });
    readVehicleDetail(readJson, 'radars', unitId, 'aircraft-radar-details.json').then((raw) => {
      if (raw && !Array.isArray(raw.radars)) throw new Error('Invalid radar data');
      if (alive) setState({ unitId, data: raw as unknown as RadarData | null, error: false, loading: false });
    }).catch(() => { if (alive) setState({ unitId, data: null, error: true, loading: false }); });
    return () => { alive = false; };
  }, [unitId, retry]);
  if (state.unitId !== unitId || state.loading) return <p className="radar-load-state" role="status">{uiText("正在读取雷达资料…")}</p>;
  if (state.error) return <div className="radar-load-state" role="alert">{uiText("雷达资料暂时无法读取。")}<button onClick={() => setRetry((value) => value + 1)}>{uiText("重试雷达资料")}</button></div>;
  if (!state.data?.radars.length) return null;
  return <SensorSections sensors={state.data.radars} renderRadars={radars => <section className="aircraft-radar-details" aria-label={uiText("机载雷达")}>
    <h3>{uiText("机载雷达")}</h3>
    <p className="radar-explainer">{uiText("红外搜索跟踪（IRST）不计入雷达模式。展开模式查看扫描角度、距离和目标能力。")}</p>
    {radars.map((radar, index) => <Radar key={`${radar.sensorPath}-${index}`} radar={radar} />)}
  </section>} />;
}
