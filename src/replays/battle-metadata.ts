import data from './unit-countries.json';
import type { BattleMetadata } from './core';
import type { ResultBlock } from './results-blk';
import { isReplayAiPlayer } from './player-kind';
import names from '../../Data/vehicle-names-zh.json';

const vehicleNames: Record<string, string> = names.vehicles;

const countries: Record<string, string> = data.units;
const validRank = (rank: unknown): rank is number =>
  typeof rank === 'number' && Number.isSafeInteger(rank) && rank >= 0 && rank <= 100;
const counters = [
  'kills',
  'groundKills',
  'humanKills',
  'navalKills',
  'teamKills',
  'aiKills',
  'aiGroundKills',
  'aiNavalKills',
  'assists',
  'deaths',
  'captureZone',
  'damageZone',
  'score',
];
function recordedRank(record: ResultBlock) {
  const rank = record.fields.get('mrank');
  if (validRank(rank)) return { rank, lineup: false };
  // A declared invalid rank is not replaced with a plausible value.
  if (rank !== undefined) return null;
  const blocks = record.children.filter((b) => b.name === 'crafts_info');
  if (blocks.length !== 1 || !blocks[0].children.length) return null;
  const crafts = blocks[0].children;
  if (crafts.some((c) => typeof c.fields.get('rankUnused') !== 'boolean')) return null;
  const used = crafts.filter((c) => c.fields.get('rankUnused') === false);
  const ranks = used.map((c) => c.fields.get('mrank'));
  if (!ranks.length || !ranks.every(validRank)) return null;
  return { rank: Math.max(...ranks), lineup: true };
}
/**
 * The human players of a battle: user id, team, the research nation of their lineup (the economy
 * country, as playerCountries below; null when the lineup is unknown or spans several nations) and
 * the matchmaking rank of each lineup vehicle in this battle's mode.
 */
export function playerLineups(root: ResultBlock) {
  const records = root.children.filter((block) => block.name === 'matchingInfo').flatMap((block) => block.children);
  return root.children
    .filter((player) => player.name === 'player' && !isReplayAiPlayer(player))
    .flatMap((player) => {
      const team = player.fields.get('team');
      if (team !== 1 && team !== 2) return [];
      const userId = String(player.fields.get('userId'));
      const queued = records.filter((record) => record.name === userId);
      const crafts = queued.length === 1 ? (queued[0].children.find((block) => block.name === 'crafts_info')?.children ?? []) : [];
      const nations = new Set(crafts.map((craft) => countries[String(craft.fields.get('name'))]));
      const [nation] = nations;
      const ranks: Record<string, number> = {};
      for (const craft of crafts) {
        const rank = craft.fields.get('mrank');
        if (validRank(rank)) ranks[String(craft.fields.get('name'))] = rank;
      }
      return [{ userId, team: team as 1 | 2, nation: nations.size === 1 && nation ? nation : null, ranks }];
    });
}
export function battleMetadata(root: ResultBlock, userId: string): BattleMetadata {
  const matching = root.children.filter((block) => block.name === 'matchingInfo');
  const players = root.children.filter((block) => block.name === 'player');
  if (matching.length !== 1 || !players.length)
    return { roomBattleRating: null, playerCountries: [] };
  const records = matching[0].children;
  const participants = players.filter(
    (p) =>
      !isReplayAiPlayer(p) &&
      !(
        String(p.fields.get('userId')) === '-1' &&
        p.fields.get('team') === 0 &&
        p.fields.get('name') === ''
      ),
  );
  const ranks = participants.flatMap((player) => {
    const uid = String(player.fields.get('userId'));
    const matches = records.filter((record) => record.name === uid);
    // Zero-score extra slots with no queue record (e.g. observers) do not have a
    // matchmaking rank. An active player or incomplete counters still fail closed.
    if (
      !matches.length &&
      /^[1-9]\d{0,19}$/.test(uid) &&
      counters.every((key) => player.fields.get(key) === 0)
    )
      return [];
    return [matches.length === 1 ? recordedRank(matches[0]) : null];
  });
  // Retain queued participants even if they never produced a scoreboard row.
  for (const record of records) {
    if (!participants.some((p) => String(p.fields.get('userId')) === record.name))
      ranks.push(
        records.filter((r) => r.name === record.name).length === 1 ? recordedRank(record) : null,
      );
  }
  // Use this replay's mode-specific matchmaking ranks for both teams, not today's
  // vehicle catalogue. Game conversion: gui.vromfs.bin_u/globals/ranks_common_shared.nut
  // calcBattleRatingFromRank = round(economicRank / 3.0 + 1, 0.1).
  const valid = ranks.filter((rank) => rank !== null);
  const maxRank = valid.length ? Math.max(...valid.map((r) => r.rank)) : null;
  const roomBattleRating =
    !ranks.length || ranks.some((rank) => rank === null) || maxRank === null
      ? null
      : Math.round((maxRank / 3 + 1) * 10) / 10;
  // Vehicle records do not always reflect a lineup adjustment. If they alone
  // determine the maximum, label the result as an estimate rather than exact.
  const estimated =
    roomBattleRating !== null && !valid.some((r) => !r.lineup && r.rank === maxRank);
  const mine = records.filter((record) => record.name === userId);
  const crafts =
    mine.length === 1
      ? (mine[0].children.find((block) => block.name === 'crafts_info')?.children ?? [])
      : [];
  // The lineup lists every vehicle the player brought; rankUnused tells which were never spawned.
  const known = crafts.length > 0 && crafts.every((c) => typeof c.fields.get('rankUnused') === 'boolean');
  const usedIds = known
    ? [
        ...new Set(
          crafts
            .filter((c) => c.fields.get('rankUnused') === false)
            .map((c) => String(c.fields.get('name') ?? ''))
            .filter(Boolean),
        ),
      ].slice(0, 32)
    : [];
  const nationIds = crafts.map((craft) => countries[String(craft.fields.get('name'))]);
  // The economy country describes the research tree, so captured/export vehicles keep the
  // player's nation rather than the vehicle's country of manufacture.
  const playerCountries =
    nationIds.length && nationIds.every(Boolean) ? [...new Set(nationIds)] : [];
  return {
    roomBattleRating,
    playerCountries,
    ...(usedIds.length
      ? { usedVehicles: usedIds.map((id) => ({ id, name: vehicleNames[id] || id })) }
      : {}),
    ...(estimated ? { roomBattleRatingEstimated: true } : {}),
  };
}
