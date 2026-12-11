import fs from 'node:fs/promises';
const commit = JSON.parse(await fs.readFile('Data/datamine/vehicles/index.json', 'utf8')).commit;
const source = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/char.vromfs.bin_u/config/wpcost.blkx`;
const cache = 'artifacts/replay-aggregate/wpcost.json';
let data;
try {
  data = JSON.parse(await fs.readFile(cache, 'utf8'));
} catch {
  const response = await fetch(source);
  if (!response.ok) throw Error(`Class source ${response.status}`);
  data = await response.json();
}
const units = Object.fromEntries(
  Object.entries(data)
    .filter(([, v]) => v && typeof v.unitClass === 'string')
    .map(([id, v]) => [id, v.unitClass])
    .sort(([a], [b]) => a.localeCompare(b)),
);
if (
  units.su_25 !== 'exp_assault' ||
  units['b-29'] !== 'exp_bomber' ||
  units.f_15a !== 'exp_fighter' ||
  units.ah_64d !== 'exp_helicopter'
)
  throw Error('Invalid unit class snapshot');
await fs.writeFile(
  'src/replays/unit-classes.json',
  JSON.stringify({ commit, source, units }) + '\n',
);
console.log(`Saved ${Object.keys(units).length} original unit classes.`);
