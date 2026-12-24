// Adds protection, optics and main gun details from the official War Thunder Wiki unit pages to
// Data/vehicle-specifications.json (ground vehicles). Pages are cached under artifacts/wiki-units.
// Usage: node tools/update-ground-specs-wiki.mjs [unit_id ...]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const cacheDir = 'artifacts/wiki-units';
const strip = (html) =>
  html
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
const unescape = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const features = (html) =>
  [...html.matchAll(/class="game-unit_feature"[^>]*>[\s\S]*?<span>([^<]+)<\/span>/g)].map((m) => strip(m[1]));
const integer = (s) => (s == null ? null : Number(s.replace(/[^\d]/g, '')) || null);
function chars(html) {
  const out = {};
  for (const m of html.matchAll(
    /<span class="game-unit_chars-header">([^<]*)<\/span>\s*<span class="game-unit_chars-value">([\s\S]*?)<\/span>\s*<\/div>/g,
  ))
    out[strip(m[1])] = strip(m[2]);
  for (const m of html.matchAll(
    /<div class="game-unit_chars-subline">\s*<span>([^<]*)<\/span>\s*<span class="game-unit_chars-value">([\s\S]*?)<\/span>\s*<\/div>/g,
  ))
    out[strip(m[1])] = strip(m[2]);
  return out;
}
function block(html, name) {
  const start = html.indexOf(`<div class="block-header">${name}</div>`);
  if (start < 0) return '';
  const next = html.indexOf('<div class="block-header">', start + 10);
  return html.slice(start, next < 0 ? undefined : next);
}
const crew = ['gunner', 'commander', 'driver'];
function tableRow(html, label) {
  const at = html.indexOf(`>${label}</div>`);
  if (at < 0) return null;
  const rest = html.slice(at + label.length);
  const end = rest.indexOf('class="form-text');
  const row = (end < 0 ? rest : rest.slice(0, end)).split('<div class="gunit_specs-table_row">')[1];
  if (!row) return null;
  const cells = [...row.matchAll(/<div>([\s\S]*?)<\/div>/g)].map((m) => {
    const value = strip(m[1].replace(/ data-feature-popover="[^"]*"/g, ''));
    return value === '—' || value === '' ? null : value;
  });
  return Object.fromEntries(crew.map((who, i) => [who, cells[i] ?? null]));
}

/**
 * The part of the page about the main gun. Vehicles with missiles or rockets list those first, so it is the
 * weapon called `name` (the game's main gun), else the first gun, else the first weapon (missile carriers).
 */
export function mainWeapon(html, name) {
  const start = html.search(/<div id="weapon"[\s>]/);
  if (start < 0) return '';
  const end = html.slice(start + 10).search(/<div id="(?:specification|weapon|economy)"[\s>]/);
  const weapons = html.slice(start, end < 0 ? undefined : start + 10 + end).split('<div class="game-unit_weapon">').slice(1)
    .map((part) => part.split('<div class="game-unit_belts')[0]);
  const title = (weapon) => strip(weapon.match(/game-unit_weapon-title">([\s\S]*?)<\/span>/)?.[1] ?? '');
  return (name && weapons.find((weapon) => title(weapon) === name))
    || weapons.find((weapon) => /\b(?:cannon|gun|howitzer|mortar)\b/i.test(title(weapon)) && !/machine ?gun/i.test(title(weapon)))
    || weapons[0] || '';
}

/** The extra details of one wiki unit page, or null when the page has no specification section. */
export function parseUnitPage(html, gunName) {
  const specStart = html.indexOf('<div id="specification">');
  if (specStart < 0) return null;
  const weaponStart = html.indexOf('<div id="weapon"', specStart);
  const spec = html.slice(specStart, weaponStart < 0 ? undefined : weaponStart);
  const survival = block(spec, 'Survivability and armour');
  const [armourPart, supportPart = ''] = survival.split('>Support systems<');
  const survivalChars = chars(survival);
  const protection = {
    hull: survivalChars.Hull?.replace(/\s*mm$/, '') ?? null,
    turret: survivalChars.Turret?.replace(/\s*mm$/, '') ?? null,
    visibility: integer(survivalChars.Visibility),
    crew: integer(survivalChars.Crew),
    features: features(armourPart),
    support: features(supportPart),
  };
  const opticsHtml = block(spec, 'Optics');
  let resolution = null;
  const popover = opticsHtml.match(/gunit_specs-table_btn[^"]*" data-feature-popover="([^"]*Optics resolution[^"]*)"/);
  if (popover) {
    const cells = [...unescape(popover[1]).matchAll(/<div[^>]*>([^<]*)<\/div>/g)]
      .map((m) => m[1].trim())
      .filter(Boolean);
    const values = cells.slice(cells.indexOf('Driver') + 1, cells.indexOf('Driver') + 4);
    if (values.length === 3)
      resolution = Object.fromEntries(crew.map((who, i) => [who, /^\d+x\d+$/.test(values[i]) ? values[i] : null]));
  }
  const optics = opticsHtml
    ? {
        features: features(opticsHtml.split('gunit_specs-table')[0]),
        zoom: tableRow(opticsHtml, 'Optics zoom'),
        device: tableRow(opticsHtml, 'Optical device'),
        resolution,
      }
    : null;
  let mainGun = null;
  if (weaponStart >= 0) {
    const weapon = mainWeapon(html, gunName);
    if (weapon) {
      const title = weapon.match(/game-unit_weapon-title">([\s\S]*?)<\/span>/);
      const weaponChars = chars(weapon);
      mainGun = {
        name: title ? strip(title[1]) : null,
        features: features(weapon),
        ammunition: integer(weaponChars.Ammunition),
        first_order: integer(weaponChars['First-order']),
      };
    }
  }
  return { protection, optics, main_gun: mainGun };
}

export async function page(id) {
  const file = `${cacheDir}/${id}.html`;
  try {
    return await readFile(file, 'utf8');
  } catch {}
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(`https://wiki.warthunder.com/unit/${id}`, {
        headers: { 'User-Agent': 'WTWIKI-specs (+https://wtwiki.pw)' },
        signal: AbortSignal.timeout(30000),
      });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const html = await response.text();
      if (!html.includes('game-unit')) throw new Error('Not a unit page (blocked?)');
      await writeFile(file, html);
      return html;
    } catch (error) {
      if (attempt >= 3) throw new Error(`${id}: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
    }
  }
}

async function main() {
  await mkdir(cacheDir, { recursive: true });
  const path = 'Data/vehicle-specifications.json';
  const data = JSON.parse(await readFile(path, 'utf8'));
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(data.vehicles);
  let cursor = 0, done = 0;
  const failed = [];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (cursor < ids.length) {
        const id = ids[cursor++];
        try {
          const html = await page(id);
          const extra = html && parseUnitPage(html, data.vehicles[id]?.main_gun?.name);
          if (extra) Object.assign(data.vehicles[id], extra);
          else failed.push(`${id}: no specification`);
        } catch (error) {
          failed.push(error.message);
        }
        if (++done % 100 === 0) console.log(`${done} / ${ids.length}`);
      }
    }),
  );
  data.extra_source = 'https://wiki.warthunder.com/unit/<unit_id> (Survivability and armour, Optics, Armaments)';
  data.extra_generated_at = new Date().toISOString();
  await writeFile(path, JSON.stringify(data, null, 2) + '\n');
  console.log(`done ${ids.length - failed.length} / ${ids.length}`);
  if (failed.length) console.log(failed.slice(0, 20).join('\n'));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
