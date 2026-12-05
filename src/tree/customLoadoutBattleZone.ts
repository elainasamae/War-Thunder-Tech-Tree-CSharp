import { calculateBombingReward, maximumBombingReward } from '../../tools/bombing-rewards.mjs';
import type { CustomLoadoutData, CustomLoadoutSelection } from './customLoadoutTypes';

export function customLoadoutBattleZone(data: CustomLoadoutData, selection: CustomLoadoutSelection) {
  let damage = 0;
  let bombs = 0;
  let complete = true;
  let rewardDamage = 0;
  let rewardComplete = true;
  let estimated = false;
  let damaging = false;
  for (const [id, value] of Object.entries(selection)) {
    const option = data.slots.find(slot => String(slot.id) === id)?.options.find(option => option.id === value);
    if (!option) { complete = false; rewardComplete = false; continue; }
    bombs += option.bomb_count ?? 0;
    damaging ||= option.battle_zone_damaging === undefined
      ? option.battle_zone_complete === true && typeof option.battle_zone_damage === 'number'
        && Number.isFinite(option.battle_zone_damage) && option.battle_zone_damage > 0
      : option.battle_zone_damaging === true;
    if (option.battle_zone_complete !== true || typeof option.battle_zone_damage !== 'number'
        || !Number.isFinite(option.battle_zone_damage) || option.battle_zone_damage < 0) {
      complete = false;
    } else {
      damage += option.battle_zone_damage;
      estimated ||= option.battle_zone_estimated === true && option.battle_zone_damage > 0;
    }
    // Old immutable files may still be in an open tab's cache during rollout.
    // Explicit null/false in a new file is unknown, not a legacy fallback.
    const optionReward = option.battle_zone_reward_damage === undefined ? option.battle_zone_damage : option.battle_zone_reward_damage;
    const optionRewardComplete = option.battle_zone_reward_complete === undefined ? option.battle_zone_complete : option.battle_zone_reward_complete;
    if (optionRewardComplete !== true || typeof optionReward !== 'number'
        || !Number.isFinite(optionReward) || optionReward < 0) {
      rewardComplete = false;
    } else rewardDamage += optionReward;
  }
  complete &&= Number.isFinite(damage);
  rewardComplete &&= Number.isFinite(rewardDamage);
  return {
    damage: complete ? damage : null,
    bombs,
    complete,
    estimated,
    damaging,
    rewardDamage: rewardComplete ? rewardDamage : null,
    rewardComplete,
    multiplier: rewardComplete && data.battle_zone_reward
      ? rewardDamage > 0 ? calculateBombingReward(data.battle_zone_reward, rewardDamage)
        : damaging ? maximumBombingReward(data.battle_zone_reward) : null : null,
  };
}
