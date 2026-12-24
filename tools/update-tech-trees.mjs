// Keeps the tech trees (Data/<country>-<type>.json, first built from the War Thunder Wiki) in step
// with the game files of a datamine snapshot, so new vehicles appear without waiting for the wiki:
//   - vehicles the game's tree shows (char.vromfs.bin_u/config/shop.blkx) that a tree lacks are added
//     where the game puts them: column, rank, row, folder, unlock requirement;
//   - battle ratings, research and purchase costs come from wpcost.blkx for every vehicle.
// Of the vehicles the game only shows once bought (showOnlyWhenBought), only event rewards and gifts
// are added (the wiki lists them as premium vehicles); test units and race copies are not. Nothing
// is removed and the wiki layout of the vehicles already there is kept. New English and Chinese names
// come from the game's units.csv. Existing translations are kept; English placeholders on game-added
// vehicles are replaced when the game releases their Chinese names.
// Runs in the nightly datamine update (datamine-auto-update.mjs, SITE_DATA) and by hand:
//   node tools/update-tech-trees.mjs        (snapshot: DATAMINE_COMMIT, else Data/datamine/vehicles)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { weaponLocales } from './missile-catalog.mjs';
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

/**
 * The game's tree of one country branch: per column (a shop "range") its cells in order, each a
 * vehicle or a folder of vehicles, with the vehicles' shop fields (rank, reqAir, rankPosXY…).
 */
export function shopColumns(branch) {
  const ranges = Array.isArray(branch.range) ? branch.range : [branch.range];
  return ranges.map((range) =>
    Object.entries(range ?? {})
      .filter(([, v]) => isObject(v))
      .map(([id, v]) =>
        'rank' in v
          ? { id, folder: false, units: [{ ...v, id }] }
          : { id, folder: true, units: Object.entries(v).filter(([, u]) => isObject(u) && 'rank' in u).map(([uid, u]) => ({ ...u, id: uid })) },
      )
      .filter((cell) => cell.units.length),
  );
}

const mode = (values) => {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
};

// Gift vehicles can have a nominal GE value even when they are only sold in a pack.
export function premiumPrice(cost) {
  const direct = !cost.gift && !cost.showOnlyWhenBought && Number.isFinite(cost.costGold) && cost.costGold > 0;
  return { purchase_sl: null, purchase_display: null, purchase_ge: direct ? cost.costGold : null };
}

/** Costs, battle ratings and kind of a vehicle from its wpcost entry, in the tree file's fields. */
export function economy(cost, section) {
  const kind = section !== 'premium' ? null : cost.researchType === 'clanVehicle' ? 'squadron' : cost.costGold ? 'premium' : 'special';
  const researchable = section === 'researchable' && !kind;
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
 * Brings one tree file's data up to the game's tree and prices. Returns what changed:
 * the ids of the vehicles added and moved to another rank, and how many vehicles got new battle
 * ratings or costs.
 */
export function syncTree(tree, branch, costs, names, version) {
  const cost = (id) => costs.get(id.toLowerCase());
  const vehicles = tree.vehicles;
  const byId = new Map(vehicles.map((v) => [v.unit_id.toLowerCase(), v]));
  const columns = shopColumns(branch);
  const added = [];
  let ratings = 0, prices = 0;

  // Battle ratings and costs of the vehicles already there.
  for (const v of vehicles) {
    const c = cost(v.unit_id);
    if (!c) continue;
    const e = economy(c, v.tree_section);
    const br = ['battle_rating_ab', 'battle_rating_rb', 'battle_rating_sb'].filter((k) => e[k] != null && (v[k] != null || process.env.GAME_FIRST === '1') && v[k] !== e[k]);
    if (br.length) ratings++;
    for (const k of br) v[k] = e[k];
    // Replace or remove the entire snapshot field: obsolete modification rules must not survive.
    if (e.dynamic_battle_rating) v.dynamic_battle_rating = e.dynamic_battle_rating;
    else delete v.dynamic_battle_rating;
    // Older Wiki snapshots stored GE as SL. Clear it on every refresh, including delisted offers.
    if (v.tree_section === 'premium' && v.premium_kind === 'premium' && e.premium_kind !== 'squadron') {
      const fields = premiumPrice(c);
      if (Object.entries(fields).some(([k, value]) => v[k] !== value)) prices++;
      Object.assign(v, fields);
    }
    // Only where the tree has the game's numbers: researchable vehicles whose costs the wiki gave
    // (not the hidden ones it stored as 0), and squadron prices.
    const keys =
      !v.premium_kind && v.tree_section === 'researchable' && (v.fetch_status === 'OK' || process.env.GAME_FIRST === '1')
        ? ['research_rp', 'research_display', 'purchase_sl', 'purchase_display']
        : v.premium_kind === 'squadron'
          ? ['purchase_sl', 'purchase_display', 'squadron_research_rp']
          : [];
    const available = keys.filter(k => process.env.GAME_FIRST !== '1' || Number.isFinite(c[k.startsWith('purchase') ? 'value' : 'reqExp']));
    const changed = available.filter((k) => v[k] !== e[k] && !(k.endsWith('_display') && v[k] === 'Free' && e[k] === 'Free'));
    if (changed.some((k) => !k.endsWith('_display'))) prices++;
    for (const k of changed) v[k] = e[k];
    if (process.env.GAME_FIRST === '1' && available.includes('research_rp')) v.fetch_status = 'OK';
  }

  // Where each game column sits in the tree: the section and column of the vehicles already in it.
  const placed = columns.map((cells) => {
    const known = cells.flatMap((c) => c.units).filter((u) => !u.rankPosXY).map((u) => byId.get(u.id.toLowerCase())).filter(Boolean);
    return known.length ? { section: mode(known.map((v) => v.tree_section)), column: mode(known.map((v) => v.tree_column)) } : null;
  });
  const firstPremium = placed.findIndex((p) => p?.section === 'premium');
  const premiumColumns = placed.filter((p) => p?.section === 'premium').map((p) => p.column);
  const where = (index) =>
    placed[index] ??
    (firstPremium >= 0 && index > firstPremium
      ? { section: 'premium', column: Math.max(...premiumColumns) + (index - placed.findLastIndex((p) => p?.section === 'premium')) }
      : { section: 'researchable', column: index + 1 });
  // Vehicles placed by the game at explicit positions (helicopters): tree column = x + offset.
  const offsets = {};
  for (const cells of columns)
    for (const u of cells.flatMap((c) => c.units)) {
      const v = byId.get(u.id.toLowerCase());
      if (v && u.rankPosXY) (offsets[v.tree_section] ??= []).push(v.tree_column - u.rankPosXY[0]);
    }

  const at = (section, column, rank) => vehicles.filter((v) => v.tree_section === section && v.tree_column === column && v.rank_number === rank);

  // Vehicles the game has moved to another rank leave their place (the rows below close up) and are
  // put back below like new ones, keeping what the tree knew about them.
  const previous = new Map();
  for (const cells of columns)
    for (const cell of cells) {
      const known = cell.units.map((u) => byId.get(u.id.toLowerCase())).filter(Boolean);
      if (known.every((v) => v.rank_number === cell.units[0].rank)) continue;
      for (const v of known) {
        vehicles.splice(vehicles.indexOf(v), 1);
        byId.delete(v.unit_id.toLowerCase());
        previous.set(v.unit_id.toLowerCase(), v);
      }
      const v = known[0];
      const explicit = cell.units.some((u) => u.rankPosXY);
      const rest = at(v.tree_section, v.tree_column, v.rank_number);
      if (!explicit && !rest.some((o) => o.tree_row === v.tree_row)) for (const o of rest) if (o.tree_row > v.tree_row) o.tree_row--;
    }
  const moved = [];

  const unitName = (id) => String(names.get(`${id}_shop`)?.en || names.get(`${id}_0`)?.en || id).replaceAll(String.fromCharCode(160), ' ');

  columns.forEach((cells, index) => {
    cells.forEach((cell, cellIndex) => {
      cell.units.forEach((unit, unitIndex) => {
        const before = previous.get(unit.id.toLowerCase());
        if (byId.has(unit.id.toLowerCase()) || (unit.showOnlyWhenBought && !before && !isReward(unit))) return;
        const c = cost(unit.id);
        if (!c && !before) return;
        let { section, column } = before ? { section: before.tree_section, column: before.tree_column } : where(index);
        const rank = cell.units[0].rank;
        if (unit.rankPosXY && offsets[section]?.length) column = unit.rankPosXY[0] + mode(offsets[section]);
        if (cell.folder && !tree.groups?.[cell.id])
          (tree.groups ??= {})[cell.id] = {
            name: names.get(`${cell.id}_shop`)?.en || cell.units.map((u) => unitName(u.id)).join('/'),
            image_url: `https://static.encyclopedia.warthunder.com/slots/${cell.id}.png`,
          };
        const folder = cell.folder
          ? { group_id: cell.id, group_name: tree.groups[cell.id].name, group_image_url: tree.groups[cell.id].image_url, group_position: unitIndex + 1 }
          : {};
        // Into the card of a folder member already placed, else a new row before the next known cell.
        const sibling = cell.folder ? cell.units.map((u) => byId.get(u.id.toLowerCase())).find(Boolean) : null;
        if (sibling && !sibling.group_id)
          Object.assign(sibling, { group_id: cell.id, group_name: folder.group_name, group_image_url: folder.group_image_url, group_position: cell.units.findIndex((u) => u.id.toLowerCase() === sibling.unit_id.toLowerCase()) + 1 });
        let row;
        if (sibling) ({ tree_section: section, tree_column: column, tree_row: row } = sibling);
        else if (unit.rankPosXY) row = unit.rankPosXY[1];
        else {
          const next = cells
            .slice(cellIndex + 1)
            .filter((n) => n.units[0].rank === rank)
            .map((n) => n.units.map((u) => byId.get(u.id.toLowerCase())).find(Boolean))
            .find((v) => v && v.tree_section === section && v.tree_column === column);
          const here = at(section, column, rank);
          row = next ? next.tree_row : Math.max(0, ...here.map((v) => v.tree_row)) + 1;
          if (next) for (const v of here) if (v.tree_row >= row) v.tree_row++;
        }
        const order = (cells.slice(0, cellIndex + 1).flatMap((n) => n.units).map((u) => byId.get(u.id.toLowerCase())?.tree_order).filter((o) => o != null).at(-1) ?? 0) + 0.5;
        if (before) {
          const vehicle = { ...before, ...folder, rank: ROMAN[rank], rank_number: rank, tree_section: section, tree_column: column, tree_row: row, tree_order: order };
          vehicles.push(vehicle);
          byId.set(unit.id.toLowerCase(), vehicle);
          moved.push(unit.id);
          return;
        }
        // The unit before it in the column opens it, unless the game names one (reqAir, "" = none).
        let requirement = null;
        if (section === 'researchable' && (!cell.folder || unitIndex === 0)) {
          const req = cell.units[0].reqAir ?? cell.units[unitIndex].reqAir;
          requirement = req === undefined ? (cells[cellIndex - 1]?.id ?? null) : req || null;
          if (requirement) requirement = byId.get(requirement.toLowerCase())?.unit_id ?? requirement;
        }
        const vehicle = {
          rank: ROMAN[rank],
          rank_number: rank,
          tree_section: section,
          tree_row: row,
          tree_column: column,
          group_id: null,
          group_name: null,
          group_image_url: null,
          group_position: null,
          ...folder,
          unit_id: unit.id,
          vehicle: unitName(unit.id),
          requirement_id: requirement,
          requirement_name: requirement ? (byId.get(requirement.toLowerCase())?.vehicle ?? tree.groups?.[requirement]?.name ?? null) : null,
          image_url: `https://static.encyclopedia.warthunder.com/slots/${unit.id}.png`,
          url: `https://wiki.warthunder.com/unit/${unit.id}`,
          ...economy(c, section),
          // Placed after the vehicle before it in the game's column (renumbered below).
          tree_order: order,
          added_from_game: version,
        };
        vehicles.push(vehicle);
        byId.set(unit.id.toLowerCase(), vehicle);
        added.push(unit.id);
      });
    });
  });
  // Folders that gained or moved vehicles list their members in the game's order.
  const changed = new Set([...added, ...moved].map((id) => byId.get(id.toLowerCase()).group_id).filter(Boolean));
  for (const cell of columns.flat().filter((c) => changed.has(c.id)))
    cell.units
      .map((u) => byId.get(u.id.toLowerCase()))
      .filter((v) => v?.group_id === cell.id)
      .forEach((v, i) => (v.group_position = i + 1));
  if (added.length || moved.length) {
    vehicles.sort((a, b) => a.tree_order - b.tree_order);
    vehicles.forEach((v, i) => (v.tree_order = i + 1));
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
  return { added, moved, ratings, prices, development };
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

/** Add missing Chinese names and replace only English placeholders on game-added vehicles. */
export function syncChineseNames(dictionary, vehicles, names) {
  const normalized = (value) => typeof value === 'string' ? value.replaceAll(String.fromCharCode(160), ' ') : '';
  let updated = 0;
  for (const vehicle of vehicles) {
    const id = vehicle.unit_id;
    const shop = names.get(id + '_shop'), base = names.get(id + '_0');
    const chinese = shop?.zh || base?.zh;
    if (!chinese) continue;
    const old = dictionary.vehicles[id];
    // Preview snapshots often put the English label in the Chinese column. Do not overwrite
    // a real translation, an edited name, or the wiki's established vehicle names.
    const placeholder = vehicle.added_from_game && old &&
      [vehicle.vehicle, shop?.en, base?.en].some((english) => english && normalized(old) === normalized(english));
    if ((!old || placeholder) && normalized(old) !== normalized(chinese)) {
      dictionary.vehicles[id] = chinese;
      updated++;
    }
  }
  return updated;
}

// National and unit marks encoded by the game's symbols_skyquake font in units.csv.
// In some locales they follow the model or the pilot's name rather than preceding the label.
const unitSymbol = /[⋠␗␙␠▀▂▃▄▅◄◆◊○◌◍◐◔◗◘◡◢◥☢\uF059]/u;
function restoreNameSymbol(label, localized) {
  if (!label || !localized || unitSymbol.test(label)) return label;
  const symbol = localized.match(unitSymbol);
  if (!symbol) return label;
  const after = localized.slice(symbol.index + 1);
  if (!symbol.index) return symbol[0] + label;
  if (!after) return label + (/\s/u.test(localized[symbol.index - 1]) ? ' ' : '') + symbol[0];
  const model = after.trimStart().split(/\s/u)[0];
  const at = label.indexOf(model);
  return at < 0 ? label : label.slice(0, at) + symbol[0] + label.slice(at);
}

export function restoreTreeNameSymbols(tree, dictionary, locales) {
  const localized = (id, lang) => {
    const key = id?.toLowerCase();
    return locales.get(key + '_shop')?.[lang] || locales.get(key + '_0')?.[lang];
  };
  for (const vehicle of tree.vehicles) {
    const id = vehicle.unit_id;
    vehicle.vehicle = restoreNameSymbol(vehicle.vehicle, localized(id, 'en'));
    if (dictionary.vehicles[id]) {
      dictionary.vehicles[id] = restoreNameSymbol(dictionary.vehicles[id], localized(id, 'zh'));
    }
    if (vehicle.requirement_id && vehicle.requirement_name) {
      vehicle.requirement_name = restoreNameSymbol(vehicle.requirement_name, localized(vehicle.requirement_id, 'en'));
    }
  }
}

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
  const names = weaponLocales(await source(commit, 'lang.vromfs.bin_u/lang/units.csv'));
  const namesZh = JSON.parse(await readFile('Data/vehicle-names-zh.json', 'utf8'));
  namesZh.english = {};
  const countries = JSON.parse(await readFile('Data/countries.json', 'utf8'));
  const now = new Date().toISOString();
  const report = [];
  let totalAdded = 0, totalMoved = 0, totalRatings = 0, totalPrices = 0, totalDevelopment = 0, totalNames = 0;
  for (const file of TREE_FILES) {
    const [code, type] = file.replace('.json', '').split('-');
    const branchKey = Object.keys(BRANCHES).find((k) => BRANCHES[k] === type);
    const branch = shop[`country_${code}`]?.[branchKey];
    if (!branch) throw Error(`${file}: not in shop.blkx`);
    const tree = JSON.parse(await readFile(`Data/${file}`, 'utf8'));
    const { added, moved, ratings, prices, development } = syncTree(tree, branch, costs, names, version);
    // Naval battles have arcade and realistic modes only (wpcost still lists a simulator rank).
    if (type === 'ship' || type === 'boat') for (const v of tree.vehicles) v.battle_rating_sb = null;
    totalDevelopment += development;
    totalAdded += added.length;
    totalMoved += moved.length;
    totalRatings += ratings;
    totalPrices += prices;
    if (added.length || moved.length) report.push(`${file}: ${[...added.map((id) => `+${id}`), ...moved.map((id) => `~${id}`)].join(' ')}`);
    totalNames += syncChineseNames(namesZh, tree.vehicles, names);
    restoreTreeNameSymbols(tree, namesZh, names);
    for (const v of tree.vehicles) namesZh.english[v.unit_id] = v.vehicle;
    // A folder the game does not name in Chinese is named after its vehicles, as the wiki names it.
    for (const [groupId, group] of Object.entries(tree.groups ?? {}))
      if (!namesZh.groups[groupId])
        namesZh.groups[groupId] =
          names.get(`${groupId}_shop`)?.zh ||
          tree.vehicles
            .filter((v) => v.group_id === groupId)
            .sort((a, b) => a.group_position - b.group_position)
            .map((v) => namesZh.vehicles[v.unit_id] || v.vehicle)
            .join('/') ||
          group.name;
    tree.summary = summarize(tree);
    tree.game_data_version = version;
    tree.game_data_commit = commit;
    tree.game_data_source = 'War Thunder shop.blkx / wpcost.blkx';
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
  console.log(`tech trees ${version}: ${totalAdded} vehicles added, ${totalMoved} moved to another rank, ${totalRatings} battle ratings and ${totalPrices} costs updated, ${totalDevelopment} not yet released, ${totalNames} Chinese names updated`);
  if (report.length) console.log(report.join('\n'));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
