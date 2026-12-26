import { numberedLabels, type LevelInfo, type Variant } from './model';
import type { ReplayTracks } from './tracks';

export interface AirBattleMap {
  level: string;
  name: { zh: string; en: string };
  map: LevelInfo['tankMap'];
  image: string | null;
  missions: string[];
  missionNames?: Record<string,string>;
  objects?: string;
  runwayModels?: RunwayModels;
  ratingTitles?: Record<string,string[]>;
}
export type RunwayLine = [number,number,number,number];
export type RunwayModels = Record<string,[number,number,number,number,number,number][]>;
export type FieldGeometry = ({ line: RunwayLine } | { model: string; tm: number[] }) & {name?:string};
export type MissionMarker = [kind: string, team: number, x: number, z: number, minRank?: number, maxRank?: number, geometry?: FieldGeometry];
export interface MissionLayout { mode: string; markers: MissionMarker[]; replayTitle?: string }

export function runwayLines(geometry?: FieldGeometry, models?: RunwayModels): RunwayLine[] {
  if (!geometry) return [];
  if ('line' in geometry) return [geometry.line];
  const {model,tm} = geometry;
  if (tm.length!==12) return [];
  const world = (x:number,y:number,z:number,axis:0|2) => Math.round(tm[9+axis]+tm[axis]*x+tm[3+axis]*y+tm[6+axis]*z);
  return (models?.[model] ?? []).map(([x,y,z,a,b,c])=>[world(x,y,z,0),world(x,y,z,2),world(a,b,c,0),world(a,b,c,2)]);
}

export interface AirRatingSample { title:string; mode:string; min:number; max:number; n:number }
export interface AirRatings { windowDays:number; missions:AirRatingSample[] }
export const airModeNames: Record<string,string> = { historical:'历史', arcade:'街机', simulator:'全真', enduring_confrontation:'持久对抗' };
export function airMissionLabels(
  map: AirBattleMap,
  layouts?: Record<string,MissionLayout> | null,
  language: 'zh' | 'en' = 'zh',
  translate: (value: string) => string = value => value,
) {
  return numberedLabels(map.missions.map(id => {
    const layout = layouts?.[id];
    const mode = layout && airModeNames[layout.mode];
    const title = map.missionNames?.[id];
    const category = title?.match(/^【([^ 】]+)([^】]*)】(.*)$/);
    // Keep the game's mission-specific place name and variant symbols when translating the category.
    const place = layout?.replayTitle?.replace(/^\[[^\]]+\]\s*/, '') || map.name.en;
    const name = category
      ? language === 'zh'
        ? '【' + translate(category[1]) + category[2] + '】' + category[3]
        : '[' + translate(category[1]) + category[2] + '] ' + place
      : (language === 'zh' && title) || layout?.replayTitle || translate('任务');
    return mode ? translate(mode) + ' · ' + name : name;
  }));
}
const titleKey = (s:string) => s.trim().toLowerCase().replace(/\s+/g,' ');
const archiveMode:Record<string,string> = {historical:'realistic',arcade:'arcade',enduring_confrontation:'simulation',simulator:'simulation'};
function mapSamples(ratings:AirRatings,mode:string,titles:string[]) {
  const names=new Set(titles.map(titleKey));
  return ratings.missions.filter(r=>r.mode===archiveMode[mode] && names.has(titleKey(r.title)));
}
function bounds(source:AirRatingSample[]) {
  return {min:Math.min(...source.map(r=>r.min)),max:Math.max(...source.map(r=>r.max)),n:source.reduce((sum,r)=>sum+r.n,0)};
}
export const brLabel = (r:{min:number;max:number}) => r.min===r.max ? r.min.toFixed(1) : r.min.toFixed(1)+'–'+r.max.toFixed(1);
export function airListRating(ratings: AirRatings, mode: string, titles: string[]) {
  const rows = mapSamples(ratings,mode,titles);
  if (!rows.length) return undefined;
  const sample = bounds(rows);
  const name = mode === 'enduring_confrontation' ? '全真 · 持久对抗' : airModeNames[mode];
  return { label: brLabel(sample), modeLabel: name, title: `${name}对局权重 · 近 ${ratings.windowDays} 天 · ${sample.n} 场回放` };
}
export function airMapListRating(map:AirBattleMap, ratings?:AirRatings | null) {
  if (ratings) {
    for (const mode of ['historical','arcade','enduring_confrontation','simulator']) {
      const titles=map.ratingTitles?.[mode];
      if (!titles?.length) continue;
      const rating=airListRating(ratings,mode,titles);
      if (rating) return rating;
    }
    return { label:'暂无样本', title:`近 ${ratings.windowDays} 天暂无该地图的空战回放样本`, muted:true };
  }
  return ratings===null
    ? { label:'暂不可用', title:'空战权重数据暂时无法加载', muted:true }
    : { label:'加载中', title:'正在加载空战权重数据', muted:true };
}
export function airRatingFor(ratings:AirRatings, layouts:Record<string,MissionLayout>, id:string) {
  const layout=layouts[id];
  if (!layout) return;
  const peers=Object.values(layouts).filter(l=>l.mode===layout.mode);
  const title=titleKey(layout.replayTitle ?? '');
  const compatible=mapSamples(ratings,layout.mode,peers.map(l=>l.replayTitle ?? ''));
  const exact=compatible.filter(r=>titleKey(r.title)===title);
  const source=exact.length ? exact : compatible;
  if (!source.length) return;
  const scope=exact.length ? peers.filter(l=>titleKey(l.replayTitle ?? '')===title).length>1 ? '同名任务' : '当前任务' : '同图同模式';
  return { scope, ...bounds(source) };
}

/** The mission a map opens with: a realistic battle with airfields, which the map list's battle ratings speak of. */
export function defaultAirMission(missions: string[], layouts?: Record<string,MissionLayout> | null): string | undefined {
  const fields = missions.filter(id => layouts?.[id]?.markers?.some(m => m[0] === 'field'));
  const realistic = fields.filter(id => layouts![id].mode === 'historical');
  return realistic.find(id => layouts![id].replayTitle?.startsWith('[Operation]')) ?? realistic[0] ?? fields[0]
    ?? missions.find(id => layouts?.[id]?.markers?.length) ?? missions[0];
}

export function findAirBattleMap(maps: AirBattleMap[], tracks: Pick<ReplayTracks, 'level' | 'mission'>) {
  if (tracks.level) return maps.find(m => m.level === tracks.level!.toLowerCase());
  return maps.find(m => tracks.mission && m.missions.includes(tracks.mission.toLowerCase()));
}

export function airMapFrame(id: string, bounds: LevelInfo['tankMap'], image: string | null) {
  const [left, bottom, right, top] = bounds;
  const level: LevelInfo = { level: id, tankMap: bounds, image };
  const variant: Variant = { captures: [], spawns: [], area: {
    x: (right + left) / 2, z: (top + bottom) / 2, w: right - left, h: top - bottom, angle: 0,
  } };
  return { level, variant };
}
