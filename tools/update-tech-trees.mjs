// Keeps the tech trees (Data/<country>-<type>.json, first built from the War Thunder Wiki) in step
// with the game files of a datamine snapshot, so changes appear without waiting for the wiki:
//   - vehicles the game's tree shows (char.vromfs.bin_u/config/shop.blkx) that a tree lacks are added;
//   - every vehicle's place (section, column, rank, row, folder) and the vehicle that opens it follow the
//     game's tree, laid out the way the client does it (scripts/shop/shoptree.nut), also when the game moves it;
//   - battle ratings, research and purchase costs and the kind (premium, squadron, special) come from wpcost.blkx;
//     vehicles nobody can research any more (shown only once bought or researched) carry no price;
//   - English and Chinese names of vehicles and folders come from units.csv, the number of vehicles that
//     opens the next rank from rank.blkx.
// Of the vehicles the game only shows once bought (showOnlyWhenBought), only event rewards and gifts
// are added (the wiki lists them as premium vehicles); test units and race copies are not. Nothing
// is removed: vehicles the game's tree no longer has stay and are reported ("not in the game's tree").
// Runs in the nightly datamine update (datamine-auto-update.mjs, SITE_DATA) and by hand:
//   node tools/update-tech-trees.mjs        (snapshot: DATAMINE_COMMIT, else Data/datamine/vehicles)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseCsv } from './missile-catalog.mjs';
import { dynamicBattleRating } from './dynamic-battle-ratings.mjs';

const REPO = 'https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine';
/** Branches of shop.blkx and the tree files they belong to. */
export const BRANCHES = { army: 'ground', aviation: 'aviation', helicopters: 'helicopter', ships: 'ship', boats: 'boat' };
const COUNTRIES = ['usa', 'germany', 'ussr', 'britain', 'japan', 'china', 'italy', 'france', 'sweden', 'israel'];
const FLEETS = ['usa', 'germany', 'ussr', 'britain', 'japan', 'italy', 'france'];
/** Every tree file, for the nightly job's list of outputs. */
export const TREE_FILES = COUNTRIES.flatMap((code) =>
  ['ground', 'aviation', 'helicopter', ...(FLEETS.includes(code) ? ['ship', 'boat'] : [])].map((type) => `${code}-${type}.json`),
);
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** Battle rating from an economic rank (BR = 1.0 + rank / 3), as the wiki shows it. */
const battleRating = (rank) => (typeof rank === 'number' ? (1 + rank / 3).toFixed(1) : null);
const format = (n) => n.toLocaleString('en-US');
const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Names of rank.blkx for the branches: needBuyToOpenNextInEraTank5. */
const ERAS = { ground: 'Tank', aviation: 'Aircraft', helicopter: 'Helicopter', ship: 'Ship', boat: 'Boat' };
/** Vehicles the wiki's trees show although the game files mark them neither as event rewards nor as gifts (WW1 event aircraft, a Twitch drop). */
const WIKI_LISTED = new Set(['fokker_d7', 'spad_13', 'f2a-1_nvidia']);
const list = (value) => (value == null ? [] : [].concat(value));
const han = /\p{Script=Han}/u;

/**
 * The game's tree of one country branch: per column (a shop "range") its cells in order, each a
 * vehicle or a folder of vehicles, with the vehicles' shop fields (rank, reqAir, rankPosXY…).
 */
export function shopColumns(branch) {
  const ranges = Array.isArray(branch.range) ? branch.range : [branch.range];
  return ranges.map((range) =>
    Object.entries(range ?? {})
      .filter(([, v]) => isObject(v))
      .map(([id, v]) => ({
        id,
        folder: !('rank' in v),
        reqAir: v.reqAir,
        rankPosXY: v.rankPosXY,
        units: 'rank' in v ? [{ ...v, id }] : Object.entries(v).filter(([, u]) => isObject(u) && 'rank' in u).map(([uid, u]) => ({ ...u, id: uid })),
      }))
      .filter((cell) => cell.units.length),
  );
}

/**
 * Where the client draws the vehicles `has` knows (scripts/shop/shoptree.nut): each range is a column, its cells
 * are the rows of their rank; helicopters state column and row themselves (rankPosXY). The columns from the
 * first of premium, gift and squadron vehicles on are the premium section. Columns nobody is in are left out.
 * The launcher of a surface-to-air system (slaveUnit) shares the card of its radar vehicle.
 * Returns id in lower case → { section, column, row, rank, folder, position, requirement }.
 */
export function gameLayout(columns, has, cost) {
  const key = (id) => id.toLowerCase();
  const launchers = new Set(columns.flat().flatMap((cell) => cell.units).flatMap((unit) => list(unit.slaveUnit)).map(key));
  const shown = columns
    .map((cells) => cells.map((cell, index) => ({ ...cell, cells, index, units: cell.units.filter((u) => has(u.id) && !launchers.has(key(u.id))) })).filter((cell) => cell.units.length))
    .filter((cells) => cells.length);
  const position = (cell) => cell.units[0].rankPosXY ?? cell.rankPosXY;
  const explicit = shown.some((cells) => cells.some(position));
  const columnOf = (cell, index) => (explicit ? (position(cell)?.[0] ?? 1) - 1 : index);
  const used = [...new Set(shown.flatMap((cells, i) => cells.map((cell) => columnOf(cell, i))))];
  const unitsAt = (x) => shown.flatMap((cells, i) => cells.filter((cell) => columnOf(cell, i) === x)).flatMap((cell) => cell.units).map(({ id }) => cost(id)).filter(Boolean);
  const special = (c) => !!(c.costGold || c.gift || c.event || c.researchType === 'clanVehicle');
  const premium = Math.min(Infinity, ...used.filter((x) => unitsAt(x).some(special) && unitsAt(x).every((c) => special(c) || unavailable(c))));

  const folders = new Map(columns.flat().filter((cell) => cell.folder).map((cell) => [key(cell.id), cell]));
  /** What opens a vehicle: a vehicle, or a folder with several of them. */
  const opener = (cell, unit) => {
    if (unit.showOnlyWhenResearch) return null;
    const raw = cell.cells[cell.index], at = raw.units.findIndex((u) => u.id === unit.id);
    const id = unit.reqAir ?? (at > 0 ? raw.units[at - 1].id : raw.reqAir ?? cell.cells[cell.index - 1]?.id);
    if (!id) return null;
    if (has(id)) return id;
    const members = folders.get(key(id))?.units.filter((u) => has(u.id)) ?? [];
    return members.length > 1 ? id : members[0]?.id ?? null;
  };
  const layout = new Map();
  shown.forEach((cells, i) => {
    const rows = {};
    for (const cell of cells) {
      const { rank } = cell.units[0], at = columnOf(cell, i);
      rows[rank] = (rows[rank] ?? 0) + 1;
      const place = {
        section: at >= premium ? 'premium' : 'researchable',
        column: 1 + used.filter((x) => x < at && x >= premium === at >= premium).length,
        row: explicit ? (position(cell)?.[1] ?? 1) : rows[rank],
        rank,
      };
      cell.units.forEach((unit, index) => {
        const slaves = list(unit.slaveUnit).filter(has);
        const folder = cell.folder && cell.units.length > 1 ? cell.id : slaves.length ? unit.id : null;
        layout.set(key(unit.id), { ...place, folder, position: folder && (slaves.length ? 1 : index + 1), requirement: opener(cell, unit) });
        slaves.forEach((id, n) => layout.set(key(id), { ...place, folder, position: n + 2, requirement: null, launcher: true }));
      });
    }
  });
  return layout;
}

// Gift vehicles can have a nominal GE value even when they are only sold in a pack.
export function premiumPrice(cost) {
  const direct = !cost.gift && !cost.showOnlyWhenBought && Number.isFinite(cost.costGold) && cost.costGold > 0;
  return { purchase_sl: null, purchase_display: null, purchase_ge: direct ? cost.costGold : null };
}

/** Shown only to players who have it already: bought, or being researched when the game took it out of research. */
const unavailable = (cost) => !!(cost.showOnlyWhenBought || cost.showOnlyWhenResearch);

/**
 * Costs, battle ratings and kind of a vehicle from its wpcost entry, in the tree file's fields. The files still state
 * research costs for vehicles nobody can research (A7V, R2Y2): those are special vehicles without a price, wherever the
 * game draws them. `launcher`: comes with the radar vehicle of its system, which has the price of both.
 */
export function economy(cost, section, launcher = false) {
  const squadron = cost.researchType === 'clanVehicle';
  const kind = launcher || (section !== 'premium' && !unavailable(cost)) ? null : squadron ? 'squadron' : cost.costGold ? 'premium' : 'special';
  const researchable = section === 'researchable' && !kind && !launcher;
  const research = researchable ? (cost.reqExp ?? 0) : 0;
  const purchase = researchable || kind === 'squadron' ? (cost.value ?? 0) : null;
  const dynamic = dynamicBattleRating(cost);
  return {
    premium_kind: kind,
    research_rp: research,
    ...(kind === 'squadron' ? { squadron_research_rp: cost.reqExp ?? 0 } : {}),
    research_display: researchable ? (research ? format(research) : 'Free') : '0',
    purchase_sl: purchase,
    purchase_display: purchase == null ? null : purchase ? format(purchase) : 'Free',
    ...(kind === 'premium' ? premiumPrice(cost) : {}),
    ...(dynamic ? { dynamic_battle_rating: dynamic } : {}),
    battle_rating_ab: battleRating(cost.economicRankArcade),
    battle_rating_rb: battleRating(cost.economicRankHistorical),
    battle_rating_sb: battleRating(cost.economicRankSimulation),
    fetch_status: researchable ? 'OK' : 'Non-researchable vehicle; stored as 0',
  };
}

/**
 * Brings one tree file's data up to the game's tree, prices and battle ratings. Returns what changed: the ids of the
 * vehicles added, moved to another rank, placed or opened differently in their rank (`relaid`), and those the game's
 * tree does not have (`gone`: kept, below the others of their column); and how many got new battle ratings or costs.
 */
export function syncTree(tree, branch, costs, names, version) {
  const cost = (id) => costs.get(id.toLowerCase());
  const vehicles = tree.vehicles;
  const groups = (tree.groups ??= {});
  const byId = new Map(vehicles.map((v) => [v.unit_id.toLowerCase(), v]));
  const has = (id) => byId.has(id.toLowerCase());
  const columns = shopColumns(branch);
  const units = columns.flat().flatMap((cell) => cell.units);
  const masters = new Map(units.flatMap((unit) => list(unit.slaveUnit).map((id) => [id.toLowerCase(), unit.id])));
  const added = [], moved = [], relaid = [];
  let ratings = 0, prices = 0;

  for (const unit of units) {
    const id = unit.id.toLowerCase();
    if (byId.has(id) || !cost(id)) continue;
    if (masters.has(id) ? !cost(masters.get(id)) : unit.showOnlyWhenBought && !isReward(unit) && !WIKI_LISTED.has(id)) continue;
    const vehicle = {
      rank: null, rank_number: null, tree_section: null, tree_row: null, tree_column: null,
      group_id: null, group_name: null, group_image_url: null, group_position: null,
      unit_id: unit.id,
      vehicle: englishName(unit.id, names) ?? unit.id,
      requirement_id: null, requirement_name: null,
      image_url: `https://static.encyclopedia.warthunder.com/slots/${unit.id}.png`,
      url: `https://wiki.warthunder.com/unit/${unit.id}`,
      tree_order: 0,
      added_from_game: version,
    };
    vehicles.push(vehicle);
    byId.set(id, vehicle);
    added.push(unit.id);
  }

  const isNew = new Set(added.map((id) => id.toLowerCase()));
  const layout = gameLayout(columns, has, cost);
  const groupId = (id) => Object.keys(groups).find((known) => known.toLowerCase() === id.toLowerCase()) ?? id;
  for (const v of vehicles) {
    const id = v.unit_id.toLowerCase(), place = layout.get(id);
    if (!place) continue;
    const folder = place.folder && groupId(place.folder);
    if (folder && !groups[folder]) groups[folder] = { name: null, image_url: `https://static.encyclopedia.warthunder.com/slots/${folder}.png` };
    const requirement = place.requirement && (byId.get(place.requirement.toLowerCase())?.unit_id ?? groupId(place.requirement));
    const same = v.tree_section === place.section && v.tree_column === place.column && (v.group_id ?? null) === folder && (v.requirement_id ?? null) === requirement;
    if (!isNew.has(id)) {
      if (v.rank_number !== place.rank) moved.push(v.unit_id);
      else if (!same) relaid.push(v.unit_id);
    }
    Object.assign(v, {
      rank: ROMAN[place.rank], rank_number: place.rank, tree_section: place.section, tree_row: place.row, tree_column: place.column,
      group_id: folder, group_image_url: folder && groups[folder].image_url, group_position: place.position, requirement_id: requirement,
    });
  }
  // Vehicles the game's tree no longer has: below the others of their column.
  const gone = vehicles.filter((v) => !layout.has(v.unit_id.toLowerCase())), placed = vehicles.filter((v) => !gone.includes(v));
  for (const v of gone.toSorted((a, b) => a.tree_row - b.tree_row)) {
    v.tree_row = 1 + Math.max(0, ...placed.filter((o) => o.tree_section === v.tree_section && o.tree_column === v.tree_column && o.rank_number === v.rank_number).map((o) => o.tree_row));
    placed.push(v);
  }
  for (const id of Object.keys(groups)) if (!vehicles.some((v) => v.group_id === id)) delete groups[id];
  // The wiki's reading order: rank, researchable before premium, row by row, folders from the top.
  const rankOf = (v) => [v.rank_number, v.tree_section === 'premium' ? 1 : 0, v.tree_row, v.tree_column, v.group_position ?? 0];
  vehicles.sort((a, b) => { const x = rankOf(a), y = rankOf(b), i = x.findIndex((n, at) => n !== y[at]); return i < 0 ? a.tree_order - b.tree_order : x[i] - y[i]; });
  vehicles.forEach((v, i) => (v.tree_order = i + 1));

  // Battle ratings, costs and kinds.
  const gameFirst = process.env.GAME_FIRST === '1';
  for (const v of vehicles) {
    const id = v.unit_id.toLowerCase(), c = cost(id);
    if (!c) continue;
    const launcher = !!layout.get(id)?.launcher, e = economy(c, v.tree_section, launcher);
    // Naval battles have arcade and realistic modes only (wpcost still lists a simulator rank).
    if (tree.vehicle_type === 'ship' || tree.vehicle_type === 'boat') v.battle_rating_sb = e.battle_rating_sb = null;
    if (isNew.has(id)) { Object.assign(v, e); continue; }
    const br = ['battle_rating_ab', 'battle_rating_rb', 'battle_rating_sb'].filter((k) => e[k] != null && (v[k] != null || gameFirst) && v[k] !== e[k]);
    if (br.length) ratings++;
    for (const k of br) v[k] = e[k];
    // Replace or remove the entire snapshot field: obsolete modification rules must not survive.
    if (e.dynamic_battle_rating) v.dynamic_battle_rating = e.dynamic_battle_rating;
    else delete v.dynamic_battle_rating;
    v.premium_kind = e.premium_kind;
    // Researchable vehicles whose costs the wiki did not give (0) keep that by hand; the nightly job takes the game's.
    // A cost the game does not state is never turned into "free".
    const researchable = e.fetch_status === 'OK';
    const keys = ['research_rp', 'research_display', 'purchase_sl', 'purchase_display', 'purchase_ge', 'squadron_research_rp']
      .filter((k) => !researchable && e.premium_kind !== 'squadron' ? true : (v.fetch_status === 'OK' || gameFirst || !researchable) && (!gameFirst || Number.isFinite(c[k.startsWith('purchase') ? 'value' : 'reqExp'])));
    const changed = keys.filter((k) => (v[k] ?? null) !== (e[k] ?? null));
    if (changed.some((k) => !k.endsWith('_display'))) prices++;
    for (const k of keys) if (k in e) v[k] = e[k]; else delete v[k];
    if (!researchable || (gameFirst && keys.includes('research_rp'))) v.fetch_status = e.fetch_status;
  }
  // Vehicles of a coming update (on the development server, not yet in the live game): the game files
  // give them placeholder pictures ("image_in_progress") until they are released.
  let development = 0;
  for (const v of vehicles) {
    if (inDevelopment(cost(v.unit_id))) {
      v.in_development = true;
      development++;
    } else delete v.in_development;
  }
  return { added, moved, relaid, gone: gone.map((v) => v.unit_id), ratings, prices, development };
}
/**
 * A vehicle the game shows only once bought that players can still obtain: an event reward or a gift
 * (packs, promotions), as the wiki lists them. Test units, killstreak and model-swap copies and the
 * event race copies (_race) carry neither flag or are copies of a tree vehicle.
 */
export const isReward = (unit) => !!(unit.event || unit.gift) && !/_race$/i.test(unit.id);

/** A wpcost entry with placeholder pictures: a vehicle not yet released. */
export const inDevelopment = (cost) =>
  !!cost && [cost.customImage, cost.customClassIco, cost.customTooltipImage].some((image) => typeof image === 'string' && image.includes('image_in_progress'));

/** units.csv: key → { en, zh }. Two ids that differ only in case (fw-190a-5, fw-190A-5) each keep their row. */
export function unitNames(csv) {
  const [header, ...rows] = parseCsv(csv), en = header.indexOf('<English>'), zh = header.indexOf('<Chinese>');
  if (en < 0 || zh < 0) throw Error('units.csv: a language column is missing');
  const clean = (text = '') => text.replace(/[\u200b-\u200d\ufeff]/g, '').trim();
  const entries = rows.filter((row) => row[0]).map((row) => [row[0], { en: clean(row[en]), zh: clean(row[zh]) }]);
  return new Map([...entries.map(([key, names]) => [key.toLowerCase(), names]), ...entries]);
}
const plainSpaces = (text) => (typeof text === 'string' ? text.replaceAll(String.fromCharCode(160), ' ') : '');
/** The name on the vehicle's card, else its full name. */
const cardName = (id, language, names) => names.get(`${id}_shop`)?.[language] || names.get(`${id}_0`)?.[language] || null;
const englishName = (id, names) => plainSpaces(cardName(id, 'en', names)) || null;
/** A folder's name; a surface-to-air system is named after its radar vehicle's id. */
const folderName = (id, language, names) => [`shop/group/${id}`, `shop/group/${id}_group`, `${id}_shop`].map((key) => (names.get(key) ?? names.get(key.toLowerCase()))?.[language]).find(Boolean) ?? null;

/**
 * The names of a tree's vehicles and folders as the game has them now, English in the tree and Chinese in
 * vehicle-names-zh.json. Snapshots of a coming update have the English name in the Chinese column for a while:
 * that never replaces a Chinese name. A folder the game does not name is named after its vehicles.
 */
export function syncNames(tree, dictionary, names) {
  const changed = { english: 0, chinese: 0, folders: 0 };
  const put = (id, table, chinese, english) => {
    const old = table[id];
    if (!chinese || plainSpaces(old) === plainSpaces(chinese) || (old && han.test(old) && !han.test(chinese) && plainSpaces(chinese) === english)) return 0;
    table[id] = chinese;
    return 1;
  };
  for (const v of tree.vehicles) {
    const english = englishName(v.unit_id, names);
    if (english && plainSpaces(v.vehicle) !== english) { v.vehicle = english; changed.english++; }
    changed.chinese += put(v.unit_id, dictionary.vehicles, cardName(v.unit_id, 'zh', names), v.vehicle);
  }
  const byId = new Map(tree.vehicles.map((v) => [v.unit_id, v]));
  for (const [id, group] of Object.entries(tree.groups ?? {})) {
    const members = tree.vehicles.filter((v) => v.group_id === id).sort((a, b) => a.group_position - b.group_position);
    const joined = (nameOf) => members.map(nameOf).join('/');
    const english = plainSpaces(folderName(id, 'en', names)) || group.name || joined((v) => v.vehicle);
    if (group.name !== english) { group.name = english; changed.folders++; }
    for (const v of members) v.group_name = english;
    changed.folders += put(id, dictionary.groups, folderName(id, 'zh', names) || dictionary.groups[id] || joined((v) => dictionary.vehicles[v.unit_id] || v.vehicle), english);
  }
  for (const v of tree.vehicles) {
    if (!v.group_id) v.group_name = null;
    v.requirement_name = v.requirement_id ? (byId.get(v.requirement_id)?.vehicle ?? tree.groups?.[v.requirement_id]?.name ?? null) : null;
  }
  return changed;
}

/** How many vehicles of each rank open the next one, from rank.blkx: { "1": 6, … }. */
export const unlockRequirements = (ranks, code, type) =>
  Object.fromEntries(Object.entries(ranks.needBuyToOpenNextInEra?.[`country_${code}`] ?? {})
    .map(([key, count]) => [new RegExp(`^needBuyToOpenNextInEra${ERAS[type]}(\\d+)$`).exec(key)?.[1], count])
    .filter(([rank]) => rank));

/** The tree file's summary, as the wiki build wrote it. */
export function summarize(tree) {
  const vehicles = tree.vehicles;
  const researchable = vehicles.filter((v) => v.tree_section === 'researchable' && !v.premium_kind);
  return {
    vehicle_count: vehicles.length,
    researchable_vehicle_count: researchable.length,
    premium_vehicle_count: vehicles.length - researchable.length,
    group_count: Object.keys(tree.groups ?? {}).length,
    total_research_rp: vehicles.reduce((s, v) => s + (v.research_rp ?? 0), 0),
    total_purchase_sl: vehicles.reduce((s, v) => s + (v.purchase_sl ?? 0), 0),
    // As the wiki build counted it; no vehicle added here lacks its research cost.
    missing_research_count: tree.summary?.missing_research_count ?? 0,
  };
}

async function source(commit, file) {
  const cached = `artifacts/tech-trees/${commit}/${file.split('/').at(-1)}`;
  try {
    return await readFile(cached, 'utf8');
  } catch {}
  const response = await fetch(`${REPO}/${commit}/${file}`, { headers: { 'User-Agent': 'WTWIKI-tech-trees' }, signal: AbortSignal.timeout(120000) });
  if (!response.ok) throw Error(`${file}: HTTP ${response.status}`);
  const text = await response.text();
  await mkdir(`artifacts/tech-trees/${commit}`, { recursive: true });
  await writeFile(cached, text);
  return text;
}

async function main() {
  const index = JSON.parse(await readFile('Data/datamine/vehicles/index.json', 'utf8').catch(() => '{}'));
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) throw Error('No datamine commit');
  const version = (await source(commit, 'version')).trim();
  const shop = JSON.parse(await source(commit, 'char.vromfs.bin_u/config/shop.blkx'));
  const wpcost = JSON.parse(await source(commit, 'char.vromfs.bin_u/config/wpcost.blkx'));
  const costs = new Map(Object.entries(wpcost).filter(([, v]) => isObject(v)).map(([id, v]) => [id.toLowerCase(), v]));
  const ranks = JSON.parse(await source(commit, 'char.vromfs.bin_u/config/rank.blkx'));
  const names = unitNames(await source(commit, 'lang.vromfs.bin_u/lang/units.csv'));
  const namesZh = JSON.parse(await readFile('Data/vehicle-names-zh.json', 'utf8'));
  namesZh.english = {};
  const countries = JSON.parse(await readFile('Data/countries.json', 'utf8'));
  const now = new Date().toISOString();
  const report = [], lost = [];
  let totalAdded = 0, totalMoved = 0, totalRelaid = 0, totalRatings = 0, totalPrices = 0, totalDevelopment = 0, totalNames = 0;
  for (const file of TREE_FILES) {
    const [code, type] = file.replace('.json', '').split('-');
    const branchKey = Object.keys(BRANCHES).find((k) => BRANCHES[k] === type);
    const branch = shop[`country_${code}`]?.[branchKey];
    if (!branch) throw Error(`${file}: not in shop.blkx`);
    const tree = JSON.parse(await readFile(`Data/${file}`, 'utf8'));
    const { added, moved, relaid, gone, ratings, prices, development } = syncTree(tree, branch, costs, names, version);
    totalDevelopment += development;
    totalAdded += added.length;
    totalMoved += moved.length;
    totalRelaid += relaid.length;
    totalRatings += ratings;
    totalPrices += prices;
    const changes = [...added.map((id) => `+${id}`), ...moved.map((id) => `~${id}`), ...relaid.map((id) => `>${id}`)];
    if (changes.length) report.push(`${file}: ${changes.join(' ')}`);
    lost.push(...gone);
    const renamed = syncNames(tree, namesZh, names);
    totalNames += renamed.english + renamed.chinese + renamed.folders;
    for (const v of tree.vehicles) namesZh.english[v.unit_id] = v.vehicle;
    const unlock = unlockRequirements(ranks, code, type);
    if (Object.keys(unlock).length) tree.unlock_requirements = unlock;
    tree.summary = summarize(tree);
    tree.game_data_version = version;
    tree.game_data_commit = commit;
    tree.game_data_source = 'War Thunder shop.blkx / wpcost.blkx / rank.blkx / units.csv';
    tree.game_data_synced_at = now;
    await writeFile(`Data/${file}`, JSON.stringify(tree, null, 2) + '\n');
    const country = countries.countries.find((c) => c.code === code);
    const counts = country?.types?.[type];
    if (counts) for (const [key, value] of Object.entries(tree.summary)) if (key in counts) counts[key] = value;
  }
  // A country's own totals are those of its ground tree, as the wiki build wrote them.
  for (const country of countries.countries)
    for (const key of ['vehicle_count', 'researchable_vehicle_count', 'premium_vehicle_count', 'total_research_rp', 'total_purchase_sl'])
      if (key in country && country.types?.ground) country[key] = country.types.ground[key];
  countries.game_data_version = version;
  await writeFile('Data/countries.json', JSON.stringify(countries, null, 2) + '\n');
  await writeFile('Data/vehicle-names-zh.json', JSON.stringify(namesZh, null, 2) + '\n');
  // The nightly log shows the start of the first line.
  console.log(`tech trees ${version}: ${lost.length ? `no longer in the game's tree, kept: ${lost.join(' ')}; ` : ''}${totalAdded} vehicles added, ${totalMoved} moved to another rank, ${totalRelaid} within their rank, ${totalRatings} battle ratings and ${totalPrices} costs updated, ${totalDevelopment} not yet released, ${totalNames} names updated`);
  if (report.length) console.log(report.join('\n'));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
