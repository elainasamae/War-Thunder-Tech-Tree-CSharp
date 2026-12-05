import type { ResultBlock } from './results-blk';

// Official result rows for AI pilots use reserved negative IDs and coop/Bot names.
// Neither an unfamiliar name nor a missing matching record alone proves an AI.
export function isReplayAiPlayer(player: ResultBlock) {
  const uid = String(player.fields.get('userId'));
  const team = player.fields.get('team');
  return (
    /^-\d{1,19}$/.test(uid) &&
    BigInt(uid) < -1n &&
    /^coop\/Bot\d+$/.test(String(player.fields.get('name'))) &&
    (team === 1 || team === 2)
  );
}
