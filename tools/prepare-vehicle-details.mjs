import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

export const detailSources = {
  equipment: 'vehicle-auxiliary-equipment.json',
  specifications: 'vehicle-specifications.json',
  ammunition: 'vehicle-ammunition.json',
  loadouts: 'aircraft-loadouts.json',
  radars: 'aircraft-radar-details.json',
};

export async function prepareVehicleDetails(dataDirectory = resolve('Data')) {
  const output = resolve(dataDirectory, 'vehicle-details');
  await mkdir(output, { recursive: true });
  const countries = JSON.parse(await readFile(resolve(dataDirectory, 'countries.json'), 'utf8'));
  const units = new Set();
  for (const country of countries.countries) {
    // Every nation has ground, air and helicopter trees; fleets only where countries.json lists them.
    for (const type of new Set(['ground', 'aviation', 'helicopter', ...Object.keys(country.types ?? {})])) {
      const tree = JSON.parse(await readFile(resolve(dataDirectory, `${country.code}-${type}.json`), 'utf8'));
      for (const vehicle of tree.vehicles) units.add(vehicle.unit_id);
    }
  }
  let icons = {};
  try {
    icons = JSON.parse(await readFile(resolve(dataDirectory, 'weapon-icons/cache/index.json'), 'utf8')).icons;
    for (const file of Object.values(icons)) {
      if (!/^\/weapon-icons\/cache\/[a-f0-9]{16}-[\w.-]+\.png$/.test(file)) throw new Error('Invalid cached icon path');
      const bytes = await readFile(resolve(dataDirectory, `.${file}`));
      if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error(`Invalid cached PNG: ${file}`);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    // Existing datasets without an icon cache still support local development.
    icons = {};
  }
  const manifest = { version: 1, tabs: {} };
  for (const [tab, source] of Object.entries(detailSources)) {
    let vehicles;
    try {
      vehicles = JSON.parse(await readFile(resolve(dataDirectory, source), 'utf8')).vehicles;
    } catch (error) {
      // Older releases have no radar dataset yet. Do not block unrelated detail updates.
      if (tab === 'radars' && error.code === 'ENOENT') continue;
      throw error;
    }
    if (tab === 'loadouts') {
      for (const vehicle of Object.values(vehicles)) {
        for (const weapon of vehicle.weapons ?? []) {
          if (icons[weapon.icon_url]) weapon.icon_url = icons[weapon.icon_url];
        }
      }
    }
    const revision = createHash('sha256').update(JSON.stringify(vehicles)).digest('hex').slice(0, 16);
    const directory = resolve(output, `${tab}-${revision}`);
    await mkdir(directory, { recursive: true });
    for (const unit of new Set([...units, ...Object.keys(vehicles)])) {
      if (!/^[a-zA-Z0-9_-]+$/.test(unit)) throw new Error(`Unsafe unit ID: ${unit}`);
      const json = JSON.stringify(vehicles[unit] ?? null);
      await writeFile(resolve(directory, `${unit}.json`), json);
      await writeFile(resolve(directory, `${unit}.json.gz`), gzipSync(json, { level: 9 }));
    }
    manifest.tabs[tab] = revision;
  }
  // Publish the manifest only after every referenced file has been written.
  await writeFile(resolve(output, 'index.json'), JSON.stringify(manifest));
  return manifest;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log(JSON.stringify(await prepareVehicleDetails()));
}
