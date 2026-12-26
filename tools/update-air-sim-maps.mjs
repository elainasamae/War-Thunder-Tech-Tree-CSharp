// Builds Data/maps/air-sim.json from the datamine snapshot: the air simulator battle maps
// (Enduring Confrontation, missions/cta/planes/enduring_confrontation/*_i2m). Per map: the level's
// extent and its 10 × 10 map grid; per room-rank set (small / mid / high
// fields) the approximate places of the airfields a battle opens in each team's rows (see places())
// with their CCRP target points — 0 runway, 1 storage (fuel), 2 parking (hangars), 3 dwelling
// (houses), the zones of the airfield object group; and where the carriers start on the maps that
// have them.
// Coordinates are game metres (x east, z north).
//   node tools/update-air-sim-maps.mjs
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { parseCsv } from './missile-catalog.mjs';

const snapshot = JSON.parse(await fs.readFile('Data/datamine/ammunition/index.json', 'utf8'));
const repo = 'gszabi99/War-Thunder-Datamine', commit = snapshot.commit;
const rawBase = `https://raw.githubusercontent.com/${repo}/${commit}/`;
const root = 'mis.vromfs.bin_u/gamedata/missions/cta/planes/enduring_confrontation';
const cache = `artifacts/datamine-expanded/cache/${commit}/air-maps`;
// Decoded map images are looked up here (the daily update builds in a work folder without them).
const imageRoot = process.env.MAP_IMAGE_ROOT || 'Data';
await fs.mkdir(cache, { recursive: true });

async function cached(url, key, text = false) {
  const file = `${cache}/${key.replace(/[\\/:]/g, '_')}`;
  try { const s = await fs.readFile(file, 'utf8'); return text ? s : JSON.parse(s); } catch {}
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'WTWIKI-datamine' }, signal: AbortSignal.timeout(30000) });
      if (response.status === 404) return text ? '' : null;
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

const locale = new Map();
const [header, ...rows] = parseCsv(await cached(`${rawBase}lang.vromfs.bin_u/lang/missions_locations.csv`, 'missions_locations.csv', true));
const en = header.indexOf('<English>'), zh = header.indexOf('<Chinese>');
for (const row of rows) {
  const id = row[0]?.replace(/^"|"$/g, '');
  if (id && !locale.has(id)) locale.set(id, { en: row[en]?.trim() ?? '', zh: row[zh]?.trim() ?? '' });
}
const clean = (s) => (s ?? '').replace(/[​-‍﻿]/g, '').replace(/\s+/g, ' ').trim();
const label = (id) => {
  const value = locale.get(id);
  return value ? { en: clean(value.en), zh: clean(value.zh) || clean(value.en) } : undefined;
};

const planes = await cached(`https://api.github.com/repos/${repo}/contents/${root.slice(0, root.lastIndexOf('/'))}?ref=${commit}`, 'planes-list.json');
const folder = planes.find((row) => row.name === 'enduring_confrontation' && row.type === 'dir');
const tree = await cached(`https://api.github.com/repos/${repo}/git/trees/${folder.sha}?recursive=1`, 'ec-tree.json');
if (tree.truncated) throw Error('Mission tree truncated');
const paths = new Map(tree.tree.filter((row) => row.type === 'blob').map((row) => [row.path.toLowerCase(), row.path]));
const missionFiles = [...paths.values()].filter((path) => /^[^/]+_i2m\.blkx$/i.test(path));

const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
// Local point of an object or area (tm rows: x, y, z axes, position) → world x / z.
const world = (tm, [lx, ly, lz]) => ({
  x: Math.round(tm[3][0] + lx * tm[0][0] + ly * tm[1][0] + lz * tm[2][0]),
  z: Math.round(tm[3][2] + lx * tm[0][2] + ly * tm[1][2] + lz * tm[2][2]),
});
// Room ranks of an import (economic rank: BR = rank / 3 + 1).
const br = (rank) => Math.round((rank / 3 + 1) * 10) / 10;

/** The mission and every part it imports from this folder, with the rank range each import carries. */
async function parts(path) {
  const out = [];
  const visit = async (file, rankRange, depth) => {
    const data = await cached(`${rawBase}${root}/${file}`, `mission-${file}`);
    if (!data) return;
    out.push({ file, data, rankRange });
    if (depth > 6) return;
    for (const record of [data.imports?.import_record ?? []].flat()) {
      const match = /cta\/planes\/enduring_confrontation\/(.+)\.blk$/i.exec(record?.file ?? '');
      const target = match && paths.get(`${match[1].toLowerCase()}.blkx`);
      if (target && !out.some((p) => p.file === target && JSON.stringify(p.rankRange) === JSON.stringify(record.rankRange ?? rankRange)))
        await visit(target, Array.isArray(record.rankRange) ? record.rankRange : rankRange, depth + 1);
    }
  };
  await visit(path, null, 0);
  return out;
}

// Airfield object groups (gamedata/objectgroups/<class>): runway and the CCRP target zones.
const ZONES = ['airfield', 'storage', 'parking', 'dwelling'];
const groupLayouts = new Map();
async function layout(unitClass) {
  if (!groupLayouts.has(unitClass))
    groupLayouts.set(unitClass, cached(`${rawBase}aces.vromfs.bin_u/gamedata/objectgroups/${unitClass}.blkx`, `objectgroup-${unitClass}.json`).catch(() => null));
  return groupLayouts.get(unitClass);
}
const centre = (zone) => zone.start.map((v, i) => (v + zone.end[i]) / 2);
const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;

// A team's airfield rows: 01 far (along its own edge of the map), 02 middle, 03 near the front.
const ROWS = { far: 1, mid: 2, near: 3 };
// ft_fields_template's own numbers, for a rank set whose file sets none.
const DEFAULT_COUNTS = { far: 3, mid: 3, near: 3 };

/** Airfields the game opens per team and row in one rank set (ft_tN_max_<row>_airfields_count). */
function rowCounts(data) {
  const counts = { 1: {}, 2: {} };
  const walk = (value) => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== 'object') return;
    if (typeof value.value === 'number')
      for (const name of [value.var].flat()) {
        const match = /^ft_t([12])_max_(far|mid|near)_airfields_count$/.exec(name ?? '');
        if (match) counts[match[1]][match[2]] = value.value;
      }
    Object.values(value).forEach(walk);
  };
  walk(data.triggers);
  return counts;
}

/**
 * A battle opens `count` airfields of a row, at random among the row's candidate slots. The page shows
 * `count` approximate places in one line: the slots split into that many groups along the row, each
 * group's centre on the row's mean line. The CCRP points are those of the group's slot nearest that
 * centre, moved with it.
 */
function places(row, count, tier) {
  if (!row.length || count <= 0) return [];
  const spread = (key) => Math.max(...row.map((a) => a[key])) - Math.min(...row.map((a) => a[key]));
  const horizontal = spread('x') >= spread('z');
  const along = (a) => (horizontal ? a.x : a.z);
  const across = mean(row.map((a) => (horizontal ? a.z : a.x)));
  const sorted = [...row].sort((a, b) => along(a) - along(b));
  // Contiguous groups with the least spread around their centres.
  const cost = (group) => { const m = mean(group.map(along)); return group.reduce((sum, a) => sum + (along(a) - m) ** 2, 0); };
  const split = (items, k) => {
    if (k === 1) return { total: cost(items), groups: [items] };
    let best = { total: Infinity, groups: [] };
    for (let i = 1; i <= items.length - k + 1; i++) {
      const rest = split(items.slice(i), k - 1);
      const total = cost(items.slice(0, i)) + rest.total;
      if (total < best.total) best = { total, groups: [items.slice(0, i), ...rest.groups] };
    }
    return best;
  };
  return split(sorted, Math.min(count, sorted.length)).groups.map((group, i) => {
    const middle = mean(group.map(along));
    const nearest = group.reduce((a, b) => (Math.abs(along(b) - middle) < Math.abs(along(a) - middle) ? b : a));
    const x = Math.round(horizontal ? middle : across), z = Math.round(horizontal ? across : middle);
    const move = (p) => ({ ...p, x: Math.round(p.x + x - nearest.x), z: Math.round(p.z + z - nearest.z) });
    const set = nearest.sets[tier] ?? Object.values(nearest.sets)[0];
    return {
      tier,
      team: nearest.team,
      row: nearest.line,
      n: i + 1,
      x,
      z,
      candidates: group.length,
      ...(set.runway ? { runway: set.runway.map(move), width: set.width } : {}),
      points: set.points.map(move),
    };
  });
}

const maps = (await pool(missionFiles, 4, async (path) => {
  const id = path.replace(/_i2m\.blkx$/i, '').toLowerCase();
  const list = await parts(path);
  const mission = list[0].data.mission_settings?.mission ?? {};
  const level = /levels\/([^/.]+)\.bin/i.exec(mission.level ?? '')?.[1];
  if (!level) return undefined;
  const locKey = String(mission.locName ?? '').split(';').find((k) => k && !k.startsWith('missions/'));
  const levelData = await cached(`${rawBase}aces.vromfs.bin_u/levels/${level}.blkx`, `level-${level}.json`).catch(() => null);
  const pair = (value, fallback) => (Array.isArray(value?.[0]) ? value.at(-1) : value) ?? fallback;
  const [x0, z0] = pair(levelData?.mapCoord0, [-65536, -65536]);
  const [x1, z1] = pair(levelData?.mapCoord1, [65536, 65536]);
  // The game shows air simulator maps with a 10 × 10 grid over the whole level (A–J top-down,
  // 1–10 left to right), whatever the level's own gridSteps (Sinai's are its tank grid's).
  const grid = { x: x0, z: z1, step: [(x1 - x0) / 10, (z1 - z0) / 10], cols: 10, rows: 10 };

  const tiers = new Map();
  const airfields = new Map();
  // Carriers (some sea maps): where they start; they sail on during the battle.
  const carriers = new Map();
  for (const { data, rankRange } of list) {
    for (const [name, area] of Object.entries(data.areas ?? {})) {
      const carrier = /^cr_t([12])_carrier_spawn_point_(\d+)$/i.exec(name);
      if (!carrier || !Array.isArray(area?.tm)) continue;
      const [heading, , , pos] = area.tm;
      carriers.set(`${carrier[1]}|${carrier[2]}`, {
        team: Number(carrier[1]),
        n: Number(carrier[2]),
        x: Math.round(pos[0]),
        z: Math.round(pos[2]),
        // Course in degrees, counter-clockwise from east (the area's x axis).
        heading: Math.round((Math.atan2(heading[2], heading[0]) * 180) / Math.PI),
      });
    }
    const tier = rankRange ? `${rankRange[0]}-${rankRange[1]}` : 'all';
    if (rankRange) {
      const entry = tiers.get(tier) ?? { id: tier, min: br(rankRange[0]), max: rankRange[1] >= 39 ? null : br(rankRange[1]), counts: { 1: {}, 2: {} } };
      const found = rowCounts(data);
      for (const team of [1, 2]) Object.assign(entry.counts[team], found[team]);
      tiers.set(tier, entry);
    }
    for (const group of [data.units?.objectGroups ?? []].flat()) {
      if (!Array.isArray(group?.tm)) continue;
      const field = /^ft_t([12])_airfield_(\d+)_(\d+)$/i.exec(group.name ?? '');
      if (field) {
        const key = `${field[1]}|${field[2]}|${field[3]}`;
        const entry = airfields.get(key) ?? { team: Number(field[1]), line: Number(field[2]), slot: Number(field[3]), x: round(group.tm[3][0]), z: round(group.tm[3][2]), sets: {} };
        const shape = await layout(group.unit_class);
        const runway = shape?.airfield;
        entry.sets[tier] = {
          ...(runway?.start && runway?.end
            ? { runway: [world(group.tm, runway.start), world(group.tm, runway.end)], width: runway.width ?? 100 }
            : {}),
          // CCRP target points in the game's order: 0 runway, 1 storage, 2 parking, 3 dwelling.
          points: ZONES.flatMap((zone, n) => (shape?.[zone]?.start && shape?.[zone]?.end ? [{ n, ...world(group.tm, centre(shape[zone])) }] : [])),
        };
        airfields.set(key, entry);
      }
    }
  }
  // Per rank set and team: how many airfields each row opens ({ far, mid, near }).
  const rankSets = [...tiers.values()].sort((a, b) => a.min - b.min).map((t) => ({
    ...t,
    counts: Object.fromEntries([1, 2].map((team) => [team, { ...DEFAULT_COUNTS, ...t.counts[team] }])),
  }));
  const image = `maps/air/${level}.webp`;
  return {
    id,
    mission: path.replace(/\.blkx$/i, ''),
    name: label(locKey) ?? label(`${level}/name`) ?? { en: id, zh: id },
    level,
    map: [x0, z0, x1, z1],
    image: existsSync(`${imageRoot}/${image}`) ? `/${image}` : null,
    grid,
    tiers: rankSets.map(({ id, min, max, counts }) => ({ id, min, max, counts })),
    airfields: rankSets.flatMap(({ id, counts }) =>
      [1, 2].flatMap((team) => Object.entries(ROWS).flatMap(([row, line]) =>
        places([...airfields.values()].filter((a) => a.team === team && a.line === line && a.sets[id]), counts[team][row] ?? 0, id)))),
    // A team has one carrier, starting at one of its start points: shown once, at their middle.
    carriers: [1, 2].flatMap((team) => {
      const starts = [...carriers.values()].filter((c) => c.team === team);
      if (!starts.length) return [];
      return [{
        team,
        x: Math.round(mean(starts.map((c) => c.x))),
        z: Math.round(mean(starts.map((c) => c.z))),
        heading: starts[0].heading,
        candidates: starts.length,
      }];
    }),
  };
})).filter(Boolean).sort((a, b) => a.name.zh.localeCompare(b.name.zh, 'zh-Hans-CN'));

// Two missions can share a location name (Zhengzhou and its 1946 version, zhengzhou_46): the
// one with a year suffix says so.
const shared = maps.filter((map) => maps.some((other) => other !== map && other.name.zh === map.name.zh));
for (const map of shared) {
  const year = /_(\d{2})$/.exec(map.id)?.[1];
  if (year) map.name = { en: `${map.name.en} (19${year})`, zh: `${map.name.zh}（19${year} 年）` };
}

await fs.mkdir('Data/maps', { recursive: true });
// Airfield module HP by the room's balance level (economic rank), from the shared airfield template:
// the runway (module "airfield", ft_airfield_module_spawn_hp) and storage / parking / dwelling
// (ft_airfield_module_hp, also the HP of the bombing zone an airfield gets once detected), and what a
// damaged airfield restores to each module per step (ft_damage_restore_base_hp). No map overrides them.
const template = await cached(`${rawBase}mis.vromfs.bin_u/gamedata/missions/templates/enduring_confrontation/ft_fields_template.blkx`, 'ft_fields_template.json');
const airfieldHp = [];
const findTriggers = (value, out = []) => {
  for (const [name, trigger] of Object.entries(value ?? {})) {
    if (!trigger || typeof trigger !== 'object' || Array.isArray(trigger)) continue;
    if (trigger.actions) out.push([name, trigger]);
    else findTriggers(trigger, out);
  }
  return out;
};
for (const [name, trigger] of findTriggers(template?.triggers)) {
  const range = /^ft_matching_(\d+)_(\d+)_check$/.exec(name);
  if (!range) continue;
  const values = Object.fromEntries([trigger.actions.varSetReal ?? []].flat().flatMap((v) => [v.var].flat().map((name) => [name, v.value])));
  if (!values.ft_airfield_module_hp) continue;
  const [minRank, maxRank] = [Number(range[1]), Number(range[2])];
  airfieldHp.push({
    minBr: br(minRank),
    maxBr: maxRank >= 39 ? null : br(maxRank),
    runway: values.ft_airfield_module_spawn_hp,
    module: values.ft_airfield_module_hp,
    restore: values.ft_damage_restore_base_hp ?? null,
  });
}
airfieldHp.sort((a, b) => a.minBr - b.minBr);

/** The game's highest battle rating: economicRankMax, the first value of the 36 MB wpcost.blkx (only its start is read). */
async function maximumBattleRating() {
  const file = `${cache}/economic-rank-max`;
  let rank = Number(await fs.readFile(file, 'utf8').catch(() => 0));
  for (let attempt = 0; !rank; attempt++) {
    try {
      const response = await fetch(`${rawBase}char.vromfs.bin_u/config/wpcost.blkx`, { headers: { 'User-Agent': 'WTWIKI-datamine', Range: 'bytes=0-4095', 'Accept-Encoding': 'identity' }, signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw Error(`HTTP ${response.status}: wpcost.blkx`);
      let start = '';
      for await (const chunk of response.body) { start += Buffer.from(chunk).toString('latin1'); if (start.length >= 4096) break; }
      rank = Number(/"economicRankMax":\s*(\d+)/.exec(start.slice(0, 4096))?.[1]);
      if (!(rank >= 30 && rank < 100)) throw Error('wpcost.blkx: economicRankMax is not at its start');
      await fs.writeFile(file, String(rank));
    } catch (error) { rank = 0; if (attempt >= 3) throw error; }
  }
  return br(rank);
}

await fs.writeFile('Data/maps/air-sim.json', JSON.stringify({
  source: { repository: snapshot.repository ?? repo, commit, version: snapshot.version, sourceDate: snapshot.sourceDate },
  maxBr: await maximumBattleRating(),
  airfieldHp,
  maps,
}));
console.log(`${maps.length} air simulator maps, ${maps.reduce((n, m) => n + m.airfields.length, 0)} airfields, ${maps.filter((m) => m.image).length} with map images`);
