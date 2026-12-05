import fs from 'node:fs/promises';

// These vehicles have a single fixed missile preset, rather than a custom-loadout grid.
// Pin the same game snapshot used by the missile catalog. Never infer mounts from quantity.
// The daily datamine update passes the new snapshot's commit.
const commit = process.env.DATAMINE_COMMIT || '277035c4005078f5d142ec6717e416bbb2300fd4';
const repo = 'gszabi99/War-Thunder-Datamine';
const root = 'aces.vromfs.bin_u/';
const raw = `https://raw.githubusercontent.com/${repo}/${commit}/${root}`;
const source = (path) => `https://github.com/${repo}/blob/${commit}/${root}${path}`;
const array = (value) => (Array.isArray(value) ? value : value ? [value] : []);
const pathFor = (blk) => blk.toLowerCase().replace(/\.blk$/, '.blkx');
async function json(path) {
  const response = await fetch(raw + path);
  if (!response.ok) throw new Error(`${response.status}: ${path}`);
  return response.json();
}
const file = 'Data/aircraft-loadouts.json';
const data = JSON.parse(await fs.readFile(file, 'utf8'));
const ids = ['sa_313b', 'sa_313b_france', 'sa_316b', 'hkp2', 'hkp3c', 'scout_ah_mk1'];
const icons = new Map();
for (const id of ids) {
  const entry = data.vehicles[id];
  const modelPath = `gamedata/flightmodels/${id}.blkx`;
  const model = await json(modelPath);
  const presets = array(model.weapon_presets?.preset);
  if (presets.length !== 1 || entry.weapons.length !== 1)
    throw new Error(`${id}: unexpected preset layout`);
  const presetPath = pathFor(presets[0].blk);
  const preset = await json(presetPath);
  const mounts = array(preset.Weapon).filter((weapon) => weapon.external && !weapon.dummy);
  const weaponPaths = [...new Set(mounts.map((mount) => pathFor(mount.blk)))];
  const emitters = mounts
    .map((mount) => mount.emitter)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const quantity = mounts.reduce((total, mount) => total + mount.bullets, 0);
  if (
    !mounts.length ||
    weaponPaths.length !== 1 ||
    new Set(emitters).size !== mounts.length ||
    mounts.some((mount) => mount.bullets !== 1) ||
    Number(entry.weapons[0].name.match(/^(\d+) × /)?.[1]) !== quantity
  )
    throw new Error(`${id}: unverified missile positions or quantity`);
  const weapon = await json(weaponPaths[0]);
  const missile = weapon.rocket;
  if (!(missile?.mass > 0) || !/^[a-z0-9_]+$/.test(missile.iconType))
    throw new Error(`${id}: missing missile mass/icon`);
  const icon = `weapon-icons/${missile.iconType}.png`;
  const iconSource = `https://static.encyclopedia.warthunder.com/gui_skin/${missile.iconType}.png`;
  icons.set(icon, iconSource);
  entry.mounting_type = 'fixed_preset';
  entry.slot_count = emitters.length;
  entry.slot_emitters = emitters;
  entry.mounting_sources = [source(modelPath), source(presetPath), source(weaponPaths[0])];
  Object.assign(entry.weapons[0], {
    icon_url: `/${icon}`,
    icon_source_url: iconSource,
    available_slots: emitters.map((_, index) => index + 1),
    slot_ammunition_count: Object.fromEntries(emitters.map((_, index) => [index + 1, 1])),
    ammunition_mass_kg: missile.mass,
    weight: `${Number((missile.mass * quantity).toFixed(2))} kg`,
  });
  console.log(`${id}: ${emitters.length} verified launch positions`);
}
await fs.mkdir('Data/weapon-icons', { recursive: true });
for (const [file, url] of icons) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status}: ${url}`);
  const png = Buffer.from(await response.arrayBuffer());
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a')
    throw new Error('Invalid weapon icon');
  await fs.writeFile(`Data/${file}`, png);
}
await fs.writeFile(file, JSON.stringify(data, null, 2) + '\n');
