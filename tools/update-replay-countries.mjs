import fs from 'node:fs/promises';
const commit = '277035c4005078f5d142ec6717e416bbb2300fd4';
const source = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/char.vromfs.bin_u/config/wpcost.blkx`;
let data;
if (process.argv[2]) data = JSON.parse(await fs.readFile(process.argv[2], 'utf8'));
else {
  const response = await fetch(source);
  if (!response.ok) throw Error(`Unit country download failed: ${response.status}`);
  data = await response.json();
}
const allowed = new Set([
  'usa',
  'germany',
  'ussr',
  'britain',
  'japan',
  'china',
  'italy',
  'france',
  'sweden',
  'israel',
]);
const units = {};
for (const [id, unit] of Object.entries(data)) {
  const country = unit?.country;
  if (
    typeof country === 'string' &&
    country.startsWith('country_') &&
    allowed.has(country.slice(8))
  )
    units[id] = country.slice(8);
}
await fs.writeFile(
  'src/replays/unit-countries.json',
  JSON.stringify({ commit, source, units }, null, 2) + '\n',
);
console.log(`Imported ${Object.keys(units).length} vehicle countries.`);
