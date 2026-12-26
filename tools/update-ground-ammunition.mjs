// The ammunition tab of every ground tree vehicle, from the game files of the datamine snapshot:
// each of its weapons (main gun, autocannons, missile launchers, machine guns; placeholder weapons and
// smoke launchers left out) with the rounds it can load — the weapon's default ammunition and the
// ammunition modifications the vehicle has — and per round the game data and the penetration table
// of the in-game stat card (distances 10…2000 m, impact angles 0/30/60°):
//   long rods         Lanz-Odermatt;
//   full-calibre shot de Marre (an explosive filler lowers it: penetrationByExplosiveMassModifier);
//   rounds with an armour-power table that table; shaped charges and HESH their fixed power;
//   angles            the plate T with T · slopeEffect(angle, calibre / T) = power (shaped charges: cos).
// The files give no formula for sub-calibre cores (APCR, APDS): those keep the official wiki's table
// for the same round (bullet name, mass and velocity), or show none. A belt shows its best round, so one
// with such a core takes the official table of the same belt: from this vehicle's entry, from another
// vehicle whose belt has the same rounds, else from the official pages (official-ammunition-tables.mjs);
// without one it shows none, never the lower value of its other rounds. These are the formulas of the
// shot simulator (src/shot/game.ts), checked against the stat cards; tests compare the two.
// Replaces the ground entries of Data/vehicle-ammunition.json. Ships and boats are built the same way (their
// wiki entries are kept only without GAME_FIRST=1), with the torpedoes, depth charges, mines, mortars and
// rocket launchers of their ready-made presets as special weapons: the unit file itself does not name those.
// Runs in the nightly datamine update after update-new-vehicles-wiki.mjs (SITE_DATA):
//   node tools/update-ground-ammunition.mjs [unit_id ...]
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { weaponLocales } from './missile-catalog.mjs';
import { TREE_FILES } from './update-tech-trees.mjs';
import { groundSeekerRanges } from './loadout-seeker-ranges.mjs';
import { seekerIrccm } from './update-ground-missile-irccm.mjs';
import { page } from './update-ground-specs-wiki.mjs';
import { beltTable, complete, decides, kinds, officialTables, pagesFor, plausible, signature } from './official-ammunition-tables.mjs';

const REPO = 'gszabi99/War-Thunder-Datamine';
export const DISTANCES = [10, 100, 500, 1000, 1500, 2000];
export const ANGLES = [0, 30, 60];
const list = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);
// A repeated scalar is an array in the BLK JSON; the game reads the first.
const first = (value) => (Array.isArray(value) ? value[0] : value);
const weaponFile = (blk) => `aces.vromfs.bin_u/${blk.toLowerCase().replace(/\.blk$/, '.blkx')}`;
/** Whether a weapon file (or one of its ammunition blocks) holds a projectile. */
const armed = (block) => !!(block?.bullet || block?.rocket || block?.torpedo || block?.bomb);
/** The weapons of a unit file's list, each once with its mounts and rounds; placeholders and smoke launchers left out. */
export function mountedWeapons(list_) {
  const weapons = [];
  for (const w of list(list_)) {
    if (!w?.blk || w.dummy || /dummy_weapon/i.test(w.blk) || w.triggerGroup === 'smoke') continue;
    const file = weaponFile(w.blk), bullets = first(w.bullets) ?? 0;
    const same = weapons.find((x) => x.file === file && x.triggerGroup === w.triggerGroup);
    if (same) {
      same.count++;
      same.bullets += bullets;
    } else weapons.push({ file, triggerGroup: w.triggerGroup, count: 1, bullets });
  }
  return weapons;
}
/**
 * The weapons with every modification researched: a modification may bring its own weapon list (BMP-1P: 9M113
 * for 9M14; LAV-AD: Hydra 70). The game lets it be switched off again, so the weapon it replaces stays: after the
 * better one, before an armament the player chooses (`optional`: a boat's Bofors for its 152 mm gun).
 * `upgrades`: [{ optional, weapons: mountedWeapons(…) }]. The second of such a pair names the first in `beside`.
 */
export function researchedWeapons(stock, upgrades) {
  const same = (a) => (b) => a.file === b.file && a.triggerGroup === b.triggerGroup;
  const result = stock.map((weapon) => ({ ...weapon }));
  for (const { optional, weapons } of upgrades)
    for (const weapon of weapons) {
      const known = result.find(same(weapon));
      if (known) {
        known.bullets = Math.max(known.bullets, weapon.bullets);
        continue;
      }
      const replaced = result.findIndex((old) => old.triggerGroup === weapon.triggerGroup && !weapons.some(same(old)));
      const added = { ...weapon };
      if (replaced < 0) { result.push(added); continue; }
      if (optional) added.beside = result[replaced].file;
      else result[replaced].beside = added.file;
      result.splice(replaced + (optional ? 1 : 0), 0, added);
    }
  return result;
}
/**
 * The stores of a ship's ready-made presets (torpedoes, depth charges, mines, mortars, rocket launchers), each
 * once with its mounts and rounds in the preset that carries most of it. `presets`: the presets' weapon lists.
 */
export function presetWeapons(presets, fixed = []) {
  const known = new Set(fixed), found = new Map();
  for (const weapons of presets) {
    const own = new Map();
    for (const w of list(weapons)) {
      if (!w?.blk || w.dummy || /dummy_weapon|srboc/i.test(w.blk) || w.triggerGroup === 'smoke') continue;
      const file = weaponFile(w.blk);
      if (known.has(file)) continue;
      const entry = own.get(file) ?? own.set(file, { file, triggerGroup: w.triggerGroup, count: 0, bullets: 0 }).get(file);
      entry.count++;
      entry.bullets += first(w.bullets) ?? 0;
    }
    for (const [file, entry] of own) if (!(found.get(file)?.bullets >= entry.bullets)) found.set(file, entry);
  }
  return [...found.values()];
}

// ---- The game's tables and the stat-card formulas ----
/** Tables come as { p0: [x, y], … }, { mod1: [x, y], mod3: [[x, y], [x, y]] } or { pt: [[x, y], …] }. */
export const points = (table) => Object.values(table ?? {}).flatMap((v) => (Array.isArray(v?.[0]) ? v : [v]))
  .filter((p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [p[0], p[1]]).sort((a, b) => a[0] - b[0]);
export function interp(table, x, fallback = 1) {
  if (!table?.length) return fallback;
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++)
    if (x <= table[i][0]) {
      const [x0, y0] = table[i - 1], [x1, y1] = table[i];
      return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  return table[table.length - 1][1];
}
/** A preset's tables by caliber-to-armour ratio: [[ratio, [[angle, value], …]], …]. */
export function tiers(preset, prefix) {
  const of = (block) => points(Object.fromEntries(Object.entries(block).filter(([key]) => key.startsWith(prefix))));
  const found = Object.values(preset ?? {}).filter((v) => v && typeof v === 'object' && !Array.isArray(v) && typeof v.caliberToArmor === 'number')
    .map((v) => [v.caliberToArmor, of(v)]).filter(([, pts]) => pts.length);
  if (!found.length) found.push([1, of(preset)]);
  return found.sort((a, b) => a[0] - b[0]);
}
function tiered(table, ratio, x, fallback = 1) {
  if (!table?.length) return fallback;
  if (ratio <= table[0][0]) return interp(table[0][1], x, fallback);
  for (let i = 1; i < table.length; i++)
    if (ratio <= table[i][0]) {
      const a = interp(table[i - 1][1], x, fallback), b = interp(table[i][1], x, fallback);
      return a + ((b - a) * (ratio - table[i - 1][0])) / (table[i][0] - table[i - 1][0]);
    }
  return interp(table[table.length - 1][1], x, fallback);
}
/** The tables the stat card needs, from config/damagemodel, damage_model/slope_effect and explosive. */
export function statCardTables(damagemodel, slopeFile, explosiveFile) {
  return {
    slope: Object.fromEntries(Object.entries(slopeFile).map(([name, preset]) => [name, tiers(preset, 'slopeEffect')])),
    explosiveMass: points(damagemodel.penetrationByExplosiveMassModifier),
    armorResistance: damagemodel.armorResistance ?? 1900,
    explosives: Object.fromEntries(Object.entries(explosiveFile.explosiveTypes ?? {}).map(([name, v]) => [name, v.strengthEquivalent ?? 1])),
    splashPenetration: points(explosiveFile.explosiveTypeToSplashParams?.explosiveMassToPenetration),
  };
}
const mm = (metres) => (typeof metres === 'number' ? Math.round(metres * 10000) / 10 : undefined);
/** What the stat card reads of one bullet (a guided missile's `rocket` block overrides its shell). */
export function bulletParams(raw) {
  const b = raw.rocket ? { ...raw, ...raw.rocket } : raw;
  const kinetic = b.damage?.kinetic ?? {};
  // Rockets and missiles: their top speed (the stat card's "muzzle velocity").
  const rocket = !!raw.rocket || b.endSpeed !== undefined;
  // A few bullets list their type twice (["he_frag_i", "he_frag_i"]).
  const type = Array.isArray(b.bulletType) ? b.bulletType.find((t) => typeof t === 'string') : b.bulletType;
  const out = { bt: String(type ?? ''), m: b.mass, c: mm(b.caliber), v: rocket ? b.endSpeed ?? b.speed : b.speed ?? b.endSpeed ?? b.startSpeed, slope: b.slopeEffectPreset, rocket };
  if (b.damageCaliber) out.dc = mm(b.damageCaliber);
  if (b.ballisticCaliber) out.bc = mm(b.ballisticCaliber);
  // A few shells give two drag coefficients; the stat card's choice is not known (the first is used, flagged).
  if (typeof b.Cx === 'number') out.cx = b.Cx;
  else if (Array.isArray(b.Cx) && typeof b.Cx[0] === 'number') [out.cx, out.cxPair] = [b.Cx[0], true];
  if (b.damageMass) out.dm = b.damageMass;
  if (kinetic.lanzOdermattWorkingLength)
    out.lo = [kinetic.lanzOdermattMaterial ?? 'tungsten', kinetic.lanzOdermattWorkingLength, kinetic.lanzOdermattDensity, kinetic.lanzOdermattBrinellHardnessNumber ?? 0];
  else if (kinetic.demarreSpeedPow) out.de = [kinetic.demarrePenetrationK ?? 1, kinetic.demarreSpeedPow, kinetic.demarreMassPow, kinetic.demarreCaliberPow];
  // Older rounds give their armour power per distance: { ArmorPower500m: [power, distance] }.
  if (b.armorpower) out.ap = points(Object.fromEntries(Object.entries(b.armorpower).map(([k, v]) => [k, Array.isArray(v) ? [v[1], v[0]] : v])));
  if (b.cumulativeDamage?.armorPower) out.cu = b.cumulativeDamage.armorPower;
  if (b.explosiveMass) out.ex = [b.explosiveType ?? 'tnt', b.explosiveMass];
  if (b.cumulativeByNormal || /hesh/.test(out.bt)) out.hesh = true;
  return out;
}
/** Speed (m/s) after `range` metres: constant drag coefficient in sea-level air, as the stat cards use. */
export function speedAt(b, range) {
  const caliber = (b.bc ?? b.c) / 1000, area = (Math.PI * caliber * caliber) / 4;
  return b.v * Math.exp((-1.225 * (b.cx ?? 0.38) * area * Math.max(range, 0)) / (2 * b.m));
}
const LANZ = { tungsten: [0.994, 134.5, -0.148], depletedUranium: [0.825, 90, -0.0849] };
/** Long-rod penetration (mm) at a speed, Lanz-Odermatt against RHA (BHN 260, 7.85 g/cm³). */
export function lanzOdermatt(b, speed) {
  const [material, length, density, hardness] = b.lo;
  const rho = density / 1000, v = speed / 1000, diameter = b.dc ?? b.c, bhn = 260;
  let a, c;
  if (material === 'steel') {
    a = 1.104;
    c = 9874 * bhn ** 0.3598 * (hardness || 500) ** -0.2342;
  } else {
    const [a0, c0, c1] = LANZ[material] ?? LANZ.tungsten;
    a = a0;
    c = (c0 + c1 * bhn) * bhn;
  }
  return ((length * a) / Math.tanh(0.283 + (0.0656 * length) / diameter)) * Math.sqrt(rho / 7.85) * Math.exp(-c / 1000 / (rho * v * v));
}
/** de Marre penetration (mm) at a speed; an explosive filler weakens the shell. */
export function deMarre(b, speed, tables) {
  const [k, sp, mp, cp] = b.de;
  const mass = b.dm ?? b.m, caliber = b.dc ?? b.c;
  let pen = (k * 100 * speed ** sp * mass ** mp) / (tables.armorResistance ** sp * (caliber / 100) ** cp);
  if (b.ex) pen *= interp(tables.explosiveMass, b.ex[1] / b.m);
  return pen;
}
/** Sub-calibre cores (APCR, APDS): the files give no formula for them. */
export const subCalibre = (b) => !b.lo && !!b.dm && !!b.dc && b.dc < b.c;
/** Kinetic armour power (mm, plate square to it) at `range`, or undefined when the files give no way to compute it. */
export function kineticPower(b, range, tables) {
  if (b.lo) return lanzOdermatt(b, speedAt(b, range));
  if (b.de && !subCalibre(b)) return deMarre(b, speedAt(b, range), tables);
  if (b.ap?.length) return interp(b.ap, range, 0);
  return undefined;
}
function slopeEffect(tables, preset, angleFromNormal, caliberToArmor) {
  const table = preset ? tables.slope[preset] : undefined;
  if (!table) return 1 / Math.max(Math.cos((angleFromNormal * Math.PI) / 180), 0.05);
  return tiered(table, caliberToArmor, 90 - Math.min(Math.max(angleFromNormal, 0), 90));
}
/**
 * Stat-card penetration at an impact angle: the plate T with T · slope(angle, calibre / T) = power. T · slope
 * grows with T, so the root is found by bisection (plain iteration oscillates on steep presets such as APBC).
 */
export function kineticAtAngle(tables, b, power, angleFromNormal) {
  if (!angleFromNormal || !(power > 0)) return power;
  let low = 0, high = power;
  for (let i = 0; i < 60; i++) {
    const t = (low + high) / 2;
    if (t * slopeEffect(tables, b.slope, angleFromNormal, b.c / Math.max(t, 1e-6)) > power) high = t;
    else low = t;
  }
  return (low + high) / 2;
}
const tableOf = (value) => DISTANCES.map((distance) => ({ distance_m: distance, by_angle: Object.fromEntries(ANGLES.map((angle) => [String(angle), value(distance, angle)])) }));
const cosine = (power, angle) => power * Math.cos((angle * Math.PI) / 180);
/**
 * The penetration profiles of a round: kinetic, shaped charge (jet), HESH. A missile's own armour-power
 * table is angled by the cosine on the cards (Starstreak); its kinetic power under its motor is not
 * known from the files (the card's table rises while it accelerates), so a missile computed with de Marre
 * gets no kinetic table.
 */
export function penetrationProfiles(b, tables) {
  if (b.hesh && b.cu) return [{ mechanism: 'HESH', angles_deg: ANGLES, penetration_mm: tableOf(() => Math.round(b.cu)) }];
  if (b.cu) return [{ mechanism: 'Cumulative jet', angles_deg: ANGLES, penetration_mm: tableOf((d, angle) => Math.round(cosine(b.cu, angle))) }];
  if (kineticPower(b, 0, tables) === undefined) return [];
  if (b.rocket) {
    if (!b.ap?.length) return [];
    return [{ mechanism: 'Kinetic', angles_deg: ANGLES, penetration_mm: tableOf((distance, angle) => Math.round(cosine(interp(b.ap, distance, 0), angle))) }];
  }
  return [{ mechanism: 'Kinetic', angles_deg: ANGLES, penetration_mm: tableOf((distance, angle) => Math.round(kineticAtAngle(tables, b, kineticPower(b, distance, tables), angle))) }];
}
/** TNT equivalent (kg) of the filler. */
export const tntOf = (b, tables) => (b.ex ? b.ex[1] * (tables.explosives[b.ex[0]] ?? 1) : 0);

// ---- Names and formatting, as the wiki tables and the game show them ----
const group = (n) => Math.round(n).toLocaleString('en-US');
const trim = (n, digits) => String(Number(n.toFixed(digits)));
export function massText(kg) {
  if (typeof kg !== 'number' || !(kg > 0)) return null;
  return kg >= 1 ? `${trim(kg, 1)} kg` : `${trim(kg * 1000, kg * 1000 >= 10 ? 0 : 1)} g`;
}
const lengthText = (metres) => (metres >= 1000 ? `${trim(metres / 1000, 2)} km` : `${trim(metres, 2)} m`);
/** Missile guidance as the game lists it: seeker, then inertial guidance, satellite navigation and data link. */
export function guidanceText(r) {
  const g = r.guidance ?? {};
  let seeker;
  // Early wire-guided missiles have no guidance type: steered by hand, or kept on the sight line.
  if (!r.guidanceType && r.operated) seeker = r.autoAiming ? 'Semi-Automatic (SACLOS)' : 'Manual (MCLOS)';
  else if (r.guidanceType === 'saclos') seeker = g.beamRider ? 'Beam riding' : 'Semi-Automatic (SACLOS)';
  else if (r.guidanceType === 'mclos') seeker = 'Manual (MCLOS)';
  else if (r.guidanceType === 'optical' || r.guidanceType === 'ir') seeker = 'IR';
  else if (r.guidanceType === 'tv') seeker = 'TV';
  else if (r.guidanceType === 'radar') seeker = g.radarSeeker?.active === false || g.radarSeeker?.semiActive ? 'SARH' : 'ARH';
  else if (r.guidanceType === 'laser') seeker = 'SALH';
  else seeker = r.guidanceType ? String(r.guidanceType).toUpperCase() : null;
  if (!seeker) return null;
  const inertial = g.inertialGuidance;
  return [seeker, inertial && 'IOG', inertial?.gnss && 'GNSS', (inertial?.datalink || g.datalink) && 'DL'].filter(Boolean).join('+');
}

/** `readPage` gives the HTML of a unit's official page (null without one); at most `pageLimit` pages are read. */
export async function main(only = new Set(), { readPage = page, pageLimit = 120 } = {}) {
  const read = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));
  const vehiclesIndex = await read('Data/datamine/vehicles/index.json');
  const ammoIndex = await read('Data/datamine/ammunition/index.json');
  const commit = process.env.DATAMINE_COMMIT || vehiclesIndex.commit;
  if (vehiclesIndex.commit !== commit || ammoIndex.commit !== commit) throw Error(`snapshot mismatch: vehicles ${vehiclesIndex.commit}, ammunition ${ammoIndex.commit}, wanted ${commit}`);
  const cache = `artifacts/ground-ammunition/${commit}`;
  // Ship presets go where build-weapon-usage.mjs looks for them, so each is downloaded once.
  const presetCache = `artifacts/datamine-expanded/cache/${commit}/presets`;
  await Promise.all([cache, presetCache].map((folder) => fs.mkdir(folder, { recursive: true })));
  async function raw(path, text = false, folder = cache) {
    const file = `${folder}/${path.replace(/[\\/]/g, '__')}`;
    try {
      const contents = await fs.readFile(file, 'utf8');
      return text ? contents : JSON.parse(contents);
    } catch {}
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/${path}`, { headers: { 'User-Agent': 'WTWIKI-ground-ammunition' }, signal: AbortSignal.timeout(120000) });
        if (response.status === 404 && folder === presetCache) return null;
        if (!response.ok) throw Error(`HTTP ${response.status}: ${path}`);
        const contents = await response.text();
        await fs.writeFile(file, contents);
        return text ? contents : JSON.parse(contents);
      } catch (error) {
        if (attempt >= 3) throw error;
        await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
      }
    }
  }
  const [weaponryText, modificationNamesText, modificationsFile, wpcost, damagemodel, slopeFile, explosiveFile] = await Promise.all([
    raw('lang.vromfs.bin_u/lang/units_weaponry.csv', true),
    // Ammunition modifications are named here ("12mm_usa_M2HB_API/name" = ".50 API").
    raw('lang.vromfs.bin_u/lang/units_modifications.csv', true),
    raw('char.vromfs.bin_u/config/modifications.blkx'),
    raw('char.vromfs.bin_u/config/wpcost.blkx'),
    raw('aces.vromfs.bin_u/config/damagemodel.blkx'),
    raw('aces.vromfs.bin_u/gamedata/damage_model/slope_effect.blkx'),
    raw('aces.vromfs.bin_u/gamedata/damage_model/explosive.blkx'),
  ]);
  const tables = statCardTables(damagemodel, slopeFile, explosiveFile);
  const locales = new Map([...weaponLocales(modificationNamesText), ...weaponLocales(weaponryText)]);
  // Templates such as "%s mm ammunition belt" are not names.
  const usable = (value) => (value?.en && !/%[sd]/.test(value.en + value.zh) ? value : undefined);
  const locale = (...keys) => keys.filter((key) => typeof key === 'string').map((key) => usable(locales.get(key) ?? locales.get(key.toLowerCase()))).find(Boolean);
  const modDefinitions = modificationsFile.modifications ?? modificationsFile;

  // Weapon file (lower case) → its document in the ammunition snapshot.
  const weaponDocs = new Map();
  for (const entry of ammoIndex.entries) {
    weaponDocs.set(entry.file.toLowerCase(), entry.detailUrl);
    for (const use of entry.usedBy ?? []) weaponDocs.set(use.file.toLowerCase(), `/datamine/ammunition/${commit}/${use.id.replace(/-\d+$/, '')}.json`);
  }
  const documents = new Map();
  const documentOf = async (url) => documents.get(url) ?? documents.set(url, await read('Data' + url)).get(url);

  const ammunition = await read('Data/vehicle-ammunition.json');
  // The official wiki's tables of sub-calibre rounds, by bullet name, mass and velocity. Entries built
  // here keep such a table (penetration_source "wiki"), so later runs still find it.
  const number = (text) => { const v = parseFloat(String(text ?? '').replace(/,/g, '')); return Number.isFinite(v) ? v : undefined; };
  // "900 g" / "4.5 kg" → kilograms.
  const kilograms = (text) => { const v = number(text); return v === undefined ? undefined : /\d\s*g$/.test(String(text).trim()) ? v / 1000 : v; };
  const roundsOf = (vehicle) => (vehicle?.naval ? (vehicle.weapons ?? []).flatMap((w) => w.ammunition ?? []) : vehicle?.ammunition ?? []);
  const wikiRounds = new Map();
  for (const vehicle of Object.values(ammunition.vehicles))
    for (const round of roundsOf(vehicle)) {
      if (vehicle.source === 'datamine' && round.penetration_source !== 'wiki') continue;
      const profile = round.penetration_profiles?.find((p) => p.mechanism === 'Kinetic' && p.penetration_mm?.length);
      if (!profile || String(round.type).includes('/')) continue;
      (wikiRounds.get(round.name) ?? wikiRounds.set(round.name, []).get(round.name))
        .push({ mass: kilograms(round.projectile_mass), speed: number(round.muzzle_velocity), massText: round.projectile_mass, speedText: round.muzzle_velocity, profile });
    }
  // The same round: its mass and velocity as the wiki shows them (rounded), or within 2 % / 1 %.
  const close = (r, b) => r.mass && r.speed
    && (r.massText === massText(b.m) || Math.abs(r.mass - b.m) / b.m < 0.02)
    && (r.speedText === `${group(b.v)} m/s` || Math.abs(r.speed - b.v) / b.v < 0.01);
  const wikiTable = (name, b) => (wikiRounds.get(name) ?? []).find((r) => close(r, b))?.profile;
  /**
   * A belt's wiki table (the best round at each distance) on the vehicle's previous entry: same name and
   * the same round types; with `key`, also the same rounds (mass and velocity as the game has them now).
   */
  const wikiBelt = (previous, name, type, key) => {
    const found = roundsOf(previous).find((r) => r.name === name && kinds(r.type) === kinds(type) && (previous.source !== 'datamine' || r.penetration_source === 'wiki')
      && (!key || !r.rounds?.length || signature(r.rounds) === key));
    return found?.penetration_profiles?.find((p) => p.penetration_mm?.length)?.penetration_mm;
  };
  // The official table of a belt by its rounds, from every vehicle that has one (the most common, should
  // pages of different age differ).
  const official = new Map(), seen = new Map();
  for (const vehicle of Object.values(ammunition.vehicles))
    for (const belt of roundsOf(vehicle)) {
      const table = belt.penetration_source === 'wiki' && belt.rounds?.length ? belt.penetration_profiles?.[0]?.penetration_mm : undefined;
      if (!complete(table)) continue;
      const key = signature(belt.rounds), text = JSON.stringify(table), counts = seen.get(key) ?? seen.set(key, new Map()).get(key);
      counts.set(text, (counts.get(text) ?? 0) + 1);
      if (!official.has(key) || counts.get(text) > counts.get(JSON.stringify(official.get(key)))) official.set(key, table);
    }
  // Belts and sub-calibre shells that still need an official table: { round (the entry), id, weapon, name, type,
  // key, computed, missing, previous, bullet }.
  const open = [];

  const stats = { vehicles: 0, weapons: 0, rounds: 0, wikiTables: 0, pages: 0, fromPages: 0, unread: [], unfit: new Set(), noTable: new Set() };
  const BANDS = 'ABCDEFGHIJKLMNOP';
  /** One bullet (or a launcher's missile) as a round of the tab. */
  const explosiveRows = (b) => {
    const explosive = locale(`explosiveType/${b.ex[0]}`), tnt = tntOf(b, tables);
    return [{ label: 'Explosive Type', value: explosive?.en ?? b.ex[0] }, { label: 'Explosive Mass', value: massText(b.ex[1]) },
      ...(Math.abs(tnt - b.ex[1]) > 1e-9 ? [{ label: 'TNT equivalent', value: massText(tnt) }] : [])];
  };
  /** A torpedo, depth charge or mine: neither muzzle velocity nor penetration; the figures of the game's card. */
  function storeRound(p, name, torpedo, extra) {
    const b = bulletParams(p), characteristics = [];
    if (torpedo) {
      if (b.c) characteristics.push({ label: 'Caliber', value: `${trim(b.c, 1)} mm` });
      const speed = first(p.maxSpeedInWater), range = first(p.distToLive);
      if (speed > 0) characteristics.push({ label: 'Maximum speed', value: `${Math.round(speed * 3.6)} km/h` });
      if (range > 0) characteristics.push({ label: 'Firing range', value: lengthText(range) });
    }
    if (b.ex) characteristics.push(...explosiveRows(b));
    stats.rounds++;
    return { name: name.en, name_zh: name.zh || name.en, type: 'HE', projectile_mass: massText(first(b.m)), muzzle_velocity: null,
      characteristics, fragmentation_penetration_mm: null, penetration_profiles: [], ...extra };
  }
  function roundOf(raw, extra = {}, weaponName) {
    const b = bulletParams(raw);
    const r = raw.rocket ? { ...raw, ...raw.rocket } : raw;
    const bulletName = typeof raw.bulletName === 'string' ? raw.bulletName : undefined;
    const name = locale(bulletName && `${bulletName}/name`, bulletName, bulletName && `weapons/${bulletName}`)
      ?? weaponName ?? { en: bulletName ?? b.bt, zh: bulletName ?? b.bt };
    const type = locale(`${b.bt}/name/short`)?.en ?? b.bt.toUpperCase();
    const characteristics = [];
    if (b.c) characteristics.push({ label: 'Caliber', value: `${trim(b.c, 1)} mm` });
    const guided = !!r.guidanceType || !!r.operated;
    if (b.ex && r.fuseDelayDist !== undefined) characteristics.push({ label: 'Fuze Delay', value: `${trim(r.fuseDelayDist, 2)} m` });
    if (b.ex && r.explodeTreshold !== undefined) characteristics.push({ label: 'Fuze Sensitivity', value: `${trim(r.explodeTreshold, 2)} mm` });
    if (guided) {
      const guidance = guidanceText(r);
      if (guidance) characteristics.push({ label: 'Guidance', value: guidance });
      const seeker = groundSeekerRanges(r);
      if (seeker?.lock_m != null) characteristics.push({ label: 'Lock range', value: lengthText(seeker.lock_m) });
      if (seeker?.moving_m != null) characteristics.push({ label: 'Moving target lock range', value: lengthText(seeker.moving_m) });
      // Jet vanes or a vectoring nozzle (update-missile-thrust-vectoring.mjs reads it the same way).
      const vectoring = JSON.stringify(r).match(/"thrustVectoringAngle":(-?[\d.e-]+)/);
      characteristics.push({ label: 'Thrust vectoring', value: vectoring ? Number(vectoring[1]) > 0 : false });
      const optical = r.guidance?.opticalSeeker;
      if (['optical', 'ir'].includes(r.guidanceType) && optical?.rangeBand0 > 0 && !optical?.groundVehiclesAsTarget) {
        const allAspect = optical.rangeBand1 > 0;
        characteristics.push({ label: 'Aspect', value: allAspect ? 'All-aspects' : 'Rear-aspect' });
        characteristics.push({ label: 'Lock range in rear-aspect', value: lengthText(optical.rangeBand0) });
        if (allAspect) characteristics.push({ label: 'Lock range in all-aspect', value: lengthText(optical.rangeBand1) });
      }
      // Radar seekers: band, look-down (a Doppler filter) and the range at which it locks.
      const radar = r.guidance?.radarSeeker;
      if (r.guidanceType === 'radar' && radar) {
        if (Number.isInteger(radar.band)) characteristics.push({ label: 'Band', value: BANDS[radar.band] ?? String(radar.band) });
        characteristics.push({ label: 'Shoot down', value: radar.dopplerSpeed?.presents ? 'All-aspects' : 'Rear-aspect' });
        const lock = radar.receiver?.range ?? radar.distance?.maxValue;
        if (lock) characteristics.push({ label: 'Lock range', value: lengthText(lock) });
      }
      // Wire-guided missiles state how far the wire reaches.
      const range = !r.guidanceType && r.operated ? r.operatedDist ?? r.maxDistance : r.rangeMax ?? r.maxDistance;
      if (range) characteristics.push({ label: !r.guidanceType && r.operated ? 'Firing range' : 'Launch range', value: lengthText(range) });
      if (first(r.machMax)) characteristics.push({ label: 'Maximum speed', value: `${trim(first(r.machMax), 2)} M` });
      if (r.loadFactorMax) characteristics.push({ label: 'Maximum overload', value: `${trim(first(r.loadFactorMax), 1)} G` });
      if (r.timeLife) characteristics.push({ label: 'Missile guidance time', value: `${trim(r.timeLife, 1)} s` });
      const irccm = seekerIrccm(r);
      if (irccm !== null) characteristics.push({ label: 'IRCCM', value: irccm });
    }
    if (b.ex) characteristics.push(...explosiveRows(b));
    let profiles = penetrationProfiles(b, tables), source;
    // The files give no formula for sub-calibre cores, and no drag coefficient for some shells (the
    // stat card then uses one the files do not state): the official table of the same round when
    // there is one. Smoke shells' cards show the shell body's small penetration the same way.
    const kineticOnly = !b.cu && kineticPower(b, 0, tables) !== undefined;
    // The cards' drag also eases once a shell slows below about Mach 1.3 (an M59A1 keeps twice the
    // constant-drag penetration at 2 km), which the files do not describe.
    const slow = !b.lo && !b.ap && speedAt(b, DISTANCES.at(-1)) < 450;
    const approximate = kineticOnly && (b.rocket || (!b.lo && !b.ap && (b.cx === undefined || b.cxPair)) || slow);
    if (!profiles.length || approximate) {
      const wiki = wikiTable(name.en, b);
      if (wiki) {
        profiles = [{ ...wiki, angles_deg: ANGLES }];
        source = 'wiki';
      }
    }
    const tnt = tntOf(b, tables);
    stats.rounds++;
    const { inBelt, ...rest } = extra;
    return {
      name: name.en, name_zh: name.zh || name.en, type,
      projectile_mass: massText(b.m), muzzle_velocity: b.v ? `${group(b.v)} m/s` : null,
      characteristics,
      fragmentation_penetration_mm: tnt > 0 ? Math.round(interp(tables.splashPenetration, tnt, 0) * 10) / 10 : null,
      penetration_profiles: profiles,
      ...(source ? { penetration_source: source } : {}),
      // Inside a belt: a round whose table is missing or approximate (the belt then prefers the wiki's).
      ...(inBelt && !source && ((subCalibre(b) && !profiles.length) || approximate) ? { unsure: true } : {}),
      ...rest,
    };
  }
  /** A belt: its rounds in firing order, the table of its best round at each distance and angle. */
  function beltOf(bullets, name, previous, owner, extra) {
    const rounds = bullets.map((raw) => roundOf(raw, { inBelt: true }));
    const type = rounds.map((round) => round.type).join('/');
    const tableOf = (round) => round.penetration_profiles.find((p) => p.penetration_mm.length)?.penetration_mm;
    const tablesOf = rounds.map(tableOf).filter(Boolean);
    let best = tablesOf.length
      ? DISTANCES.map((distance, i) => ({ distance_m: distance, by_angle: Object.fromEntries(ANGLES.map((angle) => [String(angle), Math.max(...tablesOf.map((t) => t[i]?.by_angle[angle] ?? 0))])) }))
      : [];
    let source;
    // A round without a table (sub-calibre) or with an approximate one may decide the belt's best: the
    // wiki's table of the same belt. Until there is one, the other rounds alone say nothing about a belt
    // with a round left out.
    const unsure = rounds.some((round) => round.unsure), missing = rounds.some((round) => round.unsure && !round.penetration_profiles.length);
    const key = signature(rounds), computed = best;
    const wiki = unsure ? wikiBelt(previous, name.en, type, key) ?? official.get(key) : undefined;
    if (wiki) {
      best = wiki;
      source = 'wiki';
    } else if (missing) best = [];
    // The official table of a single round that decides the belt: marked as well, so a later run finds it
    // by the belt's rounds when that round is gone or changed elsewhere.
    else if (rounds.some((round) => round.penetration_source === 'wiki' && decides(tableOf(round), best))) source = 'wiki';
    const belt = {
      name: name.en, name_zh: name.zh, type,
      projectile_mass: null, muzzle_velocity: null, characteristics: [], fragmentation_penetration_mm: null,
      penetration_profiles: best.length ? [{ mechanism: 'Armor penetration (max.)', angles_deg: ANGLES, penetration_mm: best }] : [],
      ...(source ? { penetration_source: source } : {}),
      belt: true,
      rounds: rounds.map(({ name: en, name_zh, type: kind, projectile_mass, muzzle_velocity, characteristics }) =>
        ({ name: en, name_zh, type: kind, projectile_mass, muzzle_velocity, characteristics: characteristics.filter((c) => c.label !== 'Caliber') })),
      ...extra,
    };
    if (unsure && !wiki) open.push({ round: belt, ...owner, name: name.en, type, key, computed, missing, previous: wikiBelt(previous, name.en, type) });
    return belt;
  }

  /** Reads the official pages for what is still open: one page for every belt, the vehicles with the most of them first. */
  async function readOfficialPages() {
    if (open.length) await fs.mkdir('artifacts/wiki-units', { recursive: true });
    const take = () => {
      for (const item of open.splice(0)) {
        const table = official.get(item.key);
        if (!table) { open.push(item); continue; }
        item.round.penetration_profiles = [{ mechanism: item.bullet ? 'Kinetic' : 'Armor penetration (max.)', angles_deg: ANGLES, penetration_mm: table }];
        item.round.penetration_source = 'wiki';
        stats.wikiTables++;
        stats.fromPages++;
      }
    };
    const carried = new Map(), tried = new Set();
    for (const { id, key } of open) (carried.get(id) ?? carried.set(id, new Set()).get(id)).add(key);
    let failures = 0;
    // A page may lack a belt (another weapon variant, an older page): then other vehicles are tried, twice.
    for (let attempt = 0; attempt < 3 && open.length && failures < 4; attempt++) {
      const ids = pagesFor(carried, open.map((item) => item.key), tried).slice(0, Math.max(0, pageLimit - tried.size));
      if (!ids.length) break;
      let cursor = 0;
      await Promise.all(Array.from({ length: 4 }, async () => {
        while (cursor < ids.length && failures < 4) {
          const id = ids[cursor++];
          tried.add(id);
          let html;
          try {
            html = await readPage(id);
          } catch (error) {
            // The wiki is only a help here: without it approximate tables stay and missing ones stay empty.
            failures++;
            stats.unread.push(error.message);
          }
          if (!html) continue;
          stats.pages++;
          const tables = officialTables(html);
          for (const item of open) {
            if (item.id !== id || official.has(item.key)) continue;
            const table = item.bullet
              ? tables.find((t) => !t.belt && t.name === item.name && close({ mass: kilograms(t.mass), speed: number(t.speed), massText: t.mass, speedText: t.speed }, item.bullet))?.table
              : beltTable(tables, item);
            if (!table) continue;
            if (plausible(table, item.computed, item.missing)) official.set(item.key, table);
            else stats.unfit.add(`${id} ${item.name} (${item.type}): official ${table.map((r) => r.by_angle[0]).join('/')}, computed ${item.computed.map((r) => r.by_angle[0]).join('/')}`);
          }
        }
      }));
      take();
    }
    // A belt whose rounds changed keeps the table it had when no page has a newer one.
    for (const item of open)
      if (item.previous && plausible(item.previous, item.computed, item.missing)) {
        item.round.penetration_profiles = [{ mechanism: 'Armor penetration (max.)', angles_deg: ANGLES, penetration_mm: item.previous }];
        item.round.penetration_source = 'wiki';
        stats.wikiTables++;
      } else if (item.missing) stats.noTable.add(`${item.name} (${item.type})`);
  }

  /**
   * Belts named by their kind ("12mm_usa_M2HB_universal" → Universal): a suffix of the modification whose
   * "<suffix>/name" is the game's belt template ("Omni-purpose %s mm ammunition belt").
   */
  function beltKind(key) {
    const parts = key.split('_');
    for (let start = 1; start < parts.length; start++) {
      const suffix = parts.slice(start).join('_').toLowerCase();
      const template = locales.get(`${suffix}/name`);
      if (template && /%s/.test(template.en)) {
        const short = locale(`${suffix}/name/short`);
        if (short) return short;
      }
    }
  }
  const ROLES = { primary: 'main', secondary: 'secondary', special: 'special', coaxial: 'coaxial', machinegun: 'machinegun', commander: 'commander' };
  // Ships: main and secondary batteries, light guns are their anti-aircraft armament.
  const NAVAL_ROLES = { primary: 'main', secondary: 'secondary', machinegun: 'anti_aircraft' };
  const vehicleDocs = new Map(vehiclesIndex.entries.map((entry) => [entry.id, entry]));
  const trees = [];
  for (const file of TREE_FILES) {
    const type = file.replace('.json', '').split('-')[1];
    if (type === 'aviation' || type === 'helicopter') continue;
    for (const vehicle of (await read(`Data/${file}`)).vehicles) trees.push({ vehicle, naval: type !== 'ground' });
  }
  for (const { vehicle, naval } of trees) {
    const id = vehicle.unit_id;
    if (only.size && !only.has(id)) continue;
    // Ships with a wiki entry keep it.
    if (process.env.GAME_FIRST !== '1' && naval && ammunition.vehicles[id] && ammunition.vehicles[id].source !== 'datamine') continue;
    const entry = vehicleDocs.get(id);
    if (!entry) continue;
    const doc = await read('Data' + entry.detailUrl);
    // The vehicle file lists its modifications; wpcost adds the free ammunition items (NATO_APDS_FS …).
    const mods = new Set([...Object.keys(doc.modifications ?? {}), ...Object.keys(wpcost[id]?.modifications ?? {})]);
    // Each weapon once, with how many of it the vehicle has, those of its modifications included.
    const upgrades = Object.entries(doc.modifications ?? {}).filter(([, mod]) => mod?.effects?.commonWeapons)
      .map(([mod, { effects }]) => ({ optional: modDefinitions[mod]?.deactivationIsAllowed === true, weapons: mountedWeapons(effects.commonWeapons.Weapon) }));
    const weapons = researchedWeapons(mountedWeapons(doc.commonWeapons?.Weapon), upgrades)
      .filter(({ file }) => weaponDocs.has(file)).map((weapon) => ({ ...weapon, url: weaponDocs.get(weapon.file) }));
    if (naval) {
      const presets = await Promise.all(list(doc.weapon_presets?.preset).filter((preset) => preset?.blk).map((preset) => raw(weaponFile(preset.blk), false, presetCache)));
      for (const weapon of presetWeapons(presets.map((preset) => preset?.Weapon), weapons.map((w) => w.file)))
        if (weaponDocs.has(weapon.file)) weapons.push({ ...weapon, url: weaponDocs.get(weapon.file), special: true });
    }
    const previous = ammunition.vehicles[id];
    const out = [], rounds = [];
    let before; // the weapon file of the last entry of `out`
    for (const weapon of weapons) {
      const document = await documentOf(weapon.url);
      // The default ammunition, then the ammunition modifications of this vehicle (in the weapon file's
      // order). Launchers (rocketGun) carry their missile as `rocket` instead of `bullet`.
      const projectiles = (block) => list(block.bullet ?? block.rocket ?? block.torpedo ?? block.bomb);
      const sets = [];
      if (armed(document) && !document.notUseDefaultBulletInGui) sets.push({ key: null, bullets: projectiles(document) });
      const wanted = new Set([...mods].map((mod) => modDefinitions[mod]?.effects?.additiveBulletMod ?? mod));
      for (const [key, value] of Object.entries(document))
        if (wanted.has(key) && value && typeof value === 'object' && !Array.isArray(value) && armed(value)) sets.push({ key, bullets: projectiles(value) });
      // A weapon whose default ammunition the game does not list, and no other: it fires the default
      // (ships' light anti-aircraft guns).
      if (!sets.length && armed(document)) sets.push({ key: null, bullets: projectiles(document) });
      if (!sets.length) continue;
      const stem = weapon.file.split('/').at(-1).replace(/\.blkx$/, '');
      const name = locale(`weapons/${stem}`) ?? { en: stem, zh: stem };
      const index = out.length;
      const store = document.torpedoGun || document.bombGun;
      // Automatic weapons (a magazine or belt, several shots a second) load belts, even of one round
      // type; guns and launchers load single rounds.
      const launcher = sets.some((set) => set.bullets.some((b) => b?.rocket || b?.guidanceType || b?.operated || b?.endSpeed !== undefined));
      const belts = !launcher && !store && ((document.bulletsCartridge > 0 && document.shotFreq >= 1) || sets.some((set) => set.bullets.length > 1));
      let added = 0;
      for (const set of sets) {
        const bullets = set.bullets.filter((b) => b && typeof b === 'object' && (b.bulletType || b.rocket || (b.mass && b.explosiveMass)));
        if (!bullets.length) continue;
        // An ammunition modification has its own name in the game ("<modification>/name": ".50 API",
        // "37 mm Sprgr."); without one a belt is named after its first round, a shell by its own name.
        // The weapon's own default belt is "Default".
        const first = bullets[0].bulletName;
        const own = set.key ? locale(`${set.key}/name`) ?? (belts ? beltKind(set.key) : undefined) : undefined;
        if (store) rounds.push(storeRound(bullets[0], name, !!document.torpedoGun, { weapon_index: index }));
        else if (belts) rounds.push(beltOf(bullets, own ?? (set.key ? locale(`${first}/name`, first) ?? { en: first, zh: first } : { en: 'Default', zh: '默认' }), previous, { id, weapon: name.en }, { weapon_index: index }));
        else {
          const round = roundOf(bullets[0], { weapon_index: index }, weapon.special ? name : undefined), bullet = bulletParams(bullets[0]);
          rounds.push(round);
          if (!round.penetration_profiles.length && subCalibre(bullet))
            open.push({ round, id, weapon: name.en, name: round.name, type: round.type, key: `shell ${signature([round])}`, computed: [], missing: true, bullet });
        }
        added++;
      }
      if (!added) continue;
      // The two weapons of an exchange: one entry when only their mount or stowage differs, else the same role.
      const pair = weapon.beside && weapon.beside === before ? out.at(-1) : undefined;
      const shown = (at) => JSON.stringify(rounds.filter((round) => round.weapon_index === at).map(({ weapon_index: _, ...round }) => round));
      if (pair?.name === name.en && shown(index) === shown(index - 1)) {
        rounds.splice(-added);
        continue;
      }
      before = weapon.file;
      const role = pair ? pair.role : weapon.special || store ? 'special' : naval ? NAVAL_ROLES[weapon.triggerGroup] ?? 'additional' : index === 0 ? 'main' : ROLES[weapon.triggerGroup] ?? 'secondary';
      out.push({ name: name.en, name_zh: name.zh || name.en, role, count: weapon.count, ammunition: weapon.bullets || null });
      stats.weapons++;
    }
    // Radar and command vehicles (the TADS of surface-to-air systems) carry no weapons of their own.
    if (!out.length) {
      if (!naval)
        ammunition.vehicles[id] = { vehicle: vehicle.vehicle, source_url: `https://wiki.warthunder.com/unit/${id}`, fetch_status: `Game data ${vehiclesIndex.version}`,
          source: 'datamine', no_weapons: true, weapon: null, distances_m: [], weapons: [], ammunition: [] };
      continue;
    }
    stats.wikiTables += rounds.filter((round) => round.penetration_source === 'wiki').length;
    ammunition.vehicles[id] = {
      vehicle: vehicle.vehicle,
      source_url: `https://wiki.warthunder.com/unit/${id}`,
      fetch_status: `Game data ${vehiclesIndex.version}`,
      source: 'datamine',
      weapon: out[0].name,
      weapon_zh: out[0].name_zh,
      distances_m: DISTANCES,
      weapons: out,
      ammunition: rounds,
    };
    stats.vehicles++;
  }
  await readOfficialPages();
  ammunition.ground_source = { repository: `https://github.com/${REPO}`, commit, version: vehiclesIndex.version, generated_at: new Date().toISOString(), vehicles: stats.vehicles };
  await fs.writeFile('Data/vehicle-ammunition.json', JSON.stringify(ammunition, null, 2) + '\n');
  console.log(`ground ammunition from the game files: ${stats.vehicles} vehicles, ${stats.weapons} weapons, ${stats.rounds} rounds; sub-calibre tables from the wiki ${stats.wikiTables}, without a table ${stats.noTable.size}`);
  if (stats.unread.length) console.log(`official pages not read: ${stats.unread.join('; ')}`);
  if (stats.pages) console.log(`official pages read: ${stats.pages}, tables from them ${stats.fromPages}`);
  if (stats.unfit.size) console.log(`official tables that do not fit the game's rounds: ${[...stats.unfit].sort().join('; ')}`);
  if (stats.noTable.size) console.log(`no penetration table: ${[...stats.noTable].sort().join(', ')}`);
  return stats;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(new Set(process.argv.slice(2)));
