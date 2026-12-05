import type { BattlePerformance, TargetClass, VehicleBattleStats } from './core';
import type { WireEvent } from './timeline-packets';
import classes from './unit-classes.json';
import names from '../../Data/vehicle-names-zh.json';
const unitClasses: Record<string, string> = classes.units;
const vehicleNames: Record<string, string> = names.vehicles;
export const targetLabels: Record<TargetClass, string> = {
  fighter: '战斗机',
  attacker: '攻击机',
  bomber: '轰炸机',
  helicopter: '直升机',
  ground: '地面载具',
  naval: '舰船',
  unknown: '待分类',
};
/**
 * Units called in during a battle rather than spawned from the lineup: scout drones and killstreak
 * aircraft (the nuclear bombers included). They are not vehicles of the player's own.
 */
export const supportUnit = (id: string) =>
  id.endsWith('_killstreak') || id.startsWith('ucav_recon_') || id === 'uav_quadcopter';
export function targetClass(id?: string): TargetClass {
  const type = id ? unitClasses[id] : undefined;
  if (type === 'exp_fighter') return 'fighter';
  if (type === 'exp_assault') return 'attacker';
  if (type === 'exp_bomber') return 'bomber';
  if (type === 'exp_helicopter') return 'helicopter';
  if (['exp_tank', 'exp_heavy_tank', 'exp_tank_destroyer', 'exp_SPAA'].includes(type || ''))
    return 'ground';
  if (
    [
      'exp_destroyer',
      'exp_cruiser',
      'exp_gun_boat',
      'exp_torpedo_boat',
      'exp_naval_ferry_barge',
      'exp_submarine_chaser',
      'exp_torpedo_gun_boat',
    ].includes(type || '')
  )
    return 'naval';
  return 'unknown';
}
export const emptyTargets = (): Record<TargetClass, number> => ({
  fighter: 0,
  attacker: 0,
  bomber: 0,
  helicopter: 0,
  ground: 0,
  naval: 0,
  unknown: 0,
});
export function summarizeVehicleEvents(
  slot: number,
  events: WireEvent[],
  players: Map<number, { userId: string; name: string }>,
  sorties: Iterable<string>,
  complete: boolean,
): VehicleBattleStats {
  const rows = new Map<string, VehicleBattleStats['vehicles'][number]>();
  const row = (id: string) => {
    let value = rows.get(id);
    if (!value) {
      value = { id, name: vehicleNames[id] || id, targets: emptyTargets(), aiKills: 0, deaths: 0, victims: [], criticals: [], severes: [] };
      rows.set(id, value);
    }
    return value;
  };
  for (const id of sorties) row(id);
  const seen = new Set<string>();
  // Losses: the vehicle this player was destroyed in (crashes and self-destruction carry no such event).
  const lost = new Set<string>();
  for (const event of events) {
    if (event.slot !== slot || event.kind !== 'death' || !event.vehicle) continue;
    const key = JSON.stringify([event.timeMs, event.vehicle]);
    if (lost.has(key)) continue;
    lost.add(key);
    const value = row(event.vehicle);
    value.deaths = (value.deaths ?? 0) + 1;
  }
  for (const event of events) {
    if (
      event.slot !== slot ||
      !['kill', 'critical', 'severe'].includes(event.kind) ||
      !event.vehicle ||
      event.targetWeapon ||
      event.targetSlot === slot
    )
      continue;
    if ('actorIdentity' in event && event.actorIdentity?.userId !== players.get(slot)?.userId)
      continue;
    const target =
      'targetIdentity' in event
        ? event.targetIdentity
        : event.targetSlot === undefined
          ? undefined
          : players.get(event.targetSlot);
    if (!target || !/^\d{1,20}$/.test(target.userId)) continue;
    const uid = BigInt(target.userId);
    const human = uid > 0n && uid < 9223372036854775808n && !/^coop\/Bot\d+$/.test(target.name);
    const ai =
      uid > 9223372036854775808n &&
      uid < 18446744073709551615n &&
      /^coop\/Bot\d+$/.test(target.name);
    if (!human && !ai) continue;
    const key = JSON.stringify([
      event.kind,
      event.timeMs,
      event.targetSlot,
      event.vehicle,
      event.targetVehicle,
    ]);
    if (seen.has(key)) continue;
    seen.add(key);
    const value = row(event.vehicle);
    // Hits on players, for the PR (hits on AI score little and are not kept).
    if (event.kind !== 'kill') {
      if (human) (event.kind === 'critical' ? value.criticals! : value.severes!).push(event.targetVehicle ?? '');
    } else if (ai) value.aiKills++;
    else {
      value.targets[targetClass(event.targetVehicle)]++;
      value.victims!.push(event.targetVehicle ?? '');
    }
  }
  return { complete, vehicles: [...rows.values()] };
}
export type VehicleSummaryRow = {
  id: string;
  name: string;
  games: Set<string>;
  kills: number;
  aiKills: number;
  deaths: number;
  targets: Record<TargetClass, number>;
};
/** Kills per death, as War Thunder players read it (no deaths counts as one). */
export const killDeathRatio = (kills: number, deaths: number) => kills / Math.max(deaths, 1);
export function parseVehicleStats(input: unknown): VehicleBattleStats | undefined {
  if (!input || typeof input !== 'object') return;
  const value = input as VehicleBattleStats;
  if (
    typeof value.complete !== 'boolean' ||
    !Array.isArray(value.vehicles) ||
    value.vehicles.length > 256
  )
    return;
  const ids = new Set<string>();
  for (const row of value.vehicles) {
    if (
      !row ||
      typeof row.id !== 'string' ||
      !row.id ||
      row.id.length > 256 ||
      typeof row.name !== 'string' ||
      row.name.length > 256 ||
      !row.targets ||
      typeof row.targets !== 'object' ||
      ids.has(row.id) ||
      count(row.aiKills) === null ||
      (row.deaths !== undefined && count(row.deaths) === null) ||
      !units(row.victims, 512) ||
      !units(row.criticals, 2048) ||
      !units(row.severes, 2048)
    )
      return;
    if (Object.keys(row.targets).length !== Object.keys(targetLabels).length) return;
    if (
      (Object.keys(targetLabels) as TargetClass[]).some((key) => count(row.targets[key]) === null)
    )
      return;
    ids.add(row.id);
  }
  return value;
}
const units = (value: string[] | undefined, max: number) =>
  value === undefined ||
  (Array.isArray(value) && value.length <= max && value.every((id) => typeof id === 'string' && id.length <= 96));
const count = (value: number | null | undefined) =>
  Number.isSafeInteger(value) && value! >= 0 ? value! : null;
/** Row for kills / deaths of battles whose spawned vehicles are not known or not yet split by the replay events. */
export const UNASSIGNED = '__unassigned__';
export const UNASSIGNED_NAME = '载具未确认的对局（待补全）';
export function aggregateVehicles(
  performances: BattlePerformance[],
  details: Record<string, VehicleBattleStats> = {},
) {
  const rows = new Map<string, VehicleSummaryRow>();
  const row = (id: string, name: string) => {
    let value = rows.get(id);
    if (!value) {
      value = { id, name, games: new Set(), kills: 0, aiKills: 0, deaths: 0, targets: emptyTargets() };
      rows.set(id, value);
    }
    return value;
  };
  const seen = new Set<string>();
  let kills = 0,
    aiKills = 0,
    deaths = 0,
    available = 0,
    classified = 0,
    conflicts = 0,
    unknownScores = 0,
    unknownAiScores = 0;
  for (const stats of performances) {
    if (stats.status !== 'available' || seen.has(stats.replayId)) continue;
    seen.add(stats.replayId);
    available++;
    const official = count(stats.kills),
      officialAi = count(stats.aiKills),
      officialDeaths = count(stats.deaths);
    kills += official ?? 0;
    aiKills += officialAi ?? 0;
    if (official === null) unknownScores++;
    if (officialAi === null) unknownAiScores++;
    const detail = parseVehicleStats(details[stats.replayId] || stats.vehicleStats);
    // The vehicles actually spawned: packet sorties and the replay events' rows. The scoreboard's
    // usedVehicles (rankUnused = false) only names the lineup vehicle that set the matchmaking rank,
    // often one never spawned, so it says nothing about who scored the kills.
    const used = new Map(
      [...(stats.sortieVehicles || []), ...(detail?.vehicles || [])].map((v) => [v.id, v.name]),
    );
    const completeList = stats.sortieVehiclesComplete === true || !!detail?.complete;
    for (const [id, name] of used) row(id, name).games.add(stats.replayId);
    let confirmed = 0,
      confirmedAi = 0;
    const eventTotal =
      detail?.vehicles.reduce(
        (sum, v) => sum + Object.values(v.targets).reduce((a, b) => a + b, 0),
        0,
      ) || 0;
    const consistent = official === null || eventTotal <= official;
    if (!consistent) conflicts++;
    else
      for (const v of detail?.vehicles || []) {
        const value = row(v.id, v.name);
        const total = Object.values(v.targets).reduce((a, b) => a + b, 0);
        for (const key of Object.keys(targetLabels) as TargetClass[])
          value.targets[key] += v.targets[key];
        value.kills += total;
        confirmed += total;
        if (
          officialAi === null ||
          detail!.vehicles.reduce((sum, v) => sum + v.aiKills, 0) <= officialAi
        ) {
          value.aiKills += v.aiKills;
          confirmedAi += v.aiKills;
        }
      }
    if (detail?.complete && consistent) classified++;
    if (official === null) kills += confirmed;
    if (officialAi === null) aiKills += confirmedAi;
    // Deaths: the official count, split by the vehicles lost in the events when they agree with it.
    let confirmedDeaths = 0;
    const eventDeaths = detail?.vehicles.reduce((sum, v) => sum + (v.deaths ?? 0), 0) ?? 0;
    if (officialDeaths === null || eventDeaths <= officialDeaths)
      for (const v of detail?.vehicles || []) {
        if (!v.deaths) continue;
        row(v.id, v.name).deaths += v.deaths;
        confirmedDeaths += v.deaths;
      }
    // Several vehicles and exactly as many deaths as vehicles: each one was lost once.
    if (
      officialDeaths !== null &&
      confirmedDeaths === 0 &&
      used.size > 1 &&
      completeList &&
      officialDeaths === used.size
    )
      for (const [id, name] of used) {
        row(id, name).deaths++;
        confirmedDeaths++;
      }
    deaths += officialDeaths ?? confirmedDeaths;
    const remaining = official === null ? 0 : official - confirmed,
      remainingAi = officialAi === null ? 0 : officialAi - confirmedAi,
      remainingDeaths = officialDeaths === null ? 0 : officialDeaths - confirmedDeaths;
    if (remaining > 0 || remainingAi > 0 || remainingDeaths > 0) {
      const single = used.size === 1 && completeList;
      const [id, name] = single ? [...used][0] : [UNASSIGNED, UNASSIGNED_NAME];
      const value = row(id, name);
      value.games.add(stats.replayId);
      value.kills += Math.max(0, remaining);
      value.targets.unknown += Math.max(0, remaining);
      value.aiKills += Math.max(0, remainingAi);
      value.deaths += Math.max(0, remainingDeaths);
    }
  }
  return {
    rows: [...rows.values()].sort(
      (a, b) =>
        b.games.size - a.games.size || b.kills - a.kills || a.name.localeCompare(b.name, 'zh'),
    ),
    available,
    kills,
    aiKills,
    deaths,
    classified,
    conflicts,
    unknownScores,
    unknownAiScores,
  };
}
