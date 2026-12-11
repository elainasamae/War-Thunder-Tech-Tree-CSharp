import fs from 'node:fs/promises';
// Ground roles for the battle PR (src/replays/battle-pr.ts), from the game's unit tags: main battle
// tanks (medium and heavy), light vehicles (light tanks and IFVs, tank destroyers, missile carriers),
// anti-aircraft vehicles and drones that cannot attack.
const commit = JSON.parse(await fs.readFile('Data/datamine/vehicles/index.json', 'utf8')).commit;
const source = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/char.vromfs.bin_u/config/unittags.blkx`;
const cache = 'artifacts/replay-aggregate/unittags.json';
let data;
try {
  data = JSON.parse(await fs.readFile(process.argv[2] || cache, 'utf8'));
} catch {
  const response = await fetch(source);
  if (!response.ok) throw Error(`Tag source ${response.status}`);
  data = await response.json();
}
const role = (id, unit) => {
  const tags = unit?.tags ?? {};
  // Scout drones (ucav_recon_*) carry no drone tag.
  if (tags.type_drone || id.startsWith('uav_') || id.startsWith('ucav_recon_')) return 'drone';
  if (unit?.type !== 'tank') return;
  if (tags.type_spaa) return 'spaa';
  if (tags.type_medium_tank || tags.type_heavy_tank) return 'mbt';
  if (tags.type_light_tank || tags.type_tank_destroyer || tags.type_missile_tank) return 'light';
};
const units = Object.fromEntries(
  Object.entries(data)
    .map(([id, unit]) => [id, role(id, unit)])
    .filter(([, value]) => value)
    .sort(([a], [b]) => a.localeCompare(b)),
);
if (
  units.us_m1a2_sep2_abrams !== 'mbt' ||
  units.ussr_bmp_3 !== 'light' ||
  units.us_m247 !== 'spaa' ||
  units.uav_quadcopter !== 'drone'
)
  throw Error('Invalid unit role snapshot');
await fs.writeFile('src/replays/unit-roles.json', JSON.stringify({ commit, source, units }) + '\n');
console.log(`Saved ${Object.keys(units).length} unit roles.`);
