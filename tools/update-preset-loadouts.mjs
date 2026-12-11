// Fill missing Wiki loadout tables from the same game snapshot as the vehicle index.
// Both commonWeapons and weapon-presets can reference WeaponSlots, not just Weapon.blk.
// Never overwrite a real Wiki grid, infer hardpoints from counts, or treat missing input as empty.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { weaponLocales } from './missile-catalog.mjs';
import { TREE_FILES } from './update-tech-trees.mjs';
import { customLoadout, customOption, customIconUrl, resolveWeapon, sourceReader, weaponPath } from './update-custom-loadouts.mjs';

const list = (value) => value == null ? [] : Array.isArray(value) ? value : [value];
const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
const optionalJson = async (file) => { try { return await readJson(file); } catch (e) { if (e.code !== 'ENOENT') throw e; return null; } };
const gameSource = (commit, file) => `https://github.com/gszabi99/War-Thunder-Datamine/blob/${commit}/${file}`;

export function needsGameLoadout(vehicle) {
  // Wiki refreshes may retain extra fields. Its successful status always takes precedence.
  return !vehicle?.weapons?.length || (vehicle.game_loadout_fallback === true && !/^OK/.test(vehicle.fetch_status ?? ''));
}

export function weaponSlotDefinitions(model) {
  const slots = new Map();
  for (const slot of list(model.WeaponSlots?.WeaponSlot)) {
    if (!Number.isInteger(slot.index) || slots.has(slot.index)) throw Error(`Invalid/duplicate slot ${slot.index}`);
    const options = new Map();
    for (const option of list(slot.WeaponPreset)) {
      if (typeof option.name !== 'string' || !option.name) throw Error(`Unnamed option in slot ${slot.index}`);
      if (options.has(option.name) && !isDeepStrictEqual(options.get(option.name), option))
        throw Error(`Conflicting option ${slot.index}/${option.name}`);
      options.set(option.name, option);
    }
    slots.set(slot.index, options);
  }
  return slots;
}

export function expandWeapons(weapons, slots, chain = []) {
  const output = [];
  for (const weapon of list(weapons)) {
    if (weapon?.dummy) continue;
    if (weapon?.blk) { output.push(weapon); continue; }
    if (!Number.isInteger(weapon?.slot) || typeof weapon.preset !== 'string' || !weapon.preset)
      throw Error('Weapon has neither a blk nor a valid slot/preset reference');
    const key = `${weapon.slot}/${weapon.preset}`;
    if (chain.includes(key) || chain.length >= 12) throw Error(`Cyclic weapon reference ${key}`);
    const option = slots.get(weapon.slot)?.get(weapon.preset);
    if (!option) throw Error(`Missing weapon option ${key}`);
    for (const child of expandWeapons(option.Weapon, slots, [...chain, key])) output.push({ ...child,
      ...(weapon.bullets != null ? { bullets: weapon.bullets } : {}),
      reqModification: [...new Set([...list(option.reqModification), ...list(child.reqModification), ...list(weapon.reqModification)])],
    });
  }
  return output;
}

function kindOf(weapon, document) {
  if (weapon.dummy || /countermeasure|dummy_weapon|fueltank|fuel_tank|undercarriage/i.test(weapon.blk)) return null;
  if (['countermeasures', 'flares', 'chaffs'].includes(weapon.trigger)) return null;
  if (document.bombGun) return 'bomb';
  if (document.torpedoGun) return 'torpedo';
  if (/cannon|machinegun/i.test(weapon.trigger ?? '') || /\/weapons\/(?:gun|cannon)/i.test(weapon.blk)) return 'gun';
  if (document.rocketGun) return ['aam', 'atgm', 'agm'].includes(weapon.trigger) ? 'missile' : 'rocket';
  return 'other';
}

export async function armamentItems(weapons, context) {
  const grouped = new Map();
  for (const weapon of weapons) {
    if (weapon.dummy || /countermeasure|dummy_weapon/i.test(weapon.blk)) continue;
    // Some legacy guns declare bullets:-1 (or a belt block), while the aircraft
    // explicitly supplies its positive ammunition count. That override is applied
    // after opening containers; the unused gun sentinel is not a carried count.
    const read = async (path) => {
      const document = await context.read(path);
      return document && !document.container && kindOf(weapon, document) === 'gun' &&
        (typeof document.bullets === 'object' || (document.bullets === -1 && Number.isFinite(weapon.bullets) && weapon.bullets >= 0))
        ? { ...document, bullets: 1 } : document;
    };
    const { document } = await resolveWeapon(weapon, read);
    const kind = kindOf(weapon, document);
    if (!kind) continue;
    const option = await customOption({ name: 'armament', Weapon: weapon }, { ...context, read });
    for (const store of option?.stores ?? []) {
      const key = `${kind}:${store.id}`;
      const entry = grouped.get(key) ?? { kind, id: store.id, name: store.name, name_zh: store.name_zh,
        count: 0, ...(kind === 'gun' ? { ammo: 0 } : {}), ...(store.untranslated ? { untranslated: true } : {}) };
      if (kind === 'gun') { entry.count++; entry.ammo += store.count; }
      else entry.count += store.count;
      grouped.set(key, entry);
    }
  }
  return [...grouped.values()];
}

const label = (items, zh) => items.map((item) => `${item.count} × ${(zh && item.name_zh) || item.name}`).join(' + ');
const massLabel = (mass) => mass == null ? null : `${mass} kg`;

/** Project exact editable options onto the existing table. tier is the display column; id is not. */
export function customLoadoutGrid(custom) {
  if (!custom) return { slot_count: 0, weapons: [] };
  const rows = new Map();
  for (const slot of custom.slots) for (const option of slot.options) {
    if (!Number.isInteger(slot.tier) || slot.tier < 0 || slot.tier >= custom.slot_count) throw Error('Invalid custom slot tier');
    // Do not merge differently weighted racks or alternative quantities of the same weapon.
    const key = JSON.stringify([option.stores, option.mass_kg]);
    const row = rows.get(key) ?? { name: option.name, name_zh: option.name_zh,
      weight: massLabel(option.mass_kg), icon_url: option.icon_url ?? null,
      available_slots: [], parameters: [], game_options: [] };
    if (!row.available_slots.includes(slot.tier + 1)) row.available_slots.push(slot.tier + 1);
    row.game_options.push({ slot: slot.id, option: option.id, display_slot: slot.tier + 1 });
    rows.set(key, row);
  }
  for (const row of rows.values()) row.available_slots.sort((a, b) => a - b);
  const limits = custom.limits;
  return { slot_count: custom.slot_count, weapons: [...rows.values()],
    maximum_load: massLabel(limits.max_mass_kg),
    wing_load_maximum: limits.max_left_mass_kg === limits.max_right_mass_kg ? massLabel(limits.max_left_mass_kg)
      : `L: ${massLabel(limits.max_left_mass_kg) ?? '—'} / R: ${massLabel(limits.max_right_mass_kg) ?? '—'}`,
    maximum_imbalance: massLabel(limits.max_imbalance_kg) };
}

export async function gameLoadout(unitId, model, context) {
  const slots = weaponSlotDefinitions(model);
  const fixed = await armamentItems(expandWeapons(model.commonWeapons?.Weapon, slots), context);
  const presets = [];
  for (const preset of list(model.weapon_presets?.preset)) {
    if (!preset.blk || typeof preset.name !== 'string') throw Error('Invalid weapon preset definition');
    const file = weaponPath(preset.blk);
    const document = await context.read(file);
    if (!document || typeof document !== 'object') throw Error(`Missing weapon preset ${file}`);
    const weapons = expandWeapons(document.Weapon, slots);
    const items = await armamentItems(weapons, context);
    const mods = [...new Set([...list(preset.reqModification), ...list(document.reqModification), ...weapons.flatMap((w) => list(w.reqModification))])];
    const names = mods.map((mod) => context.modName?.(mod) ?? mod);
    presets.push({ id: preset.name, name: label(items, false) || 'Without load', name_zh: label(items, true) || '无外挂', items,
      source: gameSource(context.commit, file),
      ...(mods.length ? { required_mod: mods.join(', '), required_mods: mods,
        required_mod_name: names.join(' + '), required_mod_name_zh: names.map((name) => context.zhMods?.[name] ?? name).join(' + ') } : {}) });
  }
  let custom = context.custom;
  if (custom && (custom.commit !== context.commit || custom.unit_id !== unitId)) throw Error('Mismatched custom-loadout snapshot');
  if (custom === undefined) custom = await customLoadout(unitId, model, { ...context, iconUrl: context.iconUrl ?? ((icon) => customIconUrl(icon)) });
  const grid = customLoadoutGrid(custom);
  return { ...grid, fixed_armament: fixed, presets, game_loadout_fallback: true,
    fetch_status: '游戏文件数据（官网暂无挂载表）', loadout_commit: context.commit,
    preset_source: gameSource(context.commit, `aces.vromfs.bin_u/gamedata/flightmodels/${unitId}.blkx`) };
}

export function mergeGameLoadout(previous, generated) {
  const shape = (weapon) => JSON.stringify([weapon.name, weapon.weight, weapon.available_slots]);
  const old = new Map((previous?.weapons ?? []).map((weapon) => [shape(weapon), weapon]));
  const weapons = generated.weapons.map((weapon) => {
    const before = old.get(shape(weapon));
    return before ? { ...before, ...weapon, parameters: before.parameters ?? weapon.parameters } : weapon;
  });
  return { ...previous, ...generated, weapons };
}

export async function main({ dataDirectory = 'Data', units = null, readSource = null } = {}) {
  const dataDir = resolve(dataDirectory);
  const file = join(dataDir, 'aircraft-loadouts.json');
  const data = await readJson(file);
  const index = await readJson(join(dataDir, 'datamine/vehicles/index.json'));
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  if (!/^[a-f0-9]{40}$/.test(commit ?? '') || commit !== index.commit) throw Error('Loadout fallback requires the requested snapshot index');
  const source = readSource ?? sourceReader(commit);
  const locales = weaponLocales(await source.text('lang.vromfs.bin_u/lang/units_weaponry.csv'));
  const byId = new Map(index.entries.filter((entry) => entry.group === 'aircraft').map((entry) => [entry.id, entry]));
  const customIndex = await optionalJson(join(dataDir, 'custom-loadouts/index.json'));
  const zhMods = (await optionalJson(join(dataDir, 'mod-names-zh.json')))?.mods ?? {};
  const targets = new Map();
  const modNames = new Map();
  for (const treeFile of TREE_FILES.filter((file) => /-(aviation|helicopter)\.json$/.test(file))) {
    const tree = await readJson(join(dataDir, treeFile));
    const type = treeFile.includes('helicopter') ? 'helicopter' : 'aviation';
    for (const vehicle of tree.vehicles) if ((!units || units.includes(vehicle.unit_id)) && needsGameLoadout(data.vehicles[vehicle.unit_id]))
      targets.set(vehicle.unit_id, { name: vehicle.vehicle, type });
    const mods = await optionalJson(join(dataDir, treeFile.replace('.json', '-mods.json')));
    for (const [id, vehicle] of Object.entries(mods?.vehicles ?? {})) for (const category of vehicle.categories ?? [])
      for (const mod of category.mods ?? []) modNames.set(`${id}:${mod.mod_id}`, mod.name);
  }
  const report = { commit, checked: targets.size, updated: 0, custom_grids: 0, fixed_armament: 0, presets: 0, failures: [] };
  const pending = [...targets];
  let cursor = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (cursor < pending.length) {
      const [id, meta] = pending[cursor++];
      try {
        const entry = byId.get(id);
        if (!entry) throw Error('Missing aircraft in snapshot index');
        const model = await optionalJson(join(dataDir, entry.detailUrl.replace(/^\//, ''))) ?? await source.json(entry.file);
        let custom;
        if (customIndex?.commit === commit && customIndex.vehicles[id]?.url) {
          const url = customIndex.vehicles[id].url;
          if (!/^\/custom-loadouts\/[a-z0-9_-]+\.json$/i.test(url)) throw Error('Invalid custom-loadout URL');
          // Manifests may be copied without assets by nightly staging. Resolve through the
          // read-only live release only for a matching commit; otherwise rebuild from source.
          custom = await optionalJson(join(dataDir, url.slice(1)));
          if (!custom && process.env.MAP_IMAGE_ROOT) custom = await optionalJson(join(process.env.MAP_IMAGE_ROOT, url.slice(1)));
        }
        const result = await gameLoadout(id, model, { commit, locales, read: source.json, custom, zhMods,
          modName: (mod) => modNames.get(`${id}:${mod}`) });
        data.vehicles[id] = mergeGameLoadout({ vehicle: meta.name, vehicle_type: meta.type, ...data.vehicles[id] }, result);
        report.updated++; report.custom_grids += result.weapons.length > 0 ? 1 : 0;
        report.fixed_armament += result.fixed_armament.length > 0 ? 1 : 0; report.presets += result.presets.length;
      } catch (error) { report.failures.push({ unit_id: id, reason: error.message }); }
    }
  }));
  if (report.failures.length) throw Error(`Game loadouts failed; output unchanged: ${JSON.stringify(report)}`);
  data.game_loadout_source = { commit, vehicles: report.updated };
  await writeFile(`${file}.next`, JSON.stringify(data, null, 2) + '\n');
  await rename(`${file}.next`, file);
  console.log(JSON.stringify(report));
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), options = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!args[i + 1] || !['--data-dir', '--units'].includes(args[i])) throw Error('Usage: node tools/update-preset-loadouts.mjs [--data-dir path] [--units id,id]');
    if (args[i] === '--data-dir') options.dataDirectory = args[i + 1];
    else options.units = args[i + 1].split(',').filter(Boolean);
  }
  await main(options);
}
