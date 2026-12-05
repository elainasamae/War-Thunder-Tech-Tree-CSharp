// Naval trees (Bluewater fleet = ship, Coastal fleet = boat) from the official War Thunder Wiki
// (https://wiki.warthunder.com/ships and /boats), and per-ship specifications, ammunition and
// modifications from the unit pages, in the formats of the ground and aircraft data:
//   Data/<country>-<ship|boat>.json, Data/<country>-<ship|boat>-mods.json,
//   Data/vehicle-specifications.json, Data/vehicle-ammunition.json, Data/countries.json,
//   Data/vehicle-names-zh.json (Chinese ship names from the game's units.csv).
// Pages are cached under artifacts/wiki-units (4 requests at a time).
// Usage: node tools/update-naval-wiki.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { page } from './update-ground-specs-wiki.mjs';
import { belts } from './update-aircraft-specs-wiki.mjs';
import { parseMods } from './update-missing-mods-wiki.mjs';

export const NAVAL_TYPES = {
  ship: { path: 'ships', name: '蓝水舰队', fleet: 'Bluewater Fleet', era: 'Ship' },
  boat: { path: 'boats', name: '近海舰队', fleet: 'Coastal Fleet', era: 'Boat' },
};
const cacheDir = 'artifacts/wiki-units';
const unescape = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, '&');
export const strip = (html) =>
  unescape(
    html
      .replace(/<svg[\s\S]*?<\/svg>/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;|\u00a0/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();
export const number = (s) => {
  const m = s?.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
};
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** Battle rating from the wiki's economic rank (BR = 1.0 + rank / 3). */
export const battleRating = (rank) => (rank == null ? null : (1 + rank / 3).toFixed(1));

/** The unit list the tree page embeds: id → [id, name, country, rank, {ab, rb}, premium, tags, [[role], cost]]. */
export function unitList(html) {
  const m = html.match(/window\.WT_UnitList = '([\s\S]*?)';\s*\n/);
  if (!m) throw new Error('Tree page without its unit list');
  // The list is a JSON string inside a single-quoted script literal.
  const list = JSON.parse(m[1].replace(/\\'/g, "'"));
  return new Map(list.map((row) => [row[0], row]));
}

function treeItem(html) {
  const attr = (name) => html.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? null;
  return {
    id: attr('data-unit-id'),
    requirement: attr('data-unit-req'),
    className: html.match(/class="(wt-tree_item[^"]*)"/)?.[1] ?? '',
    name: strip(html.match(/wt-tree_item-text"><span>([\s\S]*?)<\/span>/)?.[1] ?? ''),
    image: unescape(html.match(/background-image:url\(([^)]*)\)/)?.[1] ?? '').replace(/^'|'$/g, '') || null,
  };
}

/**
 * The trees of every country on one naval tree page, as the vehicle lists of the tree files:
 * rank, researchable / premium section, row and column inside the rank, folders and requirements.
 */
export function parseTrees(html) {
  const countries = {};
  const parts = html.split('<div class="unit-tree" data-tree-id="').slice(1);
  for (const part of parts) {
    const code = part.slice(0, part.indexOf('"'));
    const vehicles = [];
    const groups = {};
    let rank = 0;
    let order = 0;
    // Each rank: a header ("Rank <span>V</span>") and a row with the researchable and premium tables.
    for (const chunk of part.split('<div class="wt-tree_r-header wt-tree_row').slice(1)) {
      const label = chunk.match(/wt-tree_r-header_label">Rank <span>([IVX]+)<\/span>/);
      if (label) rank = ROMAN.indexOf(label[1]);
      const row = chunk.split('<div class="wt-tree_rank wt-tree_row">')[1];
      if (!row || !rank) continue;
      for (const column of row.split('<div style="grid-column: ').slice(1)) {
        const section = column.startsWith('1 /') ? 'researchable' : 'premium';
        const table = column.match(/<table class="wt-tree_rank-instance"[^>]*>([\s\S]*?)<\/table>/);
        if (!table) continue;
        table[1].split('<tr>').slice(1).forEach((tr, rowIndex) => {
          tr.split('<td>').slice(1).forEach((td, columnIndex) => {
            const position = { rank, section, row: rowIndex + 1, column: columnIndex + 1 };
            const group = td.match(/<div class="wt-tree_group" data-unit-id="([^"]+)"(?: data-unit-req="([^"]+)")?/);
            if (group) {
              const folder = treeItem(td.split('<div class="wt-tree_group-items">')[0]);
              groups[group[1]] = { name: folder.name, image_url: folder.image };
              const items = (td.split('<div class="wt-tree_group-items">')[1] ?? '')
                .split(/(?=<div class="wt-tree_item[ "])/)
                .filter((s) => s.startsWith('<div class="wt-tree_item'))
                .map(treeItem);
              items.forEach((item, index) =>
                vehicles.push({
                  ...position,
                  order: ++order,
                  item: { ...item, requirement: item.requirement ?? (index === 0 ? (group[2] ?? null) : null) },
                  group: { id: group[1], name: folder.name, image_url: folder.image, position: index + 1 },
                }),
              );
              return;
            }
            const at = td.search(/<div class="wt-tree_item[ "]/);
            if (at >= 0) vehicles.push({ ...position, order: ++order, item: treeItem(td.slice(at)), group: null });
          });
        });
      }
    }
    countries[code] = { vehicles, groups };
  }
  return countries;
}

/** Research cost on the unit page card ("Research" → 400,000), or null. */
export function researchCost(html) {
  // "<div>400,000</div> <div><img …></div>", or "<span>Free</span>" for starter vehicles.
  const m = html.match(
    /<div class="game-unit_card-info_value">\s*<(?:div|span)>([^<]*)<\/(?:div|span)>(?:(?!game-unit_card-info_item)[\s\S]){0,400}?<div class="game-unit_card-info_title">Research<\/div>/,
  );
  return m ? m[1].trim() : null;
}

// Lines of a characteristics list: header line or subline, with its value html.
export function lines(html) {
  const out = [];
  for (const m of html.matchAll(/<div class="game-unit_chars-(line|subline)">\s*([\s\S]*?)<\/div>/g)) {
    const header = m[2].match(/^<span class="game-unit_chars-header">([\s\S]*?)<\/span>/);
    const sub = m[2].match(/^<span>([\s\S]*?)<\/span>/);
    const value = m[2].match(/<span class="game-unit_chars-value">([\s\S]*)<\/span>\s*$/);
    const info = m[2].match(/<span class="game-unit_chars-info">([\s\S]*?)<\/span>/);
    out.push({
      kind: m[1],
      header: strip(header?.[1] ?? sub?.[1] ?? ''),
      value: value ? value[1] : null,
      info: info ? strip(info[1]) : null,
    });
  }
  return out;
}
// A value with per-mode spans (reference = fully upgraded, basic = stock), or plain text.
export function modeValue(html) {
  const pick = (cls) => number(html.match(new RegExp(`class="show-char-${cls}(?: [^"]*)?">([^<]*)<`))?.[1]);
  const unit = strip(html.replace(/<span class="show-char[^>]*>[^<]*<\/span>/g, ''));
  const ab = [pick('ab-mod-basic'), pick('ab-mod-ref')],
    rb = [pick('rb-mod-basic'), pick('rb-mod-ref')];
  if ([...ab, ...rb].every((n) => n != null)) {
    const range = ([a, b]) => ({ minimum: Math.min(a, b), maximum: Math.max(a, b) });
    return { ab: range(ab), rb: range(rb), sb: range(rb), unit };
  }
  return strip(html);
}
// "41.3 → 31.7 s": basic crew → aces.
export function crewValue(text) {
  const m = text.replace(/,/g, '').match(/(-?\d+(?:\.\d+)?)\s*→\s*(-?\d+(?:\.\d+)?)\s*(.*)$/);
  return m ? { basic: Number(m[1]), aces: Number(m[2]), unit: m[3].trim() } : text;
}
function block(html, start) {
  const next = html.indexOf('<div class="block-header">', start + 10);
  return html.slice(start, next < 0 ? undefined : next);
}
const features = (html) =>
  [...html.matchAll(/class="game-unit_feature"[^>]*>[\s\S]*?<span>([^<]+)<\/span>/g)].map((m) => strip(m[1]));

/** One shell of a naval gun ("Available ammunition"), in the format of the ground ammunition. */
function shell(cells, expand) {
  const popover = unescape(cells[0].match(/data-feature-popover="([^"]*)"/)?.[1] ?? '');
  const inner = unescape(popover.match(/data-bs-content="([^"]*)"/)?.[1] ?? '');
  const characteristics = [];
  let mass = null, velocity = null;
  for (const m of popover.matchAll(/<div class="game-unit_chars-header">([^<]*)<\/div><div class="game-unit_chars-value">([\s\S]*?)<\/div>/g)) {
    const label = strip(m[1]), value = strip(m[2]);
    if (label === 'Projectile Mass') mass = value;
    else if (label === 'Muzzle Velocity') velocity = value;
    else characteristics.push({ label, value });
  }
  const profiles = [];
  let fragmentation = null;
  // The penetration popover: headings ("High-explosive fragmentation", "Kinetic") with a value or a table.
  for (const part of inner.split('<div class="form-text text-center">').slice(1)) {
    const mechanism = strip(part.slice(0, part.indexOf('</div>')));
    const table = part.match(/<table[^>]*>([\s\S]*?)<\/table>/);
    if (!table) {
      const value = number(part.match(/fw-bold[^>]*>([^<]*)</)?.[1]);
      if (/fragmentation/i.test(mechanism)) fragmentation = value;
      continue;
    }
    const angles = [...table[1].matchAll(/<th[^>]*>(\d+)°<\/th>/g)].map((m) => Number(m[1]));
    const rows = [];
    for (const r of table[1].matchAll(/<tr><th[^>]*>([\d,]+)\s*m<\/th>([\s\S]*?)<\/tr>/g)) {
      const values = [...r[2].matchAll(/<td>([^<]*)<\/td>/g)].map((m) => number(m[1]));
      if (values.length === angles.length)
        rows.push({ distance_m: number(r[1]), by_angle: Object.fromEntries(angles.map((a, i) => [a, values[i]])) });
    }
    // A value that does not fall off with distance (cumulative jets) is one row without distances:
    // with `expand` (the table's distances) it is repeated at each of them.
    const flat = table[1].match(/<tr>((?:<td>[^<]*<\/td>)+)<\/tr>/);
    if (!rows.length && expand && flat) {
      const values = [...flat[1].matchAll(/<td>([^<]*)<\/td>/g)].map((m) => number(m[1]));
      if (values.length === angles.length)
        for (const distance of expand) rows.push({ distance_m: distance, by_angle: Object.fromEntries(angles.map((a, i) => [a, values[i]])) });
    }
    profiles.push({ mechanism, angles_deg: angles, penetration_mm: rows });
  }
  return {
    name: strip(cells[0].replace(/ data-feature-popover="[^"]*"/g, '')),
    type: strip(cells[1] ?? '') || null,
    description: strip(popover.match(/<div class="mb-1">([\s\S]*?)<\/div>/)?.[1] ?? '') || null,
    projectile_mass: mass,
    muzzle_velocity: velocity,
    characteristics,
    fragmentation_penetration_mm: fragmentation,
    penetration_profiles: profiles,
  };
}
/** The shells of a weapon's "Available ammunition"; `expand` repeats flat penetration at each distance. */
export function shells(html, expand = false) {
  const table = html.match(/<table class="game-unit_belt-list">([\s\S]*?)<\/table>/);
  if (!table) return [];
  const at = expand ? distances(html) : null;
  return [...table[1].matchAll(/<tr><td>([\s\S]*?)<\/tr>/g)].map((row) =>
    shell([...`<td>${row[1]}`.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]), at),
  );
}
export const distances = (html) =>
  [...(html.match(/<table class="game-unit_belt-list">[\s\S]*?<\/thead>/)?.[0] ?? '').matchAll(/<th scope="col">([\d,]+)\s*m<\/th>/g)].map((m) => number(m[1]));

const roles = {
  'Primary armament': 'primary',
  'Secondary armament': 'secondary',
  'Anti-aircraft armament': 'anti_aircraft',
  'Additional armament': 'additional',
  'Torpedo armament': 'torpedo',
};

/**
 * The specification of a ship or boat page: features, armour, displacement, crew and speed, and
 * every armament (first preset) with its shells or belts. Null when the page has no specification.
 */
export function parseNavalPage(html) {
  const specStart = html.search(/<div id="specification"[\s>]/);
  if (specStart < 0) return null;
  const weaponStart = html.indexOf('<div id="weapon"', specStart);
  const economyStart = html.indexOf('<div id="economy"', specStart);
  const spec = html.slice(specStart, weaponStart < 0 ? economyStart : weaponStart);
  const out = { naval: true, features: features(spec.split('<div class="game-unit_chars')[0]), armour: [] };
  const all = lines(spec);
  all.forEach((line, i) => {
    const value = line.value == null ? null : strip(line.value);
    if (line.kind === 'line' && line.header === 'Armour') {
      for (let j = i + 1; all[j]?.kind === 'subline'; j++) out.armour.push({ part: all[j].header, value: strip(all[j].value ?? '') });
    } else if (line.header === 'Number of sections') out.sections = number(value);
    else if (line.header === 'Displacement') out.displacement = value;
    else if (line.header === 'Crew') out.crew = number(value);
    else if (line.kind === 'subline' && all.slice(0, i).reverse().find((l) => l.kind === 'line')?.header === 'Max speed') {
      if (line.header === 'Forward') out.forward_speed = modeValue(line.value ?? '');
      if (line.header === 'Backward') out.reverse_speed = modeValue(line.value ?? '');
    } else if (line.kind === 'line' && value && !['Armour', 'Max speed'].includes(line.header)) {
      (out.other ??= []).push({ label: line.header, value });
    }
  });
  const armament = [];
  const ammunition = [];
  if (weaponStart >= 0) {
    const weapons = html.slice(weaponStart, economyStart < 0 ? undefined : economyStart);
    for (const m of weapons.matchAll(/<div class="block-header">([^<]*)<\/div>/g)) {
      const heading = strip(m[1]);
      const role = roles[heading] ?? heading.toLowerCase().replace(/[^a-z]+/g, '_');
      // The first preset only: later tabs are alternative loadouts of the same mounts.
      const section = block(weapons, m.index).split(/<div id="weapon-preset-[a-z_-]+-[1-9]\d*"/)[0];
      // Torpedoes, depth charges, mines: alternative setups ("Setup 1" → "10 × 533 mm … torpedo").
      if (!section.includes('<div class="game-unit_weapon">')) {
        for (const line of section.matchAll(
          /<span class="game-unit_chars-header[^"]*">([\s\S]*?)<\/span>\s*<span class="game-unit_chars-value[^"]*">([\s\S]*?)<\/span>\s*<\/div>/g,
        )) {
          const items = line[2].split('<br>').map((item) => {
            const popover = unescape(item.match(/data-feature-popover="([^"]*)"/)?.[1] ?? '');
            const text = strip(item.replace(/ data-feature-popover="[^"]*"/g, ''));
            const count = text.match(/^(\d+)\s*×\s*/);
            return {
              name: count ? text.slice(count[0].length) : text,
              count: count ? Number(count[1]) : 1,
              characteristics: [...popover.matchAll(/<div class="game-unit_chars-header">([^<]*)<\/div><div class="game-unit_chars-value">([\s\S]*?)<\/div>/g)].map(
                (c) => ({ label: strip(c[1]), value: strip(c[2]) }),
              ),
            };
          });
          (out.additional_armament ??= []).push({ role, role_name: heading, setup: strip(line[1]), items });
        }
        continue;
      }
      for (const part of section.split('<div class="game-unit_weapon">').slice(1)) {
        const [weapon, beltsHtml = ''] = part.split('<div class="game-unit_belts');
        const title = weapon.match(/game-unit_weapon-title">([\s\S]*?)<\/span>\s*<div/);
        if (!title) continue;
        const mount = strip(title[1].match(/<small>([\s\S]*?)<\/small>/)?.[1] ?? '').replace(/\s*—$/, '') || null;
        const text = strip(title[1].replace(/<small>[\s\S]*?<\/small>/, ''));
        const perMount = text.match(/^(\d+)\s*×\s*/);
        const mounts = mount?.match(/^(\d+)\s*×\s*/);
        const entry = {
          role,
          role_name: heading,
          name: perMount ? text.slice(perMount[0].length) : text,
          mount,
          mounts: mounts ? Number(mounts[1]) : 1,
          per_mount: perMount ? Number(perMount[1]) : 1,
        };
        const chars = lines(weapon);
        chars.forEach((line, i) => {
          const value = line.value == null ? null : strip(line.value);
          const parent = chars.slice(0, i).reverse().find((l) => l.kind === 'line')?.header;
          if (line.header === 'Ammunition' && value) entry.ammunition = number(value);
          else if (line.header === 'Belt capacity' && value) entry.belt_capacity = number(value);
          else if (line.header === 'Fire rate' && value) entry.fire_rate = number(value);
          else if (line.header === 'Vertical guidance' && value) {
            const [min, max] = value.replace('°', '').split('/').map(number);
            entry.vertical_guidance = { minimum: min, maximum: max, unit: '°' };
          } else if (line.kind === 'subline' && parent === 'Reload' && value) entry.reload = crewValue(value);
          else if (line.kind === 'subline' && parent === 'Turret Rotation Speed' && line.value) {
            if (line.header === 'Horizontal') entry.turret_horizontal = modeValue(line.value);
            if (line.header === 'Vertical') entry.turret_vertical = modeValue(line.value);
          } else if (line.kind === 'line' && value && !['Reload', 'Turret Rotation Speed'].includes(line.header))
            (entry.characteristics ??= []).push({ label: line.header, value });
          else if (line.kind === 'subline' && value && parent && !['Reload', 'Turret Rotation Speed'].includes(parent))
            (entry.characteristics ??= []).push({ label: `${parent} ${line.header}`.trim(), value });
        });
        armament.push(entry);
        // Shells ("Available ammunition") or gun belts ("Available belts").
        if (/Available belts/.test(beltsHtml)) {
          const list = belts(beltsHtml);
          if (list.length) ammunition.push({ role, role_name: heading, weapon: entry.name, mount, distances_m: distances(beltsHtml), belts: list });
        } else {
          const list = shells(beltsHtml);
          if (list.length) ammunition.push({ role, role_name: heading, weapon: entry.name, mount, distances_m: distances(beltsHtml), ammunition: list });
        }
      }
    }
  }
  out.armament = armament;
  return { specifications: out, ammunition };
}

async function treePage(path) {
  const file = `${cacheDir}/_tree-${path}.html`;
  try {
    return await readFile(file, 'utf8');
  } catch {}
  const response = await fetch(`https://wiki.warthunder.com/${path}`, {
    headers: { 'User-Agent': 'WTWIKI-specs (+https://wtwiki.pw)' },
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const html = await response.text();
  if (!html.includes('window.WT_UnitList')) throw new Error(`${path}: not a tree page (blocked?)`);
  await writeFile(file, html);
  return html;
}

/** Tree file vehicles of one country from the parsed tree, the unit list and the unit pages. */
export function treeVehicles(parsed, list, research = {}) {
  return parsed.vehicles.map(({ rank, section, row, column, order, item, group }) => {
    const unit = list.get(item.id);
    const premium = unit?.[5] ?? 0;
    const [currencyAmount, currencyDisplay, currency] = unit?.[7]?.[1] ?? [];
    const researchable = section === 'researchable' && premium !== 2;
    const researchDisplay = researchable ? (research[item.id] ?? null) : '0';
    return {
      rank: ROMAN[rank],
      rank_number: rank,
      tree_section: section,
      tree_row: row,
      tree_column: column,
      group_id: group?.id ?? null,
      group_name: group?.name ?? null,
      group_image_url: group?.image_url ?? null,
      group_position: group?.position ?? null,
      premium_kind:
        premium === 2 ? 'squadron' : section === 'premium' ? (premium === 1 ? 'premium' : 'special') : null,
      unit_id: item.id,
      vehicle: unit ? unescape(String(unit[1])).replace(/\u00a0/g, ' ') : item.name,
      requirement_id: item.requirement,
      requirement_name: null,
      role: unit?.[7]?.[0]?.[1] ?? null,
      image_url: item.image ?? `https://static.encyclopedia.warthunder.com/slots/${item.id}.png`,
      url: `https://wiki.warthunder.com/unit/${item.id}`,
      tree_order: order,
      research_display: researchDisplay,
      research_rp: researchDisplay == null ? 0 : researchDisplay === 'Free' ? 0 : (number(researchDisplay) ?? 0),
      purchase_display: currency === 'w' ? currencyDisplay : null,
      purchase_sl: currency === 'w' ? currencyAmount : null,
      battle_rating_ab: battleRating(unit?.[4]?.ab),
      battle_rating_rb: battleRating(unit?.[4]?.rb),
      battle_rating_sb: unit?.[4]?.sb == null ? null : battleRating(unit[4].sb),
      fetch_status: !researchable
        ? 'Non-researchable vehicle; stored as 0'
        : researchDisplay == null
          ? 'Research field not found; stored as 0'
          : 'OK',
    };
  });
}

async function main() {
  await mkdir(cacheDir, { recursive: true });
  const countriesFile = 'Data/countries.json';
  const countriesIndex = JSON.parse(await readFile(countriesFile, 'utf8'));
  const known = new Map(countriesIndex.countries.map((c) => [c.code, c]));
  const { weaponLocales } = await import('./missile-catalog.mjs');
  const commit = JSON.parse(await readFile('Data/datamine/ammunition/index.json', 'utf8')).commit;
  const cache = `artifacts/datamine-expanded/cache/${commit}`;
  const units = weaponLocales(await readFile(`${cache}/units.csv`, 'utf8'));
  const weaponry = weaponLocales(await readFile(`${cache}/presets/lang.vromfs.bin_u__lang__units_weaponry.csv`, 'utf8'));
  const chinese = new Map();
  for (const { en, zh } of weaponry.values()) if (en && zh && !chinese.has(en.toLowerCase())) chinese.set(en.toLowerCase(), zh);
  const now = new Date().toISOString();
  // How many vehicles of a rank open the next one, per country and fleet (char.vromfs.bin_u/config/rank.blkx).
  const rankFile = `${cache}/rank.blkx.json`;
  let ranks;
  try {
    ranks = JSON.parse(await readFile(rankFile, 'utf8'));
  } catch {
    const response = await fetch(`https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/char.vromfs.bin_u/config/rank.blkx`);
    if (!response.ok) throw new Error(`rank.blkx: HTTP ${response.status}`);
    ranks = await response.json();
    await writeFile(rankFile, JSON.stringify(ranks));
  }
  const unlockRequirements = (code, era) =>
    Object.fromEntries(
      Object.entries(ranks.needBuyToOpenNextInEra[`country_${code}`] ?? {})
        .map(([key, count]) => [key.match(new RegExp(`^needBuyToOpenNextInEra${era}(\\d+)$`))?.[1], count])
        .filter(([rank]) => rank),
    );

  const trees = {};
  for (const [type, info] of Object.entries(NAVAL_TYPES)) {
    const html = await treePage(info.path);
    trees[type] = { list: unitList(html), countries: parseTrees(html) };
  }
  const ids = [...new Set(Object.values(trees).flatMap((t) => Object.values(t.countries).flatMap((c) => c.vehicles.map((v) => v.item.id))))];
  const pages = {};
  const failed = [];
  let cursor = 0, done = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (cursor < ids.length) {
        const id = ids[cursor++];
        try {
          pages[id] = await page(id);
          if (!pages[id]) failed.push(`${id}: no wiki page`);
        } catch (error) {
          failed.push(error.message);
        }
        if (++done % 100 === 0) console.log(`${done} / ${ids.length}`);
      }
    }),
  );

  // Modification prerequisites from the same pages, in the cache of update-modification-dependencies.mjs,
  // so that tool builds Data/modification-dependencies.json for ships without fetching them again.
  await mkdir('artifacts/modification-dependencies', { recursive: true });
  for (const [id, html] of Object.entries(pages)) {
    const buttons = [...(html ?? '').matchAll(/<button\b[^>]*\bdata-mod-id="([^"]+)"[^>]*>/g)];
    if (!buttons.length) continue;
    const dependencies = {};
    for (const button of buttons) {
      const prerequisite = button[0].match(/\bdata-mod-req-id="([^"]+)"/);
      if (prerequisite) dependencies[button[1]] = [prerequisite[1]];
    }
    await writeFile(
      `artifacts/modification-dependencies/${encodeURIComponent(id)}.json`,
      JSON.stringify({ dependencies, mod_ids: buttons.map((button) => button[1]) }),
    );
  }

  const specsFile = 'Data/vehicle-specifications.json', ammoFile = 'Data/vehicle-ammunition.json', namesFile = 'Data/vehicle-names-zh.json';
  const specs = JSON.parse(await readFile(specsFile, 'utf8'));
  const ammo = JSON.parse(await readFile(ammoFile, 'utf8'));
  const names = JSON.parse(await readFile(namesFile, 'utf8'));
  const zhName = (en) => chinese.get(String(en).toLowerCase());
  const modNamesFile = 'Data/mod-names-zh.json';
  const modNames = JSON.parse(await readFile(modNamesFile, 'utf8'));
  modNames.categories.Seakeeping ??= '航行性能';
  modNames.categories.Unsinkability ??= '抗沉性';
  const modLocales = weaponLocales(await readFile(`${cache}/units_modifications.csv`, 'utf8'));
  for (const id of ids) {
    const html = pages[id];
    const parsed = html && parseNavalPage(html);
    if (!parsed) {
      failed.push(`${id}: no specification`);
      continue;
    }
    const name = trees.ship.list.get(id)?.[1] ?? trees.boat.list.get(id)?.[1] ?? id;
    const base = { vehicle: unescape(String(name)).replace(/\u00a0/g, ' '), source_url: `https://wiki.warthunder.com/unit/${id}`, fetch_status: 'OK' };
    for (const gun of [...parsed.specifications.armament, ...(parsed.specifications.additional_armament ?? []).flatMap((s) => s.items)]) {
      const zh = zhName(gun.name);
      if (zh) gun.name_zh = zh;
    }
    specs.vehicles[id] = { ...base, ...parsed.specifications };
    for (const weapon of parsed.ammunition) {
      const zh = zhName(weapon.weapon);
      if (zh) weapon.weapon_zh = zh;
      for (const round of weapon.ammunition ?? []) {
        const roundZh = zhName(round.name);
        if (roundZh) round.name_zh = roundZh;
      }
      for (const belt of weapon.belts ?? [])
        for (const round of belt.rounds) {
          const roundZh = zhName(round.name);
          if (roundZh) round.name_zh = roundZh;
        }
    }
    if (parsed.ammunition.length) ammo.vehicles[id] = { ...base, naval: true, weapons: parsed.ammunition };
    const locale = units.get(`${id}_shop`) ?? units.get(id) ?? units.get(`${id}_0`);
    if (locale?.zh) names.vehicles[id] = locale.zh;
  }

  for (const [type, info] of Object.entries(NAVAL_TYPES)) {
    for (const [code, parsed] of Object.entries(trees[type].countries)) {
      const country = known.get(code);
      if (!country) {
        failed.push(`${type}: unknown country ${code}`);
        continue;
      }
      const research = Object.fromEntries(parsed.vehicles.map(({ item }) => [item.id, pages[item.id] ? researchCost(pages[item.id]) : null]));
      const vehicles = treeVehicles(parsed, trees[type].list, research);
      const byId = new Map(vehicles.map((v) => [v.unit_id, v]));
      for (const v of vehicles) v.requirement_name = v.requirement_id ? (byId.get(v.requirement_id)?.vehicle ?? parsed.groups[v.requirement_id]?.name ?? null) : null;
      for (const [groupId, group] of Object.entries(parsed.groups)) {
        const locale = units.get(`${groupId}_shop`) ?? units.get(groupId);
        if (locale?.zh) names.groups[groupId] = locale.zh;
        else if (!names.groups[groupId]) names.groups[groupId] = group.name;
      }
      const researchable = vehicles.filter((v) => v.tree_section === 'researchable' && !v.premium_kind);
      const summary = {
        vehicle_count: vehicles.length,
        researchable_vehicle_count: researchable.length,
        premium_vehicle_count: vehicles.length - researchable.length,
        group_count: Object.keys(parsed.groups).length,
        total_research_rp: vehicles.reduce((s, v) => s + (v.research_rp ?? 0), 0),
        total_purchase_sl: vehicles.reduce((s, v) => s + (v.purchase_sl ?? 0), 0),
        missing_research_count: vehicles.filter((v) => v.fetch_status.startsWith('Research field not found')).length,
      };
      await writeFile(
        `Data/${code}-${type}.json`,
        JSON.stringify(
          {
            source: `https://wiki.warthunder.com/${info.path}?v=t&t_c=${code}`,
            generated_at: now,
            country: country.name,
            country_code: code,
            country_name_en: country.name_en,
            vehicle_type: type,
            vehicle_type_name: info.name,
            scope: 'Researchable and premium/special vehicles',
            summary,
            // Vehicles of each rank needed to open the next rank.
            unlock_requirements: unlockRequirements(code, info.era),
            groups: parsed.groups,
            vehicles,
          },
          null,
          2,
        ) + '\n',
      );
      // Modifications of every ship from its unit page.
      const mods = {
        source: `https://wiki.warthunder.com/${info.path}?v=t&t_c=${code}`,
        generated_at: now,
        scope: 'Per-vehicle modification (mod) lists with research costs',
        vehicles: {},
      };
      for (const v of vehicles) {
        const categories = pages[v.unit_id] ? parseMods(pages[v.unit_id]) : null;
        if (!categories?.length) continue;
        const list = categories.flatMap((c) => c.mods);
        // Chinese names of ship modifications as the game shows them, keyed by the wiki's English name.
        for (const mod of list) {
          const zh = modLocales.get(`modification/${mod.mod_id}`)?.zh;
          if (zh && !modNames.mods[mod.name] && !modNames.keepEnglish.includes(mod.name)) modNames.mods[mod.name] = zh;
        }
        mods.vehicles[v.unit_id] = {
          vehicle: v.vehicle,
          source_url: v.url,
          categories,
          mod_count: list.length,
          total_research_rp: list.reduce((s, m) => s + (m.research_rp ?? 0), 0),
          total_purchase_sl: list.reduce((s, m) => s + (m.purchase_sl ?? 0), 0),
        };
      }
      await writeFile(`Data/${code}-${type}-mods.json`, JSON.stringify(mods, null, 2) + '\n');
      country.types[type] = { ...summary, mod_vehicle_count: Object.keys(mods.vehicles).length, generated_at: now };
    }
  }
  specs.naval_source = 'https://wiki.warthunder.com/unit/<unit_id> (Specification, Armaments) of ships and boats';
  specs.naval_generated_at = now;
  ammo.naval_source = specs.naval_source;
  ammo.naval_generated_at = now;
  await writeFile(specsFile, JSON.stringify(specs, null, 2) + '\n');
  await writeFile(ammoFile, JSON.stringify(ammo, null, 2) + '\n');
  await writeFile(namesFile, JSON.stringify(names, null, 2) + '\n');
  await writeFile(modNamesFile, JSON.stringify(modNames, null, 2) + '\n');
  await writeFile(countriesFile, JSON.stringify(countriesIndex, null, 2) + '\n');
  console.log(`naval units ${ids.length}, failed ${failed.length}`);
  if (failed.length) console.log(failed.slice(0, 40).join('\n'));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
