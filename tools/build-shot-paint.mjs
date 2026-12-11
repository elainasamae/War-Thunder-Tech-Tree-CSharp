import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { zstdDecompressSync } from 'node:zlib';
import { createCanvas, ImageData } from '@napi-rs/canvas';
import { readTexturePack, texturePixels } from './map-textures.mjs';

// Read the texture lists in the game's graphics material catalogue. Each entry names a
// visual model, and its "tex" child lists the texture resources used by that model.
function modelPaints(file) {
  const packed = readFileSync(file);
  const data = packed[0] === 2 ? zstdDecompressSync(packed.subarray(4)) : packed;
  if (data[0] !== 1) throw Error('Unsupported graphics material catalogue: ' + file);
  let position = 1;
  function uint() {
    let value = 0;
    for (let shift = 0; shift <= 28; shift += 7) {
      const byte = data.readUInt8(position++);
      value += (byte & 127) * 2 ** shift;
      if (byte < 128) return value;
    }
    throw Error('Invalid material catalogue integer');
  }
  const nameCount = uint(), nameBytes = uint();
  const names = data.toString('utf8', position, position + nameBytes).split('\0');
  if (names.length !== nameCount + 1) throw Error('Invalid material name list');
  position += nameBytes;
  const blockCount = uint(), parameterCount = uint(), stringBytes = uint();
  const strings = position, parameters = position + stringBytes;
  position = parameters + parameterCount * 8;
  const blocks = [];
  let parameter = 0;
  for (let i = 0; i < blockCount; i++) {
    const name = names[uint() - 1], count = uint(), children = uint();
    blocks.push({ name, parameter, count, children, first: children ? uint() : 0 });
    parameter += count;
  }
  if (position !== data.length || parameter !== parameterCount) throw Error('Invalid material block table');
  function values(block) {
    const result = [];
    for (let i = 0; i < block.count; i++) {
      const at = parameters + 8 * (block.parameter + i), key = names[data.readUIntLE(at, 3)];
      let value = data.readUInt32LE(at + 4);
      if (data[at + 3] === 1) {
        const start = strings + value;
        value = value >>> 31 ? names[value & 0x7fffffff] : data.toString('utf8', start, data.indexOf(0, start));
      }
      result.push([key, value]);
    }
    return result;
  }
  const children = block => blocks.slice(block.first, block.first + block.children);
  const exterior = name => /^[a-z]+_camo_[a-z0-9_]+$/.test(name) && !/(?:^|_)(?:inside|interior|net)(?:_|$)/.test(name);
  const paints = new Map();
  for (const model of children(blocks[0])) {
    const parts = children(model), textures = parts.find(b => b.name === 'tex');
    const slots = textures ? values(textures).filter(([key]) => key === 'tex').map(([,name]) => name.split('*')[0]) : [];
    let candidates = new Set(slots.filter(exterior));
    if (candidates.size > 1) {
      const body = new Set(), ownBody = new Set();
      for (const group of parts.filter(b => b.name === 'matR' || b.name === 'matS')) {
        for (const part of children(group)) {
          const {cls, t0, t1} = Object.fromEntries(values(part));
          if (cls !== 'dynamic_masked_tank' || !/_(body|turret)_c$/.test(slots[t0]) || !exterior(slots[t1])) continue;
          body.add(slots[t1]);
          if (slots[t0].startsWith(model.name + '_')) ownBody.add(slots[t1]);
        }
      }
      candidates = ownBody.size ? ownBody : body;
    }
    if (candidates.size) paints.set(model.name, [...candidates]);
  }
  return paints;
}

const install = process.argv[2];
if (!install) throw Error('Usage: node tools/build-shot-paint.mjs "<War Thunder installation>"');
const resources = ['', 'patch'].map(dir => path.join(install, dir, 'content/base/res'));
const paints = new Map(), textures = new Map();
for (const dir of resources) {
  const descriptor = path.join(dir, 'dynModelDesc.bin');
  if (existsSync(descriptor)) for (const [key, value] of modelPaints(descriptor)) paints.set(key, value);
  const pack = path.join(dir, 'tanks/gm.dxp.bin');
  if (existsSync(pack)) for (const [key, value] of readTexturePack(readFileSync(pack))) textures.set(key, value);
}
const readJson = file => JSON.parse(readFileSync(file, 'utf8'));
const models = {};
if (process.argv[3]) {
  Object.assign(models, readJson(process.argv[3])); // unit id -> { model, default_skin } from the destination's vehicle catalogue
} else {
  const docs = new Map(readJson('Data/datamine/vehicles/index.json').entries.filter(entry => entry.file.includes('/tankmodels/')).map(entry => [entry.id, entry.detailUrl]));
  for (const target of readJson('Data/shot/targets.json').targets.filter(target => target.rank >= 7)) {
    const detail = docs.get(target.id);
    if (detail && existsSync('Data' + detail)) {
      const { model, default_skin } = readJson('Data' + detail);
      models[target.id] = { model, default_skin };
    }
  }
}
const output = process.argv[4] ?? 'Data/shot/paint';
await mkdir(output, { recursive: true });
const tiles = new Map(), vehicles = Object.create(null);
async function saveTile(paint) {
  if (tiles.has(paint)) return tiles.get(paint);
  const texture = textures.get(paint);
  if (!texture) return;
  const rgba = texturePixels(texture);
  // Alpha in these camouflage textures is a material channel, not cutout opacity.
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  const canvas = createCanvas(texture.w, texture.h), context = canvas.getContext('2d');
  context.putImageData(new ImageData(rgba, texture.w, texture.h), 0, 0);
  const bytes = canvas.toBuffer('image/webp', 88);
  const file = paint + '-' + createHash('sha256').update(bytes).digest('hex').slice(0, 12) + '.webp';
  await writeFile(path.join(output, file), bytes);
  tiles.set(paint, file);
  return file;
}
for (const [id, unit] of Object.entries(models)) {
  if (!unit) continue;
  const model = typeof unit === 'string' ? unit : unit.model;
  const candidates = paints.get(model) ?? [];
  const replacements = [].concat(unit.default_skin?.replace_tex ?? []);
  const overrides = new Set(replacements.filter(rule => candidates.includes(rule.from?.split('*')[0]))
    .map(rule => rule.to?.split('*')[0]).filter(Boolean));
  // On mixed-material models the skin can explicitly replace just the primary camouflage.
  const paint = overrides.size === 1 ? [...overrides][0] : candidates.length === 1 && !overrides.size ? candidates[0] : null;
  const file = await saveTile(paint);
  if (file) vehicles[id] = file;
}
if (!tiles.size) throw Error('No matching exterior paint found');
// Keep the installed game's other camouflage tiles available for future default-skin changes.
for (const key of textures.keys()) {
  if (/^[a-z]+_camo_[a-z0-9_]+$/.test(key) && !/(?:^|_)(?:inside|interior|net)(?:_|$)/.test(key)) await saveTile(key);
}
const library = { vehicles, models: Object.fromEntries(paints), tiles: Object.fromEntries(tiles) };
const libraryTemp = path.join(output, 'catalogue-' + process.pid + '.tmp');
await writeFile(libraryTemp, JSON.stringify(library));
await rename(libraryTemp, path.join(output, 'catalogue.json'));
const temp = path.join(output, 'index-' + process.pid + '.tmp');
await writeFile(temp, JSON.stringify(vehicles));
await rename(temp, path.join(output, 'index.json'));
console.log(`Matched ${Object.keys(vehicles).length}/${Object.keys(models).length} vehicles to ${new Set(Object.values(vehicles)).size} default paints; ${tiles.size} tiles available.`);
