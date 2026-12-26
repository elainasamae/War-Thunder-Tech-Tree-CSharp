// Weapons of Data/aircraft-loadouts.json without an icon (the wiki's preset setups of older aircraft
// carry none) get the game's loadout icon (static.encyclopedia.warthunder.com/gui_skin/<iconType>.png):
//   1. the icon the same weapon has on other aircraft (the same count first: "2 ×" may be a pair icon);
//   2. else the game's icon for its kind: bombs by weight, rockets, torpedoes, mines, air-to-air,
//      anti-tank and air-to-ground missiles, internal cannons and machine guns.
// Filled icons are marked icon_inferred ("same weapon" / "weapon kind"); a weapon of no known kind
// keeps none. Runs in the nightly datamine update after the loadout steps, and by hand:
//   node tools/update-loadout-icons.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const GUI = 'https://static.encyclopedia.warthunder.com/gui_skin/';
const count = (name) => Number(String(name).match(/^(\d+)\s*×\s*/)?.[1] ?? 1);
export const weaponName = (name) => String(name).replace(/^\d+\s*×\s*/, '').trim().toLowerCase();

/** Bomb mass in kg from its name ("250 kg …", "500 lb …"), or null. */
function bombMass(name) {
  const kg = name.match(/([\d,.]+)\s*kg\b/i);
  if (kg) return Number(kg[1].replace(/,/g, ''));
  const lb = name.match(/([\d,.]+)\s*(?:lb|lbs)\b/i);
  return lb ? Number(lb[1].replace(/,/g, '')) * 0.4536 : null;
}

/** The game's icon for a weapon's kind, from its name; null when the kind is not clear. */
export function kindIcon(fullName) {
  const name = weaponName(fullName);
  const n = count(fullName);
  if (/torpedo/.test(name)) return n > 1 ? 'air_torpedo_x2' : 'air_torpedo';
  if (/\bmines?\b/.test(name)) return 'air_mines';
  if (/air-to-air/.test(name)) return 'missile_air_to_air';
  if (/\b(tow|atgm|anti-tank|hellfire|ataka|shturm|vikhr|spike|hot|kornet|mokopa|ingwe)\b/.test(name)) return n <= 2 ? 'atgm_type2_x2' : n <= 4 ? 'atgm_type1_x4' : 'atgm_type1_x8';
  if (/missile/.test(name)) return 'missile_air_to_uni';
  if (/rocket/.test(name)) return 'nar_ap_large';
  // "50 kg Type 61C": the French bomb of the H-34 (bombguns/fr_50kg_type_61c), named by weight and type only.
  if (/bomb|d\.t\. no|^[\d.]+ kg type \d+\w*$/.test(name) && !/guided|laser|glide|cluster|napalm|incendiary/.test(name)) {
    const mass = bombMass(name);
    if (mass == null) return 'bombs_middle';
    return mass <= 113 ? 'bombs_small' : mass <= 340 ? 'bombs_middle' : mass <= 500 ? 'bombs_large' : mass <= 1000 ? 'bombs_heavy_middle' : 'bombs_heavy';
  }
  if (/machine gun/.test(name)) return 'machine_gun';
  if (/cannon/.test(name)) return n >= 4 ? 'cannon_inner_x4' : n === 2 ? 'cannon_inner_x2' : 'cannon_inner';
  return null;
}

/** Fills the missing icons of a loadout file's data; returns how many came from where. */
export function fillIcons(data) {
  // Icons the same weapon has elsewhere, by name with and without its count, most used first.
  const exact = new Map(), byName = new Map();
  const tally = (map, key, url) => {
    const counts = map.get(key) ?? new Map();
    counts.set(url, (counts.get(url) ?? 0) + 1);
    map.set(key, counts);
  };
  for (const vehicle of Object.values(data.vehicles))
    for (const weapon of vehicle.weapons ?? [])
      if (typeof weapon.icon_url === 'string' && weapon.icon_url && !weapon.icon_inferred) {
        tally(exact, `${count(weapon.name)}|${weaponName(weapon.name)}`, weapon.icon_url);
        tally(byName, weaponName(weapon.name), weapon.icon_url);
      }
  const top = (counts) => [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const filled = { same: 0, kind: 0, none: 0 };
  for (const vehicle of Object.values(data.vehicles))
    for (const weapon of vehicle.weapons ?? []) {
      if (weapon.icon_url && !weapon.icon_inferred) continue;
      const same = exact.get(`${count(weapon.name)}|${weaponName(weapon.name)}`) ?? byName.get(weaponName(weapon.name));
      const kind = kindIcon(weapon.name);
      if (same) {
        weapon.icon_url = top(same);
        weapon.icon_inferred = 'same weapon';
        filled.same++;
      } else if (kind) {
        weapon.icon_url = `${GUI}${kind}.png`;
        weapon.icon_inferred = 'weapon kind';
        filled.kind++;
      } else {
        delete weapon.icon_inferred;
        weapon.icon_url = null;
        filled.none++;
      }
    }
  return filled;
}

async function main() {
  const file = 'Data/aircraft-loadouts.json';
  const data = JSON.parse(await readFile(file, 'utf8'));
  const filled = fillIcons(data);
  await writeFile(file, JSON.stringify(data, null, 2) + '\n');
  console.log(`loadout icons: ${filled.same} from the same weapon, ${filled.kind} by weapon kind, ${filled.none} without`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
