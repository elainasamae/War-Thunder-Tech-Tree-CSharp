import { readFile, writeFile } from 'node:fs/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

// Bake a texture-free first frame from the same cosmetic GLBs as the garage.
const directory = 'Data/shot/exterior/loaded/';
const catalogue = JSON.parse(await readFile(directory + 'index.json', 'utf8'));
await MeshoptSimplifier.ready;

async function preview(file) {
  const glb = await readFile(directory + file);
  const jsonEnd = 20 + glb.readUInt32LE(12);
  const doc = JSON.parse(glb.toString('utf8', 20, jsonEnd));
  const binary = glb.subarray(jsonEnd + 8);
  // The mounted display exporter writes one identity node with indexed primitives.
  if (doc.nodes.length !== 1 || Object.keys(doc.nodes[0]).some(k => !['name', 'mesh'].includes(k))) {
    throw Error('Unsupported display transform: ' + file);
  }
  function view(index) {
    const v = doc.bufferViews[index];
    return binary.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
  }
  function attribute(index, type, component, width) {
    const a = doc.accessors[index];
    if (a.type !== type || a.componentType !== component || doc.bufferViews[a.bufferView].byteStride) throw Error(file);
    const data = view(a.bufferView);
    const ArrayType = component === 5125 ? Uint32Array : Float32Array;
    return new ArrayType(data.buffer, data.byteOffset + (a.byteOffset ?? 0), a.count * width);
  }
  const maps = new Map();
  async function texturePixels(index) {
    if (!maps.has(index)) {
      const src = doc.textures[index].extensions.EXT_texture_webp.source;
      const img = await loadImage(view(doc.images[src].bufferView));
      const ctx = createCanvas(img.width, img.height).getContext('2d');
      ctx.drawImage(img, 0, 0);
      maps.set(index, ctx.getImageData(0, 0, img.width, img.height));
    }
    return maps.get(index);
  }
  const positions = [], colors = [], indices = [];
  for (const primitive of doc.meshes[doc.nodes[0].mesh].primitives) {
    const offset = positions.length / 3;
    const pos = attribute(primitive.attributes.POSITION, 'VEC3', 5126, 3);
    const uv = attribute(primitive.attributes.TEXCOORD_0, 'VEC2', 5126, 2);
    const pbr = doc.materials[primitive.material].pbrMetallicRoughness;
    const map = pbr.baseColorTexture && await texturePixels(pbr.baseColorTexture.index);
    for (const coordinate of pos) positions.push(coordinate);
    for (let i = 0; i < uv.length; i += 2) {
      const u = uv[i] - Math.floor(uv[i]), v = uv[i + 1] - Math.floor(uv[i + 1]);
      const pixel = map && 4 * (Math.floor(v * map.height) * map.width + Math.floor(u * map.width));
      for (let c = 0; c < 3; ++c) colors.push(map ? map.data[pixel + c] : 200);
    }
    for (const i of attribute(primitive.indices, 'SCALAR', 5125, 1)) indices.push(i + offset);
  }
  // Normalize each axis for simplification so narrow silhouettes keep their cross section.
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  positions.forEach((v, i) => { const c = i % 3; low[c] = Math.min(low[c], v); high[c] = Math.max(high[c], v); });
  const normalized = Float32Array.from(positions, (v, i) => (v - low[i % 3]) / (high[i % 3] - low[i % 3] || 1));
  const [triangles] = MeshoptSimplifier.simplifySloppy(Uint32Array.from(indices), normalized, 3, null, Math.min(indices.length, 720), 1);
  if (!triangles.length) throw Error('Empty preview: ' + file);
  const order = [...new Set(triangles)];
  const compact = new Map(order.map((index, slot) => [index, slot]));
  const min = [0, 1, 2].map(c => Math.min(...order.map(i => positions[i * 3 + c])));
  const span = min.map((v, c) => Math.max(...order.map(i => positions[i * 3 + c])) - v);
  const bytes = Buffer.alloc(order.length * 6);
  for (const [slot, index] of order.entries()) {
    for (let c = 0; c < 3; ++c) {
      bytes[slot * 6 + c] = Math.round(255 * (positions[index * 3 + c] - min[c]) / (span[c] || 1));
      bytes[slot * 6 + 3 + c] = colors[index * 3 + c];
    }
  }
  const faces = Buffer.alloc(triangles.length * 2);
  triangles.forEach((i, n) => faces.writeUInt16LE(compact.get(i), n * 2));
  return { min, span, vertices: bytes.toString('base64'), faces: faces.toString('base64') };
}

const previews = {};
for (const file of [...new Set(Object.values(catalogue).flatMap(Object.keys))].sort()) previews[file] = await preview(file);
await writeFile(directory + 'previews.json', JSON.stringify(previews) + '\n');
