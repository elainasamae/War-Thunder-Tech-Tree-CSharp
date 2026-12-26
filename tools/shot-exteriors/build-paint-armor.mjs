// node tools/shot-exteriors/build-paint-armor.mjs <exteriors folder> <nodes-only stage> <units_modifications.csv>
// The models of the paint workshop for vehicles whose modifications change their looks: the same meshes as pack_all.py
// packs, but every modification keeps its own pieces, so it can be fitted, removed and painted by itself.
// The stage holds a job.json with the "packs" of pack_all.py's own; exteriors.rs --nodes-only fills it with node maps.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const [root, stage, language] = process.argv.slice(2);
const work = join(root, 'work'),
  out = join(root, 'exterior'),
  pack = join(root, 'bin/gltfpack.exe');
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const vehicles = { ...json('src/paint/catalogue.json'), ...json('src/paint/vehicles.json') };
/** The modifications' official Chinese names, without the marks for line breaks. */
const names = new Map(
  readFileSync(language, 'utf8')
    .split('\n')
    .map((line) => line.split(';').map((v) => v.trim().replace(/^"|"$/g, '')))
    .map((row, _, rows) => [
      row[0],
      row[rows[0].indexOf('<Chinese>')]?.replace(/[\u200b\u00a0]/g, (c) =>
        c === '\u00a0' ? ' ' : '',
      ),
    ]),
);
const list = (value) => [value ?? []].flat();
const hidden = (effects) =>
  list(effects?.hideNodes)
    .flatMap((v) => list(v.node))
    .filter(Boolean);
/** What each modification removes from the vehicle and what it adds to it. */
function refitsOf(unit) {
  return Object.entries(unit.modifications ?? {}).flatMap(([id, data]) => {
    // Tracks take no paint, and the models hold only one set of them.
    if (!data || id.endsWith('_tank_tracks')) return [];
    let [removed, added] = [hidden(data.effects), hidden(data.disableModEffects)];
    // "effects" count while such a modification is not fitted.
    if (data.invertEnableLogic) [removed, added] = [added, removed];
    if (!removed.length && !added.length) return [];
    const both = new Set(removed.filter((node) => added.includes(node)));
    const only = (nodes) => new Set(nodes.filter((node) => !both.has(node)));
    return [{ id, removed: only(removed), added: only(added) }];
  });
}
/** How gltfpack keeps the texture coordinates; texcoord_flags in pack_all.py says why. */
function texcoordFlags(doc, binary) {
  let widest = 1,
    loose = false;
  doc.materials.forEach(({ extras, occlusionTexture }, material) => {
    if (!extras?.exteriorTileFile) return;
    const low = [Infinity, Infinity],
      high = [-Infinity, -Infinity];
    for (const p of doc.meshes.flatMap((m) => m.primitives)) {
      if (p.material !== material) continue;
      if (!occlusionTexture && 'TEXCOORD_1' in p.attributes) loose = true;
      for (const name of ['TEXCOORD_0', 'TEXCOORD_1']) {
        const accessor = doc.accessors[p.attributes[name]];
        if (!accessor) continue;
        const start =
          (doc.bufferViews[accessor.bufferView].byteOffset ?? 0) + (accessor.byteOffset ?? 0);
        for (let i = 0; i < accessor.count * 2; i++) {
          const value = binary.readFloatLE(start + i * 4);
          low[i % 2] = Math.min(low[i % 2], value);
          high[i % 2] = Math.max(high[i % 2], value);
        }
      }
    }
    widest = Math.max(widest, high[0] - low[0], high[1] - low[1]);
  });
  const bits = widest > 1.05 ? Math.min(16, 12 + Math.ceil(Math.log2(widest / 1.05))) : 12;
  return [...(bits > 12 ? ['-vt', String(bits)] : []), ...(loose ? ['-kv'] : [])];
}
async function build(id) {
  const unit = json(join(work, 'config/gamedata/units/tankmodels', id + '.blk.json'));
  let refits = refitsOf(unit);
  if (!refits.length) return;
  const { model } = units[id];
  const [nodes, parts] = json(join(stage, 'geometry', model, 'node-map.json'));
  const src = json(join(work, 'packtmp', 'work-' + id + '.gltf'));
  const primitives = src.meshes[0].primitives;
  assert.equal(parts.length, primitives.length, id);
  const there = new Set(parts.map(([node]) => nodes[node][0]));
  refits = refits.filter(({ removed, added }) => [...removed, ...added].some((n) => there.has(n)));
  if (!refits.length) return;
  assert(refits.length <= 3, id);
  /** A digit for each modification: 0 always there, 1 only without it, 2 only with it. */
  const groups = new Map();
  parts.forEach(([node, material, count, indices], i) => {
    const p = primitives[i];
    assert.equal(p.material, material, id);
    assert.equal(src.accessors[p.attributes.POSITION].count, count, id);
    assert.equal(src.accessors[p.indices].count, indices, id);
    const name = nodes[node][0];
    const group = refits.map((r) => (r.removed.has(name) ? 1 : r.added.has(name) ? 2 : 0)).join('');
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(p);
  });
  src.nodes = [];
  src.meshes = [];
  src.scenes[0].nodes = [];
  for (const [name, primitives] of groups) {
    const mesh = src.meshes.length;
    src.nodes.push({ mesh, name: 'paint_' + name, extras: { paintGroup: name } });
    src.scenes[0].nodes.push(mesh);
    src.meshes.push({ primitives });
  }
  const path = join(work, 'packtmp', 'paint-' + id);
  const flags = texcoordFlags(src, readFileSync(join(work, 'packtmp', src.buffers[0].uri)));
  writeFileSync(path + '.gltf', JSON.stringify(src));
  await promisify(execFile)(pack, [
    ...['-i', path + '.gltf', '-o', path + '.glb', '-cc', '-tr', '-ke', '-kn', '-km'],
    ...['-vp', '16', ...flags],
  ]);
  const b = readFileSync(path + '.glb'),
    end = 20 + b.readUInt32LE(12);
  const doc = JSON.parse(b.subarray(20, end));
  for (const group of groups.keys())
    assert(
      doc.nodes.some((n) => n.extras?.paintGroup === group),
      id,
    );
  const tiles = new Map();
  for (const m of doc.materials) {
    const tile = m.extras?.exteriorTileFile;
    if (!tile) continue;
    if (!tiles.has(tile)) {
      const source = doc.images.push({ uri: 'textures/' + tile }) - 1;
      tiles.set(tile, doc.textures.push({ extensions: { EXT_texture_webp: { source } } }) - 1);
    }
    m.extras = { exteriorPaintMask: true, exteriorPaintTexture: tiles.get(tile) };
  }
  doc.scenes[0].extras = {
    exteriorPaint: {
      texture: tiles.values().next().value,
      neutral: 0x61714e,
      repeatsPerMeter: 0.36,
    },
  };
  for (const im of doc.images) assert(existsSync(join(out, im.uri)), im.uri);
  const raw = Buffer.from(JSON.stringify(doc));
  const text = Buffer.concat([raw, Buffer.alloc((4 - (raw.length % 4)) % 4, 32)]);
  const data = Buffer.concat([b.subarray(0, 20), text, b.subarray(end)]);
  data.writeUInt32LE(data.length, 8);
  data.writeUInt32LE(text.length, 12);
  const file = `${model}-paint-${createHash('sha256').update(data).digest('hex').slice(0, 12)}.glb`;
  writeFileSync(join(out, file), data);
  return {
    source: vehicles[id].file,
    file,
    refits: refits.map((r) => {
      const name = names.get('modification/' + r.id);
      assert(name, r.id);
      return { id: r.id, name };
    }),
  };
}
const { units } = json(join(work, 'job.json'));
const waiting = Object.keys(vehicles),
  built = {};
let bytes = 0;
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let id; (id = waiting.shift());) {
      const variant = await build(id);
      if (!variant) continue;
      built[id] = variant;
      bytes += readFileSync(join(out, variant.file)).length;
    }
  }),
);
const sorted = Object.fromEntries(Object.entries(built).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync('src/paint/armor.json', JSON.stringify(sorted) + '\n');
console.log(Object.keys(sorted).length, 'vehicles,', (bytes / 1e6).toFixed(0), 'MB');
