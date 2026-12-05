// PR: how much one player did in one battle, as points for what they did.
//   Ground battles: capture > aircraft destroyed > main battle tank > light tank / IFV / tank destroyer
//   > anti-aircraft vehicle > drone that cannot attack.
//   Air battles: players destroyed > AI destroyed > damage to zones and bases.
// AI destroyed (Assault) count the same in both, and so do assists and hits on players that score in
// the game (severe damage, critical hits), below kills; assists go by the room like unnamed kills. A battle with one capture and two kills of main battle
// tanks of the player's own battle rating is about 1000.
// A player destroyed in a vehicle of a higher battle rating than the one that destroyed it counts
// for more, a lower one for less. Kills without a named target (battles stored before targets were
// kept) assume the average opponent half a step below the room's battle rating, so uptiers count
// for more and downtiers for less. Naval battles have no PR.
import type { BattlePerformance, VehicleBattleStats } from './core';
import { supportUnit, targetClass } from './vehicle-statistics';
import roles from './unit-roles.json';
import classes from './unit-classes.json';

type Available = Extract<BattlePerformance, { status: 'available' }>;
/** Battle ratings per unit: [AB, RB, SB, RB in ground battles, SB in ground battles] (aircraft only for the last two). */
export type UnitRatings = Record<string, (number | null)[]>;
export type PrKey =
  'capture' | 'air' | 'mbt' | 'light' | 'spaa' | 'drone' | 'ground' | 'kill' | 'assist' | 'severe' | 'critical' | 'ai' | 'zone';
export type PrPart = { key: PrKey; label: string; count: number; points: number };
export type BattlePr = {
  value: number;
  parts: PrPart[];
  /** Kills weighted by both battle ratings. */
  rated: number;
  /** Kills without a named target, weighted by the room's battle rating instead. */
  estimated: number;
  /**
   * The PR per spawned vehicle: each named kill goes to the vehicle that scored it, the rest
   * (captures, AI, kills without a named target) is shared equally. Empty when no vehicle is known.
   */
  byVehicle: Record<string, number>;
};

const unitRoles = (roles as { units: Record<string, 'mbt' | 'light' | 'spaa' | 'drone'> }).units;
const unitClasses = (classes as { units: Record<string, string> }).units;
/** Points per action. Unclassified ground kills (battles stored before the kill targets were kept) sit between main battle tanks and light vehicles. */
const MBT = 300;
export const PR_POINTS: Record<PrKey, number> = {
  capture: 400,
  air: 350,
  mbt: MBT,
  ground: 250,
  light: 200,
  spaa: 150,
  drone: 30,
  // Air battles have no ground players: shooting down a player counts like a main battle tank.
  kill: MBT,
  assist: 100,
  severe: 90,
  critical: 60,
  ai: 90,
  zone: 60,
};
export const PR_LABELS: Record<PrKey, string> = {
  capture: '占点',
  air: '击杀飞机',
  mbt: '击杀主战坦克',
  ground: '击杀地面载具（未细分）',
  light: '击杀轻坦 / 步战车 / 坦歼',
  spaa: '击杀防空车',
  drone: '击杀无攻击性载具',
  kill: '击杀玩家',
  assist: '助攻',
  severe: '严重损伤',
  critical: '重创',
  ai: '击杀 AI',
  zone: '轰炸战区',
};
/** Damage to zones counts at most this much, below a few kills. */
const ZONE_CAP = 600;
/**
 * How much a kill counts for the battle ratings of target and attacker: 1.5 to the power of the
 * difference, so every tenth matters and larger gaps weigh more (+1.0 ×1.5, +2.0 ×2.25, −1.0 ×0.67),
 * within ×0.25–×4.
 */
export const ratingFactor = (own: number | null | undefined, target: number | null | undefined) =>
  own == null || target == null ? 1 : Math.min(4, Math.max(0.25, 1.5 ** (target - own)));

const MODE_INDEX: Record<string, number> = { arcade: 0, realistic: 1, simulation: 2 };
const isAircraft = (id: string) => ['exp_fighter', 'exp_assault', 'exp_bomber'].includes(unitClasses[id] ?? '');
/** The battle rating of a unit in this battle: aircraft in ground battles have their own. */
export function unitRating(ratings: UnitRatings | null | undefined, id: string, mode: string, ground: boolean) {
  const values = ratings?.[id];
  const index = MODE_INDEX[mode];
  if (!values || index === undefined) return null;
  if (ground && isAircraft(id) && index > 0) return values[index + 2] ?? values[index] ?? null;
  return values[index] ?? null;
}
function groundKey(id: string): PrKey {
  const role = unitRoles[id];
  if (role) return role;
  const type = targetClass(id);
  if (type === 'fighter' || type === 'attacker' || type === 'bomber' || type === 'helicopter') return 'air';
  return 'ground';
}

/**
 * The PR of a battle, or null when it has none (naval battles, unread scoreboards). `details`: the
 * replay events' statistics when read after the battle was stored.
 */
export function battlePr(
  stats: BattlePerformance,
  battle: { mode: string; vehicleType: string },
  ratings?: UnitRatings | null,
  details?: VehicleBattleStats,
): BattlePr | null {
  if (stats.status !== 'available' || battle.vehicleType === 'ship') return null;
  const s = stats as Available;
  // Battles without a type (Assault) go by the vehicles spawned.
  const ground =
    battle.vehicleType === 'tank' ||
    battle.vehicleType === 'mixed' ||
    (!battle.vehicleType && (s.sortieVehicles ?? []).some((v) => targetClass(v.id) === 'ground'));
  const parts = new Map<PrKey, PrPart>();
  const add = (key: PrKey, count: number, points: number) => {
    if (count <= 0) return;
    const part = parts.get(key) ?? { key, label: PR_LABELS[key], count: 0, points: 0 };
    part.count += count;
    part.points += points;
    parts.set(key, part);
  };
  const vehicles = (details ?? s.vehicleStats)?.vehicles ?? [];
  let rated = 0,
    estimated = 0,
    namedAir = 0,
    namedGround = 0,
    namedUnknown = 0,
    named = 0;
  const byVehicle: Record<string, number> = {};
  // Scout drones and killstreak aircraft get no share: what they score is shared by the player's vehicles.
  for (const id of [...(s.sortieVehicles ?? []).map((v) => v.id), ...vehicles.map((v) => v.id)])
    if (!supportUnit(id)) byVehicle[id] = 0;
  // The average opponent when the target is not known: half a step below the room's battle rating.
  const room = typeof s.roomBattleRating === 'number' && Number.isFinite(s.roomBattleRating) ? s.roomBattleRating - 0.5 : null;
  // Kills whose targets the replay events name, weighted by battle rating (unknown targets by the room's).
  for (const vehicle of vehicles)
    for (const victim of vehicle.victims ?? []) {
      if (!victim) continue;
      const key = ground ? groundKey(victim) : 'kill';
      const type = targetClass(victim);
      // Drones may count as either on the scoreboard, like targets of unknown type.
      if (type === 'unknown' || key === 'drone') namedUnknown++;
      else if (['fighter', 'attacker', 'bomber', 'helicopter'].includes(type)) namedAir++;
      else namedGround++;
      const own = unitRating(ratings, vehicle.id, battle.mode, ground);
      const known = unitRating(ratings, victim, battle.mode, ground);
      const target = known ?? room;
      if (own != null && known != null) rated++;
      else if (own != null && target != null) estimated++;
      const points = PR_POINTS[key] * ratingFactor(own, target);
      add(key, 1, points);
      if (vehicle.id in byVehicle) {
        byVehicle[vehicle.id] += points;
        named += points;
      }
    }
  // Hits on players, weighted like kills (hits of battles stored before they were kept are not known).
  for (const vehicle of vehicles)
    for (const key of ['severe', 'critical'] as const)
      for (const victim of (key === 'severe' ? vehicle.severes : vehicle.criticals) ?? []) {
        const own = unitRating(ratings, vehicle.id, battle.mode, ground);
        const target = (victim ? unitRating(ratings, victim, battle.mode, ground) : null) ?? room;
        const points = PR_POINTS[key] * ratingFactor(own, target);
        add(key, 1, points);
        if (vehicle.id in byVehicle) {
          byVehicle[vehicle.id] += points;
          named += points;
        }
      }
  // Kills the scoreboard counts beyond those (targets not known): against the room's opponent, from
  // the average of the vehicles spawned.
  // Drones and targets of unknown type (units newer than the class table) offset what is left of either count.
  let groundKills = Math.max(0, (s.groundKills ?? 0) - namedGround);
  const unknownGround = Math.min(namedUnknown, groundKills);
  groundKills -= unknownGround;
  const air = Math.max(0, (s.airKills ?? 0) - namedAir - (namedUnknown - unknownGround));
  const owned = Object.keys(byVehicle)
    .map((id) => unitRating(ratings, id, battle.mode, ground))
    .filter((value): value is number => value !== null);
  const own = owned.length ? owned.reduce((a, b) => a + b, 0) / owned.length : null;
  const estimate = ratingFactor(own, room);
  if (own !== null && room !== null) estimated += air + groundKills;
  if (ground) {
    add('capture', s.captures ?? 0, (s.captures ?? 0) * PR_POINTS.capture);
    add('air', air, air * PR_POINTS.air * estimate);
    add('ground', groundKills, groundKills * PR_POINTS.ground * estimate);
    add('assist', s.assists ?? 0, (s.assists ?? 0) * PR_POINTS.assist * estimate);
    add('ai', s.aiKills ?? 0, (s.aiKills ?? 0) * PR_POINTS.ai);
  } else {
    add('kill', air + groundKills, (air + groundKills) * PR_POINTS.kill * estimate);
    add('assist', s.assists ?? 0, (s.assists ?? 0) * PR_POINTS.assist * estimate);
    add('ai', s.aiKills ?? 0, (s.aiKills ?? 0) * PR_POINTS.ai);
    add('zone', s.zoneDamage ?? 0, Math.min(ZONE_CAP, (s.zoneDamage ?? 0) * PR_POINTS.zone));
  }
  const order = Object.keys(PR_POINTS) as PrKey[];
  const list = [...parts.values()]
    .map((part) => ({ ...part, points: Math.round(part.points * 10) / 10 }))
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  const ids = Object.keys(byVehicle);
  const shared = ([...parts.values()].reduce((sum, part) => sum + part.points, 0) - named) / Math.max(ids.length, 1);
  for (const id of ids) byVehicle[id] = Math.round((byVehicle[id] + shared) * 10) / 10;
  return { value: Math.round(list.reduce((sum, part) => sum + part.points, 0)), parts: list, rated, estimated, byVehicle };
}
