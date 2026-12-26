// Version-pinned official game map textures -> immutable WebP images and map catalog URLs.
// No arguments: acquire only map packs from the official launcher CDN. Optional local game folder
// requires its exact game version; MAP_TEXTURE_CACHE retains verified packs between game updates.
// MAP_IMAGES_KEEP=1: the launcher does not have the game data's version yet (the game patches its data several
// times a day). Nothing is downloaded or decoded: the new map data get the pictures the live release
// (MAP_IMAGE_ROOT) already has, and images.json says so, so that they are rebuilt once the versions match.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { hash, readTexturePack, texturePixels } from './map-textures.mjs';
import { syncMapTexturePack, pruneMapTextureCache } from './sync-map-texture-pack.mjs';
import { airReplayCatalog } from './air-replay-maps.mjs';
const keep = process.env.MAP_IMAGES_KEEP === '1';
const { createCanvas, ImageData } = keep ? {} : await import(process.env.MAP_CANVAS_MODULE ? pathToFileURL(path.resolve(process.env.MAP_CANVAS_MODULE)).href : '@napi-rs/canvas');
const dataRoot = process.env.MAP_DATA_ROOT || 'Data';
const imageRoot = process.env.MAP_IMAGE_ROOT || dataRoot;
const cacheRoot = process.env.MAP_SOURCE_CACHE || 'artifacts/datamine-expanded/cache';
const ground = JSON.parse(await fs.readFile(path.join(dataRoot, 'maps/ground.json'), 'utf8'));
const air = JSON.parse(await fs.readFile(path.join(dataRoot, 'maps/air-sim.json'), 'utf8'));
if (!ground.source.version || ground.source.commit !== air.source.commit || ground.source.version !== air.source.version) throw Error('Map catalogs must use the same pinned game version');
const game = process.argv[2];
const previous = JSON.parse(await fs.readFile(path.join(imageRoot, 'maps/images.json'), 'utf8').catch(() => '{}'));
let source;
if (keep) {
  if (!previous.source?.fingerprint || !previous.images) throw Error('No earlier map pictures to keep');
  // Never equal to a real pack's fingerprint: the update that finds matching versions rebuilds the pictures,
  // also when the pack itself did not change. Version and packs stay those the pictures were made from.
  source = { ...previous.source, fingerprint: `kept:${previous.source.fingerprint.replace(/^kept:/, '')}`, kept: true };
} else if (game) {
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
if (!keep && source.version !== ground.source.version || !source.packs?.length) throw Error('Map texture version mismatch');
const textures = new Map();
if (!keep) for (const record of source.packs) {
  const bytes = await fs.readFile(record.path);
  if (hash(bytes) !== record.sha256) throw Error('Map texture cache hash differs');
  for (const [name, texture] of readTexturePack(bytes, record.file || path.basename(record.path))) textures.set(name, texture);
}
const encoder = 'canvas-webp-82-max1024-v1', images = {}, requests = new Map();
const named = value => typeof value === 'string' ? value.split('*')[0] : undefined;
const PICTURE = /^\/maps\/(?:ground|air)\/[\w-]+-([a-f0-9]{16})\.webp$/;
/** A picture file of the live release copied into the new data, or null when it is missing or damaged. */
async function carry(url, sha256) {
  const short = PICTURE.exec(url || '')?.[1];
  const bytes = short && await fs.readFile(path.join(imageRoot, url.slice(1))).catch(() => null);
  if (!bytes) return null;
  const digest = hash(bytes);
  if (sha256 ? digest !== sha256 : !digest.startsWith(short)) return null;
  const dest = path.join(dataRoot, url.slice(1)); await fs.mkdir(path.dirname(dest), { recursive: true });
  if (path.resolve(dest) !== path.resolve(imageRoot, url.slice(1))) await fs.writeFile(dest, bytes);
  return digest;
}
async function levelData(level, folder) {
  if (!/^[\w-]+$/.test(level)) throw Error('Unsafe map level');
  return JSON.parse(await fs.readFile(path.join(cacheRoot, ground.source.commit, folder, `level-${level}.json`), 'utf8'));
}
function add(key, candidates) {
  if (keep) { requests.set(key, candidates.filter(Boolean)); return; }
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
if (keep) {
  const made = Object.entries(previous.images).filter(([, image]) => image.url);
  const shown = await liveReferences();
  for (const [key, names] of requests) {
    images[key] = { unavailable: true };
    // The map's own picture, else (a new map on a known level texture) the picture made from that texture,
    // else what the live map list shows for the level.
    for (const old of [previous.images[key], made.find(([, image]) => names.includes(image.texture))?.[1], shown.get(key)]) {
      const digest = await carry(old?.url, old?.sha256);
      if (digest) { images[key] = { ...old, sha256: digest }; reused++; break; }
    }
  }
} else for (const [key, texture] of requests) {
  if (!texture) { images[key] = { unavailable: true }; continue; }
  const old = previous.images?.[key];
  if (previous.encoder === encoder && old?.texture_sha256 === texture.digest && await carry(old.url, old.sha256)) {
    images[key] = old; reused++; continue;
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
/** The pictures the live map lists show, by the same keys, for a picture images.json does not name. */
async function liveReferences() {
  const out = new Map();
  const note = (key, url) => { if (PICTURE.test(url || '') && !out.has(key)) out.set(key, { url }); };
  const read = async file => JSON.parse(await fs.readFile(path.join(imageRoot, 'maps', file), 'utf8').catch(() => '{"maps":[]}')).maps;
  for (const map of await read('ground.json')) for (const level of [map, ...map.missions.filter(m => m.level)]) {
    note(`ground/${level.level}`, level.image); note(`ground/${level.level}-full`, level.fullImage);
  }
  for (const file of ['air-sim.json', 'air-replay.json']) for (const map of await read(file)) note(`air/${map.level}`, map.image);
  return out;
}
const urlFor = key => images[key]?.url ?? null;
for (const map of ground.maps) {
  map.image = urlFor(`ground/${map.level}`); map.fullImage = urlFor(`ground/${map.level}-full`);
  for (const mission of map.missions) if (mission.level) { mission.image = urlFor(`ground/${mission.level}`); mission.fullImage = urlFor(`ground/${mission.level}-full`); }
}
for (const map of air.maps) map.image = urlFor(`air/${map.level}`);
const replay = { source: ground.source, targetKinds, maps: replayLevels.map(({ texture, ...map }) => ({ ...map, image: urlFor(`air/${map.level}`) })) };
// Kept pictures: a new air map may still lack one, but losing the known ones is an error.
if (ground.maps.filter(m => m.image).length < ground.maps.length * .9 || (keep ? air.maps.filter(m => m.image).length < air.maps.length * .8 : air.maps.some(m => !m.image))) throw Error('Map texture coverage is incomplete');
const manifest = { schema: 1, commit: ground.source.commit, version: source.version, encoder: keep ? previous.encoder : encoder, source: { ...source, packs: source.packs.map(({ path: filename, ...record }) => record) }, images };
for (const [file, value] of [['ground.json', ground], ['air-sim.json', air], ['air-replay.json', replay], ['images.json', manifest]]) {
  const target = path.join(dataRoot, 'maps', file); await fs.writeFile(target + '.next', JSON.stringify(value) + '\n'); await fs.rename(target + '.next', target);
}
const cleanup = game || keep ? null : await pruneMapTextureCache({ cacheDir: process.env.MAP_TEXTURE_CACHE || 'artifacts/map-textures', current: source, previous: previous.source?.mode === 'local-game' ? undefined : previous.source });
console.log(JSON.stringify({ maps: ground.maps.length + air.maps.length, images: encoded + reused, encoded, reused, ...(keep ? { kept: true } : {}), missing: Object.entries(images).filter(([, image]) => image.unavailable).map(([key]) => key), version: source.version, removedCacheFiles: cleanup?.removed.length ?? 0 }));
