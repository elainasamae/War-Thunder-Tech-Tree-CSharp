import { compactDisclosure, labelRows } from '../shared/tablet';
import { axis } from './axis';
import { uiText } from '../shared/site-language';
import { MISSILE_LIMIT, flightColor, flightSlots } from './comparison';
import { sortByName } from '../shared/search-key';
import { SiteHeader } from '../shared/SiteHeader';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Search, Play, Pause, RotateCcw, X } from 'lucide-react';
import { BallisticViews } from '../shared/BallisticViews';
import {
  guidance,
  matchesMissile,
  simulate,
  type Conditions,
  type Dataset,
  lockAt,
  type Flight,
} from './physics';
import { MissileTelemetryCard, TELEMETRY_ID } from './MissileTelemetryCard';
import { hitWithin, sampleAtTime } from './telemetry';
import { useMissileNames } from './useMissileNames';
import {
  CATALOGS,
  catalogUrl,
  missileModes,
  modeQuery,
  queryMode,
  type MissileMode,
} from './catalog';
const fields: [keyof Conditions, string, number, number, number, string][] = [
  ['launchAltitude', '发射高度', 0, 25000, 100, 'm'],
  ['launchSpeed', '发射速度', 100, 2500, 50, 'km/h'],
  ['launchAngle', '发射仰角', -60, 60, 1, '°'],
  ['targetAltitude', '目标高度', 0, 25000, 100, 'm'],
  ['distance', '初始距离', 500, 100000, 500, 'm'],
  ['targetSpeed', '目标速度', 0, 2500, 50, 'km/h'],
  ['targetCourse', '目标航向', 0, 360, 5, '°'],
];
const num = (v: number, d = 0) => v.toLocaleString('zh-CN', { maximumFractionDigits: d });
// A number keeps its unit, and the state its word, where a narrow column wraps the text.
const unbroken = (text: string) => text.replace(/(\d) (?=(?:m|km|м|км)\b|м|км)/g, '$1\u00a0').replace(/(?=锁定$|鎖定$)/, '\u200b');
/** The same for "0–2500 km/h". */
const unbrokenRange = (text: string) => unbroken(text).replace(/(\d)–(?=\d)/g, '$1\u2060–\u2060').replace(/(km|км)\/(?=[hч])/g, '$1\u2060/\u2060');
/** A designation (AIM-120A) goes to the next line whole: no break after its hyphens unless it is longer than a line. */
const wholeName = (name: string) => name.replace(/-(?=[\p{L}\p{N}])/gu, '-\u2060');
/** What keeps a launch condition from being used, or '' when it can be. */
const problemOf = ([key, label, min, max, , unit]: (typeof fields)[number], conditions: Conditions) => {
  const value = Number(conditions[key]);
  if (!Number.isFinite(value)) return `请填写${label}（${min}–${max} ${unit}）`;
  return value < min || value > max ? `${label}应在 ${min}–${max} ${unit} 内` : '';
};
const nearest = (f: Flight, t: number) => sampleAtTime(f, t)!;
// When the missile detonated on the target; the last sample is the detonation point.
const hitTime = (f: Flight) => (f.outcome === 'hit' ? f.samples.at(-1)!.t : undefined);
type View = 'side' | 'top' | '3d' | 'speed';
function Plot({
  flights,
  time,
  view,
  rotation,
  slots,
  focus,
}: {
  flights: Flight[];
  time: number;
  view: View;
  rotation: number;
  slots: Record<string, number>;
  /** The missile pointed at in the lists beside the plot. */
  focus: string | null;
}) {
  const { missileName } = useMissileNames();
  const [hovered, setHovered] = useState<{ id: string; anchor: SVGGElement } | null>(null);
  const touchPinned = useRef(false);
  useEffect(() => {
    touchPinned.current = false;
    setHovered(null);
  }, [view, flights]);
  useEffect(() => {
    if (!hovered) return;
    const dismiss = (event: PointerEvent) => {
      if (touchPinned.current && !hovered.anchor.closest('svg')?.contains(event.target as Node)) {
        touchPinned.current = false;
        setHovered(null);
      }
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [hovered]);
  const [compact, setCompact] = useState(window.innerWidth < 680);
  useEffect(() => {
    const resize = () => setCompact(window.innerWidth < 680);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const width = compact ? 450 : 1000,
    height = compact ? 310 : 460,
    pad = compact ? 54 : 62;
  const project = (x: number, y: number, z: number, t: number, speed: number): [number, number] =>
    view === 'speed'
      ? [t, speed]
      : view === 'side'
        ? [x / 1000, y / 1000]
        : view === 'top'
          ? [x / 1000, z / 1000]
          : [
              (x * Math.cos(rotation) - z * Math.sin(rotation)) / 1000,
              (y + (x * Math.sin(rotation) + z * Math.cos(rotation)) * 0.28) / 1000,
            ];
  const pts = flights.flatMap((f) =>
    f.samples.flatMap((s) => [
      project(s.x, s.y, s.z, s.t, s.speed),
      ...(view === 'speed' ? [] : [project(s.tx, s.ty, s.tz, s.t, 0)]),
    ]),
  );
  let minX = Math.min(0, ...pts.map((p) => p[0])),
    maxX = Math.max(1, ...pts.map((p) => p[0])),
    minY = Math.min(0, ...pts.map((p) => p[1])),
    maxY = Math.max(1, ...pts.map((p) => p[1]));
  const across = axis(minX, maxX), upwards = axis(minY, maxY);
  ({ min: minX, max: maxX } = across);
  ({ min: minY, max: maxY } = upwards);
  const xy = (p: [number, number]) => [
    pad + ((p[0] - minX) / (maxX - minX)) * (width - pad - 22),
    height - pad - ((p[1] - minY) / (maxY - minY)) * (height - pad - 22),
  ];
  const line = (f: Flight, target = false) =>
    [...f.samples.filter((s) => s.t < time), nearest(f, time)]
      .map((s) =>
        xy(target ? project(s.tx, s.ty, s.tz, s.t, 0) : project(s.x, s.y, s.z, s.t, s.speed))
          .map((n) => n.toFixed(2))
          .join(','),
      )
      .join(' ');
  const ylabel =
    view === 'speed'
      ? '速度 (km/h)'
      : view === 'side'
        ? '高度 (km)'
        : view === 'top'
          ? '横向距离 (km)'
          : '投影高度 (km)';
  const activeFlight = flights.find((f) => f.missile.id === hovered?.id);
  // Pointing at one missile fades the others; ten curves lie close together.
  const lit = [hovered?.id, focus].find((id) => flights.some((f) => f.missile.id === id));
  const markerAt = (svg: SVGSVGElement, clientX: number, clientY: number, radius: number) => {
    const matrix = svg.getScreenCTM();
    let hit: { id: string; anchor: SVGGElement } | null = null;
    if (!matrix) return hit;
    for (const flight of flights) {
      const sample = nearest(flight, time);
      const [x, y] = xy(project(sample.x, sample.y, sample.z, sample.t, sample.speed));
      const point = new DOMPoint(x, y).matrixTransform(matrix);
      const distance = Math.hypot(point.x - clientX, point.y - clientY);
      if (distance < radius) {
        const anchor = svg.querySelector<SVGGElement>(
          `.missile-marker[data-missile-id="${CSS.escape(flight.missile.id)}"]`,
        );
        if (anchor) {
          radius = distance;
          hit = { id: flight.missile.id, anchor };
        }
      }
    }
    return hit;
  };
  return (
    <>
      <svg
        className="flight-plot"
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label={uiText("导弹弹道曲线")}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            touchPinned.current = false;
            setHovered(null);
          }
        }}
        onMouseMove={(event) => {
          if (touchPinned.current) return;
          const svg = event.currentTarget;
          const hit = markerAt(svg, event.clientX, event.clientY, 14);
          if (hit || !svg.contains(document.activeElement))
            setHovered((current) => (current?.id === hit?.id ? current : hit));
        }}
        onMouseLeave={(event) => {
          if (touchPinned.current) return;
          if (!event.currentTarget.contains(document.activeElement)) setHovered(null);
        }}
        onPointerDown={(event) => {
          if (event.pointerType === 'touch') {
            const hit = markerAt(event.currentTarget, event.clientX, event.clientY, 22);
            touchPinned.current = !!hit;
            setHovered(hit);
            if (hit) event.preventDefault();
          } else {
            touchPinned.current = false;
            if (!(event.target as Element).closest('.missile-marker')) setHovered(null);
          }
        }}
        onPointerMove={(event) => {
          if (event.pointerType === 'mouse') touchPinned.current = false;
        }}
      >
        <title>{uiText("导弹与目标的近似模拟弹道")}</title>
        {across.ticks.map((value) => {
          const [fx] = xy([value, minY]);
          return (
            <g key={`x${value}`}>
              <line x1={fx} x2={fx} y1={22} y2={height - pad} className="grid" />
              <text x={fx} y={height - pad + 25} textAnchor="middle">{uiText(num(value, across.digits))}</text>
            </g>
          );
        })}
        {upwards.ticks.map((value) => {
          const [, fy] = xy([minX, value]);
          return (
            <g key={`y${value}`}>
              <line x1={pad} x2={width - 22} y1={fy} y2={fy} className="grid" />
              <text x={pad - 10} y={fy + 4} textAnchor="end">{uiText(num(value, upwards.digits))}</text>
            </g>
          );
        })}
        <text x={width / 2} y={height - 10} textAnchor="middle">
          {document.documentElement.lang === 'en' && (view === 'side' || view === 'top') ? 'Downrange (km)' : uiText(view === 'speed' ? '飞行时间 (s)' : view === '3d' ? '水平投影 (km)' : '纵向距离 (km)')}
        </text>
        <text transform={`translate(15 ${height / 2}) rotate(-90)`} textAnchor="middle">
          {uiText(ylabel)}
        </text>
        {flights.map((f, i) => {
          const s = nearest(f, time);
          if (!s) return null;
          const color = flightColor(slots[f.missile.id]);
          const style = { opacity: lit && lit !== f.missile.id ? 0.15 : undefined };
          const p = xy(project(s.x, s.y, s.z, s.t, s.speed));
          const target = xy(project(s.tx, s.ty, s.tz, s.t, 0));
          return (
            <g key={f.missile.id}>
              <polyline className="flight-line" points={line(f)} stroke={color} strokeWidth="3" fill="none" style={style} />
              {view !== 'speed' && i === 0 && (
                <>
                  <polyline
                    points={line(f, true)}
                    stroke="#8090aa"
                    strokeWidth="2"
                    strokeDasharray="7 5"
                    fill="none"
                  />
                  <rect x={target[0] - 5} y={target[1] - 5} width="10" height="10" fill="#8090aa">
                    <title>{uiText("目标")}</title>
                  </rect>
                </>
              )}
              <g
                className="missile-marker"
                style={style}
                role="button"
                tabIndex={0}
                data-missile-id={f.missile.id}
                aria-label={uiText(`查看 ${missileName(f.missile)} 当前参数`)}
                aria-describedby={hovered?.id === f.missile.id ? TELEMETRY_ID : undefined}
                onMouseEnter={(event) =>
                  setHovered({ id: f.missile.id, anchor: event.currentTarget })
                }
                onMouseLeave={(event) => {
                  if (!touchPinned.current && document.activeElement !== event.currentTarget)
                    setHovered(null);
                }}
                onFocus={(event) => setHovered({ id: f.missile.id, anchor: event.currentTarget })}
                onBlur={() => setHovered(null)}
                onClick={(event) => setHovered({ id: f.missile.id, anchor: event.currentTarget })}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setHovered({ id: f.missile.id, anchor: event.currentTarget });
                  }
                }}
              >
                <circle
                  className="marker-halo"
                  cx={p[0]}
                  cy={p[1]}
                  r="14"
                  fill={color}
                  fillOpacity="0"
                  pointerEvents="none"
                />
                <circle cx={p[0]} cy={p[1]} r="5" fill={color} />
              </g>
            </g>
          );
        })}
      </svg>
      {hovered && activeFlight && (
        <MissileTelemetryCard
          flight={activeFlight}
          sample={nearest(activeFlight, time)}
          time={time}
          anchor={hovered.anchor}
          color={flightColor(slots[activeFlight.missile.id])}
        />
      )}
    </>
  );
}
export default function MissilePage() {
  const { missileName } = useMissileNames();
  const [mode, setMode] = useState<MissileMode>(queryMode);
  const catalog = CATALOGS[mode];
  const defaults = catalog.defaults;
  const currentFields = fields.map((field) => {
    const next = [...field] as typeof field;
    if (mode === 'sam' && field[0] === 'launchSpeed') {
      next[1] = '发射平台速度';
      next[2] = 0;
    }
    if (mode === 'sam' && field[0] === 'launchAngle') {
      next[2] = 0;
      next[3] = 90;
    }
    return next;
  });
  const [data, setData] = useState<Dataset | null>(null),
    [error, setError] = useState(''),
    [query, setQuery] = useState(''),
    [kind, setKind] = useState('全部'),
    [selected, setSelected] = useState<string[]>(catalog.selected);
  const [conditions, setConditions] = useState<Conditions>(defaults),
    [applied, setApplied] = useState<Conditions>(defaults),
    // Refused at the last try: each stays marked until its own value is right.
    [refused, setRefused] = useState<readonly string[]>([]);
  const inputs = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>('side'),
    [rotation, setRotation] = useState(0.45),
    [time, setTime] = useState(0),
    [playing, setPlaying] = useState(false),
    [rate, setRate] = useState(2),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setData(null);
    fetch(catalogUrl(mode), {
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((j: Dataset) => {
        if (controller.signal.aborted) return;
        if (!j.missiles?.length) throw Error();
        setData(j);
        setSelected((old) => {
          const ok = old.filter((id) => j.missiles.some((m) => m.id === id));
          return ok.length ? ok : [j.missiles[0].id];
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('导弹参数加载失败，请重试。');
      });
    return () => controller.abort();
  }, [retry, mode]);
  // Flights already computed for these conditions stay: adding the tenth missile costs one flight, not ten.
  const computed = useRef<{ data: Dataset | null; applied: Conditions; flights: Map<string, Flight> }>(null);
  const flights = useMemo(() => {
    if (computed.current?.data !== data || computed.current.applied !== applied)
      computed.current = { data, applied, flights: new Map() };
    const known = computed.current.flights;
    return selected.flatMap((id) => {
      const missile = data?.missiles.find((m) => m.id === id);
      if (!missile) return [];
      if (!known.has(id)) known.set(id, simulate(missile, applied));
      return [known.get(id)!];
    });
  }, [data, selected, applied]);
  const slotMemory = useRef<Record<string, number>>({});
  const slots = (slotMemory.current = flightSlots(slotMemory.current, selected));
  const [focus, setFocus] = useState<string | null>(null);
  const pointing = (id: string) => ({ onMouseEnter: () => setFocus(id), onMouseLeave: () => setFocus(null) });
  const duration = Math.max(1, ...flights.map((f) => f.samples.at(-1)?.t ?? 0));
  useEffect(() => {
    setPlaying(false);
    setTime(duration);
  }, [flights, duration]);
  useEffect(() => {
    if (!playing) return;
    let previous = performance.now();
    const timer = setInterval(() => {
      const now = performance.now(),
        elapsed = ((now - previous) / 1000) * rate;
      previous = now;
      setTime((t) => {
        if (t + elapsed >= duration) {
          setPlaying(false);
          return duration;
        }
        return t + elapsed;
      });
    }, 40);
    return () => clearInterval(timer);
  }, [playing, rate, duration]);
  const sorted = useMemo(() => sortByName(data?.missiles ?? [], (m) => uiText(missileName(m))), [data]);
  const filtered = sorted.filter(
    (m) => (kind === '全部' || guidance(m) === kind) && matchesMissile(m, query),
  );
  const dirty = JSON.stringify(conditions) !== JSON.stringify(applied);
  function addMissile(id: string) {
    setSelected((s) => (s.includes(id) || s.length >= MISSILE_LIMIT ? s : [...s, id]));
  }
  function removeMissile(id: string) {
    setSelected((s) => s.filter((x) => x !== id));
  }
  function calculate() {
    const bad = currentFields.filter((field) => problemOf(field, conditions));
    setRefused(bad.map(([key]) => key));
    if (bad.length) inputs.current?.querySelectorAll('input')[currentFields.indexOf(bad[0])]?.focus();
    else setApplied({ ...conditions });
  }
  const problems = new Map(
    currentFields.flatMap((field) => {
      const text = refused.includes(field[0]) && problemOf(field, conditions);
      return text ? [[field[0], text] as const] : [];
    }),
  );
  return (
    <div className="missile-app">
      <SiteHeader current="/missiles/" />
      <main>
        <div className="page-heading">
          <div>
            <span className="eyebrow">{uiText(catalog.category.toUpperCase())}</span>
            <h1>{uiText(catalog.label)} {uiText("弹道")}</h1>
          </div>
          <span className="model-label">{uiText("近似模拟 · 非游戏原始弹道")}</span>
        </div>
        <BallisticViews current="2d" type={mode} />
        <div className="category-tabs view-tabs" role="group" aria-label={uiText("导弹类型")}>
          {missileModes.map((value) => (
            <button
              key={value}
              aria-pressed={mode === value}
              onClick={() => {
                if (value === mode) return;
                setMode(value);
                setQuery('');
                setKind('全部');
                setSelected(CATALOGS[value].selected);
                const next = CATALOGS[value].defaults;
                setConditions(next);
                setApplied(next);
                setRefused([]);
                history.replaceState(null, '', location.pathname + modeQuery(value));
              }}
            >
              {uiText(CATALOGS[value].label)}
            </button>
          ))}
        </div>
        {error ? (
          <div role="alert" className="load-error">
            {uiText(error)}
            <button onClick={() => setRetry((n) => n + 1)}>{uiText("重新加载")}</button>
          </div>
        ) : !data ? (
          <div className="load-error">{uiText("正在加载游戏参数…")}</div>
        ) : (
          <div className="workspace">
            <aside className="glass missile-picker">
              <div className="panel-heading">
                <h2>{uiText("导弹选择")}</h2>
                <span>{data.missiles.length}{uiText(" 个参数型号")}</span>
              </div>
              <section className="selected-missiles" aria-label={uiText("已选导弹")}>
                <div className="selected-heading">
                  <h3>{uiText("已选导弹")}</h3>
                  <span>{selected.length}{uiText(" / 4 · 同条件比较").replace('4', String(MISSILE_LIMIT))}</span>
                </div>
                <div className="selected-list">
                  {selected.map((id) => {
                    const m = data.missiles.find((item) => item.id === id);
                    if (!m) return null;
                    return (
                      <div key={id} className="selected-missile" {...pointing(id)}>
                        <i style={{ background: flightColor(slots[id]) }} />
                        <div>
                          <strong>{wholeName(uiText(missileName(m)))}</strong>
                          <small>{uiText(guidance(m))}</small>
                        </div>
                        <button
                          onClick={() => removeMissile(id)}
                          aria-label={uiText(`移除 ${missileName(m)}`)}
                          title={uiText(`移除 ${missileName(m)}`)}
                        >
                          <X size={15} />
                        </button>
                      </div>
                    );
                  })}
                  {!selected.length && (
                    <p className="selection-empty">{uiText("还未选择导弹，请从下方列表添加。")}</p>
                  )}
                </div>
              </section>
              <details className="missile-catalog" ref={compactDisclosure}>
                <summary>{uiText("全部导弹")}</summary>
              <label className="search">
                <Search size={17} />
                <input
                  aria-label={uiText("搜索导弹")}
                  placeholder={uiText(catalog.placeholder)}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <label className="wt-guidance">
                {uiText("制导类型")}
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  {['全部', ...new Set(data.missiles.map(guidance))].map((k) => (
                    <option key={k}>{uiText(k)}</option>
                  ))}
                </select>
              </label>
              <p className="selection-hint">{uiText("全部导弹 · 点击添加")}</p>
              <div className="missile-list" aria-label={uiText("全部导弹")}>
                {filtered.map((m) => (
                  <button
                    key={m.id}
                    className={`missile-option ${selected.includes(m.id) ? 'selected' : ''}`}
                    disabled={selected.includes(m.id) || selected.length >= MISSILE_LIMIT}
                    onClick={() => addMissile(m.id)}
                    aria-pressed={selected.includes(m.id)}
                  >
                    <span className="checkmark">{uiText(selected.includes(m.id) ? '✓' : '+')}</span>
                    <span>
                      <strong>{wholeName(uiText(missileName(m)))}</strong>
                      <small>
                        {uiText(guidance(m))} · {uiText(num(m.rocket.mass, 1))} kg
                      </small>
                    </span>
                  </button>
                ))}
                {!filtered.length && <p className="empty">{uiText("没有匹配的导弹")}</p>}
              </div>
            </details>
            </aside>
            <section className="results">
              <div className="glass conditions">
                <div className="panel-heading">
                  <h2>{uiText("发射条件")}</h2>
                  <button
                    className="text-button"
                    onClick={() => {
                      setConditions(defaults);
                      setApplied(defaults);
                      setRefused([]);
                    }}
                  >
                    <RotateCcw size={14} />{uiText("重置")}</button>
                </div>
                <div className="conditions-grid" ref={inputs}>
                  {currentFields.map(([key, label, min, max, step, unit]) => (
                    <label key={key}>
                      <span>
                        {uiText(label)}
                        <small>{uiText(unit)}</small>
                      </span>
                      <input
                        type="number"
                        aria-label={uiText(label)}
                        aria-invalid={problems.has(key) || undefined}
                        aria-describedby={problems.has(key) ? `missile-error-${key}` : undefined}
                        min={min}
                        max={max}
                        step={step}
                        value={Number.isNaN(conditions[key]) ? '' : Number(conditions[key])}
                        onChange={(e) =>
                          setConditions((c) => ({
                            ...c,
                            [key]: e.target.value === '' ? NaN : Number(e.target.value),
                          }))
                        }
                      />
                    </label>
                  ))}
                </div>
                <div className="conditions-footer">
                  <span className="loft-note">{uiText("有高抛参数的导弹按游戏数据自动高抛")}</span>
                  <button className="primary" onClick={calculate} disabled={!selected.length}>{document.documentElement.lang === "en" ? "Calculate trajectory" : uiText("计算弹道")}{uiText(dirty ? ' · 条件已修改' : '')}
                  </button>
                </div>
                <p className="course-note">{uiText(catalog.note)}</p>
                {problems.size > 0 && (
                  <div role="alert" className="input-error">
                    {[...problems].map(([key, text]) => (
                      <span key={key} id={`missile-error-${key}`}>{unbrokenRange(uiText(text))}</span>
                    ))}
                  </div>
                )}
              </div>
              <div className="glass plot-panel">
                <div className="plot-toolbar">
                  <div className="view-tabs" role="group" aria-label={uiText("图表视图")}>
                    {(['side', 'top', '3d', 'speed'] as View[]).map((v, i) => (
                      <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
                        {uiText(['侧视弹道', '俯视弹道', '空间投影', '速度曲线'][i])}
                      </button>
                    ))}
                  </div>
                  <span>
                    {uiText(num(time, 1))} / {uiText(num(duration, 1))} s
                  </span>
                </div>
                {flights.length ? (
                  <>
                    <Plot flights={flights} time={time} view={view} rotation={rotation} slots={slots} focus={focus} />
                    {view === '3d' && (
                      <label className="rotation">{uiText("投影角度")}<input
                          type="range"
                          aria-label={uiText("投影角度")}
                          min="-3.14"
                          max="3.14"
                          step=".01"
                          value={rotation}
                          onChange={(e) => setRotation(Number(e.target.value))}
                        />
                      </label>
                    )}
                    <div className="legend">
                      {flights.map((f) => (
                        <button
                          key={f.missile.id}
                          {...pointing(f.missile.id)}
                          onClick={() => removeMissile(f.missile.id)}
                          aria-label={uiText(`移除图中 ${missileName(f.missile)}`)}
                        >
                          <i style={{ background: flightColor(slots[f.missile.id]) }} />
                          {wholeName(uiText(missileName(f.missile)))}
                          <X size={12} />
                        </button>
                      ))}
                      {view !== 'speed' && (
                        <span>
                          <i className="target-marker" />{uiText("目标（虚线）")}</span>
                      )}
                    </div>
                    <div className="playback">
                      <button
                        aria-label={uiText(playing ? '暂停回放' : '播放弹道')}
                        onClick={() => {
                          if (time >= duration) setTime(0);
                          setPlaying((p) => !p);
                        }}
                      >
                        {playing ? <Pause size={17} /> : <Play size={17} />}
                      </button>
                      <input
                        type="range"
                        aria-label={uiText("回放时间")}
                        min={0}
                        max={duration}
                        step=".1"
                        value={time}
                        onChange={(e) => {
                          setPlaying(false);
                          setTime(Number(e.target.value));
                        }}
                      />
                      <select
                        aria-label={uiText("回放速度")}
                        value={rate}
                        onChange={(e) => setRate(Number(e.target.value))}
                      >
                        {[0.5, 1, 2, 4, 8].map((n) => (
                          <option key={n} value={n}>
                            {uiText(`${n}×`)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                ) : (
                  <div className="empty-plot">
                    <Crosshair size={38} />
                    <p>{uiText("从左侧选择导弹，查看弹道")}</p>
                  </div>
                )}
              </div>
              {flights.length > 0 && (
                <div className="glass telemetry">
                  <div className="panel-heading">
                    <h2>{uiText("飞行数据")}</h2>
                    <span>{uiText("游标 ")}{uiText(num(time, 1))}{uiText(" s · 超出存活时间时显示末帧")}</span>
                  </div>
                  <div className="table-scroll">
                    <table ref={labelRows}>
                      <thead>
                        <tr>
                          <th>{uiText("导弹")}</th>
                          <th>{uiText("当前速度")}</th>
                          <th>{uiText("当前高度")}</th>
                          <th>{uiText("当前推力")}</th>
                          <th>{uiText("锁定状态")}</th>
                          <th>{uiText("命中时间")}</th>
                          <th>{uiText("最近距离")}</th>
                          <th>{uiText("模拟结束原因")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* First hit first; misses keep their order below the hits. */}
                        {flights
                          .map((f) => ({ f, hit: hitTime(f) ?? Infinity }))
                          .sort((a, b) => (a.hit === b.hit ? 0 : a.hit - b.hit))
                          .map(({ f, hit }) => {
                            const s = nearest(f, time);
                            const within = hitWithin(f);
                            return (
                              <tr key={f.missile.id} {...pointing(f.missile.id)}>
                                <th>
                                  <i style={{ background: flightColor(slots[f.missile.id]) }} />
                                  {wholeName(uiText(missileName(f.missile)))}
                                </th>
                                <td>{uiText(num(s.speed))} km/h</td>
                                <td>{uiText(num(s.y))} m</td>
                                <td>{uiText(num(s.thrust))} N</td>
                                <td>{unbroken(uiText(lockAt(f, time)))}</td>
                                <td>{uiText(Number.isFinite(hit) ? `${hit.toFixed(2)} s` : '—')}</td>
                                <td>{within === undefined ? uiText(num(f.closest, 1)) : <>≤ {uiText(num(within, 3))}</>} m</td>
                                <td>{unbroken(uiText(f.reason))}</td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
      <footer>{uiText("非官方项目 · 游戏内容 © Gaijin Entertainment · 弹道为近似模拟")}</footer>
    </div>
  );
}
