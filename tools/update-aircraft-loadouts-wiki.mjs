// Rebuilds the base of Data/aircraft-loadouts.json from the official wiki unit pages: the custom
// loadout grid ("List of available weapons": name, weight, icon, slots, parameters) or, for older
// aircraft, the preset setups ("Setup 1: 4 × … bomb"). Fields other tools add to a weapon
// (battle-zone damage, release limits, seeker ranges, …) are kept for weapons whose name is
// unchanged; run the overlay tools afterwards (see datamine-auto-update.mjs SITE_DATA).
// Pages are cached under artifacts/wiki-units; pass --refresh to fetch them again.
// Usage: node tools/update-aircraft-loadouts-wiki.mjs [--refresh] [unit_id ...]
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { page } from './update-ground-specs-wiki.mjs';

const unescape = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const text = (html) =>
  html
    .replace(/ data-feature-popover="[^"]*"/g, '')
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
function parameters(popover) {
  const html = unescape(popover);
  return [
    ...html.matchAll(
      /<div class="game-unit_chars-header">([\s\S]*?)<\/div>\s*<div class="game-unit_chars-value">([\s\S]*?)<\/div>/g,
    ),
  ].map((m) => ({ label: text(m[1]), value: text(m[2]) }));
}
function block(html, name) {
  const start = html.indexOf(`<div class="block-header">${name}</div>`);
  if (start < 0) return '';
  const next = html.indexOf('<div class="block-header">', start + 10);
  return html.slice(start, next < 0 ? undefined : next);
}

/** The suspended armament of a wiki unit page: a slot grid, preset setups, or null. */
export function parseLoadouts(html) {
  const section = block(html, 'Suspended armament');
  if (!section) return null;
  const tableStart = section.indexOf('game-unit_slot-list');
  if (tableStart >= 0) {
    const value = (label) => {
      const m = section.match(
        new RegExp(`<span>${label}</span>\\s*<span class="game-unit_chars-value">([^<]*)</span>`),
      );
      return m ? text(m[1]) : null;
    };
    const max = section.match(/<span class="game-unit_chars-header">Max weight<\/span>\s*<span class="game-unit_chars-value">([^<]*)<\/span>/);
    const table = section.slice(tableStart, section.indexOf('</table>', tableStart));
    const columns = Number(table.match(/<th colspan="(\d+)">Slot<\/th>/)?.[1] ?? 0);
    const weapons = [];
    for (const row of table.matchAll(/<tr><td>([\s\S]*?)<\/tr>/g)) {
      const cells = [...`<td>${row[1]}`.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
      const popover = cells[0].match(/data-feature-popover="([^"]*)"/);
      const slots = cells.slice(2);
      const icons = slots.map((cell) => cell.match(/<img src="([^"]+)"/)?.[1] ?? null);
      weapons.push({
        // Combined rows (pod + missile) are separated by a line break; the names join them directly,
        // as the name dictionary and the seeker-range matching expect.
        name: text(cells[0].replace(/<br\s*\/?>/g, '')),
        weight: text(cells[1]) || null,
        icon_url: icons.find(Boolean) ?? null,
        available_slots: icons.flatMap((icon, i) => (icon ? [i + 1] : [])),
        parameters: popover ? parameters(popover[1]) : [],
      });
    }
    // The same load on other pylons (or on a conformal tank) is a second row with the same name:
    // one entry with all its slots.
    const merged = new Map();
    for (const weapon of weapons) {
      const first = merged.get(weapon.name);
      if (!first) merged.set(weapon.name, weapon);
      else first.available_slots = [...new Set([...first.available_slots, ...weapon.available_slots])].sort((a, b) => a - b);
    }
    return {
      fetch_status: 'OK',
      maximum_load: max ? text(max[1]) : null,
      wing_load_maximum: value('Maximum'),
      maximum_imbalance: value('Max. difference'),
      slot_count: columns,
      weapons: [...merged.values()],
    };
  }
  // Preset setups: each line of a setup is one weapon entry; the same line in several setups is
  // listed once with all their names.
  const weapons = new Map();
  for (const setup of section.matchAll(
    /<span class="game-unit_chars-header[^"]*">([^<]*)<\/span>\s*<span class="game-unit_chars-value[^"]*">([\s\S]*?)<\/span>\s*<\/div>/g,
  )) {
    const name = text(setup[1]);
    for (const part of setup[2].split(/<br\s*\/?>/)) {
      const label = text(part);
      if (!label) continue;
      const popover = part.match(/data-feature-popover="([^"]*)"/);
      const entry = weapons.get(label) ?? {
        name: label,
        weight: null,
        icon_url: null,
        available_slots: [],
        parameters: popover ? parameters(popover[1]) : [],
        preset_names: [],
      };
      entry.preset_names.push(name);
      weapons.set(label, entry);
    }
  }
  if (!weapons.size) return null;
  return {
    fetch_status: 'OK（官网预设方案）',
    maximum_load: null,
    wing_load_maximum: null,
    maximum_imbalance: null,
    slot_count: 0,
    weapons: [...weapons.values()],
  };
}

const BASE = ['name', 'weight', 'icon_url', 'available_slots', 'parameters', 'preset_names'];
if (process.argv[1]?.endsWith('update-aircraft-loadouts-wiki.mjs')) {
  await mkdir('artifacts/wiki-units', { recursive: true });
  const args = process.argv.slice(2);
  const refresh = args.includes('--refresh');
  let ids = args.filter((a) => !a.startsWith('--'));
  const countries = JSON.parse(await readFile('Data/countries.json', 'utf8')).countries.map((c) => c.code);
  const types = new Map();
  for (const country of countries)
    for (const type of ['aviation', 'helicopter'])
      for (const v of JSON.parse(await readFile(`Data/${country}-${type}.json`, 'utf8')).vehicles)
        types.set(v.unit_id, { type, name: v.vehicle });
  if (!ids.length) ids = [...types.keys()];
  const file = 'Data/aircraft-loadouts.json';
  const data = JSON.parse(await readFile(file, 'utf8'));
  const failed = [];
  let cursor = 0, updated = 0, unchanged = 0, added = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (cursor < ids.length) {
        const id = ids[cursor++];
        try {
          if (refresh) await rm(`artifacts/wiki-units/${id}.html`, { force: true });
          const html = await page(id);
          const parsed = html && parseLoadouts(html);
          const old = data.vehicles[id];
          if (!parsed) {
            // No suspended armament on the page: keep what there is (presets from the game data).
            if (!old) {
              data.vehicles[id] = {
                vehicle: types.get(id)?.name ?? id,
                vehicle_type: types.get(id)?.type ?? 'aviation',
                source_url: `https://wiki.warthunder.com/unit/${id}`,
                fetch_status: '官网页面没有悬挂武器表',
                maximum_load: null,
                wing_load_maximum: null,
                maximum_imbalance: null,
                slot_count: 0,
                weapons: [],
              };
              added++;
            }
            continue;
          }
          // Vehicles with a single fixed missile preset are built from the game data instead.
          if (old?.mounting_type) continue;
          // Keep what other tools added to a weapon whose name is unchanged; their parameters
          // (seeker ranges, man-in-the-loop, thrust vectoring) come back when those tools run.
          const previous = new Map((old?.weapons ?? []).map((w) => [w.name, w]));
          // A renamed weapon (the wiki now calls the G.P. 500 lb Mk.IV a Mk.III) is the old entry
          // with the same count, weight, slots and setups that no longer exists by name.
          const shape = (w) =>
            JSON.stringify([w.name.match(/^\d+ ×/)?.[0] ?? '', w.weight, w.available_slots, w.preset_names ?? null]);
          const names = new Set(parsed.weapons.map((w) => w.name));
          const renamed = new Map();
          for (const w of old?.weapons ?? [])
            if (!names.has(w.name)) renamed.set(shape(w), renamed.has(shape(w)) ? null : w);
          const weapons = parsed.weapons.map((weapon) => {
            const before = previous.get(weapon.name) ?? renamed.get(shape(weapon)) ?? undefined;
            const extra = before
              ? Object.fromEntries(Object.entries(before).filter(([k]) => !BASE.includes(k)))
              : {};
            return { ...weapon, ...extra };
          });
          const same =
            old &&
            JSON.stringify(old.weapons.map((w) => BASE.map((k) => w[k] ?? null))) ===
              JSON.stringify(weapons.map((w) => BASE.map((k) => w[k] ?? null)));
          data.vehicles[id] = {
            ...(old ?? {}),
            vehicle: old?.vehicle ?? types.get(id)?.name ?? id,
            vehicle_type: old?.vehicle_type ?? types.get(id)?.type ?? 'aviation',
            source_url: `https://wiki.warthunder.com/unit/${id}`,
            ...parsed,
            weapons,
          };
          if (!old) added++;
          else if (same) unchanged++;
          else updated++;
        } catch (error) {
          failed.push(`${id}: ${error.message}`);
        }
      }
    }),
  );
  data.generated_at = new Date().toISOString();
  data.parsed_vehicle_count = Object.values(data.vehicles).filter((v) => v.weapons?.length).length;
  data.vehicle_count = Object.keys(data.vehicles).length;
  await writeFile(file, JSON.stringify(data, null, 2) + '\n');
  console.log(`unchanged ${unchanged}, updated ${updated}, added ${added}, failed ${failed.length}`);
  if (failed.length) console.log(failed.slice(0, 20).join('\n'));
}
