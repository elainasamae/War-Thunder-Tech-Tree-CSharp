import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { parseCsv } from './missile-catalog.mjs';
import { groundTargetKinds, mapObjectFiles, missionObjects } from './air-map-objects.mjs';

const repo = 'gszabi99/War-Thunder-Datamine';
const missionDir = 'mis.vromfs.bin_u/gamedata/missions/cta';
const missionFile = /^(?:(?:arcade|historical|simulator)\/[^/]+\/[^/]+|enduring_confrontation\/[^/]+_i2m)\.blkx$/i;
const clean = text => text?.replace(/[\u200b-\u200d\ufeff]/g, '').trim();

async function download(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'WTWIKI-maps' }, signal: AbortSignal.timeout(45000) });
      if (!response.ok) throw Error(`HTTP ${response.status} for ${url}`);
      return await response.text();
    } catch (e) {
      if (attempt === 3) throw e;
    }
  }
}

async function pooled(items, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(6, items.length) }, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await fn(items[i]);
    }
  }));
  return results;
}

/** Read mission -> level from the pinned game files. Mission names alone are ambiguous. */
export async function airReplayCatalog(commit, cacheDir, objectDir) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Invalid map snapshot');
  const raw = `https://raw.githubusercontent.com/${repo}/${commit}/`;
  await fs.mkdir(cacheDir, { recursive: true });
  async function cached(key, load) {
    const file = path.join(cacheDir, key + '.json');
    try { return JSON.parse(await fs.readFile(file, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const value = await load();
    const temp = file + '.' + randomUUID();
    await fs.writeFile(temp, JSON.stringify(value));
    await fs.rename(temp, file);
    return value;
  }
  const entries = await cached('planes-tree-' + commit, async () => {
    const dirs = JSON.parse(await download(`https://api.github.com/repos/${repo}/contents/${missionDir}?ref=${commit}`));
    const tree = JSON.parse(await download(dirs.find(x => x.name === 'planes' && x.type === 'dir').git_url + '?recursive=1'));
    if (tree.truncated) throw Error('Incomplete air mission directory');
    return tree.tree.filter(e => e.type === 'blob' && e.path.endsWith('.blkx')).map(({path,sha}) => ({path,sha}));
  });
  const targetKinds = await cached('ground-target-kinds-v1-' + commit, async () =>
    groundTargetKinds(parseCsv(await download(raw + 'lang.vromfs.bin_u/lang/units.csv'))));
  const parts = new Map();
  function loadPart(entry) {
    if (!parts.has(entry.sha)) parts.set(entry.sha, cached('objects-v4-' + commit + '-' + entry.sha, async () => {
      const file = JSON.parse(await download(raw + missionDir + '/planes/' + entry.path));
      const level = /^levels\/([\w-]+)\.bin$/i.exec(file.mission_settings?.mission?.level)?.[1].toLowerCase() ?? null;
      return {level, ...missionObjects(file, targetKinds)};
    }));
    return parts.get(entry.sha);
  }
  const missions = await pooled(entries.filter(e => missionFile.test(e.path)), async entry => {
    const {level} = await loadPart(entry);
    return { level, id: path.posix.basename(entry.path, '.blkx').toLowerCase() };
  });
  const names = await cached('names-' + commit, async () => {
    const [header, ...rows] = parseCsv(await download(raw + 'lang.vromfs.bin_u/lang/missions_locations.csv'));
    const zh = header.indexOf('<Chinese>'), en = header.indexOf('<English>');
    if (zh < 0 || en < 0) throw Error('Missing map name columns');
    return Object.fromEntries(rows.filter(r => r[0]?.startsWith('location/')).map(r =>
      [r[0].slice(9).toLowerCase(), { zh: clean(r[zh]) || clean(r[en]), en: clean(r[en]) }]));
  });
  const levels = [...new Set(missions.map(m => m.level).filter(Boolean))].sort();
  const missionNames = await cached('mission-names-en-zh-' + commit, async () => {
    const [header,...rows] = parseCsv(await download(raw+'lang.vromfs.bin_u/lang/missions_versus.csv'));
    const en = header.indexOf('<English>'), zh = header.indexOf('<Chinese>');
    if (en < 0 || zh < 0) throw Error('Missing mission name columns');
    return Object.fromEntries(rows.map(r=>[r[0].toLowerCase(),{en:r[en],zh:clean(r[zh])}]));
  });
  const locale = new Map(Object.entries(missionNames));
  for (const [id,v] of Object.entries(names)) locale.set('location/'+id,v);
  const runwayCache = new Map();
  function loadRunway(id) {
    if (!/^[\w-]+$/.test(id)) throw Error('Invalid runway model');
    if (!runwayCache.has(id)) runwayCache.set(id,cached('runway-'+commit+'-'+id,async()=>{
      const file = JSON.parse(await download(raw+'aces.vromfs.bin_u/gamedata/objectgroups/'+id+'.blkx'));
      return [file.airfield ?? []].flat().filter(f=>f.start?.length===3 && f.end?.length===3).map(f=>[...f.start,...f.end]);
    }));
    return runwayCache.get(id);
  }
  const maps = await pooled(levels, async level => {
    const data = await cached(`level-${commit}-${level}`, async () => {
      const file = JSON.parse(await download(raw + 'aces.vromfs.bin_u/levels/' + level + '.blkx'));
      const pair = v => Array.isArray(v?.[0]) ? v.at(-1) : v;
      return { min: pair(file.mapCoord0), max: pair(file.mapCoord1), texture: file.customLevelMap?.split('*')[0] };
    });
    const bounds = [...(data.min ?? []), ...(data.max ?? [])];
    if (bounds.length !== 4 || !bounds.every(Number.isFinite) || bounds[0] >= bounds[2] || bounds[1] >= bounds[3])
      throw Error('Missing map coordinates for ' + level);
    const name = names[level] ?? names[level.replace(/^air_/, '')] ?? { zh: level, en: level };
    const map = { level, name, map: bounds, texture: data.texture, missions: missions.filter(m => m.level === level).map(m => m.id) };
    await mapObjectFiles({entries, levels: [map], loadPart, loadRunway, locale, destination: objectDir});
    return map;
  });
  return { maps, targetKinds };
}

export async function airReplayMaps(commit, cacheDir, objectDir) {
  return (await airReplayCatalog(commit, cacheDir, objectDir)).maps;
}
