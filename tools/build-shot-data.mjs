// Builds the data used by the shot simulator (/models/) from the datamine snapshot and
// the vehicle ammunition tables: targets (armour summary, crew, layout, the URL of their damage-model
// file), attackers (the wiki's penetration tables plus each round's own game parameters) and the
// game's damage-model tables (ricochet, slope effect, secondary shatters, explosives, armour classes).
// The damage models' meshes come from the game files (tools/build-shot-geometry.mjs).
import fs from 'node:fs/promises';

const index = JSON.parse(await fs.readFile('Data/datamine/vehicles/index.json', 'utf8'));
const ammunition = JSON.parse(await fs.readFile('Data/vehicle-ammunition.json', 'utf8'));
const ammoIndex = JSON.parse(await fs.readFile('Data/datamine/ammunition/index.json', 'utf8'));
// The game prefixes premium / event vehicles with private-use or block glyphs.
const clean = (name = '') => name.replace(/^[\p{So}\p{Co}\s]+/u, '').trim();

// Maps one round designation to the simulator's shell family; anti-air missiles,
// smoke and plain ball/tracer rounds are not modelled.
const ROUND_FAMILIES = [
  [/^APFSDS/, 'apfsds'], [/^APDS/, 'apds'], [/^(?:HVAP|APCR)/, 'apcr'],
  [/^(?:APHE|SAP)/, 'aphe'], [/^(?:HEAT|ATGM(?!-HE|-VT))/, 'heat'], [/^HESH/, 'hesh'],
  [/^(?:AP|API|AP-I|IAI)\b|^AP(?:C|BC|CBC)?$/, 'ap'],
  [/^(?:HE|HEI|HEF|HEFI|FI|Shrapnel|AHEAD|R$|ATGM-(?:HE|VT)|AC shell)/, 'he'],
];
const PRIORITY = ['apfsds', 'apds', 'apcr', 'ap', 'aphe', 'heat', 'hesh', 'he'];
// Belts are simulated as a single hit by their most armour-piercing round.
function familyOf(type = '') {
  const found = type.split('/').map((round) => round.trim().replace(/\(c\)$/, ''))
    .map((round) => ROUND_FAMILIES.find(([pattern]) => pattern.test(round))?.[1]).filter(Boolean);
  return found.sort((x, y) => PRIORITY.indexOf(x) - PRIORITY.indexOf(y))[0];
}
const number = (text) => { const value = parseFloat(String(text ?? '').replace(/,/g, '')); return Number.isFinite(value) ? value : undefined; };
// Masses come as "4.6 kg" or "360 g".
const kilograms = (text) => { const value = number(text); return value !== undefined && /\d\s*g$/.test(String(text).trim()) ? value / 1000 : value; };
const characteristic = (shell, label) => shell.characteristics?.find((item) => item.label === label)?.value;

function shellRecord(shell, weapon = '') {
  if (/^(?:AAM|SAM|Smoke)$/.test(shell.type)) return undefined;
  const family = familyOf(shell.type);
  const profile = shell.penetration_profiles?.find((item) => item.mechanism !== 'Armor penetration (max.)') ?? shell.penetration_profiles?.[0];
  if (!family || !profile?.penetration_mm?.length) return undefined;
  const angles = profile.angles_deg ?? [0, 30, 60];
  const table = profile.penetration_mm.map((row) => angles.map((angle) => row.by_angle?.[angle] ?? 0));
  if (!table.some((row) => row[0] > 0)) return undefined;
  return {
    name: shell.name, type: shell.type, family, belt: shell.type.includes('/') || undefined,
    caliber: number(characteristic(shell, 'Caliber')) ?? number(weapon.match(/([\d.]+)\s*mm/)?.[1]), mass: kilograms(shell.projectile_mass),
    velocity: number(shell.muzzle_velocity), tnt: kilograms(characteristic(shell, 'TNT equivalent')),
    fuse: number(characteristic(shell, 'Fuse Delay')), cumulative: profile.mechanism === 'Cumulative jet',
    distances: profile.penetration_mm.map((row) => row.distance_m), angles, table,
  };
}

// ---- Each round's own game parameters, from the datamine weapon files ----
// A weapon file lists its belts; a bullet record of the ammunition index names the files that use it.
const bulletsByFile = new Map();
for (const entry of ammoIndex.entries)
  for (const use of [entry, ...(entry.usedBy ?? [])]) (bulletsByFile.get(use.file) ?? bulletsByFile.set(use.file, []).get(use.file)).push(entry);
const documents = new Map();
const readDocument = async (url) => documents.get(url) ?? documents.set(url, JSON.parse(await fs.readFile('Data' + url, 'utf8'))).get(url);
// Bullet types of each simulated family (a belt is simulated by its most armour-piercing round).
const FAMILY_BULLETS = {
  apfsds: /apds_fs/, apds: /^apds(?!_fs)/, apcr: /apcr|hvap/, ap: /^ap(?:_|c|bc|cbc)?(?:_|$)|^apc|^apbc|^apcbc|ball/, aphe: /aphe|^sap/,
  heat: /heat|atgm(?!_he|_vt)/, hesh: /hesh/, he: /^he|frag|atgm_he|atgm_vt|ahead|shrapnel|^mp|^ac_shell/,
};
/** The datamine bullet of one wiki round: same name, else same mass and muzzle velocity, of the round's family. */
function bulletEntry(files, shell, family) {
  const candidates = [...new Set(files.flatMap((file) => bulletsByFile.get(file) ?? []))];
  const mass = kilograms(shell.projectile_mass), speed = number(shell.muzzle_velocity);
  const fits = (e) => !FAMILY_BULLETS[family] || FAMILY_BULLETS[family].test(e.type ?? '');
  // A rocket leaves its launcher at speed 0: the index states no velocity to compare.
  const close = (e) => (!mass || Math.abs(e.mass - mass) / mass < 0.02) && (!speed || !e.speed || Math.abs(e.speed - speed) / speed < 0.02);
  return candidates.find((e) => e.nameEn === shell.name && close(e) && fits(e)) ?? candidates.find((e) => e.nameEn === shell.name && fits(e))
    ?? candidates.find((e) => (e.nameEn ?? '').startsWith(shell.name + ' ') && close(e) && fits(e)) ?? candidates.find((e) => close(e) && fits(e))
    // Belts list their rounds' mass and velocity loosely: any round of the family on this gun.
    ?? (shell.type?.includes('/') ? candidates.find(fits) : undefined);
}
// Tables come as { p0: [x, y], … }, { mod1: [x, y], mod3: [[x, y], [x, y]] } or { pt: [[x, y], …] }.
const points = (table) => Object.values(table ?? {}).flatMap((v) => (Array.isArray(v?.[0]) ? v : [v]))
  .filter((p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [p[0], p[1]]).sort((a, b) => a[0] - b[0]);
const mm = (metres) => (typeof metres === 'number' ? Math.round(metres * 10000) / 10 : undefined);
/** What the simulator needs of one bullet (a guided missile's `rocket` block overrides its shell). */
function gameBullet(raw) {
  const b = raw.rocket ? { ...raw, ...raw.rocket } : raw;
  const kinetic = b.damage?.kinetic ?? {};
  const out = { bt: b.bulletType, m: b.mass, c: mm(b.caliber), v: b.speed ?? b.endSpeed ?? b.startSpeed };
  if (b.damageCaliber) out.dc = mm(b.damageCaliber);
  if (b.ballisticCaliber) out.bc = mm(b.ballisticCaliber);
  // A few shells give two drag coefficients ([supersonic, subsonic]); the first, as the tech tree uses.
  if (typeof b.Cx === 'number') out.cx = b.Cx;
  else if (Array.isArray(b.Cx) && typeof b.Cx[0] === 'number') out.cx = b.Cx[0];
  if (b.damageMass) out.dm = b.damageMass;
  if (kinetic.lanzOdermattWorkingLength)
    out.lo = [kinetic.lanzOdermattMaterial ?? 'tungsten', kinetic.lanzOdermattWorkingLength, kinetic.lanzOdermattDensity, kinetic.lanzOdermattBrinellHardnessNumber ?? 0];
  else if (kinetic.demarreSpeedPow) out.de = [kinetic.demarrePenetrationK ?? 1, kinetic.demarreSpeedPow, kinetic.demarreMassPow, kinetic.demarreCaliberPow];
  // Older rounds give their armour power per distance: { ArmorPower500m: [power, distance] }.
  if (b.armorpower) out.ap = points(Object.fromEntries(Object.entries(b.armorpower).map(([k, v]) => [k, [v[1], v[0]]])));
  if (b.cumulativeDamage?.armorPower) out.cu = [b.cumulativeDamage.armorPower, b.cumulativeDamage.distance ?? 0, b.cumulativeDamage.damage ?? 0, b.cumulativeDamage.onHitChanceMultFire ?? 1];
  if (b.explosiveMass) out.ex = [b.explosiveType ?? 'tnt', b.explosiveMass];
  if (b.fuseDelayDist !== undefined || b.explodeTreshold !== undefined) out.fu = [b.fuseDelayDist ?? 0, b.explodeTreshold ?? 0];
  out.pr = [b.ricochetPreset, b.slopeEffectPreset, b.normalizationPreset, b.secondaryShattersPreset, b.cumulativeSecondaryShattersPreset];
  const shatter = b.damage?.shatter;
  if (shatter?.segment) out.fr = [shatter.countPortion ?? 1, [].concat(shatter.segment).filter((s) => s?.angles && s.countPortion > 0)
    .map((s) => [s.angles[0], s.angles[1], s.countPortion, s.radiusScale ?? 1, s.penetrationScale ?? 1, s.damageScale ?? 1])];
  if (b.damage?.explosive) out.er = [b.damage.explosive.radius ?? 0, b.damage.explosive.offset ?? 0];
  if (b.onHitChanceMultFire) out.hf = b.onHitChanceMultFire;
  if (b.onHitChanceMultExplFuel) out.he = b.onHitChanceMultExplFuel;
  // Overpressure (the shock wave's crew damage): HE, shaped-charge and HESH fillers, APHE from 170 g TNT.
  if (b.pressureDamage) out.pd = 1;
  if (b.cumulativeByNormal || /hesh/.test(b.bulletType ?? '')) out.hesh = 1;
  if (/tandem/.test(b.bulletType ?? '')) out.tandem = 1;
  // Core break-up after penetration (APCR, APDS): at an impact speed of at least the critical speed, a plate
  // in the thickness range breaks the core this far behind it; its pieces keep a share of the penetration
  // by plate thickness, and lose more with the distance they fly.
  // [critical speed m/s, distance m, [min, max] mm, [[mm, share]…], effective thickness 1/0, [[m, share]…]]
  if (b.breakingCriticalSpeed !== undefined && b.breakingDistance !== undefined) {
    const range = [].concat(b.breakingArmorThickness ?? []);
    out.bk = [b.breakingCriticalSpeed, b.breakingDistance, [range[0] ?? 0, range[1] ?? 1e6], points(b.damage?.breakingScaleByArmor),
      b.breakingArmorThicknessEffective ? 1 : 0, points(b.damage?.breakingScaleByAir)];
  }
  return out;
}
/** The stock weapon list, then those of the modifications that change it (BMP-1: 9M113 instead of 9M14). */
const weaponLists = (document) => [document, ...Object.values(document?.modifications ?? {}).map((mod) => mod?.effects)]
  .map((layer) => layer?.commonWeapons).filter(Boolean);
/** Main weapon files of a vehicle, as the ammunition index names them. */
const weaponFiles = (document) => [...new Set(weaponLists(document).flatMap((weapons) => [].concat(weapons.Weapon ?? [])).filter((w) => w?.blk)
  .map((w) => `aces.vromfs.bin_u/${w.blk.toLowerCase()}x`))];
/** Every weapon file of a vehicle: its guns and the launchers of its weapon slots (missiles, rockets). */
function allWeaponFiles(document) {
  const files = new Set();
  const walk = (value) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object')
      for (const [key, item] of Object.entries(value))
        if (key === 'blk' && typeof item === 'string' && /weapons\//i.test(item)) files.add(`aces.vromfs.bin_u/${item.toLowerCase()}x`);
        else walk(item);
  };
  weaponLists(document).forEach(walk);
  walk(document?.WeaponPilons);
  return [...files];
}

// ---- Rounds the wiki tables leave out (launcher missiles, rockets, vehicles without a table) ----
// The page computes penetration from each round's game parameters; the table is only its fallback.
// [bullet type, designation, family]; types not listed (smoke, practice, rifle balls, toys) are skipped.
const GAME_ROUNDS = [
  [/^atgm_tandem/, 'ATGM (tandem)', 'heat'], [/^atgm_he/, 'ATGM-HE', 'he'], [/^atgm_vt/, 'ATGM-VT', 'he'], [/^atgm(?!_ke)/, 'ATGM', 'heat'],
  [/^(?:sam|aam)/, 'SAM', 'he'], [/^heat_fs_rocket|^rocket/, 'R', 'he'],
  [/^apds_fs/, 'APFSDS', 'apfsds'], [/^apds/, 'APDS', 'apds'], [/^apcr|hvap/, 'APCR', 'apcr'],
  [/^aphebc/, 'APHEBC', 'aphe'], [/^aphe/, 'APHE', 'aphe'], [/^sap/, 'SAP', 'aphe'],
  [/^apcbc/, 'APCBC', 'ap'], [/^apbc/, 'APBC', 'ap'], [/^apc(?!r)/, 'APC', 'ap'], [/^ap_i|^api/, 'API', 'ap'], [/^ap(?:t|_|$)/, 'AP', 'ap'],
  [/^heat_fs/, 'HEATFS', 'heat'], [/^heat/, 'HEAT', 'heat'], [/^hesh/, 'HESH', 'hesh'],
  [/^shrapnel/, 'Shrapnel', 'he'], [/^ahead/, 'AHEAD', 'he'], [/^(?:he|frag)/, 'HE', 'he'],
];
// Smoke, practice, incendiary-only and tracer-only rounds and event toys do nothing to armour.
const SKIPPED_ROUNDS = /smoke|practice|^tp|napalm|snow|football|sonic|cannon_ball|^incendiary|^i_|^t_ball|^ball$|^unknown$/;
function gameRound(entry, game) {
  const bt = entry.type ?? game.bt ?? '';
  if (SKIPPED_ROUNDS.test(bt)) return undefined;
  const kind = GAME_ROUNDS.find(([pattern]) => pattern.test(bt));
  if (!kind) return undefined;
  let [, type, family] = kind;
  // A plain AP shot with a filler is an APHE round; an explosive-less APHE is solid.
  if (family === 'ap' && game.ex?.[1] > 0.01 * game.m) family = 'aphe';
  const usable = family === 'heat' || family === 'hesh' ? game.cu : family === 'he' ? game.ex || game.de : game.lo || game.de || game.ap?.length;
  if (!usable || !(game.c > 0) || !(game.m > 0)) return undefined;
  return { type, family };
}

// Ports of the page's penetration formulas (src/shot/sim.ts at 2026-11-11), for the fallback table.
const lerp = (table, x, fallback = 1) => {
  if (!table?.length) return fallback;
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) if (x <= table[i][0]) {
    const [x0, y0] = table[i - 1], [x1, y1] = table[i];
    return x1 === x0 ? y1 : y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  return table[table.length - 1][1];
};
const speedAt = (b, distance) => { const d = (b.bc ?? b.c) / 1000, area = Math.PI * d * d / 4; return b.v * Math.exp(-1.225 * (b.cx ?? 0.38) * area * Math.max(distance, 0) / (2 * b.m)); };
const LONG_ROD = { tungsten: [0.994, 134.5, -0.148], depletedUranium: [0.825, 90, -0.0849] };
function kineticPenetration(b, distance, model) {
  const v = speedAt(b, distance);
  if (b.lo) {
    const [material, length, density, hardness] = b.lo, rho = density / 1000, speed = v / 1000, d = b.dc ?? b.c, bhn = 260;
    let a, c;
    if (material === 'steel') { a = 1.104; c = 9874 * bhn ** 0.3598 * (hardness || 500) ** -0.2342; }
    else { const [k, x, y] = LONG_ROD[material] ?? LONG_ROD.tungsten; a = k; c = (x + y * bhn) * bhn; }
    return length * a / Math.tanh(0.283 + 0.0656 * length / d) * Math.sqrt(rho / 7.85) * Math.exp(-c / 1000 / (rho * speed * speed));
  }
  if (b.de && !(b.dm && b.dc && b.dc < b.c)) {
    const [k, sp, mp, cp] = b.de, mass = b.dm ?? b.m, caliber = b.dc ?? b.c;
    let pen = k * 100 * v ** sp * mass ** mp / ((model.k.armorResistance ?? 1900) ** sp * (caliber / 100) ** cp);
    if (b.ex) pen *= lerp(model.k.explosiveMass, b.ex[1] / b.m);
    return pen;
  }
  if (b.ap?.length) return lerp(b.ap, distance, 0);
  return undefined;
}
const tntOf = (b, model) => (b.ex ? b.ex[1] * (model.explosive.types[b.ex[0]]?.[0] ?? 1) : 0);
/** The wiki-style table of a game-only round: rows by distance, columns 0°/30°/60° from the normal. */
function fallbackTable(b, family, model) {
  const distances = [10, 100, 500, 1000, 1500, 2000], angles = [0, 30, 60];
  const flat = family === 'heat' || family === 'hesh' ? b.cu?.[0] : family === 'he' && !b.de ? lerp(model.explosive.splash.pen, tntOf(b, model), 0) : undefined;
  const table = distances.map((distance) => {
    const pen = flat ?? kineticPenetration(b, distance, model) ?? 0;
    return angles.map((angle) => Math.round(pen * (flat !== undefined && family === 'he' ? 1 : Math.cos(angle * Math.PI / 180))));
  });
  return { distances, angles, table };
}

// DamageParts groups carry defaults (armorClass, qualities) that each *_dm part may override.
function armorParts(damageParts = {}, rootDefaults = false) {
  const parts = [];
  // rootDefaults: values at the top of DamageParts as defaults for every group (FIAT 6614/6616 list
  // armorThickness 8 and armorClass only there). Used only when the plates alone give no armour model,
  // so vehicles that already have one are not changed (2026-12-16).
  const root = rootDefaults ? Object.fromEntries(Object.entries(damageParts).filter(([, v]) => v === null || typeof v !== 'object')) : {};
  for (const [group, value] of Object.entries(damageParts)) {
    if (!value || typeof value !== 'object') continue;
    const defaults = { ...root, ...Object.fromEntries(Object.entries(value).filter(([key]) => !key.endsWith('_dm'))) };
    for (const [name, part] of Object.entries(value)) {
      if (!name.endsWith('_dm') || !part || typeof part !== 'object') continue;
      const merged = { ...defaults, ...part };
      if (typeof merged.armorThickness !== 'number' || merged.armorThickness < 1) continue;
      parts.push({ name, group, thickness: merged.armorThickness,
        kinetic: merged.genericArmorQuality ?? 1, chemical: merged.cumulativeArmorQuality ?? 1,
        // The game measures these through the 3D mesh; the listed thickness is only a default.
        volumetric: !!(merged.variableThickness || merged.solidArmorTestDepth) || /nera|composite/i.test(String(merged.armorClass ?? '')) && merged.armorThickness <= 100,
        armorClass: merged.armorClass, era: /^ERA_/i.test(String(merged.armorClass ?? '')) });
    }
  }
  return parts;
}
const ZONES = {
  hullUpper: [/^superstructure_front_dm$/, /^body_front_dm$/], hullLower: [/^body_front_dm$/],
  hullSide: [/^body_side_dm$/, /^superstructure_side_dm$/], hullRear: [/^body_back_dm$/, /^superstructure_back_dm$/],
  hullRoof: [/^body_top_dm$/, /^superstructure_top_dm$/], hullFloor: [/^body_bottom_dm$/],
  turretFront: [/^turret_(?:\d+_)?front_dm$/], turretSide: [/^turret_(?:\d+_)?side_dm$/],
  turretRear: [/^turret_(?:\d+_)?back_dm$/], turretRoof: [/^turret_(?:\d+_)?top_dm$/], mantlet: [/^gun_mask(?:_\d+)?_dm$/],
};
// Composite inserts sit behind the outer plate; without geometry the strongest one is assumed
// to back the frontal zone. Side skirts back the hull side.
const INSERTS = {
  hullUpper: (part) => /^composite_armor_hull_/.test(part.name) || /ufp|glacis|hull_front/.test(part.group) && !/^(?:superstructure|body)_front_dm$/.test(part.name),
  turretFront: (part) => /^composite_armor_turret_/.test(part.name),
  mantlet: (part) => /^composite_armor_(?:gun|mantlet)/.test(part.name),
  hullSide: (part) => /^ex_armor_[lr]_\d+_dm$/.test(part.name) && /side|screen|skirt/.test(part.group + (part.armorClass ?? '')),
};
const strength = (part) => part.thickness * part.kinetic;
// Many vehicles name ordinary inner steel plates "composite_armor_*"; only a non-steel
// material or a quality factor other than 1 marks a real composite insert.
const composite = (part) => part.kinetic !== 1 || part.chemical !== 1 || !/RHA|CHA|steel|^$/i.test(String(part.armorClass ?? ''));
const layer = (part) => ({ part: part.name, t: part.thickness, kq: part.kinetic, cq: part.chemical });
function zoneArmor(parts) {
  const solid = parts.filter((part) => !part.era && !/spaced_armor_air|optics|glass/.test(String(part.armorClass ?? '')));
  const armor = {};
  for (const [zone, patterns] of Object.entries(ZONES)) {
    let base;
    for (const pattern of patterns) {
      const found = solid.filter((part) => pattern.test(part.name));
      // Several plates share a zone; the strongest is what a frontal shot meets.
      if (found.length) { base = found.reduce((a, b) => (strength(b) > strength(a) ? b : a)); break; }
    }
    if (!base) continue;
    const layers = [layer(base)];
    const candidates = INSERTS[zone] ? solid.filter((part) => part !== base && INSERTS[zone](part) && part.thickness >= 5 && (zone === 'hullSide' || composite(part))) : [];
    if (candidates.length) layers.push(layer(candidates.reduce((a, b) => (strength(b) > strength(a) ? b : a))));
    armor[zone] = { t: layers.reduce((sum, item) => sum + item.t, 0), k: Math.round(layers.reduce((sum, item) => sum + item.t * item.kq, 0)),
      c: Math.round(layers.reduce((sum, item) => sum + item.t * item.cq, 0)), layers };
  }
  const FALLBACK = {
    hullUpper: ['hullLower', 'turretFront', 'mantlet'], hullLower: ['hullUpper', 'turretFront'],
    hullSide: ['turretSide', 'hullRear'], hullRear: ['hullSide', 'turretRear'], hullRoof: ['turretRoof', 'hullFloor'],
    hullFloor: ['hullRoof'], turretFront: ['mantlet', 'hullUpper'], turretSide: ['hullSide'],
    turretRear: ['turretSide', 'hullRear'], turretRoof: ['hullRoof'], mantlet: ['turretFront', 'hullUpper'],
  };
  const known = Object.keys(armor);
  if (known.length < 2) return armor;
  for (const zone of Object.keys(ZONES)) {
    if (armor[zone]) continue;
    const source = FALLBACK[zone].find((other) => known.includes(other));
    const weakest = known.map((other) => armor[other]).reduce((x, y) => (y.k < x.k ? y : x));
    armor[zone] = { ...(source ? armor[source] : weakest), est: true };
  }
  // A frontal turret hit crosses several layers: an outer plate or add-on wedge, the main composite
  // block (often named *_top / *_bottom, e.g. Leopard 2A5+ turret_05_*), then an inner steel plate.
  const frontParts = solid.filter((part) => /^turret_(?:\d+_)?front_dm$/.test(part.name));
  if (frontParts.length) {
    const outer = frontParts.reduce((x, y) => (strength(y) > strength(x) ? y : x));
    const blocks = solid.filter((part) => part !== outer && composite(part) && /^(?:composite_armor_)?turret_/.test(part.name) && !/side|back/.test(part.name) && part.thickness >= 20);
    const main = blocks.length ? blocks.reduce((x, y) => (strength(y) > strength(x) ? y : x)) : undefined;
    const backing = composite(outer) ? frontParts.filter((part) => part !== outer && !composite(part) && part.thickness <= 150)
      .reduce((x, y) => (!x || y.thickness > x.thickness ? y : x), undefined) : undefined;
    const layers = [outer, main, backing].filter(Boolean).map(layer);
    armor.turretFront = { t: layers.reduce((sum, item) => sum + item.t, 0), k: Math.round(layers.reduce((sum, item) => sum + item.t * item.kq, 0)),
      c: Math.round(layers.reduce((sum, item) => sum + item.t * item.cq, 0)), layers };
    // Volumetric front parts without an explicit heavy block cannot be measured from the files.
    if ((outer.volumetric || frontParts.some((part) => part.volumetric && composite(part))) && !(main && !main.volumetric && strength(main) >= 250))
      armor.turretFront.volumetric = true;
  }
  // A separate lower plate only exists when the upper one is the superstructure.
  if (armor.hullUpper && armor.hullLower && armor.hullUpper.layers[0].part === armor.hullLower.layers[0].part) armor.hullLower = armor.hullUpper;
  return armor;
}
function eraCover(damageParts = {}) {
  const era = {};
  for (const [group, value] of Object.entries(damageParts)) {
    if (!value || typeof value !== 'object' || typeof value.kineticProtectionEquivalent !== 'number') continue;
    const zones = /turret/.test(group) ? (/side|box/.test(group) ? ['turretSide'] : /top|roof/.test(group) ? ['turretRoof'] : ['turretFront'])
      : /side|bag|screen/.test(group) ? ['hullSide'] : /top/.test(group) ? ['hullRoof'] : ['hullUpper', 'hullLower'];
    for (const zone of zones) {
      const current = era[zone];
      if (!current || value.cumulativeProtectionEquivalent > current.c)
        era[zone] = { k: value.kineticProtectionEquivalent, c: value.cumulativeProtectionEquivalent ?? 0, name: value.armorClass };
    }
  }
  return era;
}
function crewOf(tankCrew = {}) {
  return Object.entries(tankCrew).filter(([, value]) => value && typeof value === 'object' && value.dmPart).map(([role]) => role.replace(/\d+$/, ''));
}
function ammoLayout(stowages = {}) {
  const text = JSON.stringify(stowages);
  const bustle = /turret_bustle/.test(text);
  const blowout = bustle && /"fireParamsPreset":"turret_bustle"[^}]*"fatalExplosion":false|"fatalExplosion":false[^}]*"fireParamsPreset":"turret_bustle"/.test(text);
  return { autoloader: /"autoloader"|"autoLoad":true/.test(text), bustle, blowout };
}

// Tech-tree rank (I-VIII) drives the schematic glacis angle, which the files do not contain.
const ranks = new Map();
for (const file of (await fs.readdir('Data')).filter((name) => name.endsWith('-ground.json'))) {
  const tree = JSON.parse(await fs.readFile(`Data/${file}`, 'utf8'));
  for (const vehicle of tree.vehicles ?? []) if (vehicle.unit_id && vehicle.rank_number) ranks.set(vehicle.unit_id, vehicle.rank_number);
}
const targets = [], attackers = [];
// Bullets shared by several guns are stored once, keyed by name and muzzle velocity.
const bullets = {};
// Vehicles whose game-only rounds are added once the damage-model tables are read.
const pending = [];
let matched = 0;
for (const entry of index.entries) {
  const vehicle = ammunition.vehicles[entry.id];
  const name = clean(entry.name);
  const player = entry.group === 'ground' && !/_ai_|dummy|tutorial/.test(entry.id) && name && name !== entry.id;
  const wanted = vehicle || player;
  // Vehicle files are read once each (only weapon files are cached: many guns share them).
  const document = wanted && entry.detailUrl ? await fs.readFile('Data' + entry.detailUrl, 'utf8').then(JSON.parse).catch(() => undefined) : undefined;
  if (vehicle && entry.group === 'ground' || player && document) {
    const files = weaponFiles(document);
    const shells = [];
    // Every weapon's rounds (update-ground-ammunition.mjs); rifle-calibre machine guns do nothing to
    // armour worth simulating (heavy machine guns from 12.7 mm stay), unless they are all it has.
    const rifle = (shell) => vehicle.weapons?.[shell.weapon_index] && (shellRecord(shell, vehicle.weapons[shell.weapon_index].name ?? '')?.caliber ?? 99) < 12;
    const all = vehicle?.ammunition ?? [];
    const chosen = all.some((shell) => shellRecord(shell, vehicle.weapons?.[shell.weapon_index]?.name ?? vehicle.weapon ?? '') && !rifle(shell)) ? all.filter((shell) => !rifle(shell)) : all;
    for (const shell of chosen) {
      const weapon = vehicle.weapons?.[shell.weapon_index];
      const gun = weapon?.name ?? vehicle?.weapon ?? '';
      const record = shellRecord(shell, gun);
      if (!record) continue;
      // A belt is matched through its most armour-piercing round.
      const lookup = shell.belt ? (shell.rounds ?? []).find((round) => familyOf(round.type) === record.family) ?? shell : shell;
      const found = files.length ? bulletEntry(files, lookup, record.family) : undefined;
      // Names stay unique per vehicle: a round of the same name on a second gun says which gun.
      if (shells.some((s) => s.name === record.name)) record.name = `${record.name} · ${gun}`;
      if (found) {
        let bullet = await readDocument(found.detailUrl);
        for (const key of found.path) bullet = bullet?.[key];
        if (Array.isArray(bullet)) bullet = bullet.find((b) => b?.bulletName === found.bulletName) ?? bullet[0];
        if (bullet && typeof bullet === 'object') {
          const game = gameBullet(bullet);
          const key = `${bullet.bulletName ?? found.bulletName}@${game.v}`;
          bullets[key] ??= game;
          record.bullet = key;
          matched++;
        }
      }
      shells.push(record);
    }
    const attacker = { id: entry.id, name: name || entry.id, type: entry.type, rank: ranks.get(entry.id), weapon: vehicle?.weapon, shells };
    if (document) pending.push({ attacker, files: allWeaponFiles(document) });
    else if (shells.length) attackers.push(attacker);
  }
  // AI launchers, radars, tutorial copies and unnamed internal units are not player vehicles.
  if (entry.group !== 'ground' || /_ai_|dummy|tutorial/.test(entry.id) || !name || name === entry.id || !document) continue;
  const crew = crewOf(document.tank_crew);
  let armor = zoneArmor(armorParts(document.DamageParts));
  // Trucks and event race copies (500 mm everywhere) that only the fallback would add stay out.
  if (Object.keys(armor).length < 11 && !/_truck_|_race$/.test(entry.id)) armor = zoneArmor(armorParts(document.DamageParts, true));
  if (!crew.length || Object.keys(armor).length < 11) continue;
  // A rank VII+ main battle tank with under 300 mm on the turret face is almost certainly a
  // volumetric armour model the files cannot describe; flag it rather than present it as exact.
  if ((ranks.get(entry.id) ?? 0) >= 7 && /Medium|Heavy/.test(entry.type) && armor.turretFront && armor.turretFront.k < 300) armor.turretFront.volumetric = true;
  const layout = ammoLayout(document.ammoStowages);
  const mass = Math.round((entry.emptyMass ?? document.VehiclePhys?.Mass?.Empty ?? 30000) / 100) / 10;
  // Light vehicles sometimes carry a huge placeholder plate on a cupola or shield (M113: 500 mm);
  // such values are replaced by the hull front so the model stays believable.
  const hull = Math.max(armor.hullUpper.k, armor.hullLower.k, armor.hullSide.k);
  if (mass < 25 && hull < 60)
    for (const zone of ['turretFront', 'turretSide', 'turretRear', 'turretRoof', 'mantlet'])
      if (armor[zone].k > hull * 4) armor[zone] = { ...armor.hullUpper, est: true };
  // `dm`: the vehicle's own file (DamageParts, DamageEffects, crew, stowage), which the page reads for
  // part strengths and what each part does when hit.
  targets.push({ id: entry.id, name, type: entry.type, mass, rank: ranks.get(entry.id),
    ...(ranks.get(entry.id) >= 7 && document?.model ? { paint: { model: document.model, replace: Object.fromEntries(
      [].concat(document.default_skin?.replace_tex ?? []).filter(r => r.from && r.to).map(r => [r.from.split('*')[0], r.to.split('*')[0]])) } } : {}),
    crew, loader: crew.includes('loader'), ...layout, armor, era: eraCover(document.DamageParts),
    ...(Object.values(armor).some((zone) => zone.est) ? { estimated: true } : {}), dm: entry.detailUrl });
}

// ---- The game's damage-model tables, from the same datamine commit ----
const RAW = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${index.commit}/aces.vromfs.bin_u/`;
async function fetchJson(path) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(RAW + path, { headers: { 'User-Agent': 'WarThunderTechTree' }, signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw Error(`${response.status} ${path}`);
      return await response.json();
    } catch (error) {
      if (attempt >= 2) throw error;
    }
  }
}
const [config, slopeFile, explosiveFile, classFile, gameParams] = await Promise.all(['config/damagemodel.blkx', 'gamedata/damage_model/slope_effect.blkx',
  'gamedata/damage_model/explosive.blkx', 'gamedata/damage_model/armor_classes.blkx', 'config/gameparams.blkx'].map(fetchJson));

function groundXrayColors(params) {
  const entries = params.armorPartNamesGround.viewer_xray.p;
  const colors = new Map(entries.filter(entry => entry.xrayColor).map(entry => [entry.name, entry.xrayColor]));
  const swatches = {
    crew: 'driver_', ammo: 'ammo_', fuel: 'fuel_tank_', engine: 'engine_', transmission: 'transmission_',
    breech: 'cannon_breech_', turretDrive: 'drive_turret_h_', fcs: 'fire_control_system_', radio: 'radio_station_', liner: 'spall_liner_',
  };
  const pack = rgb => {
    if (!Array.isArray(rgb) || rgb.length < 3 || !rgb.slice(0, 3).every(v => Number.isInteger(v) && v >= 0 && v <= 255))
      throw Error('Invalid ground vehicle X-ray colour');
    return rgb[0] * 65536 + rgb[1] * 256 + rgb[2];
  };
  const palette = Object.fromEntries(Object.entries(swatches).map(([key, name]) => [key, pack(colors.get(name))]));
  palette.other = pack(params.outline.xrayColor.slice(0, 3).map(v => Math.round(v * 255)));
  return palette;
}
/** A preset's tables by caliber-to-armour ratio: [[ratio, [[angle, value], …]], …]; a preset without tiers is one table. */
function tiers(preset, prefix) {
  const of = (block) => points(Object.fromEntries(Object.entries(block).filter(([key]) => key.startsWith(prefix))));
  const list = Object.values(preset ?? {}).filter((v) => v && typeof v === 'object' && !Array.isArray(v) && typeof v.caliberToArmor === 'number')
    .map((v) => [v.caliberToArmor, of(v)]).filter(([, pts]) => pts.length);
  if (!list.length) list.push([1, of(preset)]);
  return list.sort((a, b) => a[0] - b[0]);
}
const shatterPresets = {};
for (const [name, preset] of Object.entries(config.secondaryShatters ?? {})) {
  const sections = Object.entries(preset).filter(([key, v]) => key.startsWith('section') && v?.shatter && v.angles)
    .map(([, v]) => ({ a: v.angles, d: v.shatter.distance ?? 1, n: v.shatter.count ?? 0, p: [].concat(v.shatter.penetration ?? 0), h: [].concat(v.shatter.damage ?? 0), f: v.shatter.onHitChanceMultFire ?? 1,
      // The newer presets (apcr, apds, ap_large_caliber…) split pieces of the round from pieces of the armour plug.
      ...(v.shatter.countPortion !== undefined ? { cp: v.shatter.countPortion, s: v.shatter.shellShatter ? 1 : 0 } : {}) }));
  shatterPresets[name] = preset.shellMassToShatterCount || preset.armorMassToShatterCount
    // [x0, x1, y0, y1] lines: shell / armour-plug mass (kg) -> pieces; residual penetration (mm) -> their penetration / damage.
    ? { v2: 1, ...(preset.byNormal ? { normal: 1 } : {}), shellCount: preset.shellMassToShatterCount, armorCount: preset.armorMassToShatterCount,
      shellPen: preset.residualPenetrationToShellShatterPenetrationMult, shellDmg: preset.residualPenetrationToShellShatterDamageMult,
      armorPen: preset.residualPenetrationToArmorShatterPenetrationMult, armorDmg: preset.residualPenetrationToArmorShatterDamageMult, sections }
    : { ...(preset.byNormal ? { normal: 1 } : {}), count: preset.residualArmorPenetrationToShatterCountMult, pen: preset.residualArmorPenetrationToShatterPenetrationMult,
      dmg: preset.residualArmorPenetrationToShatterDamageMult, ratio: preset.caliberToArmorToShatterCountMult, sections };
}
// Armour classes: only what the simulation reads (qualities, caps, damage multipliers, pass-through).
const CLASS_FIELD = /Quality$|EffectiveThicknessMax$|DamageMult$|^armorThrough$|^restrainDamage$|^createSecondaryShatters$|^allowRicochet$/i;
const classes = {};
for (const [name, value] of Object.entries(classFile)) {
  if (!value || typeof value !== 'object') continue;
  const fields = Object.entries(value).filter(([key, v]) => CLASS_FIELD.test(key) && (typeof v === 'number' || typeof v === 'boolean'))
    // armor_tank_engine spells one multiplier "ShatterDamageMult".
    .map(([key, v]) => [key[0].toLowerCase() + key.slice(1), v]);
  if (fields.length) classes[name] = Object.fromEntries(fields);
}
const splash = explosiveFile.explosiveTypeToSplashParams ?? {};
const pressure = (table = {}) => ({ inner: points(table.explosiveMassToInnerRadius), outer: points(table.explosiveMassToOuterRadius), dmg: points(table.explosiveMassToDamage) });
const damageModel = {
  ...{ generatedAt: new Date().toISOString(), datamine: index.commit, version: index.version },
  xrayColors: groundXrayColors(gameParams),
  ricochet: Object.fromEntries(Object.entries(config.ricochetPresets ?? {}).map(([name, preset]) => [name, tiers(preset, 'ricochetProbability')])),
  slope: Object.fromEntries(Object.entries(slopeFile).map(([name, preset]) => [name, tiers(preset, 'slopeEffect')])),
  shatters: shatterPresets,
  explosive: {
    types: Object.fromEntries(Object.entries(explosiveFile.explosiveTypes ?? {}).map(([name, v]) => [name, [v.strengthEquivalent ?? 1, v.brisanceEquivalent ?? 1]])),
    splash: { inner: points(splash.explosiveMassToInnerRadius), outer: points(splash.explosiveMassToOuterRadius), pen: points(splash.explosiveMassToPenetration),
      dmg: points(splash.explosiveMassToDamage), core: points(splash.explosiveMassToExplosiveRadius) },
    // Overpressure in a closed compartment and in the open.
    pressure: pressure(explosiveFile.explosiveTypeToPressureParams), pressureOpen: pressure(explosiveFile.explosiveTypeToPressureOpenParams),
    frag: Object.entries(explosiveFile.explosiveTypeToShattersParams ?? {}).map(([name, v]) => ({ name, fill: v.fillingRatio, radius: points(v.explosiveMassToRadius),
      pen: points(v.explosiveMassToPenetration), dmg: points(v.explosiveMassToDamage), count: points(v.bodyMassToShattersCount) })).sort((a, b) => a.fill - b.fill),
  },
  classes,
  k: {
    energy: points(config.kineticEnergyToDamage), subcaliber: points(config.subcaliberDamageMass), normalization: points(config.normalizationAngleModifier),
    ricochetRatio: points(config.ricochetProbabilityModifier), ricochetPen: points(config.ricochetPenetrationModifier), explosiveMass: points(config.penetrationByExplosiveMassModifier),
    minSlopeCaliber: config.minCaliberForSlopeEffect ?? 0, airArmor: config.cumulativeAirArmor ?? 0, minShatterAngle: config.minSecondaryShatterAngleFromArmor ?? 0,
    explodeRestrain: config.explodeRestrainArmorPower ?? 0, armorResistance: config.armorResistance ?? 1900, splashThreshold: config.splashPenetrationToArmorThreshold ?? 0.33,
    // Penetration spread (kinetic, shaped charge) and the ricochet chances the protection analysis treats as none / certain.
    pierce: config.pierceDispersion ?? 0.05, cumulativePierce: config.cumulativePierceDispersion ?? 0.05,
    ricochetTest: [config.minRicochetProbThresholdForTest ?? 0.1, config.maxRicochetProbThresholdForTest ?? 0.6],
  },
};
if (!Object.keys(damageModel.ricochet).length || !Object.keys(damageModel.slope).length || !Object.keys(shatterPresets).length || !Object.keys(classes).length)
  throw Error('damage model tables missing');

// Rounds of the vehicle's weapon files the wiki tables do not list. A file the wiki already covers
// (one of its rounds matched) only adds missiles and rockets: its belts are the wiki's.
const MISSILE = /^(?:atgm|sam|aam|rocket|heat_fs_rocket)/;
// The wiki's table of a bullet on any vehicle: the game files do not say how sub-calibre rounds penetrate.
const wikiTables = new Map();
for (const { attacker } of pending) for (const s of attacker.shells)
  if (s.bullet && !s.belt && s.table.some((row) => row[0] > 0) && !wikiTables.has(s.bullet)) wikiTables.set(s.bullet, s);
let gameOnly = 0;
for (const { attacker, files } of pending) {
  const shells = attacker.shells;
  // A wiki round whose table is empty borrows the same bullet's table from another vehicle.
  for (const s of shells) if (s.bullet && !s.table.some((row) => row[0] > 0) && wikiTables.get(s.bullet)?.family === s.family) {
    const { distances, angles, table } = wikiTables.get(s.bullet);
    Object.assign(s, { distances, angles, table });
  }
  const have = new Set(shells.map((s) => s.bullet?.split('@')[0]).filter(Boolean));
  const names = new Map(shells.map((s) => [s.name, s]));
  const added = [], small = [];
  for (const file of files) {
    const entries = [...new Map((bulletsByFile.get(file) ?? []).map((e) => [e.bulletName, e])).values()];
    const covered = entries.some((e) => have.has(e.bulletName));
    for (const found of entries) {
      if (have.has(found.bulletName) || covered && !MISSILE.test(found.type ?? '')) continue;
      let bullet = await readDocument(found.detailUrl).catch(() => undefined);
      for (const key of found.path) bullet = bullet?.[key];
      if (Array.isArray(bullet)) bullet = bullet.find((b) => b?.bulletName === found.bulletName) ?? bullet[0];
      if (!bullet || typeof bullet !== 'object') continue;
      const game = gameBullet(bullet);
      const kind = gameRound(found, game);
      if (!kind) continue;
      // A surface-to-air missile hurts armour with its warhead, not by the body's own kinetic hit.
      if (kind.type === 'SAM') { delete game.de; delete game.lo; delete game.ap; }
      const name = found.nameEn || found.name || found.bulletName;
      const key = `${bullet.bulletName ?? found.bulletName}@${game.v}`;
      // The wiki lists it but its bullet was not found (rockets): it gets the game's parameters.
      const listed = names.get(name);
      if (listed) {
        if (!listed.bullet && !listed.belt && listed.family === kind.family) {
          bullets[key] ??= game; listed.bullet = key; have.add(found.bulletName);
          // A rocket's wiki table is its body's kinetic hit (1–3 mm); the page fires its warhead.
          if (kind.type === 'R' && game.ex && !game.de && !game.ap?.length) Object.assign(listed, fallbackTable(game, 'he', damageModel));
        }
        continue;
      }
      have.add(found.bulletName);
      bullets[key] ??= game;
      const tnt = tntOf(game, damageModel);
      const borrowed = wikiTables.get(key)?.family === kind.family ? wikiTables.get(key) : undefined;
      let table = borrowed ? { distances: borrowed.distances, angles: borrowed.angles, table: borrowed.table } : fallbackTable(game, kind.family, damageModel);
      // No wiki table and a sub-calibre core: its own core by de Marre, a low estimate.
      if (!table.table.some((row) => row[0] > 0) && game.de && game.dc && game.dm)
        table = fallbackTable({ ...game, c: game.dc, m: game.dm, dc: undefined, dm: undefined }, kind.family, damageModel);
      const record = { name, type: kind.type, family: kind.family, caliber: game.c, mass: game.m, velocity: Math.round(game.v),
        ...(tnt ? { tnt: Math.round(tnt * 100) / 100 } : {}), cumulative: kind.family === 'heat', ...table, bullet: key };
      names.set(name, record);
      // Rifle-calibre rounds only when the vehicle has nothing else (as for the wiki rounds).
      (game.c < 12 ? small : added).push(record);
    }
  }
  const before = shells.length;
  shells.push(...added, ...(shells.length || added.length ? [] : small));
  gameOnly += shells.length - before;
  if (shells.length) attackers.push(attacker);
}

const sort = (a, b) => a.name.localeCompare(b.name, 'zh-CN');
targets.sort(sort); attackers.sort(sort);
await fs.mkdir('Data/shot', { recursive: true });
const meta = { generatedAt: new Date().toISOString(), datamine: index.commit, version: index.version };
await fs.writeFile('Data/shot/targets.json', JSON.stringify({ ...meta, targets }));
await fs.writeFile('Data/shot/attackers.json', JSON.stringify({ ...meta, attackers, bullets }));
await fs.writeFile('Data/shot/damage-model.json', JSON.stringify(damageModel));
console.log(JSON.stringify({ targets: targets.length, attackers: attackers.length, shells: attackers.reduce((sum, a) => sum + a.shells.length, 0), withBullet: matched, gameOnly, bullets: Object.keys(bullets).length }));
