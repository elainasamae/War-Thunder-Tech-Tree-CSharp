// Marks guided rounds (ground vehicle ammunition) and missiles (aircraft loadouts) whose game data
// has thrust vector control: a thrustVectoringAngle above zero (jet vanes or a vectoring nozzle).
// Ground rounds are matched through the vehicle's own weapon files, since the same missile can
// differ between launchers; aircraft missiles through the exact weapon files update-loadout-parameters.mjs
// recorded for the row, else through the missile catalogs by English name.
import fs from 'node:fs/promises';
import { exactProjectiles } from './loadout-seeker-ranges.mjs';

const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const key = (s = '') => s.normalize('NFKC').replaceAll('М', 'M').toLowerCase().replace(/[^a-z0-9]/g, '');
const commit = process.env.DATAMINE_COMMIT || '277035c4005078f5d142ec6717e416bbb2300fd4';
const raw = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/`;
const cacheDir = `artifacts/datamine-expanded/cache/${commit}/presets`;
const filePath = (blk) => `aces.vromfs.bin_u/${blk.toLowerCase().replace(/\.blk$/, '.blkx')}`;

async function cached(path) {
  const file = `${cacheDir}/${path.replace(/[\\/]/g, '__')}`;
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {}
  const response = await fetch(raw + path, { signal: AbortSignal.timeout(30000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const text = await response.text();
  await fs.writeFile(file, text);
  return JSON.parse(text);
}
// Shown right after the guidance line (and the seeker ranges placed there), not at the end of the card.
function afterGuidance(list, entry) {
  let at = list.findIndex((item) => item.label === 'Guidance');
  if (at < 0) return list.push(entry);
  while (['Lock range', 'Moving target lock range', 'Man-in-the-loop'].includes(list[at + 1]?.label)) at++;
  list.splice(at + 1, 0, entry);
}
/** The thrust vectoring angle of the rocket at `path` in a weapon file, or 0 without one. */
export function vectoringAngle(doc, path) {
  let node = doc;
  for (const part of path ?? []) node = Array.isArray(node) ? node[0]?.[part] : node?.[part];
  const text = JSON.stringify(node ?? {});
  const match = text.match(/"thrustVectoringAngle":(-?[\d.e-]+)/);
  return match ? Number(match[1]) : 0;
}

if (process.argv[1]?.endsWith('update-missile-thrust-vectoring.mjs')) {
  await fs.mkdir(cacheDir, { recursive: true });
  const ammoIndex = JSON.parse(await fs.readFile('Data/datamine/ammunition/index.json', 'utf8'));
  const vehicleIndex = JSON.parse(await fs.readFile('Data/datamine/vehicles/index.json', 'utf8'));
  const tanks = new Map(vehicleIndex.entries.filter((e) => e.group === 'ground').map((e) => [e.id, e]));
  // Weapon file → the guided rounds it fires.
  const byFile = new Map();
  for (const entry of ammoIndex.entries) {
    if (!entry.guidanceType && !/atgm|sam|missile/i.test(entry.type ?? '')) continue;
    const files = [entry.file, ...list(entry.usedBy).map((u) => u.file)].map((f) => f.toLowerCase());
    for (const file of new Set(files)) byFile.set(file, [...(byFile.get(file) ?? []), entry]);
  }
  const docs = new Map();
  const doc = async (entry) => {
    if (!docs.has(entry.detailUrl)) docs.set(entry.detailUrl, JSON.parse(await fs.readFile('Data' + entry.detailUrl, 'utf8')));
    return docs.get(entry.detailUrl);
  };

  const ammoFile = 'Data/vehicle-ammunition.json';
  const ammunition = JSON.parse(await fs.readFile(ammoFile, 'utf8'));
  let marked = 0, unmatched = [];
  for (const [id, vehicle] of Object.entries(ammunition.vehicles)) {
    // Entries built from the game files (update-ground-ammunition.mjs) read it from the missile itself.
    if (vehicle.source === 'datamine') continue;
    const rounds = (vehicle.ammunition ?? []).filter((r) => r.characteristics?.some((c) => c.label === 'Guidance'));
    if (!rounds.length) continue;
    const tank = tanks.get(id);
    if (!tank) continue;
    // The vehicle's weapon files, including those listed in its weapon presets.
    const text = await fs.readFile('Data' + tank.detailUrl, 'utf8');
    const blks = new Set();
    for (const [, blk] of text.matchAll(/"blk":"([^"]+)"/g)) {
      if (/weaponpresets/i.test(blk)) {
        const preset = await cached(filePath(blk));
        for (const [, inner] of JSON.stringify(preset ?? {}).matchAll(/"blk":"([^"]+)"/g)) blks.add(filePath(inner));
      } else blks.add(filePath(blk));
    }
    const candidates = [...blks].flatMap((file) => byFile.get(file) ?? []);
    for (const round of rounds) {
      const name = key(round.name);
      const found = candidates.filter((e) =>
        [e.nameEn, e.bulletName, e.name?.replace(/^[\d.]+\s*毫米\s*/, '')].some((n) => n && key(n) === name),
      );
      const near = candidates.filter((e) => {
        const k = key(e.nameEn);
        return k && (k.startsWith(name) || name.startsWith(k) || name.endsWith(k));
      });
      // A vehicle with a single guided missile: the wiki and the game may name it differently
      // (Object 122TM's 302, the Centurion's SS.11 = RB 52 A).
      const unique = [...new Set(candidates.map((e) => e.detailUrl + e.path.join('/')))].length === 1 ? candidates : [];
      const loose = found.length ? found : near.length ? near : unique;
      round.characteristics = round.characteristics.filter((c) => c.label !== 'Thrust vectoring');
      if (!loose.length) {
        unmatched.push(`${id}: ${round.name}`);
        continue;
      }
      const angles = await Promise.all(loose.map(async (e) => vectoringAngle(await doc(e), e.path)));
      // Different launchers of one vehicle disagreeing leaves the round unmarked.
      const has = angles.map((a) => a > 0);
      if (has.some((h) => h !== has[0])) {
        unmatched.push(`${id}: ${round.name} (ambiguous)`);
        continue;
      }
      afterGuidance(round.characteristics, { label: 'Thrust vectoring', value: has[0] });
      if (has[0]) marked++;
    }
  }
  await fs.writeFile(ammoFile, JSON.stringify(ammunition, null, 2) + '\n');
  console.log(`ground rounds with thrust vectoring: ${marked}; unmatched ${unmatched.length}`);
  console.log(unmatched.slice(0, 40).join('\n'));

  // Aircraft loadouts: every guided store in the game data (missiles and guided bombs), keyed by
  // its English name; a name the files disagree on stays unknown.
  const catalog = new Map();
  const remember = (name, has) => {
    const k = key(name);
    if (k) catalog.set(k, catalog.has(k) && catalog.get(k) !== has ? null : has);
  };
  for (const entry of ammoIndex.entries) {
    if (!['rocket', 'bomb'].includes(entry.group) || !entry.nameEn) continue;
    if (!entry.guidanceType && !/guided|missile|atgm/i.test(`${entry.type} ${entry.nameEn}`)) continue;
    remember(entry.nameEn, vectoringAngle(await doc(entry), entry.path) > 0);
  }
  for (const file of ['air-to-air-ballistics.json', 'air-to-ground-ballistics.json'])
    for (const missile of JSON.parse(await fs.readFile(`Data/${file}`, 'utf8')).missiles) {
      const name = missile.nameEn ?? missile.name;
      if (!catalog.has(key(name))) remember(name, (missile.rocket.thrustVectoringAngle ?? 0) > 0);
    }
  const loadoutFile = 'Data/aircraft-loadouts.json';
  const loadouts = JSON.parse(await fs.readFile(loadoutFile, 'utf8'));
  const exact = exactProjectiles(ammoIndex, (detailUrl) => doc({ detailUrl }));
  let air = 0;
  for (const vehicle of Object.values(loadouts.vehicles))
    for (const weapon of vehicle.weapons ?? []) {
      if (!Array.isArray(weapon.parameters) || !weapon.parameters.some((p) => p.label === 'Guidance')) continue;
      // "2 × R-73 air-to-air missiles" → "R-73 air-to-air missiles" and "R-73".
      const full = weapon.name.replace(/^\d+\s*×\s*/, '');
      const bare = full.replace(
        /\s+(?:air-to-air|air-to-ground|air-to-surface|surface-to-air|anti-ship|anti-tank|anti-radiation|guided)?\s*(?:missiles?|rockets?|bombs?)$/i,
        '',
      );
      const files = await exact(weapon);
      const own = files?.every(({ file }) => file.includes('/rocketguns/')) ? files.map(({ projectile }) => vectoringAngle(projectile, []) > 0) : null;
      const has = own ? (own.every((h) => h === own[0]) ? own[0] : null)
        : [full, full.replace(/missile$/i, 'missiles'), bare].map((n) => catalog.get(key(n))).find((h) => h != null);
      weapon.parameters = weapon.parameters.filter((p) => p.label !== 'Thrust vectoring');
      if (has == null) continue;
      afterGuidance(weapon.parameters, { label: 'Thrust vectoring', value: has });
      if (has) air++;
    }
  await fs.writeFile(loadoutFile, JSON.stringify(loadouts, null, 2) + '\n');
  console.log(`aircraft loadout missiles with thrust vectoring: ${air}`);
}
