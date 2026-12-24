import { dataLanguage, localizedName, uiText } from '../shared/site-language';
import { searchKey } from '../shared/search-key';
import { useEffect, useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { AirReplay } from './AirReplay';
import { airMapFrame, airMapListRating, airMissionLabels, airModeNames as modes, airRatingFor, brLabel, findAirBattleMap, runwayLines, type AirBattleMap, type AirRatings, type MissionLayout } from './airReplayMap';
import { MapView, type Layers } from './MapView';
import { MapListItem } from './MapListItem';
import { AirMapObjects, missionLayoutBands, bombingBaseSummary, layoutMarkers, limitBombingBases, rankBr, teamAirfields } from './AirMapObjects';

type Replay = Omit<ComponentProps<typeof AirReplay>, 'gameMap' | 'layers' | 'fields' | 'showGround' | 'ratingPanel' | 'targetKinds' | 'blueTeam'>;

export function AirBattleMaps({ replay, ratings, form, mapId, onSelect, mission: requested, onMission }: {
  replay: Replay | null; ratings?: AirRatings | null; form: ReactNode; mapId: string; onSelect: (id: string) => void;
  /** The mission asked for; empty: the map's first with objects. */
  mission: string; onMission: (id: string) => void;
}) {
  const [maps, setMaps] = useState<AirBattleMap[]>([]);
  const [targetKinds, setTargetKinds] = useState<Record<string,string>>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [showFields,setShowFields] = useState(true), [showGround,setShowGround] = useState(true);
  const [layoutChoice,setLayoutChoice] = useState<{mission:string; min:number}>();
  const [selectedMarker,setSelectedMarker] = useState<string | null>(null);
  const [details,setDetails] = useState<{ url:string; layouts:Record<string,MissionLayout> | null }>();
  const [retry,setRetry] = useState(0);
  const [layers, setLayers] = useState<Layers>({ image: true, grid: true, captures: false, spawns: false });
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    fetch('/maps/air-replay.json', { signal: controller.signal })
      .then(async r => {
        if (!r.ok) throw Error('地图目录加载失败');
        const data = await r.json();
        if (!Array.isArray(data.maps) || !data.maps.length) throw Error('地图目录为空');
        setMaps(data.maps);
        setTargetKinds(data.targetKinds);
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt]);
  const battle = replay ? findAirBattleMap(maps, replay.tracks) : undefined;
  const chosen = maps.find(m => m.level === mapId)
    ?? (!mapId && requested ? maps.find(m => m.missions.includes(requested)) : undefined);
  const selected = chosen ?? (replay ? battle : maps[0]);
  const onBattle = !!replay && (!chosen || chosen === battle);
  // As with flight tracks, the selected player's team is blue in a replay.
  const blueTeam = onBattle && replay?.tracks.players.find(p => p.slot===replay.slot)?.team===2 ? 2 : 1;
  const url = selected?.objects;
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    fetch(url,{signal:controller.signal}).then(async r => {
      if (!r.ok) throw Error('任务点位加载失败');
      const layouts = await r.json() as Record<string,MissionLayout>;
      if (!controller.signal.aborted) setDetails({url,layouts});
    }).catch(() => { if (!controller.signal.aborted) setDetails({url,layouts:null}); });
    return () => controller.abort();
  }, [url,retry]);
  const layouts = details?.url === url ? details?.layouts : undefined;
  // Which mission comes first, and its mode, are known only with the map's objects.
  const waiting = !!url && layouts === undefined;
  const missionLabels = useMemo(()=>selected ? airMissionLabels(selected,layouts,dataLanguage,uiText) : [],[selected,layouts]);
  const mission = onBattle ? replay?.tracks.mission?.toLowerCase() : selected?.missions.includes(requested) ? requested
    : selected?.missions.find(id=>id.endsWith('_bfd_norespawn') && layouts?.[id]?.markers.length)
      ?? selected?.missions.find(id=>layouts?.[id]?.markers.length) ?? selected?.missions[0];
  const layout = mission ? layouts?.[mission] : undefined;
  const rank = onBattle ? replay?.tracks.roomRank : undefined;
  const recordedFields = onBattle ? replay?.tracks.airfields : undefined;
  const bands = useMemo(()=>missionLayoutBands(layout),[layout]);
  const band = bands.find(b=>layoutChoice?.mission===mission && layoutChoice?.min===b.min) ?? bands.at(-1);
  const layoutRank = rank ?? band?.min;
  const markers = useMemo(()=>layoutMarkers(layout,layoutRank,selected?.runwayModels),[layout,layoutRank,selected?.runwayModels]);
  const fields = useMemo(()=>{
    if (!showFields) return [];
    const configured=markers.filter(m=>m.kind==='field');
    if (!recordedFields?.length) return configured;
    return teamAirfields(recordedFields.map(f=>{
      const lines=f.model && f.tm ? runwayLines({model:f.model,tm:f.tm},selected?.runwayModels) : [];
      if (lines.length) return {...f,kind:'field',runways:lines};
      const match=layout?.markers.find(([kind,team,x,z,min=0,max=100])=>kind==='field' && (team===f.team || !f.team)
        && Math.abs(x-f.x)<=2 && Math.abs(z-f.z)<=2 && (rank===undefined || (min<=rank && rank<=max)));
      return {...f,kind:'field',runways:runwayLines(match?.[6],selected?.runwayModels)};
    }));
  },[markers,showFields,recordedFields,selected,layout,rank]);
  const preview = useMemo(()=>limitBombingBases(markers).filter(m=>m.kind==='field' ? showFields : showGround),[markers,showFields,showGround]);
  useEffect(()=>setSelectedMarker(null),[mission,selected?.level,onBattle,layoutRank]);
  useEffect(() => { if (selected && !onBattle && requested && !selected.missions.includes(requested)) onMission(''); }, [selected,onBattle,requested]);
  const frame = useMemo(() => selected && airMapFrame(selected.level, selected.map, selected.image), [selected]);
  const term = searchKey(query);
  const mapItems=useMemo(()=>maps.map(map=>({map,rating:airMapListRating(map,ratings)})),[maps,ratings]);
  const visible = mapItems.filter(({map:m}) => !term || [m.name.zh, m.name.en, m.level].some(name => searchKey(name).includes(term)));
  const stats=useMemo(()=>ratings && layouts && mission ? airRatingFor(ratings,layouts,mission) : undefined,[ratings,layouts,mission]);
  const sampleBr=stats && brLabel(stats);
  const ratingPanel=selected && <section className="maps-air-br" aria-label={uiText("空战对局权重")}>
    <span>{layout && uiText(modes[layout.mode]) + ' · '}{uiText("对局权重")}</span>
    {stats ? <><strong>BR {uiText(sampleBr)}</strong>
      <small>{uiText(stats.scope==='同图同模式'?'当前任务暂无样本，参考同图同模式':stats.scope)} · {uiText(`近 ${ratings?.windowDays} 天 ${stats.n} 场回放实测`)}</small></>
      : <small>{uiText(ratings===null || layouts===null ? '权重数据暂时无法加载' : !ratings || (url && layouts===undefined) ? '正在加载权重…' : '近 '+ratings.windowDays+' 天暂无该任务和同图同模式的回放样本')}</small>}
    {rank!==undefined && <span>{uiText("本场 ")}<strong>BR {uiText(rankBr(rank))}</strong></span>}
  </section>;
  return <section className="maps-layout maps-air-layout" aria-label={uiText("空战回放")}>
    <aside className="maps-list" aria-label={uiText("空战地图列表")}>
      <label className="maps-search"><Search size={15} aria-hidden="true" />
        <input type="search" aria-label={uiText("搜索空战地图")} placeholder={uiText("搜索地图…")} value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <select className="maps-select" aria-label={uiText("选择空战地图")} value={selected?.level ?? ''} onChange={e => onSelect(e.target.value)}>
        {!selected && <option value="">{uiText(replay ? '当前回放地图' : '选择地图')}</option>}
        {mapItems.map(({map:m,rating}) => <option key={m.level} value={m.level}>{localizedName(m.name)} · {uiText('modeLabel' in rating ? rating.modeLabel+' BR ' : '')}{uiText(rating.label)}</option>)}
      </select>
      <nav className="maps-items">{visible.map(({map:m,rating}) =>
        <MapListItem key={m.level} name={m.name} selected={m === selected}
          rating={rating} onSelect={() => onSelect(m.level)} />)}
        {!!maps.length && !visible.length && <p className="maps-muted">{uiText("没有匹配的地图")}</p>}
      </nav>
      {!!maps.length && <p className="maps-count">{maps.length}{uiText(" 张空战地图")}</p>}
    </aside>
    <div className="maps-stage">
      {uiText(form)}
      {error && <p role="alert">{uiText("空战地图目录加载失败。")}<button type="button" onClick={() => setAttempt(n => n + 1)}>{uiText("重新加载")}</button></p>}
      {!maps.length && !error && !replay && <p role="status">{uiText("正在加载空战地图…")}</p>}
      {replay && !onBattle && <p className="maps-replay-note">{uiText("当前回放位于「")}{battle ? localizedName(battle.name) : uiText(replay.tracks.level ?? '未收录地图')}」。
        <button type="button" className="maps-link" onClick={() => onSelect('')}>{uiText("返回回放地图")}</button>
      </p>}
      {(selected || replay) && <div className="maps-toolbar">
        {selected && !onBattle && <strong>{localizedName(selected.name)}</strong>}
        {selected && !onBattle && selected.missions.length>1 && <label className="maps-air-mission">{uiText("任务")}{waiting
          ? <select key="wait" className="wt-wait" disabled aria-busy="true" aria-label={uiText("空战地图任务")}><option>{uiText("加载中")}</option></select>
          : <select value={mission} onChange={e=>onMission(e.target.value)} aria-label={uiText("空战地图任务")}>
            {selected.missions.map((id,i)=><option key={id} value={id}>{missionLabels[i]}</option>)}
          </select>}
        </label>}
        {uiText(mission && (onBattle ? showFields && !recordedFields?.length : showFields || showGround) && rank===undefined && bands.length>1 && <label className="maps-air-mission">{uiText("任务布局")}<select aria-label={uiText("任务布局权重")} value={band?.min} onChange={e=>setLayoutChoice({mission,min:Number(e.target.value)})}>
            {bands.map(b=><option key={b.min} value={b.min}>BR {uiText(rankBr(b.min))}{uiText(b.max>=50?' 起':b.max===b.min?'':'–'+rankBr(b.max))}</option>)}
          </select>
        </label>)}
        <div className="maps-layers maps-air-layers" role="group" aria-label={uiText("空战地图图层")}>
          {([['image', '底图'], ['grid', '网格']] as const).map(([key, label]) =>
            <label key={key}><input type="checkbox" checked={layers[key]} onChange={e => setLayers(s => ({ ...s, [key]: e.target.checked }))} />{uiText(label)}</label>)}
          <label><input type="checkbox" checked={showFields} onChange={e=>setShowFields(e.target.checked)}/>{uiText("机场")}</label>
          <label><input type="checkbox" checked={showGround} onChange={e=>setShowGround(e.target.checked)}/>{uiText("地面目标")}</label>
        </div>
      </div>}
      {url && layouts === null ? <p role="alert" className="maps-muted">{uiText("任务点位加载失败。")}<button type="button" className="maps-link" onClick={()=>setRetry(n=>n+1)}>{uiText("重试")}</button></p>
        : (showFields || showGround) && selected && <p className="maps-muted maps-object-key">
          <span><i className="side-one"/>{uiText(blueTeam===1 ? "队伍 1" : "队伍 2")}</span><span><i className="side-two"/>{uiText(blueTeam===1 ? "队伍 2" : "队伍 1")}</span><span><i/>{uiText("中立或未知")}</span>
          {onBattle ? <>{uiText(recordedFields?.length ? '机场来自本场回放。' : '机场来自任务配置，可能包含候选位置。')} {uiText('地面目标随时间轴显示。')}</> : uiText('任务配置点位，含候选位置。放大可展开相邻目标。')}
          {uiText(!onBattle && layout?.mode==='historical' && preview.some(m=>m.kind==='base') && bombingBaseSummary(preview))}
          {uiText(layout && showFields && !fields.length && ' 此任务未收录机场。')}
        </p>}
      {onBattle && replay
        ? <AirReplay key={replay.tracks.replayId} {...replay} gameMap={battle} layers={layers} fields={fields} showGround={showGround}
            blueTeam={blueTeam} targetKinds={targetKinds} ratingPanel={ratingPanel} />
        : frame && selected && <><MapView {...frame} layers={layers} maxZoom={64} title={localizedName(selected.name) + ' · ' + uiText('空战战术地图')}
            onBackgroundClick={()=>setSelectedMarker(null)}
            foreground={(_,pixel,zoom)=><AirMapObjects pixel={pixel} zoom={zoom} markers={preview} selected={selectedMarker} onSelect={setSelectedMarker}/>}/>{ratingPanel}</>}
    </div>
  </section>;
}
