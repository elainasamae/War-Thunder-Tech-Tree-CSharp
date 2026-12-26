// Which aircraft can carry each missile of the ballistics catalogs, for the 3D page's launch-aircraft list:
//   missile-carriers.json: { version, commit, missiles: { <missile file>: [unit_id] },
//                            nations: { <unit_id>: <country code> }, countryNames: { <country code>: <Chinese name> } }
// Built from the datamine ammunition index (missile file → index entries) and weapon-usage.json
// (index entry → vehicles), so it follows the same snapshot. A catalogue record also stands for the rail, ejection
// and "default" files of the same missile (`files`), whose aircraft count for it. Only aircraft with a radar record matter to the page,
// but every user is kept: a surface-to-air missile simply has no aircraft among them.
// The nation (from the tech-tree files next to weapon-usage.json) tells apart aircraft that share a name, such as
// the same jet in two trees; their names only differ by the game's flag glyph, which a native dropdown cannot draw.
import fs from 'node:fs';
import path from 'node:path';
const [indexFile = 'Data/datamine/ammunition/index.json', usageFile = 'Data/weapon-usage.json', outFile = 'Data/missile-carriers.json', ...catalogs] = process.argv.slice(2);
const index = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
const usage = JSON.parse(fs.readFileSync(usageFile, 'utf8'));
const data = path.dirname(usageFile);
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(path.join(data, file), 'utf8')); } catch { return null; } };
const files = new Map();
for (const catalog of catalogs.length ? catalogs : ['Data/air-to-air-ballistics.json', 'Data/air-to-ground-ballistics.json', 'Data/surface-to-air-ballistics.json'])
  for (const missile of JSON.parse(fs.readFileSync(catalog, 'utf8')).missiles ?? []) {
    const own = files.get(missile.file) ?? files.set(missile.file, new Set()).get(missile.file);
    for (const file of [missile.file, ...(missile.files ?? [])]) own.add(file.toLowerCase());
  }
// Weapon file name → its index entries. Files with the same projectile share one entry.
const entries = new Map();
for (const entry of index.entries)
  for (const { file } of entry.usedBy?.length ? entry.usedBy : [entry]) {
    const name = file.split('/').at(-1).toLowerCase();
    (entries.get(name) ?? entries.set(name, new Set()).get(name)).add(entry.id);
  }
const missiles = {};
for (const [file, variants] of files) {
  const vehicles = new Set();
  for (const variant of variants) for (const id of entries.get(variant) ?? []) for (const vehicle of usage.weapons?.[id]?.vehicles ?? []) vehicles.add(vehicle);
  missiles[file] = [...vehicles].sort();
}
const aircraft = new Set((readJson('aircraft-radars.json')?.aircraft ?? []).map((a) => a.id));
const nations = {}, countryNames = {};
for (const country of readJson('countries.json')?.countries ?? []) {
  countryNames[country.code] = country.name;
  for (const type of Object.keys(country.types ?? {}))
    for (const vehicle of readJson(`${country.code}-${type}.json`)?.vehicles ?? [])
      if (aircraft.has(vehicle.unit_id) && !nations[vehicle.unit_id]) nations[vehicle.unit_id] = country.code;
}
fs.writeFileSync(outFile, JSON.stringify({ version: usage.version, commit: usage.commit, missiles, nations, countryNames }));
console.log(JSON.stringify({ missiles: files.size, withCarriers: Object.values(missiles).filter((v) => v.length).length,
  aircraftWithNation: Object.keys(nations).length, aircraft: aircraft.size, version: usage.version }));
