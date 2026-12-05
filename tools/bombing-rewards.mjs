// Mirrors globals/econweaponutils.nut, std/math.nut and the ×10 UI decoration
// in scripts/weaponry/weaponrytooltippkg.nut. Reward input stays independent
// from the complete carried damage and optional physical explosion estimates.
const finite = value => typeof value === 'number' && Number.isFinite(value);
const nonnegative = value => finite(value) && value >= 0;
const list = value => value == null ? [] : Array.isArray(value) ? value : [value];

export function bombingRewardProfile(warpoints, unit) {
  const config = warpoints?.BombingRewardMultipliers;
  if (!config || !unit || typeof unit.unitClass !== 'string' || !unit.unitClass) return null;
  const profile = {
    presetDmgMin: config.presetDmgMin, presetDmgMax: config.presetDmgMax,
    bombingRewardModifier: config.bombingRewardModifier,
    fighterBombingRewardMul: config.fighterBombingRewardMul,
    premBombingRewardMul: config.premBombingRewardMul,
    piecewiseLinearTable: structuredClone(config.piecewiseLinearTable),
    isPremium: unit.costGold != null, isFighter: unit.unitClass === 'exp_fighter',
  };
  return validProfile(profile) ? profile : null;
}

function validProfile(profile) {
  if (!profile || !(finite(profile.presetDmgMin) && profile.presetDmgMin > 1)
    || !(finite(profile.presetDmgMax) && profile.presetDmgMax > profile.presetDmgMin)
    || !(finite(profile.bombingRewardModifier) && profile.bombingRewardModifier > 1)
    || !(finite(profile.fighterBombingRewardMul) && profile.fighterBombingRewardMul > 0)
    || !(finite(profile.premBombingRewardMul) && profile.premBombingRewardMul > 0)
    || typeof profile.isPremium !== 'boolean' || typeof profile.isFighter !== 'boolean') return false;
  const points = profile.piecewiseLinearTable?.v;
  return Array.isArray(points) && points.length > 0 && points.every((point, i) =>
    Array.isArray(point) && point.length === 2 && nonnegative(point[0]) && nonnegative(point[1])
    && (i === 0 || point[0] > points[i - 1][0]));
}

/** Final game UI coefficient (before one-decimal display formatting), not a SL/RP bonus. */
export function calculateBombingReward(profile, damage) {
  if (!validProfile(profile) || !finite(damage) || damage <= 0) return null;
  if (damage >= 200000) {
    const points = profile.piecewiseLinearTable.v;
    // The client returns this branch before applying premium/fighter modifiers.
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      if (damage <= x || i === points.length - 1) return y * 10;
      const [nextX, nextY] = points[i + 1];
      if (damage <= nextX) return (y + (nextY - y) * (damage - x) / (nextX - x)) * 10;
    }
  }
  const scale = 1 + (profile.bombingRewardModifier - 1) *
    (damage - profile.presetDmgMin) / (profile.presetDmgMax - profile.presetDmgMin);
  let value = scale * profile.presetDmgMin / damage;
  if (profile.isPremium) value *= profile.premBombingRewardMul;
  value = Math.min(value, 1);
  if (profile.isFighter) value *= profile.fighterBombingRewardMul;
  return value * 10;
}

/** The requested display default when damaging stores have no GUI reward input. */
export function maximumBombingReward(profile) {
  return validProfile(profile) ? (profile.isFighter ? profile.fighterBombingRewardMul : 1) * 10 : null;
}

const parameters = option => option && typeof option === 'object' && !Array.isArray(option)
  ? Object.entries(option).filter(([, value]) => value === null || typeof value !== 'object') : [];
const validCount = count => nonnegative(count) && Number.isSafeInteger(count);
const validCost = cost => cost && typeof cost === 'object' && !Array.isArray(cost);

/** Preserve getBasesEstimatedDamageRewardArray in
 * gui.vromfs.bin_u/scripts/weaponry/weaponrytooltippkg.nut: the client reads
 * the first matching preset name across slots, then getParamName(0)/
 * getParamValue(0), excluding child blocks. This is only the reward input. */
function rewardDamage(option, costs, hasBombs) {
  const params = parameters(option);
  if (!params.length) return null;
  const [key, count] = params[0];
  const cost = costs?.[key];
  if (!validCount(count) || !validCost(cost)) return null;
  const damage = cost.weaponDamage;
  if (damage == null && params.length === 1 && (hasBombs || cost.totalBombCount > 0)) return null;
  if (damage != null && !nonnegative(damage)) return null;
  const result = (damage ?? 0) * count;
  return finite(result) ? result : null;
}

/** Display damage sums every scalar in the exact slot, while reward damage
 * retains the GUI's first scalar. Economic rack values already cover ammo.
 * Payload fallback values cover the complete original Weapon list, so they
 * must never be multiplied by the economic count a second time. */
export function customOptionBattleZone(slotId, presetName, costs, damageKeys = [], hasBombs = damageKeys.length > 0, payloads = null) {
  const unknown = { battle_zone_damage: null, battle_zone_complete: false, battle_zone_estimated: false,
    battle_zone_damaging: Boolean(payloads && [...payloads.values()].some(payload => payload.ground && payload.damaging)),
    battle_zone_reward_damage: null, battle_zone_reward_complete: false };
  const slots = list(costs?.custom_presets?.slot);
  const matches = slots.filter(slot => slot?.index === slotId && slot[presetName] != null);
  if (matches.length !== 1) return unknown;
  const reward = rewardDamage(slots.find(slot => slot?.[presetName] != null)[presetName], costs, hasBombs);
  const params = parameters(matches[0][presetName]);
  const damaging = unknown.battle_zone_damaging || params.some(([key, count]) => validCount(count) && count > 0
    && nonnegative(costs?.[key]?.weaponDamage) && costs[key].weaponDamage > 0);
  const result = { ...unknown, battle_zone_damaging: damaging,
    battle_zone_reward_damage: reward, battle_zone_reward_complete: reward != null };
  if (!params.length) return result;
  const keys = new Set(params.map(([key]) => key));
  const unmatchedGround = payloads && [...payloads.entries()].some(([key, item]) => item.ground && !keys.has(key));
  let total = 0;
  let estimated = false;
  for (const [key, count] of params) {
    const cost = costs?.[key];
    if (!validCount(count) || !validCost(cost)) return result;
    let contribution;
    if (cost.weaponDamage != null) {
      if (!nonnegative(cost.weaponDamage)) return result;
      contribution = cost.weaponDamage * count;
    } else {
      const payload = payloads?.get(key);
      if (payload) {
        if (!payload.complete || !nonnegative(payload.damage)) return result;
        contribution = Math.round(payload.damage);
        estimated ||= payload.estimated && contribution > 0;
      } else {
        // An unresolvable offensive store is unknown, never an inert zero.
        // Exact economic aliases with a damage value were handled above.
        const possiblyGround = damageKeys.includes(key) || cost.totalBombCount > 0 || cost.atgmVisibilityType != null
          || /^bombguns_/.test(key) || (params.length === 1 && hasBombs)
          || (unmatchedGround && /^(?:containers|rocketguns)_/.test(key) && !cost.hasCountermeasures);
        if (possiblyGround) return result;
        contribution = 0;
      }
    }
    total += contribution;
    if (!finite(total)) return result;
  }
  return { ...result, battle_zone_damage: total, battle_zone_complete: true, battle_zone_estimated: estimated };
}
