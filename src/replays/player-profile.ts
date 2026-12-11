// Player data page (/player/): every vehicle a player used in the battles the site has kept, with
// battles, wins, kills by target class, AI kills and deaths. Kills and deaths per vehicle come
// from aggregateVehicles (official scoreboard, split by the replay events in multi-vehicle battles).
import type { BattlePerformance, TargetClass, VehicleBattleStats } from './core';
import { aggregateVehicles, killDeathRatio, supportUnit, UNASSIGNED } from './vehicle-statistics';
import classes from './unit-classes.json';
import countries from './unit-countries.json';

type Available = Extract<BattlePerformance, { status: 'available' }>;
export type ProfileBattle = Available & { startTime: number; mode?: string; vehicleType?: string };
export type VehicleKind = 'ground' | 'air' | 'helicopter' | 'naval' | 'other';
export const kindLabels: Record<VehicleKind, string> = { ground: '陆战', air: '空战', helicopter: '直升机', naval: '海战', other: '其他' };

const unitClasses = (classes as { units: Record<string, string> }).units;
const unitCountries = (countries as { units: Record<string, string> }).units;
export function vehicleKind(id: string): VehicleKind {
  const type = unitClasses[id];
  if (!type) return 'other';
  if (type === 'exp_helicopter') return 'helicopter';
  if (['exp_fighter', 'exp_assault', 'exp_bomber'].includes(type)) return 'air';
  if (['exp_tank', 'exp_heavy_tank', 'exp_tank_destroyer', 'exp_SPAA'].includes(type)) return 'ground';
  if (/^exp_(destroyer|cruiser|gun_boat|torpedo_boat|naval_ferry_barge|submarine_chaser|torpedo_gun_boat|boat|ship)/.test(type)) return 'naval';
  return 'other';
}
export const vehicleCountry = (id: string): string | undefined => unitCountries[id];

export type ProfileRow = {
  id: string;
  name: string;
  kind: VehicleKind;
  country?: string;
  battles: number;
  wins: number;
  losses: number;
  /** Players destroyed (all target classes), and split by class from the replay events. */
  kills: number;
  targets: Record<TargetClass, number>;
  /**
   * Players destroyed in the air (aircraft and helicopters), on the ground and at sea, as the
   * game's vehicle statistics show them: the replay events' classes, plus the official
   * scoreboard's own split for single-vehicle battles whose events were not read.
   */
  air: number;
  ground: number;
  naval: number;
  aiKills: number;
  deaths: number;
  kd: number;
  killsPerBattle: number;
  /** Win rate over battles with a known outcome, or null without any. */
  winRate: number | null;
  /** Unix seconds of the latest battle with this vehicle. */
  lastPlayed: number;
  /** Average PR per battle with this vehicle (its share of each battle), null without any. */
  pr: number | null;
};
export type Profile = {
  battles: number;
  wins: number;
  losses: number;
  winRate: number | null;
  kills: number;
  aiKills: number;
  deaths: number;
  assists: number;
  kd: number;
  averageScore: number | null;
  since: number | null;
  until: number | null;
  /** Average PR per battle (naval battles have none), null without any. */
  pr: number | null;
  rows: ProfileRow[];
  /** Kills / deaths of multi-vehicle battles not yet split by vehicle (their replay events are unread). */
  unassigned: { battles: number; kills: number; aiKills: number; deaths: number } | null;
};

export function playerProfile(battles: ProfileBattle[], details: Record<string, VehicleBattleStats> = {}): Profile {
  // Assault (against AI, no vehicle type) is shown on the replay page only and stays out of the profile.
  const counted = [
    ...new Map(battles.filter((b) => b.status === 'available' && b.vehicleType !== '').map((b) => [b.replayId, b])).values(),
  ];
  // PRs come from the server with each battle.
  const prs = new Map(counted.map((b) => [b.replayId, b.pr ?? null]));
  const average = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);
  const byId = new Map(counted.map((b) => [b.replayId, b]));
  const summary = aggregateVehicles(counted, details);
  const outcome = (id: string) => byId.get(id)?.outcome;
  // Single-vehicle battles without replay events: the scoreboard already splits their kills.
  const official = new Map<string, { air: number; ground: number; naval: number }>();
  for (const b of counted) {
    const events = details[b.replayId] ?? b.vehicleStats;
    if (b.sortieVehiclesComplete !== true || events?.vehicles.length) continue;
    const used = new Set((b.sortieVehicles ?? []).map((v) => v.id));
    if (used.size !== 1) continue;
    const id = [...used][0];
    const sum = official.get(id) ?? { air: 0, ground: 0, naval: 0 };
    sum.air += b.airKills ?? 0;
    sum.ground += b.groundKills ?? 0;
    sum.naval += b.navalKills ?? 0;
    official.set(id, sum);
  }
  const rows: ProfileRow[] = summary.rows
    // Scout drones and killstreak aircraft are not the player's vehicles.
    .filter((row) => row.id !== UNASSIGNED && !supportUnit(row.id))
    .map((row) => {
      const ids = [...row.games];
      const wins = ids.filter((id) => outcome(id) === 'victory').length;
      const losses = ids.filter((id) => outcome(id) === 'defeat').length;
      return {
        id: row.id,
        name: row.name,
        kind: vehicleKind(row.id),
        country: vehicleCountry(row.id),
        battles: ids.length,
        wins,
        losses,
        kills: row.kills,
        targets: row.targets,
        air: row.targets.fighter + row.targets.attacker + row.targets.bomber + row.targets.helicopter + (official.get(row.id)?.air ?? 0),
        ground: row.targets.ground + (official.get(row.id)?.ground ?? 0),
        naval: row.targets.naval + (official.get(row.id)?.naval ?? 0),
        aiKills: row.aiKills,
        deaths: row.deaths,
        kd: killDeathRatio(row.kills, row.deaths),
        killsPerBattle: row.kills / Math.max(ids.length, 1),
        winRate: wins + losses ? wins / (wins + losses) : null,
        lastPlayed: Math.max(...ids.map((id) => byId.get(id)?.startTime ?? 0)),
        pr: average(ids.flatMap((id) => prs.get(id)?.byVehicle[row.id] ?? [])),
      };
    });
  const pending = summary.rows.find((row) => row.id === UNASSIGNED);
  const wins = counted.filter((b) => b.outcome === 'victory').length;
  const losses = counted.filter((b) => b.outcome === 'defeat').length;
  const scores = counted.map((b) => b.score).filter((s): s is number => typeof s === 'number');
  const times = counted.map((b) => b.startTime).filter((t) => Number.isFinite(t) && t > 0);
  return {
    battles: counted.length,
    wins,
    losses,
    winRate: wins + losses ? wins / (wins + losses) : null,
    kills: summary.kills,
    aiKills: summary.aiKills,
    deaths: summary.deaths,
    assists: counted.reduce((sum, b) => sum + (b.assists ?? 0), 0),
    kd: killDeathRatio(summary.kills, summary.deaths),
    averageScore: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
    since: times.length ? Math.min(...times) : null,
    until: times.length ? Math.max(...times) : null,
    pr: average([...prs.values()].flatMap((pr) => (pr ? [pr.value] : []))),
    rows,
    unassigned: pending ? { battles: pending.games.size, kills: pending.kills, aiKills: pending.aiKills, deaths: pending.deaths } : null,
  };
}
