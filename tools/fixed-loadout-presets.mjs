// Fixed aircraft loadouts are whole presets in weaponryPresets.nut. They are
// deliberately one choice group, never inferred independently editable pylons.
import { bombingZoneTargets } from './bombing-zone-targets.mjs';

const list = value => value == null ? [] : Array.isArray(value) ? value : [value];
const object = value => value != null && typeof value === 'object' && !Array.isArray(value);
const nonnegative = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const allowedKeys = (value, keys) => object(value) && Object.keys(value).every(key => keys.includes(key));
const validName = value => typeof value === 'string' && /^[a-z0-9_-]+$/i.test(value);
const validMods = value => list(value).every(validName);

function gamePath(value, directory) {
  if (typeof value !== 'string' || !/^gamedata\/[a-z0-9_/.-]+\.blkx?$/i.test(value)
    || value.split('/').some(part => part === '..' || part === '.')) return null;
  const path = value.toLowerCase().replace(/\.blk$/, '.blkx');
  return path.startsWith(`gamedata/${directory}/`) ? `aces.vromfs.bin_u/${path}` : null;
}

function displayNodes(value) {
  return value == null || (allowedKeys(value, ['node']) && list(value.node).every(node => typeof node === 'string'));
}

async function presetIcon(definition, weapons, read) {
  if (definition.iconType != null) return definition.iconType;
  const icons = [];
  const fallbackBombs = [];
  for (const weapon of weapons) {
    const path = gamePath(weapon.blk, 'weapons');
    // weaponryInfo.nut/addWeaponsFromBlk uses the matching weaponConfig override,
    // then the projectile's iconType. A two-store preset does not imply a pair icon.
    const config = list(definition.weaponConfig?.Weapon)
      .find(config => gamePath(config.blk, 'weapons') === path);
    let icon = config?.iconType;
    if (icon == null) {
      const document = await read(path);
      const projectile = document.bombGun ? document.bomb : document.rocketGun ? document.rocket
        : document.torpedoGun ? document.torpedo : null;
      icon = projectile?.iconType;
      if (icon == null && document.bombGun && weapon.trigger === 'bombs') {
        const rawMass = projectile?.mass ?? document.payload?.mass;
        fallbackBombs.push({path, mass: Array.isArray(rawMass) ? rawMass[0] : rawMass,
          amountPerTier: config?.amountPerTier ?? projectile?.amountPerTier ?? 0});
      }
    }
    if (icon != null && (typeof icon !== 'string' || !/^[a-z0-9_]+$/.test(icon))) return undefined;
    icons.push(icon);
  }
  // A single image is only representative when all stores use that image.
  if (icons.length && icons.every(icon => icon != null) && new Set(icons).size === 1) return icons[0];
  // getTierIcon's native fallback for identical bombs without explicit artwork.
  // The size thresholds come from this same game revision, never from weapon names.
  if (!weapons.length || icons.some(icon => icon != null) || fallbackBombs.length !== weapons.length
    || new Set(fallbackBombs.map(bomb => bomb.path)).size !== 1) return undefined;
  const first = fallbackBombs[0];
  if (!nonnegative(first.mass)) return undefined;
  const gui = await read('aces.vromfs.bin_u/config/gui.blkx');
  const sizes = list(gui.weaponrySizes?.size);
  if (!sizes.length || sizes.some(size => !nonnegative(size.max) || !validName(size.id)))
    throw Error('Invalid game weapon icon size configuration');
  const size = [...sizes].sort((a,b) => a.max-b.max).find(size => first.mass <= size.max)?.id;
  return size ? `bombs_${size}${weapons.length > 1 || first.amountPerTier > 1 ? '_group' : ''}` : undefined;
}

/** Conservative subset: standalone presets with an explicit empty choice and
 * direct, external bomb/rocket records. Unsupported source layouts are reported
 * as a whole unit; partial menus or guessed combinations must never be exported.
 * customOption is injected to share existing count/mass/localization handling. */
export async function fixedPresetLoadout(unitId, model, context, customOption) {
  if (!validName(unitId)) throw Error(`Invalid aircraft ID: ${unitId}`);
  if (model?.WeaponSlots || model?.weapon_presets == null) return null;
  const skip = reason => {
    context.onFixedPresetSkipped?.({ unit_id: unitId, reason });
    return null;
  };
  if (!allowedKeys(model.weapon_presets, ['preset'])) return skip('unsupported_weapon_presets_fields');
  const definitions = list(model.weapon_presets.preset);
  if (!definitions.length) return null;
  // Built-in armament is not a selected external store. Aircraft that carry
  // baseline external weapons require a different representation of "empty".
  if (list(model.commonWeapons?.Weapon).some(weapon => weapon?.external === true))
    return skip('external_common_weapons');
  if (model.commonWeapons != null && (!allowedKeys(model.commonWeapons, ['Weapon'])
    || list(model.commonWeapons.Weapon).some(weapon => !object(weapon)
      || !['cannon', 'machinegun'].includes(weapon.trigger)
      || (weapon.external != null && weapon.external !== false))))
    return skip('unsupported_common_weapons');
  const names = new Set();
  const documents = [];
  for (const definition of definitions) {
    if (!allowedKeys(definition, ['name', 'blk', 'reqModification', 'weaponConfig', 'iconType'])
      || !validName(definition.name) || !validMods(definition.reqModification))
      return skip('unsupported_preset_definition');
    if (names.has(definition.name)) return skip(`duplicate_preset:${definition.name}`);
    names.add(definition.name);
    const path = gamePath(definition.blk, 'flightmodels/weaponpresets');
    if (!path) return skip(`invalid_preset_path:${definition.name}`);
    if (definition.weaponConfig != null && (!allowedKeys(definition.weaponConfig, ['Weapon'])
      || list(definition.weaponConfig.Weapon).some(weapon =>
        !allowedKeys(weapon, ['blk', 'amountPerTier', 'iconType'])
        || !gamePath(weapon.blk, 'weapons')
        || (weapon.amountPerTier != null && !nonnegative(weapon.amountPerTier)))))
      return skip(`unsupported_weapon_config:${definition.name}`);
    const document = await context.read(path);
    if (document == null) throw Error(`${unitId}: missing fixed preset ${path}`);
    if (!allowedKeys(document, ['Weapon', 'hideNodes', 'showNodes'])
      || !displayNodes(document.hideNodes) || !displayNodes(document.showNodes))
      return skip(`unsupported_preset_fields:${definition.name}`);
    const weapons = list(document.Weapon);
    for (const weapon of weapons) {
      if (!allowedKeys(weapon, ['trigger', 'blk', 'emitter', 'bullets', 'external', 'separate', 'mass', 'reqModification'])
        || weapon.external !== true || !['bombs', 'rockets', 'guided bombs', 'atgm', 'agm', 'aam', 'torpedoes'].includes(weapon.trigger)
        || !gamePath(weapon.blk, 'weapons') || !Number.isSafeInteger(weapon.bullets) || weapon.bullets <= 0
        || typeof weapon.emitter !== 'string' || !weapon.emitter
        || (weapon.mass != null && !nonnegative(weapon.mass)) || !validMods(weapon.reqModification)
        || (weapon.separate != null && typeof weapon.separate !== 'boolean'))
        return skip(`unsupported_weapon_record:${definition.name}`);
    }
    if (new Set(weapons.map(weapon => weapon.emitter)).size !== weapons.length)
      return skip(`duplicate_emitter:${definition.name}`);
    documents.push({ definition, path, weapons });
  }
  const empty = documents.filter(({ weapons }) => !weapons.length);
  if (!empty.length) return skip('no_empty_preset');
  if (empty.some(({ definition }) => {
    const damage = context.unitCosts?.weapons?.[definition.name]?.weaponDamage;
    return damage != null && damage !== 0;
  })) return skip('nonzero_empty_preset_damage');
  const equipped = documents.filter(({ weapons }) => weapons.length);
  if (!equipped.length) return null;
  // An empty choice must be freely available, not gated by research.
  const defaultEmpty = empty.find(({ definition }) => !list(definition.reqModification).length);
  if (!defaultEmpty) return skip('no_unrestricted_empty_preset');
  const options = [];
  for (const { definition, path, weapons } of equipped) {
    const damage = context.unitCosts?.weapons?.[definition.name]?.weaponDamage;
    if (!nonnegative(damage)) return skip(`missing_whole_preset_damage:${definition.name}`);
    const option = await customOption({ name: definition.name, Weapon: weapons,
      reqModification: definition.reqModification, iconType: await presetIcon(definition, weapons, context.read) }, { ...context, slotId: 0 });
    if (!option || !option.weight_complete || !nonnegative(option.mass_kg))
      return skip(`incomplete_preset_stores:${definition.name}`);
    options.push({ ...option,
      // getWeaponDamage's fixed-preset branch already includes every projectile.
      // Both damage and GUI reward use this value exactly ONCE per whole preset.
      battle_zone_damage: damage, battle_zone_complete: true, battle_zone_estimated: false,
      battle_zone_damaging: damage > 0, battle_zone_reward_damage: damage, battle_zone_reward_complete: true,
      preset_id: definition.name, preset_file: path,
    });
  }
  const targets = context.battleZoneTargetCatalog
    ? bombingZoneTargets(context.battleZoneTargetCatalog, context.unitCosts) : null;
  return {
    schema: 1, mode: 'fixed-presets', unit_id: unitId, commit: context.commit, slot_count: 1,
    source: `https://github.com/gszabi99/War-Thunder-Datamine/blob/${context.commit}/aces.vromfs.bin_u/gamedata/flightmodels/${unitId}.blkx`,
    empty_preset_id: defaultEmpty.definition.name,
    empty_presets: empty.map(({ definition, path }) => ({ id: definition.name, file: path })),
    limits: { max_mass_kg: null, max_left_mass_kg: null, max_right_mass_kg: null, max_imbalance_kg: null },
    slots: [{ id: 0, tier: 0, order: 0, not_for_imbalance: true, options }],
    ...(context.battleZoneReward ? { battle_zone_reward: context.battleZoneReward } : {}),
    ...(targets ? { battle_zone_targets: targets } : {}),
  };
}
