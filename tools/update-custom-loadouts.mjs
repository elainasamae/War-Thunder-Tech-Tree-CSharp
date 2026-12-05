// Export the game's editable weapon slots as small, independently loaded vehicle files.
// Rules: WeaponSlots + scripts/weaponry/{weaponryPresets,weaponryPresetsParams}.nut.
// Masses: getWeaponBlkParams + weaponryInfo.nut/addWeaponsFromBlk; never Wiki mount guesses.
// Usage: node tools/update-custom-loadouts.mjs [--data-dir Data] [--units f_15e,jh_7a]
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { weaponLocales } from './missile-catalog.mjs';
import { TREE_FILES } from './update-tech-trees.mjs';
import { bombingRewardProfile, customOptionBattleZone } from './bombing-rewards.mjs';
import { estimateGroundWeaponDamage, validateBombingZone } from './physical-explosion.mjs';
import { fixedPresetLoadout } from './fixed-loadout-presets.mjs';
import { BOMBING_ZONE_TARGET_PATHS, BOMBING_ZONE_RANK_RULE_PATHS, RESPAWN_COUNT_MODES_PATH, bombingZoneTargetCatalog, bombingZoneRankCeiling, bombingZoneTargets } from './bombing-zone-targets.mjs';

const REPOSITORY = 'gszabi99/War-Thunder-Datamine';
const list = (value) => value == null ? [] : Array.isArray(value) ? value : [value];
const finiteMass = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
// BLK JSON represents repeated scalar parameters as arrays. Squirrel DataBlock._get calls
// findParam, which scans forward and returns the first match (sqratDataBlock.cpp / blk_core.cpp
// in GaijinEntertainment/DagorEngine). Only apply this to fields known to be scalar masses.
const scalarMass = (value) => Array.isArray(value) ? value[0] : value;
const clean = (value) => String(value ?? '').replace(/[\u200b-\u200d\ufeff]/g, '').trim();
const stem = (path) => path.split('/').at(-1).replace(/\.blkx?$/i, '');
const KIND_LABELS = {
  aam: ['Air-to-air missile', '空空导弹'], atgm: ['Air-to-surface missile', '空地导弹'],
  agm: ['Air-to-surface missile', '空地导弹'], bombs: ['Bomb', '炸弹'], 'guided bombs': ['Guided bomb', '制导炸弹'],
  rockets: ['Rocket', '火箭弹'], targetingPod: ['Targeting pod', '瞄准吊舱'],
  'fuel tanks': ['Fuel tank', '副油箱'], cannon: ['Cannon', '机炮'], machinegun: ['Machine gun', '机枪'],
  countermeasures: ['Countermeasures', '干扰弹'], torpedoes: ['Torpedo', '鱼雷'],
};

export function weaponPath(blk) {
  if (typeof blk !== 'string' || !/^gamedata\/[a-z0-9_/.-]+\.blkx?$/i.test(blk) || blk.split('/').includes('..'))
    throw Error(`Invalid game weapon path: ${blk}`);
  return `aces.vromfs.bin_u/${blk.toLowerCase().replace(/\.blk$/, '.blkx')}`;
}

/** Mirrors getWeaponBlkParams: a Weapon.bullets override is applied AFTER opening containers.
 * Racks contribute their explicit mass; nested containers use the client's containersCount. */
export async function resolveWeapon(weapon, read, chain = [], state = { bulletsCount: 1, containersCount: 1, containerMassKg: 0 }) {
  const path = weaponPath(weapon.blk);
  if (chain.includes(path) || chain.length >= 12) throw Error(`Cyclic/deep weapon container: ${[...chain, path].join(' -> ')}`);
  const document = await read(path);
  if (!document || typeof document !== 'object') throw Error(`Missing game weapon: ${path}`);
  const bullets = document.bullets ?? 1;
  if (!finiteMass(bullets)) throw Error(`Invalid bullets count: ${path}`);
  const bulletsCount = state.bulletsCount * bullets;
  if (document.container && document.blk) {
    const containerMass = scalarMass(document.mass);
    if (containerMass != null && !finiteMass(containerMass)) throw Error(`Invalid container mass: ${path}`);
    return resolveWeapon({ ...weapon, blk: document.blk }, read, [...chain, path], {
      bulletsCount,
      containersCount: bullets,
      containerMassKg: state.containerMassKg + (containerMass ?? 0) * state.containersCount,
    });
  }
  return { document, path, bulletsCount, containerMassKg: state.containerMassKg };
}

function storeName(path, document, trigger, locales) {
  const id = stem(path);
  const bullet = document.rocket ?? document.payload ?? document.bomb ?? document.torpedo;
  const side = id.match(/_(left|right)$/)?.[0];
  // Some source variants have no duplicate locale entry: the no-MITL variant retains the
  // weapon's base name, while A-7K tanks name their shared payload explicitly in bulletName.
  // Only the label falls back; the original weapon ID, counts and mass remain unchanged.
  const candidates = [id, id.replace(/_default.*$/, ''), id.replace(/_\d+$/, ''), bullet?.bulletName,
    bullet?.bulletName && side ? `${bullet.bulletName}${side}` : null, id.replace(/_wo_mitl$/, '')].filter(Boolean);
  const names = candidates.map((key) => locales.get(`weapons/${key}`) ?? locales.get(`weapons/${key.toLowerCase()}`)).find((name) => name?.en);
  if (names) return { id, name: clean(names.en), name_zh: names.zh ? clean(names.zh) : null };
  const [name, name_zh] = KIND_LABELS[trigger] ?? ['Equipment', '设备'];
  return { id, name: `${name} (name unavailable)`, name_zh: `${name_zh}（名称待补全）`, untranslated: true };
}

function ammunitionMass(document, weapon) {
  const trigger = weapon.trigger;
  const payloadMass = scalarMass(document.payload?.mass);
  // The client deliberately leaves projectile mass at zero for these equipment categories
  // (needBulletParams=false); rack/body mass still contributes through additionalMassKg.
  if (trigger === 'countermeasures') return scalarMass(document.mass) ?? payloadMass ?? 0;
  if (document.rocketGun && (weapon.triggerGroup === 'smoke' || ['flares', 'chaffs'].includes(trigger))) return payloadMass ?? 0;
  const item = document.rocketGun ? document.rocket : document.bombGun ? document.bomb
    : document.torpedoGun ? document.torpedo : list(document.bullet)[0];
  return scalarMass(item?.mass) ?? payloadMass;
}

const description = (stores, zh) => stores.map((store) => `${store.count} × ${(zh && store.name_zh) || store.name}`).join(' + ');

export async function customOption(preset, { read, locales, iconUrl = () => undefined, unitCosts, slotId, explosiveConfig, bombingZone }) {
  if (typeof preset.name !== 'string' || !preset.name) throw Error('WeaponPreset has no name');
  const stores = new Map();
  let mass = 0;
  const massUnknown = [];
  let bombCount = 0;
  const damageKeys = new Set();
  const payloads = new Map();
  for (const weapon of list(preset.Weapon)) {
    if (weapon.dummy || !weapon.blk) continue;
    const resolved = await resolveWeapon(weapon, read);
    const { document, path, bulletsCount, containerMassKg } = resolved;
    const count = weapon.bullets ?? bulletsCount;
    if (!finiteMass(count)) throw Error(`${preset.name}: invalid ammunition count`);
    const sourcePath = weaponPath(weapon.blk);
    const economicKey = sourcePath.replace(/^aces\.vromfs\.bin_u\/gamedata\/weapons\//, '').replace(/\.blkx$/, '').replaceAll('/', '_');
    const groundMunition = document.bombGun || (document.rocketGun
      && ['rockets', 'atgm', 'agm'].includes(weapon.trigger) && weapon.triggerGroup !== 'smoke');
    if (groundMunition) damageKeys.add(economicKey);
    const physical = groundMunition ? estimateGroundWeaponDamage(document, null, explosiveConfig, bombingZone)
      : { damage: 0, estimated: false };
    const previousPayload = payloads.get(economicKey);
    const projectileDamage = physical.rawDamage ?? physical.damage;
    const payloadDamage = projectileDamage == null ? null : projectileDamage * count;
    // Only exact canonical paths may supply missing economic damage. Keep the
    // whole option's actual projectile count here, not economic rack counts.
    // Keep the fractional estimate until all mounts with this key are summed.
    const unambiguous = !previousPayload || (previousPayload.sourcePath === sourcePath
      && previousPayload.projectilePath === path && previousPayload.ground === Boolean(groundMunition));
    const complete = unambiguous && (!previousPayload || previousPayload.complete) && finiteMass(payloadDamage);
    const accumulated = complete ? (previousPayload?.damage ?? 0) + payloadDamage : null;
    payloads.set(economicKey, { sourcePath, projectilePath: path, ground: Boolean(groundMunition),
      damage: finiteMass(accumulated) ? accumulated : null, complete: complete && finiteMass(accumulated),
      damaging: Boolean(previousPayload?.damaging || (groundMunition && physical.explosive === true && count > 0)),
      estimated: Boolean(previousPayload?.estimated || (physical.estimated && payloadDamage > 0)) });
    // Hidden equipment still has a zero physical contribution above, but does
    // not become a visible store unless addWeaponsFromBlk would display it.
    if (!preset.showInWeaponMenu && (document.fuelTankGun || document.boosterGun || document.airDropGun || document.undercarriageGun)) continue;
    if (document.bombGun) bombCount += count;
    const name = storeName(path, document, weapon.trigger, locales);
    const key = `${name.id}:${weapon.trigger ?? ''}`;
    const previous = stores.get(key);
    if (previous) previous.count += count;
    else stores.set(key, { ...name, count });
    const unitMass = ammunitionMass(document, weapon);
    const additionalMass = scalarMass(weapon.mass) ?? scalarMass(document.mass) ?? 0;
    if (!finiteMass(unitMass) || !finiteMass(additionalMass)) massUnknown.push(path);
    else mass += unitMass * count + additionalMass + containerMassKg;
  }
  const items = [...stores.values()];
  if (!items.length) return null;
  const refs = (field) => list(preset[field]).map((ref) => {
    if (!Number.isInteger(ref?.slot) || typeof ref.preset !== 'string' || !ref.preset) throw Error(`${preset.name}: invalid ${field}`);
    return { slot: ref.slot, option: ref.preset };
  });
  const requiredMods = [...new Set(preset.reqModification == null
    ? list(preset.Weapon).flatMap((weapon) => list(weapon.reqModification)) : list(preset.reqModification))];
  if (requiredMods.some((mod) => typeof mod !== 'string')) throw Error(`${preset.name}: invalid modification requirement`);
  const icon = preset.iconType;
  return {
    id: preset.name,
    name: description(items, false), name_zh: description(items, true), stores: items,
    bomb_count: bombCount,
    ...customOptionBattleZone(slotId, preset.name, unitCosts?.weapons, [...damageKeys], bombCount > 0, payloads),
    mass_kg: massUnknown.length ? null : Number(mass.toFixed(6)), weight_complete: massUnknown.length === 0,
    ...(massUnknown.length ? { mass_unknown_sources: [...new Set(massUnknown)] } : {}),
    requires: refs('DependentWeaponPreset'), excludes: refs('BannedWeaponPreset'), required_mods: requiredMods,
    ...(typeof icon === 'string' && /^[a-z0-9_]+$/.test(icon) ? { icon, icon_url: iconUrl(icon) } : {}),
  };
}

export async function customLoadout(unitId, model, context) {
  if (!/^[a-z0-9_-]+$/i.test(unitId)) throw Error(`Invalid aircraft ID: ${unitId}`);
  const weaponSlots = model.WeaponSlots;
  if (!weaponSlots) return fixedPresetLoadout(unitId, model, context, customOption);
  const editable = list(weaponSlots.WeaponSlot).filter((slot) => slot.tier != null);
  if (!editable.length) return null;
  const slotCount = weaponSlots.weaponsSlotCount ?? 13; // weaponryPresets.nut MIN_TIERS_COUNT
  if (!Number.isInteger(slotCount) || slotCount < 1) throw Error(`${unitId}: invalid weaponsSlotCount`);
  const slots = [];
  const sourceWarnings = [];
  for (const slot of editable) {
    if (!Number.isInteger(slot.index) || !Number.isInteger(slot.tier) || slot.tier < 0 || slot.tier >= slotCount)
      throw Error(`${unitId}: invalid slot/tier ${slot.index}/${slot.tier}`);
    const definitions = new Map();
    for (const preset of list(slot.WeaponPreset)) {
      if (!definitions.has(preset.name)) definitions.set(preset.name, preset);
      else {
        // The menu aggregates duplicate blocks, but the selected custom preset is rebuilt
        // by getWeaponsByTypes/findvalue(name), which takes the FIRST block. Identical
        // duplicate definitions must not double the selected ammunition or carried mass.
        if (!isDeepStrictEqual(definitions.get(preset.name), preset)) throw Error(`${unitId}: conflicting duplicate options in slot ${slot.index}/${preset.name}`);
        sourceWarnings.push({ kind: 'identical_duplicate_preset', slot: slot.index, option: preset.name });
      }
    }
    const options = (await Promise.all([...definitions.values()].map((preset) => customOption(preset, { ...context, slotId: slot.index })))).filter(Boolean);
    slots.push({ id: slot.index, tier: slot.tier, order: slot.order ?? slot.index,
      not_for_imbalance: slot.notUseforDisbalanceCalculation === true, options });
  }
  if (new Set(slots.map((slot) => slot.id)).size !== slots.length) throw Error(`${unitId}: duplicate slot IDs`);
  if (!slots.some((slot) => slot.options.length)) return null;
  for (const slot of slots) for (const option of slot.options) for (const rule of ['requires', 'excludes'])
    option[rule] = option[rule].filter((ref) => {
      if (slots.find((target) => target.id === ref.slot)?.options.some((target) => target.id === ref.option)) return true;
      // addDependentWeaponsParams/addBannedWeaponsParams explicitly continue when the exact
      // (slot,preset) does not exist. Keep upstream evidence, without guessing a replacement
      // or imposing a stronger restriction than the actual client.
      sourceWarnings.push({ kind: 'unresolved_source_rule', slot: slot.id, option: option.id, rule, target: ref });
      return false;
    });
  const limit = (key) => finiteMass(weaponSlots[key]) ? weaponSlots[key] : null;
  const battleZoneTargets = context.battleZoneTargetCatalog
    ? bombingZoneTargets(context.battleZoneTargetCatalog, context.unitCosts) : null;
  return {
    schema: 1, unit_id: unitId, commit: context.commit, slot_count: slotCount,
    source: `https://github.com/${REPOSITORY}/blob/${context.commit}/aces.vromfs.bin_u/gamedata/flightmodels/${unitId}.blkx`,
    limits: { max_mass_kg: limit('maxloadMass'), max_left_mass_kg: limit('maxloadMassLeftConsoles'),
      max_right_mass_kg: limit('maxloadMassRightConsoles'), max_imbalance_kg: limit('maxDisbalance') },
    slots,
    ...(context.battleZoneReward ? { battle_zone_reward: context.battleZoneReward } : {}),
    ...(battleZoneTargets ? { battle_zone_targets: battleZoneTargets } : {}),
    ...(sourceWarnings.length ? { source_warnings: sourceWarnings } : {}),
  };
}

function limiter(maximum) {
  let active = 0;
  const pending = [];
  return async (operation) => {
    if (active >= maximum) await new Promise((resume) => pending.push(resume));
    else active++;
    try { return await operation(); }
    finally { if (pending.length) pending.shift()(); else active--; }
  };
}

export function sourceReader(commit) {
  const cache = join('artifacts', 'custom-loadouts', commit);
  const pending = new Map();
  const limited = limiter(12);
  const text = (path) => {
    if (!pending.has(path)) pending.set(path, (async () => {
      const file = join(cache, path.replace(/[\\/]/g, '__'));
      try { return await readFile(file, 'utf8'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      const body = await limited(async () => {
        for (let attempt = 0; ; attempt++) {
          try {
            const response = await fetch(`https://raw.githubusercontent.com/${REPOSITORY}/${commit}/${path}`, {
              headers: { 'User-Agent': 'WTWIKI-custom-loadouts' }, signal: AbortSignal.timeout(45000),
            });
            if (!response.ok) throw Error(`HTTP ${response.status}: ${path}`);
            return await response.text();
          } catch (error) { if (attempt >= 2) throw error; }
        }
      });
      await mkdir(cache, { recursive: true });
      await writeFile(file, body);
      return body;
    })().finally(() => pending.delete(path)));
    return pending.get(path);
  };
  return { text, json: async (path) => JSON.parse(await text(path)) };
}

export function customIconUrl(icon, cachedIcons = {}) {
  const official = `https://static.encyclopedia.warthunder.com/gui_skin/${icon}.png`;
  const local = cachedIcons[official];
  return typeof local === 'string' && /^\/weapon-icons\/[a-z0-9_./-]+\.png$/i.test(local) && !local.split('/').includes('..')
    ? local : official;
}

async function readIconCache(data, imageRoot) {
  const icons = {};
  // Data takes precedence; the nightly work directory usually obtains this cache from its
  // read-only live-release image root. No images are downloaded or rewritten here.
  for (const root of [...new Set([imageRoot, data].filter(Boolean))]) {
    try { Object.assign(icons, JSON.parse(await readFile(join(root, 'weapon-icons/cache/index.json'), 'utf8')).icons ?? {}); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return icons;
}

export async function main({ dataDirectory = 'Data', units = null } = {}) {
  const data = resolve(dataDirectory);
  const index = JSON.parse(await readFile(join(data, 'datamine/vehicles/index.json'), 'utf8'));
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  if (!/^[0-9a-f]{40}$/.test(commit ?? '') || commit !== index.commit) throw Error('Custom loadouts require an index from the requested datamine commit');
  const source = sourceReader(commit);
  const cachedIcons = await readIconCache(data, process.env.MAP_IMAGE_ROOT);
  const locales = weaponLocales(await source.text('lang.vromfs.bin_u/lang/units_weaponry.csv'));
  const [costs, warpoints, explosiveConfig, armorClasses, targetDocuments, respawnModes, rankRules] = await Promise.all([
    source.json('char.vromfs.bin_u/config/wpcost.blkx'),
    source.json('char.vromfs.bin_u/config/warpoints.blkx'),
    source.json('aces.vromfs.bin_u/gamedata/damage_model/explosive.blkx'),
    source.json('aces.vromfs.bin_u/gamedata/damage_model/armor_classes.blkx'),
    Promise.all(Object.values(BOMBING_ZONE_TARGET_PATHS).map(async path => [path, await source.json(path)])),
    source.text(RESPAWN_COUNT_MODES_PATH),
    Promise.all(Object.entries(BOMBING_ZONE_RANK_RULE_PATHS).map(async ([key, path]) => [key, await source.text(path)])),
  ]);
  const battleZoneTargetCatalog = bombingZoneTargetCatalog(Object.fromEntries(targetDocuments), respawnModes,
    bombingZoneRankCeiling(costs), Object.fromEntries(rankRules));
  if (!bombingRewardProfile(warpoints, { unitClass: 'exp_fighter' })) throw Error('Invalid game bombing reward configuration');
  if (!validateBombingZone(armorClasses?.bombing_zone)) throw Error('Invalid game bombing zone armor configuration');
  const byId = new Map(index.entries.filter((entry) => entry.group === 'aircraft').map((entry) => [entry.id.toLowerCase(), entry]));
  const targetIds = units ?? [...new Set((await Promise.all(TREE_FILES.filter((file) => /-(aviation|helicopter)\.json$/.test(file))
    .map(async (file) => JSON.parse(await readFile(join(data, file), 'utf8')).vehicles.map((vehicle) => vehicle.unit_id)))).flat())];
  const outputs = [];
  const stats = { checked: 0, vehicles: 0, slots: 0, options: 0, unknown_mass_options: 0, untranslated_stores: 0,
    identical_duplicate_presets: 0, unresolved_source_rules: 0, unknown_battle_zone_options: 0,
    unknown_battle_zone_reward_options: 0, estimated_battle_zone_options: 0, fixed_preset_vehicles: 0, fixed_preset_skips: [], failures: [] };
  const limited = limiter(6);
  await Promise.all(targetIds.map((unitId) => limited(async () => {
    stats.checked++;
    try {
      const entry = byId.get(unitId.toLowerCase());
      if (!entry) throw Error('Missing aircraft in snapshot index');
      let model;
      try { model = JSON.parse(await readFile(join(data, entry.detailUrl.replace(/^\//, '')), 'utf8')); }
      catch (error) { if (error.code !== 'ENOENT') throw error; model = await source.json(entry.file); }
      const unitCosts = costs[unitId];
      if (model.WeaponSlots && !unitCosts) throw Error('Missing unit economy configuration');
      const battleZoneReward = bombingRewardProfile(warpoints, unitCosts);
      const vehicle = await customLoadout(unitId, model, { read: source.json, locales, commit, unitCosts, battleZoneReward, battleZoneTargetCatalog, explosiveConfig,
        bombingZone: armorClasses.bombing_zone,
        onFixedPresetSkipped: (record) => stats.fixed_preset_skips.push(record),
        iconUrl: (icon) => customIconUrl(icon, cachedIcons) });
      if (!vehicle) return;
      outputs.push(vehicle);
      if (vehicle.mode === 'fixed-presets') stats.fixed_preset_vehicles++;
      stats.vehicles++; stats.slots += vehicle.slots.length;
      for (const warning of vehicle.source_warnings ?? []) {
        if (warning.kind === 'identical_duplicate_preset') stats.identical_duplicate_presets++;
        else stats.unresolved_source_rules++;
      }
      for (const slot of vehicle.slots) for (const option of slot.options) {
        stats.options++;
        if (!option.weight_complete) stats.unknown_mass_options++;
        if (!option.battle_zone_complete) stats.unknown_battle_zone_options++;
        if (!option.battle_zone_reward_complete) stats.unknown_battle_zone_reward_options++;
        if (option.battle_zone_estimated) stats.estimated_battle_zone_options++;
        stats.untranslated_stores += option.stores.filter((store) => store.untranslated).length;
      }
    } catch (error) { stats.failures.push({ unit_id: unitId, reason: error.message }); }
  })));
  if (stats.failures.length) {
    const error = Error(`Custom loadouts failed; manifest unchanged: ${JSON.stringify(stats)}`);
    error.statistics = stats;
    throw error;
  }
  const folder = join(data, 'custom-loadouts');
  await mkdir(folder, { recursive: true });
  const manifest = { version: 1, commit, game_version: index.version, vehicles: {} };
  for (const vehicle of outputs.sort((a, b) => a.unit_id.localeCompare(b.unit_id, 'en'))) {
    const content = JSON.stringify(vehicle) + '\n';
    const hash = createHash('sha256').update(content).digest('hex').slice(0, 16);
    const filename = `${vehicle.unit_id}-${hash}.json`;
    await writeFile(join(folder, filename), content);
    manifest.vehicles[vehicle.unit_id] = { url: `/custom-loadouts/${filename}` };
  }
  await writeFile(join(folder, 'index.json.next'), JSON.stringify(manifest) + '\n');
  await rename(join(folder, 'index.json.next'), join(folder, 'index.json'));
  const report = { commit, game_version: index.version, ...stats };
  console.log(JSON.stringify(report));
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!args[i + 1] || !['--data-dir', '--units'].includes(args[i])) throw Error('Usage: node tools/update-custom-loadouts.mjs [--data-dir <directory>] [--units id,id]');
    if (args[i] === '--data-dir') options.dataDirectory = args[i + 1];
    else options.units = args[i + 1].split(',').filter(Boolean);
  }
  await main(options);
}
