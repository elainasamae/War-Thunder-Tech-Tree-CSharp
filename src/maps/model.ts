// Ground battle map data (Data/maps/ground.json, built by tools/update-ground-maps.mjs) and the
// geometry the page needs. World coordinates are game metres: x east, z north. The SVG uses
// x right and y down, so y = -z.

export type Difficulty = 'arcade' | 'realistic' | 'simulator';
export interface Label { en: string; zh: string }
export interface Area { x: number; z: number; w: number; h: number; angle: number }
export interface Capture { x: number; z: number; r: number; team: number; label: string; index?: number; shape?: 'box' | 'ellipse'; w?: number; h?: number; rx?: number; rz?: number; angle?: number }
export interface Spawn { x: number; z: number; team: number; angle: number }
export interface Variant { area: Area; captures: Capture[]; spawns: Spawn[] }
export interface LevelInfo {
  level: string;
  tankMap: [number, number, number, number];
  image: string | null;
  /** The whole level (aircraft and helicopters spawn far outside the tank battle). */
  fullMap?: [number, number, number, number];
  fullImage?: string | null;
}
/** A team's runway (per room rank) and helipads (forward / rear), x east / z north in metres. */
export interface Airfield { team: number; x: number; z: number; angle: number; length: number; ranks?: 'low' | 'high' }
export interface Helipad { team: number; x: number; z: number; rear: boolean }
export interface Mission extends Partial<LevelInfo> {
  id: string;
  mode: Label;
  modeKey: string;
  variants: Partial<Record<Difficulty, Variant>>;
}
export interface GroundMap extends LevelInfo { id: string; name: Label; missions: Mission[]; airfields?: Airfield[]; helipads?: Helipad[] }
export interface GroundData {
  source: { repository: string; commit: string; version?: string; sourceDate?: string };
  maps: GroundMap[];
}

export const DIFFICULTIES: Difficulty[] = ['arcade', 'realistic', 'simulator'];
export const DIFFICULTY_LABELS: Record<Difficulty, string> = { arcade: '街机', realistic: '历史', simulator: '全真' };
/** The in-game grid splits the battle area into 10 × 10 cells: rows A–J top-down, columns 1–10. */
export const GRID_CELLS = 10;
export const ROWS = 'ABCDEFGHIJ';
/** Grid row letter: A–Z, then AA, AB … for the large air maps. */
export const rowLabel = (row: number): string =>
  row < 26 ? String.fromCharCode(65 + row) : rowLabel(Math.floor(row / 26) - 1) + String.fromCharCode(65 + (row % 26));

/** The level a mission is played on (some missions of a location use another level). */
export function missionLevel(map: GroundMap, mission: Mission): LevelInfo {
  return mission.level ? {
    level: mission.level, tankMap: mission.tankMap ?? map.tankMap, image: mission.image ?? null,
    fullMap: mission.fullMap, fullImage: mission.fullImage ?? null,
  } : map;
}

/** World point → battle-area local frame (metres from the centre, east/north along the box axes). */
export function toLocal(area: Area, x: number, z: number) {
  const a = (area.angle * Math.PI) / 180;
  const dx = x - area.x, dz = z - area.z;
  return { u: dx * Math.cos(a) + dz * Math.sin(a), v: -dx * Math.sin(a) + dz * Math.cos(a) };
}

/** Grid square of a world point, e.g. "C4"; undefined outside the battle area. */
export function gridCell(area: Area, x: number, z: number) {
  const { u, v } = toLocal(area, x, z);
  const col = Math.floor(((u + area.w / 2) / area.w) * GRID_CELLS);
  const row = Math.floor(((area.h / 2 - v) / area.h) * GRID_CELLS);
  if (col < 0 || col >= GRID_CELLS || row < 0 || row >= GRID_CELLS) return undefined;
  return `${ROWS[row]}${col + 1}`;
}

/** Axis-aligned SVG box (y = -z) around the battle area, with a margin as a fraction of its size. */
export function viewBoxFor(area: Area, margin = 0.06) {
  const a = (area.angle * Math.PI) / 180;
  const halfW = (Math.abs(Math.cos(a)) * area.w + Math.abs(Math.sin(a)) * area.h) / 2;
  const halfH = (Math.abs(Math.sin(a)) * area.w + Math.abs(Math.cos(a)) * area.h) / 2;
  const pad = Math.max(halfW, halfH) * 2 * margin;
  return { x: area.x - halfW - pad, y: -area.z - halfH - pad, w: (halfW + pad) * 2, h: (halfH + pad) * 2 };
}

/** Distance in metres between two world points. */
export const distance = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Mode tab label; repeated modes (several missions of one type) get a running number. */
export function missionLabels(missions: Mission[], language: keyof Label = 'zh') {
  return numberedLabels(missions.map(m => m.mode[language] || m.mode.zh));
}

export function numberedLabels(labels: string[]) {
  const seen = new Map<string, number>();
  const totals = new Map<string, number>();
  for (const label of labels) totals.set(label, (totals.get(label) ?? 0) + 1);
  return labels.map(label => {
    const n = (seen.get(label) ?? 0) + 1;
    seen.set(label, n);
    return (totals.get(label) ?? 0) > 1 ? `${label} ${n}` : label;
  });
}

/** Selection from the address (?map=&mission=&d=), falling back to the first valid choice. */
export function resolveSelection(data: GroundData, params: URLSearchParams) {
  const map = data.maps.find((m) => m.id === params.get('map')) ?? data.maps[0];
  const mission = map?.missions.find((m) => m.id === params.get('mission')) ?? map?.missions[0];
  const wanted = params.get('d') as Difficulty | null;
  const difficulty = mission && wanted && DIFFICULTIES.includes(wanted) && mission.variants[wanted] ? wanted : DIFFICULTIES.find((d) => mission?.variants[d]) ?? 'arcade';
  return { map, mission, difficulty };
}

/** Room battle ratings a map is played at (GET /api/maps/battle-ratings, sampled official replays). */
export type RatingMode = 'arcade' | 'realistic' | 'simulation';
export const RATING_MODE: Record<Difficulty, RatingMode> = { arcade: 'arcade', realistic: 'realistic', simulator: 'simulation' };
export interface RatingStat { n: number; min: number; max: number; bands: Record<string, number> }
export interface MapRatings {
  updated_at: string | null;
  window_days: number;
  samples: number;
  /** Keyed by the map's English name as the official replay list shows it. */
  maps: Record<string, Partial<Record<RatingMode, RatingStat>>>;
}
/** Fewer battles than this give no reliable range; the map then counts as unknown. */
export const MIN_RATING_SAMPLES = 5;
/** Battle ratings up to the game's highest one (air-sim.json has it from wpcost.blkx): 1.0, 1.3, 1.7 … 15.3. */
export const battleRatings = (max = 15.3) => Array.from({ length: Math.round((max - 1) * 3) + 1 }, (_, rank) => Math.round((rank / 3 + 1) * 10) / 10);
export const BATTLE_RATINGS = battleRatings();

export function mapRating(ratings: MapRatings | null, map: GroundMap, difficulty: Difficulty): RatingStat | undefined {
  if (!ratings) return undefined;
  const name = map.name.en.toLowerCase();
  const found = Object.entries(ratings.maps).find(([location]) => location.toLowerCase() === name)?.[1];
  return found?.[RATING_MODE[difficulty]];
}

export const formatBr = (br: number) => br.toFixed(1);

/** The game's own BR range per map for one mode (Data/maps/ground-battle-ratings.json, map preferences screen). */
export interface GameRatings {
  source: string;
  date: string;
  mode: RatingMode;
  maps: Record<string, { min: number; max: number | null }>;
}
/** A map's weather / season versions (ardennes_snow) share the battle ratings of the map itself. */
export const seasonBase = (id: string) => id.replace(/_snow(?=_|$)/, '');

/** The game's range of a map, or of another weather version of it. */
export function gameRange(game: GameRatings, id: string) {
  return game.maps[id] ?? Object.entries(game.maps).find(([other]) => seasonBase(other) === seasonBase(id))?.[1];
}

/** max null: from min upwards. */
export interface MapRange { min: number; max: number | null; source: 'game' | 'sampled'; n?: number }

/** The game's range when it has one for this mode, else the sampled one once there are enough battles. */
export function mapRange(game: GameRatings | null, ratings: MapRatings | null, map: GroundMap, difficulty: Difficulty): MapRange | undefined {
  const own = game && game.mode === RATING_MODE[difficulty] ? gameRange(game, map.id) : undefined;
  if (own) return { min: own.min, max: own.max, source: 'game' };
  const stat = mapRating(ratings, map, difficulty);
  return stat && stat.n >= MIN_RATING_SAMPLES ? { min: stat.min, max: stat.max, source: 'sampled', n: stat.n } : undefined;
}

export const formatRange = (range: MapRange) =>
  range.max === null ? `${formatBr(range.min)}+` : range.max === range.min ? formatBr(range.min) : `${formatBr(range.min)}–${formatBr(range.max)}`;
