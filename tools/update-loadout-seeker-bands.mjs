// The radar bands of aircraft loadout weapons with a radar seeker, from the game files. The wiki's
// loadout table gives one band letter per weapon, but a seeker may take several: anti-radiation
// missiles such as the LD-10 or AGM-88 lock onto emitters across E–J (game file band: [4…9]); the
// wiki shows only "E" (user report, 2026-11-07). The game's band numbers are the NATO bands A–M
// (radar-bands.mjs). Loadout names come from the wiki and are matched by the same keys as the
// seeker ranges, unless the parameter step recorded the row's exact weapon files; a name whose munitions
// disagree keeps the wiki's value.
//
//   node tools/update-loadout-seeker-bands.mjs [site root, default Data]
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { seekerNameKey, exactProjectiles } from './loadout-seeker-ranges.mjs';
import { bandText } from './radar-bands.mjs';

/** The bands of a projectile's radar seeker, or null. */
export function seekerBands(projectile) {
  const band = projectile?.guidance?.radarSeeker?.band;
  const numbers = [band].flat().filter((n) => Number.isInteger(n));
  return numbers.length ? bandText(numbers) : null;
}

export function applySeekerBand(weapon, text) {
  const parameters = weapon.parameters ?? [];
  const row = parameters.find((item) => item.label === 'Band');
  if (row) row.value = text;
  else {
    const position = parameters.findIndex((item) => item.label === 'Guidance');
    parameters.splice(position < 0 ? 0 : position + 1, 0, { label: 'Band', value: text });
  }
  weapon.parameters = parameters;
}

export async function updateSeekerBands(root) {
  const index = JSON.parse(await readFile(`${root}/datamine/ammunition/index.json`, 'utf8'));
  const files = new Map();
  const load = async (url) => files.get(url) ?? files.set(url, JSON.parse(await readFile(root + url, 'utf8'))).get(url);
  const exact = exactProjectiles(index, load);
  // name key -> the band text of every radar-guided munition with that name.
  const catalog = new Map();
  for (const entry of index.entries) {
    if (entry.guidanceType !== 'radar' || !entry.detailUrl) continue;
    let projectile = await load(entry.detailUrl);
    for (const key of entry.path) projectile = projectile?.[key];
    const text = seekerBands(projectile?.rocket ?? projectile);
    for (const key of new Set([entry.nameEn, entry.name, entry.weapon].map(seekerNameKey).filter(Boolean)))
      catalog.set(key, [...(catalog.get(key) ?? []), text]);
  }
  const path = `${root}/aircraft-loadouts.json`;
  const data = JSON.parse(await readFile(path, 'utf8'));
  let vehicles = 0, weapons = 0;
  for (const vehicle of Object.values(data.vehicles)) {
    let count = 0;
    for (const weapon of vehicle.weapons ?? []) {
      if (weapon.seeker_band_source) {
        weapon.parameters = (weapon.parameters ?? []).filter(p => p.label !== 'Band' || p.value !== weapon.seeker_band_source.value);
        delete weapon.seeker_band_source;
      }
      const own = await exact(weapon);
      const candidates = own?.map(({ projectile }) => projectile.guidanceType === 'radar' ? seekerBands(projectile) : null) ?? catalog.get(seekerNameKey(weapon.name));
      // Only when every munition of that name has the same known bands.
      if (!candidates?.length || !candidates[0] || candidates.some((c) => c !== candidates[0])) continue;
      applySeekerBand(weapon, candidates[0]);
      weapon.seeker_band_source = { commit: index.commit, value: candidates[0] };
      count++;
      weapons++;
    }
    if (count) vehicles++;
  }
  data.seeker_bands = { repository: index.repository, commit: index.commit, vehicles, weapons };
  await writeFile(path, JSON.stringify(data, null, 2) + '\n');
  return data.seeker_bands;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(await updateSeekerBands(process.argv[2] ?? 'Data')));
