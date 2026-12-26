// The heaviest load of aircraft that only have ready-made loadouts (B-17E, B-29A). Aircraft with custom loadouts state
// a limit (WeaponSlots maxloadMass, update-loadout-grid.mjs); the others state none, so their maximum is the heaviest
// of the presets the game offers. Weights are added up the way the client does it (customOption: projectiles, racks and
// containers), each preset as a whole; the lines of the wiki's preset table get the weight of the same stores.
// Data/aircraft-loadouts.json: maximum_load (whole kilograms, as the card shows the weights below it),
// maximum_load_source "heaviest_preset", maximum_load_preset { id, name, name_zh, mass_kg }; weapons[].weight with
// weight_source "game_preset".
// Runs in the nightly datamine update after update-loadout-grid.mjs (SITE_DATA):
//   node tools/update-preset-maximum-load.mjs [unit_id ...]
import { readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { weaponLocales } from './missile-catalog.mjs';
import { customOption, sourceReader } from './update-custom-loadouts.mjs';
import { expandWeapons, weaponSlotDefinitions } from './update-preset-loadouts.mjs';

const SOURCE = 'heaviest_preset';
const list = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);
/** A store line for comparison; the wiki writes no "1 ×". */
const clean = (name) => String(name ?? '').normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/^1 × /, '');
// A gun's count is its ammunition; loadouts name the number of guns.
const isGun = (store) => /\b(?:(?:auto)?cannon|machine ?gun)\b/i.test(store.name);
/** "9704 kg", "1886.4 kg": the way the loadout tables write weights. */
const kilograms = (mass) => `${Number(mass.toFixed(1))} kg`;
// Some presets name a weapon file without its extension (gamedata/Weapons/BombGuns/uk_1000lbs_mc_mk1_mk2_bomb).
const withExtension = (weapon) => (typeof weapon.blk === 'string' && !/\.blkx?$/i.test(weapon.blk) ? { ...weapon, blk: `${weapon.blk}.blk` } : weapon);

/**
 * The ready-made loadouts of an aircraft: { heaviest: { id, name, name_zh, mass_kg } or null when none carries
 * anything, lines: weight by store line ("16 × 250 lb AN-M57 bomb") }. Throws when a weight is unknown: a maximum of
 * the known ones could be too low.
 */
export async function presetLoads(model, context) {
  const slots = weaponSlotDefinitions(model), lines = new Map();
  let heaviest = null;
  for (const preset of list(model.weapon_presets?.preset)) {
    // Presets without an entry in the economy file (wpcost weapons) are not offered to players: Do 17 E-1 with
    // 10 × SC50 and 1 × SC250.
    if (context.offered && !context.offered.has(preset.name)) continue;
    const document = await context.read(`aces.vromfs.bin_u/${preset.blk.toLowerCase().replace(/\.blkx?$/, '')}.blkx`);
    if (!document || typeof document !== 'object') throw Error(`Missing weapon preset ${preset.blk}`);
    const weapons = expandWeapons(document.Weapon, slots).map(withExtension);
    const whole = await customOption({ name: preset.name, Weapon: weapons }, context);
    if (!whole) continue;
    if (!whole.weight_complete) throw Error(`${preset.name}: weight unknown (${whole.mass_unknown_sources.join(', ')})`);
    // The wiki lists a preset by its stores, one line each.
    const stores = new Map();
    for (const weapon of weapons) {
      const one = await customOption({ name: preset.name, Weapon: weapon }, context), store = one?.stores[0];
      if (!store) continue;
      const line = stores.get(store.id) ?? { store, count: 0, mass: 0 };
      line.count += isGun(store) ? 1 : store.count;
      line.mass += one.mass_kg;
      stores.set(store.id, line);
    }
    const names = [...stores.values()].map(({ store, count }) => [`${count} × ${store.name}`, `${count} × ${store.name_zh || store.name}`]);
    [...stores.values()].forEach(({ mass }, i) => {
      // The same line with two weights (another rack): neither is the line's weight.
      const key = clean(names[i][0]);
      lines.set(key, lines.has(key) && !(Math.abs(lines.get(key) - mass) <= 0.05) ? null : mass);
    });
    if (whole.mass_kg > (heaviest?.mass_kg ?? 0))
      heaviest = { id: preset.name, name: names.map(([en]) => en).join(' + '), name_zh: names.map(([, zh]) => zh).join(' + '), mass_kg: whole.mass_kg };
  }
  return { heaviest, lines };
}

/** Writes the result into the aircraft's entry; what an earlier run wrote is replaced or removed. */
export function applyLoads(vehicle, { heaviest, lines }) {
  if (vehicle.maximum_load_source === SOURCE) {
    vehicle.maximum_load = null;
    delete vehicle.maximum_load_source;
    delete vehicle.maximum_load_preset;
  }
  if (heaviest && !vehicle.maximum_load) {
    Object.assign(vehicle, { maximum_load: `${Math.floor(heaviest.mass_kg + 1e-6)} kg`, maximum_load_source: SOURCE, maximum_load_preset: heaviest });
  }
  let filled = 0;
  for (const weapon of vehicle.weapons ?? []) {
    if (weapon.weight != null && weapon.weight_source !== 'game_preset') continue;
    const mass = weapon.preset_names?.length ? lines.get(clean(weapon.name)) : undefined;
    if (mass > 0) {
      Object.assign(weapon, { weight: kilograms(mass), weight_source: 'game_preset' });
      filled++;
    } else if (weapon.weight_source) {
      weapon.weight = null;
      delete weapon.weight_source;
    }
  }
  return filled;
}

/** The presets each aircraft offers, from the economy file: Map(unit → Set of preset names). */
async function offeredPresets(source) {
  const costs = await source.json('char.vromfs.bin_u/config/wpcost.blkx');
  return new Map(Object.entries(costs).filter(([, unit]) => unit?.weapons).map(([id, unit]) => [id, new Set(Object.keys(unit.weapons))]));
}

export async function main(only = new Set()) {
  const file = 'Data/aircraft-loadouts.json';
  const index = JSON.parse(await readFile('Data/datamine/vehicles/index.json', 'utf8'));
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  if (!/^[0-9a-f]{40}$/.test(commit ?? '') || commit !== index.commit) throw Error('Preset loads need the vehicle index of the requested datamine commit');
  const source = sourceReader(commit);
  const context = { read: source.json, locales: weaponLocales(await source.text('lang.vromfs.bin_u/lang/units_weaponry.csv')) };
  // Only the preset names of the large economy file are kept, before the loadout table is read (server memory).
  const offered = await offeredPresets(source);
  const data = JSON.parse(await readFile(file, 'utf8'));
  const entries = new Map(index.entries.filter((entry) => entry.group === 'aircraft').map((entry) => [entry.id, entry]));
  const wanted = Object.keys(data.vehicles).filter((id) => entries.has(id) && (!only.size || only.has(id))
    && (!data.vehicles[id].maximum_load || data.vehicles[id].maximum_load_source === SOURCE));
  const report = { commit, checked: wanted.length, maximum: 0, nothing_to_carry: 0, lines: 0, lines_without_weight: 0, failures: [] };
  let cursor = 0;
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (cursor < wanted.length) {
      const id = wanted[cursor++], vehicle = data.vehicles[id];
      try {
        const loads = await presetLoads(JSON.parse(await readFile('Data' + entries.get(id).detailUrl, 'utf8')), { ...context, offered: offered.get(id) });
        report.lines += applyLoads(vehicle, loads);
        report.lines_without_weight += (vehicle.weapons ?? []).filter((weapon) => weapon.weight == null).length;
        if (loads.heaviest) report.maximum++;
        else report.nothing_to_carry++;
      } catch (error) {
        // The entry stays as it is: an old value is better than a wrong one.
        report.failures.push({ unit_id: id, reason: error.message });
      }
    }
  }));
  if (report.failures.length > wanted.length * 0.05) throw Error(`Preset loads failed; file unchanged: ${JSON.stringify(report)}`);
  data.preset_loads_source = { commit, vehicles: report.maximum };
  await writeFile(`${file}.next`, JSON.stringify(data, null, 2) + '\n');
  await rename(`${file}.next`, file);
  console.log(JSON.stringify(report));
  return report;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(new Set(process.argv.slice(2)));
