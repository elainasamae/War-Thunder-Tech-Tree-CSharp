// The stat-card penetration tables of the official wiki, for update-ground-ammunition.mjs: the game files give no
// formula for sub-calibre cores (APCR/HVAP, APDS) and only an approximate one for shells without a drag coefficient.
// A unit page lists every weapon of the vehicle with its own belts or shells. All of them are read: the first weapon of
// a BMP-2 or a Bradley is its missile launcher, and machine guns come last.
import { belts } from './update-aircraft-specs-wiki.mjs';
import { shells, strip } from './update-naval-wiki.mjs';

const DISTANCES = [10, 100, 500, 1000, 1500, 2000];
const ANGLES = [0, 30, 60];

/** The round types of a belt: their order and count do not change its best round. */
export const kinds = (type) => [...new Set(String(type).split('/'))].sort().join('/');
/** What a belt's table depends on: its different rounds, each by name, type, mass and velocity. */
export const signature = (rounds) => [...new Set(rounds.map((r) => [r.name, r.type, r.projectile_mass, r.muzzle_velocity].join('~')))].sort().join(' + ');
/** A table with a number for every distance and angle of the card. */
export const complete = (table) => DISTANCES.every((distance, i) => table?.[i]?.distance_m === distance && ANGLES.every((angle) => Number.isFinite(table[i].by_angle?.[angle])));

/** Every belt and shell of a unit page that has a penetration table: { weapon, belt, name, type, mass, speed, table }. */
export function officialTables(html) {
  const start = html.search(/<div id="weapon"[\s>]/);
  if (start < 0) return [];
  const end = html.slice(start + 10).search(/<div id="(?:specification|economy)"[\s>]/);
  const out = [];
  for (const part of html.slice(start, end < 0 ? undefined : start + 10 + end).split('<div class="game-unit_weapon">').slice(1)) {
    const at = part.indexOf('<div class="game-unit_belts');
    if (at < 0) continue;
    const weapon = strip(part.slice(0, at).match(/game-unit_weapon-title">([\s\S]*?)<\/span>/)?.[1] ?? ''), list = part.slice(at);
    const found = /Available belts/.test(list)
      ? belts(list).map((b) => ({ belt: true, name: b.name, type: b.filling, table: b.penetration_mm }))
      : shells(list, true).map((s) => ({ belt: false, name: s.name, type: s.type, mass: s.projectile_mass, speed: s.muzzle_velocity,
          table: s.penetration_profiles.find((p) => p.mechanism === 'Kinetic' && p.penetration_mm.length)?.penetration_mm }));
    out.push(...found.filter((item) => complete(item.table)).map((item) => ({ weapon, ...item })));
  }
  return out;
}

/**
 * The page's table of a belt: the same name and round types, of the same weapon when the page has several such
 * belts. Undefined when they differ and the weapon does not tell which one it is.
 */
export function beltTable(tables, { weapon, name, type }) {
  const found = tables.filter((t) => t.belt && t.name === name && kinds(t.type) === kinds(type));
  const own = found.filter((t) => t.weapon === weapon);
  const candidates = own.length ? own : found;
  return new Set(candidates.map((t) => JSON.stringify(t.table))).size === 1 ? candidates[0].table : undefined;
}

/**
 * Whether an official table can belong to a belt the way the game has it now. `computed`: the best of the rounds that
 * the files describe. With an approximate drag the values at the muzzle must agree; with a round left out
 * (`missing`) the official best cannot be below the other rounds. A page older than a change of the game fails here.
 */
export function plausible(table, computed, missing) {
  if (!complete(table)) return false;
  if (!computed?.length) return true;
  const near = (a, b) => Math.abs(a - b) <= Math.max(3, b * 0.06);
  if (!missing) return near(table[0].by_angle[0], computed[0].by_angle[0]);
  return computed.every((row, i) => table[i].by_angle[0] >= row.by_angle[0] - Math.max(3, row.by_angle[0] * 0.06));
}

/** Whether a round's table is the best of its belt at every distance and angle. */
export const decides = (table, best) => best.length > 0 && best.every((row, i) => ANGLES.every((angle) => table?.[i]?.by_angle?.[angle] === row.by_angle[angle]));

/**
 * Pages to read for belts without a table: `wanted` maps a unit id to the signatures it carries. Every signature
 * needs one page, so the vehicles that carry the most of the open ones come first.
 */
export function pagesFor(wanted, open, tried = new Set()) {
  const left = new Set(open), chosen = [];
  while (left.size) {
    let best, most = 0;
    for (const [id, carried] of wanted) {
      if (tried.has(id) || chosen.includes(id)) continue;
      const count = [...carried].filter((s) => left.has(s)).length;
      if (count > most) [best, most] = [id, count];
    }
    if (!best) break;
    chosen.push(best);
    for (const s of wanted.get(best)) left.delete(s);
  }
  return chosen;
}
