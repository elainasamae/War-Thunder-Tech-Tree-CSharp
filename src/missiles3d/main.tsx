import { uiText } from '../shared/site-language';
import { sortByName } from '../shared/search-key';
import { SiteHeader } from '../shared/SiteHeader';
import { BallisticViews } from '../shared/BallisticViews';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { renderSite } from '../shared/render-site';
import { useVehicleNames, VehicleNamesProvider } from '../shared/vehicle-display-names';
import {
  ArrowUpRight,
  Box,
  Crosshair,
  Focus,
  LockKeyhole,
  Move3D,
  Pause,
  Play,
  RotateCcw,
  UnlockKeyhole,
} from 'lucide-react';
import { Scene3D, type SceneHandle, type View } from './Scene3D';
import {
  AXES,
  INITIAL,
  FLIGHT_DEFAULTS,
  constrainMove,
  constrainCoordinate,
  distance,
  effectiveLocks,
  lineOfSight,
  angleDirection,
  launchBlocked,
  launchLimit,
  needsLaunchRadar,
  type Aircraft,
  simulateScene,
  type Points,
  type PointId,
  type Locks,
  type DragMode,
  type Vec3,
  type FlightSettings,
} from './geometry';
import { matchesMissile, type Missile } from '../missiles/physics';
import { CATALOGS, loadCatalog, missileModes, queryMode } from '../missiles/catalog';
import { useMissileNames } from '../missiles/useMissileNames';
import { sampleAtTime } from '../missiles/telemetry';
import './style.css';

const format = (n: number, digits = 0) =>
  n.toLocaleString('zh-CN', { maximumFractionDigits: digits });
const coord = (n: number) => String(Math.round(n * 10) / 10);
const other = (id: PointId): PointId => (id === 'launcher' ? 'target' : 'launcher');
const spanText = (l: [number, number]) => (l[0] === -l[1] ? `±${l[1]}°` : `${l[0]}°～${l[1]}°`);
/** What launch directions the game allows for this missile (and launch aircraft), in words. */
function launchHint(missile: Missile, aircraft: Aircraft | null) {
  if (aircraft && needsLaunchRadar(missile)) {
    const { radar } = aircraft;
    const own = launchLimit(missile);
    const inertial = !!(missile.rocket.guidance?.inertialNavigation || missile.rocket.guidance?.inertialGuidance);
    const extra = own && (!inertial || missile.rocket.guidance?.launchAngleMax !== undefined)
      ? `，且偏离发射方向不超过 ${own.horizontal === own.vertical ? `${own.horizontal}°` : `水平 ${own.horizontal}°、垂直 ${own.vertical}°`}`
      : '';
    return `可发射范围：目标在载机雷达跟踪范围内（机头方位 ${spanText(radar.azimuth)}、俯仰 ${spanText(radar.elevation)}、${(radar.range / 1000).toFixed(0)} km 内）${extra}`;
  }
  const limit = launchLimit(missile);
  if (!limit) return '';
  const { horizontal, vertical, source } = limit;
  return `可发射范围：目标偏离发射方向不超过 ${horizontal === vertical ? `${horizontal}°` : `水平 ${horizontal}°、垂直 ${vertical}°`}（游戏数据 ${source === 'lockAngleMax' ? '导引头锁定角' : '最大离轴发射角'}）`;
}
function PointCard({
  id,
  point,
  locks,
  active,
  select,
  freeze,
  commit,
}: {
  id: PointId;
  point: Vec3;
  locks: Locks;
  active: boolean;
  select: () => void;
  freeze: (axis: number) => void;
  commit: (desired: Vec3, axis: number) => Vec3;
}) {
  const [draft, setDraft] = useState(point.map(coord));
  useEffect(() => setDraft(point.map(coord)), [point]);
  const name = id === 'launcher' ? '发射点' : '目标点';
  const apply = (axis: number) => {
    if (draft[axis] === coord(point[axis])) return;
    const desired = [...point] as Vec3;
    desired[axis] = draft[axis].trim() === '' ? NaN : Number(draft[axis]);
    const accepted = commit(desired, axis);
    setDraft(accepted.map(coord));
  };
  return (
    <section className={`point-card ${id} ${active ? 'selected' : ''}`}>
      <button className="point-heading" onClick={select} aria-pressed={active}>
        <span className="point-dot" />
        <strong>{uiText(name)}</strong>
        <small>{uiText(active ? '正在摆放' : '点击选择')}</small>
      </button>
      <div className="coordinates">
        {AXES.map((axis, i) => (
          <div className="coord-field" key={axis}>
            <label className={axis.toLowerCase()} htmlFor={`${id}-${axis}`}>
              {uiText(axis)}
              {i === 1 && <small>{uiText("高度")}</small>}
            </label>
            <div className="coord-input">
              <input
                id={`${id}-${axis}`}
                data-testid={`${id}-${axis}`}
                aria-label={uiText(`${name} ${axis} 坐标`)}
                type="number"
                step="100"
                value={draft[i]}
                disabled={locks[i]}
                onFocus={select}
                onChange={(e) => setDraft(draft.map((v, j) => (i === j ? e.target.value : v)))}
                onBlur={() => apply(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
              />
              <span>m</span>
            </div>
            <button
              className={`axis-lock ${locks[i] ? 'locked' : ''}`}
              title={uiText(locks[i] ? `解除 ${name} ${axis} 坐标锁定` : `固定 ${name} ${axis} 坐标`)}
              aria-label={uiText(`固定 ${name} ${axis} 坐标`)}
              aria-pressed={locks[i]}
              onClick={() => freeze(i)}
            >
              {locks[i] ? <LockKeyhole size={14} /> : <UnlockKeyhole size={14} />}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function App() {
  const vehicleNames = useVehicleNames();
  const { missileName, chinese } = useMissileNames();
  const [initialMode] = useState(queryMode);
  const defaultId = (models: Missile[]) => {
    const { selected, category } = CATALOGS[initialMode];
    return selected.find(id => models.some(m => m.id === id)) ??
      models.find(m => m.category === category)?.id ?? models[0]?.id ?? selected[0];
  };
  const initialPoints: Points =
    initialMode === 'sam' ? { launcher: [0, 0, 0], target: [10000, 3000, 0] } : INITIAL;
  const initialSettings: FlightSettings =
    initialMode === 'sam'
      ? { ...FLIGHT_DEFAULTS, launchSpeed: 0, targetSpeed: 900, targetHeading: 90 }
      : FLIGHT_DEFAULTS;
  const [missiles, setMissiles] = useState<Missile[]>([]),
    [missileId, setMissileId] = useState(CATALOGS[initialMode].selected[0]);
  const [query, setQuery] = useState(''),
    [fetchError, setFetchError] = useState(''),
    [retry, setRetry] = useState(0);
  const [points, setPoints] = useState<Points>(structuredClone(initialPoints)),
    pointsRef = useRef(points);
  const [committed, setCommitted] = useState(points);
  const [active, setActive] = useState<PointId>('launcher'),
    activeRef = useRef(active);
  activeRef.current = active;
  const [locks, setLocks] = useState<Record<PointId, Locks>>({
    launcher: [false, false, false],
    target: [false, false, false],
  });
  const locksRef = useRef(locks);
  locksRef.current = locks;
  const [mode, setMode] = useState<DragMode>('free'),
    modeRef = useRef(mode);
  modeRef.current = mode;
  const [radius, setRadius] = useState<number | null>(null),
    radiusRef = useRef(radius);
  radiusRef.current = radius;
  const [radiusDraft, setRadiusDraft] = useState(
    coord(distance(initialPoints.launcher, initialPoints.target)),
  );
  const [settings, setSettings] = useState<FlightSettings>(initialSettings);
  // Components of the launch direction held while the yellow arrow is dragged.
  const [aimLocks, setAimLocks] = useState<Locks>([false, false, false]);
  const [dragging, setDragging] = useState(false),
    draggingRef = useRef(false);
  const [message, setMessage] = useState('');
  const [time, setTime] = useState(0),
    [playing, setPlaying] = useState(false),
    [rate, setRate] = useState(2);
  const sceneRef = useRef<SceneHandle>(null);
  const [view, setView] = useState<View>('perspective');
  useEffect(() => {
    const controller = new AbortController();
    setFetchError('');
    Promise.all(missileModes.map(mode => loadCatalog(mode, controller.signal)))
      .then((datasets) => {
        if (controller.signal.aborted) return;
        const all = datasets.flatMap((data, i) =>
          data.missiles.map((m) => ({
            ...m,
            category: CATALOGS[missileModes[i]].category,
          })),
        );
        const models = [...new Map(all.map((m) => [m.id, m])).values()];
        setMissiles(models);
        setMissileId(defaultId(models));
      })
      .catch(() => {
        if (!controller.signal.aborted) setFetchError('导弹参数加载失败，请重试。');
      });
    return () => controller.abort();
  }, [retry]);
  // Launch aircraft (optional): its radar decides whether a radar / datalink missile can be fired.
  const [aircraftList, setAircraftList] = useState<Aircraft[]>([]);
  const [aircraftId, setAircraftId] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/aircraft-radars.json', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : { aircraft: [] }))
      .then((d: { aircraft: Aircraft[] }) => {
        if (controller.signal.aborted || !Array.isArray(d?.aircraft)) return;
        setAircraftList(d.aircraft.filter(a => typeof a?.id === 'string' && typeof a.name === 'string' &&
          typeof a.radar?.name === 'string' && Number.isFinite(a.radar.range) &&
          [a.radar.azimuth, a.radar.elevation].every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(Number.isFinite))));
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  const aircraft = aircraftList.find((a) => a.id === aircraftId) ?? null;
  const displayReport = (report?: string) => aircraft && report
    ? report.replace(`载机${aircraft.name}的雷达`, () => `载机${vehicleNames.label(aircraft.id, aircraft.name)}的雷达`)
    : report;
  const missile = missiles.find((m) => m.id === missileId);
  const matching = missiles.filter((m) => matchesMissile(m, query));
  const options = sortByName(
    missiles.filter((m) => m.id === missileId || matching.includes(m)),
    (m) => uiText(missileName(m)),
  );
  const flight = useMemo(() => {
    if (!missile || distance(committed.launcher, committed.target) < 20) return null;
    return simulateScene(missile, committed, settings, aircraft);
  }, [missile, committed, settings, aircraft]);
  const duration = flight?.samples.at(-1)?.t ?? 0;
  useEffect(() => {
    setTime(0);
    setPlaying(false);
  }, [flight]);
  useEffect(() => {
    if (!playing || dragging) return;
    let previous = performance.now(),
      raf = 0;
    const step = (now: number) => {
      const elapsed = Math.min((now - previous) / 1000, 0.1) * rate;
      previous = now;
      setTime((t) => Math.min(duration, t + elapsed));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, dragging, duration, rate]);
  useEffect(() => {
    if (time >= duration && duration > 0) setPlaying(false);
  }, [time, duration]);

  const move = useCallback((id: PointId, desired: Vec3, drag = false, axis?: number): Vec3 => {
    const current = pointsRef.current;
    const frozen = drag
      ? effectiveLocks(locksRef.current[id], modeRef.current)
      : locksRef.current[id];
    const result =
      axis === undefined
        ? constrainMove(current[id], desired, current[other(id)], frozen, radiusRef.current)
        : constrainCoordinate(
            current[id],
            axis,
            desired[axis],
            current[other(id)],
            frozen,
            radiusRef.current,
          );
    setMessage(result.error ?? '');
    if (!result.error) {
      const next = { ...current, [id]: result.position };
      pointsRef.current = next;
      setPoints(next);
      setPlaying(false);
      if (!drag) setCommitted(next);
    }
    return result.position;
  }, []);
  const onDrag = useCallback((value: boolean) => {
    draggingRef.current = value;
    setDragging(value);
    setPlaying(false);
    if (!value) setCommitted(pointsRef.current);
  }, []);
  const freeze = (id: PointId, axis: number) => {
    setLocks((l) => ({ ...l, [id]: l[id].map((v, i) => (i === axis ? !v : v)) as Locks }));
    setMessage('');
  };
  const lockDistance = () => {
    if (radius !== null) {
      setRadius(null);
      radiusRef.current = null;
      setMessage('');
      return;
    }
    const r = distance(pointsRef.current.launcher, pointsRef.current.target);
    setRadius(r);
    radiusRef.current = r;
    setRadiusDraft(coord(r));
    setMessage('');
  };
  const applyDistance = () => {
    const r = radiusDraft.trim() === '' ? NaN : Number(radiusDraft);
    if (!Number.isFinite(r) || r < 20 || r > 200000) {
      setMessage('锁定距离需在 20–200,000 米之间');
      return;
    }
    const id = activeRef.current,
      current = pointsRef.current;
    const result = constrainMove(
      current[id],
      current[id],
      current[other(id)],
      locksRef.current[id],
      r,
    );
    if (result.error) {
      setMessage(result.error);
      return;
    }
    setRadius(r);
    radiusRef.current = r;
    move(id, result.position);
    setRadiusDraft(coord(r));
  };
  const reset = () => {
    const next = structuredClone(initialPoints);
    pointsRef.current = next;
    setPoints(next);
    setCommitted(next);
    setRadius(null);
    radiusRef.current = null;
    setLocks({ launcher: [false, false, false], target: [false, false, false] });
    setMode('free');
    setActive('launcher');
    setSettings(initialSettings);
    setMissileId(defaultId(missiles));
    setAircraftId('');
    setAimLocks([false, false, false]);
    setQuery('');
    setTime(0);
    setPlaying(false);
    setMessage('');
    setView('perspective');
    requestAnimationFrame(() => sceneRef.current?.view('perspective'));
  };
  const sample = flight ? sampleAtTime(flight, time) : null;
  // The launch direction the yellow arrow shows: at the target, or as set by hand.
  const sight = lineOfSight(points);
  const aimNow = settings.autoAim
    ? { heading: sight.heading, pitch: sight.elevation }
    : { heading: settings.heading, pitch: settings.pitch };
  const blocked = missile ? launchBlocked(missile, points, settings, aircraft) : null;
  const separation = distance(points.launcher, points.target);
  const horizontal = Math.hypot(
    points.target[0] - points.launcher[0],
    points.target[2] - points.launcher[2],
  );
  const freeCount = effectiveLocks(locks[active], mode).filter((v) => !v).length;

  return (
    <div className="app">
      <SiteHeader current="/missiles/" />
      <div className="topbar">
        <div className="brand-icon">
          <Box size={24} />
        </div>
        <div>
          <div className="eyebrow">
            MISSILE LAB <span>3D</span>
          </div>
          <h1>{uiText("三维弹道")}</h1>
        </div>
        <button className="button reset" onClick={reset}>
          <RotateCcw size={15} />{uiText("重置场景")}</button>
      </div>
      <BallisticViews
        current="3d"
        type={
          missileModes.find((mode) => CATALOGS[mode].category === missile?.category) ?? initialMode
        }
      />
      <main className="workspace">
        <aside className="panel">
          <div className="section-heading">
            <Move3D size={18} />
            <h2>{uiText("摆放点位")}</h2>
            <span>{uiText("单位：米")}</span>
          </div>
          <p className="muted intro">{uiText("选中一个点，拖动场景内的箭头；坐标输入后按回车或移出输入框。")}</p>
          {(['launcher', 'target'] as PointId[]).map((id) => (
            <PointCard
              key={id}
              id={id}
              point={points[id]}
              locks={locks[id]}
              active={active === id}
              select={() => setActive(id)}
              freeze={(axis) => freeze(id, axis)}
              commit={(desired, axis) => move(id, desired, false, axis)}
            />
          ))}
          <div className="drag-control">
            <label htmlFor="drag-mode">{uiText("拖动方式")}</label>
            <select
              id="drag-mode"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as DragMode);
                setMessage('');
              }}
            >
              <option value="free">{uiText("自由移动")}</option>
              <option value="X">{uiText("仅沿 X 轴")}</option>
              <option value="Y">{uiText("仅沿 Y 轴（高度）")}</option>
              <option value="Z">{uiText("仅沿 Z 轴")}</option>
            </select>
          </div>
          <div className={`distance-control ${radius !== null ? 'enabled' : ''}`}>
            <label className="check-row">
              <input
                data-testid="distance-lock"
                type="checkbox"
                checked={radius !== null}
                onChange={lockDistance}
              />
              <LockKeyhole size={15} />
              <strong>{uiText("锁定双方距离")}</strong>
            </label>
            <p className="muted">{uiText("约束初始摆放的三维直线距离，另一点保持原位。")}</p>
            {radius !== null && (
              <div className="distance-edit">
                <input
                  aria-label={uiText("锁定距离")}
                  type="number"
                  min="20"
                  max="200000"
                  value={radiusDraft}
                  onChange={(e) => setRadiusDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyDistance();
                  }}
                />
                <span>m</span>
                <button onClick={applyDistance}>{uiText("应用")}</button>
              </div>
            )}
            {radius !== null && freeCount === 1 && (
              <p className="constraint-tip">{uiText("当前只允许沿一轴移动，固定距离后仅有两个可用位置。切换自由移动可沿等距圆或球面摆放。")}</p>
            )}
            {freeCount === 0 && (
              <p className="constraint-tip">{uiText("当前点的三个坐标均已固定，请解除坐标锁或切换拖动方式。")}</p>
            )}
          </div>
          <div className="section-heading conditions-heading">
            <Crosshair size={17} />
            <h2>{uiText("飞行条件")}</h2>
          </div>
          <label className="field-label" htmlFor="missile-search">{uiText("导弹型号")}</label>
          <input
            id="missile-search"
            className="missile-search"
            type="search"
            aria-label={uiText("搜索三维导弹型号")}
            placeholder={uiText("搜索 AIM-120、R-73、AGM-65…")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            id="missile"
            value={missileId}
            onChange={(e) => {
              const next = missiles.find((m) => m.id === e.target.value);
              if (next?.category === 'surface-to-air' && missile?.category !== 'surface-to-air')
                setSettings((s) => ({ ...s, launchSpeed: 0 }));
              else if (
                next?.category !== 'surface-to-air' &&
                missile?.category === 'surface-to-air'
              )
                setSettings((s) => ({ ...s, launchSpeed: Math.max(100, s.launchSpeed) }));
              setMissileId(e.target.value);
            }}
          >
            {!missiles.length && (
              <option value={missileId}>{uiText(fetchError ? '型号加载失败' : '正在加载导弹…')}</option>
            )}
            {missileModes.map((mode) => (
              <optgroup key={mode} label={uiText(CATALOGS[mode].label)}>
                {options
                  .filter((m) => m.category === CATALOGS[mode].category)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {uiText(missileName(m))}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <p className="catalog-note">
            {uiText(query
              ? `${matching.length} 个匹配型号 · 当前型号保留显示`
              : `可用 ${missiles.length} 个型号 · 空空 / 空对地 / 地对空`)}
          </p>
          {uiText(fetchError && (
            <div className="catalog-error" role="alert">
              {uiText(fetchError)}
              <button onClick={() => setRetry((n) => n + 1)}>{uiText("重新加载")}</button>
            </div>
          ))}
          <label className="field-label" htmlFor="launch-aircraft">{uiText("载机")}</label>
          <select id="launch-aircraft" aria-label={uiText("载机")} value={aircraftId} onChange={(e) => setAircraftId(e.target.value)}>
            <option value="">{uiText("不指定（仅按导弹参数判断）")}</option>
            {aircraftList.map((a) => (
              <option key={a.id} value={a.id}>
                {uiText(vehicleNames.label(a.id, chinese ? a.name : a.nameEn || a.name))}
                {uiText(a.radar.name ? ` · ${a.radar.name}` : '')}
              </option>
            ))}
          </select>
          {aircraft && (
            <p className="catalog-note">
              {uiText(`雷达 ${aircraft.radar.name || '—'}：跟踪方位 ${spanText(aircraft.radar.azimuth)}、俯仰 ${spanText(aircraft.radar.elevation)}，最大探测 ${(aircraft.radar.range / 1000).toFixed(0)} km`)}
              {uiText(missile && !needsLaunchRadar(missile) ? '；该导弹不依赖载机雷达' : '')}
            </p>
          )}
          {missile?.category === 'air-to-ground' && (
            <button
              className="ground-button"
              onClick={() => {
                setActive('target');
                move('target', [points.target[0], 0, points.target[2]], false, 1);
              }}
            >{uiText("将目标点放至地面 ")}<ArrowUpRight size={13} />
            </button>
          )}
          {missile?.category === 'surface-to-air' && (
            <>
              <button
                className="ground-button"
                onClick={() => {
                  setActive('launcher');
                  move('launcher', [points.launcher[0], 0, points.launcher[2]], false, 1);
                  setSettings((s) => ({ ...s, launchSpeed: 0 }));
                }}
              >{uiText("将发射点放至地面 ")}<ArrowUpRight size={13} />
              </button>
              <p className="catalog-note">{uiText("平台速度可为 0；弹射初速采用导弹参数，制导为近似模拟。")}</p>
            </>
          )}
          <div className="flight-fields">
            <label>
              {uiText(missile?.category === 'surface-to-air' ? '发射平台速度' : '发射速度')}{' '}
              <span>km/h</span>
              <input
                aria-label={uiText(missile?.category === 'surface-to-air' ? '发射平台速度' : '发射速度')}
                type="number"
                value={settings.launchSpeed}
                min={missile?.category === 'surface-to-air' ? 0 : 100}
                max="3000"
                step="100"
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    launchSpeed: Math.min(
                      3000,
                      Math.max(
                        missile?.category === 'surface-to-air' ? 0 : 100,
                        Number(e.target.value),
                      ),
                    ),
                  }))
                }
              />
            </label>
            <label>{uiText("目标速度 ")}<span>km/h</span>
              <input
                aria-label={uiText("目标速度")}
                type="number"
                value={settings.targetSpeed}
                min="0"
                max="3000"
                step="100"
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    targetSpeed: Math.min(3000, Math.max(0, Number(e.target.value))),
                  }))
                }
              />
            </label>
          </div>
          {settings.targetSpeed > 0 && (
            <label className="setting-row">{uiText("目标水平航向")}{' '}
              <input
                aria-label={uiText("目标水平航向")}
                type="number"
                value={settings.targetHeading}
                min="-360"
                max="360"
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    targetHeading: Math.min(360, Math.max(-360, Number(e.target.value))),
                  }))
                }
              />
              <span>{uiText("°，0° 沿 +X")}</span>
            </label>
          )}
          <label className="check-row aim">
            <input
              type="checkbox"
              checked={settings.autoAim}
              onChange={(e) => {
                const autoAim = e.target.checked;
                // Manual aim starts from the current line of sight so the trajectory does not jump.
                const sight = lineOfSight(points);
                setSettings((s) => (autoAim ? { ...s, autoAim } : { ...s, autoAim, heading: Math.round(sight.heading), pitch: Math.round(sight.elevation) }));
              }}
            />{uiText("发射方向自动对准目标")}</label>
          <div className="aim-locks" role="group" aria-label={uiText("拖动黄色箭头时锁定飞行方向分量")}>
            <span>{uiText("拖动箭头时锁定")}</span>
            {AXES.map((axis, i) => (
              <button
                key={axis}
                className={`axis-lock aim-axis ${axis.toLowerCase()} ${aimLocks[i] ? 'locked' : ''}`}
                aria-label={uiText(`锁定飞行方向 ${axis} 分量`)}
                aria-pressed={aimLocks[i]}
                title={uiText(aimLocks[i] ? `解除飞行方向 ${axis} 分量锁定` : `锁定飞行方向 ${axis} 分量`)}
                onClick={() => setAimLocks((locks) => locks.map((v, j) => (j === i ? !v : v)) as Locks)}
              >
                {aimLocks[i] ? <LockKeyhole size={13} /> : <UnlockKeyhole size={13} />}
                {uiText(axis)}
              </button>
            ))}
          </div>
          {aimLocks.some(Boolean) && (
            <div className="aim-lock-note">
              {uiText(aimLocks.every(Boolean)
                ? '三个分量都已锁定，箭头不能拖动'
                : aimLocks[1] && !aimLocks[0] && !aimLocks[2]
                  ? '保持俯仰角，只改变水平方向'
                  : `${AXES.filter((_, i) => aimLocks[i]).join('、')} 分量保持 ${AXES.filter((_, i) => aimLocks[i])
                      .map((axis) => angleDirection(aimNow.heading, aimNow.pitch)[AXES.indexOf(axis)].toFixed(2))
                      .join('、')}`)}
            </div>
          )}
          {!settings.autoAim && (
            <label className="setting-row">{uiText("发射水平方向")}{' '}
              <input
                aria-label={uiText("发射水平方向")}
                type="number"
                value={settings.heading}
                min="-360"
                max="360"
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    heading: Math.min(360, Math.max(-360, Number(e.target.value))),
                  }))
                }
              />
              <span>{uiText("°，0° 沿 +X，目标在 ")}{Math.round(lineOfSight(points).heading)}°</span>
            </label>
          )}
          {uiText(missile && (blocked || (!settings.autoAim && launchHint(missile, aircraft))) && (
            <div className={`aim-limit ${blocked ? 'blocked' : ''}`} role="status">
              {uiText(displayReport(blocked?.message) ?? launchHint(missile, aircraft))}
            </div>
          ))}
          {!settings.autoAim && (
            <label className="setting-row">{uiText("发射俯仰角")}{' '}
              <input
                aria-label={uiText("发射俯仰角")}
                type="number"
                value={settings.pitch}
                min="-90"
                max="90"
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pitch: Math.min(90, Math.max(-90, Number(e.target.value))),
                  }))
                }
              />
              <span>°</span>
            </label>
          )}
          <div className="test-note">{uiText("弹道沿用现有近似模型，用于游戏趋势展示。")}</div>
        </aside>
        <section className="stage">
          <div className="stage-toolbar">
            <div className="stage-title">
              <span className="live-dot" />
              {uiText(dragging ? '正在摆放，松开后更新弹道' : '三维工作区')}
            </div>
            <div className="view-controls">
              {(
                [
                  ['perspective', '透视'],
                  ['top', '俯视'],
                  ['front', '正视'],
                  ['side', '侧视'],
                ] as [View, string][]
              ).map(([v, label]) => (
                <button
                  key={v}
                  aria-pressed={view === v}
                  onClick={() => {
                    setView(v);
                    sceneRef.current?.view(v);
                  }}
                >
                  {uiText(label)}
                </button>
              ))}
              <button
                title={uiText("完整显示两点与弹道")}
                aria-label={uiText("完整显示两点与弹道")}
                onClick={() => {
                  setView('perspective');
                  sceneRef.current?.fit();
                }}
              >
                <Focus size={16} />
              </button>
            </div>
          </div>
          <Scene3D
            ref={sceneRef}
            points={points}
            active={active}
            locks={locks}
            mode={mode}
            radius={radius}
            flight={flight}
            time={time}
            dragging={dragging}
            onSelect={setActive}
            onMove={(id, desired) => move(id, desired, true)}
            onDrag={onDrag}
            aim={aimNow}
            onAim={(heading, pitch) => setSettings((s) => ({ ...s, autoAim: false, heading, pitch }))}
            aimLocks={aimLocks}
          />
          <div className="scene-summary">
            <div>
              <small>{uiText("双方直线距离")}</small>
              <strong data-testid="separation">
                {uiText(format(separation, 1))} <span>m</span>
                {radius !== null && <LockKeyhole size={13} />}
              </strong>
            </div>
            <div>
              <small>{uiText("水平距离")}</small>
              <strong>
                {uiText(format(horizontal, 1))} <span>m</span>
              </strong>
            </div>
            <div>
              <small>{uiText("目标高度差")}</small>
              <strong>
                {uiText(format(points.target[1] - points.launcher[1], 1))} <span>m</span>
              </strong>
            </div>
            <div className="trajectory-key">
              <span />{uiText("导弹弹道")}<i />{uiText("飞行中位置")}</div>
          </div>
          <div className="message-area" role="status">
            {uiText(message ? (
              <span className="error-text">{uiText(message)}</span>
            ) : separation < 20 ? (
              '两点至少间隔 20 米才会生成弹道'
            ) : radius !== null ? (
              `已锁定 ${format(radius, 1)} m · 淡蓝色球面显示当前点的等距范围`
            ) : (
              '锁按钮固定对应坐标；拖动方式只限制鼠标摆放，坐标框可单独编辑。'
            ))}
          </div>
          <div className="playback">
            <button
              className="play-button"
              aria-label={uiText(playing ? '暂停弹道' : '播放弹道')}
              disabled={!flight || dragging}
              onClick={() => {
                if (time >= duration) setTime(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button
              className="replay"
              aria-label={uiText("回到发射时刻")}
              onClick={() => {
                setTime(0);
                setPlaying(false);
              }}
            >
              <RotateCcw size={16} />
            </button>
            <div className="timeline">
              <div>
                <strong>{uiText(time.toFixed(1))} s</strong>
                <small>{uiText(duration.toFixed(1))} s</small>
              </div>
              <input
                aria-label={uiText("弹道时间")}
                type="range"
                min="0"
                max={duration || 1}
                step="0.05"
                value={time}
                disabled={!flight || dragging}
                onChange={(e) => {
                  setPlaying(false);
                  setTime(Number(e.target.value));
                }}
              />
            </div>
            <select
              aria-label={uiText("播放倍速")}
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
            >
              <option value={1}>1×</option>
              <option value={2}>2×</option>
              <option value={4}>4×</option>
            </select>
          </div>
          <div className="telemetry">
            <div>
              <small>{uiText("当前速度")}</small>
              <strong>
                {uiText(sample ? format(sample.speed) : '—')} <span>km/h</span>
              </strong>
            </div>
            <div>
              <small>{uiText("当前高度")}</small>
              <strong>
                {uiText(sample ? format(sample.y) : '—')} <span>m</span>
              </strong>
            </div>
            <div>
              <small>{uiText("当前距目标")}</small>
              <strong>
                {uiText(sample ? format(sample.distance) : '—')} <span>m</span>
              </strong>
            </div>
            <div className="result">
              <small>{uiText("模拟结果")}</small>
              <strong className={!dragging && flight?.outcome ? `outcome-${flight.outcome}` : undefined}>
                {uiText(dragging ? '等待摆放完成' : (displayReport(flight?.reason) ?? '等待有效点位'))}
              </strong>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

renderSite(<VehicleNamesProvider><App /></VehicleNamesProvider>);
