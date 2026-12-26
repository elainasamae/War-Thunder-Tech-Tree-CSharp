// Air simulator battle maps (Data/maps/air-sim.json, built by tools/update-air-sim-maps.mjs):
// Enduring Confrontation. Coordinates are game metres, x east / z north.
import { rowLabel } from './model';

export interface AirPoint { x: number; z: number }
export type AirRow = 'far' | 'mid' | 'near';
/**
 * One room-rank set (the game picks small / mid / high fields by the room's ranks) and how many
 * airfields each team opens per row in it.
 */
export interface AirTier { id: string; min: number; max: number | null; counts: Record<string, Record<AirRow, number>> }
/** An approximate place where a battle of this rank set opens one of the team's airfields. */
export interface AirSimAirfield extends AirPoint {
  tier: string;
  team: number;
  /** 1 along the team's own edge of the map, 2 middle, 3 near the front. */
  row: number;
  n: number;
  /** Candidate slots of the mission file this place stands for. */
  candidates: number;
  runway?: [AirPoint, AirPoint];
  width?: number;
  /** CCRP target points in the game's order: 0 runway, 1 fuel depot, 2 hangars, 3 houses. */
  points: (AirPoint & { n: number })[];
}
/** Where a team's one carrier starts, roughly: the middle of its start points (it sails on in battle). */
export interface AirSimCarrier extends AirPoint {
  team: number;
  candidates: number;
  /** Course in degrees, counter-clockwise from east. */
  heading: number;
}
export interface AirSimMap {
  id: string;
  mission: string;
  name: { en: string; zh: string };
  level: string;
  map: [number, number, number, number];
  image: string | null;
  /** The map grid the game shows (10 × 10 over the level): top-left corner, cell size (x, z), columns and rows. */
  grid: { x: number; z: number; step: [number, number]; cols: number; rows: number };
  tiers: AirTier[];
  airfields: AirSimAirfield[];
  carriers: AirSimCarrier[];
}
/**
 * Airfield module HP for a range of room battle ratings (max null: and above): the runway, each of
 * the fuel depot / hangars / houses (also the bombing zone of a detected airfield), and what each
 * module gets back per repair step.
 */
export interface AirfieldHp { minBr: number; maxBr: number | null; runway: number; module: number; restore: number | null }
/** `maxBr`: the highest battle rating of the game. */
export interface AirSimData { source: { commit: string; version?: string }; maxBr?: number; airfieldHp?: AirfieldHp[]; maps: AirSimMap[] }

export const CCRP_LABELS = ['跑道', '油库', '机库', '居民区'];
/** What losing each module does (the airfield template's damage logic). */
export const CCRP_EFFECTS = [
  '血量归零后不能在此机场出生',
  '受损越重，加油和装弹越慢（最多 10 倍）',
  '受损越重，维修越慢（最多 10 倍）',
  '受损越重，整个机场回血越慢（最多 10 倍）',
];
export const ROW_LABELS: Record<number, string> = { 1: '底线', 2: '中线', 3: '前沿' };
export const ROW_KEYS: AirRow[] = ['far', 'mid', 'near'];

export const tierLabel = (tier: AirTier) =>
  tier.max === null ? `${tier.min.toFixed(1)}+` : `${tier.min.toFixed(1)}–${tier.max.toFixed(1)}`;

/** The whole level (its map image), which the page frames: airfields lie near its edges, past the grid. */
export function airArea(map: AirSimMap) {
  const [x0, z0, x1, z1] = map.map;
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, h: z1 - z0, angle: 0 };
}

/** The game's grid lines across the level: x of the vertical and z of the horizontal ones. */
export function airGridLines(map: AirSimMap) {
  const [x0, z0, x1, z1] = map.map;
  const { x, z, step } = map.grid;
  const xs: number[] = [], zs: number[] = [];
  for (let k = Math.ceil((x0 - x) / step[0]); x + k * step[0] <= x1; k++) xs.push(x + k * step[0]);
  for (let k = Math.ceil((z - z1) / step[1]); z - k * step[1] >= z0; k++) zs.push(z - k * step[1]);
  return { xs, zs };
}

/** Grid square of a point, e.g. "F7"; a point beyond the grid gets the nearest edge square. */
export function airCell(map: AirSimMap, p: AirPoint) {
  const { x, z, step, cols, rows } = map.grid;
  const col = Math.min(cols - 1, Math.max(0, Math.floor((p.x - x) / step[0])));
  const row = Math.min(rows - 1, Math.max(0, Math.floor((z - p.z) / step[1])));
  return `${rowLabel(row)}${col + 1}`;
}

export const runwayLength = (airfield: AirSimAirfield) =>
  airfield.runway ? Math.hypot(airfield.runway[0].x - airfield.runway[1].x, airfield.runway[0].z - airfield.runway[1].z) : undefined;
