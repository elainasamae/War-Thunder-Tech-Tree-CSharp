import { chineseSite, uiText } from '../shared/site-language';
import type { AirGroundUnit } from '../replays/air-ground-units';
import { runwayLines, type MissionLayout, type MissionMarker, type RunwayLine, type RunwayModels } from './airReplayMap';
import { AirTargetIcon, AirTargetSymbols, targetSize } from './AirTargetSymbols';
import { AirfieldIcon, AirRunway, airTeamColors } from './AirMapSymbols';

const labels: Record<string,string> = {
  field:'机场', armor:'装甲车辆', vehicle:'地面车辆', fort:'工事', bridge:'桥梁', aaa:'高射炮', radar:'雷达',
  infantry:'步兵', base:'基地', gun:'火炮', howitzer:'榴弹炮', antiTankGun:'反坦克炮',
  lightPillbox:'轻型碉堡', pillbox:'碉堡', heavyPillbox:'重型碉堡', spaa:'自行防空炮', sam:'防空导弹车',
};
export interface AirMarker { kind: string; team: number; x: number; z: number; id?:number; name?: string; fieldName?:string; runways?:RunwayLine[]; bands?:string[] }
export const rankBr = (n:number) => (1+n/3).toFixed(1);

export function missionLayoutBands(layout?: MissionLayout) {
  const conditional = (layout?.markers ?? []).filter(([,,,,min=0,max=100]) => min>0 || max<100);
  const cuts = [...new Set(conditional.flatMap(([,,,,min=0,max=100])=>[min,max+1]))].sort((a,b)=>a-b);
  return cuts.slice(0,-1).flatMap((min,i)=>conditional.some(([,,,,lo=0,hi=100])=>lo<=min && min<=hi)
    ? [{min,max:cuts[i+1]-1}] : []);
}

/** Neutral airfields have their own markers and do not use a team slot. */
export function teamAirfields(fields: AirMarker[]): AirMarker[] {
  // Prefer named player and reload strips when a mission also places AI or auxiliary strips.
  function priority(field:AirMarker) {
    const name=field.fieldName ?? field.name ?? '';
    if (/(?:^|_)ai(?:_|$)/i.test(name)) return 2;
    return /(?:^|_)(?:airfield(?:_(?:low|mid|high|top|main))?|reload)(?:_start)?$/i.test(name) ? 0 : 1;
  }
  const counts = [0,0,0];
  return [...fields].sort((a,b)=>priority(a)-priority(b)).filter(({team})=>{
    if (team!==1 && team!==2) return true;
    counts[team]++;
    return counts[team]<=2;
  });
}

function placedMarkers(rows: MissionMarker[], rank?: number, models?:RunwayModels): AirMarker[] {
  const unique = new Map<string, AirMarker>();
  for (const [kind,team,x,z,min,max,geometry] of rows) {
    if (rank !== undefined && (rank < (min ?? 0) || rank > (max ?? Infinity))) continue;
    const key=[kind,team,x,z].join('/');
    const mark:AirMarker=unique.get(key) ?? {kind,team,x,z,bands:[],runways:[]};
    if (geometry?.name) mark.fieldName ??= geometry.name;
    if (min !== undefined && max !== undefined && (min>0 || max<100)) {
      const band = max===100 ? rankBr(min)+'+' : rankBr(min)+'–'+rankBr(max);
      if (!mark.bands?.includes(band)) mark.bands?.push(band);
    } else mark.bands=undefined;
    for(const line of runwayLines(geometry,models)) {
      if (!mark.runways?.some(old=>old.every((v,i)=>v===line[i]))) mark.runways?.push(line);
    }
    unique.set(key, mark);
  }
  return [...unique.values()];
}

export function layoutMarkers(layout: MissionLayout | undefined, rank=missionLayoutBands(layout).at(-1)?.min, models?:RunwayModels): AirMarker[] {
  const rows = layout?.markers ?? [];
  // A more specific airport template takes precedence over a broader fallback at the same BR.
  const airfields = rows.filter(p=>p[0]==='field').sort((a,b)=>(b[4]??0)-(a[4]??0) || (a[5]??100)-(b[5]??100));
  const ground = rows.filter(([kind])=>kind!=='field');
  return [...teamAirfields(placedMarkers(airfields,rank,models)), ...placedMarkers(ground,rank,models)];
}

/** Use mission order in previews and the current live entities in replays. */
export function limitBombingBases(markers: AirMarker[]): AirMarker[] {
  const teams = new Map<number, Set<string>>();
  return markers.filter(({kind,team,x,z}) => {
    if (kind !== 'base') return true;
    const sites = teams.get(team) ?? new Set<string>();
    const position = x+'/'+z;
    if (sites.size >= 4 || sites.has(position)) return false;
    sites.add(position);
    teams.set(team,sites);
    return true;
  });
}

export function bombingBaseSummary(markers: AirMarker[], blueTeam=1) {
  const counts = [0,0,0];
  for (const {kind,team} of markers) if (kind==='base' && (team===1 || team===2)) counts[team]++;
  return `蓝方战区 ${counts[blueTeam]} 个，红方战区 ${counts[3-blueTeam]} 个。`;
}

export function replayMarkers(units: AirGroundUnit[], timeMs: number, targetKinds?: Record<string,string>, vehicleLabel?: (id: string, fallback: string) => string): AirMarker[] {
  const tick = timeMs / 100, visible: AirMarker[] = [];
  for (const u of units) {
    const p = u.points;
    if (p.length < 3 || tick < p[0] || (u.until !== undefined && tick >= u.until)) continue;
    let lo = 0, hi = p.length / 3;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1;
      if (p[mid * 3] <= tick) lo = mid; else hi = mid;
    }
    const kind = u.kind === 'base' || !u.vehicle ? u.kind : targetKinds?.[u.vehicle.toLowerCase()] ?? u.kind;
    const name = u.vehicle && kind !== 'base' ? vehicleLabel?.(u.vehicle, u.vehicle) ?? u.vehicle : undefined;
    visible.push({id:u.id,kind,team:u.team,x:p[lo*3+1],z:p[lo*3+2],name});
  }
  return visible;
}

const groundGroupingPixels = 13; // Width of the largest ground-unit glyph.
const groundGroupingMetres = 1000;
interface MarkerGroup { marker:AirMarker; count:number; kinds?:Set<string>; scale?:number }

export function groundRepresentatives(markers: AirMarker[], pixel: number): MarkerGroup[] {
  // Both limits apply: a site stays at its map position even on a whole-map overview.
  const mergeRadius = Math.min(groundGroupingMetres, groundGroupingPixels * pixel);
  const cells = new Map<string, MarkerGroup[]>();
  const visible: MarkerGroup[] = [];
  // Objectives and ground units have separate symbols even when they share a site.
  for (const marker of markers) {
    if (marker.kind==='field') continue;
    if (marker.kind==='base') {
      visible.push({marker,count:1});
      continue;
    }
    const col = Math.floor(marker.x / mergeRadius), row = Math.floor(marker.z / mergeRadius);
    let nearest: MarkerGroup | undefined;
    let nearestSquared = mergeRadius * mergeRadius;
    for (let x=col-1; x<=col+1; x++) {
      for (let z=row-1; z<=row+1; z++) {
        for (const group of cells.get(x+'/'+z) ?? []) {
          const squaredDistance = (marker.x-group.marker.x)**2 + (marker.z-group.marker.z)**2;
          if (marker.team===group.marker.team && squaredDistance < nearestSquared) {
            nearest=group;
            nearestSquared=squaredDistance;
          }
        }
      }
    }
    if (nearest) {
      nearest.count++;
      if (marker.kind !== nearest.marker.kind) {
        nearest.kinds ??= new Set([nearest.marker.kind]);
        nearest.kinds.add(marker.kind);
      }
      continue;
    }
    const group = {marker, count:1};
    const key = col+'/'+row;
    const bucket = cells.get(key);
    if (bucket) bucket.push(group); else cells.set(key,[group]);
    visible.push(group);
  }
  return visible;
}

// Reserve objective space first. Every visible glyph stays centered on its own unit.
function visibleGroundSymbols(markers: AirMarker[], pixel: number, overview: boolean) {
  const groups = groundRepresentatives(markers,pixel);
  type Box = { x:number; y:number; width:number; height:number; team:number; base:boolean };
  const cells = new Map<string, Box[]>();
  function boxFor(m:AirMarker,scale=1):Box {
    const size = targetSize(m.kind);
    return {x:m.x/pixel, y:-m.z/pixel, width:size.width*scale, height:size.height*scale, team:m.team, base:m.kind==='base'};
  }
  function reserve(box:Box) {
    const key = Math.floor(box.x/64)+'/'+Math.floor(box.y/64);
    const bucket = cells.get(key);
    if (bucket) bucket.push(box); else cells.set(key,[box]);
  }
  // Use the smaller HUD bombing-zone size (14 × 18) for crowded positions.
  // Neither the shield nor the crosshair may move or disappear at low zoom.
  const bases = groups.filter(g=>g.marker.kind==='base');
  for (const group of bases) {
    const {marker} = group;
    if (bases.some(g=>g!==group && Math.hypot(marker.x-g.marker.x,marker.z-g.marker.z)<19*pixel)) {
      group.scale = 14 / 21;
    }
    reserve(boxFor(marker,group.scale));
  }
  // Use compact group symbols when a kilometre covers fewer than four screen pixels.
  const compactScale = Math.min(1,Math.max(0.75,groundGroupingMetres/(4*pixel)));
  return groups.filter(group=>{
    const {marker}=group;
    if (marker.kind==='base') return true;
    if (group.count>1) group.scale=compactScale;
    const box = boxFor(marker,group.scale);
    const col = Math.floor(box.x/64), row = Math.floor(box.y/64);
    for (let x=col-1; x<=col+1; x++) for (let y=row-1; y<=row+1; y++) {
      for (const other of cells.get(x+'/'+y) ?? []) {
        const dx=Math.abs(box.x-other.x), dy=Math.abs(box.y-other.y);
        if (other.base) {
          // The bombing-zone glyph paints a circle inside its padded SVG viewport.
          if (Math.hypot(Math.max(0,dx-box.width/2),Math.max(0,dy-box.height/2)) < 9.5*other.width/21) return false;
        } else {
          const gap = overview && other.team===box.team ? 6 : 0;
          if (dx<(box.width+other.width)/2+gap && dy<(box.height+other.height)/2+gap) return false;
        }
      }
    }
    reserve(box);
    return true;
  });
}

export function AirMapObjects({markers, pixel, zoom, selected, onSelect, blueTeam=1}: {
  markers: AirMarker[]; pixel: number; zoom?: number; selected: string | null; onSelect: (key: string | null) => void; blueTeam?:number;
}) {
  const keyOf = (m: AirMarker) => m.id!==undefined ? 'unit/'+m.id : [m.kind,m.team,m.x,m.z,m.name].join('/');
  // Keep a site together on small screens until there is room to expand its unit types.
  const overview = zoom !== undefined && (zoom <= 2 || (zoom < 4 && pixel*groundGroupingPixels >= groundGroupingMetres));
  const groups = visibleGroundSymbols(markers,pixel,overview).concat(markers.filter(m=>m.kind==='field').map(marker=>({marker,count:1})));
  // Keep objectives visible over ground units while a selected label stays on top.
  const layer = (m: AirMarker) => selected && keyOf(m)===selected ? 3 : m.kind==='base' ? 2 : m.kind==='field' ? 1 : 0;
  groups.sort((a,b)=>layer(a.marker)-layer(b.marker));
  return <g className="maps-air-objects"><AirTargetSymbols/>{groups.map(({marker:first,count,kinds,scale}) => {
    const {x,z} = first, key = keyOf(first), field = first.kind==='field';
    const team=first.team === 1 ? '队伍 1' : first.team === 2 ? '队伍 2' : '中立或阵营未知';
    const bands=first.bands ?? [];
    const separator = chineseSite ? '、' : ', ';
    const typeLabel = [...(kinds ?? [first.kind])].map(k => uiText(labels[k] ?? '地面目标')).join(separator);
    const label = uiText(team)+' · '+typeLabel+(first.name && !kinds ? ' · '+first.name : '')
      +(bands.length ? ' '+uiText('· 点位配置 BR')+' '+bands.join(separator) : '');
    const toggle = () => onSelect(selected===key ? null : key);
    const lines = first.runways ?? [];
    const side=first.team===blueTeam ? 1 : first.team===3-blueTeam ? 2 : 0;
    const color=airTeamColors[side];
    return <g key={key} className={field?'maps-airfield-marker':'maps-ground-marker'} data-kind={first.kind} data-count={count} color={color} transform={`translate(${x} ${-z}) scale(${pixel})`}
      role="button" tabIndex={0} data-replay-tip={first.name && first.id !== undefined ? true : undefined} aria-label={label} aria-pressed={selected===key} onClick={toggle} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}}}>
      {(!first.name || first.id === undefined) && <title>{label}</title>}
      {field && !lines.length && <AirfieldIcon team={side}/>}
      {field && lines.map(([ax,az,bx,bz],i)=><AirRunway key={i}
        x1={(ax-x)/pixel} y1={(z-az)/pixel} x2={(bx-x)/pixel} y2={(z-bz)/pixel}/>)}
      {!field && <AirTargetIcon kind={first.kind} team={side} scale={scale} selected={selected===key}/>}
      {selected===key && <text textAnchor="middle" y={-21} className="maps-symbol-label" pointerEvents="none">{label}</text>}
    </g>;
  })}</g>;
}
