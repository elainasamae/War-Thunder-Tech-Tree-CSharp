import type { BattleZoneTargets, BattleZoneTargetVariant } from './customLoadoutTypes';

export type BaseDamageStatus = 'sufficient' | 'insufficient' | 'unknown';

export interface LoadoutBaseVariant extends BattleZoneTargetVariant {
  requiredDamage: number;
  status: BaseDamageStatus;
}

export interface LoadoutBaseResult {
  status: BaseDamageStatus;
  partial: boolean;
  highestHealth: number | null;
  variants: LoadoutBaseVariant[];
  note?: string;
}

const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;

/** Compare full-precision carried damage with each provided base profile.
 * No profile means an old immutable file or unavailable data, not zero HP.
 * Legacy files retain their five percent estimate. Native self-burning starts
 * only below the game's configured remaining-HP fraction, so that threshold is exclusive.
 */
export function customLoadoutBase(targets: BattleZoneTargets | undefined, damage: number | null, complete: boolean): LoadoutBaseResult | null {
  if (targets === undefined) return null;
  const unknown: LoadoutBaseResult = { status: 'unknown', partial: false, highestHealth: null, variants: [] };
  const legacyBurnout = targets?.burnout_remaining_fraction === 0.05 && targets.burnout_requires_strictly_below === undefined;
  const nativeBurnout = positive(targets?.burnout_remaining_fraction) && targets.burnout_remaining_fraction < 1
    && targets.burnout_requires_strictly_below === true;
  if (!targets || targets.mode !== 'air_realistic' || (!legacyBurnout && !nativeBurnout)
    || !Array.isArray(targets.variants) || targets.variants.length === 0
    || (targets.note !== undefined && typeof targets.note !== 'string')) return unknown;
  const ids = new Set<string>();
  for (const variant of targets.variants) {
    if (!variant || typeof variant.id !== 'string' || !variant.id.trim() || ids.has(variant.id)
      || typeof variant.label !== 'string' || !variant.label.trim() || !positive(variant.health)
      || (variant.room_br_min !== undefined && !positive(variant.room_br_min))
      || (variant.room_br_max !== undefined && !positive(variant.room_br_max))
      || (variant.room_br_min !== undefined && variant.room_br_max !== undefined && variant.room_br_min > variant.room_br_max)) return unknown;
    ids.add(variant.id);
  }
  const known = complete && typeof damage === 'number' && Number.isFinite(damage) && damage >= 0;
  const variants = targets.variants.map(variant => {
    const requiredDamage = variant.health * (1 - targets.burnout_remaining_fraction);
    const destroyed = known && (damage >= variant.health || (nativeBurnout ? damage > requiredDamage : damage >= requiredDamage));
    const status: BaseDamageStatus = !known ? 'unknown' : destroyed ? 'sufficient' : 'insufficient';
    return { ...variant, requiredDamage, status };
  }).sort((a, b) => b.health - a.health);
  const sufficient = variants.filter(variant => variant.status === 'sufficient').length;
  return {
    status: !known ? 'unknown' : sufficient === variants.length ? 'sufficient' : 'insufficient',
    partial: sufficient > 0 && sufficient < variants.length,
    highestHealth: variants[0].health,
    variants,
    note: targets.note?.trim() || undefined,
  };
}
