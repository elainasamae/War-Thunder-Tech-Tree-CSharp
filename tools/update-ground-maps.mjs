// Builds Data/maps/ground.json from the datamine snapshot: every ground random-battle location,
// its missions (domination, conquest, battle, break…) and, per difficulty, the battle area,
// registered capture zones and team spawn regions. Coordinates are game metres
// (x east, z north) so the page can lay them over the level's tactical map when one exists.
//   node tools/update-ground-maps.mjs
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { parseCsv } from './missile-catalog.mjs';
import { resolveGroundSpawns } from './ground-map-spawns.mjs';
import { resolveGroundCaptures } from './ground-map-captures.mjs';

const snapshot = JSON.parse(await fs.readFile('Data/datamine/ammunition/index.json', 'utf8'));
const repo = 'gszabi99/War-Thunder-Datamine', commit = snapshot.commit;
const rawBase = `https://raw.githubusercontent.com/${repo}/${commit}/`;
const missionsRoot = 'mis.vromfs.bin_u/gamedata/missions/cta/tanks';
const cache = `artifacts/datamine-expanded/cache/${commit}/maps`;
// Decoded map images are looked up here (the daily update builds in a work folder without them).
const imageRoot = process.env.MAP_IMAGE_ROOT || 'Data';
await fs.mkdir(cache, { recursive: true });

async function cached(url, key, text = false) {
  const file = `${cache}/${key.replace(/[\\/:]/g, '_')}`;
  try { const s = await fs.readFile(file, 'utf8'); return text ? s : JSON.parse(s); } catch {}
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'WTWIKI-datamine' }, signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw Error(`HTTP ${response.status}: ${url}`);
      const s = await response.text();
      await fs.writeFile(file, s);
      return text ? s : JSON.parse(s);
    } catch (error) { if (attempt >= 3) throw error; }
  }
}
async function pool(items, size, task) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) { const i = next++; out[i] = await task(items[i], i); }
  }));
  return out;
}

// Locale: "poland/name" → map name, "missions/_Dom" → mode name.
const locale = new Map();
for (const file of ['missions_locations.csv', 'missions_versus.csv']) {
  const [header, ...rows] = parseCsv(await cached(`${rawBase}lang.vromfs.bin_u/lang/${file}`, file, true));
  const en = header.indexOf('<English>'), zh = header.indexOf('<Chinese>');
  for (const row of rows) {
    const id = row[0]?.replace(/^"|"$/g, '');
    if (id && !locale.has(id)) locale.set(id, { en: row[en]?.trim() ?? '', zh: row[zh]?.trim() ?? '' });
  }
}
const label = (id) => {
  const value = locale.get(id);
  // "【战区争夺】#1" → "战区争夺 #1"
  const clean = (s) => (s ?? '').replace(/[​-‍﻿]/g, '').replace(/[[【]([^\]】]*)[\]】]\s*/g, '$1 ').replace(/\s+/g, ' ').trim();
  return value ? { en: clean(value.en), zh: clean(value.zh) || clean(value.en) } : undefined;
};

const parentList = await cached(`https://api.github.com/repos/${repo}/contents/${missionsRoot.slice(0, missionsRoot.lastIndexOf('/'))}?ref=${commit}`, 'cta-list.json');
const tanksDir = parentList.find((row) => row.name === 'tanks' && row.type === 'dir');
const tree = await cached(`https://api.github.com/repos/${repo}/git/trees/${tanksDir.sha}?recursive=1`, 'tanks-tree.json');
if (tree.truncated) throw Error('Mission tree truncated');
// Mission files sit directly in each location folder; templates and sub-folders hold shared parts.
const files = tree.tree
  .filter((row) => row.type === 'blob' && /^[^/]+\/[^/]+\.blkx$/.test(row.path))
  .map((row) => row.path)
  .filter((path) => !/\/(template_|aaa_|ctf_)|_(tdm|deathmatch_ffa|cnva|cnvb|ctf|aadefa?|aadefb)\.blkx$/i.test(path));
// PvE / event modes that are not regular ground random battles.
const SKIP_MODES = /^_(ADBttl|Aslt|ctf)/i;

const DIFFICULTIES = ['arcade', 'realistic', 'simulator'];
// Variant tag carried in an area name (or by the import that brought it); untagged areas serve
// every difficulty.
function tagOf(name, fallback = 'any') {
  const n = name.toLowerCase();
  if (/_(hardcore|sb)(?=_|\d|$)/.test(n)) return 'simulator';
  if (/(^|_)(rb|realistic)(?=_|\d|$)/.test(n)) return 'realistic';
  if (/_(ab|arcade)(?=_|\d|$)/.test(n)) return 'arcade';
  return fallback;
}
const IMPORT_TAG = { arcade: 'arcade', realistic: 'realistic', hardcore: 'simulator' };
// Missions often define only some difficulties; the others play on the nearest variant.
const FALLBACK = {
  arcade: ['arcade', 'any', 'realistic', 'simulator'],
  realistic: ['realistic', 'any', 'simulator', 'arcade'],
  simulator: ['simulator', 'realistic', 'any', 'arcade'],
};
const teamOf = (name) => (/(^|_)(t1|team_?a)(_|$)/i.test(name) ? 1 : /(^|_)(t2|team_?b)(_|$)/i.test(name) ? 2 : 0);
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const length = (v) => Math.hypot(v[0], v[1], v[2]);
const NOT_GROUND = /fighter|bomber|(^|_)air|heli|plane|art_|artiller|aadef|coastal|ai_target|sound|exclude|ship|boat|_ai_|bot/i;
function kindOf(name) {
  const n = name.toLowerCase();
  if (NOT_GROUND.test(n)) return undefined;
  if (/battle_?area/.test(n)) return 'area';
  if (/spawn|resp/.test(n)) return 'spawn';
  // Rearm / repair / exit / kill zones are not capture points.
  if (!/rearm|repair|exit|kill/.test(n) && /captur|(^|_)zone\d*($|_)|capture_point/.test(n)) return 'capture';
  return undefined;
}
// Mode an area or mission belongs to: a mission file can carry another mode's briefing markers
// (Ash River's domination also holds its battle-mode spawns).
const MODE_TOKEN = /(?:^|_)(dom|conq|bttl|dbttl|bto|deepdef)(?=[ab]?(?:_|\d|$))/i;
const modeOf = (name) => MODE_TOKEN.exec(name)?.[1].toLowerCase();
function parseAreas(entries, missionMode) {
  const parts = { briefing: { area: [], capture: [], spawn: [] }, game: { area: [], capture: [], spawn: [] } };
  for (const { name, area, tag: importTag } of entries) {
    if (!Array.isArray(area?.tm)) continue;
    const briefing = name.startsWith('briefing_');
    const kind = kindOf(briefing ? name.slice(9) : name);
    if (!kind) continue;
    const [ax, , az, pos] = area.tm;
    // Gameplay spawns are sets of numbered slots; one marker per slot group is enough.
    const item = { name: briefing ? name.slice(9) : name, tag: tagOf(name, importTag), team: teamOf(name), x: round(pos[0]), z: round(pos[2]) };
    const areaMode = modeOf(item.name);
    item.foreign = !!(areaMode && missionMode && areaMode !== missionMode);
    if (kind === 'area') {
      // A box turned by 90° steps is the same box with its sides swapped; keep the angle within
      // ±45° so the grid's rows run top-down and its columns left-right like in the game.
      // A Box spans its unit cube (scale = side); a Cylinder or Sphere has unit radius (scale = radius),
      // so it spans twice its scale.
      const round_ = /^(cylinder|sphere)$/i.test(area.type ?? '') ? 2 : 1;
      let angle = (Math.atan2(ax[2], ax[0]) * 180) / Math.PI, w = length(ax) * round_, h = length(az) * round_;
      while (angle > 45) { angle -= 90; [w, h] = [h, w]; }
      while (angle <= -45) { angle += 90; [w, h] = [h, w]; }
      Object.assign(item, { w: round(w), h: round(h), angle: round(angle, 2) });
    }
    if (kind === 'capture') {
      item.r = round(length(ax));
      // Briefing markers are Points whose scale is only the icon size, not the zone radius.
      item.point = /^point$/i.test(area.type ?? '');
    }
    if (kind === 'spawn') item.angle = round((Math.atan2(ax[2], ax[0]) * 180) / Math.PI, 1);
    parts[briefing ? 'briefing' : 'game'][kind].push(item);
  }
  return parts;
}
function groupSpawns(list) {
  const groups = new Map();
  for (const s of list) {
    const key = `${s.tag}|${s.team}|${s.name.toLowerCase().replace(/_?(zone|slot)_?\d+/g, '')}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  return [...groups.values()].map((g) => ({ ...g[0], x: round(g.reduce((a, s) => a + s.x, 0) / g.length), z: round(g.reduce((a, s) => a + s.z, 0) / g.length) }));
}
function variant(parts, difficulty, conquest, battle) {
  // Candidate sets per kind, best first: briefing markers are what the game shows, gameplay areas
  // fill in what a briefing omits; areas tagged with another mode are a last resort. `rank` is how
  // far the difficulty tag is from the wanted one, so different kinds can be weighed together.
  const candidates = (kind) => {
    const sources = kind === 'spawn'
      ? [parts.briefing.spawn.some((s) => s.team) ? parts.briefing.spawn : groupSpawns(parts.game.spawn)]
      : [parts.briefing[kind], parts.game[kind]];
    const out = [];
    for (const foreign of [false, true]) {
      const order = [];
      // Capture zones prefer the briefing whenever it has any (a location template can hold every
      // conquest mission's zones); battle areas prefer an exact difficulty tag from either source.
      FALLBACK[difficulty].forEach((tag, t) => sources.forEach((list, l) => order.push({ tag, t, l })));
      if (kind === 'capture') order.sort((a, b) => a.l - b.l || a.t - b.t);
      for (const { tag, t, l } of order) {
        const items = sources[l].filter((item) => item.tag === tag && item.foreign === foreign && (kind !== 'spawn' || item.team));
        if (items.length) out.push({ items, rank: t + (foreign ? 10 : 0) });
      }
    }
    return out;
  };
  // The same spawn can be listed twice (e.g. per difficulty under slightly different names).
  const distinct = (spawns) =>
    spawns.filter((s, i) => !spawns.slice(0, i).some((o) => o.team === s.team && Math.hypot(o.x - s.x, o.z - s.z) < 30));
  const prepare = (list) => {
    let captures = [...list].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    // A Point marker takes its radius from the gameplay zone it marks.
    captures = captures.map((c) => {
      if (!c.point) return c;
      const zone = parts.game.capture
        .filter((z) => !z.point && Math.hypot(z.x - c.x, z.z - c.z) < 30)
        .sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
      // The zone also tells which team a bare marker ("zone01_Bttl") belongs to.
      return { ...c, r: zone ? zone.r : c.r, team: c.team || zone?.team || 0 };
    });
    // A marker without a zone nearby: assume the size of its siblings (or a typical 25 m).
    const sizes = captures.filter((c) => c.r >= 8).map((c) => c.r).sort((a, b) => a - b);
    const typical = sizes.length ? sizes[Math.floor(sizes.length / 2)] : 25;
    captures = captures.map((c) => (c.r < 8 ? { ...c, r: typical } : c));
    // Battle: each team defends its own zone; bare markers "zone01/02" are teams 1 and 2.
    if (battle && captures.length === 2 && captures.every((c) => !c.team)) captures = captures.map((c, i) => ({ ...c, team: i + 1 }));
    // Conquest's single zone is contested by both teams even when its name carries "t1_".
    if (conquest !== undefined) captures = captures.map((c) => ({ ...c, team: 0 }));
    // Conquest #N holds one zone, numbered N; some mission files carry all the location's zones.
    if (conquest && captures.length > 1) {
      const own = captures.filter((c) => Number(/(\d+)(?:_(?:arcade|hardcore|realistic|ab|rb|sb))?$/i.exec(c.name)?.[1]) === conquest);
      if (own.length === 1) captures = own;
    }
    return captures;
  };
  const inside = (box, p, slack) =>
    Math.abs(p.x - box.x) <= box.w / 2 * (1 + slack) + 5 && Math.abs(p.z - box.z) <= box.h / 2 * (1 + slack) + 5;
  // Several boxes can share a tag (e.g. sectors); the largest is the playable area.
  const areas = candidates('area').map((c) => ({ ...c, area: [...c.items].sort((a, b) => b.w * b.h - a.w * a.h)[0] }));
  const captureSets = candidates('capture').map((c) => ({ ...c, captures: prepare(c.items) }));
  if (!captureSets.length) captureSets.push({ rank: 0, captures: [] });
  const spawnSets = candidates('spawn').map((c) => ({ ...c, spawns: distinct(c.items) }));
  // Area and zones must agree (a mission can hold one difficulty's zones and another's area):
  // the best-ranked pair whose zones lie inside the area wins.
  const pairs = areas
    .flatMap((a, i) => captureSets.map((c, j) => ({ a, c, score: Math.max(a.rank, c.rank) * 1000 + a.rank + c.rank + (i + j) / 100 })))
    .sort((x, y) => x.score - y.score);
  // A mission without any battle area is not a regular random battle.
  if (!areas.length) return undefined;
  let chosen = pairs.find(({ a, c }) => c.captures.every((p) => inside(a.area, p, 0.02)));
  let area = chosen?.a.area, estimated = false;
  const captures = chosen ? chosen.c.captures : captureSets[0].captures;
  const fitting = (box) => spawnSets.find((s) => s.spawns.every((p) => inside(box, p, 0.25))) ?? spawnSets[0];
  let spawns = area ? fitting(area)?.spawns ?? [] : spawnSets[0]?.spawns ?? [];
  if (!area) {
    // No battle area holds this difficulty's zones: estimate one around its zones and spawns.
    const points = [...captures, ...spawns];
    if (!points.length) return undefined;
    const xs = points.map((p) => p.x), zs = points.map((p) => p.z);
    const pad = 150, side = (lo, hi) => Math.ceil((hi - lo + pad * 2) / 50) * 50;
    area = { x: round((Math.min(...xs) + Math.max(...xs)) / 2), z: round((Math.min(...zs) + Math.max(...zs)) / 2), w: side(Math.min(...xs), Math.max(...xs)), h: side(Math.min(...zs), Math.max(...zs)), angle: 0 };
    estimated = true;
  }
  let letter = 0;
  return {
    area: { x: area.x, z: area.z, w: area.w, h: area.h, angle: area.angle, ...(estimated ? { estimated: true } : {}) },
    captures: captures.map(({ x, z, r, team }) => ({ x, z, r, team, label: team ? '' : String.fromCharCode(65 + letter++) })),
    spawns: spawns.map(({ x, z, team, angle }) => ({ x, z, team, angle })),
  };
}

const known = new Set(tree.tree.filter((row) => row.type === 'blob').map((row) => row.path));
// Location templates (battle areas, spawn sets) imported by a mission, followed recursively.
async function collectAreas(data, folder, tag = 'any', seen = new Set(), flags = {}) {
  const entries = flags.importAreas === false ? [] : Object.entries(data.areas ?? {}).map(([name, area]) => ({ name, area, tag }));
  entries.documents = [{ data, tag, ...flags }];
  const imports = [data.imports?.import_record ?? []].flat();
  for (const record of imports) {
    if (!record?.file) continue;
    const path = record.file.toLowerCase().replace(/\.blk$/, '.blkx');
    const rel = path.replace(/^gamedata\/missions\/cta\/tanks\//, '');
    const tank = path.startsWith('gamedata/missions/cta/tanks/') && known.has(rel);
    const shared = /^gamedata\/missions\/templates\/[\w/.-]+\.blkx$/.test(path);
    if (!tank && !shared) continue;
    const childTag = IMPORT_TAG[record.difficulty] ?? tag;
    const childFlags = Object.fromEntries(['importAreas', 'importUnits', 'importTriggers'].map(key => [key, flags[key] !== false && record[key] !== false]));
    const key = `${path}|${childTag}|${JSON.stringify(childFlags)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const child = await cached(`${rawBase}mis.vromfs.bin_u/${path}`, tank ? `mission-${rel}` : `shared-${path}`);
    const collected = await collectAreas(child, folder, childTag, seen, childFlags);
    entries.push(...collected);
    entries.documents.push(...collected.documents);
  }
  return entries;
}

const missionFiles = new Map();
const spawnAudit = [];
const captureAudit = [];
const missions = (await pool(files, 8, async (path) => {
  const data = await cached(`${rawBase}${missionsRoot}/${path}`, `mission-${path}`);
  missionFiles.set(path.replace(/\.blkx$/, ''), data);
  const settings = data.mission_settings?.mission;
  if (!settings?.level || !settings.locName || settings.type === 'singleMission') return undefined;
  const [modeKey, mapKey] = settings.locName.split(';');
  if (!mapKey || SKIP_MODES.test(modeKey.replace(/^missions\//, ''))) return undefined;
  const folder = path.split('/')[0];
  const collected = await collectAreas(data, folder);
  const parts = parseAreas(collected, modeOf(modeKey.replace(/^missions\//, '').replace(/^_/, '')));
  // Conquest number (0 for an unnumbered conquest); undefined for other modes.
  const conquestMatch = /^_?Conq(\d?)$/i.exec(modeKey.replace(/^missions\//, ''));
  const conquest = conquestMatch ? Number(conquestMatch[1] || 0) : undefined;
  const variants = Object.fromEntries(DIFFICULTIES.map((d) => [d, variant(parts, d, conquest, /^_?Bttl\d?$/i.test(modeKey.replace(/^missions\//, '')))]).filter(([, v]) => v && (v.captures.length || v.spawns.length)));
  for (const [difficulty, result] of Object.entries(variants)) {
    const resolved = resolveGroundSpawns(collected.documents, difficulty, settings.postfix ?? modeKey.replace(/^missions\//, ''));
    spawnAudit.push({ mission: path, difficulty, complete: resolved.complete, unsupported: resolved.unsupported,
      unresolvedSpawns: resolved.unresolvedSpawns, missingMembers: resolved.missingMembers, before: result.spawns, after: resolved.spawns });
    if (resolved.complete) result.spawns = resolved.spawns;
    else if (resolved.unresolvedSpawns.length || resolved.missingMembers.length) result.spawns = [];
    // Briefing icons can be stale or refer to another mode. Only the capture zones actually
    // registered by this mission determine positions, ownership and A/B/C order.
    const captures = resolveGroundCaptures(collected.documents, difficulty, settings.postfix ?? modeKey.replace(/^missions\//, ''));
    captureAudit.push({ mission: path, difficulty, ...captures, before: result.captures });
    result.captures = captures.complete ? captures.captures : [];
  }
  if (!Object.keys(variants).length) return undefined;
  return {
    folder,
    id: path.split('/')[1].replace(/\.blkx$/, ''),
    level: settings.level.replace(/^levels\/|\.bin$/g, ''),
    mapKey,
    mode: label(modeKey) ?? { en: modeKey, zh: modeKey },
    modeKey: modeKey.replace(/^missions\//, ''),
    variants,
  };
})).filter(Boolean);

const levels = new Map();
// A key repeated in the level file becomes a list of values; the last one wins, as in the game.
const coord = (value, fallback) => (Array.isArray(value?.[0]) ? value.at(-1) : value) ?? fallback;
await pool([...new Set(missions.map((m) => m.level))], 6, async (level) => {
  const data = await cached(`${rawBase}aces.vromfs.bin_u/levels/${level}.blkx`, `level-${level}.json`).catch(() => undefined);
  if (!data) return;
  levels.set(level, {
    tankMap: [...coord(data.tankMapCoord0, [0, 0]), ...coord(data.tankMapCoord1, [4096, 4096])],
    // The whole level (its <level>_map image), where aircraft and helicopters spawn.
    fullMap: [...coord(data.mapCoord0, [-32768, -32768]), ...coord(data.mapCoord1, [32768, 32768])],
  });
});

// The level's tactical map spans tankMapCoord0..1; an image exists only where the export decoded.
function levelInfo(level) {
  const image = `maps/ground/${level}.webp`;
  const fullImage = `maps/ground/${level}-full.webp`;
  return {
    level,
    tankMap: levels.get(level)?.tankMap ?? [0, 0, 4096, 4096],
    image: existsSync(`${imageRoot}/${image}`) ? `/${image}` : null,
    fullMap: levels.get(level)?.fullMap ?? [-32768, -32768, 32768, 32768],
    fullImage: existsSync(`${imageRoot}/${fullImage}`) ? `/${fullImage}` : null,
  };
}
const byFolder = new Map();
for (const mission of missions) {
  if (!byFolder.has(mission.folder)) byFolder.set(mission.folder, []);
  byFolder.get(mission.folder).push(mission);
}
const MODE_ORDER = ['_Dom', '_Conq', '_Bttl', '_Bto', '_DBttl'];
const modeRank = (key) => { const i = MODE_ORDER.findIndex((m) => key.startsWith(m)); return i < 0 ? 99 : i; };
// Runways (t1_airfield / t2_airfield, per room rank) and helipads (t1_helipad, _farspawn) of a
// location: object groups in its airfield and helicopter spawn templates.
const RUNWAY = /(\d{4})/;
async function airBases(folder) {
  const files = tree.tree
    .filter((row) => row.type === 'blob' && row.path.startsWith(`${folder}/`) && /airfield|heli_spawn/i.test(row.path))
    .map((row) => row.path);
  const airfields = [], helipads = [];
  for (const path of files) {
    const data = await cached(`${rawBase}${missionsRoot}/${path}`, `mission-${path}`);
    const groups = [data.units?.objectGroups ?? []].flat();
    const ranks = /low_ranks?/i.test(path) ? 'low' : /mid_ranks?|high_ranks?|top/i.test(path) ? 'high' : undefined;
    for (const group of groups) {
      const match = /^t([12])_(airfield|helipad)(?:_(\w+))?$/i.exec(group?.name ?? '');
      if (!match || !Array.isArray(group.tm)) continue;
      const [ax, , , pos] = group.tm;
      const base = { team: Number(match[1]), x: round(pos[0]), z: round(pos[2]) };
      if (match[2].toLowerCase() === 'airfield') {
        const angle = round((Math.atan2(ax[2], ax[0]) * 180) / Math.PI, 1);
        // Runway length from the runway object's name (…_3000_…), else a typical 2 km.
        const length = Number(RUNWAY.exec(group.unit_class ?? '')?.[1]) || 2000;
        if (!airfields.some((a) => a.team === base.team && Math.hypot(a.x - base.x, a.z - base.z) < 50))
          airfields.push({ ...base, angle, length, ...(ranks ? { ranks } : {}) });
      } else if (!helipads.some((h) => h.team === base.team && Math.hypot(h.x - base.x, h.z - base.z) < 50))
        helipads.push({ ...base, rear: /far/i.test(match[3] ?? '') });
    }
  }
  return { airfields, helipads };
}
// Snow variants and borrowed locations (Ground Zero uses Alaska's spawns) have no air bases of
// their own: take them from the summer folder, then from folders the location's missions import.
const ownBases = new Map(await pool([...new Set(tree.tree.filter((r) => r.type === 'tree' && !r.path.includes('/')).map((r) => r.path))], 6,
  async (folder) => [folder, await airBases(folder)]));
const bases = new Map([...byFolder].map(([folder, list]) => {
  const imported = new Set();
  for (const mission of list)
    for (const record of [missionFiles.get(`${folder}/${mission.id}`)?.imports?.import_record ?? []].flat()) {
      const other = /cta\/tanks\/([^/]+)\//i.exec(record?.file ?? '')?.[1]?.toLowerCase();
      if (other && other !== folder) imported.add(other);
    }
  const order = [folder, folder.replace(/_snow$/, ''), ...imported];
  const first = (kind) => order.map((f) => ownBases.get(f)?.[kind] ?? []).find((list) => list.length) ?? [];
  return [folder, { airfields: first('airfields'), helipads: first('helipads') }];
}));
const maps = [...byFolder].map(([folder, list]) => {
  const counts = new Map();
  for (const m of list) counts.set(m.mapKey, (counts.get(m.mapKey) ?? 0) + 1);
  const mapKey = [...counts].sort((a, b) => b[1] - a[1])[0][0];
  const level = list[0].level;
  return {
    id: folder,
    name: label(mapKey) ?? { en: folder, zh: folder },
    ...levelInfo(level),
    ...bases.get(folder),
    missions: list
      .filter((m, i) => list.findIndex((o) => o.modeKey === m.modeKey && JSON.stringify(o.variants) === JSON.stringify(m.variants)) === i)
      .sort((a, b) => modeRank(a.modeKey) - modeRank(b.modeKey) || a.modeKey.localeCompare(b.modeKey, 'en', { numeric: true }) || a.id.localeCompare(b.id, 'en', { numeric: true }))
      .map(({ id, level: missionLevel, mode, modeKey, variants }) => ({ id, ...(missionLevel !== level ? levelInfo(missionLevel) : {}), mode, modeKey, variants })),
  };
}).sort((a, b) => a.name.zh.localeCompare(b.name.zh, 'zh-Hans-CN'));
// Snow versions share the summer location's name in the game; tell them apart in the list.
for (const map of maps)
  if (/snow|winter/.test(map.id) && maps.some((other) => other !== map && other.name.zh === map.name.zh))
    map.name = { en: `${map.name.en} (Winter)`, zh: `${map.name.zh}（冬季）` };

await fs.mkdir('Data/maps', { recursive: true });
await fs.mkdir('artifacts', { recursive: true });
await fs.writeFile('artifacts/ground-map-spawn-audit.json', JSON.stringify({ commit,
  resolved: spawnAudit.filter(row => row.complete).length, total: spawnAudit.length, variants: spawnAudit }, null, 2));
await fs.writeFile('artifacts/ground-map-capture-audit.json', JSON.stringify({ commit,
  resolved: captureAudit.filter(row => row.complete).length, total: captureAudit.length, variants: captureAudit }, null, 2));
const unresolvedSpawns = spawnAudit.filter(row => !row.complete);
if (unresolvedSpawns.length) throw Error(`Cannot resolve ${unresolvedSpawns.length} ground spawn variants: ${unresolvedSpawns.slice(0,8).map(row => `${row.mission}:${row.difficulty}`).join(', ')}. See artifacts/ground-map-spawn-audit.json`);
const unresolvedCaptures = captureAudit.filter(row => !row.complete);
if (unresolvedCaptures.length) throw Error(`Cannot resolve ${unresolvedCaptures.length} ground capture variants: ${unresolvedCaptures.slice(0,8).map(row => `${row.mission}:${row.difficulty}`).join(', ')}. See artifacts/ground-map-capture-audit.json`);
await fs.writeFile('Data/maps/ground.json', JSON.stringify({
  source: { repository: snapshot.repository ?? repo, commit, version: snapshot.version, sourceDate: snapshot.sourceDate },
  maps,
}));
console.log(`${maps.length} ground locations, ${missions.length} missions, ${maps.filter((m) => m.image).length} with tactical map images`);
