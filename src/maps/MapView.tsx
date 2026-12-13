import { uiText } from '../shared/site-language';
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { GRID_CELLS, distance, gridCell, rowLabel, viewBoxFor, type Airfield, type Helipad, type LevelInfo, type Variant } from './model';

export interface Layers { grid: boolean; captures: boolean; spawns: boolean; image: boolean }
/** A player's life drawn over the map: x east / z north points, ending in a ✕ when the player died there. */
export interface TrackLine {
  key: string;
  color: string;
  label: string;
  died: boolean;
  points: { x: number; z: number }[];
  /** The player is in this vehicle at the timeline's moment: mark its current position. */
  active?: boolean;
  /** Another player's track: thin, in its team's colour (team 1 / 2), under the chosen player's. */
  team?: number;
  /** Flown: dashed, with an aircraft or helicopter mark at its current position. */
  kind?: 'aircraft' | 'helicopter';
}
interface Box { x: number; y: number; w: number; h: number }
const MIN_ZOOM = 1;
/** The whole level with the battle area outlined, its airfields and helipads. */
export interface FullView { airfields: Airfield[]; helipads: Helipad[] }
export const PLANE = 'M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z';
const km = (m: number) => `${(m / 1000).toFixed(1)} 公里`;

/** Tactical map of one mission variant: base image (or blank ground), battle area, grid, zones, spawns. */
export function MapView({ variant, level, layers, title, tracks = [], children, corner, kills = [], full, cells = [GRID_CELLS, GRID_CELLS], maxZoom, extra, foreground, fit, onBackgroundClick }: {
  variant: Variant;
  level: LevelInfo;
  layers: Layers;
  title: string;
  tracks?: TrackLine[];
  /** Controls laid over the bottom of the map (the replay timeline); the view keeps the area above them. */
  children?: ReactNode;
  /** Small controls in the top-left corner (layer toggles), over the side terrain on wide screens. */
  corner?: ReactNode;
  /** Where the chosen player's victims were destroyed. */
  kills?: { key: string; x: number; z: number; label: string }[];
  /** Show the whole level instead of the tank battle. */
  full?: FullView;
  /** Grid columns and rows over the area (the tank battle's 10 × 10 by default). */
  cells?: [number, number];
  maxZoom?: number;
  /** More marks in world coordinates (x east, y = -z); `unit` is 1 % of the visible width. */
  extra?: (unit: number, pixel:number, zoom:number) => ReactNode;
  foreground?: (unit: number, pixel:number, zoom:number) => ReactNode;
  onBackgroundClick?: () => void;
  /** Points the resting view must also show (marks beyond the area, e.g. airfields past the grid). */
  fit?: { x: number; z: number }[];
}) {
  const { area, captures, spawns } = variant;
  // The resting view fits the battle area into the part of the map not covered by the controls at
  // the bottom, and widens (or heightens) it towards the container's shape as far as the tactical
  // map image reaches: a wide screen shows more real terrain instead of empty bands.
  const svg = useRef<SVGSVGElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1, h: 1, cover: 0 });
  useEffect(() => {
    const measure = () => {
      const box = svg.current?.getBoundingClientRect();
      if (!box?.width || !box.height) return;
      const panel = overlay.current;
      // On phones the controls sit under the map (static), covering nothing.
      const cover = panel && getComputedStyle(panel).position === 'absolute' ? panel.offsetHeight + 16 : 0;
      setSize((old) => (old.w === Math.round(box.width) && old.h === Math.round(box.height) && old.cover === cover
        ? old
        : { w: Math.round(box.width), h: Math.round(box.height), cover }));
    };
    const observer = new ResizeObserver(measure);
    if (svg.current) observer.observe(svg.current);
    if (overlay.current) observer.observe(overlay.current);
    measure();
    return () => observer.disconnect();
  }, [Boolean(children)]);
  const [mapX0, mapZ0, mapX1, mapZ1] = full ? level.fullMap ?? [-32768, -32768, 32768, 32768] : level.tankMap;
  const MAX_ZOOM = maxZoom ?? (full ? 32 : 8);
  // Compared by value, so a new array with the same points keeps the view.
  // Registered objectives and spawns can sit beyond the mission's legacy battle box.
  // Include their real positions in the view without changing the game's area or grid.
  const fitKey = JSON.stringify([...(fit ?? []), ...(!full ? [...spawns, ...captures] : [])].map((p) => [p.x, p.z]));
  const home = useMemo(() => {
    const covered = Math.min(0.4, size.cover / size.h);
    const aspect = size.w / (size.h * (1 - covered));
    // The battle area with a margin for the grid labels, or on the whole level everything that
    // matters for aircraft: the battle area and every airfield and helipad, with some room around.
    let box = viewBoxFor(area, 0.045);
    if (full) {
      const points = [...full.airfields, ...full.helipads, { x: area.x - area.w / 2, z: area.z - area.h / 2 }, { x: area.x + area.w / 2, z: area.z + area.h / 2 }];
      const xs = points.map((p) => p.x), zs = points.map((p) => -p.z);
      const side = Math.max(6000, Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) * 1.15;
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...zs) + Math.max(...zs)) / 2;
      box = { x: cx - side / 2, y: cy - side / 2, w: side, h: side };
    }
    const extraPoints = JSON.parse(fitKey) as [number, number][];
    if (extraPoints.length) {
      const margin = Math.max(box.w, box.h) * 0.04;
      const x0 = Math.min(box.x, ...extraPoints.map(([x]) => x - margin)), x1 = Math.max(box.x + box.w, ...extraPoints.map(([x]) => x + margin));
      const y0 = Math.min(box.y, ...extraPoints.map(([, z]) => -z - margin)), y1 = Math.max(box.y + box.h, ...extraPoints.map(([, z]) => -z + margin));
      box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    // Grow one axis around the area's centre, but not past the image edge (never below the area box).
    const grow = (start: number, length: number, target: number, min: number, max: number) => {
      const centre = start + length / 2;
      const lo = Math.min(start, Math.max(min, centre - target / 2));
      const hi = Math.max(start + length, Math.min(max, centre + target / 2));
      return [lo, hi - lo] as const;
    };
    if (box.w / box.h < aspect) {
      const [x, w] = grow(box.x, box.w, box.h * aspect, mapX0, mapX1);
      box = { ...box, x, w };
    } else {
      const [y, h] = grow(box.y, box.h, box.w / aspect, -mapZ1, -mapZ0);
      box = { ...box, y, h };
    }
    // Extend downwards under the controls, so they cover only that extension.
    return { ...box, h: box.h / (1 - covered) };
  }, [area, size, mapX0, mapZ0, mapX1, mapZ1, full, fitKey]);
  const [view, setView] = useState<Box>(home);
  useEffect(() => setView(home), [home]);
  const drag = useRef<{ id: number; x: number; y: number; view: Box } | null>(null);
  const didPan = useRef(false);
  const zoom = home.w / view.w;
  // On the whole level one can zoom out until the full map shows.
  const minZoom = full ? Math.min(1, home.w / ((mapX1 - mapX0) * 1.05)) : MIN_ZOOM;
  // Markers and text keep a constant on-screen size while zooming.
  const unit = view.w / 100;
  const pixel = Math.max(view.w/size.w,view.h/size.h);

  function zoomAt(factor: number, cx = view.x + view.w / 2, cy = view.y + view.h / 2) {
    setView((v) => {
      const next = Math.min(MAX_ZOOM, Math.max(minZoom, (home.w / v.w) * factor));
      const w = home.w / next, h = home.h / next;
      const x = cx - ((cx - v.x) / v.w) * w, y = cy - ((cy - v.y) / v.h) * h;
      return clamp({ x, y, w, h });
    });
  }
  // Keep part of the battle area (or of the whole level) on screen.
  function clamp(v: Box): Box {
    const b = full ? { x: mapX0, y: -mapZ1, w: mapX1 - mapX0, h: mapZ1 - mapZ0 } : home;
    return { ...v, x: Math.min(b.x + b.w - v.w * 0.2, Math.max(b.x - v.w * 0.8, v.x)), y: Math.min(b.y + b.h - v.h * 0.2, Math.max(b.y - v.h * 0.8, v.y)) };
  }
  function toSvg(clientX: number, clientY: number) {
    const rect = svg.current!.getBoundingClientRect();
    return { x: view.x + ((clientX - rect.left) / rect.width) * view.w, y: view.y + ((clientY - rect.top) / rect.height) * view.h };
  }
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    // Non-passive so the page does not scroll while zooming the map.
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const p = toSvg(event.clientX, event.clientY);
      zoomAt(event.deltaY < 0 ? 1.2 : 1 / 1.2, p.x, p.y);
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  });
  function down(event: ReactPointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    didPan.current = false;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, view };
  }
  function move(event: ReactPointerEvent<SVGSVGElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    if (!(event.buttons & 1)) { drag.current = null; return; }
    if (!didPan.current && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 4) return;
    didPan.current = true;
    if (!svg.current!.hasPointerCapture(event.pointerId)) svg.current!.setPointerCapture(event.pointerId);
    const rect = svg.current!.getBoundingClientRect();
    const dx = ((event.clientX - start.x) / rect.width) * start.view.w, dy = ((event.clientY - start.y) / rect.height) * start.view.h;
    setView(clamp({ ...start.view, x: start.view.x - dx, y: start.view.y - dy }));
  }
  const up = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (drag.current?.id === event.pointerId) drag.current = null;
  };

  const [x0, z0, x1, z1] = full ? level.fullMap ?? [-32768, -32768, 32768, 32768] : level.tankMap;
  const picture = full ? level.fullImage : level.image;
  // Faint background lines: the grid's half cells, or 2 km squares on the whole level.
  const [cols, rows] = cells;
  const step = full ? 2048 : area.w / cols, stepV = full ? 2048 : area.h / rows;
  const colLines = Array.from({ length: cols + 1 }, (_, i) => i);
  const rowLines = Array.from({ length: rows + 1 }, (_, i) => i);
  const showImage = layers.image && picture;
  const centre = { x: area.x, z: area.z };
  const [tip, setTip] = useState<Element | null>(null);
  const [tipText, setTipText] = useState('');
  useEffect(() => {
    if (!tip) return;
    const refresh = () => setTipText(tip.getAttribute('aria-label') ?? '');
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(tip, { attributes: true, attributeFilter: ['aria-label'] });
    return () => observer.disconnect();
  }, [tip]);
  const showTip = (target: EventTarget | null) => setTip(target instanceof Element ? target.closest('[data-replay-tip]') : null);
  return (
    <div className="maps-view" onPointerOver={e => showTip(e.target)} onPointerLeave={() => setTip(null)}
      onFocus={e => showTip(e.target)} onBlur={e => showTip(e.relatedTarget)} onKeyDown={e => { if (e.key === 'Escape') setTip(null); }}>
      <svg
        ref={svg}
        className={`maps-svg${showImage ? ' has-image' : ''}`}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid meet"
        role={foreground || tracks.length || kills.length ? 'group' : 'img'}
        aria-label={uiText(title)}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClickCapture={onBackgroundClick && (event => {
          // Pointer capture can send the click following a drag to the SVG itself.
          if (didPan.current && event.detail > 0) {
            event.stopPropagation();
          } else if (event.target instanceof Element && !event.target.closest('[role="button"]')) {
            onBackgroundClick();
          }
        })}
        onDoubleClick={(event) => { const p = toSvg(event.clientX, event.clientY); zoomAt(1.6, p.x, p.y); }}
      >
        <defs>
          <pattern id="maps-ground" width={step / 2} height={stepV / 2} patternUnits="userSpaceOnUse" x={area.x} y={-area.z}>
            <path d={`M ${step / 2} 0 L 0 0 0 ${stepV / 2}`} className="maps-ground-line" />
          </pattern>
        </defs>
        <rect x={home.x - home.w} y={home.y - home.h} width={home.w * 3} height={home.h * 3} className="maps-ground" />
        <rect x={home.x - home.w} y={home.y - home.h} width={home.w * 3} height={home.h * 3} fill="url(#maps-ground)" />
        {uiText(showImage && <image href={picture!} x={x0} y={-z1} width={x1 - x0} height={z1 - z0} preserveAspectRatio="none" />)}
        <g transform={`translate(${area.x} ${-area.z}) rotate(${-area.angle})`}>
          {/* Outside the playable box is dimmed, like the game's red border zone. */}
          {!full && <path className="maps-outside" fillRule="evenodd" d={`M ${-area.w * 3} ${-area.h * 3} H ${area.w * 3} V ${area.h * 3} H ${-area.w * 3} Z M ${-area.w / 2} ${-area.h / 2} V ${area.h / 2} H ${area.w / 2} V ${-area.h / 2} Z`} />}
          {!full && layers.grid && <g className="maps-grid" strokeWidth={unit * 0.12}>
            {colLines.map((i) => <line key={`v${i}`} x1={-area.w / 2 + i * step} x2={-area.w / 2 + i * step} y1={-area.h / 2} y2={area.h / 2} />)}
            {rowLines.map((i) => <line key={`h${i}`} y1={-area.h / 2 + i * stepV} y2={-area.h / 2 + i * stepV} x1={-area.w / 2} x2={area.w / 2} />)}
          </g>}
          <rect className="maps-border" x={-area.w / 2} y={-area.h / 2} width={area.w} height={area.h} strokeWidth={unit * 0.35} />
          {!full && layers.grid && <g className="maps-grid-label" fontSize={unit * 2.2}>
            {colLines.slice(0, -1).map((i) => <text key={`c${i}`} x={-area.w / 2 + (i + 0.5) * step} y={-area.h / 2 - unit * 1.2} textAnchor="middle">{i + 1}</text>)}
            {rowLines.slice(0, -1).map((i) => <text key={`r${i}`} x={-area.w / 2 - unit * 1.4} y={-area.h / 2 + (i + 0.5) * stepV} textAnchor="end" dominantBaseline="central">{uiText(rowLabel(i))}</text>)}
          </g>}
        </g>
        {full && full.airfields.map((a, i) => (
          <g key={`af${i}`} className={`maps-airbase team-${a.team}`}>
            <title>{uiText(`队伍 ${a.team} 机场${a.ranks ? (a.ranks === 'low' ? ' · 低等级房间' : ' · 中高等级房间') : ''} · 跑道约 ${km(a.length)} · 距战场中心 ${km(distance(a, centre))}`)}</title>
            {/* The runway to scale, and a badge that keeps its size on screen. */}
            <g transform={`translate(${a.x} ${-a.z}) rotate(${-a.angle})`}>
              <line x1={-a.length / 2} x2={a.length / 2} className="maps-runway-halo" strokeWidth={Math.max(unit * 0.6, 120)} />
              <line x1={-a.length / 2} x2={a.length / 2} className="maps-runway" strokeWidth={Math.max(unit * 0.3, 60)} />
            </g>
            <g transform={`translate(${a.x} ${-a.z}) scale(${unit})`}>
              <rect x={-2} y={-2} width={4} height={4} rx={0.9} strokeWidth={0.3} />
              <path d={PLANE} transform="scale(0.13) translate(-12 -12)" className="maps-airbase-glyph" strokeWidth={2} />
              {a.ranks && <text y={3.6} fontSize={1.7} textAnchor="middle">{uiText(a.ranks === 'low' ? '低级' : '高级')}</text>}
            </g>
          </g>
        ))}
        {full && full.helipads.map((h, i) => (
          <g key={`hp${i}`} className={`maps-airbase is-heli team-${h.team}${h.rear ? ' is-rear' : ''}`} transform={`translate(${h.x} ${-h.z}) scale(${unit})`}>
            <title>{uiText(`队伍 ${h.team} ${h.rear ? '后方' : '前沿'}直升机停机坪 · 距战场中心 ${km(distance(h, centre))}`)}</title>
            <circle r={1.9} strokeWidth={0.3} />
            <text fontSize={2.2} textAnchor="middle" dominantBaseline="central">H</text>
            {h.rear && <text y={3.4} fontSize={1.6} textAnchor="middle">{uiText("后方")}</text>}
          </g>
        ))}
        {!full && layers.captures && captures.map((c, i) => (
          <g key={i} className={`maps-capture team-${c.team}`}>
            <title>{uiText(`${c.label ? `据点 ${c.label}` : `队伍 ${c.team} 据点`} · ${gridCell(area, c.x, c.z) ?? '战场外'} · ${c.shape === 'box' ? `${Math.round(c.w!)} × ${Math.round(c.h!)} 米` : c.shape === 'ellipse' ? `半轴 ${Math.round(c.rx!)} × ${Math.round(c.rz!)} 米` : `半径 ${Math.round(c.r)} 米`}`)}</title>
            {c.shape === 'box'
              ? <rect transform={`translate(${c.x} ${-c.z}) rotate(${-c.angle!})`} x={-c.w! / 2} y={-c.h! / 2} width={c.w} height={c.h} strokeWidth={unit * 0.3} />
              : c.shape === 'ellipse'
                ? <ellipse transform={`translate(${c.x} ${-c.z}) rotate(${-c.angle!})`} rx={c.rx} ry={c.rz} strokeWidth={unit * 0.3} />
                : <circle cx={c.x} cy={-c.z} r={Math.max(c.r, unit * 1.6)} strokeWidth={unit * 0.3} />}
            <text x={c.x} y={-c.z} fontSize={unit * 2.6} textAnchor="middle" dominantBaseline="central">{uiText(c.label || (c.team === 1 ? '①' : '②'))}</text>
          </g>
        ))}
        {!full && layers.spawns && spawns.map((s, i) => (
          // The spawn area's orientation in the mission files is not where tanks face, so the
          // marker carries no direction: a team-coloured badge with a tank.
          <g key={i} className={`maps-spawn team-${s.team}`} transform={`translate(${s.x} ${-s.z}) scale(${unit})`}>
            <title>{uiText(`队伍 ${s.team} 出生点 · ${gridCell(area, s.x, s.z) ?? '战场外'}`)}</title>
            <rect x={-2.2} y={-2.2} width={4.4} height={4.4} rx={0.9} strokeWidth={0.3} />
            <g className="maps-spawn-tank" transform="scale(0.15) translate(-12 -13)" strokeWidth={2.2}>
              <rect x="2" y="14" width="20" height="6" rx="3" />
              <path d="M5 14l1.5-3.5h11L19 14M8.5 10.5V8.2a1 1 0 0 1 1-1.2h4.5l1.5 3.5M14.5 8.5H22" />
            </g>
          </g>
        ))}
        {uiText(extra?.(unit,pixel,zoom))}
        {tracks.map((t) => {
          const d = t.points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${-p.z}`).join(' ');
          const first = t.points[0], last = t.points.at(-1)!;
          const dash = t.kind ? `${unit * (t.team ? 1 : 1.6)} ${unit * (t.team ? 0.8 : 1)}` : undefined;
          // Flying units: a badge that points along the last leg of the path.
          const prev = t.points.at(-2) ?? first;
          const heading = (Math.atan2(-(last.z - prev.z), last.x - prev.x) * 180) / Math.PI;
          const flyer = t.kind && t.active && (
            <g transform={`translate(${last.x} ${-last.z}) scale(${unit * (t.team ? 0.75 : 1)})`} className="maps-track-flyer">
              <circle r={1.9} className="maps-track-head" fill={t.team ? undefined : t.color} strokeWidth={0.3} />
              {t.kind === 'aircraft' ? (
                <path d={PLANE} transform={`rotate(${heading + 45}) scale(0.13) translate(-12 -12)`} className="maps-airbase-glyph" />
              ) : (
                // A helicopter in profile (rotor, body, tail), unlike the helipads' "H".
                <g className="maps-track-heli" strokeWidth={0.28}>
                  <path d="M-1.3 -0.95 H1.3 M0 -0.95 V-0.45 M0.7 0.05 H1.45 M1.45 -0.3 V0.35 M-0.6 0.75 H0.6" />
                  <ellipse cx={-0.05} cy={0.05} rx={0.8} ry={0.5} />
                </g>
              )}
            </g>
          );
          if (t.team)
            return (
              <g key={t.key} className={`maps-track is-minor team-${t.team}`} tabIndex={0} data-replay-tip aria-label={uiText(t.label)}>
                <path d={d} className="maps-track-halo" strokeWidth={unit * 0.3} />
                <path d={d} className="maps-track-line" strokeWidth={unit * 0.15} strokeDasharray={dash} />
                {t.active && !t.kind && <circle cx={last.x} cy={-last.z} r={unit * 0.9} className="maps-track-head" strokeWidth={unit * 0.25} />}
                {flyer}
                {t.died && (
                  <path transform={`translate(${last.x} ${-last.z}) scale(${unit * 0.45})`} d="M-1.3 -1.3 L1.3 1.3 M1.3 -1.3 L-1.3 1.3" stroke="#ff4d4f" strokeWidth={0.8} />
                )}
              </g>
            );
          return (
            <g key={t.key} className="maps-track" tabIndex={0} data-replay-tip aria-label={uiText(t.label)}>
              <path d={d} className="maps-track-halo" strokeWidth={unit * 0.55} />
              <path d={d} stroke={t.color} strokeWidth={unit * 0.28} strokeDasharray={dash} />
              <circle cx={first.x} cy={-first.z} r={unit * 0.9} fill={t.color} className="maps-track-start" strokeWidth={unit * 0.25} />
              {flyer}
              {t.active && !t.kind && (
                <circle cx={last.x} cy={-last.z} r={unit * 1.5} fill={t.color} className="maps-track-head" strokeWidth={unit * 0.35} />
              )}
              {t.died && (
                <g transform={`translate(${last.x} ${-last.z}) scale(${unit})`} className="maps-track-death">
                  <path d="M-0.9 -0.9 L0.9 0.9 M0.9 -0.9 L-0.9 0.9" className="maps-track-halo" strokeWidth={0.85} />
                  <path d="M-0.9 -0.9 L0.9 0.9 M0.9 -0.9 L-0.9 0.9" stroke="#ff4d4f" strokeWidth={0.45} />
                </g>
              )}
            </g>
          );
        })}
        {kills.map((k) => (
          <g key={k.key} className="maps-kill" tabIndex={0} data-replay-tip aria-label={uiText(k.label)} transform={`translate(${k.x} ${-k.z}) scale(${unit})`}>
            <circle r={1} strokeWidth={0.28} />
            <path d="M-0.55 -0.55 L0.55 0.55 M0.55 -0.55 L-0.55 0.55" strokeWidth={0.28} />
          </g>
        ))}
        {uiText(foreground?.(unit,pixel,zoom))}
      </svg>
      {uiText(corner && <div className="maps-corner">{uiText(corner)}</div>)}
      {uiText(children && <div className="maps-overlay" ref={overlay}>{uiText(children)}</div>)}
      {uiText(tip?.isConnected && tipText && <div className="maps-replay-tip wt-vehicle-name" role="tooltip">{uiText(tipText)}</div>)}
      <div className="maps-zoom" aria-label={uiText("缩放")}>
        <button type="button" aria-label={uiText("放大地图")} disabled={zoom >= MAX_ZOOM - 0.01} onClick={() => zoomAt(1.4)}><Plus size={15} /></button>
        <span>{Math.round(zoom * 100)}%</span>
        <button type="button" aria-label={uiText("缩小地图")} disabled={zoom <= minZoom + 0.01} onClick={() => zoomAt(1 / 1.4)}><Minus size={15} /></button>
        <button type="button" aria-label={uiText("重置视图")} onClick={() => setView(home)}><RotateCcw size={14} /></button>
      </div>
    </div>
  );
}
