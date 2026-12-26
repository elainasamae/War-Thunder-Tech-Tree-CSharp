// Which vehicles use each weapon of the datamine index, and (for tank shells) the penetration
// table the site shows for it (naval shells too), so a bot can answer "DM53 穿深" or "哪些车用 DM53" without a vehicle.
//   Data/weapon-usage.json: { version, commit, weapons: { <ammo entry id>: { vehicles: [unit_id],
//     penetration?: { vehicle, muzzle_velocity, projectile_mass, penetration_profiles, … } } } }
// Vehicles are matched through the weapon files their game data refers to, weapon presets and pylon containers
// included. A gun file lists the rounds of every vehicle with that gun, so a round counts only for vehicles
// that have its ammunition modification (a T-55A fires no 9M117 of the T-55AMD-1's gun file). A loadout row
// counts by the store's English name only where the vehicle's files do not explain it.
import fs from 'node:fs/promises';

const commit = process.env.DATAMINE_COMMIT || '277035c4005078f5d142ec6717e416bbb2300fd4';
const raw = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/`;
const cacheDir = `artifacts/datamine-expanded/cache/${commit}/presets`;
// Earlier steps have read the containers and wpcost already.
const cacheDirs = [cacheDir, `artifacts/custom-loadouts/${commit}`, `artifacts/ground-ammunition/${commit}`];
const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const filePath = (blk) => `aces.vromfs.bin_u/${blk.toLowerCase().replace(/\.blk$/, '.blkx')}`;
const key = (s = '') =>
  String(s).normalize('NFKC').replaceAll('М', 'M').toLowerCase().replace(/^\d+\s*[×x]\s*/, '').replace(/[^\p{L}\p{N}+]/gu, '');

async function cached(path) {
  const name = path.replace(/[\\/]/g, '__'), file = `${cacheDir}/${name}`;
  for (const dir of cacheDirs)
    try {
      return JSON.parse(await fs.readFile(`${dir}/${name}`, 'utf8'));
    } catch {}
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(raw + path, { signal: AbortSignal.timeout(30000) });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      await fs.writeFile(file, text);
      return JSON.parse(text);
    } catch (error) {
      if (attempt >= 3) throw new Error(`${path}: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
    }
  }
}

// From the most to the least armour-piercing: sub-calibre cores and long rods, AP, semi-AP, the rest.
const PIERCING = [/^(?:APFSDS|APDS|APCR|HVAP)|\(c\)$/, /^(?:AP(?!HE)|IAI)/, /^(?:SAP|APHE)/];
const rank = (type) => { const at = PIERCING.findIndex((pattern) => pattern.test(type)); return at < 0 ? PIERCING.length : at; };
/**
 * Whether the table of a vehicle's round is the table of the shell `name`. A belt shows its best round, so a belt
 * with other rounds counts only for the most armour-piercing of them: "30 mm HEI" is no 65 mm for the AP-T beside it.
 */
export function ownTable(round, name) {
  if (!round?.belt || !round.rounds?.length) return !!round;
  const own = round.rounds.filter((item) => key(item.name) === key(name)), none = PIERCING.length;
  return own.length > 0 && round.rounds.every((item) => own.includes(item) || rank(own[0].type) < rank(item.type) || (rank(own[0].type) === none && rank(item.type) === none));
}
const PROJECTILES = new Set(['bullet', 'rocket', 'bomb', 'torpedo']);
/**
 * The entries of a weapon file a vehicle can fire: `uses` are [path, entry] of its projectiles, `ammunition` the
 * vehicle's ammunition items in lower case. The gun's own rounds count unless the game hides them
 * (`hidden`: notUseDefaultBulletInGui) and there are others.
 */
export function firedBy(uses, ammunition, hidden = false) {
  const block = (path) => path.find((part) => typeof part === 'string' && !PROJECTILES.has(part));
  const own = uses.filter(([path]) => block(path) === undefined), items = uses.filter(([path]) => ammunition.has(block(path)?.toLowerCase()));
  return (hidden && items.length ? items : [...own, ...items]).map(([, entry]) => entry);
}
/** The shell's penetration as one vehicle's ammunition tab shows it. */
export function penetrationOf(round, vehicle) {
  if (!Array.isArray(round?.penetration_profiles) || !round.penetration_profiles.length) return null;
  return {
    vehicle,
    muzzle_velocity: round.muzzle_velocity ?? null,
    projectile_mass: round.projectile_mass ?? null,
    fragmentation_penetration_mm: round.fragmentation_penetration_mm ?? null,
    penetration_profiles: round.penetration_profiles,
  };
}

if (process.argv[1]?.endsWith('build-weapon-usage.mjs')) {
  await fs.mkdir(cacheDir, { recursive: true });
  const ammoIndex = JSON.parse(await fs.readFile('Data/datamine/ammunition/index.json', 'utf8'));
  const vehicleIndex = JSON.parse(await fs.readFile('Data/datamine/vehicles/index.json', 'utf8'));
  const countries = JSON.parse(await fs.readFile('Data/countries.json', 'utf8')).countries;
  const inTree = new Set();
  for (const country of countries)
    // Fleets (ship, boat) only for the nations countries.json lists them for.
    for (const type of new Set(['ground', 'aviation', 'helicopter', ...Object.keys(country.types ?? {})]))
      for (const v of JSON.parse(await fs.readFile(`Data/${country.code}-${type}.json`, 'utf8')).vehicles) inTree.add(v.unit_id);

  // Weapon file → its projectiles as [path in the file, ammo entry], and its document.
  const byFile = new Map(), documentOf = new Map(), hidden = new Map();
  for (const entry of ammoIndex.entries)
    for (const use of entry.usedBy?.length ? entry.usedBy : [entry]) {
      const file = use.file.toLowerCase();
      (byFile.get(file) ?? byFile.set(file, []).get(file)).push([use.path, entry]);
      documentOf.set(file, `Data/datamine/ammunition/${ammoIndex.commit}/${use.id.replace(/-\d+$/, '')}.json`);
    }
  const hidesDefault = (file) => hidden.get(file) ?? hidden.set(file, fs.readFile(documentOf.get(file), 'utf8').then((text) => !!JSON.parse(text).notUseDefaultBulletInGui)).get(file);
  const wpcost = (await cached('char.vromfs.bin_u/config/wpcost.blkx')) ?? {};
  const definitions = await cached('char.vromfs.bin_u/config/modifications.blkx');
  const modifications = definitions?.modifications ?? definitions ?? {};
  const usage = new Map(ammoIndex.entries.map((e) => [e.id, new Set()]));

  // Vehicle game data → weapon files (presets fetched once and cached).
  const docs = vehicleIndex.entries.filter((e) => ['ground', 'aircraft', 'naval'].includes(e.group) && inTree.has(e.id));
  let cursor = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (cursor < docs.length) {
        const doc = docs[cursor++];
        const text = await fs.readFile('Data' + doc.detailUrl, 'utf8');
        const files = new Set();
        const follow = async (source, depth = 0) => {
          for (const [, blk] of source.matchAll(/"blk":\s*"([^"]+)"/g)) {
            const file = filePath(blk);
            if (files.has(file)) continue;
            files.add(file);
            if (depth < 6 && /weaponpresets|\/containers\/|_container/i.test(blk)) await follow(JSON.stringify((await cached(file)) ?? {}), depth + 1);
          }
        };
        await follow(text);
        const items = new Set([...Object.keys(JSON.parse(text).modifications ?? {}), ...Object.keys(wpcost[doc.id]?.modifications ?? {})]
          .map((mod) => (modifications[mod]?.effects?.additiveBulletMod ?? mod).toLowerCase()));
        for (const file of files) if (byFile.has(file)) for (const entry of firedBy(byFile.get(file), items, await hidesDefault(file))) usage.get(entry.id).add(doc.id);
      }
    }),
  );

  // Loadout rows by name ("2 × AIM-9L Sidewinder air-to-air missiles" → its entry) that no file of the aircraft explains.
  const byName = new Map(), explained = new Map();
  for (const entry of ammoIndex.entries) for (const id of usage.get(entry.id)) (explained.get(id) ?? explained.set(id, new Set()).get(id)).add(key(entry.nameEn));
  for (const entry of ammoIndex.entries)
    if (['rocket', 'bomb', 'torpedo', 'aircraft'].includes(entry.group))
      byName.set(key(entry.nameEn), [...(byName.get(key(entry.nameEn)) ?? []), entry]);
  const loadouts = JSON.parse(await fs.readFile('Data/aircraft-loadouts.json', 'utf8')).vehicles;
  for (const [id, vehicle] of Object.entries(loadouts))
    for (const weapon of vehicle.weapons ?? [])
      if (!weapon.game_options?.length && !weapon.game_parameter_source && !explained.get(id)?.has(key(weapon.name)))
        for (const entry of byName.get(key(weapon.name)) ?? []) usage.get(entry.id).add(id);

  // Tank and ship shells: the penetration table of the first vehicle (by id) that has the round by name.
  const ammunition = JSON.parse(await fs.readFile('Data/vehicle-ammunition.json', 'utf8')).vehicles;
  const weapons = {};
  let withVehicles = 0, withPenetration = 0;
  for (const entry of ammoIndex.entries) {
    const vehicles = [...usage.get(entry.id)].sort();
    if (!vehicles.length) continue;
    const record = { vehicles };
    if ((entry.group === 'ground' || entry.group === 'naval') && !entry.guidanceType)
      for (const id of vehicles) {
        // Ships list their shells per gun.
        const rounds = ammunition[id]?.naval
          ? (ammunition[id].weapons ?? []).flatMap((w) => w.ammunition ?? [])
          : (ammunition[id]?.ammunition ?? []);
        const round = rounds.find((r) => key(r.name) === key(entry.nameEn) && ownTable(r, entry.nameEn));
        const penetration = penetrationOf(round, id);
        if (penetration) {
          record.penetration = penetration;
          withPenetration++;
          break;
        }
      }
    weapons[entry.id] = record;
    withVehicles++;
  }
  await fs.writeFile(
    'Data/weapon-usage.json',
    JSON.stringify({ version: ammoIndex.version, commit: ammoIndex.commit, generated_at: new Date().toISOString(), weapons }),
  );
  console.log(JSON.stringify({ entries: ammoIndex.entries.length, withVehicles, withPenetration }));
}
