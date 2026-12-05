// Version-pinned official game map textures -> immutable WebP images and map catalog URLs.
// No arguments: acquire only map packs from the official launcher CDN. Optional local game folder
// requires its exact game version; MAP_TEXTURE_CACHE retains verified packs between game updates.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { hash, readTexturePack, texturePixels } from './map-textures.mjs';
import { syncMapTexturePack, pruneMapTextureCache } from './sync-map-texture-pack.mjs';
import { airReplayCatalog } from './air-replay-maps.mjs';
const { createCanvas, ImageData } = await import(process.env.MAP_CANVAS_MODULE ? pathToFileURL(path.resolve(process.env.MAP_CANVAS_MODULE)).href : '@napi-rs/canvas');
const dataRoot = process.env.MAP_DATA_ROOT || 'Data';
const imageRoot = process.env.MAP_IMAGE_ROOT || dataRoot;
const cacheRoot = process.env.MAP_SOURCE_CACHE || 'artifacts/datamine-expanded/cache';
const ground = JSON.parse(await fs.readFile(path.join(dataRoot, 'maps/ground.json'), 'utf8'));
const air = JSON.parse(await fs.readFile(path.join(dataRoot, 'maps/air-sim.json'), 'utf8'));
if (!ground.source.version || ground.source.commit !== air.source.commit || ground.source.version !== air.source.version) throw Error('Map catalogs must use the same pinned game version');
const game = process.argv[2];
let source;
if (game) {
  const version = (await fs.readFile(path.join(game, 'content/pkg_main.ver'), 'utf8')).trim();
  if (version !== ground.source.version) throw Error(`Local game ${version} differs from map data ${ground.source.version}`);
  const packs = [];
  for (const file of ['content/base/res/locations_maps.dxp.bin', 'patch/content/base/res/locations_maps.dxp.bin']) {
    const filename = path.join(game, file), bytes = await fs.readFile(filename).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
    if (bytes) packs.push({ path: filename, sha256: hash(bytes), file });
  }
  if (!packs.length) throw Error('Local map texture pack missing');
  source = { version, mode: 'local-game', packs };
} else source = await syncMapTexturePack({ version: ground.source.version, cacheDir: process.env.MAP_TEXTURE_CACHE || 'artifacts/map-textures' });
if (source.version !== ground.source.version || !source.packs?.length) throw Error('Map texture version mismatch');
const textures = new Map();
for (const record of source.packs) {
  const bytes = await fs.readFile(record.path);
  if (hash(bytes) !== record.sha256) throw Error('Map texture cache hash differs');
  for (const [name, texture] of readTexturePack(bytes, record.file || path.basename(record.path))) textures.set(name, texture);
}
const previous = JSON.parse(await fs.readFile(path.join(imageRoot, 'maps/images.json'), 'utf8').catch(() => '{}'));
const encoder = 'canvas-webp-82-max1024-v1', images = {}, requests = new Map();
const named = value => typeof value === 'string' ? value.split('*')[0] : undefined;
async function levelData(level, folder) {
  if (!/^[\w-]+$/.test(level)) throw Error('Unsafe map level');
  return JSON.parse(await fs.readFile(path.join(cacheRoot, ground.source.commit, folder, `level-${level}.json`), 'utf8'));
}
function add(key, candidates) {
  const name = candidates.find(value => value && textures.has(value));
  // Some game levels intentionally lack a tactical image; never retain a different older image.
  requests.set(key, name ? textures.get(name) : null);
}
const levels = [...new Set(ground.maps.flatMap(map => [map.level, ...map.missions.map(m => m.level).filter(Boolean)]))];
for (const level of levels) {
  const data = await levelData(level, 'maps');
  add(`ground/${level}`, [named(data.customLevelTankMap), `${level}_tankmap`]);
  add(`ground/${level}-full`, [named(data.customLevelMap), `${level}_map`]);
}
for (const level of new Set(air.maps.map(map => map.level))) {
  const data = await levelData(level, 'air-maps');
  add(`air/${level}`, [named(data.customLevelMap), `${level}_map`]);
}
const {maps: replayLevels, targetKinds} = await airReplayCatalog(ground.source.commit, path.join(process.env.MAP_TEXTURE_CACHE || 'artifacts/map-textures', 'air-replay'), path.join(dataRoot, 'maps/air'));
for (const {level, texture} of replayLevels) add(`air/${level}`, [texture, `${level}_map`]);
let encoded = 0, reused = 0;
for (const [key, texture] of requests) {
  if (!texture) { images[key] = { unavailable: true }; continue; }
  const old = previous.images?.[key];
  if (previous.encoder === encoder && old?.texture_sha256 === texture.digest && /^\/maps\/(?:ground|air)\/[\w-]+-[a-f0-9]{16}\.webp$/.test(old.url || '')) {
    const bytes = await fs.readFile(path.join(imageRoot, old.url.slice(1))).catch(() => null);
    if (bytes && hash(bytes) === old.sha256) {
      const dest = path.join(dataRoot, old.url.slice(1)); await fs.mkdir(path.dirname(dest), { recursive: true });
      if (path.resolve(dest) !== path.resolve(imageRoot, old.url.slice(1))) await fs.writeFile(dest, bytes);
      images[key] = old; reused++; continue;
    }
  }
  const full = createCanvas(texture.w, texture.h);
  full.getContext('2d').putImageData(new ImageData(texturePixels(texture), texture.w, texture.h), 0, 0);
  const scale = Math.min(1, 1024 / Math.max(texture.w, texture.h));
  const canvas = createCanvas(Math.round(texture.w * scale), Math.round(texture.h * scale));
  const ctx = canvas.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(full, 0, 0, canvas.width, canvas.height);
  const bytes = await canvas.encode('webp', 82), digest = hash(bytes), url = `/maps/${key}-${digest.slice(0, 16)}.webp`;
  const dest = path.join(dataRoot, url.slice(1)); await fs.mkdir(path.dirname(dest), { recursive: true }); await fs.writeFile(dest, bytes);
  images[key] = { url, sha256: digest, texture: texture.name, texture_sha256: texture.digest, pack: texture.origin, width: canvas.width, height: canvas.height }; encoded++;
}
const urlFor = key => images[key]?.url ?? null;
for (const map of ground.maps) {
  map.image = urlFor(`ground/${map.level}`); map.fullImage = urlFor(`ground/${map.level}-full`);
  for (const mission of map.missions) if (mission.level) { mission.image = urlFor(`ground/${mission.level}`); mission.fullImage = urlFor(`ground/${mission.level}-full`); }
}
for (const map of air.maps) map.image = urlFor(`air/${map.level}`);
const replay = { source: ground.source, targetKinds, maps: replayLevels.map(({ texture, ...map }) => ({ ...map, image: urlFor(`air/${map.level}`) })) };
if (ground.maps.filter(m => m.image).length < ground.maps.length * .9 || air.maps.some(m => !m.image)) throw Error('Map texture coverage is incomplete');
const manifest = { schema: 1, commit: ground.source.commit, version: source.version, encoder, source: { ...source, packs: source.packs.map(({ path: filename, ...record }) => record) }, images };
for (const [file, value] of [['ground.json', ground], ['air-sim.json', air], ['air-replay.json', replay], ['images.json', manifest]]) {
  const target = path.join(dataRoot, 'maps', file); await fs.writeFile(target + '.next', JSON.stringify(value) + '\n'); await fs.rename(target + '.next', target);
}
const cleanup = game ? null : await pruneMapTextureCache({ cacheDir: process.env.MAP_TEXTURE_CACHE || 'artifacts/map-textures', current: source, previous: previous.source?.mode === 'local-game' ? undefined : previous.source });
console.log(JSON.stringify({ maps: ground.maps.length + air.maps.length, images: encoded + reused, encoded, reused, missing: Object.entries(images).filter(([, image]) => image.unavailable).map(([key]) => key), version: source.version, removedCacheFiles: cleanup?.removed.length ?? 0 }));
