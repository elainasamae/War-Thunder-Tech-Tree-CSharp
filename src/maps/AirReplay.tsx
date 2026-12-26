import { localizedName, uiText } from '../shared/site-language';
import { useMemo, useState, type ReactNode } from 'react';
import { useVehicleNames } from '../shared/vehicle-display-names';
import type { AirSimData } from './air';
import { MapView, type Layers, type TrackLine } from './MapView';
import { TrackTimeline, type TimelineMark } from './TrackTimeline';
import { formatClock, type ReplayTracks } from './tracks';
import { missionLevel, type GroundData } from './model';
import { airMapFrame, type AirBattleMap } from './airReplayMap';
import { AirMapObjects, bombingBaseSummary, limitBombingBases, replayMarkers, type AirMarker } from './AirMapObjects';

export type MissileFilter = 'all' | 'team' | 'self';
type Relation = 'self' | 'ally' | 'enemy' | 'unknown';
const LEGEND: Record<Relation, string> = { self: '自己', ally: '队友', enemy: '敌方', unknown: '阵营未知' };

export function missileRelation(owner: number | undefined, selected: number, teams: Map<number, number>): Relation {
  if (owner === selected) return 'self';
  const team = owner === undefined ? undefined : teams.get(owner);
  const own = teams.get(selected);
  return team && own ? team === own ? 'ally' : 'enemy' : 'unknown';
}
export function matchesFilter(scope: MissileFilter, side: Relation) {
  return scope === 'all' || (scope === 'team' && side === 'ally') || (scope === 'self' && side === 'self');
}

function replayMap(tracks: ReplayTracks, gameMap: AirBattleMap | undefined, air: AirSimData | null, ground: GroundData | null) {
  const map = gameMap ?? air?.maps.find(m => m.level === tracks.level);
  let extent = map?.map, image = map?.image;
  let name = map ? localizedName(map.name) : tracks.level ?? tracks.mission ?? uiText('空战地图');
  if (!extent) {
    const groundMap = ground?.maps.find(m => m.level === tracks.level || m.missions.some(v => v.level === tracks.level));
    const mission = groundMap?.missions.find(v => v.level === tracks.level);
    const level = groundMap && mission ? missionLevel(groundMap, mission) : groundMap;
    if (level?.fullMap) { extent = level.fullMap; image = level.fullImage; name = localizedName(groundMap!.name); }
  }
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  const include = (points: number[]) => {
    for (let k = 0; k + 2 < points.length; k += 3) {
      x0 = Math.min(x0, points[k + 1]); x1 = Math.max(x1, points[k + 1]);
      z0 = Math.min(z0, points[k + 2]); z1 = Math.max(z1, points[k + 2]);
    }
  };
  tracks.players.forEach(p => p.lives.forEach(l => include(l.points)));
  tracks.missiles?.forEach(m => include(m.points));
  const side = Math.max(4000, x1 - x0, z1 - z0) * 1.08;
  const cx = (x1 + x0) / 2, cz = (z1 + z0) / 2;
  const frame = airMapFrame(map?.level ?? tracks.level ?? '', extent ?? [cx - side / 2, cz - side / 2, cx + side / 2, cz + side / 2], image ?? null);
  return { name, ...frame, fit: [{ x: x0, z: z0 }, { x: x1, z: z1 }] };
}

function pathTo(points: number[], end = points.length) {
  let path = '';
  for (let i = 0; i < end; i += 3) path += `${i ? 'L' : 'M'}${points[i + 1]} ${-points[i + 2]}`;
  return path;
}

export function AirReplay({ tracks, slot, timeMs, onTime, air, ground, lines, marks, gameMap, layers, fields, showGround, targetKinds, ratingPanel, blueTeam }: {
  tracks: ReplayTracks; slot: number; timeMs: number; onTime: (time: number) => void;
  air: AirSimData | null; ground: GroundData | null; lines: TrackLine[]; marks: TimelineMark[];
  gameMap?: AirBattleMap; layers: Layers;
  fields: AirMarker[]; showGround: boolean; targetKinds?: Record<string,string>;
  ratingPanel: ReactNode; blueTeam: 1 | 2;
}) {
  const [scope, setScope] = useState<MissileFilter>('all');
  // Missile IDs are numeric. Airfield and ground-marker keys are strings.
  const [selection, setSelection] = useState<number | string | null>(null);
  const names = useMemo(() => new Map(tracks.players.map(p => [p.slot, p.name])), [tracks]);
  const frame = useMemo(() => replayMap(tracks, gameMap, air, ground), [tracks, gameMap, air, ground]);
  const vehicleNames = useVehicleNames();
  const groundMarkers = useMemo(() => showGround ? limitBombingBases(replayMarkers(tracks.groundUnits ?? [],timeMs,targetKinds,vehicleNames.label)) : [],
    [showGround,tracks.groundUnits,timeMs,targetKinds,vehicleNames]);
  const launches = useMemo(() => (tracks.missiles ?? []).map((m, id) => ({
    ...m, id, path: pathTo(m.points), start: m.points[0], end: m.points.at(-3)!,
  })), [tracks]);
  const filtered = useMemo(() => {
    const teams = new Map(tracks.players.filter(p => p.team).map(p => [p.slot, p.team!]));
    return launches.map(m => ({ ...m, side: missileRelation(m.slot, slot, teams) })).filter(m => matchesFilter(scope, m.side));
  }, [launches, tracks, scope, slot]);
  const tick = timeMs / 100;
  const selected = filtered.find(m => m.id === selection && m.start <= tick);
  const shooter = (m: typeof launches[number]) => m.shooter ?? (m.slot === undefined ? undefined : names.get(m.slot)) ?? '回放未确认';
  const model = (m: typeof launches[number]) => m.model ? m.model + (m.modelEstimated ? '（推测）' : '') : '型号未确认';
  const targetNames = (targets: NonNullable<typeof launches[number]['hits']>) => targets.map(t => {
    const player = t.name ?? (t.slot === undefined ? undefined : names.get(t.slot));
    const vehicle = t.vehicle && vehicleNames.label(t.vehicle, t.vehicle);
    return player && vehicle ? `${player}（${vehicle}）` : player || vehicle || '回放未确认';
  }).join('、');
  const details = selected && <section className="maps-missile-detail" aria-label={uiText("导弹详情")} aria-live="polite">
    <header><strong>{uiText(model(selected))}</strong><button type="button" aria-label={uiText("关闭导弹详情")} onClick={() => setSelection(null)}>×</button></header>
    <dl><dt>{uiText("发射者")}</dt><dd>{uiText(shooter(selected))}</dd>
      {selected.hits?.length ? <><dt>{uiText("命中目标")}</dt><dd>{uiText(targetNames(selected.hits))}</dd></> :
        selected.tracked?.length ? <><dt>{uiText("跟踪目标（推测）")}</dt><dd>{uiText(targetNames(selected.tracked))}</dd></> :
        <><dt>{uiText("目标")}</dt><dd>{uiText("回放未确认")}</dd></>}
    </dl>
  </section>;
  const draw = (unit: number) => filtered.map(m => {
    if (tick < m.start) return null;
    const active = tick < m.end;
    let path = m.path, x = m.points.at(-2)!, z = m.points.at(-1)!;
    if (active) {
      let lo = 0, hi = m.points.length / 3 - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >>> 1;
        if (m.points[mid * 3] <= tick) lo = mid; else hi = mid;
      }
      const a = lo * 3, b = hi * 3, f = (tick - m.points[a]) / (m.points[b] - m.points[a]);
      x = m.points[a + 1] + f * (m.points[b + 1] - m.points[a + 1]);
      z = m.points[a + 2] + f * (m.points[b + 2] - m.points[a + 2]);
      path = pathTo(m.points, b) + `L${x} ${-z}`;
    }
    const label = `${model(m)} · ${shooter(m)} · ${formatClock(m.start * 100)}`;
    const chosen = selected?.id === m.id;
    return <g key={m.id} className={`maps-missile is-${m.side}`} data-owner={m.slot}
      role="button" tabIndex={0} aria-label={uiText(label)} aria-pressed={chosen} onClick={() => setSelection(m.id)}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelection(m.id); } }}>
      <title>{uiText(label)}</title>
      <path className="maps-missile-hit" d={path} />
      <circle cx={x} cy={-z} r={unit * 0.8} fill="transparent" />
      {chosen && <path d={path} fill="none" stroke="var(--maps-highlight, #fff)" strokeWidth={unit * 0.48} />}
      <path d={path} fill="none" stroke="currentColor" strokeWidth={unit * (active ? 0.22 : 0.14)} opacity={active ? 1 : 0.7} />
      {chosen && <circle cx={x} cy={-z} r={unit * 0.78} fill="none" stroke="#fff" strokeWidth={unit * 0.16} />}
      {(active || m.start === m.end) && <circle cx={x} cy={-z} r={unit * (active ? 0.48 : 0.26)} fill="currentColor" stroke="#182430" strokeWidth={unit * 0.09} />}
    </g>;
  });
  return <div className="maps-air-replay">
    <section className="maps-stage">
      <div className="maps-toolbar">
        <div className="maps-segment" role="group" aria-label={uiText("导弹显示范围")}>
          {([['all', '全部导弹'], ['team', '队友导弹'], ['self', '只看自己']] as const).map(([value, label]) =>
            <button type="button" key={value} aria-pressed={scope === value} onClick={() => setScope(value)}>{uiText(label)}</button>)}
        </div>
        <span className="maps-muted" aria-live="polite">{uiText("已选 ")}{filtered.length}{uiText(" 枚 · 飞行中 ")}{filtered.filter(m => m.start <= tick && tick < m.end).length}{uiText(" 枚")}</span>
      </div>
      <MapView variant={frame.variant} level={frame.level} fit={frame.fit} title={uiText(`${frame.name} 空战回放俯视图`)}
        airReplay tracks={lines} layers={layers} maxZoom={64} foreground={draw} corner={details}
        onBackgroundClick={()=>setSelection(null)}
        extra={(_,pixel,zoom)=><AirMapObjects blueTeam={blueTeam} pixel={pixel} zoom={zoom} markers={[...fields,...groundMarkers]}
          selected={typeof selection==='string' ? selection : null} onSelect={setSelection}/>}>
        <TrackTimeline durationMs={tracks.durationMs} timeMs={timeMs} onTime={onTime} marks={marks} />
      </MapView>
      {uiText(ratingPanel)}
    </section>
    <aside className="maps-panel">
      <h2>{uiText(frame.name)}</h2>
      <p className="maps-sub">{tracks.players.length}{uiText(" 名玩家 · ")}{uiText(formatClock(tracks.durationMs))}{uiText(!frame.level.image && ' · 坐标网格底图')}</p>
      {showGround && <p className="maps-muted" aria-live="off">{uiText(tracks.groundUnits ? `${bombingBaseSummary(groundMarkers,blueTeam)}当前地面目标 ${groundMarkers.length} 个 · 本场共记录 ${tracks.groundUnits.length} 个` : '这份回放未提供地面单位记录。')}</p>}
      <h3>{uiText("导弹图例")}</h3>
      <ul className="maps-missile-legend">{(Object.keys(LEGEND) as Relation[]).filter(s => s !== 'unknown' || filtered.some(m => m.side === s)).map(s => <li key={s}><i className={`maps-missile is-${s}`}/>{uiText(LEGEND[s])}</li>)}</ul>
      <h3>{uiText("发射记录")}</h3>
      {filtered.length ? <ul className="maps-launches">{filtered.map(m => <li key={m.id}>
        <button type="button" aria-pressed={selected?.id === m.id} onClick={() => { setSelection(m.id); onTime(m.start * 100); }} title={uiText("查看导弹并跳到发射时刻")}>
          <i className={`maps-missile is-${m.side}`}/><time>{uiText(formatClock(m.start * 100))}</time>
          <span><strong>{uiText(model(m))}</strong><small>{uiText(shooter(m))}</small></span>
        </button>
      </li>)}</ul> : <p className="maps-muted">{uiText(scope === 'all' ? '这场回放未读到导弹发射记录。' : '此范围内没有确认的导弹发射记录。')}</p>}
      {tracks.missileDataPartial && <p className="maps-muted">{uiText("部分导弹位置未能解析。")}</p>}
      {!tracks.complete && <p className="maps-muted">{uiText("已显示读到的回放片段。")}</p>}
    </aside>
  </div>;
}
