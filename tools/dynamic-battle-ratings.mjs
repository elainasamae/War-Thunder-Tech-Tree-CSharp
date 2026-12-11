// Compact, source-faithful custom BR data from wpcost.blkx. Keep integer ranks until display.
// Source: scripts/unit/unitmrankselectionstate.nut and scripts/weaponry/weaponryinfo.nut.
// The chosen BR configuration gates modifications. Required offsets combine by max, never sum.
export function dynamicBattleRating(cost) {
  const modifications = {};
  for (const [id, mod] of Object.entries(cost?.modifications ?? {})) {
    if (mod.addMrank == null) continue;
    if (!Number.isSafeInteger(mod.addMrank) || mod.addMrank < 0)
      throw Error(`Invalid addMrank for ${id}: ${JSON.stringify(mod.addMrank)}`);
    if (mod.addMrank > 0) modifications[id] = mod.addMrank;
  }
  if (!Object.keys(modifications).length) return null;
  const base_ranks = {
    ab: cost.economicRankArcade,
    rb: cost.economicRankHistorical,
    sb: cost.economicRankSimulation,
    trb: cost.economicRankTankHistorical ?? cost.economicRankHistorical,
    tsb: cost.economicRankTankSimulation ?? cost.economicRankSimulation,
  };
  for (const [mode, rank] of Object.entries(base_ranks))
    if (!Number.isSafeInteger(rank) || rank < 0) throw Error(`Invalid dynamic BR base rank ${mode}: ${rank}`);
  return { base_ranks, modifications };
}
