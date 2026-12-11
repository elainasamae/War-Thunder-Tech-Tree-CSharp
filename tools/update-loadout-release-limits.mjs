import { readFile, writeFile } from 'node:fs/promises';
import { releaseLimitsForWeapon } from './loadout-release-limits.mjs';

const index = JSON.parse(await readFile('Data/datamine/vehicles/index.json', 'utf8'));
const file = 'Data/aircraft-loadouts.json';
const data = JSON.parse(await readFile(file, 'utf8'));
let vehicles = 0, weapons = 0, slots = 0;
for (const entry of index.entries) {
  const loadout = data.vehicles[entry.id];
  if (!loadout?.weapons?.length || loadout.mounting_type === 'fixed_preset') continue;
  if (!['aircraft', 'helicopter'].includes(entry.group)) continue;
  const model = JSON.parse(await readFile(`Data${entry.detailUrl}`, 'utf8'));
  delete loadout.release_limit_source;
  let count = 0;
  for (const weapon of loadout.weapons) {
    delete weapon.release_limit_by_slot;
    const limits = releaseLimitsForWeapon(model, weapon);
    if (!Object.keys(limits).length) continue;
    weapon.release_limit_by_slot = limits;
    weapons++;
    count++;
    slots += Object.keys(limits).length;
  }
  if (count) {
    loadout.release_limit_source = entry.source;
    vehicles++;
  }
}
data.release_limits = { repository: index.repository, commit: index.commit, vehicles, weapons, slots };
await writeFile(file, JSON.stringify(data, null, 2) + '\n');
console.log(JSON.stringify(data.release_limits));
