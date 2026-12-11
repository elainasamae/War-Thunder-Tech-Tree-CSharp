export interface CustomLoadoutReference {
  slot: number;
  option: string;
}

export interface CustomLoadoutStore {
  id: string;
  name: string;
  name_zh: string | null;
  count: number;
}

export interface CustomLoadoutOption {
  id: string;
  /** Exact whole-aircraft preset identity for aircraft without editable WeaponSlots. */
  preset_id?: string;
  preset_file?: string;
  name: string;
  name_zh: string | null;
  stores: CustomLoadoutStore[];
  /** Full carried mass, including containers and other equipment in this option. */
  mass_kg: number | null;
  weight_complete: boolean;
  /** Entire option contribution, including the container's ammunition exactly once. */
  battle_zone_damage?: number | null;
  battle_zone_complete?: boolean;
  /** True when carried damage includes a physical explosion estimate. */
  battle_zone_estimated?: boolean;
  /** A known damaging ground store, even when its exact damage is unavailable. */
  battle_zone_damaging?: boolean;
  /** Separate input used by the game's custom preset reward calculation. */
  battle_zone_reward_damage?: number | null;
  battle_zone_reward_complete?: boolean;
  bomb_count?: number;
  requires: CustomLoadoutReference[];
  excludes: CustomLoadoutReference[];
  required_mods: string[];
  icon?: string | null;
  icon_url?: string | null;
}

export interface CustomLoadoutSlot {
  /** The game's physical WeaponSlot.index, used in dependency references. */
  id: number;
  /** Zero-based display position. Several physical slots can share one display position. */
  tier: number;
  order: number;
  not_for_imbalance: boolean;
  options: CustomLoadoutOption[];
}

export type CustomLoadoutSelection = Record<string, string>;

export interface BattleZoneReward {
  presetDmgMin: number;
  presetDmgMax: number;
  bombingRewardModifier: number;
  fighterBombingRewardMul: number;
  premBombingRewardMul: number;
  piecewiseLinearTable: { v: [number, number][] };
  isPremium: boolean;
  isFighter: boolean;
}

export interface BattleZoneTargetVariant {
  id: string;
  label: string;
  health: number;
  /** Reachable room maximum BR, not this aircraft's own BR. Omitted by older files. */
  room_br_min?: number;
  room_br_max?: number;
}

export interface BattleZoneTargets {
  mode: 'air_realistic';
  /** Native game fraction (finite, between 0 and 1); legacy files only support the 0.05 estimate. */
  burnout_remaining_fraction: number;
  /** Native self-burning starts strictly below this fraction of full HP. Absent in legacy files. */
  burnout_requires_strictly_below?: true;
  variants: BattleZoneTargetVariant[];
  note?: string;
}

export interface CustomLoadoutData {
  schema: 1;
  /** Fixed presets use one mutually exclusive whole-aircraft choice, not a physical pylon. */
  mode?: 'fixed-presets';
  unit_id: string;
  commit: string;
  source?: string;
  battle_zone_reward?: BattleZoneReward;
  battle_zone_targets?: BattleZoneTargets;
  /** WeaponSlots.weaponsSlotCount, not the number of physical slots. */
  slot_count: number;
  limits: {
    max_mass_kg: number | null;
    max_left_mass_kg: number | null;
    max_right_mass_kg: number | null;
    max_imbalance_kg: number | null;
  };
  slots: CustomLoadoutSlot[];
  presets?: {
    id: string;
    name: string;
    name_zh: string | null;
    selections: CustomLoadoutSelection;
  }[];
}

export type CustomLoadoutIssueCode =
  | 'unknown-slot' | 'unknown-option' | 'tier-conflict'
  | 'missing-dependency' | 'dependency-conflict' | 'excluded-option'
  | 'unknown-mass' | 'over-total-mass' | 'over-left-mass' | 'over-right-mass' | 'over-imbalance';

export interface CustomLoadoutIssue {
  code: CustomLoadoutIssueCode;
  message: string;
  /** Physical slot IDs; use data.slots to resolve their visible tier. */
  slots: number[];
  source?: CustomLoadoutReference;
  target?: CustomLoadoutReference;
  value?: number;
  limit?: number;
}

export interface CustomLoadoutTotals {
  mass_kg: number | null;
  left_mass_kg: number | null;
  right_mass_kg: number | null;
  center_mass_kg: number | null;
  imbalance_kg: number | null;
  known_mass_kg: number;
  complete: boolean;
}

export interface CustomLoadoutValidation {
  valid: boolean;
  issues: CustomLoadoutIssue[];
  totals: CustomLoadoutTotals;
}
