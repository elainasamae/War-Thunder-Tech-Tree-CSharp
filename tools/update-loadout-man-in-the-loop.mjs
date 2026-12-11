// Marks aircraft loadout weapons that are "man in the loop": after release the pilot can switch to the
// munition's own camera and steer it onto a target over the data link. In the datamine this is a
// projectile explicitly enables fpvModeSettings.hasFPVMode, as weaponryinfo.nut does.
// A shared shellFpv designation channel alone does not enable the player camera. Loadout names come from the wiki and are matched by the same keys as the
// seeker ranges.
//
//   node tools/update-loadout-man-in-the-loop.mjs [site root, default Data]
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { seekerNameKey } from './loadout-seeker-ranges.mjs';

export function manInTheLoop(node) {
  return node?.fpvModeSettings?.hasFPVMode === true;
}

export function applyManInTheLoop(weapon) {
  const parameters = (weapon.parameters ?? []).filter((item) => item.label !== 'Man-in-the-loop');
  const position = parameters.findIndex((item) => item.label === 'Guidance');
  parameters.splice(position < 0 ? 0 : position + 1, 0, { label: 'Man-in-the-loop', value: true });
  weapon.parameters = parameters;
  weapon.man_in_the_loop = true;
}

export async function updateManInTheLoop(root) {
  const index = JSON.parse(await readFile(`${root}/datamine/ammunition/index.json`, 'utf8'));
  const files = new Map();
  // name key -> every guided munition with that name: true when it is man in the loop.
  const catalog = new Map();
  for (const entry of index.entries) {
    if (!entry.guidanceType || !entry.detailUrl) continue;
    if (!files.has(entry.detailUrl))
      files.set(entry.detailUrl, JSON.parse(await readFile(root + entry.detailUrl, 'utf8')));
    let projectile = files.get(entry.detailUrl);
    for (const key of entry.path) projectile = projectile?.[key];
    const value = manInTheLoop(projectile?.rocket ?? projectile);
    for (const key of new Set([entry.nameEn, entry.name, entry.weapon].map(seekerNameKey).filter(Boolean)))
      catalog.set(key, [...(catalog.get(key) ?? []), value]);
  }
  const path = `${root}/aircraft-loadouts.json`;
  const data = JSON.parse(await readFile(path, 'utf8'));
  let vehicles = 0, weapons = 0;
  for (const vehicle of Object.values(data.vehicles)) {
    let count = 0;
    for (const weapon of vehicle.weapons ?? []) {
      const exact=weapon.game_parameter_source;
      const candidates=exact?.commit===index.commit && typeof exact.man_in_the_loop==='boolean'
        ? [exact.man_in_the_loop] : catalog.get(seekerNameKey(weapon.name));
      // Only when every munition of that name agrees; otherwise leave the weapon unmarked.
      if (!candidates?.length || !candidates.every(Boolean)) {
        delete weapon.man_in_the_loop;
        weapon.parameters = (weapon.parameters ?? []).filter((item) => item.label !== 'Man-in-the-loop');
        if(exact?.parameters)exact.parameters=exact.parameters.filter((item)=>item.label!=='Man-in-the-loop');
        continue;
      }
      applyManInTheLoop(weapon);
      count++;
      weapons++;
    }
    if (count) vehicles++;
  }
  data.man_in_the_loop = { repository: index.repository, commit: index.commit, vehicles, weapons };
  await writeFile(path, JSON.stringify(data, null, 2) + '\n');
  return data.man_in_the_loop;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(await updateManInTheLoop(process.argv[2] ?? 'Data')));
