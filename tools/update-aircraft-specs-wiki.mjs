// Flight performance, general characteristics, limits and fixed guns of aircraft and helicopters
// from the official War Thunder Wiki unit pages, into Data/vehicle-specifications.json (same
// per-mode value format as the ground vehicles). Pages are cached under artifacts/wiki-units.
// Usage: node tools/update-aircraft-specs-wiki.mjs [unit_id ...]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { page } from './update-ground-specs-wiki.mjs';

const strip = (html) =>
  html
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
const number = (s) => {
  const m = s?.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
};
// A value either has per-mode spans (reference = fully upgraded, basic = stock) or is one text.
function value(html) {
  const pick = (cls) => {
    const m = html.match(new RegExp(`class="show-char-${cls}(?: [^"]*)?">([^<]*)<`));
    return m ? number(m[1]) : null;
  };
  const unit = strip(html.replace(/<span class="show-char[^>]*>[^<]*<\/span>/g, ''));
  const rb = [pick('rb-mod-basic'), pick('rb-mod-ref')],
    ab = [pick('ab-mod-basic'), pick('ab-mod-ref')];
  if (rb.every((n) => n != null) && ab.every((n) => n != null)) {
    const range = ([a, b]) => ({ minimum: Math.min(a, b), maximum: Math.max(a, b) });
    return { ab: range(ab), rb: range(rb), sb: range(rb), unit };
  }
  return strip(html);
}
function lines(html) {
  const out = [];
  for (const m of html.matchAll(
    /<div class="game-unit_chars-(line|subline)">\s*([\s\S]*?)<\/div>/g,
  )) {
    const header = m[2].match(/<span class="game-unit_chars-header">([\s\S]*?)<\/span>\s*(?=<span class="game-unit_chars-(?:value|info)">|$)/);
    const sub = m[2].match(/^<span>([\s\S]*?)<\/span>\s*(?=<span class="game-unit_chars-value">)/);
    const val = m[2].match(/<span class="game-unit_chars-value">([\s\S]*)<\/span>\s*$/);
    const info = m[2].match(/<span class="game-unit_chars-info">([\s\S]*?)<\/span>/);
    out.push({
      kind: m[1],
      header: header ? strip(header[1]) : sub ? strip(sub[1]) : '',
      value: val ? val[1] : null,
      info: info ? strip(info[1]) : null,
    });
  }
  return out;
}
function block(html, name) {
  const start = html.indexOf(`<div class="block-header">${name}</div>`);
  if (start < 0) return '';
  const next = html.indexOf('<div class="block-header">', start + 10);
  return html.slice(start, next < 0 ? undefined : next);
}
const keys = {
  'Rate of Climb': 'climb_rate',
  'Turn time': 'turn_time',
  'Max altitude': 'max_altitude',
  'Takeoff Run': 'takeoff_run',
  Crew: 'crew',
  Engine: 'engine',
  Length: 'length',
  Wingspan: 'wingspan',
  'Main rotor diameter': 'rotor_diameter',
  'Wing Loading': 'wing_loading',
  'Base weight': 'base_weight',
  'Fuel in main tanks': 'fuel',
  'Max Speed Limit (IAS)': 'speed_limit',
  'Mach Number Limit': 'mach_limit',
  'G limit': 'g_limit',
  'Gear Speed Limit (IAS)': 'gear_speed_limit',
};

const unescape = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
/**
 * The belts of one gun: filling ("API-T/AP/AP/I"), the full name of each round type, and the
 * belt's penetration by distance and angle (the same layout as the ground ammunition tables).
 */
export function belts(html) {
  const table = html.match(/<table class="game-unit_belt-list">([\s\S]*?)<\/table>/);
  if (!table) return [];
  const out = [];
  for (const row of table[1].matchAll(/<tr><td>([\s\S]*?)<\/tr>/g)) {
    const cells = [...`<td>${row[1]}`.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    const popover = cells[0].match(/data-feature-popover="([^"]*)"/);
    const outer = popover ? unescape(popover[1]) : '';
    const inner = outer.match(/data-bs-content="([^"]*)"/);
    const penetration = [];
    if (inner) {
      const t = unescape(inner[1]);
      const angles = [...t.matchAll(/<th[^>]*>(\d+)°<\/th>/g)].map((m) => m[1]);
      for (const r of t.matchAll(/<tr><th[^>]*>([\d,]+)\s*m<\/th>([\s\S]*?)<\/tr>/g)) {
        const values = [...r[2].matchAll(/<td>([^<]*)<\/td>/g)].map((m) => number(m[1]));
        if (values.length === angles.length)
          penetration.push({
            distance_m: number(r[1]),
            by_angle: Object.fromEntries(angles.map((a, i) => [a, values[i]])),
          });
      }
    }
    const legend = outer.replace(/data-bs-content="[^"]*"/, '');
    const rounds = [...legend.matchAll(/<li>([^:<]+):\s*([^<]+)<\/li>/g)].map((m) => ({ code: m[1].trim(), name: m[2].trim() }));
    out.push({
      name: strip(cells[0].replace(/ data-feature-popover="[^"]*"/g, '')),
      filling: strip(cells[1] ?? '') || null,
      rounds,
      penetration_mm: penetration,
    });
  }
  return out;
}

/** The specification of an aircraft or helicopter wiki page, or null without one. */
export function parseAircraftPage(html) {
  const specStart = html.indexOf('<div id="specification">');
  if (specStart < 0) return null;
  const weaponStart = html.indexOf('<div id="weapon"', specStart);
  const spec = html.slice(specStart, weaponStart < 0 ? undefined : weaponStart);
  const out = { aircraft: true };
  const all = lines(spec);
  all.forEach((line, i) => {
    if (line.header === 'Max speed') {
      const next = all[i + 1];
      if (next?.kind === 'subline' && next.value) {
        out.maximum_speed = value(next.value);
        out.max_speed_altitude = number(next.header);
      }
    } else if (line.header === 'Flap Speed Limit (IAS)') {
      // One kind of flaps: the value is on the line itself (the next one is the gear's). Else it is on the subline,
      // and the line says which flaps the values are for: "L / T / C" (landing, take-off, combat), or fewer.
      const limit = line.value ?? (all[i + 1]?.kind === 'subline' ? all[i + 1].value : null);
      if (limit) {
        out.flap_speed_limit = strip(limit);
        if (line.info) out.flap_speed_positions = line.info.split('/').map((s) => s.trim());
      }
    } else if (keys[line.header] && line.value != null) {
      const key = keys[line.header];
      out[key] = key === 'crew' ? number(strip(line.value)) : value(line.value);
    }
  });
  const flaps = spec.match(/<div class="gunit_specs-table">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/);
  if (flaps) {
    const names = [...flaps[1].matchAll(/<div>([^<]*)<br>([^<]*)<\/div>/g)].map((m) => `${m[1]} ${m[2]}`.trim());
    const marks = [...flaps[1].matchAll(/<i class="bi [^"]*(check-circle|x-circle)[^"]*"><\/i>/g)].map((m) => m[1] === 'check-circle');
    if (names.length && names.length === marks.length)
      out.flaps = Object.fromEntries(names.map((name, i) => [name, marks[i]]));
  }
  // Fixed guns: the first preset of the offensive and defensive armament.
  out.armament = [];
  if (weaponStart >= 0) {
    const weapons = html.slice(weaponStart);
    for (const [name, role] of [['Offensive armament', 'offensive'], ['Defensive armament', 'defensive']]) {
      const section = block(weapons, name);
      if (!section) continue;
      const first = section.split(/<div id="weapon-preset-[a-z]+-1"/)[0];
      for (const part of first.split('<div class="game-unit_weapon">').slice(1)) {
        const [weapon, beltsHtml = ''] = part.split('<div class="game-unit_belts');
        const title = weapon.match(/game-unit_weapon-title">([\s\S]*?)<\/span>/);
        if (!title) continue;
        const text = strip(title[1]);
        const count = text.match(/^(\d+)\s*×\s*/);
        const chars = Object.fromEntries(lines(weapon).filter((l) => l.value).map((l) => [l.header, strip(l.value)]));
        out.armament.push({
          role,
          name: count ? text.slice(count[0].length) : text,
          count: count ? Number(count[1]) : 1,
          ammunition: number(chars.Ammunition),
          fire_rate: number(chars['Fire rate']),
          burst_mass: number(chars['One-second Burst Mass']),
          belts: belts(beltsHtml),
        });
      }
    }
  }
  return out;
}

if (process.argv[1]?.endsWith('update-aircraft-specs-wiki.mjs')) {
  await mkdir('artifacts/wiki-units', { recursive: true });
  const path = 'Data/vehicle-specifications.json';
  const data = JSON.parse(await readFile(path, 'utf8'));
  const countries = JSON.parse(await readFile('Data/countries.json', 'utf8')).countries.map((c) => c.code);
  let ids = process.argv.slice(2);
  if (!ids.length)
    for (const country of countries)
      for (const type of ['aviation', 'helicopter'])
        for (const v of JSON.parse(await readFile(`Data/${country}-${type}.json`, 'utf8')).vehicles) ids.push(v.unit_id);
  ids = [...new Set(ids)];
  // Weapon names as the game localizes them (English → Chinese).
  const { weaponLocales } = await import('./missile-catalog.mjs');
  const csv = await readFile('artifacts/datamine-expanded/cache/277035c4005078f5d142ec6717e416bbb2300fd4/presets/lang.vromfs.bin_u__lang__units_weaponry.csv', 'utf8');
  const chinese = new Map();
  for (const { en, zh } of weaponLocales(csv).values())
    if (en && zh && !chinese.has(en.toLowerCase())) chinese.set(en.toLowerCase(), zh);
  // Gun rounds of the game data, by the weapon files of each aircraft's flight model.
  const searchKey = (s) => String(s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const ammoIndex = JSON.parse(await readFile('Data/datamine/ammunition/index.json', 'utf8'));
  const vehicleIndex = JSON.parse(await readFile('Data/datamine/vehicles/index.json', 'utf8'));
  const models = new Map(vehicleIndex.entries.filter((e) => e.group === 'aircraft').map((e) => [e.id, e]));
  const gunRounds = new Map();
  for (const entry of ammoIndex.entries) {
    if (entry.group !== 'aircraft') continue;
    for (const file of new Set([entry.file, ...(entry.usedBy ?? []).map((u) => u.file)].map((f) => f.toLowerCase())))
      gunRounds.set(file, [...(gunRounds.get(file) ?? []), entry]);
  }
  const aircraftRounds = async (id) => {
    const model = models.get(id);
    if (!model) return [];
    const text = await readFile('Data' + model.detailUrl, 'utf8');
    const files = new Set([...text.matchAll(/"blk":"([^"]+)"/g)].map(([, blk]) => `aces.vromfs.bin_u/${blk.toLowerCase().replace(/\.blk$/, '.blkx')}`));
    return [...files].flatMap((file) => gunRounds.get(file) ?? []);
  };
  const failed = [];
  let cursor = 0, done = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (cursor < ids.length) {
        const id = ids[cursor++];
        try {
          const html = await page(id);
          const spec = html && parseAircraftPage(html);
          for (const gun of spec?.armament ?? []) {
            // Defensive turrets: "Turret — 2 × 12.7 mm M2 Browning machine gun".
            const turret = gun.name.match(/^Turret — (?:(\d+) × )?(.+)$/);
            const zh = chinese.get((turret ? turret[2] : gun.name).toLowerCase());
            if (zh) gun.name_zh = turret ? `炮塔 — ${turret[1] ? `${turret[1]} × ` : ''}${zh}` : zh;
            for (const belt of gun.belts ?? [])
              for (const round of belt.rounds) {
                const roundZh = chinese.get(round.name.toLowerCase());
                if (roundZh) round.name_zh = roundZh;
              }
            // The round types this gun fires in the game data: the gun files this aircraft refers
            // to, narrowed to the gun with the same Chinese name.
            const gunName = searchKey(zh ?? '');
            const rounds = new Map();
            for (const entry of await aircraftRounds(id))
              if (gunName && searchKey(entry.weapon) === gunName && !rounds.has(entry.nameEn))
                rounds.set(entry.nameEn, {
                  name: entry.name,
                  name_en: entry.nameEn,
                  type: entry.type,
                  muzzle_velocity_ms: entry.speed ?? null,
                  mass_kg: entry.mass ?? null,
                  caliber_mm: entry.caliber == null ? null : Math.round(entry.caliber * 1e4) / 10,
                  explosive_mass_kg: entry.explosiveMass ?? null,
                });
            if (rounds.size) gun.rounds = [...rounds.values()];
          }
          if (spec && (spec.maximum_speed || spec.climb_rate))
            data.vehicles[id] = { vehicle: data.vehicles[id]?.vehicle ?? id, source_url: `https://wiki.warthunder.com/unit/${id}`, fetch_status: 'OK', ...spec };
          else failed.push(`${id}: no flight performance`);
        } catch (error) {
          failed.push(error.message);
        }
        if (++done % 200 === 0) console.log(`${done} / ${ids.length}`);
      }
    }),
  );
  // Ground main guns get their game Chinese name too ("120 mm Rh120 L/55 cannon").
  for (const vehicle of Object.values(data.vehicles)) {
    const gun = vehicle.main_gun;
    if (gun?.name && !gun.name_zh) {
      // Twin mounts: "2 x 35 mm PG99-35-2 cannon".
      const twin = gun.name.match(/^(\d+)\s*[x×]\s*(.+)$/);
      const zh = chinese.get((twin ? twin[2] : gun.name).toLowerCase());
      if (zh) gun.name_zh = twin ? `${twin[1]} × ${zh}` : zh;
    }
  }
  data.aircraft_source ='https://wiki.warthunder.com/unit/<unit_id> (Flight performance, General characteristics, Armaments)';
  data.aircraft_generated_at = new Date().toISOString();
  await writeFile(path, JSON.stringify(data, null, 2) + '\n');
  console.log(`done ${ids.length - failed.length} / ${ids.length}`);
  if (failed.length) console.log(failed.slice(0, 30).join('\n'));
}
