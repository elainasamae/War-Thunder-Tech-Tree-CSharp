// The vehicle role shown by the game, from the same datamine snapshot as the tree:
//   char.vromfs.bin_u/config/unittags.blkx                 each unit's ordered tags
//   gui.vromfs.bin_u/scripts/unit/unitinforoles.nut         basicUnitRoles / getUnitBasicRole
//   lang.vromfs.bin_u/lang/menu.csv                        mainmenu/type_* labels
//   gui.vromfs.bin_u/globals/style/csscolors.nut            getUnitClassColor palette
// Model `type` and wpcost `unitClass` do not describe these roles accurately (for example,
// JH-7A's model says typeFighter and both light/medium tanks use exp_tank).
// Only classification is written; existing tree layout, prices, names and naval role stay intact.
// Usage: node tools/update-vehicle-classes.mjs [--data-dir Data]
// DATAMINE_COMMIT overrides <data-dir>/datamine/vehicles/index.json.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { weaponLocales } from './missile-catalog.mjs';
import { TREE_FILES } from './update-tech-trees.mjs';

const REPO = 'gszabi99/War-Thunder-Datamine';
const UNIT_TYPES = {
  ground: ['TANK', 'tank'],
  aviation: ['AIRCRAFT', 'aircraft'],
  helicopter: ['HELICOPTER', 'helicopter'],
  ship: ['SHIP', 'ship'],
  // Both fleet branches use the broad "ship" type in unittags; their basic role lists differ.
  boat: ['BOAT', 'ship'],
};
export const CLASSIFICATION_SOURCES = {
  tags: 'char.vromfs.bin_u/config/unittags.blkx',
  roles: 'gui.vromfs.bin_u/scripts/unit/unitinforoles.nut',
  locales: 'lang.vromfs.bin_u/lang/menu.csv',
  colors: 'gui.vromfs.bin_u/globals/style/csscolors.nut',
};
// Original SVGs served by the official wiki; see Data/vehicle-class-icons/manifest.json.
// Helicopter unit pages use the existing assault/bomber symbol assets. These aliases refer
// to the official SVG filenames, not to a change of the vehicle's actual role or text.
const ICON_FILE_ALIASES = { attack_helicopter: 'assault', utility_helicopter: 'bomber' };
export const CLASSIFICATION_ICONS = Object.freeze([
  'fighter', 'assault', 'bomber', 'light_tank', 'medium_tank', 'heavy_tank', 'tank_destroyer',
  'spaa', 'gun_boat', 'heavy_gun_boat', 'naval_ferry_barge', 'destroyer', 'light_cruiser',
  'cruiser', 'battlecruiser', 'battleship',
]);

/** Read the game's role allowlists without evaluating the Squirrel source. A changed source
 * format fails explicitly instead of silently falling back to a coarse vehicle class. */
export function basicRolesFromScript(source) {
  const block = source.match(/let\s+basicUnitRoles\s*=\s*\{([\s\S]*?)\n\}/)?.[1];
  if (!block) throw Error('unitinforoles.nut: basicUnitRoles table not found');
  return Object.fromEntries(Object.entries(UNIT_TYPES).map(([type, [constant]]) => {
    const array = block.match(new RegExp(`\\[ES_UNIT_TYPE_${constant}\\]\\s*=\\s*\\[([\\s\\S]*?)\\]`))?.[1];
    const roles = [...(array ?? '').matchAll(/"(type_[a-z_]+)"/g)].map((match) => match[1]);
    if (!roles.length || new Set(roles).size !== roles.length) throw Error(`unitinforoles.nut: invalid ${type} roles`);
    return [type, roles];
  }));
}

/** Read the client's actual icon lookup, including shared glyphs such as frigate/destroyer.
 * Do not derive this from the displayed coastal subtype: one subtype can use several basic
 * icons depending on the unit's ordered tags. New or unavailable assets fail when used. */
export function roleIconsFromScript(source) {
  const block = source.match(/let\s+unitRoleFontIcons\s*=\s*\{([\s\S]*?)\n\}/)?.[1];
  if (!block) throw Error('unitinforoles.nut: unitRoleFontIcons table not found');
  const icons = {};
  for (const rawLine of block.split('\n')) {
    const line = rawLine.replace(/\/\/.*$/, '').trim();
    if (!line) continue;
    const match = line.match(/^([a-z_]+)\s*=\s*loc\("icon\/unitclass\/([a-z_]+)"\)\s*,?$/);
    if (!match || Object.hasOwn(icons, `type_${match[1]}`)) throw Error(`unitinforoles.nut: unsupported icon mapping: ${line}`);
    icons[`type_${match[1]}`] = ICON_FILE_ALIASES[match[2]] ?? match[2];
  }
  if (!Object.keys(icons).length) throw Error('unitinforoles.nut: empty unitRoleFontIcons table');
  return icons;
}

/** Colors use getUnitRole / unitRoleByTag, not getUnitBasicRole. In particular, aircraft
 * subroles and helicopters can share the same icon but have different game colors. */
export function roleColorsFromScript(roleSource, colorSource) {
  const roleBlock = roleSource.match(/let\s+unitRoleByTag\s*=\s*\{([\s\S]*?)\n\}/)?.[1];
  if (!roleBlock) throw Error('unitinforoles.nut: unitRoleByTag table not found');
  const byTag = {};
  for (const rawLine of roleBlock.split('\n')) {
    const line = rawLine.replace(/\/\/.*$/, '').trim();
    if (!line) continue;
    const match = line.match(/^(type_[a-z_]+)\s*=\s*"([a-z_]+)"\s*,?$/);
    if (!match || Object.hasOwn(byTag, match[1])) throw Error(`unitinforoles.nut: unsupported color role mapping: ${line}`);
    byTag[match[1]] = `${match[2]}Color`;
  }
  if (!Object.keys(byTag).length) throw Error('unitinforoles.nut: empty unitRoleByTag table');
  const colorBlock = colorSource.match(/\breturn\s+const\s*\{([\s\S]*)\}/)?.[1];
  if (colorBlock === undefined) throw Error('csscolors.nut: color table not found');
  const palette = {};
  for (const rawLine of colorBlock.split('\n')) {
    const line = rawLine.replace(/\/\/.*$/, '').trim();
    if (!line) continue;
    const match = line.match(/^([A-Za-z_]\w*)\s*=\s*(.*?)\s*,?$/);
    if (!match || Object.hasOwn(palette, match[1])) throw Error(`csscolors.nut: unsupported color definition: ${line}`);
    palette[match[1]] = match[2];
  }
  if (!Object.keys(palette).length) throw Error('csscolors.nut: empty color table');
  return { byTag, palette };
}

function resolveRoleColor(name, palette, resolving = new Set()) {
  if (resolving.has(name)) throw Error(`cyclic game color reference: ${[...resolving, name].join(' -> ')}`);
  const raw = palette?.[name];
  if (raw === undefined) throw Error(`missing game color: ${name}`);
  const value = raw.startsWith('"') && raw.endsWith('"') ? raw.slice(1, -1) : raw;
  if (/^@[A-Za-z_]\w*$/.test(value)) return resolveRoleColor(value.slice(1), palette, new Set([...resolving, name]));
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
  // Dagui's 8-digit constants are AARRGGBB, not CSS RRGGBBAA. Current role colors are
  // opaque. Refuse to discard alpha if a future snapshot introduces a translucent role.
  if (/^(?:#|0x)[0-9a-f]{8}$/i.test(value)) {
    const argb = value.replace(/^(?:#|0x)/i, '').toLowerCase();
    if (!argb.startsWith('ff')) throw Error(`non-opaque game role color: ${name} (${value})`);
    return `#${argb.slice(2)}`;
  }
  throw Error(`unsupported game color: ${name} (${value})`);
}

/** Like getUnitBasicRole: choose the first basic role in the unit's own tag order. Aircraft
 * subroles (jet, naval, strike aircraft...) are not added. For coastal vessels, `type_boat`
 * has no text: take the first displayed type from getFullUnitRoleText instead (torpedo boat,
 * sub-chaser...), respecting visibleBaseTag and preserving exactly one class label. */
export function vehicleClassification(unit, type, basicRoles, locales, roleIcons, roleColors) {
  if (!unit) throw Error('missing unit in unittags.blkx');
  if (!UNIT_TYPES[type] || !basicRoles[type]?.length) throw Error(`unknown tree type: ${type}`);
  if (unit.type !== UNIT_TYPES[type][1]) throw Error(`unit type ${unit.type} does not match ${type}`);
  const tags = Object.entries(unit.tags ?? {}).filter(([, enabled]) => enabled === true).map(([tag]) => tag);
  const basicRole = tags.find((tag) => basicRoles[type].includes(tag));
  // The client has a default role for tagless units. Published tree data must have an explicit
  // role, so a missing/changed tag cannot silently label a real vehicle as that default.
  if (!basicRole) throw Error(`missing basic role: ${tags.filter((tag) => tag.startsWith('type_')).join(', ') || 'no type tags'}`);
  const code = type === 'boat'
    ? tags.find((tag) => tag.startsWith('type_') && (!basicRoles[type].includes(tag) || (tag === basicRole && tags.includes('visibleBaseTag')))) ?? basicRole
    : basicRole;
  const names = locales.get(`mainmenu/${code}`);
  if (!names?.en || !names?.zh) throw Error(`missing English/Chinese locale: mainmenu/${code}`);
  const icon = roleIcons?.[basicRole];
  // The submarine badge is drawn inline. The other roles use the bundled Wiki sprites.
  const inlineIcon = basicRole === 'type_submarine' && icon === 'submarine';
  if (!inlineIcon && !CLASSIFICATION_ICONS.includes(icon)) throw Error(`missing supported icon for basic role: ${basicRole} (${icon ?? 'unmapped'})`);
  const colorTag = tags.find((tag) => Object.hasOwn(roleColors?.byTag ?? {}, tag));
  if (!colorTag) throw Error(`missing game color role: ${tags.filter((tag) => tag.startsWith('type_')).join(', ')}`);
  const color = resolveRoleColor(roleColors.byTag[colorTag], roleColors.palette);
  return { code, name: names.en, name_zh: names.zh, icon, color };
}

/** Prepare every tree before writing any file. Failures include counts and the affected IDs,
 * preserving all previous data when a snapshot is incomplete or introduces an unknown role. */
export function classifyTrees(trees, unitTags, basicRoles, locales, roleIcons, roleColors) {
  const units = new Map();
  for (const [id, value] of Object.entries(unitTags)) {
    const key = id.toLowerCase();
    if (units.has(key)) throw Error(`Ambiguous unittags unit ID: ${id}`);
    units.set(key, value);
  }
  const output = structuredClone(trees);
  const stats = { checked: 0, classified: 0, changed: 0, classes: {}, icons: {}, colors: {}, failures: [] };
  for (const [file, tree] of Object.entries(output)) {
    for (const vehicle of tree.vehicles) {
      stats.checked++;
      try {
        const classification = vehicleClassification(units.get(vehicle.unit_id.toLowerCase()), tree.vehicle_type, basicRoles, locales, roleIcons, roleColors);
        if (JSON.stringify(vehicle.classification) !== JSON.stringify(classification)) stats.changed++;
        vehicle.classification = classification;
        stats.classified++;
        stats.classes[classification.code] = (stats.classes[classification.code] ?? 0) + 1;
        stats.icons[classification.icon] = (stats.icons[classification.icon] ?? 0) + 1;
        stats.colors[classification.color] = (stats.colors[classification.color] ?? 0) + 1;
      } catch (error) {
        stats.failures.push({ file, id: vehicle.unit_id, reason: error.message });
      }
    }
  }
  if (stats.failures.length) {
    const error = Error(`Vehicle classification failed; no files written: ${JSON.stringify(stats)}`);
    error.statistics = stats;
    throw error;
  }
  return { trees: output, stats };
}

async function source(commit, file) {
  const cache = join('artifacts', 'vehicle-classes', commit);
  const cached = join(cache, basename(file));
  try {
    return await readFile(cached, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const response = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/${file}`, {
    headers: { 'User-Agent': 'WTWIKI-vehicle-classes' }, signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) throw Error(`${file}: HTTP ${response.status}`);
  const text = await response.text();
  await mkdir(cache, { recursive: true });
  await writeFile(cached, text);
  return text;
}

export async function main({ dataDirectory = 'Data' } = {}) {
  const data = resolve(dataDirectory);
  const index = JSON.parse(await readFile(join(data, 'datamine/vehicles/index.json'), 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return '{}';
  }));
  const commit = process.env.DATAMINE_COMMIT || index.commit;
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) throw Error('No datamine commit');
  const [tagsText, rolesText, localeText, colorsText, entries] = await Promise.all([
    source(commit, CLASSIFICATION_SOURCES.tags),
    source(commit, CLASSIFICATION_SOURCES.roles),
    source(commit, CLASSIFICATION_SOURCES.locales),
    source(commit, CLASSIFICATION_SOURCES.colors),
    Promise.all(TREE_FILES.map(async (file) => [file, JSON.parse(await readFile(join(data, file), 'utf8'))])),
  ]);
  const { trees, stats } = classifyTrees(Object.fromEntries(entries), JSON.parse(tagsText), basicRolesFromScript(rolesText), weaponLocales(localeText), roleIconsFromScript(rolesText), roleColorsFromScript(rolesText, colorsText));
  for (const [file, tree] of Object.entries(trees)) {
    const target = join(data, file);
    const text = JSON.stringify(tree, null, 2) + '\n';
    if (text === await readFile(target, 'utf8')) continue;
    const temporary = `${target}.classes-next`;
    await writeFile(temporary, text);
    await rename(temporary, target);
  }
  const report = { commit, version: commit === index.commit ? index.version ?? null : null, ...stats };
  console.log(JSON.stringify(report));
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--data-dir' || !args[1])) throw Error('Usage: node tools/update-vehicle-classes.mjs [--data-dir <directory>]');
  await main({ dataDirectory: args[1] ?? 'Data' });
}
