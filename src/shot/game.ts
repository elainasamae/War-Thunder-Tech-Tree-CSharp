// The game's own tables and formulas for a round (Data/shot/damage-model.json, built from the datamine by
// tools/build-shot-data.mjs, and each bullet's parameters in attackers.json). The formulas are checked
// against the in-game stat cards (tests/shot-game.test.ts); how the game combines the tables is not
// public, so the way they are used here is this site's reading of them.

import type { ModuleKind } from './model';

export type XrayColors = Record<ModuleKind | 'liner' | 'other', number>;
// The ground viewer palette for older snapshots that do not include gameparams colours.
export const DEFAULT_XRAY_COLORS: XrayColors = {
  crew: 0xa6c7d2, ammo: 0x0000cc, fuel: 0x0099ff, engine: 0x50a64b, transmission: 0x5fbc7b,
  breech: 0x5050ee, turretDrive: 0xecc858, fcs: 0xd180b9, radio: 0x94fdfd, liner: 0xdcf5f5, other: 0xade0ff,
};
export type Points = [number, number][];
/** Tables by caliber-to-armour ratio: [[ratio, [[angle, value], …]], …]. */
export type Tiers = [number, Points][];
export interface ShatterSection { a: number[]; d: number; n: number; p: number[]; h: number[]; f: number }
export interface ShatterPreset { normal?: 1; count?: number[]; pen?: number[]; dmg?: number[]; ratio?: number[]; sections: ShatterSection[] }
export interface FragmentParams { name: string; fill: number; radius: Points; pen: Points; dmg: Points; count: Points }
/** Armour class fields (armor_classes.blk): qualities, caps, damage multipliers and pass-through. */
export type ArmorClass = Record<string, number | boolean>;
export interface DamageModel {
  datamine: string; version: string;
  xrayColors?: XrayColors;
  ricochet: Record<string, Tiers>;
  slope: Record<string, Tiers>;
  shatters: Record<string, ShatterPreset>;
  explosive: {
    types: Record<string, [number, number]>;
    /** Blast: radii of full and no damage, armour penetration, damage and the radius within which it breaks armour (`core`). */
    splash: { inner: Points; outer: Points; pen: Points; dmg: Points; core?: Points };
    /** Overpressure (crew only) in a closed compartment and in the open: radii of full and no damage, damage. */
    pressure?: { inner: Points; outer: Points; dmg: Points };
    pressureOpen?: { inner: Points; outer: Points; dmg: Points };
    frag: FragmentParams[];
  };
  classes: Record<string, ArmorClass>;
  k: {
    energy: Points; subcaliber: Points; normalization: Points; ricochetRatio: Points; ricochetPen: Points; explosiveMass: Points;
    minSlopeCaliber: number; airArmor: number; minShatterAngle: number; explodeRestrain: number; armorResistance: number; splashThreshold: number;
    /** Penetration spread (±, kinetic and shaped charge) and the ricochet chances the protection analysis rounds to none / certain. */
    pierce?: number; cumulativePierce?: number; ricochetTest?: [number, number];
  };
}
/** One bullet's game parameters (see gameBullet in tools/build-shot-data.mjs). Calibres in millimetres. */
export interface GameBullet {
  bt: string; m: number; c: number; v: number; dc?: number; bc?: number; cx?: number; dm?: number;
  /** Lanz-Odermatt: material, working length (mm), density (kg/m³), penetrator hardness (BHN, steel only). */
  lo?: [string, number, number, number];
  /** de Marre: K, speed, mass and calibre exponents. */
  de?: [number, number, number, number];
  /** Armour power by distance: [[metres, mm], …]. */
  ap?: Points;
  /** Shaped charge: armour power (mm), jet length (m), damage, fire chance multiplier. */
  cu?: [number, number, number, number];
  ex?: [string, number];
  /** Fuse: delay (m) and the armour (mm) that arms it. */
  fu?: [number, number];
  /** Presets: ricochet, slope effect, normalisation, secondary shatters, shaped-charge shatters. */
  pr: (string | null)[];
  /** Shell fragments: total count portion, then [angle from, angle to, count portion, radius, penetration, damage scales]. */
  fr?: [number, [number, number, number, number, number, number][]];
  er?: [number, number];
  hf?: number; he?: number; hesh?: 1; tandem?: 1;
  /** The filler's shock wave harms crew (overpressure). */
  pd?: 1;
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Piecewise-linear lookup, held flat beyond both ends. */
export function interp(points: Points | undefined, x: number, fallback = 1) {
  if (!points?.length) return fallback;
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++)
    if (x <= points[i][0]) {
      const [x0, y0] = points[i - 1], [x1, y1] = points[i];
      return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  return points[points.length - 1][1];
}
/** [x0, x1, y0, y1]: y0 below x0, y1 above x1, linear between. */
export function ramp(range: number[] | undefined, x: number) {
  if (!range || range.length < 4) return 1;
  const [x0, x1, y0, y1] = range;
  return x1 === x0 ? y1 : y0 + (y1 - y0) * clamp((x - x0) / (x1 - x0), 0, 1);
}
/** A tiered table at one caliber-to-armour ratio: interpolated between the neighbouring tiers. */
export function tiered(tiers: Tiers | undefined, ratio: number, x: number, fallback = 1) {
  if (!tiers?.length) return fallback;
  if (ratio <= tiers[0][0]) return interp(tiers[0][1], x, fallback);
  for (let i = 1; i < tiers.length; i++)
    if (ratio <= tiers[i][0]) {
      const a = interp(tiers[i - 1][1], x, fallback), b = interp(tiers[i][1], x, fallback);
      return a + ((b - a) * (ratio - tiers[i - 1][0])) / (tiers[i][0] - tiers[i - 1][0]);
    }
  return interp(tiers[tiers.length - 1][1], x, fallback);
}

/** Speed (m/s) after `range` metres: constant drag coefficient in sea-level air, as the stat cards use. */
export function speedAt(b: GameBullet, range: number) {
  const caliber = (b.bc ?? b.c) / 1000, area = (Math.PI * caliber * caliber) / 4;
  return b.v * Math.exp((-1.225 * (b.cx ?? 0.38) * area * Math.max(range, 0)) / (2 * b.m));
}
// Lanz-Odermatt constants (rod material): a, c0, c1; steel uses its own hardness term.
const LANZ: Record<string, [number, number, number]> = { tungsten: [0.994, 134.5, -0.148], depletedUranium: [0.825, 90, -0.0849] };
/** Long-rod penetration (mm) at a speed, Lanz-Odermatt against RHA (BHN 260, 7.85 g/cm³). */
export function lanzOdermatt(b: GameBullet, speed: number) {
  const [material, length, density, hardness] = b.lo!;
  const rho = density / 1000, v = speed / 1000, diameter = b.dc ?? b.c, bhn = 260;
  let a: number, c: number;
  if (material === 'steel') {
    a = 1.104;
    c = 9874 * bhn ** 0.3598 * (hardness || 500) ** -0.2342;
  } else {
    const [a0, c0, c1] = LANZ[material] ?? LANZ.tungsten;
    a = a0;
    c = (c0 + c1 * bhn) * bhn;
  }
  return (length * a) / Math.tanh(0.283 + (0.0656 * length) / diameter) * Math.sqrt(rho / 7.85) * Math.exp(-c / 1000 / (rho * v * v));
}
/** de Marre penetration (mm) at a speed; explosive filler weakens the shell (penetrationByExplosiveMassModifier). */
export function deMarre(b: GameBullet, speed: number, model?: DamageModel) {
  const [k, sp, mp, cp] = b.de!;
  const mass = b.dm ?? b.m, caliber = b.dc ?? b.c, resistance = model?.k.armorResistance ?? 1900;
  let pen = (k * 100 * speed ** sp * mass ** mp) / (resistance ** sp * (caliber / 100) ** cp);
  if (b.ex && model) pen *= interp(model.k.explosiveMass, b.ex[1] / b.m);
  return pen;
}
export type PenetrationKind = 'longRod' | 'kinetic' | 'cumulative' | 'hesh' | 'he';
/** How the round defeats armour, from its bullet type. */
export function kindOf(b: GameBullet): PenetrationKind {
  if (b.hesh) return 'hesh';
  if (b.cu) return 'cumulative';
  if (b.lo) return 'longRod';
  if (/^(?:he|sam|ahead|shrapnel|frag|atgm_he|atgm_vt|rocket_tank|mp)/.test(b.bt ?? '') && !/heat/.test(b.bt ?? '')) return 'he';
  if (b.de || b.ap) return 'kinetic';
  return b.ex ? 'he' : 'kinetic';
}
/** Armour power (mm) from the round's own formula or table at `range`; undefined for rounds without one. */
export function formulaPower(b: GameBullet, range: number, model?: DamageModel) {
  const kind = kindOf(b);
  if (kind === 'cumulative' || kind === 'hesh') return b.cu?.[0] ?? 0;
  const speed = speedAt(b, range);
  if (b.lo) return lanzOdermatt(b, speed);
  const subCalibre = !!b.dm && !!b.dc && b.dc < b.c;
  if (b.de && !subCalibre) return deMarre(b, speed, model);
  if (b.ap?.length) return interp(b.ap, range, 0);
  return undefined;
}
/**
 * Armour power (mm, against a plate square to it) at `range`: shaped charges keep theirs; long rods and shells
 * use their formula (Lanz-Odermatt, de Marre — they reproduce the stat cards and follow the current game data)
 * or their armour-power table; sub-calibre cores, whose formula is not known, the stat card's own table
 * (`table`: [[metres, mm], …]).
 */
export function armorPower(b: GameBullet, range: number, model?: DamageModel, table?: Points) {
  return formulaPower(b, range, model) ?? (table?.length ? interp(table, range, 0) : 0);
}
/** Effective thickness factor of a plate for a kinetic round (replaces 1 / cos): the round's slope-effect preset. */
export function slopeEffect(model: DamageModel, preset: string | null | undefined, angleFromNormal: number, caliberToArmor: number) {
  const fromSurface = 90 - clamp(angleFromNormal, 0, 90);
  const tiers = preset ? model.slope[preset] : undefined;
  if (!tiers) return 1 / Math.max(Math.cos((angleFromNormal * Math.PI) / 180), 0.05);
  return tiered(tiers, caliberToArmor, fromSurface);
}
/** Ricochet probability off a plate; presets without ratio tiers scale by the general caliber-to-armour modifier. */
export function ricochetChance(model: DamageModel, preset: string | null | undefined, angleFromNormal: number, caliberToArmor: number) {
  const tiers = (preset && model.ricochet[preset]) || model.ricochet.default;
  if (!tiers) return 0;
  let p = tiered(tiers, caliberToArmor, 90 - clamp(angleFromNormal, 0, 90), 0);
  if (tiers.length === 1) p *= interp(model.k.ricochetRatio, caliberToArmor);
  return clamp(p, 0, 1);
}
/** Damage of a kinetic hit from its energy (J); sub-calibre rods count part of their mass. */
export function kineticDamage(model: DamageModel, b: GameBullet, speed: number) {
  const ratio = b.dc && b.dc < b.c ? b.dc / b.c : 1;
  const mass = b.m * (ratio < 1 ? interp(model.k.subcaliber, ratio) : 1);
  return interp(model.k.energy, 0.5 * mass * speed * speed, 0);
}
/** TNT equivalent (kg) of the filler. */
export function tntOf(model: DamageModel, b: GameBullet) {
  if (!b.ex) return 0;
  return b.ex[1] * (model.explosive.types[b.ex[0]]?.[0] ?? 1);
}
/**
 * Stat-card penetration at an impact angle: the plate T with T · slope(angle, caliber / T) = power. T · slope
 * grows with T, so the root is found by bisection (plain iteration oscillates on steep presets such as APBC);
 * tools/update-ground-ammunition.mjs builds the tech tree's ammunition tables the same way.
 */
export function statCardAngle(model: DamageModel, b: GameBullet, power: number, angleFromNormal: number) {
  const kind = kindOf(b);
  if (kind === 'cumulative') return power * Math.cos((angleFromNormal * Math.PI) / 180);
  if (kind === 'hesh' || !angleFromNormal || !(power > 0)) return power;
  let low = 0, high = power;
  for (let i = 0; i < 60; i++) {
    const t = (low + high) / 2;
    if (t * slopeEffect(model, b.pr[1], angleFromNormal, b.c / Math.max(t, 1e-6)) > power) high = t;
    else low = t;
  }
  return (low + high) / 2;
}
