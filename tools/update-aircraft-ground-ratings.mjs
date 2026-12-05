// Battle ratings of the aircraft in ground battles (realistic TRB, simulator TSB), from the game's
// wpcost.blkx of the datamine snapshot: economicRankTankHistorical / economicRankTankSimulation, and
// the aircraft's own air battle ranks where the game gives no separate ground battle ones
// (BR = 1.0 + rank / 3). Formerly read from the official wiki's unit list, which lagged the game.
// Runs in the nightly datamine update after update-tech-trees.mjs (SITE_DATA):
//   node tools/update-aircraft-ground-ratings.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const REPO = 'gszabi99/War-Thunder-Datamine';
const rating = (rank) => (typeof rank === 'number' ? (1 + rank / 3).toFixed(1) : null);
/** TRB and TSB of one aircraft's wpcost entry. */
export function groundRatings(cost) {
  return {
    battle_rating_trb: rating(cost?.economicRankTankHistorical ?? cost?.economicRankHistorical),
    battle_rating_tsb: rating(cost?.economicRankTankSimulation ?? cost?.economicRankSimulation),
  };
}

async function main() {
  const read = async (file) => JSON.parse(await readFile(file, 'utf8'));
  const index = await read('Data/datamine/vehicles/index.json').catch(() => ({}));
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) throw Error('No datamine commit');
  const cached = `artifacts/tech-trees/${commit}/wpcost.blkx`;
  let text;
  try {
    text = await readFile(cached, 'utf8');
  } catch {
    const response = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/char.vromfs.bin_u/config/wpcost.blkx`, { headers: { 'User-Agent': 'WTWIKI-ground-ratings' }, signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw Error(`wpcost.blkx: HTTP ${response.status}`);
    text = await response.text();
    await mkdir(`artifacts/tech-trees/${commit}`, { recursive: true });
    await writeFile(cached, text);
  }
  const wpcost = JSON.parse(text);
  const countries = await read('Data/countries.json');
  const vehicles = {};
  const missing = [];
  for (const country of countries.countries) {
    const tree = await read(`Data/${country.code}-aviation.json`).catch(() => null);
    for (const vehicle of tree?.vehicles ?? []) {
      const ratings = groundRatings(wpcost[vehicle.unit_id]);
      if (!ratings.battle_rating_trb || !ratings.battle_rating_tsb) missing.push(vehicle.unit_id);
      else vehicles[vehicle.unit_id] = ratings;
    }
  }
  if (missing.length) throw Error(`No ground battle ratings in wpcost.blkx: ${missing.join(', ')}`);
  await writeFile('Data/aircraft-ground-battle-ratings.json', JSON.stringify({
    source: `https://github.com/${REPO}/blob/${commit}/char.vromfs.bin_u/config/wpcost.blkx`,
    commit, version: index.version, generated_at: new Date().toISOString(), vehicles,
  }, null, 2) + '\n');
  console.log(`ground battle ratings of ${Object.keys(vehicles).length} aircraft from the game files ${index.version}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
