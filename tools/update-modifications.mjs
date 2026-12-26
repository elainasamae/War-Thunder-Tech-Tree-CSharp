// The modifications tab of every tree vehicle, kept in step with the game files of the datamine snapshot:
//   char.vromfs.bin_u/config/wpcost.blkx          per vehicle: each modification's tier, research (RP),
//                                                 purchase (SL) and Golden Eagle costs, prerequisite;
//   char.vromfs.bin_u/config/modifications.blkx   class (category) and picture of each modification;
//   lang.vromfs.bin_u/lang/units_modifications.csv names (English and Chinese).
// Entries first taken from the official wiki follow the game too: names, category, column, tiers and costs,
// including its layout-only prevModification links. Vehicles without a wiki page (gift and event vehicles,
// new ones) get the whole tree from the game files. Prerequisites go to modification-dependencies.json.
// Names are formed the way the client does it (getModificationInfo in scripts/weaponry/bulletsinfo.nut).
// Tier 0 items (ammunition, expendables, premium extras) are not modifications of the tree.
// Runs in the nightly datamine update after update-new-vehicles-wiki.mjs (SITE_DATA):
//   node tools/update-modifications.mjs
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { weaponLocales } from './missile-catalog.mjs';
import { TREE_FILES } from './update-tech-trees.mjs';
import { sourceReader, weaponPath } from './update-custom-loadouts.mjs';

const REPO = 'gszabi99/War-Thunder-Datamine';
const ICONS = 'https://static.encyclopedia.warthunder.com/gui_skin/';
/** Categories of the mod tree by modification class, as the wiki (and the game) name them. */
const CATEGORIES = {
  mobility: 'Mobility', protection: 'Protection', firepower: 'Firepower',
  lth: 'Flight performance', armor: 'Survivability', weapon: 'Weaponry',
  seakeeping: 'Seakeeping', unsinkability: 'Unsinkability',
};
const DEFAULT_CATEGORY = { ground: 'Firepower', aviation: 'Weaponry', helicopter: 'Weaponry', ship: 'Firepower', boat: 'Firepower' };
const ORDER = { ground: ['Mobility', 'Protection', 'Firepower'], aviation: ['Flight performance', 'Survivability', 'Weaponry'],
  helicopter: ['Flight performance', 'Survivability', 'Weaponry'], ship: ['Seakeeping', 'Unsinkability', 'Firepower'], boat: ['Seakeeping', 'Unsinkability', 'Firepower'] };
const format = (n) => n.toLocaleString('en-US');
const list = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);

/** A modification's costs in the wiki's fields: nothing to pay where the game asks nothing (premium vehicles). */
export function costs(game) {
  const rp = game.reqExp > 0 ? game.reqExp : null;
  const sl = rp != null || game.value > 0 ? game.value ?? 0 : null;
  const ge = game.openCostGold > 0 ? game.openCostGold : null;
  return {
    research_display: rp == null ? null : format(rp), research_rp: rp,
    purchase_display: sl == null ? null : format(sl), purchase_sl: sl,
    ge_display: ge == null ? null : `or ${format(ge)}`, ge_cost: ge,
  };
}
const tidy = (text) => String(text ?? '').replace(/\\[nt]/g, ' ').replace(/\s+/g, ' ').trim();
const isPack = (id) => id.includes('_ammo_pack');
/** Finds a language row by exact id, else (unless `exact`) by id in lower case; { en, zh } or undefined. */
const localeFinder = (locales, exact = false) => (...keys) => {
  for (const key of keys) { const row = locales.get(key) ?? (exact ? undefined : locales.get(key.toLowerCase())); if (row?.en && !/%[sd]/.test(row.en + row.zh)) return { en: tidy(row.en), zh: tidy(row.zh) }; }
};
/** Guns' belts and barrels share one text with the caliber in it: "Offensive 12.7 mm belts", "New 20 mm cannons (turret)". */
export function patternName(modId, caliber, locales) {
  const [, turret = '', kind] = /_(turret_)?(belt_pack|new_gun)$/.exec(modId) ?? [];
  if (!kind || !(caliber > 0)) return;
  const key = `modification/_${turret}${kind}`, row = (caliber >= 15 && locales.get(`${key}/cannon`)?.en && locales.get(`${key}/cannon`)) || locales.get(key);
  return row?.en ? { en: tidy(row.en.replace('%s', caliber)), zh: tidy(row.zh.replace('%s', caliber)) } : undefined;
}
/** The first round of each belt: "<weapon file>|<belt>" → its index entry. */
export function firstRounds(entries) {
  const rounds = new Map();
  for (const entry of entries) for (const { file, path } of entry.usedBy ?? [])
    if (path[1] === 'bullet' && (path[2] ?? 0) === 0) rounds.set(`${file.toLowerCase()}|${path[0]}`, entry);
  return rounds;
}
/** An ammunition pack has the name of the first round it opens, else of the belt: M61 shot, 3BM60, .50 API. */
export function packName(modId, model, definitions, guns, rounds, locale, belts = locale) {
  const own = model.modifications ?? {};
  for (const [child, override] of Object.entries(own)) {
    const shared = definitions[child];
    if (!list(override?.reqModification ?? shared?.reqModification).includes(modId)) continue;
    const key = list({ ...shared?.effects, ...override?.effects }.additiveBulletMod)[0];
    if (!key) continue;
    const bullet = [...guns].map((file) => rounds.get(`${file}|${key}`)).find(Boolean)?.bulletName;
    return (bullet && locale(bullet, `weapons/${bullet}/short`)) || belts(`${child}/name`);
  }
}
/** "!#ui/gameuiskin#new_tank_engine.avif" → the encyclopedia's picture of it. */
export const iconUrl = (image) => {
  const name = typeof image === 'string' ? image.split('#').at(-1).replace(/\.[a-z]+$/i, '') : '';
  return name ? `${ICONS}${name}.png` : null;
};

/** Resolve the per-vehicle overrides just as initunitweapons.nut does. Only reqModification
 * is a research prerequisite; prevModification positions a card without creating an arrow. */
export function layoutFromGame(mods, game, definitions, type) {
  const ids = new Set(mods.map((mod) => mod.mod_id));
  return layout(mods.map((mod) => {
    const own = game[mod.mod_id] ?? {};
    const shared = definitions[mod.mod_id] ?? {};
    const previous = own.prevModification ?? shared.prevModification;
    return {
      ...mod,
      category: CATEGORIES[own.modClass ?? shared.modClass] ?? DEFAULT_CATEGORY[type],
      requires: list(own.reqModification).find((id) => ids.has(id)),
      previous: ids.has(previous) ? previous : undefined,
    };
  }), type);
}

/**
 * The client's modstree.nut insertMod/generatePositions algorithm, without the research-bonus column:
 * https://github.com/gszabi99/War-Thunder-Datamine/blob/6869f5d428002e65ea6bc4965177fd1508e114f6/gui.vromfs.bin_u/scripts/weaponry/modstree.nut
 * Prerequisite/previous chains reserve the intervening tiers before independent mods fill free cells.
 * A predecessor can also move an item into its category; only `requires` is a research dependency.
 */
export function layout(mods, type) {
  const order = ORDER[type] ?? [];
  const names = [...new Set(mods.map((mod) => mod.category))]
    .sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  const tree = names.map((name) => [name]);
  const entries = mods.map((mod) => ({ ...mod }));
  const ids = new Set(entries.map((mod) => mod.mod_id));
  const find = (branch, id) => {
    for (let index = 0; index < branch.length; index++) {
      const item = branch[index];
      if (Array.isArray(item)) {
        const found = find(item, id);
        if (found) return found;
      } else if (item && typeof item === 'object' && item.mod_id === id) return { branch, index };
    }
    return null;
  };
  const insert = (mod) => {
    const required = Array.isArray(mod.requires) ? mod.requires[0] : mod.requires;
    const previous = required || mod.previous;
    if (!previous || !ids.has(previous)) {
      tree.find((branch) => branch[0] === mod.category).push(mod);
      return true;
    }
    const found = find(tree, previous);
    if (!found) return false;
    if (found.index === 0) found.branch.push(mod);
    else found.branch[found.index] = [found.branch[found.index], mod];
    return true;
  };
  const pending = entries.filter((mod) => !insert(mod));
  // The game retries unplaced predecessors in reverse order, which also fixes sibling order.
  let changed = true;
  while (pending.length && changed) {
    changed = false;
    for (let index = pending.length - 1; index >= 0; index--) {
      if (!insert(pending[index])) continue;
      pending.splice(index, 1);
      changed = true;
    }
  }
  if (pending.length) throw Error(`Cyclic modification layout: ${pending.map((mod) => mod.mod_id).join(', ')}`);

  const isMod = (item) => item && !Array.isArray(item) && typeof item === 'object';
  const shift = (branch, offset) => {
    if (Array.isArray(branch)) branch.forEach((item) => shift(item, offset));
    else if (isMod(branch)) branch.column = (branch.column ?? 0) + offset;
  };
  const mergeOffset = (branch, tiers) => {
    if (isMod(branch)) return (tiers[branch.tier] ?? 0) - branch.column;
    if (Array.isArray(branch)) return Math.max(...branch.map((item) => mergeOffset(item, tiers)));
    return 0;
  };
  const addTiers = (base, added, offset) => {
    for (const [tier, width] of Object.entries(added)) base[tier] = offset + width;
    return base;
  };
  const positions = (branch) => {
    const isCategory = typeof branch[0] === 'string';
    const rootTier = isCategory ? -1 : branch[0].tier;
    const sideBranches = [], sideTiers = [];
    let tiers = {};
    for (const item of branch.slice(1)) {
      let itemTiers, side;
      if (isMod(item)) {
        item.column = 0;
        itemTiers = { [item.tier]: 1 };
        if (rootTier >= 0) for (let tier = rootTier + 1; tier < item.tier; tier++) itemTiers[tier] = 1;
        side = isCategory || item.tier === rootTier;
      } else {
        itemTiers = positions(item);
        side = item[0].tier === rootTier;
        if (rootTier >= 0) for (let tier = rootTier + 1; tier < item[0].tier; tier++) itemTiers[tier] = 1;
      }
      if (side) {
        sideBranches.push(item);
        sideTiers.push(itemTiers);
      } else {
        const offset = Object.keys(tiers).length ? mergeOffset(item, tiers) : 0;
        shift(item, offset);
        addTiers(tiers, itemTiers, offset);
      }
    }
    if (!isCategory) {
      tiers[rootTier] = 1;
      branch[0].column = 0;
      const haveLeft = sideBranches.length > 1;
      const rightCount = sideBranches.length - (haveLeft ? 1 : 0);
      for (let index = 0; index < rightCount; index++) {
        const offset = Object.keys(tiers).length ? mergeOffset(sideBranches[index], tiers) : 0;
        shift(sideBranches[index], offset);
        addTiers(tiers, sideTiers[index], offset);
      }
      if (haveLeft) {
        const left = sideBranches.length - 1;
        const offset = Math.max(0, ...Object.values(sideTiers[left]));
        shift(branch, offset);
        shift(sideBranches[left], -offset);
        tiers = addTiers(sideTiers[left], tiers, offset);
      }
    } else {
      // Independent modifications fill the remaining positions only after all chains are placed.
      for (const mod of sideBranches) {
        mod.column = tiers[mod.tier] ?? 0;
        tiers[mod.tier] = mod.column + 1;
      }
    }
    return tiers;
  };
  const collect = (branch) => branch.flatMap((item) => Array.isArray(item) ? collect(item) : isMod(item) ? [item] : []);
  return tree.filter((branch) => branch.length > 1).map((branch) => {
    positions(branch);
    return {
      name: branch[0],
      mods: collect(branch).map(({ category, requires, previous, ...mod }) => ({ ...mod, column: mod.column + 1 }))
        .sort((a, b) => a.tier - b.tier || a.column - b.column),
    };
  });
}

// A projectile is indexed once, but usedBy records every original position, including
// repeated rounds in a belt and distinct guns that use the same projectile.
export function ammunitionByWeapon(entries) {
  const weapons = new Map();
  for (const projectile of entries) {
    for (const use of projectile.usedBy ?? []) {
      const path = use.path;
      const bullet = path.indexOf('bullet');
      if (bullet < 0 || bullet > 1 || path.length > bullet+2) continue;
      const index = path[bullet+1] ?? 0;
      if (!Number.isInteger(index) || index < 0) continue;
      const file = use.file.toLowerCase();
      const key = bullet === 0 ? '' : path[0];
      if (!weapons.has(file)) weapons.set(file,{ name:use.weapon, group:use.group, belts:new Map(), detailId:use.id?.split('-')[0] });
      const belts = weapons.get(file).belts;
      if (!belts.has(key)) {
        const name = !key ? '武器默认' : use.belt && use.belt!==key ? use.belt : '弹种';
        belts.set(key,{name,rounds:[]});
      }
      belts.get(key).rounds[index]=projectile.name;
    }
  }
  return weapons;
}

function mountedGuns(node, weapons, found = new Set()) {
  if (!node || typeof node !== 'object') return found;
  if (typeof node.blk === 'string') {
    const file = 'aces.vromfs.bin_u/'+node.blk.toLowerCase().replace(/\.blk$/,'.blkx');
    if (weapons.has(file)) found.add(file);
  }
  for (const child of Object.values(node)) if (typeof child === 'object') mountedGuns(child,weapons,found);
  return found;
}

export function modificationAmmunition(model, definitions, weapons, modIds, podGuns = new Map()) {
  const result=new Map(), own=model.modifications ?? {};
  const guns=mountedGuns(model, weapons);
  const standard=mountedGuns(model.commonWeapons, weapons);
  function add(id,file,key) {
    if (!modIds.has(id)) return;
    const gun=weapons.get(file), belt=gun.belts.get(key);
    if (!belt || !belt.rounds.length || Array.from(belt.rounds).some(r=>!r)) return;
    if (!result.has(id)) result.set(id, new Map());
    const byGun=result.get(id);
    if (!byGun.has(file)) byGun.set(file,{weapon:gun.name, belts:[]});
    const belts=byGun.get(file).belts;
    if (!belts.includes(belt)) belts.push(belt);
  }
  for (const [child,override] of Object.entries(own)) {
    const shared=definitions[child];
    const effects={...shared?.effects,...override?.effects};
    const keys=[...list(effects.bulletMod),...list(effects.additiveBulletMod)];
    // Hidden ammo choices belong to their unlock pack. A visible mod's prerequisite
    // is a separate research step and does not grant that mod's ammunition.
    const unlocks = modIds.has(child) ? [child] : list(override?.reqModification ?? shared?.reqModification);
    for (const key of keys) for (const file of guns) {
      for (const id of unlocks) add(id,file,key);
    }
    if ((override.modUpgradeType ?? shared?.modUpgradeType) === 'new_gun') {
      for (const file of guns) {
        if (list(effects.weaponMod).some(key => weapons.get(file).upgradeKeys?.has(key))) add(child,file,'');
      }
    }
    if (modIds.has(child) && effects.commonWeapons && (override?.modClass ?? shared?.modClass)==='weapon') {
      for (const file of mountedGuns(effects.commonWeapons,weapons)) {
        if (weapons.get(file).group==='aircraft' && !standard.has(file)) add(child,file,'');
      }
    }
  }
  for (const [id,files] of podGuns) for (const file of files) add(id,file,'');
  const ammunition = new Map();
  for (const [id,byGun] of result) {
    const unique = new Map();
    for (const gun of byGun.values()) unique.set(JSON.stringify(gun),gun);
    ammunition.set(id,[...unique.values()]);
  }
  return ammunition;
}

// Only a requirement on the game slot, preset or weapon itself associates a store
// with a card. Fixed presets can contain several stores unlocked by different cards.
export async function modificationStores(model, modIds, readPreset, resolveStore) {
  const stores = new Map(), podGuns = new Map();
  function add(ids, field, items) {
    if (!items.length || items.some(item => !item)) return;
    const choice = [...new Set(items.map(item => item.name))].join(' + ');
    for (const id of ids) {
      if (!modIds.has(id)) continue;
      if (!stores.has(id)) stores.set(id,{});
      const choices = stores.get(id)[field] ??= [];
      if (!choices.includes(choice)) choices.push(choice);
      for (const item of items) if (item.gun) {
        if (!podGuns.has(id)) podGuns.set(id,new Set());
        podGuns.get(id).add(item.gun);
      }
    }
  }
  const slots = new Map();
  for (const slot of list(model.WeaponSlots?.WeaponSlot)) {
    const options = new Map();
    slots.set(slot.index,options);
    for (const option of list(slot.WeaponPreset)) {
      options.set(option.name,option);
      const ids = list(option.reqModification);
      const parts = list(option.Weapon).filter(w => w.blk && !w.dummy);
      if (ids.some(id => modIds.has(id))) add(ids,'options',await Promise.all(parts.map(w => resolveStore(w.blk))));
      for (const part of parts) {
        const specific = list(part.reqModification).filter(id => modIds.has(id) && !ids.includes(id));
        if (specific.length) add(specific,'options',[await resolveStore(part.blk)]);
      }
    }
  }
  function expand(weapon, visited = new Set()) {
    if (weapon.dummy) return [];
    if (weapon.blk) return [weapon.blk];
    const option = slots.get(weapon.slot)?.get(weapon.preset);
    if (!option || visited.has(option)) return [null];
    const chain = new Set(visited).add(option);
    return list(option.Weapon).flatMap(child => expand(child,chain));
  }
  for (const preset of list(model.weapon_presets?.preset)) {
    const ids = list(preset.reqModification).filter(id => modIds.has(id));
    if (!ids.length || !preset.blk) continue;
    const doc = await readPreset(weaponPath(preset.blk));
    if (!doc) continue;
    const files = list(doc.Weapon).flatMap(w => expand(w));
    add(ids,'presets',await Promise.all(files.map(file => file ? resolveStore(file) : null)));
  }
  return {stores,podGuns};
}

export async function refreshModificationAmmunition(dataDirectory, snapshotDirectory, definitions, modificationLocales) {
  const read=async name=>JSON.parse(await fs.readFile(name,'utf8'));
  const [vehicles,ammunition]=await Promise.all(['vehicles','ammunition'].map(kind=>read(snapshotDirectory+'/datamine/'+kind+'/index.json')));
  if (vehicles.commit!==ammunition.commit) throw Error('Vehicle and ammunition snapshots differ');
  const models=new Map(vehicles.entries.map(e=>[e.id.toLowerCase(),e.detailUrl]));
  const weapons=ammunitionByWeapon(ammunition.entries);
  const catalog = new Map();
  for (const entry of ammunition.entries) for (const use of entry.usedBy ?? []) catalog.set(use.file.toLowerCase(),use.weapon);
  const source = sourceReader(vehicles.commit);
  const missingFiles = new Set();
  async function readReferencedFile(path) {
    if (missingFiles.has(path)) return null;
    try { return await source.json(path); }
    catch (error) {
      // Some shipped models point to presets absent from the same game revision.
      if (error.message !== 'HTTP 404: '+path) throw error;
      missingFiles.add(path);
      return null;
    }
  }
  const locales = weaponLocales(await source.text('lang.vromfs.bin_u/lang/units_weaponry.csv'));
  const allLocales = new Map([...(modificationLocales ?? []), ...locales]), roundLocale = localeFinder(allLocales), beltLocale = localeFinder(allLocales, true), rounds = firstRounds(ammunition.entries);
  for (const gun of weapons.values()) if (gun.group === 'aircraft') {
    const detail = await read(`${snapshotDirectory}/datamine/ammunition/${vehicles.commit}/${gun.detailId}.json`);
    gun.upgradeKeys = new Set(Object.keys(detail));
  }
  const resolved = new Map();
  async function lookup(file, chain = []) {
    if (chain.includes(file)) throw Error('Cyclic game weapon container: '+file);
    if (resolved.has(file)) return resolved.get(file);
    let name = catalog.get(file), gun;
    if (name && weapons.get(file)?.group === 'aircraft') gun = file;
    if (!name) {
      const doc = await readReferencedFile(file);
      if (!doc) return null;
      if (doc.container && doc.blk) {
        const item = await lookup(weaponPath(doc.blk),[...chain,file]);
        resolved.set(file,item);
        return item;
      }
      const stem = file.split('/').at(-1).replace(/\.blkx$/,'');
      const localized = locales.get('weapons/'+stem);
      name = localized?.zh || localized?.en;
    }
    const item = name ? {name,gun} : null;
    resolved.set(file,item);
    return item;
  }
  const stats={vehicles:0,modifications:0,renamed:0,files:[]};
  for (const tree of TREE_FILES) {
    const name=tree.replace('.json','-mods.json'), path=dataDirectory+'/'+name;
    const data=await read(path);
    let changed=false;
    for (const [unit,vehicle] of Object.entries(data.vehicles)) {
      const url=models.get(unit.toLowerCase());
      if (!url) continue;
      const mods=(vehicle.categories ?? []).flatMap(c=>c.mods ?? []);
      const model=await read(snapshotDirectory+url);
      const modIds=new Set(mods.map(m=>m.mod_id));
      // Older fixed presets can omit the implicit .blk suffix.
      const {stores,podGuns}=await modificationStores(model,modIds,readReferencedFile,
        blk=>lookup(weaponPath(/\.blkx?$/i.test(blk) ? blk : blk+'.blk')));
      const matches=modificationAmmunition(model,definitions,weapons,modIds,podGuns);
      if (matches.size || stores.size) stats.vehicles++;
      const guns=mountedGuns(model,weapons);
      for (const mod of mods) {
        const label=isPack(mod.mod_id) && packName(mod.mod_id,model,definitions,guns,rounds,roundLocale,beltLocale);
        if (label && rename(mod,label)) { stats.renamed++; changed=true; }
        const next=matches.get(mod.mod_id);
        const choices=stores.get(mod.mod_id);
        if (next || choices) stats.modifications++;
        if (JSON.stringify(mod.ammunition)===JSON.stringify(next) && JSON.stringify(mod.stores)===JSON.stringify(choices)) continue;
        if (next) mod.ammunition=next; else delete mod.ammunition;
        if (choices) mod.stores=choices; else delete mod.stores;
        changed=true;
      }
    }
    if (changed) {
      await fs.writeFile(path,JSON.stringify(data,null,2)+'\n');
      stats.files.push(name);
    }
  }
  return {...stats,missingFiles:[...missingFiles]};
}

/** Gives a modification the game's present name; the Chinese one only where the entry carries it (the others come from mod-names-zh.json). */
export function rename(mod, label) {
  const before = `${mod.name}|${mod.name_zh}`;
  if (tidy(mod.name) !== label.en) mod.name = label.en;
  if (mod.name_zh !== undefined && label.zh && tidy(mod.name_zh) !== label.zh) mod.name_zh = label.zh;
  return before !== `${mod.name}|${mod.name_zh}`;
}

export async function main({ dataDirectory = 'Data', snapshotDirectory=dataDirectory, layoutOnly = false, ammunitionOnly=false, treeOnly=false } = {}) {
  const read = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));
  const index = await read(`${snapshotDirectory}/datamine/vehicles/index.json`).catch(() => ({}));
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) throw Error('No datamine commit');
  const cache = `artifacts/modifications/${commit}`;
  await fs.mkdir(cache, { recursive: true });
  async function raw(path, text = false) {
    const file = `${cache}/${path.split('/').at(-1)}`;
    try {
      const contents = await fs.readFile(file, 'utf8');
      return text ? contents : JSON.parse(contents);
    } catch {}
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/${path}`, { headers: { 'User-Agent': 'WTWIKI-modifications' }, signal: AbortSignal.timeout(120000) });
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
  if (ammunitionOnly) {
    const file=await raw('char.vromfs.bin_u/config/modifications.blkx');
    const names=weaponLocales(await raw('lang.vromfs.bin_u/lang/units_modifications.csv',true));
    const stats=await refreshModificationAmmunition(dataDirectory,snapshotDirectory,file.modifications ?? file,names);
    console.log(JSON.stringify(stats));
    return stats;
  }
  if (layoutOnly) {
    const [wpcost, definitionsFile] = await Promise.all([
      raw('char.vromfs.bin_u/config/wpcost.blkx'),
      raw('char.vromfs.bin_u/config/modifications.blkx'),
    ]);
    const definitions = definitionsFile.modifications ?? definitionsFile;
    const units = new Map(Object.entries(wpcost).map(([id, value]) => [id.toLowerCase(), value]));
    const stats = { checked: 0, changed: 0, mods: 0, skipped: [] };
    for (const file of TREE_FILES) {
      const type = file.split('-')[1].replace('.json', '');
      const name = `${dataDirectory}/${file.replace('.json', '-mods.json')}`;
      const data = await read(name);
      let changed = false;
      for (const [id, entry] of Object.entries(data.vehicles)) {
        const game = units.get(id.toLowerCase())?.modifications;
        const mods = entry.categories?.flatMap((c) => c.mods) ?? [];
        if (!mods.length) continue;
        // A maintenance pass only changes positions. A mismatched snapshot must be reviewed,
        // rather than silently dropping cards or changing costs and tiers during a layout fix.
        if (!game || mods.some((mod) => !game[mod.mod_id] || game[mod.mod_id].tier !== mod.tier)) {
          stats.skipped.push(id);
          continue;
        }
        const ordered = Object.entries(game).filter(([id]) => mods.some((m) => m.mod_id === id))
          .map(([id]) => mods.find((m) => m.mod_id === id));
        const categories = layoutFromGame(ordered, game, definitions, type);
        const before = new Map(entry.categories.flatMap((c) => c.mods.map((m) => [m.mod_id, `${c.name}:${m.column}`])));
        const moved = categories.flatMap((c) => c.mods).length !== mods.length;
        if (moved) throw Error(`Layout lost modifications: ${id}`);
        const differences = categories.flatMap((c) => c.mods.filter((m) => before.get(m.mod_id) !== `${c.name}:${m.column}`));
        stats.checked++;
        if (!differences.length) continue;
        stats.changed++;
        stats.mods += differences.length;
        entry.categories = categories;
        changed = true;
      }
      if (changed) await fs.writeFile(name, JSON.stringify(data, null, 2) + '\n');
    }
    console.log(JSON.stringify(stats));
    return stats;
  }
  const [wpcost, definitionsFile, namesText, weaponryText] = await Promise.all([
    raw('char.vromfs.bin_u/config/wpcost.blkx'),
    raw('char.vromfs.bin_u/config/modifications.blkx'),
    raw('lang.vromfs.bin_u/lang/units_modifications.csv', true),
    raw('lang.vromfs.bin_u/lang/units_weaponry.csv', true),
  ]);
  const definitions = definitionsFile.modifications ?? definitionsFile;
  const units = new Map(Object.entries(wpcost).map(([id, value]) => [id.toLowerCase(), value]));
  const modificationLocales = weaponLocales(namesText);
  const locales = new Map([...weaponLocales(weaponryText), ...modificationLocales]);
  const locale = localeFinder(locales);
  const dependencies = await read(`${dataDirectory}/modification-dependencies.json`);

  const stats = { vehicles: 0, built: 0, costs: 0, tiers: 0, names: 0, added: 0, removed: 0 };
  for (const file of TREE_FILES) {
    const type = file.replace('.json', '').split('-')[1];
    const modsFile = `${dataDirectory}/${file.replace('.json', '-mods.json')}`;
    const tree = await read(`${dataDirectory}/${file}`);
    const data = await read(modsFile);
    for (const vehicle of tree.vehicles) {
      const id = vehicle.unit_id;
      const game = units.get(id.toLowerCase())?.modifications;
      if (!game || typeof game !== 'object') continue;
      // The game's mod tree: modifications with a tier.
      const gameMods = Object.entries(game).filter(([, v]) => v && typeof v === 'object' && v.tier > 0);
      if (!gameMods.length) continue;
      const nameOf = (modId) => {
        const own = locale(`modification/${modId}`, `modification/${modId}/short`) ?? patternName(modId, game[modId]?.caliber ?? definitions[modId]?.caliber, locales);
        if (own) return own;
        // Ammunition packs are named after the ammunition they open.
        const opened = gameMods.concat(Object.entries(game)).find(([, v]) => list(v?.reqModification).includes(modId))?.[0];
        return (opened && locale(`${opened}/name`, `modification/${opened}`)) ?? { en: modId, zh: modId };
      };
      const entryOf = (modId, v) => ({
        mod_id: modId,
        name: nameOf(modId).en,
        name_zh: nameOf(modId).zh || nameOf(modId).en,
        icon_url: iconUrl(v.image ?? definitions[modId]?.image),
        tier: v.tier,
        ...costs(v),
      });
      const categoryOf = (modId) => CATEGORIES[game[modId]?.modClass ?? definitions[modId]?.modClass] ?? DEFAULT_CATEGORY[type];
      const requires = (v) => list(v.reqModification).find((r) => gameMods.some(([k]) => k === r));
      let entry = data.vehicles[id];
      if (!entry && vehicle.group_id && data.vehicles[vehicle.group_id]) entry = structuredClone(data.vehicles[vehicle.group_id]);
      if (!entry?.categories?.length) {
        // No wiki tree: the game's.
        const mods = gameMods.map(([modId, v]) => entryOf(modId, v));
        entry = { vehicle: vehicle.vehicle, source_url: `https://wiki.warthunder.com/unit/${id}`, source: 'datamine', categories: layoutFromGame(mods, game, definitions, type) };
        stats.built++;
      } else {
        const known = new Map(gameMods);
        for (const category of entry.categories) {
          category.mods = category.mods.filter((mod) => {
            if (known.has(mod.mod_id)) return true;
            stats.removed++;
            return false;
          });
          for (const mod of category.mods) {
            const v = known.get(mod.mod_id);
            if (mod.tier !== v.tier) stats.tiers++;
            mod.tier = v.tier;
            // Also where the game asks nothing (premium vehicles, the free man-in-the-loop part of a missile).
            const c = costs(v);
            if (Object.entries(c).some(([key, value]) => (mod[key] ?? null) !== value)) stats.costs++;
            Object.assign(mod, c);
            // Ammunition packs are named after their rounds, below.
            const label = isPack(mod.mod_id) ? null : nameOf(mod.mod_id);
            if (label && label.en !== mod.mod_id && rename(mod, label)) stats.names++;
          }
        }
        // Keep the existing labels and costs, then rebuild positions from the complete game tree.
        const present = new Set(entry.categories.flatMap((c) => c.mods.map((m) => m.mod_id)));
        for (const [modId, v] of gameMods) {
          if (present.has(modId)) continue;
          const name = categoryOf(modId);
          let category = entry.categories.find((c) => c.name === name);
          if (!category) entry.categories.push((category = { name, mods: [] }));
          category.mods.push(entryOf(modId, v));
          stats.added++;
        }
        entry.categories = entry.categories.filter((c) => c.mods.length);
        const byId = new Map(entry.categories.flatMap((c) => c.mods.map((mod) => [mod.mod_id, mod])));
        entry.categories = layoutFromGame(gameMods.map(([modId]) => byId.get(modId)), game, definitions, type);
      }
      const all = entry.categories.flatMap((c) => c.mods);
      entry.mod_count = all.length;
      entry.total_research_rp = all.reduce((s, m) => s + (m.research_rp ?? 0), 0);
      entry.total_purchase_sl = all.reduce((s, m) => s + (m.purchase_sl ?? 0), 0);
      entry.game_version = index.version;
      data.vehicles[id] = entry;
      // The prerequisites the game states now, and no others: the wiki's were those of its day.
      const needs = {};
      for (const [modId, v] of gameMods) {
        const required = requires(v);
        if (required && required !== modId) needs[modId] = [required];
      }
      dependencies.vehicles[id] = needs;
      stats.vehicles++;
    }
    await fs.writeFile(modsFile, JSON.stringify(data, null, 2) + '\n');
  }
  dependencies.vehicle_count = Object.keys(dependencies.vehicles).length;
  dependencies.source = `https://raw.githubusercontent.com/${REPO}/${commit}/char.vromfs.bin_u/config/wpcost.blkx`;
  dependencies.game_data_version = index.version ?? dependencies.game_data_version;
  dependencies.generated_at = new Date().toISOString();
  await fs.writeFile(`${dataDirectory}/modification-dependencies.json`, JSON.stringify(dependencies, null, 2) + '\n');
  // A local shop/economy snapshot does not contain the separate datamine catalogue.
  if (!treeOnly) stats.names += (await refreshModificationAmmunition(dataDirectory,snapshotDirectory,definitions,modificationLocales)).renamed;
  console.log(`modifications from the game files ${index.version}: ${stats.vehicles} vehicles (${stats.built} built from the game), ${stats.costs} costs and ${stats.tiers} tiers updated, ${stats.names} renamed, ${stats.added} added, ${stats.removed} removed`);
  return stats;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const directoryAt = args.indexOf('--data-dir');
  const snapshotAt=args.indexOf('--snapshot-dir');
  await main({ layoutOnly: args.includes('--layout-only'), ammunitionOnly:args.includes('--ammunition-only'), treeOnly:args.includes('--tree-only'),
    dataDirectory: directoryAt < 0 ? 'Data' : args[directoryAt + 1], snapshotDirectory:snapshotAt<0 ? undefined : args[snapshotAt+1] });
}
