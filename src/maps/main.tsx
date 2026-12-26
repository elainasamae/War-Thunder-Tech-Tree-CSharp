import { chineseSite, dataLanguage, localizedName, uiText } from '../shared/site-language';
import { closeUp, searchKey } from '../shared/search-key';
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { renderSite } from '../shared/render-site';
import { VehicleNamesProvider, useVehicleNames } from '../shared/vehicle-display-names';
import { Film, Maximize2, Search, X } from 'lucide-react';
import { SiteHeader } from '../shared/SiteHeader';
import { AirBattleMaps } from './AirBattleMaps';
import { AirMaps } from './AirMaps';
import { MapListItem, TextGroups } from './MapListItem';
import type { AirRatings } from './airReplayMap';
import type { AirSimData } from './air';
import { MapView, type Layers, type TrackLine } from './MapView';
import { TrackTimeline, type TimelineMark } from './TrackTimeline';
import {
  DIFFICULTIES, DIFFICULTY_LABELS, MIN_RATING_SAMPLES, distance, formatRange, gridCell, mapRange, mapRating,
  missionLabels, missionLevel, resolveSelection, type Difficulty, type GameRatings, type GroundData, type GroundMap,
  type MapRatings,
} from './model';
import { fetchReplayTracks, findReplayMission, formatClock, guessDifficulty, lifeAt, lifeColor, playerKills, playerTeams, type ReplayTracks } from './tracks';
import './maps.css';

const LAYER_LABELS: [keyof Layers, string][] = [['image', '底图'], ['grid', '网格'], ['captures', '据点'], ['spawns', '出生点']];

function MapsPage() {
  const [data, setData] = useState<GroundData | null>(null);
  const [error, setError] = useState('');
  const [groundAttempt, setGroundAttempt] = useState(0);
  const [airAttempt, setAirAttempt] = useState(0);
  const [mapId, setMapId] = useState('');
  const [missionId, setMissionId] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('arcade');
  const [query, setQuery] = useState('');
  const [layers, setLayers] = useState<Layers>({ image: true, grid: true, captures: true, spawns: true });
  // The whole level: airfields and helipads instead of the tank battle's zones and spawns.
  const [fullView, setFullView] = useState(false);
  // Replay tracks: one player's lives drawn over the map of the replay's mission.
  const [replayInput, setReplayInput] = useState(() => new URLSearchParams(location.search).get('replay') ?? '');
  const [recording, setTracks] = useState<ReplayTracks | null>(null);
  const names = useVehicleNames();
  const tracks = useMemo(() => recording && ({
    ...recording,
    players: recording.players.map(p => ({ ...p, lives: p.lives.map(life => ({
      ...life,
      vehicleName: names.label(life.vehicle, life.vehicleName || life.vehicle),
      killedBy: life.killedBy && { ...life.killedBy,
        vehicleName: names.label(life.killedBy.vehicle, life.killedBy.vehicleName || life.killedBy.vehicle || ''),
      },
    })) })),
  }), [recording, names]);
  const [trackState, setTrackState] = useState<{ loading?: boolean; parts?: number; error?: string }>({});
  const [playerSlot, setPlayerSlot] = useState<number | null>(null);
  // Battle clock of the timeline; starts at the end so the whole path shows.
  const [timeMs, setTimeMs] = useState(0);
  // Other players' tracks, off by default: the chosen player's team and the other team.
  const [shown, setShown] = useState({ allies: false, enemies: false });
  // Room battle ratings each map is played at; optional, the page works without them.
  const [ratings, setRatings] = useState<MapRatings | null>();
  // Ground battles, or the air simulator maps (?type=air), loaded when first shown.
  const [initialParams] = useState(() => new URLSearchParams(location.search));
  const [kind, setKind] = useState<'ground' | 'air' | 'air-replay'>(() => {
    const type = initialParams.get('type');
    return type === 'air' || type === 'air-replay' ? type : 'ground';
  });
  const [airBattle, setAirBattle] = useState(false);
  const [airMapId, setAirMapId] = useState(() => initialParams.get('type') === 'air-replay' ? initialParams.get('map') ?? '' : '');
  // The mission chosen on the air map, or asked for in the address; empty: the map's first with objects.
  const [airMissionId, setAirMissionId] = useState(() => initialParams.get('type') === 'air-replay' ? (initialParams.get('mission') ?? '').toLowerCase() : '');
  const [air, setAir] = useState<AirSimData | null>(null);
  const [airError, setAirError] = useState('');
  const [airRatings, setAirRatings] = useState<AirRatings | null>();
  const inAirMode = kind !== 'ground';
  // The game's own ranges (map preferences screen); they win over samples for their mode.
  const [gameRatings, setGameRatings] = useState<GameRatings | null>();

  useEffect(() => {
    if (!inAirMode) return;
    const controller = new AbortController();
    fetch('/api/maps/battle-ratings?type=air', { signal: controller.signal })
      .then(async r => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!Array.isArray(data.missions)) throw Error();
        if (!controller.signal.aborted) setAirRatings(data);
      })
      .catch(() => { if (!controller.signal.aborted) setAirRatings(null); });
    return () => controller.abort();
  }, [inAirMode]);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    fetch('/maps/ground.json', { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]) })
      .then((r) => { if (!r.ok) throw Error('地图数据加载失败'); return r.json(); })
      .then((d: GroundData) => {
        if (controller.signal.aborted) return;
        if (!d?.source || !Array.isArray(d.maps) || !d.maps.length || d.maps.some(m =>
          !m?.name || !Array.isArray(m.tankMap) || !Array.isArray(m.missions) || !m.missions.length ||
          m.missions.some(task => !task?.mode || !DIFFICULTIES.some(key => task.variants?.[key]) ||
            DIFFICULTIES.some(key => {
              const v = task.variants[key];
              return v && (!v.area || !Array.isArray(v.spawns) || !Array.isArray(v.captures));
            })))) throw Error();
        const selection = resolveSelection(d, initialParams);
        setData(d);
        setMapId(selection.map?.id ?? '');
        setMissionId(selection.mission?.id ?? '');
        setDifficulty(selection.difficulty);
      })
      .catch(() => { if (!controller.signal.aborted) setError('地图数据加载失败'); });
    return () => controller.abort();
  }, [groundAttempt, initialParams]);

  useEffect(() => {
    fetch('/api/maps/battle-ratings')
      .then((r) => (r.ok ? r.json() : null))
      .then((r: MapRatings | null) => setRatings(r?.maps ? r : null))
      .catch(() => setRatings(null));
    fetch('/maps/ground-battle-ratings.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((r: GameRatings | null) => setGameRatings(r?.maps ? r : null))
      .catch(() => setGameRatings(null));
  }, []);

  const pendingTracks = useRef<AbortController | null>(null);
  useEffect(() => () => pendingTracks.current?.abort(), []);
  function cancelTracks() {
    pendingTracks.current?.abort();
    pendingTracks.current = null;
    setTrackState({});
  }
  function switchKind(next: typeof kind) {
    if (next === kind) return;
    cancelTracks();
    sharedReplayStarted.current = true;
    setKind(next);
  }
  async function loadTracks(input: string, wantedPlayer?: string, wantedAirMap?: string) {
    if (!input.trim()) return;
    pendingTracks.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    pendingTracks.current = controller;
    setTrackState({ loading: true });
    try {
      const progress = (parts: number) => { if (!signal.aborted) setTrackState({ loading: true, parts }); };
      let result = await fetchReplayTracks(input, progress, kind === 'air-replay', signal);
      if (signal.aborted) return;
      const target = data && findReplayMission(data, result);
      const airborne = result.battleKind === 'air' || (!result.battleKind &&
        target?.mission.id !== result.mission && result.players.some(p => p.lives.some(l => l.kind)) &&
        result.players.every(p => p.lives.every(l => l.kind)));
      if (airborne && kind !== 'air-replay' && (!result.missileDetailsVersion || !result.groundUnits)) result = await fetchReplayTracks(input, progress, true, signal);
      if (signal.aborted) return;
      if (!result.players.length) throw Error('这场回放中没有读到载具的走线。');
      if (!airborne && !target) throw Error('暂未收录这场回放的战场地图。');
      setAirBattle(airborne);
      if (airborne) {
        setAirMapId(wantedAirMap ?? '');
        if (!wantedAirMap) setAirMissionId('');
      }
      setKind(airborne ? 'air-replay' : 'ground');
      setTracks(result);
      setTimeMs(result.durationMs);
      setShown({ allies: airborne, enemies: airborne });
      if (!airborne && target) {
        setMapId(target.map.id);
        setMissionId(target.mission.id);
        const guessed = guessDifficulty(target.mission, result);
        if (guessed) setDifficulty(guessed);
      }
      const wanted = wantedPlayer?.toLowerCase();
      setPlayerSlot((result.players.find((p) => p.name.toLowerCase() === wanted) ?? result.players[0]).slot);
      setTrackState({});
    } catch (e) {
      if (!signal.aborted) setTrackState({ error: (e as Error).message });
    } finally {
      if (pendingTracks.current === controller) pendingTracks.current = null;
    }
  }
  const sharedReplayStarted = useRef(false);
  // A shared link (?replay=…&player=…) loads its tracks once the map data is ready.
  useEffect(() => {
    if (data && initialParams.get('replay') && !sharedReplayStarted.current) {
      sharedReplayStarted.current = true;
      loadTracks(initialParams.get('replay')!, initialParams.get('player') ?? undefined,
        initialParams.get('type') === 'air-replay' ? initialParams.get('map') ?? undefined : undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const map = data?.maps.find((m) => m.id === mapId);
  const mission = map?.missions.find((m) => m.id === missionId) ?? map?.missions[0];
  const variant = mission?.variants[difficulty] ?? (mission && DIFFICULTIES.map((d) => mission.variants[d]).find(Boolean));
  const level = map && mission ? missionLevel(map, mission) : undefined;
  const labels = useMemo(() => (map ? missionLabels(map.missions, dataLanguage) : []), [map]);

  useEffect(() => {
    if (!inAirMode || air) return;
    const controller = new AbortController();
    setAirError('');
    fetch('/maps/air-sim.json', { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]) })
      .then((r) => { if (!r.ok) throw Error('全真空战地图数据加载失败'); return r.json(); })
      .then((d: AirSimData) => {
        if (typeof d?.source?.commit !== 'string' || !Array.isArray(d.maps) || !d.maps.length || d.maps.some(m => !m?.name || !m.grid ||
          !Array.isArray(m.map) || !Array.isArray(m.tiers) || !Array.isArray(m.airfields) || !Array.isArray(m.carriers))) throw Error();
        if (!controller.signal.aborted) setAir(d);
      })
      .catch(() => { if (!controller.signal.aborted) setAirError('全真空战地图数据加载失败'); });
    return () => controller.abort();
  }, [inAirMode, air, airAttempt]);

  useEffect(() => {
    if (!map || !mission || kind === 'air') return;
    const url = new URL(location.href);
    url.searchParams.delete('type');
    url.searchParams.delete('tier');
    url.searchParams.set('map', map.id);
    url.searchParams.set('mission', mission.id);
    url.searchParams.set('d', difficulty);
    if (kind === 'air-replay') {
      url.searchParams.set('type', 'air-replay');
      for (const key of ['map','mission','d','br']) url.searchParams.delete(key);
      if (airMapId) url.searchParams.set('map', airMapId);
      if (airMissionId) url.searchParams.set('mission', airMissionId);
    }
    const player = (kind === 'air-replay') === airBattle ? tracks?.players.find((p) => p.slot === playerSlot) : undefined;
    if (tracks && player) {
      url.searchParams.set('replay', tracks.replayId);
      url.searchParams.set('player', player.name);
    } else {
      url.searchParams.delete('replay');
      url.searchParams.delete('player');
    }
    history.replaceState(null, '', url);
  }, [map, mission, difficulty, tracks, playerSlot, kind, airMapId, airMissionId]);

  function selectMap(next: GroundMap) {
    setMapId(next.id);
    // Keep the same mode type and difficulty when the new map has them.
    const same = next.missions.find((m) => m.modeKey === mission?.modeKey) ?? next.missions[0];
    setMissionId(same.id);
    if (!same.variants[difficulty]) setDifficulty(DIFFICULTIES.find((d) => same.variants[d]) ?? 'arcade');
  }

  const term = searchKey(query);
  const ranges = useMemo(() => new Map(data?.maps.map((m) => {
    const range = mapRange(gameRatings ?? null, ratings ?? null, m, difficulty);
    if (!range) return [m.id, undefined] as const;
    const source = range.source === 'game' ? '游戏内地图偏好' : `近 ${ratings!.window_days} 天 · ${range.n} 场回放`;
    return [m.id, { label: formatRange(range), source, title: `${DIFFICULTY_LABELS[difficulty]}对局权重 · ${source}` }] as const;
  })), [data, gameRatings, ratings, difficulty]);
  const visible = data?.maps.filter((m) => !term || [m.name.zh, m.name.en, m.id].some((name) => searchKey(name).includes(term))) ?? [];
  const selectedRange = ranges.get(mapId);
  const observations = map && mapRating(ratings ?? null, map, difficulty);
  const rangeDetail = selectedRange?.source ?? (ratings === undefined || gameRatings === undefined ? '正在加载权重数据…'
    : !ratings || (!gameRatings && difficulty === 'realistic') ? '权重数据暂时无法加载'
    : observations ? `近 ${ratings.window_days} 天仅 ${observations.n} 场回放，满 ${MIN_RATING_SAMPLES} 场显示范围`
    : `近 ${ratings.window_days} 天暂无该模式的回放样本`);
  const neutral = variant?.captures.filter((c) => !c.team) ?? [];
  const spawnsOf = (team: number) => variant?.spawns.filter((s) => s.team === team) ?? [];
  // Nearest distance between the two teams' spawns: how soon contact can happen.
  const spawnGap = variant && spawnsOf(1).length && spawnsOf(2).length
    ? Math.min(...spawnsOf(1).flatMap((a) => spawnsOf(2).map((b) => distance(a, b))))
    : undefined;
  // Tracks belong to the replay's map; on another map they are hidden, not misplaced.
  const replayTarget = data && tracks && !airBattle ? findReplayMission(data, tracks) : undefined;
  const replayDifficulty = replayTarget && tracks ? guessDifficulty(replayTarget.mission, tracks) : undefined;
  const showReplayView = () => {
    if (!replayTarget) return;
    setMapId(replayTarget.map.id);
    setMissionId(replayTarget.mission.id);
    if (replayDifficulty) setDifficulty(replayDifficulty);
  };
  const player = tracks?.players.find((p) => p.slot === playerSlot);
  const airHere = kind === 'air-replay' && airBattle && !!player;
  const tracksHere = airHere || (kind === 'ground' && !!player && !!replayTarget && replayTarget.map.id === map?.id && replayTarget.mission.id === mission?.id);
  // While the chosen player flies, the whole level shows; back on the ground, the tank battle.
  // Only a change between flying and driving switches, so a manual choice holds until then.
  const flying = tracksHere && !!player?.lives.some((l) => l.kind && timeMs >= l.startMs && timeMs <= l.endMs);
  useEffect(() => {
    if (tracksHere && !airHere) setFullView(flying);
  }, [flying, tracksHere, airHere]);
  const teams = useMemo(() => (tracksHere && tracks ? playerTeams(tracks, airHere ? undefined : variant) : new Map<number, number>()), [tracksHere, tracks, variant, airHere]);
  const others: TrackLine[] = useMemo(() => {
    if (!tracksHere || !tracks || !player || (!shown.allies && !shown.enemies)) return [];
    const own = teams.get(player.slot);
    if (own === undefined) return [];
    return tracks.players
      .filter((p) => p.slot !== player.slot && teams.has(p.slot))
      .filter((p) => (teams.get(p.slot) === own ? shown.allies : shown.enemies))
      .flatMap((p) =>
        p.lives.flatMap((life, i) => {
          const at = lifeAt(life, timeMs);
          return at
            ? [{
                key: `${p.slot}-${i}`,
                color: '',
                team: airHere ? (teams.get(p.slot) === own ? 1 : 2) : teams.get(p.slot),
                died: at.destroyed,
                active: at.active,
                kind: life.kind,
                label: `${p.name} · ${life.vehicleName} · ${formatClock(life.startMs)}–${formatClock(life.endMs)}`,
                points: at.points,
              }]
            : [];
        }),
      );
  }, [tracksHere, tracks, player, teams, shown, timeMs, airHere]);
  const lines: TrackLine[] = useMemo(
    () => (tracksHere && player
      ? player.lives.flatMap((life, i) => {
          const at = lifeAt(life, timeMs);
          return at
            ? [{
                key: `${player.slot}-${i}`,
                color: lifeColor(i),
                died: at.destroyed,
                active: at.active,
                kind: life.kind,
                label: `${player.name} · 第 ${i + 1} 条命 · ${life.vehicleName} · ${formatClock(life.startMs)}–${formatClock(life.endMs)}`,
                points: at.points,
              }]
            : [];
        })
      : []),
    [tracksHere, player, timeMs],
  );
  const kills = useMemo(() => (tracks && player ? playerKills(tracks, player.name) : []), [tracks, player]);
  const killMarkers = useMemo(
    () => (tracksHere
      ? kills
          .filter((k) => k.timeMs <= timeMs)
          .map((k, i) => ({ key: `kill-${i}`, x: k.x, z: k.z, label: `击毁 ${k.victim}（${k.vehicleName}） ${formatClock(k.timeMs)}` }))
      : []),
    [tracksHere, kills, timeMs],
  );
  const marks: TimelineMark[] = useMemo(
    () => (player
      ? [
          ...player.lives.flatMap((life, i) => [
            { timeMs: life.startMs, kind: 'spawn' as const, color: lifeColor(i), label: `第 ${i + 1} 条命出生：${life.vehicleName}` },
            ...(life.died ? [{ timeMs: life.endMs, kind: 'death' as const, color: '#ff4d4f', label: `第 ${i + 1} 条命被击毁：${life.vehicleName}` }] : []),
          ]),
          ...kills.map((k) => ({ timeMs: k.timeMs, kind: 'kill' as const, color: '#ffd666', label: `击毁 ${k.victim}（${k.vehicleName}）` })),
        ]
      : []),
    [player, kills],
  );

  const groundError = <div role="alert" className="maps-empty">{uiText(error)}<button onClick={() => setGroundAttempt(n => n + 1)}>{uiText('重试')}</button></div>;
  const replayForm = <>
    <form
      className="maps-replay"
      aria-label={uiText("回放走线")}
      onSubmit={(e) => {
        e.preventDefault();
        loadTracks(replayInput);
      }}
    >
      <Film size={16} aria-hidden="true" />
      <input
        aria-label={uiText("回放链接")}
        placeholder={uiText("粘贴回放链接（warthunder.com/…/replay/…）或输入回放编号")}
        value={replayInput}
        onChange={(e) => { cancelTracks(); setReplayInput(e.target.value); }}
      />
      <button type="submit" className="maps-primary" disabled={trackState.loading || !data || !replayInput.trim()}>
        {uiText(trackState.loading ? '解析中…' : '查看走线')}
      </button>
      {tracks && (kind === 'air-replay') === airBattle && (
        <>
          <select aria-label={uiText("选择玩家")} value={playerSlot ?? ''} onChange={(e) => setPlayerSlot(Number(e.target.value))}>
            {tracks.players.map((p) => (
              <option key={p.slot} value={p.slot}>{uiText(p.name)}</option>
            ))}
          </select>
          <label className="maps-replay-toggle" title={uiText("显示与该玩家同队的其他玩家走线")}>
            <input type="checkbox" checked={shown.allies} onChange={(e) => setShown((s) => ({ ...s, allies: e.target.checked }))} />{uiText("队友")}</label>
          <label className="maps-replay-toggle" title={uiText("显示对方队伍的玩家走线")}>
            <input type="checkbox" checked={shown.enemies} onChange={(e) => setShown((s) => ({ ...s, enemies: e.target.checked }))} />{uiText("敌方")}</label>
          <button type="button" aria-label={uiText("清除走线")} title={uiText("清除走线")} onClick={() => { cancelTracks(); setTracks(null); setPlayerSlot(null); setReplayInput(''); }}>
            <X size={15} />
          </button>
        </>
      )}
    </form>
    {trackState.loading && <p role="status" className="maps-replay-note">{uiText("正在下载并解析回放")}{uiText(trackState.parts ? `，已读取 ${trackState.parts} 段` : '')}…</p>}
    {uiText(trackState.error && <p role="alert" className="maps-replay-note is-error">{uiText(trackState.error)}</p>)}
  </>;

  return (
    <div className="maps-page">
      <SiteHeader current="/map/" />
      <main className="maps-main">
        <div className="maps-heading">
          <span className="maps-eyebrow">BATTLE MAPS // {uiText(kind === 'air' ? 'AIR SIMULATOR' : kind === 'air-replay' ? 'AIR REPLAY' : 'GROUND')}</span>
          <h1>{uiText("战场地图")}</h1>
          <div className="maps-segment maps-kind" role="group" aria-label={uiText("战斗类型")}>
            <button type="button" aria-pressed={kind === 'ground'} onClick={() => switchKind('ground')}>{uiText("陆战")}</button>
            <button type="button" aria-pressed={kind === 'air-replay'} onClick={() => switchKind('air-replay')}>{uiText("空战回放")}</button>
            <button type="button" aria-pressed={kind === 'air'} onClick={() => switchKind('air')}>{uiText("全真空战")}</button>
          </div>
          <p>
            {uiText(kind === 'air'
              ? '空战全真（无间断作战）地图：游戏网格、双方机场与 CCRP 标点。'
              : kind === 'air-replay' ? '选择空战地图，或载入回放查看飞机与导弹航迹。' : '陆战随机战斗地图：按模式与难度查看战场范围、网格、据点和双方出生点。')}
          </p>
        </div>
        {kind === 'air-replay' ? (
          <AirBattleMaps ratings={airRatings} mapId={airMapId} onSelect={(id) => { setAirMapId(id); setAirMissionId(''); }} mission={airMissionId} onMission={setAirMissionId} form={<>{replayForm}{error && groundError}</>}
            replay={airHere && tracks && player ? { tracks, slot: player.slot, timeMs, onTime: setTimeMs, air, ground: data, lines: [...others, ...lines], marks } : null} />
        ) : kind === 'air' ? (
          airError ? <div role="alert" className="maps-empty">{uiText(airError)}<button onClick={() => setAirAttempt(n => n + 1)}>{uiText("重试")}</button></div> : air ? <AirMaps data={air} ratings={airRatings} /> : <div role="status" className="maps-empty">{uiText("正在加载全真空战地图…")}</div>
        ) : error ? groundError : !data || !map || !mission || !variant || !level ? <div role="status" className="maps-empty">{uiText("正在加载地图数据…")}</div> : (
          <div className="maps-layout maps-ground-layout">
            <aside className="maps-list" aria-label={uiText("地图列表")}>
              <label className="maps-search">
                <Search size={15} aria-hidden="true" />
                <input type="search" placeholder={uiText("搜索地图…")} aria-label={uiText("搜索地图")} value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
              <select className="maps-select" aria-label={uiText("选择地图")} value={map.id} onChange={(e) => selectMap(data.maps.find((m) => m.id === e.target.value)!)}>
                {data.maps.map((m) => <option key={m.id} value={m.id}>{localizedName(m.name)}{uiText(ranges.get(m.id) && ` · ${ranges.get(m.id)!.label}`)}</option>)}
              </select>
              <nav className="maps-items">
                {visible.map((m) => (
                  <MapListItem key={m.id} name={m.name} selected={m.id === map.id}
                    rating={ranges.get(m.id)} onSelect={() => selectMap(m)} />
                ))}
                {!visible.length && <p className="maps-muted">{uiText("没有匹配的地图")}</p>}
              </nav>
              <p className="maps-count">{data.maps.length}{uiText(" 张陆战地图")}</p>
            </aside>

            <section className="maps-stage" aria-label={uiText("战术地图")}>
              {replayForm}
              {tracks && replayTarget && !tracksHere && (
                <p className="maps-replay-note">{uiText("走线属于「")}{localizedName(replayTarget.map.name)} · {localizedName(replayTarget.mission.mode)}{uiText("」，当前地图或模式不同，已隐藏。")}<button type="button" className="maps-link" onClick={showReplayView}>{uiText("切换到回放的地图和模式")}</button>
                </p>
              )}
              {!tracksHere && <div className="maps-toolbar">
                <div className="maps-tabs" role="group" aria-label={uiText("模式")}>
                  {map.missions.map((m, i) => (
                    <button key={m.id} type="button" aria-pressed={m.id === mission.id} onClick={() => { setMissionId(m.id); if (!m.variants[difficulty]) setDifficulty(DIFFICULTIES.find((d) => m.variants[d]) ?? 'arcade'); }}>
                      {uiText(labels[i])}
                    </button>
                  ))}
                </div>
                <div className="maps-segment" role="group" aria-label={uiText("难度")}>
                  {DIFFICULTIES.map((d) => (
                    <button key={d} type="button" aria-pressed={d === difficulty} disabled={!mission.variants[d]} onClick={() => setDifficulty(d)}>
                      {uiText(DIFFICULTY_LABELS[d])}
                    </button>
                  ))}
                </div>
              </div>}
              <MapView variant={variant} level={level} layers={layers} tracks={[...others, ...lines]} kills={killMarkers} full={fullView ? { airfields: map.airfields ?? [], helipads: map.helipads ?? [] } : undefined} title={uiText(`${localizedName(map.name)} ${labels[map.missions.indexOf(mission)]} ${uiText(DIFFICULTY_LABELS[difficulty])} 战术地图`)}
                corner={
                  <div className="maps-layers" role="group" aria-label={uiText("图层")}>
                    <button type="button" className="maps-full-toggle" aria-pressed={fullView} title={uiText("显示整张地图：固定翼机场与直升机停机坪")} onClick={() => setFullView((v) => !v)}>
                      <Maximize2 size={13} aria-hidden="true" />{uiText("完整地图")}</button>
                    {LAYER_LABELS.map(([key, label]) => {
                      // The whole level has no grid, zones or tank spawns; its picture is the level map.
                      const off = fullView ? key !== 'image' || !level.fullImage : key === 'image' && !level.image;
                      return (
                        <label key={key} className={off ? 'is-disabled' : ''}>
                          <input type="checkbox" checked={layers[key] && !off} disabled={off} onChange={(e) => setLayers((l) => ({ ...l, [key]: e.target.checked }))} />
                          {uiText(label)}
                        </label>
                      );
                    })}
                    <span className="maps-hint">{uiText("滚轮或双击缩放")}<br />{uiText("拖动平移")}</span>
                  </div>
                }
              >

                {tracksHere && tracks && (
                  <TrackTimeline durationMs={tracks.durationMs} timeMs={timeMs} onTime={setTimeMs} marks={marks} />
                )}
              </MapView>
            </section>

            <section className="maps-panel" aria-label={uiText("地图信息")}>
              <h2>{localizedName(map.name)}</h2>
              <p className="maps-sub"><TextGroups text={`${uiText(labels[map.missions.indexOf(mission)])} · ${uiText(DIFFICULTY_LABELS[difficulty])}`} /></p>
              <dl className="maps-facts">
                <div><dt>{uiText(`${DIFFICULTY_LABELS[difficulty]}对局权重`)}</dt><dd><TextGroups text={(selectedRange ? uiText(selectedRange.label) + ' · ' : '') + uiText(rangeDetail)} /></dd></div>
                <div><dt>{uiText("战场范围")}</dt><dd><TextGroups text={`${Math.round(variant.area.w)} × ${Math.round(variant.area.h)}${uiText(" 米")}`} /></dd></div>
                <div><dt>{uiText("网格边长")}</dt><dd>{Math.round(variant.area.w / 10)}{uiText(" 米")}</dd></div>
                {spawnGap !== undefined && <div><dt>{uiText("双方出生点最近")}</dt><dd><TextGroups text={uiText((spawnGap / 1000).toFixed(2)) + uiText(" 公里")} /></dd></div>}
                <div><dt>{uiText("底图")}</dt><dd><TextGroups text={uiText(level.image ? '游戏战术地图' : '暂无，仅显示网格')} /></dd></div>
              </dl>
              {tracksHere && player && (
                <>
                  <h3>{uiText("走线 · ")}{uiText(player.name)}</h3>
                  <ol className="maps-lives">
                    {player.lives.map((life, i) => (
                      <li key={i} className={timeMs >= life.startMs && timeMs < life.endMs ? 'is-active' : timeMs < life.startMs ? 'is-future' : ''}>
                        <i style={{ background: lifeColor(i) }} aria-hidden="true" />
                        <div>
                          <b>
                            {uiText(life.vehicleName)}
                            {life.kind && <em className="maps-life-kind">{uiText(life.kind === 'helicopter' ? '直升机' : '飞机')}</em>}
                          </b>
                          <span>{uiText(formatClock(life.startMs))}–{uiText(formatClock(life.endMs))}</span>
                          <small className={life.died ? 'is-death' : ''}>
                            {uiText(life.died
                              ? `被击毁${life.killedBy?.player ? `：${life.killedBy.player}` : ''}${life.killedBy?.vehicleName ? `（${life.killedBy.vehicleName}）` : ''}`
                              : '存活至战斗结束或离开')}
                          </small>
                        </div>
                      </li>
                    ))}
                  </ol>
                  {player.lives.some((l) => l.kind) && !fullView && (
                    <button type="button" className="maps-air-hint" onClick={() => setFullView(true)}>{uiText("飞行走线常超出坦克战场，点此在完整地图中查看")}</button>
                  )}
                  {player.lives.some((l) => l.kind) && <p className="maps-muted">{uiText("时间轴走到驾驶飞机或直升机的时段时，地图会自动缩小显示完整地图；回到地面载具时自动切回。")}</p>}
                  {kills.length > 0 && (
                    <>
                      <h3>{uiText("击毁 · ")}{kills.length}{uiText(" 个目标")}</h3>
                      <ul className="maps-kills">
                        {kills.map((k, i) => (
                          <li key={i} className={k.timeMs > timeMs ? 'is-future' : ''}>
                            <span>{uiText(formatClock(k.timeMs))}</span>
                            <b>{uiText(k.victim)}（{uiText(k.vehicleName)}）</b>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  {!tracks!.complete && <p className="maps-muted">{uiText("回放较长，只读取了前一部分。")}</p>}
                  <p className="maps-muted">{uiText("每条命一种颜色，● 为出生位置，✕ 为被击毁位置，黄色圆环为击毁敌方的位置。飞机与直升机为虚线，位置约每秒一个点。")}</p>
                </>
              )}
              {fullView && (
                <>
                  <h3>{uiText("空军基地")}</h3>
                  <ul className="maps-points">
                    {[1, 2].flatMap((team) => [
                      ...(map.airfields ?? []).filter((a) => a.team === team).map((a, i) => (
                        <li key={`af${team}-${i}`} className={`team-${team}`}>
                          <b>{uiText("队伍 ")}{team}{uiText(" 机场")}</b>
                          <span>{uiText(a.ranks === 'low' ? '低等级' : a.ranks === 'high' ? '中高等级' : '')}</span>
                          <small>{uiText("距战场 ")}{uiText((distance(a, variant.area) / 1000).toFixed(1))}{uiText(" 公里")}</small>
                        </li>
                      )),
                      ...(map.helipads ?? []).filter((h) => h.team === team).map((h, i) => (
                        <li key={`hp${team}-${i}`} className={`team-${team}`}>
                          <b>{uiText("队伍 ")}{team}{uiText(" 直升机")}</b>
                          <span>{uiText(h.rear ? '后方' : '前沿')}</span>
                          <small>{uiText("距战场 ")}{uiText((distance(h, variant.area) / 1000).toFixed(1))}{uiText(" 公里")}</small>
                        </li>
                      )),
                    ])}
                  </ul>
                  {!(map.airfields ?? []).length && !(map.helipads ?? []).length && <p className="maps-muted">{uiText("这张地图的任务文件中没有机场和停机坪数据。")}</p>}
                  <p className="maps-muted">{uiText("机场按房间等级分低等级与中高等级两处；直升机分前沿与后方停机坪。黄色方框为坦克战场范围。")}</p>
                </>
              )}
              {variant.captures.length > 0 && <>
                <h3>{uiText("据点")}</h3>
                <ul className="maps-points">
                  {variant.captures.map((c, i) => (
                    <li key={i} className={`team-${c.team}`}>
                      <b>{uiText(c.label || (c.team === 1 ? '队伍 1 据点' : '队伍 2 据点'))}</b>
                      <span>{uiText(gridCell(variant.area, c.x, c.z) ?? '战场外')}</span>
                      <small>{uiText(c.shape === 'box' ? `${Math.round(c.w!)} × ${Math.round(c.h!)} 米` : c.shape === 'ellipse' ? `半轴 ${Math.round(c.rx!)} × ${Math.round(c.rz!)} 米` : `半径 ${Math.round(c.r)} 米`)}</small>
                    </li>
                  ))}
                </ul>
                {neutral.length > 1 && <p className="maps-muted">{uiText("据点间距：")}{neutral.slice(1).map((c, i) =>
                  `${neutral[i].label}–${c.label} ${Math.round(distance(neutral[i], c))} ${uiText('米')}`,
                ).join(chineseSite ? '，' : ', ')}</p>}
              </>}
              <h3>{uiText("出生点")}</h3>
              <ul className="maps-points">
                {[1, 2].map((team) => (
                  <li key={team} className={`team-${team}`}>
                    <b>{uiText("队伍 ")}{team}</b>
                    <span>{uiText(spawnsOf(team).map((s) => gridCell(variant.area, s.x, s.z) ?? '战场外').join('、') || '—')}</span>
                  </li>
                ))}
              </ul>
              <ul className="maps-legend">
                <li><i className="lg-capture" />{uiText("中立据点")}</li>
                <li><i className="lg-team-1" />{uiText("队伍 1")}</li>
                <li><i className="lg-team-2" />{uiText("队伍 2")}</li>
                <li><i className="lg-outside" />{uiText("战场外")}</li>
              </ul>
              <p className="maps-note">{uiText("战场范围、据点与出生点取自游戏任务文件（")}{uiText(data.source.version ? `版本 ${data.source.version}` : '拆包数据')}{closeUp(uiText("），与游戏内简报地图一致；匹配时实际出现哪些模式由服务器决定。 底图为游戏内战术地图，版权归 Gaijin Entertainment 所有。"))}</p>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

renderSite(<StrictMode><VehicleNamesProvider><MapsPage /></VehicleNamesProvider></StrictMode>);
