// The class symbols of the vehicle cards (/vehicle-class-icons/<icon>.svg) come from the official wiki. When a game
// update brings a class the site has no symbol for (submarines, 2.63), this step fetches it.
//   node tools/update-class-icons.mjs        nightly step, after update-vehicle-classes.mjs
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { TREE_FILES } from './update-tech-trees.mjs';

const WIKI = 'https://wiki.warthunder.com/static/class_icon/';
const DIR = 'vehicle-class-icons';
/** The symbols the trees use. */
export const classIcons = (trees) => [...new Set(trees.flatMap((tree) => tree.vehicles.map((vehicle) => vehicle.classification?.icon)))]
  .filter((icon) => /^[a-z][a-z0-9_]*$/.test(icon ?? '')).sort();
/** The cards use the drawing by <use href="…#icon">; nothing but one is accepted. */
export const isClassIcon = (svg) => svg.length < 20000 && /<svg\b[^>]*\bid="icon"/.test(svg) && /<path\b/.test(svg)
  && !/<script|<foreignObject|\son\w+\s*=|(?:href|src)\s*=\s*["'](?!#)/i.test(svg);

/** Adds the missing symbols to the manifest; returns those added and those the wiki does not have. */
export async function addClassIcons(icons, manifest, has, load, save) {
  const added = [], unavailable = [];
  for (const icon of icons) {
    if (has(icon)) continue;
    const source = `${WIKI}${icon}.svg`;
    const svg = await load(source).catch(() => null);
    if (!svg || !isClassIcon(svg)) { unavailable.push(icon); continue; }
    const bytes = Buffer.from(svg);
    await save(icon, bytes);
    manifest.assets[icon] = { source, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length };
    added.push(icon);
  }
  return { added, unavailable };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const live = process.env.MAP_IMAGE_ROOT || 'Data';
  const file = `Data/${DIR}/manifest.json`;
  await mkdir(`Data/${DIR}`, { recursive: true });
  const manifest = JSON.parse(await readFile(file, 'utf8'));
  const trees = await Promise.all(TREE_FILES.map(async (name) => JSON.parse(await readFile(`Data/${name}`, 'utf8'))));
  const icons = classIcons(trees);
  const { added, unavailable } = await addClassIcons(icons, manifest,
    (icon) => [live, 'Data'].some((root) => existsSync(path.join(root, DIR, `${icon}.svg`))),
    async (url) => {
      const response = await fetch(url, { headers: { 'User-Agent': 'WTWIKI-datamine' }, signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw Error(`HTTP ${response.status}`);
      return response.text();
    },
    (icon, bytes) => writeFile(`Data/${DIR}/${icon}.svg`, bytes));
  if (added.length) await writeFile(file, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${icons.length} class symbols in the trees; added: ${added.join(', ') || 'none'}${unavailable.length ? `; not on the wiki: ${unavailable.join(', ')}` : ''}`);
}
