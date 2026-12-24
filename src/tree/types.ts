export type VehicleType = 'ground' | 'aviation' | 'helicopter' | 'ship' | 'boat';
/** Bluewater fleet (ship) and coastal fleet (boat). */
export const NAVAL_TYPES: readonly VehicleType[] = ['ship', 'boat'];
export const isNaval = (type: VehicleType) => NAVAL_TYPES.includes(type);
export type Mode = 'ab' | 'rb' | 'sb' | 'trb' | 'tsb';
export interface Country {
  code: string;
  name: string;
  name_en: string;
  flag?: string;
  /** The trees this nation has, by vehicle type. */
  types?: Partial<Record<VehicleType, unknown>>;
}
export interface CountriesIndex {
  generated_at: string;
  game_data_version?: string;
  countries: Country[];
}
export interface NameIndex {
  vehicles: Record<string, string>;
  english?: Record<string, string>;
  groups: Record<string, string>;
}
export interface DynamicBattleRating {
  base_ranks: Record<Mode, number>;
  modifications: Record<string, number>;
}
export interface Vehicle {
  unit_id: string;
  vehicle: string;
  /** The English name, where `vehicle` was put into the page's language (site-names.ts). */
  vehicle_en?: string;
  rank: string;
  rank_number: number;
  tree_section: string;
  tree_row: number | null;
  tree_column: number | null;
  tree_order: number;
  group_id: string | null;
  group_name: string | null;
  group_position: number | null;
  premium_kind: string | null;
  requirement_id: string | null;
  requirement_name: string | null;
  image_url: string | null;
  url: string | null;
  research_rp: number | null;
  /** Squadron RP is separate from normal research and planning totals. */
  squadron_research_rp?: number;
  research_display: string | null;
  purchase_sl: number | null;
  purchase_ge?: number | null;
  purchase_display: string | null;
  battle_rating_ab: string | null;
  battle_rating_rb: string | null;
  battle_rating_sb: string | null;
  battle_rating_trb?: string | null;
  battle_rating_tsb?: string | null;
  /** Integer economy ranks and modification thresholds from this tree's game snapshot. */
  dynamic_battle_rating?: DynamicBattleRating | null;
  /** Ships and boats: the main role on the wiki ("Destroyer", "Battleship"). */
  role?: string | null;
  /** The game's base vehicle type, with its English and Chinese display names. */
  classification?: { code: string; name: string; name_zh: string; icon?: string; color?: string };
  /** A vehicle of a coming update: in the game files (development server), not yet in the live game. */
  in_development?: boolean;
}
export interface TreeData {
  country: string;
  country_code: string;
  vehicle_type: VehicleType;
  vehicle_type_name: string;
  generated_at: string;
  /** Vehicles of each rank needed to open the next rank, when the game sets them per tree. */
  unlock_requirements?: Record<string, number>;
  vehicles: Vehicle[];
}
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };
export type DetailTab =
  'basic' | 'equipment' | 'specifications' | 'ammunition' | 'loadouts' | 'modifications';
export interface ModNames {
  categories?: Record<string, string>;
  mods: Record<string, string>;
  /** Other languages than Chinese: names that differ from the usual translation of the English name, by mod_id. */
  ids?: Record<string, string>;
  /** Weapons, belts, rounds and stores by their Chinese name. */
  terms?: Record<string, string>;
}
