// Replay tracks on the battle map (data from /api/replays/track, see src/replays/replay-tracks.ts).
import type { ReplayTracks, TrackLife } from '../replays/replay-tracks';
import { DIFFICULTIES, distance, type Difficulty, type GroundData, type Mission, type Variant } from './model';

export type { ReplayTracks, TrackLife };
/** One colour per life, so every death starts a differently coloured line. */
export const LIFE_COLORS = ['#2fbf71', '#e0a526', '#4ea8ff', '#c77dff', '#ff7a45', '#36cfc9', '#f759ab', '#bae637'];

export const lifeColor = (index: number) => LIFE_COLORS[index % LIFE_COLORS.length];

/** [time ms, x, z] points from the flat wire format. */
export function lifePoints(life: TrackLife) {
  const out: { timeMs: number; x: number; z: number }[] = [];
  for (let i = 0; i + 2 < life.points.length; i += 3) out.push({ timeMs: life.points[i] * 100, x: life.points[i + 1], z: life.points[i + 2] });
  return out;
}

export const formatClock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The location and mission a replay was played on: by mission file, else by level. */
export function findReplayMission(data: GroundData, tracks: Pick<ReplayTracks, 'mission' | 'level'>) {
  for (const map of data.maps)
    for (const mission of map.missions) if (tracks.mission && mission.id === tracks.mission) return { map, mission };
  const map = data.maps.find((m) => m.level === tracks.level || m.missions.some((x) => x.level === tracks.level));
  return map ? { map, mission: map.missions[0] } : undefined;
}

/**
 * The difficulty the replay was most likely played at: spawn points nearest to where players first
 * appeared, and every position inside the battle area (arcade areas are usually smaller). Equal
 * scores prefer realistic, the most common ground mode.
 */
export function guessDifficulty(mission: Mission, tracks: ReplayTracks): Difficulty | undefined {
  // Aircraft start at distant airfields: only ground lives tell spawns and the battle area apart.
  const lives = tracks.players.flatMap((p) => p.lives.filter((l) => !l.kind).map(lifePoints));
  const starts = lives.map((points) => points[0]).filter(Boolean);
  const all = lives.flat().filter((_, i) => i % 5 === 0);
  let best: { d: Difficulty; score: number } | undefined;
  for (const d of ['realistic', 'arcade', 'simulator'] as const satisfies readonly Difficulty[]) {
    const variant = mission.variants[d];
    if (!variant?.spawns.length || !starts.length) continue;
    const spawnDistance = starts.reduce((sum, p) => sum + Math.min(...variant.spawns.map((s) => distance(p, s))), 0) / starts.length;
    const { x, z, w, h } = variant.area;
    const outside = all.filter((p) => Math.abs(p.x - x) > w / 2 + 30 || Math.abs(p.z - z) > h / 2 + 30).length / Math.max(1, all.length);
    const score = spawnDistance + outside * 2000;
    if (!best || score < best.score - 1) best = { d, score };
  }
  return best?.d ?? DIFFICULTIES.find((d) => mission.variants[d]);
}

/** GET /api/replays/track: NDJSON progress lines, then the result or an error (plain JSON for bad input). */
export { fetchReplayTracks } from '../replays/tracks-client';

/**
 * A life as seen at a moment of the battle: the path driven so far (the last point interpolated
 * to that moment), whether the player is still in that vehicle then, and whether it was already
 * destroyed. Lives that have not started yet are undefined.
 */
export function lifeAt(life: TrackLife, timeMs: number) {
  const points = lifePoints(life);
  if (!points.length || timeMs < points[0].timeMs) return undefined;
  const shown = points.filter((p) => p.timeMs <= timeMs);
  const next = points[shown.length];
  if (next && shown.length) {
    const last = shown.at(-1)!;
    const f = (timeMs - last.timeMs) / Math.max(1, next.timeMs - last.timeMs);
    shown.push({ timeMs, x: last.x + (next.x - last.x) * f, z: last.z + (next.z - last.z) * f });
  }
  const ended = timeMs >= life.endMs;
  return { points: shown, active: !ended, destroyed: ended && life.died };
}

/** Each player's team: the side whose spawn is nearest to where the player first appeared. */
export function playerTeams(tracks: ReplayTracks, variant?: Variant) {
  const teams = new Map<number, number>();
  for (const player of tracks.players) {
    if (player.team === 1 || player.team === 2) {
      teams.set(player.slot, player.team);
      continue;
    }
    if (!variant?.spawns.length) continue;
    const ground = player.lives.find((l) => !l.kind);
    const first = ground && lifePoints(ground)[0];
    if (!first) continue;
    const nearest = variant.spawns.reduce((a, b) => (distance(first, a) <= distance(first, b) ? a : b));
    teams.set(player.slot, nearest.team);
  }
  return teams;
}

export type Kill = { timeMs: number; x: number; z: number; victim: string; vehicleName: string };
/**
 * Where the player's ground victims died: every other life destroyed by this player ends at the
 * victim's last reported position. Aircraft and helicopters have no tracks, so they are not here.
 */
export function playerKills(tracks: ReplayTracks, name: string): Kill[] {
  return tracks.players
    .filter((p) => p.name !== name)
    .flatMap((p) =>
      p.lives
        .filter((life) => life.died && life.killedBy?.player === name)
        .flatMap((life) => {
          const last = lifePoints(life).at(-1);
          return last ? [{ timeMs: life.endMs, x: last.x, z: last.z, victim: p.name, vehicleName: life.vehicleName }] : [];
        }),
    )
    .sort((a, b) => a.timeMs - b.timeMs);
}
