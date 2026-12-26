import { localizedName, uiText } from '../shared/site-language';
import { closeUp, searchKey } from '../shared/search-key';
import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { MapView } from './MapView';
import { AirfieldIcon, AirMapTints, AirRunway, CarrierIcon, airTeamColors, moduleIcons } from './AirMapSymbols';
import { MapListItem, TextGroups } from './MapListItem';
import { airListRating, type AirRatings } from './airReplayMap';
import { battleRatings, formatBr, rowLabel } from './model';
import {
  CCRP_EFFECTS, CCRP_LABELS, ROW_LABELS, airArea, airCell, airGridLines, runwayLength,
  type AirSimAirfield, type AirSimData,
} from './air';

type AirLayers = { image: boolean; grid: boolean; airfields: boolean; carriers: boolean };
const LAYER_LABELS: [keyof AirLayers, string][] = [['image', '底图'], ['grid', '网格'], ['airfields', '机场'], ['carriers', '航母']];
/** Turn of the upright mark onto the runway (SVG degrees), upright when the runway is unknown. */
const runwayTurn = (a: AirSimAirfield) =>
  a.runway ? (Math.atan2(-(a.runway[1].z - a.runway[0].z), a.runway[1].x - a.runway[0].x) * 180) / Math.PI - 90 : 0;
const km = (m: number) => `${(m / 1000).toFixed(1)} 公里`;
// Leave room for the point numbers. A narrow viewport needs more zoom to
// separate the same four modules. Never move points away from their positions.
function moduleSize({ points }: AirSimAirfield, pixel: number) {
  let size = 60;
  for (let i=0; i<points.length; i++) {
    for (let j=0; j<i; j++) {
      const separation = Math.hypot(points[i].x-points[j].x, points[i].z-points[j].z);
      size = Math.min(size, separation/pixel - 12);
    }
  }
  return points.length && size>=20 ? size : 0;
}

/** Air simulator (Enduring Confrontation) maps: the game grid and the airfields with their CCRP points. */
export function AirMaps({ data, ratings }: { data: AirSimData; ratings?: AirRatings | null }) {
  const params = new URLSearchParams(location.search);
  const [mapId, setMapId] = useState(() => (data.maps.some((m) => m.id === params.get('map')) ? params.get('map')! : data.maps[0]?.id ?? ''));
  const map = data.maps.find((m) => m.id === mapId) ?? data.maps[0];
  const listRatings = useMemo(() => new Map(data.maps.map(m => [m.id, ratings
    ? airListRating(ratings, 'enduring_confrontation', ['[Enduring Confrontation] '+m.name.en])
    : undefined])), [data.maps, ratings]);
  // The room's battle rating picks the airfield layout and the module HP: the chosen one, else the map's highest.
  const steps = useMemo(() => battleRatings(data.maxBr), [data.maxBr]);
  const [picked, setPicked] = useState(() => {
    const wanted = Number(params.get('br'));
    return steps.find((value) => Math.abs(value - wanted) < 0.05);
  });
  const highest = Number(listRatings.get(map?.id ?? '')?.label.match(/\d+\.\d/g)?.at(-1) ?? Infinity);
  const br = picked ?? [...steps].reverse().find((value) => value <= highest + 0.05) ?? steps.at(-1)!;
  const within = (value: number, min: number, max: number | null) => value >= min - 0.05 && (max === null || value <= max + 0.05);
  const tier = map?.tiers.find((t) => within(br, t.min, t.max)) ?? map?.tiers.at(-1);
  const hp = data.airfieldHp?.find((row) => within(br, row.minBr, row.maxBr));
  const [query, setQuery] = useState('');
  const [layers, setLayers] = useState<AirLayers>({ image: true, grid: true, airfields: true, carriers: true });

  useEffect(() => {
    if (!map) return;
    const url = new URL(location.href);
    for (const key of ['mission', 'd', 'replay', 'player', 'tier']) url.searchParams.delete(key);
    url.searchParams.set('type', 'air');
    url.searchParams.set('map', map.id);
    if (picked === undefined) url.searchParams.delete('br');
    else url.searchParams.set('br', formatBr(picked));
    history.replaceState(null, '', url);
  }, [map, picked]);

  const area = useMemo(() => (map ? airArea(map) : undefined), [map]);
  if (!map || !area) return <div role="status" className="maps-empty">{uiText("没有全真空战地图数据")}</div>;
  const term = searchKey(query);
  const visible = data.maps.filter((m) => !term || [m.name.zh, m.name.en, m.id].some((name) => searchKey(name).includes(term)));
  // The airfields a battle of the chosen room ranks opens: their approximate places.
  const fields = map.airfields.filter((a) => a.tier === (tier?.id ?? a.tier));

  const lines = airGridLines(map);
  const [mapX0, , , mapZ1] = map.map;
  const extra = (unit: number, pixel: number) => (
    <g>
      <AirMapTints/>
      {/* The game's grid: lines from its zero point over the whole level, labels on the full squares. */}
      {layers.grid && (
        <>
          <g className="maps-grid" strokeWidth={unit * 0.12}>
            {lines.xs.map((x) => <line key={`v${x}`} x1={x} x2={x} y1={-map.map[3]} y2={-map.map[1]} />)}
            {lines.zs.map((z) => <line key={`h${z}`} y1={-z} y2={-z} x1={map.map[0]} x2={map.map[2]} />)}
          </g>
          <g className="maps-grid-label" fontSize={unit * 2.2}>
            {Array.from({ length: map.grid.cols }, (_, i) => (
              <text key={`c${i}`} x={map.grid.x + (i + 0.5) * map.grid.step[0]} y={-mapZ1 - unit * 1.2} textAnchor="middle">{i + 1}</text>
            ))}
            {Array.from({ length: map.grid.rows }, (_, i) => (
              <text key={`r${i}`} x={mapX0 - unit * 1.4} y={-(map.grid.z - (i + 0.5) * map.grid.step[1])} textAnchor="end" dominantBaseline="central">{uiText(rowLabel(i))}</text>
            ))}
          </g>
        </>
      )}
      {layers.airfields && fields.map((a) => {
        const size = moduleSize(a, pixel);
        const length = runwayLength(a);
        return (
          <g key={`af${a.team}-${a.row}-${a.n}`} className={`maps-airbase air-airfield team-${a.team}`}>
            <title>{uiText(`队伍 ${a.team} · ${ROW_LABELS[a.row] ?? ''}机场（大概位置）· ${airCell(map, a)} 附近${length ? ` · 跑道约 ${km(length)}` : ''}`)}</title>
            {size>0 && a.runway && (
              <g transform={`translate(${a.x} ${-a.z}) scale(${pixel})`} color={airTeamColors[a.team]}>
                <AirRunway x1={(a.runway[0].x-a.x)/pixel} y1={(a.z-a.runway[0].z)/pixel}
                  x2={(a.runway[1].x-a.x)/pixel} y2={(a.z-a.runway[1].z)/pixel}/>
              </g>
            )}
            {size>0 ? (
              a.points.map((p) => (
                <g key={p.n} className="air-ccrp" transform={`translate(${p.x} ${-p.z}) scale(${pixel})`}>
                  <title>{uiText(`CCRP ${p.n} · ${CCRP_LABELS[p.n]}`)}</title>
                  <circle r={size/2} color={airTeamColors[a.team]} strokeWidth={2}/>
                  <image href={moduleIcons[p.n]} x={-size/2} y={-size/2} width={size} height={size}/>
                  <text x={size/2+6} y={4} fontSize={12} textAnchor="middle">{p.n}</text>
                </g>
              ))
            ) : (
              <g transform={`translate(${a.x} ${-a.z}) rotate(${runwayTurn(a)}) scale(${pixel})`}>
                <AirfieldIcon team={a.team}/>
              </g>
            )}
          </g>
        );
      })}
      {layers.carriers && map.carriers.map((c) => (
        <g key={`cv${c.team}`} className={`air-carrier team-${c.team}`} transform={`translate(${c.x} ${-c.z}) scale(${pixel})`}>
          <title>{uiText(`队伍 ${c.team} 航母 · 初始大概位置 · ${airCell(map, c)} 附近（开局后会移动）`)}</title>
          <CarrierIcon team={c.team} heading={c.heading}/>
        </g>
      ))}
    </g>
  );

  return (
    <div className="maps-layout maps-sim-layout">
      <aside className="maps-list" aria-label={uiText("地图列表")}>
        <label className="maps-search">
          <Search size={15} aria-hidden="true" />
          <input type="search" placeholder={uiText("搜索地图…")} aria-label={uiText("搜索地图")} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <select className="maps-select" aria-label={uiText("选择地图")} value={map.id} onChange={(e) => setMapId(e.target.value)}>
          {data.maps.map((m) => <option key={m.id} value={m.id}>{localizedName(m.name)}{uiText(listRatings.get(m.id) && ' · '+listRatings.get(m.id)!.label)}</option>)}
        </select>
        <nav className="maps-items">
          {visible.map((m) => (
            <MapListItem key={m.id} name={m.name} selected={m.id === map.id}
              rating={listRatings.get(m.id)} onSelect={() => setMapId(m.id)} />
          ))}
          {!visible.length && <p className="maps-muted">{uiText("没有匹配的地图")}</p>}
        </nav>
        <p className="maps-count">{data.maps.length}{uiText(" 张全真空战地图")}</p>
      </aside>

      <section className="maps-stage" aria-label={uiText("战术地图")}>
        <div className="maps-toolbar">
          <span className="air-mode">{uiText("无间断作战 · 机场每局随机刷新，图中为大概位置")}</span>
          <label className="air-br">{uiText("对局权重")}<select aria-label={uiText("对局权重")} value={formatBr(br)} onChange={(e) => setPicked(steps.find((value) => formatBr(value) === e.target.value))}>
              {steps.map((value) => <option key={value} value={formatBr(value)}>{uiText(formatBr(value))}</option>)}
            </select>
          </label>
        </div>
        <MapView
          variant={{ area, captures: [], spawns: [] }}
          level={{ level: map.level, tankMap: map.map, image: map.image }}
          layers={{ image: layers.image, grid: false, captures: false, spawns: false }}
          maxZoom={200}
          fit={[...fields, ...map.carriers]}
          extra={extra}
          title={uiText(`${localizedName(map.name)} 全真空战地图`)}
          corner={
            <div className="maps-layers" role="group" aria-label={uiText("图层")}>
              {LAYER_LABELS.map(([key, label]) => {
                if (key === 'carriers' && !map.carriers.length) return null;
                const off = key === 'image' && !map.image;
                return (
                  <label key={key} className={off ? 'is-disabled' : ''}>
                    <input type="checkbox" checked={layers[key] && !off} disabled={off} onChange={(e) => setLayers((l) => ({ ...l, [key]: e.target.checked }))} />
                    {uiText(label)}
                  </label>
                );
              })}
              <span className="maps-hint">{uiText("放大到机场附近")}<br />{uiText("显示 CCRP 0–3 号点")}</span>
            </div>
          }
        />
      </section>

      <section className="maps-panel" aria-label={uiText("地图信息")}>
        <h2>{localizedName(map.name)}</h2>
        <p className="maps-sub"><TextGroups text={uiText(" · 全真空战 · 无间断作战 · 对局权重 ").replace(/^\s*·\s*/, "") + uiText(formatBr(br))} /></p>
        <dl className="maps-facts">
          <div><dt>{uiText("地图范围")}</dt><dd><TextGroups text={uiText(km(map.map[2] - map.map[0])) + closeUp(uiText(" 见方"))} /></dd></div>
          <div><dt>{uiText("网格")}</dt><dd><TextGroups text={uiText("10 × 10 格 · 每格 ") + uiText(km(map.grid.step[0]))} /></dd></div>
          {map.carriers.length > 0 && <div><dt>{uiText("航母")}</dt><dd><TextGroups text={uiText("每队 1 艘 · 开局后会移动")} /></dd></div>}
        </dl>
        <h3>{uiText("CCRP 标点与机场模块血量")}</h3>
        <ol className="air-ccrp-legend">
          {CCRP_LABELS.map((label, n) => (
            <li key={n}>
              <b><img src={moduleIcons[n]} alt="" width="22" height="22"/>{n}</b>
              <span>{uiText(label)}<small>{uiText(CCRP_EFFECTS[n])}</small></span>
              {hp && <strong title={uiText(`对局权重 ${formatBr(br)} 时的血量`)}>{uiText((n === 0 ? hp.runway : hp.module).toLocaleString('zh-CN'))}</strong>}
            </li>
          ))}
        </ol>
        <h3>{uiText("机场大概位置（按网格）")}</h3>
        <p className="maps-muted air-fields-note">{uiText("机场数量与所在的排由房间权重决定，位置每局在各排的候选点中随机刷新；双方大致相对但不对称。")}</p>
        {[1, 2].map((team) => (
          <div key={team} className={`air-fields team-${team}`}>
            <b>{uiText("队伍 ")}{team}</b>
            {[1, 2, 3].map((row) => {
              const cells = fields.filter((a) => a.team === team && a.row === row).map((a) => airCell(map, a));
              return cells.length ? <p key={row}><span>{uiText(ROW_LABELS[row])}</span> {uiText(cells.join('、'))}{uiText(" 附近")}</p> : null;
            })}
            {map.carriers.some((c) => c.team === team) && (
              <p><span>{uiText("航母")}</span>{uiText(map.carriers.filter((c) => c.team === team).map((c) => airCell(map, c)).join('、'))}{uiText(" 附近（初始）")}</p>
            )}
          </div>
        ))}
        <p className="maps-note">{uiText("机场取自拆包任务文件（版本 ")}{uiText(data.source.version ?? data.source.commit.slice(0, 7))}{closeUp(uiText("），机场数量、布局与模块血量随对局权重变化，图中为大概位置，图标朝向为跑道方向。 放大后的 CCRP 0–3 号点取自附近一个机场的跑道、油库、机库、居民区区域中心，仅作参考。底图为游戏内地图，版权归 Gaijin Entertainment 所有。"))}</p>
      </section>
    </div>
  );
}
