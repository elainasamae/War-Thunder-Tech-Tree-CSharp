// The flight performance card of aircraft and helicopters, kept in step with the game files. The card shows the
// state with every modification researched. For the realistic and simulator modes the game states it itself: the
// `Shop` block of char.vromfs.bin_u/config/unittags.blkx is the statcard's reference column (gui.vromfs.bin_u/
// scripts/unit/unitinfotexts.nut), and weight, wing loading and G limits follow from the flight model:
//   base weight   EmptyMass + OilMass + MaxNitro + 90 kg a crew member
//   wing loading  (base weight + main tanks) / the six wing areas
//   G limits      2 × the wing's critical overload / the same weight
// (2026-12-24: equal to the wiki's reference values of every aircraft whose page is up to date, but for one G limit.)
// The arcade figures and the stock ones are the game engine's own and only the wiki gives them; the arcade weight is
// the exception.
// A wiki value the game files agree with stays as the wiki writes it; one they contradict, because the page was read
// before the aircraft was changed, is replaced, and a missing one is filled. The wiki step uses the same comparison
// to read those pages first (update-new-vehicles-wiki.mjs).
// Also applies the flight model to the aircraft whose unit file names none (the game then takes fm/<id>.blk).
// Runs in the nightly datamine update after update-missing-specifications.mjs (SITE_DATA):
//   node tools/update-aircraft-specifications.mjs
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { mergeGameRecord } from './game-data-priority.mjs';
import { aircraftSpecificationsFromGame, internalFuelMass } from './update-missing-specifications.mjs';
import { TREE_FILES } from './update-tech-trees.mjs';

const REPO = 'gszabi99/War-Thunder-Datamine';
const CREW_KG = 90;
const number = (value) => typeof value === 'number' && Number.isFinite(value);
const positive = (value) => number(value) && value > 0;
const round = (value, digits) => Number(value.toFixed(digits));
const grouped = (value) => Math.trunc(value + 1e-6).toLocaleString('en-US');

/**
 * The modifications of a unit file with their effects: the game's own table, and what the unit changes in it.
 * `invertEnableLogic`: the flight model already has the effect, and the aircraft without the modification loses it.
 */
function effectsOf(modifications = {}, table = {}) {
  return Object.entries(modifications).map(([id, own]) => ({
    effects: { ...table[id]?.effects, ...own?.effects },
    inFlightModel: own?.invertEnableLogic ?? table[id]?.invertEnableLogic ?? false,
  }));
}
// Better fuel, exhaust screens and heavier guns come on top of the flight model, and only the engine knows how much
// they change: the statcard's reference is then not yet the fully modified aircraft.
const ADDS = /^(?:(?:mul|add)(?:HorsePowers|Thrust|Mass|Cdmin|Compressor)|afterburner|wep|commonWeapons)/;

/** The card's figures with every modification, as numbers; what the files do not state is left out. */
export function aircraftCard({ fm = {}, shop = {}, modifications, table, helicopter = false }) {
  const card = {};
  const mods = effectsOf(modifications, table);
  if (!mods.some((mod) => !mod.inFlightModel && Object.keys(mod.effects).some((key) => ADDS.test(key)))) {
    if (positive(shop.maxSpeed)) card.maximum_speed = shop.maxSpeed * 3.6;
    if (positive(shop.climbSpeed)) card.climb_rate = shop.climbSpeed;
    if (!helicopter && positive(shop.turnTime)) card.turn_time = shop.turnTime;
  }
  if (number(shop.maxSpeedAlt) && shop.maxSpeedAlt >= 0) card.max_speed_altitude = shop.maxSpeedAlt;
  if (positive(shop.maxAltitude)) card.max_altitude = shop.maxAltitude;
  if (!helicopter && positive(shop.airfieldLen)) card.takeoff_run = shop.airfieldLen;
  const mass = fm.Mass ?? {}, crew = fm.Crew;
  if (!positive(mass.EmptyMass) || !positive(crew)) return card;
  const carried = (mass.OilMass ?? 0) + (mass.MaxNitro ?? 0) + CREW_KG * crew;
  const base = mass.EmptyMass + carried;
  // Arcade aircraft are lighter: the empty weight lies as far below the realistic one as half of what the weight
  // modifications save (checked on all 1,427 aircraft and helicopters with a wiki value: within 0.1 %).
  const saved = mods.filter((mod) => mod.inFlightModel && positive(mod.effects.mulMass)).reduce((product, mod) => product * mod.effects.mulMass, 1);
  card.base_weight = { rb: base / 1000, ab: (carried + (mass.EmptyMass * (1 + (saved - 1) / 2)) / saved) / 1000 };
  const fuel = internalFuelMass(mass);
  if (helicopter || fuel == null) return card;
  const loaded = base + fuel;
  const wing = fm.Aerodynamics?.WingPlane ?? fm.Aerodynamics?.WingPlaneSweep0;
  const parts = ['LeftIn', 'LeftMid', 'LeftOut', 'RightIn', 'RightMid', 'RightOut'].map((part) => (wing ? wing.Areas?.[part] : fm.Areas?.[`Wing${part}`]));
  if (parts.every((area) => number(area) && area >= 0)) {
    const area = parts.reduce((sum, value) => sum + value, 0);
    if (area > 0) card.wing_loading = loaded / area;
  }
  const overload = wing?.Strength?.CritOverload ?? mass.WingCritOverload;
  if (Array.isArray(overload) && overload.length === 2 && overload[0] < 0 && overload[1] > 0) card.g_limit = overload.map((force) => (2 * force) / (loaded * 9.81));
  return card;
}

const figures = (value) => (typeof value === 'string' ? (value.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number) : number(value) ? [value] : []);
const first = (value) => figures(value)[0] ?? null;
/**
 * The card fields a specification lacks or states differently, in its own format: { field: value }. Of a stock-to-
 * upgraded range the upgraded end counts (`end`); when it is out of date the stock end is too, so one figure replaces both.
 */
export function cardCorrections(spec, card) {
  const out = {};
  const differs = (known, value, tolerance) => known == null || Math.abs(known - value) > tolerance;
  const reading = (field, mode, end) => first(spec[field]?.[mode]?.[end] ?? spec[field]?.[mode] ?? spec[field]);
  const performance = (field, value, unit, end, digits, tolerance) => {
    if (value != null && differs(reading(field, 'rb', end), value, tolerance)) out[field] = { rb: round(value, digits), sb: round(value, digits), unit };
  };
  performance('maximum_speed', card.maximum_speed, 'km/h', 'maximum', 0, 1);
  performance('climb_rate', card.climb_rate, 'm/s', 'maximum', 1, 0.06);
  performance('turn_time', card.turn_time, 's', 'minimum', 1, 0.06);
  if (card.base_weight) {
    const { rb, ab } = card.base_weight, tolerance = 0.006 + rb * 0.001;
    if (differs(reading('base_weight', 'rb', 'minimum'), rb, tolerance) || differs(reading('base_weight', 'ab', 'minimum'), ab, tolerance))
      out.base_weight = { ab: round(ab, 2), rb: round(rb, 2), sb: round(rb, 2), unit: 't' };
  }
  const plain = (field, value, text, tolerance) => {
    if (value != null && differs(first(spec[field]), value, tolerance)) out[field] = text(value);
  };
  plain('max_speed_altitude', card.max_speed_altitude, Math.trunc, 1);
  plain('max_altitude', card.max_altitude, (value) => `${grouped(value)} m`, 1);
  plain('takeoff_run', card.takeoff_run, (value) => `${grouped(value)} m`, 1);
  plain('wing_loading', card.wing_loading, (value) => `${Math.round(value).toLocaleString('en-US')} kg/m²`, 1);
  if (card.g_limit) {
    const known = String(spec.g_limit ?? '').match(/(-?\d+)\s*\/\s*(\d+)/)?.slice(1).map(Number);
    // One aircraft's official limits do not follow the formula (Su-35S: 13, not 12): it only replaces those of an old weight.
    if (!known || ((out.base_weight || out.wing_loading) && known.some((value, i) => Math.abs(value - card.g_limit[i]) > 0.6))) out.g_limit = `≈ ${card.g_limit.map(Math.round).join('/')} G`;
  }
  return out;
}

// The flight model's own facts the wiki states too, and how far its rounding goes.
const COMPARED = { length: 0.05, wingspan: 0.05, rotor_diameter: 0.05, fuel: 0.012, speed_limit: 1, mach_limit: 0.011, gear_speed_limit: 1 };
/** Whether a wiki text states the same as the game's; the wiki adds the endurance to the fuel: "0.59 t (1h 37m)". */
function agrees(field, wiki, game) {
  const known = figures(String(wiki ?? '').replace(/\(.*\)/, '')), values = figures(game);
  return values.length > 0 && known.length === values.length && known.every((value, i) => Math.abs(value - values[i]) <= COMPARED[field]);
}
/** The flight model's facts without those the wiki already states: there its text stays. */
export const newFacts = (wiki, facts) => Object.fromEntries(Object.entries(facts).filter(([field, value]) => !(field in COMPARED) || !agrees(field, wiki[field], value)));
/** The fields of a wiki record the game files contradict: its page was read before the aircraft was changed. */
export function behindGame(wiki, card, facts = {}) {
  return [...Object.keys(cardCorrections(wiki, card)), ...Object.keys(newFacts(wiki, facts)).filter((field) => field in COMPARED && wiki[field] != null)];
}

/** A stored specification without the game values that were put over it: what the wiki gave. */
export function wikiRecord(spec, overrides) {
  const { value } = mergeGameRecord(spec, {}, overrides);
  for (const [field, content] of Object.entries(value))
    if (content && typeof content === 'object' && !Array.isArray(content) && !Object.keys(content).length) delete value[field];
  return value;
}

/** The game files both steps compare with, for one datamine commit: the statcard and modification tables, flight models. */
export async function gameTables(commit) {
  const cache = `artifacts/missing-specifications/${commit}`;
  await mkdir(cache, { recursive: true });
  const raw = async (path, name = path.split('/').at(-1), optional = false) => {
    try { return await readFile(`${cache}/${name}`, 'utf8'); } catch {}
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/${path}`, { headers: { 'User-Agent': 'WTWIKI-specifications' }, signal: AbortSignal.timeout(120000) });
        if (response.status === 404 && optional) return null;
        if (!response.ok) throw Error(`${path}: HTTP ${response.status}`);
        const text = await response.text();
        await writeFile(`${cache}/${name}`, text);
        return text;
      } catch (error) {
        if (attempt >= 3) throw error;
        await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
      }
    }
  };
  // Only the two blocks the card needs; the ids of the tables and the unit files differ in case.
  const tags = new Map(Object.entries(JSON.parse(await raw('char.vromfs.bin_u/config/unittags.blkx')))
    .filter(([, unit]) => unit && typeof unit === 'object').map(([id, { Shop, info }]) => [id.toLowerCase(), { Shop, info }]));
  const table = JSON.parse(await raw('char.vromfs.bin_u/config/modifications.blkx')).modifications ?? {};
  /** The texts of an index entry's unit file and, for aircraft, its flight model. */
  const files = async (entry) => {
    const unit = await readFile(`Data${entry.detailUrl}`, 'utf8');
    if (entry.group !== 'aircraft') return { unit };
    const related = entry.related?.find((file) => file.file?.includes('/flightmodels/fm/')) ?? entry.related?.[0];
    if (related) return { unit, flightModel: await readFile(`Data${related.detailUrl}`, 'utf8') };
    if (entry.missingRelated) return { unit };
    const file = entry.file.split('/').at(-1);
    return { unit, flightModel: await raw(`aces.vromfs.bin_u/gamedata/flightmodels/fm/${file}`, `fm__${file}`, true) };
  };
  return {
    files,
    /** What the texts `files` gave state about an aircraft: its card and the flight model's own facts. */
    aircraft: (id, { unit, flightModel }, helicopter) => {
      const fm = flightModel ? JSON.parse(flightModel) : {};
      return { card: aircraftCard({ fm, shop: tags.get(id.toLowerCase())?.Shop, modifications: JSON.parse(unit).modifications, table, helicopter }),
        facts: aircraftSpecificationsFromGame(fm, { helicopter }) };
    },
    /** Changes when the unit file, its flight model or its statcard values do. */
    fingerprint: (id, { unit, flightModel }) => createHash('sha256').update(unit).update(flightModel ?? '')
      .update(JSON.stringify(tags.get(id.toLowerCase()) ?? null)).digest('hex').slice(0, 16),
  };
}

async function main() {
  const read = async (file) => JSON.parse(await readFile(file, 'utf8'));
  const index = await read('Data/datamine/vehicles/index.json');
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  if (index.commit !== commit) throw Error(`snapshot mismatch: ${index.commit}, wanted ${commit}`);
  const game = await gameTables(commit);
  const entries = new Map(index.entries.map((entry) => [entry.id, entry]));
  const specs = await read('Data/vehicle-specifications.json');
  const overrides = (specs.game_overrides ??= {});
  const corrected = {}, filled = {};
  let compared = 0;
  for (const file of TREE_FILES) {
    const type = file.replace('.json', '').split('-')[1];
    if (type !== 'aviation' && type !== 'helicopter') continue;
    for (const { unit_id: id, vehicle } of (await read(`Data/${file}`)).vehicles) {
      const entry = entries.get(id);
      if (!entry) continue;
      const spec = specs.vehicles[id] ?? { vehicle, source_url: `https://wiki.warthunder.com/unit/${id}`, fetch_status: `Game data ${index.version}`, source: 'datamine' };
      const wiki = wikiRecord(spec, overrides[id]);
      const { card, facts } = game.aircraft(id, await game.files(entry), type === 'helicopter');
      const corrections = cardCorrections(wiki, card);
      for (const field of Object.keys(corrections)) {
        const counts = wiki[field] == null ? filled : corrected;
        counts[field] = (counts[field] ?? 0) + 1;
      }
      const merged = mergeGameRecord(wiki, { ...newFacts(wiki, facts), ...corrections });
      specs.vehicles[id] = merged.value;
      overrides[id] = merged.overrides;
      compared++;
    }
  }
  await writeFile('Data/vehicle-specifications.json', JSON.stringify(specs, null, 2) + '\n');
  const text = (counts) => Object.entries(counts).map(([field, count]) => `${field} ${count}`).join(', ') || 'none';
  console.log(`aircraft cards compared with the game files: ${compared}; corrected: ${text(corrected)}; filled: ${text(filled)}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
