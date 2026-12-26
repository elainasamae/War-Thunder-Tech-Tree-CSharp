// Tree vehicles without wiki details (the ones update-tech-trees.mjs added from the game files) get
// them from their official War Thunder Wiki unit page, in the formats of the existing entries:
//   Data/vehicle-specifications.json   ground: mobility, protection, optics, main gun;
//                                      aircraft and helicopters: flight performance and guns;
//                                      ships and boats: the naval specification
//   Data/vehicle-ammunition.json       ground: the main gun's shells; ships and boats: every armament
//   Data/aircraft-loadouts.json        aircraft and helicopters: suspended armament
//   Data/<country>-<type>-mods.json    modifications
//   Data/modification-dependencies.json  which modification each one needs first
// With GAME_FIRST=1 (the nightly update) existing entries are read again too. The order: vehicles still without a
// page's data, then those whose game files changed since their page was read or whose stored card the game files
// contradict, then everything else in turn, the longest unread first. `wiki_refresh` keeps, for each vehicle, the
// fingerprint of the game files its data belongs to (`game`) and how many readings it is still owed (`again`).
// Runs in the nightly datamine update after update-tech-trees.mjs (datamine-auto-update.mjs, SITE_DATA):
//   node tools/update-new-vehicles-wiki.mjs [unit_id ...]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { mainWeapon, page, parseUnitPage } from './update-ground-specs-wiki.mjs';
import { parseAircraftPage, belts } from './update-aircraft-specs-wiki.mjs';
import { parseLoadouts } from './update-aircraft-loadouts-wiki.mjs';
import { parseMods } from './update-missing-mods-wiki.mjs';
import { distances, lines, number, parseNavalPage, shells, strip } from './update-naval-wiki.mjs';
import { weaponLocales } from './missile-catalog.mjs';
import { TREE_FILES } from './update-tech-trees.mjs';
import { behindGame, gameTables, wikiRecord } from './update-aircraft-specifications.mjs';

/** At most this many pages a run in turn and out of turn, so a large game update does not hammer the wiki. */
const LIMIT = 80, URGENT_LIMIT = 240;
/** Reading stops after this time or this many failures in a row (wiki down); the rest waits for the next run. */
const READING_MS = 15 * 60000, FAILURES = 5;
/** Readings after a change: the wiki may still show the old version at the first. A page the game files keep contradicting is given up. */
const READINGS = 2, TRIES = 5;
const AIR = ['aviation', 'helicopter'];
const NAVAL = ['ship', 'boat'];

const section = (html, id) => {
  const start = html.search(new RegExp(`<div id="${id}"[\\s>]`));
  if (start < 0) return '';
  const end = html.slice(start + 10).search(/<div id="(?:specification|weapon|economy)"[\s>]/);
  return html.slice(start, end < 0 ? undefined : start + 10 + end);
};
/** "100 km/h" with per-mode spans → { ab, rb, sb, unit }, as the ground speeds are stored. */
function speed(html) {
  const pick = (mode) => number(html.match(new RegExp(`class="show-char-${mode}(?: [^"]*)?">([^<]*)<`))?.[1]);
  const unit = strip(html.replace(/<span class="show-char[^>]*>[^<]*<\/span>/g, ''));
  const ab = pick('ab'), rb = pick('rb');
  if (ab == null && rb == null) return null;
  return { ab: ab ?? rb, rb: rb ?? ab, sb: rb ?? ab, unit };
}
/** A value the same in every mode ("28 t") → the mode ranges the ground weights are stored in. */
function constant(html) {
  const n = number(strip(html));
  if (n == null) return null;
  const range = { minimum: n, maximum: n };
  return { ab: range, rb: { ...range }, sb: { ...range }, unit: strip(html).replace(/^[-\d.,\s]+/, '') };
}
/**
 * Per-mode values (stock and upgraded, maybe "basic crew → aces") → each mode's lowest and highest,
 * as the ground engine power and turret speeds are stored; null without per-mode values.
 */
function range(html) {
  const values = (mode) => [...html.matchAll(new RegExp(`class="show-char-${mode}-mod-(?:ref|basic)(?: [^"]*)?">([^<]*)<`, 'g'))].map((m) => number(m[1])).filter((n) => n != null);
  const ab = values('ab'), rb = values('rb');
  if (!ab.length || !rb.length) return null;
  const span = (list) => ({ minimum: Math.min(...list), maximum: Math.max(...list) });
  const unit = strip(html.replace(/<span class="show-char[^>]*>[^<]*<\/span>/g, '')).replace(/^[→\s]+/, '');
  return { ab: span(ab), rb: span(rb), sb: span(rb), unit };
}
/** "4 s" or "1.3 → 1 s" (basic crew → aces). */
const reload = (text) => {
  const m = text.replace(/,/g, '').match(/^(-?\d+(?:\.\d+)?)\s*(?:→\s*(-?\d+(?:\.\d+)?))?\s*(.*)$/);
  return m ? { basic: Number(m[1]), aces: Number(m[2] ?? m[1]), unit: m[3].trim() } : text;
};

/** Mobility, gun handling, protection, optics and main gun (`gunName`: as the game calls it) of a ground vehicle page. */
export function parseGroundPage(html, gunName) {
  const extra = parseUnitPage(html, gunName);
  if (!extra) return null;
  const out = {};
  const spec = lines(section(html, 'specification'));
  spec.forEach((line, i) => {
    const parent = spec.slice(0, i + 1).reverse().find((l) => l.kind === 'line')?.header;
    if (line.value == null) return;
    if (parent === 'Max speed' && line.header === 'Forward') out.forward_speed = speed(line.value);
    else if (parent === 'Max speed' && line.header === 'Backward') out.reverse_speed = speed(line.value);
    else if (line.header === 'Weight') out.weight = range(line.value) ?? constant(line.value);
    else if (line.header === 'Engine power') out.engine_power = range(line.value);
    else if (line.header === 'Power-to-weight ratio') out.power_to_weight = range(line.value);
  });
  // Gun handling of the main gun.
  const gun = lines(mainWeapon(html, gunName));
  gun.forEach((line, i) => {
    const parent = gun.slice(0, i).reverse().find((l) => l.kind === 'line')?.header;
    const value = line.value == null ? null : strip(line.value);
    if (line.kind === 'line' && line.header === 'Reload' && value) out.reload = reload(value);
    else if (line.kind === 'subline' && parent === 'Reload' && value) out.reload = reload(value);
    else if (line.header === 'Vertical guidance' && value) {
      const [minimum, maximum] = value.replace('°', '').split('/').map(number);
      out.vertical_guidance = { minimum, maximum, unit: '°' };
    } else if (line.kind === 'subline' && parent === 'Turret Rotation Speed' && line.value) {
      if (line.header === 'Horizontal') out.turret_horizontal = range(line.value);
      if (line.header === 'Vertical') out.turret_vertical = range(line.value);
    }
  });
  return { ...out, ...extra };
}

/** The main gun's ammunition of a ground vehicle page, in the format of the ground tables. */
export function parseGroundAmmunition(html) {
  const part = section(html, 'weapon').split('<div class="game-unit_weapon">')[1];
  if (!part) return null;
  const [weapon, list = ''] = part.split('<div class="game-unit_belts');
  const name = strip(weapon.match(/game-unit_weapon-title">([\s\S]*?)<\/span>/)?.[1] ?? '');
  // Autocannons list belts; their penetration is the belt's best round.
  const ammunition = /Available belts/.test(list)
    ? belts(list).map((belt) => ({
        name: belt.name,
        type: belt.filling,
        projectile_mass: null,
        muzzle_velocity: null,
        characteristics: [],
        fragmentation_penetration_mm: null,
        penetration_profiles: belt.penetration_mm.length
          ? [{ mechanism: 'Armor penetration (max.)', angles_deg: Object.keys(belt.penetration_mm[0].by_angle).map(Number), penetration_mm: belt.penetration_mm }]
          : [],
      }))
    : shells(list, true).map(({ description, ...shell }) => {
        // Missiles: their speed is the ground tables' muzzle velocity.
        const speed = shell.characteristics.findIndex((c) => c.label === 'Maximum speed');
        if (shell.muzzle_velocity == null && speed >= 0) shell.muzzle_velocity = shell.characteristics.splice(speed, 1)[0].value;
        // The ground tables keep the shell's main penetration only.
        const main = shell.penetration_profiles.find((p) => p.penetration_mm.length);
        shell.penetration_profiles = main ? [main] : [];
        return shell;
      });
  return name && ammunition.length ? { weapon: name, distances_m: distances(list), ammunition } : null;
}

/** Notes in a vehicle's `wiki_refresh` record which game files it now has; `behind`: they contradict its stored card. */
export function noteGame(record = {}, game, behind = false) {
  if (record.game === game) return behind && !record.again && !(record.tries >= TRIES) ? { ...record, again: 1 } : record;
  const { tries, ...rest } = record;
  return { ...rest, game, ...(record.game || behind ? { again: READINGS } : {}) };
}
/** The record after its page was read; `behind`: the page itself does not have the game's current values yet. */
export function noteReading(record, behind = false) {
  const { again = 0, tries = 0, ...rest } = record;
  const left = Math.max(again - 1, behind && tries + 1 < TRIES ? 1 : 0);
  return { ...rest, ...(left ? { again: left } : {}), ...(behind ? { tries: tries + 1 } : {}) };
}
/** The pages to read in this run, in order: [{ id, waiting, … }] with the `wiki_refresh` records. */
export function readingOrder(vehicles, history) {
  const rank = (v) => (v.waiting ? 0 : history[v.id]?.again ? 1 : 2);
  const sorted = vehicles.map((v) => ({ ...v, rank: rank(v) })).sort((a, b) => a.rank - b.rank
    || (history[a.id]?.attempted_at ?? '').localeCompare(history[b.id]?.attempted_at ?? '') || a.id.localeCompare(b.id));
  return [...sorted.filter((v) => v.rank < 2).slice(0, URGENT_LIMIT), ...sorted.filter((v) => v.rank === 2).slice(0, LIMIT)];
}

async function main() {
  await mkdir('artifacts/wiki-units', { recursive: true });
  const only = new Set(process.argv.slice(2));
  const read = async (file) => JSON.parse(await readFile(`Data/${file}`, 'utf8'));
  const specs = await read('vehicle-specifications.json');
  const history = specs.wiki_refresh ??= {};
  const ammo = await read('vehicle-ammunition.json');
  const loadouts = await read('aircraft-loadouts.json');
  const dependencies = await read('modification-dependencies.json');
  // Gun names as the game shows them in Chinese, from the snapshot's weapon names.
  const index = JSON.parse(await readFile('Data/datamine/vehicles/index.json', 'utf8').catch(() => '{}'));
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  const chinese = new Map();
  try {
    const response = await fetch(`https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/lang.vromfs.bin_u/lang/units_weaponry.csv`, { signal: AbortSignal.timeout(120000) });
    if (response.ok) for (const { en, zh } of weaponLocales(await response.text()).values()) if (en && zh && !chinese.has(en.toLowerCase())) chinese.set(en.toLowerCase(), zh);
  } catch {}
  const zh = (name) => {
    const twin = String(name ?? '').match(/^(?:Turret — )?(\d+)\s*[x×]\s*(.+)$/);
    const found = chinese.get((twin ? twin[2] : String(name ?? '')).toLowerCase());
    return found && (twin ? `${twin[1]} × ${found}` : found);
  };

  // Vehicles of the trees missing an entry in any of the files their type has. Entries the later steps
  // built from the game files ("source": "datamine") stand in until the wiki has the page. Ground
  // ammunition always comes from the game files (update-ground-ammunition.mjs).
  const fromGame = (entry) => !entry || entry.source === 'datamine';
  const gameFirst = process.env.GAME_FIRST === '1';
  // Without the game's tables the pages are read in turn only.
  const game = gameFirst && !only.size ? await gameTables(commit).catch((error) => { console.warn(`no game tables: ${error.message}`); }) : null;
  const entries = new Map((index.entries ?? []).map((entry) => [entry.id, entry]));
  const known = new Map();
  const todo = [];
  const modFiles = {};
  for (const file of TREE_FILES) {
    const type = file.replace('.json', '').split('-')[1];
    const modsFile = file.replace('.json', '-mods.json');
    const mods = (modFiles[modsFile] = await read(modsFile));
    for (const v of (await read(file)).vehicles) {
      const id = v.unit_id;
      const missing =
        fromGame(specs.vehicles[id]) ||
        (NAVAL.includes(type) && fromGame(ammo.vehicles[id])) ||
        (AIR.includes(type) && !loadouts.vehicles[id]) ||
        (mods.vehicles[id] && !dependencies.vehicles[id]) ||
        (fromGame(mods.vehicles[id]) && !(v.group_id && !fromGame(mods.vehicles[v.group_id])));
      if (game && entries.has(id)) {
        const texts = await game.files(entries.get(id));
        const facts = AIR.includes(type) ? game.aircraft(id, texts, type === 'helicopter') : null;
        if (facts) known.set(id, facts);
        const behind = !!facts && !!specs.vehicles[id] && behindGame(wikiRecord(specs.vehicles[id], specs.game_overrides?.[id]), facts.card, facts.facts).length > 0;
        history[id] = noteGame(history[id], game.fingerprint(id, texts), behind);
      }
      // Nightly the game files fill the other tables, and a page that was read has given what it has.
      const waiting = gameFirst ? !history[id]?.refreshed_at && (fromGame(specs.vehicles[id]) || (AIR.includes(type) && !loadouts.vehicles[id])) : missing;
      if (only.size ? only.has(id) : missing || gameFirst) todo.push({ id, type, name: v.vehicle, modsFile, waiting });
    }
  }
  const done = [], waiting = [];
  const queue = readingOrder(todo, history);
  const urgent = { waiting: todo.filter((v) => v.waiting).length, changed: todo.filter((v) => !v.waiting && history[v.id]?.again).length };
  const started = Date.now();
  let failures = 0, count = 0;
  for (const { id, type, name, modsFile } of queue) {
    if (failures >= FAILURES || Date.now() - started > READING_MS) break;
    count++;
    history[id] = { ...history[id], attempted_at: new Date().toISOString(), status: 'unavailable' };
    let html;
    try {
      html = await page(id);
    } catch (error) {
      waiting.push(`${id} (${error.message})`);
      failures++;
      continue;
    }
    failures = 0;
    if (!html) {
      waiting.push(`${id} (no wiki page yet)`);
      continue;
    }
    const base = { vehicle: name, source_url: `https://wiki.warthunder.com/unit/${id}`, fetch_status: 'OK' };
    const got = [];
    if (type === 'ground') {
      const spec = parseGroundPage(html, specs.vehicles[id]?.main_gun?.name);
      if (spec) {
        if (spec.main_gun?.name && zh(spec.main_gun.name)) spec.main_gun.name_zh = zh(spec.main_gun.name);
        specs.vehicles[id] = { ...base, ...spec };
        got.push('specifications');
      }
      const gun = parseGroundAmmunition(html);
      if (gun) {
        ammo.vehicles[id] = { ...base, ...gun };
        got.push('ammunition');
      }
    } else if (AIR.includes(type)) {
      const spec = parseAircraftPage(html);
      if (spec && (spec.maximum_speed || spec.climb_rate)) {
        for (const g of spec.armament ?? []) if (zh(g.name)) g.name_zh = g.name.startsWith('Turret — ') ? `炮塔 — ${zh(g.name)}` : zh(g.name);
        specs.vehicles[id] = { ...base, ...spec };
        got.push('specifications');
      }
      const load = parseLoadouts(html);
      loadouts.vehicles[id] = load
        ? { vehicle: name, vehicle_type: type, source_url: base.source_url, ...load }
        : { vehicle: name, vehicle_type: type, source_url: base.source_url, fetch_status: '官网页面没有悬挂武器表', maximum_load: null, wing_load_maximum: null, maximum_imbalance: null, slot_count: 0, weapons: [] };
      got.push('loadouts');
    } else {
      const parsed = parseNavalPage(html);
      if (parsed) {
        for (const g of [...parsed.specifications.armament, ...(parsed.specifications.additional_armament ?? []).flatMap((s) => s.items)]) if (zh(g.name)) g.name_zh = zh(g.name);
        specs.vehicles[id] = { ...base, ...parsed.specifications };
        got.push('specifications');
        if (parsed.ammunition.length) {
          ammo.vehicles[id] = { ...base, naval: true, weapons: parsed.ammunition };
          got.push('ammunition');
        }
      }
    }
    const categories = parseMods(html);
    if (categories?.length) {
      const all = categories.flatMap((c) => c.mods);
      modFiles[modsFile].vehicles[id] = {
        vehicle: name,
        source_url: base.source_url,
        categories,
        mod_count: all.length,
        total_research_rp: all.reduce((s, m) => s + (m.research_rp ?? 0), 0),
        total_purchase_sl: all.reduce((s, m) => s + (m.purchase_sl ?? 0), 0),
      };
      got.push('modifications');
      // Prerequisites: the button of a modification names the one it needs (data-mod-req-id).
      const needs = {};
      for (const [button, mod] of html.matchAll(/<button\b[^>]*\bdata-mod-id="([^"]+)"[^>]*>/g)) {
        const prerequisite = button.match(/\bdata-mod-req-id="([^"]+)"/);
        if (prerequisite) needs[mod] = [prerequisite[1]];
      }
      dependencies.vehicles[id] = needs;
      dependencies.vehicle_count = Object.keys(dependencies.vehicles).length;
    }
    if (got.length) {
      done.push(`${id}: ${got.join(', ')}`);
      const facts = known.get(id);
      const behind = !!facts && got.includes('specifications') && behindGame(specs.vehicles[id], facts.card, facts.facts).length > 0;
      history[id] = { ...noteReading(history[id], behind), refreshed_at: new Date().toISOString(), status: 'ok', fields: got };
    }
    else waiting.push(`${id} (page without details)`);
  }
  for (const [file, data] of [['vehicle-specifications.json', specs], ['vehicle-ammunition.json', ammo], ['aircraft-loadouts.json', loadouts], ['modification-dependencies.json', dependencies], ...Object.entries(modFiles)])
    await writeFile(`Data/${file}`, JSON.stringify(data, null, 2) + '\n');
  console.log(`new vehicles from the wiki: ${done.length} filled, ${waiting.length} waiting (${urgent.waiting} without a page's data, ${urgent.changed} changed in the game)${todo.length > count ? `, ${todo.length - count} for later runs` : ''}`);
  for (const line of [...done, ...waiting.map((w) => `waiting ${w}`)]) console.log(line);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
