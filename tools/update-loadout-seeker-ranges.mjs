import { readFile, writeFile } from 'node:fs/promises';
import { groundSeekerRanges, seekerNameKey, uniqueSeekerCandidates, applySeekerRanges, clearSeekerRanges, exactProjectiles } from './loadout-seeker-ranges.mjs';

const index = JSON.parse(await readFile('Data/datamine/ammunition/index.json', 'utf8'));
const catalog = new Map();
const files = new Map();
const load = async (url) => files.get(url) ?? files.set(url, JSON.parse(await readFile(`Data${url}`, 'utf8'))).get(url);
const exact = exactProjectiles(index, load);
for (const entry of index.entries) {
  if (!['optical', 'tv'].includes(entry.guidanceType)) continue;
  let projectile = await load(entry.detailUrl);
  for (const key of entry.path) projectile = projectile?.[key];
  projectile = projectile?.rocket ?? projectile;
  const candidate = { ranges: groundSeekerRanges(projectile), source: entry.source };
  // Exact full model keys preserve variants such as AGM-65A/D and GBU-15(V)2/22.
  for (const key of new Set([entry.nameEn, entry.name, entry.weapon].map(seekerNameKey).filter(Boolean))) {
    catalog.set(key, [...(catalog.get(key) ?? []), candidate]);
  }
}
const counts = {};
for (const [file, list, field] of [
  ['aircraft-loadouts.json', 'weapons', 'parameters'],
  ['vehicle-ammunition.json', 'ammunition', 'characteristics'],
]) {
  const data = JSON.parse(await readFile(`Data/${file}`, 'utf8'));
  let vehicles = 0, weapons = 0;
  for (const vehicle of Object.values(data.vehicles)) {
    let count = 0;
    for (const weapon of vehicle[list] ?? []) {
      clearSeekerRanges(weapon, field);
      const own = await exact(weapon);
      const candidates = own?.map(({ file, projectile }) => ({ ranges: groundSeekerRanges(projectile), source: `${index.repository}/blob/${index.commit}/${file}` }))
        ?? catalog.get(seekerNameKey(weapon.name));
      if (!candidates) continue;
      const ranges = uniqueSeekerCandidates(candidates);
      if (!ranges) continue;
      applySeekerRanges(weapon, ranges, field);
      count++;
      weapons++;
    }
    if (count) vehicles++;
  }
  data.seeker_ranges = { repository: index.repository, commit: index.commit, vehicles, weapons };
  await writeFile(`Data/${file}`, JSON.stringify(data, null, 2) + '\n');
  counts[file] = data.seeker_ranges;
}
console.log(JSON.stringify(counts));
