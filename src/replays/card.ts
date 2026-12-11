// Fields for battle cards (the QQ bot's /wt recent, docs/replays-api.md): who the player is, and
// readable map and mode names. Added to /api/replays results next to the existing fields, which
// keep their meaning.
import { modeLabels, vehicleLabels, type BattlePerformance, type Replay, type ReplayResult } from './core';
import { missionParts } from './mission-label';

export type CardPlayer = {
  /** Official user ID as a string, or null when no battle of the result could be read. */
  id: string | null;
  /** The nickname as the official site spells it; the queried text when it could not be confirmed. */
  nickname: string;
  /** True when the nickname and ID come from a battle's official player list. */
  verified: boolean;
  /** Current public avatar from the official player page, null when unavailable. */
  avatarUrl: string | null;
  /** Optional current public profile fields, independent of historical battle identity. */
  level?: number | null;
  profileUrl?: string;
  profileFetchedAt?: string;
  /**
   * Defaults to the latest scoreboard tag with leaderboard name / members / rank.
   * When available, the official public profile supplies current tag / name / url; battle clanTag stays historical.
   */
  squadron: { tag: string; name: string | null; members?: number | null; rank?: number | null; url?: string } | null;
  /**
   * true: the player is known (a battle of this result, or one the site kept earlier). null: unknown —
   * the official data gives the same empty list for a nickname that does not exist and for a player
   * without battles in the archive (about two weeks), so "does not exist" is never stated.
   */
  exists: true | null;
  /** When the identity comes from the site's kept battles: the newest of them (UTC ISO 8601). */
  lastBattleAt?: string;
};
export type CardItem = Replay & {
  /** Chinese map name where known, else the original map text. */
  mapName: string;
  /** Mission type, e.g. "战区控制"; null when the mission name has none. */
  missionTypeName: string | null;
  /** Vehicle class and difficulty, e.g. "陆战历史 RB". */
  modeName: string;
  /** startTime (Unix seconds) as UTC ISO 8601. */
  startTimeIso: string;
};
export type CardResult = Omit<ReplayResult, 'items'> & {
  items: CardItem[];
  player: CardPlayer;
  requestedCount: number;
  returnedCount: number;
  /** The search stopped early (time or scan limit), so fewer battles may be listed than exist. */
  partial: boolean;
};

export function modeName(item: Pick<Replay, 'mode' | 'vehicleType'>) {
  const difficulty = modeLabels[item.mode] ?? item.mode;
  return `${vehicleLabels[item.vehicleType] ?? ''}${difficulty}`.trim() || '模式未知';
}

/** The newest readable battle tells who the player is. */
export function cardPlayer(nickname: string, performances: (BattlePerformance | undefined)[]): CardPlayer {
  const known = performances.find(
    (p): p is Extract<BattlePerformance, { status: 'available' }> => p?.status === 'available' && /^\d{1,20}$/.test(p.userId),
  );
  if (!known) return { id: null, nickname, verified: false, avatarUrl: null, squadron: null, exists: null };
  // Results stored before these fields existed lack them; the userId still identifies the player.
  const tag = known.clanTag ?? null;
  return {
    id: known.userId,
    nickname: known.playerName ?? nickname,
    verified: !!known.playerName,
    avatarUrl: null,
    squadron: tag ? { tag, name: null } : null,
    exists: true,
  };
}

/**
 * When the result has no readable battle, the battles the site kept earlier (older than the
 * official archive) still tell who the player is. Changes nothing when the site never saw them.
 */
export async function withKnownPlayer<T extends { player: CardPlayer }>(
  card: T,
  history: (nickname: string) => Promise<{ battles: (Extract<BattlePerformance, { status: 'available' }> & { startTime: number })[] }>,
): Promise<T> {
  if (card.player.verified || card.player.id) return card;
  const kept = (await history(card.player.nickname).catch(() => ({ battles: [] }))).battles;
  const player = cardPlayer(card.player.nickname, kept);
  if (!player.id) return card;
  const newest = Math.max(...kept.map((b) => b.startTime));
  return { ...card, player: { ...player, lastBattleAt: new Date(newest * 1000).toISOString() } };
}

/** Official encyclopedia thumbnail of a vehicle (the images the tech tree uses); may be missing. */
export const vehicleImageUrl = (id: string) =>
  /^[a-z0-9_-]{1,80}$/i.test(id) ? `https://static.encyclopedia.warthunder.com/slots/${id}.png` : null;
/**
 * Cards show the vehicles actually spawned (packet sorties). The scoreboard's own usedVehicles only
 * names the lineup vehicle that set the matchmaking rank, so it is replaced here; when the sorties
 * are not known the list is empty and usedVehiclesComplete is false.
 */
function withSpawned<T extends BattlePerformance | undefined>(p: T): T {
  if (!p || p.status !== 'available') return p;
  const spawned = p.sortieVehicles ?? [];
  const { squadChecked: _internal, ...rest } = p;
  void _internal;
  return {
    ...rest,
    usedVehicles: spawned.map((v) => ({ id: v.id, name: v.name, imageUrl: vehicleImageUrl(v.id) })),
    usedVehiclesComplete: p.sortieVehiclesComplete === true,
  } as unknown as T;
}

export function withCardFields(result: ReplayResult, requested: number): CardResult {
  const performances = result.items.map(
    (item) =>
      result.battlePerformances?.find((p) => p?.replayId === item.id) ??
      (result.latestBattle?.replayId === item.id ? result.latestBattle : undefined),
  );
  const stopped = result.performanceFilter?.stopped;
  return {
    ...result,
    ...(result.latestBattle ? { latestBattle: withSpawned(result.latestBattle) } : {}),
    ...(result.battlePerformances ? { battlePerformances: result.battlePerformances.map(withSpawned) } : {}),
    items: result.items.map((item) => {
      const { map, type } = missionParts(item.mission, item.vehicleType);
      return {
        ...item,
        mapName: map,
        missionTypeName: type,
        modeName: modeName(item),
        startTimeIso: new Date(item.startTime * 1000).toISOString(),
      };
    }),
    player: cardPlayer(result.nickname, performances),
    requestedCount: requested,
    returnedCount: result.items.length,
    partial: stopped === 'timeout' || stopped === 'scan_limit',
  };
}
