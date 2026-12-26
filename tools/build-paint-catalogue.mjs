// Run with the same working directory as pack_all.py, e.g. node tools/build-paint-catalogue.mjs E:/wt-exteriors-all
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const root = process.argv[2];
assert(root);
const json = (...path) => JSON.parse(readFileSync(join(...path), 'utf8'));
const index = json(root, 'exterior/index.json'),
  units = json(root, 'work/job.json').units;
const pinned = json('src/paint/vehicles.json'),
  targets = json('Data/shot/targets.json').targets;
/** The camouflage texture of the model: mostly one for all its materials. */
function camouflage(names) {
  const all = new Set(Object.values(names));
  if (all.has(null) || all.has(undefined)) return {};
  return { camo: all.size === 1 ? [...all][0] : names };
}
const result = {},
  images = new Set();
for (const { id, name, rank } of targets) {
  const file = index[id],
    unit = units[id];
  assert(/^[a-z0-9_]+$/i.test(id) && file && name && unit, id);
  const bytes = readFileSync(join(root, 'exterior', file));
  const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  const source = json(root, 'work/geometry', unit.model, 'materials.json');
  const bindings = {},
    camo = {};
  for (const { uri, bufferView } of gltf.images) {
    if (uri) images.add(uri);
    else assert(Number.isInteger(bufferView), id);
  }
  for (const { name: material, extras, pbrMetallicRoughness: pbr } of gltf.materials) {
    if (!extras?.exteriorPaintMask) continue;
    const original = source.find((m) => m.name === material)?.color;
    const color = unit.replace[original] ?? original;
    assert(original && /^[a-z0-9_.-]+_c$/i.test(color) && pbr?.baseColorTexture, id + ' ' + color);
    // A skin of one's own takes the place of the standard one, so it has to name the model's own texture.
    bindings[material] = original.slice(0, -2);
    camo[material] = source.find((m) => m.name === material).camo;
  }
  assert(Object.keys(bindings).length, id);
  if (!Object.hasOwn(pinned, id)) result[id] = { name, rank, file, bindings, ...camouflage(camo) };
}
for (const uri of images)
  assert(/^textures\/[a-f0-9]+\.webp$/.test(uri) && existsSync(join(root, 'exterior', uri)), uri);
assert.equal(Object.keys(result).length + Object.keys(pinned).length, Object.keys(index).length);
writeFileSync('src/paint/catalogue.json', JSON.stringify(result) + '\n');
console.log(targets.length, 'vehicles,', images.size, 'images');
