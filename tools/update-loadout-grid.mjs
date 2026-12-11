// Synchronize suspended-armament grids from the current pinned WeaponSlots export.
// Client tiers define every visible column, including blanks; game options define
// names, quantities, carried masses and positions. Retain verified intrinsic
// weapon parameters, never infer positions from the obsolete Wiki layout.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {sourceReader} from './update-custom-loadouts.mjs';
import {releaseLimitsForWeapon} from './loadout-release-limits.mjs';

const json = async (file) => JSON.parse(await readFile(file, 'utf8'));
const clean = (name) => String(name ?? '').normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g, '').trim();
export const loadoutKey = (name) => clean(name).replace(/(?:^|\+\s*)1\s*×\s*/g, (s) => s.startsWith('+') ? '+' : '')
  .replace(/Type 130-2(?= rockets)/gi, 'Type 130-1').replace(/Paveway II \(Mk\.(?:13|18)\) 1000 lb guided bomb/gi, 'Paveway II guided bomb').replace(/Enhanced Paveway II 1000 lb guided bomb/gi, 'Enhanced Paveway II guided bomb').replace(/250 kg Type 250-2 bomb/gi, '250 kg 250-2 bomb').replace(/[\s+]/g, '').toLowerCase();
const label = (name) => clean(name).replace(/^1\s*×\s*/, '');
const isGun = (option) => option.stores.some((s) => /\b(?:(?:auto)?cannon|machine ?gun)\b/i.test(s.name));
export function displayName(option, zh = false) {
  const groups = new Map();
  for (const store of option.stores) {
    const name = clean((zh && store.name_zh) || store.name);
    groups.set(name, (groups.get(name) ?? 0) + store.count);
  }
  return [...groups].map(([name, count]) => `${count === 1 ? '' : count + ' × '}${name}`).join(' + ');
}
const keyFor = (option) => isGun(option) && option.stores.length === 1
  ? loadoutKey(option.stores[0].name) : loadoutKey(displayName(option));
const sorted = (values) => [...new Set(values)].sort((a,b) => a-b);

/** Resolve legacy Wiki column conventions against the game's explicit slot/tier
 * coordinates and every matching existing row. Accept only when all valid
 * mappings give the SAME positions for every missing option. No count guesses. */
export function verifiedGridMapping(previous, custom, groups, missing) {
  const count = previous.slot_count;
  const tiers = sorted(custom.slots.map((s) => s.tier));
  const candidates = [
    new Map(custom.slots.map((s) => [s.id, s.id])),
    new Map(custom.slots.map((s) => [s.id, s.tier + 1])),
    new Map(custom.slots.map((s) => [s.id, count - s.tier])),
    ...(tiers.length === count ? [
      new Map(custom.slots.map((s) => [s.id, tiers.indexOf(s.tier) + 1])),
      new Map(custom.slots.map((s) => [s.id, count - tiers.indexOf(s.tier)])),
    ] : []),
  ];
  const matching = previous.weapons.filter((w) => !w.game_loadout_supplement && groups.has(loadoutKey(w.name)));
  if (!matching.length) return {skipped:'no_matching_slot_evidence'};
  const valid = candidates.filter((map) => [...map.values()].every((n) => Number.isInteger(n) && n >= 1 && n <= count) &&
    matching.every((row) => (row.available_slots ?? []).every((n) => groups.get(loadoutKey(row.name)).slots.some((id) => map.get(id) === n))));
  if (!valid.length) return {skipped:'source_slot_mismatch'};
  const projected = (map) => JSON.stringify(missing.map(([,g]) => {
    const variants = new Map();
    for (const {slot, option} of g.options) {
      const key = JSON.stringify([displayName(option), option.mass_kg]);
      if (!variants.has(key)) variants.set(key, []);
      variants.get(key).push(map.get(slot));
    }
    return [...variants].map(([key,slots]) => [key,sorted(slots)]);
  }));
  if (new Set(valid.map(projected)).size !== 1) return {skipped:'ambiguous_slot_mapping'};
  return {map:valid[0]};
}
export function supplementGrid(previous, custom, parameterRows = new Map()) {
  if (previous) {
    previous = { ...previous, weapons: (previous.weapons ?? []).filter((w) => !w.game_loadout_supplement) };
    delete previous.loadout_supplement_commit;
  }
  if (!previous?.slot_count || !previous.weapons?.length || previous.mounting_type ||
      previous.game_loadout_fallback) return { vehicle: previous, added: [], skipped: null };
  const base = previous.weapons.filter((w) => !w.game_loadout_supplement);
  const groups = new Map();
  for (const slot of custom.slots) for (const option of slot.options) {
    const key = keyFor(option);
    const group = groups.get(key) ?? { options: [], slots: [] };
    group.options.push({ slot: slot.id, option });
    group.slots.push(slot.id);
    groups.set(key, group);
  }
  const existing = new Set(base.map((w) => loadoutKey(w.name)));
  const missing = [...groups].filter(([key, group]) => !existing.has(key) &&
    !group.options.some(({option}) => isGun(option) || option.stores.every((s) => /countermeasures/i.test(s.name)) || option.stores.some((s) => s.untranslated)));
  if (!missing.length) return { vehicle: { ...previous, weapons: base }, added: [], skipped: null };
  const mapping = verifiedGridMapping({...previous, weapons:base}, custom, groups, missing);
  if (mapping.skipped) return { vehicle: { ...previous, weapons: base }, added: [], skipped: mapping.skipped };
  const added = [];
  for (const [key, group] of missing) {
    // Separate racks whose carried masses differ, even if their labels coincide.
    const byMass = new Map();
    for (const item of group.options) {
      const massKey = JSON.stringify([displayName(item.option), item.option.mass_kg]);
      if (!byMass.has(massKey)) byMass.set(massKey, []);
      byMass.get(massKey).push(item);
    }
    for (const variants of byMass.values()) {
      const option = variants[0].option;
      added.push({
        name: displayName(option), name_zh: displayName(option, true),
        weight: option.weight_complete && option.mass_kg != null ? `${option.mass_kg} kg` : null,
        icon_url: option.icon_url ?? null,
        available_slots: sorted(variants.map((v) => mapping.map.get(v.slot))),
        parameters: structuredClone(parameterRows.get(key) ?? []),
        game_loadout_supplement: true,
        game_options: variants.map(({slot, option: o}) => ({slot, option: o.id, display_slot: mapping.map.get(slot)})),
        loadout_source: custom.source,
        loadout_commit: custom.commit,
      });
    }
  }
  const weapons = [...base];
  for (const row of added) {
    const category = /air-to-air missiles/i.test(row.name) ? /air-to-air missiles/i : null;
    const last = category ? weapons.findLastIndex((w) => category.test(w.name)) : -1;
    if (last >= 0) weapons.splice(last + 1, 0, row); else weapons.push(row);
  }
  return { vehicle: { ...previous, weapons, loadout_supplement_commit: custom.commit }, added, skipped: null };
}


/** Rebuild legacy grids that cannot be safely mapped, using the client's exact
 * ascending tier positions. Keep empty columns; never compact the 13-slot grid.
 * See gui.vromfs.bin_u/scripts/weaponry/weaponrypresetsparams.nut in source commit. */
export function synchronizeGameGrid(previous, custom, model, parameterRows = new Map()) {
  const list = (x) => x == null ? [] : Array.isArray(x) ? x : [x];
  const source = model?.WeaponSlots;
  if (!source || (source.weaponsSlotCount ?? 13) !== custom.slot_count) throw Error('Game slot count mismatch');
  const rawSlots = new Map(list(source.WeaponSlot).map((s) => [s.index, s]));
  if (!Number.isInteger(custom.slot_count) || custom.slot_count < 1) throw Error('Invalid game column count');
  const rows = new Map();
  for (const slot of custom.slots) {
    const raw = rawSlots.get(slot.id);
    if (!raw || raw.tier !== slot.tier || !Number.isInteger(slot.tier) || slot.tier < 0 || slot.tier >= custom.slot_count)
      throw Error('Game slot identity/tier mismatch');
    const options = new Set(list(raw.WeaponPreset).map((o) => o.name));
    for (const option of slot.options) {
      if (!options.has(option.id)) throw Error('Game option missing from source');
      if (!option.stores?.length || option.stores.some((s) => !Number.isFinite(s.count) || s.count < 0))
        throw Error('Invalid game store count');
      // Gun store.count is ammunition, not a count of cannon pods. Display the
      // weapon name and keep its exact round count as a separate parameter.
      const gun = (s) => /\b(?:(?:auto)?cannon|machine ?gun)\b/i.test(s.name);
      const naming = {stores:option.stores.map((s) => gun(s) ? {...s,count:1} : s)};
      const name = displayName(naming);
      const ammunition = option.stores.filter(gun).map((s) => ({name:s.name,name_zh:s.name_zh,rounds:s.count}));
      const key = JSON.stringify([name,option.mass_kg,ammunition]);
      let row=rows.get(key);
      if (!row) {
        const oldRow=previous?.game_loadout_grid && previous.loadout_commit===custom.commit
          ? previous.weapons?.find((w)=>w.name===name && w.weight===(option.weight_complete && option.mass_kg!=null?option.mass_kg+' kg':null)
            && JSON.stringify(w.gun_ammunition??[])===JSON.stringify(ammunition)) : null;
        // A repeat synchronization must retain source-enriched parameters from
        // this same snapshot rather than relearn them from a shrinking Wiki pool.
        const ownRows=(previous?.weapons??[]).filter((w)=>loadoutKey(w.name)===loadoutKey(name));
        const ownParameters=commonParameters({vehicles:{current:{weapons:ownRows}}}).get(loadoutKey(name));
        const parameters=structuredClone(oldRow?.parameters ?? ownParameters ?? parameterRows.get(loadoutKey(name)) ?? [])
          .filter((p)=>p.label!=='弹药数量');
        for(const item of ammunition) parameters.push({label:'弹药数量',value:`${item.name_zh || item.name}: ${item.rounds} 发`});
        row={name,name_zh:displayName(naming,true),
          weight:option.weight_complete && option.mass_kg != null ? `${option.mass_kg} kg` : null,
          icon_url:option.icon_url??null,available_slots:[],parameters,game_options:[],
          game_loadout_grid:true,loadout_source:custom.source,loadout_commit:custom.commit,
          ...(ammunition.length?{gun_ammunition:ammunition}:{}),
          ...(oldRow?.game_parameter_source?{game_parameter_source:structuredClone(oldRow.game_parameter_source)}:{}),
          ...(option.stores.some((s)=>s.untranslated)?{untranslated:true}:{})};
        const donors=(previous?.weapons??[]).filter((w)=>loadoutKey(w.name)===loadoutKey(name));
        for(const field of ['battle_zone_damage','seeker_ranges','seeker_band_source','man_in_the_loop']) {
          const values=donors.map((w)=>w[field]).filter((v)=>v!=null);
          if(values.length && new Set(values.map((v)=>JSON.stringify(v))).size===1) row[field]=structuredClone(values[0]);
        }
        rows.set(key,row);
      }
      row.available_slots.push(slot.tier+1);
      row.game_options.push({slot:slot.id,option:option.id,display_slot:slot.tier+1});
    }
  }
  for(const row of rows.values()){
    row.available_slots=sorted(row.available_slots);
    const limits=releaseLimitsForWeapon(model,row);
    if(Object.keys(limits).length)row.release_limit_by_slot=limits;
  }
  const mass=(n)=>n==null?null:`${n} kg`;
  const limits=custom.limits;
  const result={...previous,slot_count:custom.slot_count,weapons:[...rows.values()],
    maximum_load:mass(limits.max_mass_kg),
    wing_load_maximum:limits.max_left_mass_kg===limits.max_right_mass_kg?mass(limits.max_left_mass_kg)
      :`L: ${mass(limits.max_left_mass_kg)??'—'} / R: ${mass(limits.max_right_mass_kg)??'—'}`,
    maximum_imbalance:mass(limits.max_imbalance_kg),
    game_loadout_grid:true,loadout_commit:custom.commit,loadout_source:custom.source,
    fetch_status:'OK（挂载与当前游戏数据同步）'};
  delete result.loadout_supplement_commit;
  return result;
}


/** Only reuse unambiguous per-projectile parameters for exactly the same label.
 * Slot restrictions, mount weights and other aircraft-specific values never copy. */
export function commonParameters(data) {
  const allowed = new Set(['Aspect','Band','Caliber','Explosive Mass','Explosive Type','Guidance','IRCCM','Launch range','Lock range','Lock range in all-aspect','Lock range in rear-aspect','Maximum overload','Maximum speed','Missile guidance time','Moving target lock range','Projectile Mass','Shoot down','TNT equivalent','Thrust vectoring','Firing range','Fuze Delay','Fuze Sensitivity','Man-in-the-loop']);
  const groups = new Map();
  for (const vehicle of Object.values(data.vehicles)) for (const row of vehicle.weapons ?? []) {
    if (row.game_loadout_supplement || !row.parameters?.length) continue;
    // Generated fields must keep their provenance, never return as Wiki donors.
    // A later manually changed value is distinct and remains eligible.
    const generated=row.game_parameter_source?.parameters??[];
    const retained=[...new Map([...(row.game_parameter_source?.wiki_fallback??[]),...row.parameters.filter((p)=>!generated.some((g)=>g.label===p.label && JSON.stringify(g.value)===JSON.stringify(p.value)))].map(p=>[p.label,p])).values()];
    if (!retained.length) continue;
    const key = loadoutKey(row.name);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(retained);
  }
  return new Map([...groups].map(([key, sets]) => [key, sets[0].filter((p) =>
    allowed.has(p.label) && sets.every((set) => set.some((q) => q.label === p.label && JSON.stringify(q.value) === JSON.stringify(p.value))))]));
}

export async function main({dataDirectory = 'Data'} = {}) {
  const dataDir = resolve(dataDirectory);
  const file = join(dataDir, 'aircraft-loadouts.json');
  const data = await json(file);
  const index = await json(join(dataDir, 'datamine/vehicles/index.json'));
  const customIndex = await json(join(dataDir, 'custom-loadouts/index.json'));
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  if (!/^[a-f0-9]{40}$/.test(commit ?? '') || commit !== index.commit || commit !== customIndex.commit)
    throw Error('Loadout grid supplement requires matching current game snapshots');
  const parameters = commonParameters(data);
  const report = {commit, game_version:index.version, checked:0, vehicles:0, weapons:0, added:{}, synchronized:{}, skipped:[], unknown:[]};
  const byId = new Map((index.entries??[]).map((e)=>[e.id,e]));
  const source = sourceReader(commit);
  for (const [id, entry] of Object.entries(customIndex.vehicles)) {
    const previous = data.vehicles[id];
    if (!previous) continue;
    if (!/^\/custom-loadouts\/[a-z0-9_-]+\.json$/i.test(entry.url)) throw Error('Invalid custom-loadout path');
    let custom;
    try { custom = await json(join(dataDir, entry.url.slice(1))); }
    catch (e) {
      if (e.code !== 'ENOENT' || !process.env.MAP_IMAGE_ROOT) throw e;
      custom = await json(join(process.env.MAP_IMAGE_ROOT, entry.url.slice(1)));
    }
    if (custom.commit !== commit || custom.unit_id !== id) throw Error(`Mismatched custom data: ${id}`);
    // Whole-aircraft presets have no editable physical pylons to project into a grid.
    if (custom.mode === 'fixed-presets') { report.skipped.push({unit_id:id, reason:'fixed_presets'}); continue; }
    report.checked++;
    const result = supplementGrid(previous, custom, parameters);
    if (custom.slots.some((slot)=>slot.options.length)) {
      const entry = byId.get(id);
      if (!entry || !/^\/datamine\/vehicles\/[a-f0-9]{40}\/[a-f0-9]+\.json$/.test(entry.detailUrl??'')) throw Error(`Missing game model: ${id}`);
      let model;
      try {model=await json(join(dataDir,entry.detailUrl.slice(1)));}
      catch(e){if(e.code!=='ENOENT')throw e;model=await source.json(entry.file);}
      const synced=synchronizeGameGrid(previous,custom,model,parameters);
      data.vehicles[id]=synced;
      report.synchronized[id]={before_rows:previous.weapons?.length??0,rows:synced.weapons.length,columns:synced.slot_count,reason:result.skipped??'synchronize_current_game'};
      for(const w of synced.weapons)if(w.untranslated||w.weight==null)report.unknown.push({unit_id:id,name:w.name,unknown_name:!!w.untranslated,unknown_weight:w.weight==null});
      continue;
    }
    data.vehicles[id] = result.vehicle;
    if (result.skipped) { report.skipped.push({unit_id:id, reason:result.skipped}); continue; }
    if (result.added.length) {
      report.vehicles++; report.weapons += result.added.length;
      report.added[id] = result.added.map((w) => ({name:w.name, slots:w.available_slots}));
    }
  }
  data.game_loadout_supplement_source = {commit, game_version:index.version, vehicles:report.vehicles, weapons:report.weapons};
  data.game_loadout_grid_source = {commit,game_version:index.version,vehicles:Object.keys(report.synchronized).length,unknown:report.unknown};
  await writeFile(file+'.next', JSON.stringify(data,null,2)+'\n');
  await rename(file+'.next',file);
  console.log(JSON.stringify(report));
  return report;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args=process.argv.slice(2);
  if(args.length && (args.length!==2 || args[0]!=='--data-dir'))throw Error('Usage: node tools/update-loadout-grid.mjs [--data-dir path]');
  await main({dataDirectory:args[1]??'Data'});
}

