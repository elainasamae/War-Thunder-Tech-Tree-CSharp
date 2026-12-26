// Splits each aircraft's countermeasure dispensers into large- and small-calibre cartridges, from the
// launchers in its flight model (countermeasure_large_* launchers fire the large cartridges).
// Built in: in the fixed weapon slots, with every modification researched. Optional: pods and rails on pylons.
import fs from 'node:fs/promises';

const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const calibre = (blk = '') =>
  /rocketGuns\/countermeasure/i.test(blk) ? (/large/i.test(blk) ? 'large' : 'small') : null;
function sum(weapons) {
  const out = { large: 0, small: 0 };
  for (const weapon of list(weapons)) {
    const kind = calibre(weapon.blk);
    if (kind) out[kind] += weapon.bullets ?? 0;
  }
  return out;
}
const total = (counts) => counts.large + counts.small;
/**
 * The weapons a fully upgraded aircraft always carries. Its fixed weapon slots (no pylon number, named by
 * commonWeapons: { slot, preset }) hold one preset, and a modification such as "countermeasures" replaces
 * the stock preset by a fuller one (Buccaneer S.2B: ltc_common 30 → ltc_external_common 90 cartridges).
 */
export function fixedWeapons(model) {
  const sets = [model, ...Object.values(model.modifications ?? {}).map((mod) => mod?.effects ?? {})].map((layer) => list(layer.commonWeapons?.Weapon));
  // Weapons listed directly: a modification repeats the whole list with its additions.
  const direct = sets.map((weapons) => weapons.filter((weapon) => weapon.blk));
  const weapons = [...direct.reduce((best, set) => (total(sum(set)) > total(sum(best)) ? set : best))];
  for (const [i, slot] of list(model.WeaponSlots?.WeaponSlot).entries()) {
    if (slot.tier != null) continue;
    const index = slot.index ?? i;
    const used = new Set(sets.flat().filter((weapon) => weapon.slot === index).map((weapon) => weapon.preset));
    const presets = list(slot.WeaponPreset);
    const named = presets.filter((preset) => used.has(preset.name));
    const best = (named.length ? named : presets).reduce((a, b) => (a && total(sum(a.Weapon)) >= total(sum(b.Weapon)) ? a : b), null);
    weapons.push(...list(best?.Weapon));
  }
  return weapons;
}
/** Built in: carried by every fully upgraded aircraft. Optional: the most each pylon can add (pods, rails). */
export function countermeasures(model) {
  const builtin = sum(fixedWeapons(model)),
    optional = { large: 0, small: 0 };
  for (const slot of list(model.WeaponSlots?.WeaponSlot)) {
    if (slot.tier == null) continue;
    const presets = list(slot.WeaponPreset).map((preset) => sum(preset.Weapon));
    for (const kind of ['large', 'small']) optional[kind] += Math.max(0, ...presets.map((preset) => preset[kind]));
  }
  return total(builtin) + total(optional) ? { builtin, optional } : null;
}

if (process.argv[1]?.endsWith('update-countermeasure-calibers.mjs')) {
  const file = 'Data/vehicle-auxiliary-equipment.json';
  const data = JSON.parse(await fs.readFile(file, 'utf8'));
  const idx = JSON.parse(await fs.readFile('Data/datamine/vehicles/index.json', 'utf8'));
  const byId = new Map(idx.entries.filter((e) => e.group === 'aircraft').map((e) => [e.id, e]));
  let found = 0;
  for (const [id, vehicle] of Object.entries(data.vehicles)) {
    if (vehicle.platform === 'ground') continue;
    const entry = byId.get(id);
    if (!entry) continue;
    const result = countermeasures(JSON.parse(await fs.readFile('Data' + entry.detailUrl, 'utf8')));
    if (result) {
      vehicle.countermeasures = result;
      found++;
    } else delete vehicle.countermeasures;
  }
  data.countermeasure_source = `${idx.repository ?? 'gszabi99/War-Thunder-Datamine'}@${idx.commit} flightmodels`;
  await fs.writeFile(file, JSON.stringify(data, null, 2) + '\n');
  console.log(`countermeasure calibres for ${found} aircraft`);

  // Loadout entries name their dispensers ("60 × Countermeasures"); the game names some large
  // cartridges without "Large caliber", so each name gets the calibre of this aircraft's launchers.
  const { weaponLocales } = await import('./missile-catalog.mjs');
  const locales = weaponLocales(
    await fs.readFile(
      `artifacts/datamine-expanded/cache/${idx.commit}/presets/lang.vromfs.bin_u__lang__units_weaponry.csv`,
      'utf8',
    ),
  );
  const loadoutFile = 'Data/aircraft-loadouts.json';
  const loadouts = JSON.parse(await fs.readFile(loadoutFile, 'utf8'));
  let named = 0;
  for (const [id, vehicle] of Object.entries(loadouts.vehicles)) {
    delete vehicle.countermeasure_calibres;
    const entry = byId.get(id);
    if (!entry || !(vehicle.weapons ?? []).some((w) => /countermeasures/i.test(w.name ?? ''))) continue;
    const text = await fs.readFile('Data' + entry.detailUrl, 'utf8');
    const names = new Map();
    for (const [, blk] of text.matchAll(/"blk":"([^"]*rocketGuns\/countermeasure[^"]*)"/gi)) {
      const stem = blk.split('/').pop().replace(/\.blkx?$/i, '');
      const en = (locales.get(`weapons/${stem}`) ?? locales.get(`weapons/${stem.toLowerCase()}`))?.en;
      if (en) names.set(en, new Set([...(names.get(en) ?? []), calibre(blk)]));
    }
    // A name both calibres share on this aircraft stays without a tag.
    const calibres = Object.fromEntries(
      [...names].filter(([, kinds]) => kinds.size === 1).map(([name, kinds]) => [name, [...kinds][0]]),
    );
    if (Object.keys(calibres).length) {
      vehicle.countermeasure_calibres = calibres;
      named++;
    }
  }
  await fs.writeFile(loadoutFile, JSON.stringify(loadouts, null, 2) + '\n');
  console.log(`countermeasure names with calibres for ${named} loadouts`);
}
