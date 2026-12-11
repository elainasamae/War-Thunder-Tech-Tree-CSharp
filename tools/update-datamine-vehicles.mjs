import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { weaponLocales } from './missile-catalog.mjs';
import { eraModules, eraMaterialIds } from './datamine-vehicles.mjs';

const snapshot = JSON.parse(await fs.readFile('Data/datamine/ammunition/index.json', 'utf8'));
const repo = 'gszabi99/War-Thunder-Datamine', commit = snapshot.commit;
const rawBase = `https://raw.githubusercontent.com/${repo}/${commit}/`;
const base = 'aces.vromfs.bin_u/gamedata';
const cache = `artifacts/datamine-expanded/cache/${commit}`;
await fs.mkdir(cache, { recursive: true });
for (const kind of ['vehicles', 'era']) await fs.mkdir(`Data/datamine/${kind}/${commit}`, { recursive: true });
async function cached(url, key, text = false) {
  const file = `${cache}/${key}`;
  try { const s = await fs.readFile(file, 'utf8'); return text ? s : JSON.parse(s); } catch {}
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'WTWIKI-datamine' }, signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw Error(`HTTP ${response.status}: ${url}`);
      const s = await response.text(), data = text ? s : JSON.parse(s);
      await fs.writeFile(file, text ? s : JSON.stringify(data)); return data;
    } catch (error) { if (attempt >= 3) throw error; }
  }
}
const locales = weaponLocales(await cached(rawBase + 'lang.vromfs.bin_u/lang/units.csv', 'units.csv', true));
const names = id => locales.get(`${id}_shop`) ?? locales.get(id) ?? locales.get(`${id}_0`) ?? {};
const meta = { repository: snapshot.repository, commit, version: snapshot.version, sourceDate: snapshot.sourceDate, fetchedAt: new Date().toISOString() };
async function tree(path, key) {
  const parent = path.slice(0, path.lastIndexOf('/')), name = path.split('/').at(-1);
  const list = await cached(`https://api.github.com/repos/${repo}/contents/${parent}?ref=${commit}`, `parent-${key}.json`);
  const dir = list.find(row => row.name === name && row.type === 'dir');
  if (!dir) throw Error(`Missing source directory: ${path}`);
  const data = await cached(`https://api.github.com/repos/${repo}/git/trees/${dir.sha}?recursive=1`, `tree-${key}.json`);
  if (data.truncated || !Array.isArray(data.tree)) throw Error(`Source directory truncated: ${path}`);
  return data.tree.filter(row => row.type === 'blob' && row.path.endsWith('.blkx')).map(row => ({ ...row, file: `${path}/${row.path}` }));
}
const [ground, aircraft, naval] = await Promise.all([
  tree(`${base}/units/tankmodels`, 'ground'), tree(`${base}/flightmodels`, 'aircraft'), tree(`${base}/units/ships`, 'naval'),
]);
const armorFile = `${base}/damage_model/armor_classes.blkx`;
const armor = await cached(rawBase + armorFile, 'armor.json');
const armorIds = eraMaterialIds(armor), armorSet = new Set(armorIds);
const hash = file => createHash('sha256').update(file).digest('hex').slice(0, 24);
const source = file => `https://github.com/${repo}/blob/${commit}/${file}`;
const armorKey = hash(armorFile), armorUrl = `/datamine/era/${commit}/${armorKey}.json`;
await fs.writeFile('Data' + armorUrl, JSON.stringify(armor));
const era = armorIds.map(id => ({ id: `material-${id}`, name: id, nameEn: id, weapon: '爆反材质预设', file: armorFile, path: [id],
  group: 'material', type: id, armorClass: id, genericQuality: armor[id].genericArmorQuality,
  cumulativeQuality: armor[id].cumulativeArmorQuality, tandemQuality: armor[id].tandemPrechargeArmorQuality,
  cumulativeDamage: armor[id].cumulativeDamageMult, detailUrl: armorUrl, source: source(armorFile) }));
const vehicles = [], excluded = [];
const files = [...ground.filter(f => !f.path.includes('/')).map(f => ({...f, group: 'ground'})),
  ...aircraft.filter(f => !f.path.includes('/')).map(f => ({...f, group: 'aircraft'})),
  ...naval.filter(f => !f.path.includes('/')).map(f => ({...f, group: 'naval'}))];
const aircraftPaths = new Map(aircraft.map(f => [f.file.toLowerCase(), f.file]));
let cursor = 0, done = 0;
await Promise.all(Array.from({length: 16}, async () => {
  while (cursor < files.length) {
    const f = files[cursor++], key = hash(f.file), id = f.path.replace(/\.blkx$/, '');
    const doc = await cached(rawBase + f.file, `${key}.json`);
    if (!doc.model || (!doc.DamageParts && !doc.VehiclePhys && !doc.ShipPhys && !doc.fmFile)) { excluded.push(f.file); continue; }
    const locale = names(id), name = locale.zh || locale.en || id;
    const detailUrl = `/datamine/vehicles/${commit}/${key}.json`;
    await fs.writeFile('Data' + detailUrl, JSON.stringify(doc));
    const entry = { id, name, nameEn: locale.en || id, weapon: id, file: f.file, path: [], group: f.group,
      type: typeof doc.type === 'string' ? doc.type : f.group, detailUrl, source: source(f.file), related: [],
      emptyMass: doc.VehiclePhys?.Mass?.Empty ?? doc.ShipPhys?.mass?.Empty,
      enginePower: doc.VehiclePhys?.engine?.horsePowers };
    // Aircraft physics live in a separate FM file. Keep both files and their original units.
    if (typeof doc.fmFile === 'string') {
      const fmPath = doc.fmFile.replace(/^\//, '').replace(/\.blk$/, '.blkx');
      const requested = `${base}/flightmodels/${fmPath.endsWith('.blkx') ? fmPath : fmPath + '.blkx'}`;
      const fmFile = aircraftPaths.get(requested.toLowerCase());
      if (!fmFile) entry.missingRelated = [requested];
      else {
      const fmKey = hash(fmFile), fm = await cached(rawBase + fmFile, `${fmKey}.json`);
      const fmUrl = `/datamine/vehicles/${commit}/${fmKey}.json`;
      await fs.writeFile('Data' + fmUrl, JSON.stringify(fm));
      entry.related.push({ name: '飞行模型', file: fmFile, detailUrl: fmUrl, path: [], source: source(fmFile) });
      entry.emptyMass = fm.Mass?.EmptyMass;
      }
    }
    vehicles.push(entry);
    if (f.group === 'ground') for (const [i, block] of eraModules(doc, armorSet).entries()) {
      era.push({ id: `${key}-${i}`, name: `${name} · ${block.path.slice(1).join('.')}`, nameEn: `${locale.en || id} ${block.path.join('.')}`,
        weapon: name, vehicleId: id, file: f.file, path: block.path, group: 'module', type: block.raw.armorClass,
        armorClass: block.raw.armorClass, kineticProtection: block.raw.kineticProtectionEquivalent,
        cumulativeProtection: block.raw.cumulativeProtectionEquivalent, armorThickness: block.raw.armorThickness,
        hp: block.raw.hp, detailUrl, source: source(f.file), materialId: `material-${block.raw.armorClass}` });
    }
    done++; if (done % 250 === 0) console.log(`已处理 ${done}/${files.length} 个载具配置`);
  }
}));
vehicles.sort((a,b) => a.name.localeCompare(b.name, 'zh-CN') || a.id.localeCompare(b.id));
era.sort((a,b) => a.name.localeCompare(b.name, 'zh-CN') || a.id.localeCompare(b.id));
// Publish indexes only when every requested file and referenced FM passed validation.
for (const [kind, entries, fileCount] of [['vehicles', vehicles, vehicles.length], ['era', era, new Set(era.map(e=>e.file)).size]]) {
  const dest = `Data/datamine/${kind}/index.json`;
  await fs.writeFile(dest + '.tmp', JSON.stringify({...meta, fileCount, excludedFiles: kind === 'vehicles' ? excluded.sort() : [], entries}));
  await fs.rename(dest + '.tmp', dest);
}
console.log(JSON.stringify({vehicles: vehicles.length, era: era.length, materials: armorIds.length, excluded: excluded.length, commit}));
