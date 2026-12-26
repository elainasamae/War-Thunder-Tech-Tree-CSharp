// The overload of the command-guided missiles (beam riders, SACLOS, manual) of tree vehicles, which the game's card
// states only for surface-to-air missiles: Data/missile-overload.json, keyed by the missile's game name.
//   overload_g         the largest acceleration the guidance asks for (reqAccelMax of its autopilot)
//   load_factor_max_g  the airframe limit the card shows (loadFactorMax), as in vehicle-ammunition.json
// Written once by hand on 2026-09-16; now a nightly step (SITE_DATA) after build-weapon-usage.mjs, which says which
// missiles tree vehicles fire. Usage: node tools/build-missile-overload.mjs [data directory]
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const first = (value) => (Array.isArray(value) ? value[0] : value);
/** reqAccelMax of the missile's autopilot (line of sight, self homing …), the first one the guidance block names. */
export function requestedOverload(rocket) {
  const visit = (node) => {
    if (!node || typeof node !== 'object') return undefined;
    if (typeof first(node.reqAccelMax) === 'number') return first(node.reqAccelMax);
    for (const value of Object.values(node)) {
      const found = visit(value);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  return visit(rocket?.guidance);
}
export const commandGuided = (rocket) => !!rocket?.operated || rocket?.guidanceType === 'saclos' || rocket?.guidanceType === 'mclos';

export async function buildMissileOverload(root = 'Data') {
  const read = async (file) => JSON.parse(await fs.readFile(path.join(root, file), 'utf8'));
  const index = await read('datamine/ammunition/index.json'), usage = await read('weapon-usage.json');
  if (usage.commit !== index.commit) throw Error(`snapshot mismatch: ammunition ${index.commit}, usage ${usage.commit}`);
  const documents = new Map(), rounds = {};
  for (const entry of index.entries) {
    if (!['ground', 'naval'].includes(entry.group) || !usage.weapons[entry.id]?.vehicles?.length) continue;
    if (!documents.has(entry.detailUrl)) documents.set(entry.detailUrl, await read(entry.detailUrl));
    let block = documents.get(entry.detailUrl);
    for (const key of entry.path) block = block?.[key];
    const rocket = block?.rocket ?? block;
    if (!commandGuided(rocket)) continue;
    const overload = requestedOverload(rocket), limit = first(rocket.loadFactorMax);
    if (!(overload > 0) && !(limit > 0)) continue;
    const row = { ...(overload > 0 ? { overload_g: overload } : {}), ...(limit > 0 ? { load_factor_max_g: limit } : {}), datamine_name: entry.bulletName ?? null, source_file: entry.file };
    // Launchers that give one missile different figures: each under its own file name.
    const known = rounds[entry.nameEn];
    const same = (a, b) => a.overload_g === b.overload_g && a.load_factor_max_g === b.load_factor_max_g;
    rounds[known && !same(known, row) ? `${entry.nameEn} (${entry.file.split('/').at(-1).replace(/\.blkx$/, '')})` : entry.nameEn] ??= row;
  }
  const names = Object.keys(rounds).sort((a, b) => a.localeCompare(b));
  const table = {
    source: index.repository, commit: index.commit, version: index.version, field: 'guidance … reqAccelMax', unit: 'G',
    note: '驾束、半自动和手动指令制导导弹的过载：overload_g 为制导系统可要求的最大过载（reqAccelMax），load_factor_max_g 为游戏数据卡的最大过载（loadFactorMax）。',
    generated_at: new Date().toISOString(), round_count: names.length, rounds: Object.fromEntries(names.map((name) => [name, rounds[name]])),
  };
  await fs.writeFile(path.join(root, 'missile-overload.json'), `${JSON.stringify(table, null, 2)}\n`);
  return table;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { round_count, version } = await buildMissileOverload(process.argv[2]);
  console.log(JSON.stringify({ rounds: round_count, version }));
}
