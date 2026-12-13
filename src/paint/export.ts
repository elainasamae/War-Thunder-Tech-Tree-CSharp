import { imagePixels, type PaintModel, type PaintLayer } from './scene';
import { rasterTriangle } from './raster';
import { readZip, writeZip, type ZipEntry } from './zip';

export interface SkinInfo {
  vehicle: string;
  kind: 'ground' | 'aviation' | 'helicopter';
  name: string;
  /** Camouflage tile name, '' for the vehicle's default, null for none. */
  camouflage: string | null;
}

export interface SkinManifest extends SkinInfo {
  format: 'wtwiki-skin';
  version: 1;
  created: string;
  layers: { paint: string; texture?: string; source: string; width: number; height: number }[];
}

const toLinear = new Float32Array(256).map((_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

function toSrgb(value: number) {
  const c = Math.min(1, Math.max(0, value));
  return Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255);
}

function hasPaint(layer: PaintLayer) {
  for (let o = 3; o < layer.data.length; o += 4) if (layer.data[o]) return true;
  return false;
}

/** The colour texture with the camouflage and paint baked in, as the 3D view shows it. */
type Pixels = { width: number; height: number; data: Uint8ClampedArray };
const tilePixels = new WeakMap<object, Pixels | null>();

function readTile(texture: { image: unknown } | null | undefined): Pixels | undefined {
  const image = texture?.image as (CanvasImageSource & { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number }) | undefined;
  if (!image) return undefined;
  if (!tilePixels.has(image)) {
    const width = image.naturalWidth || image.width || 0, height = image.naturalHeight || image.height || 0;
    tilePixels.set(image, width && height ? { width, height, data: imagePixels(image, width, height) } : null);
  }
  return tilePixels.get(image) ?? undefined;
}

export function bakeLayer(model: PaintModel, index: number) {
  const layer = model.layers[index], { width, height } = layer;
  const source = document.createElement('canvas');
  source.width = layer.base.width;
  source.height = layer.base.height;
  source.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(layer.base.data), layer.base.width, layer.base.height), 0, 0);
  const base = imagePixels(source, width, height);
  const pixels = width * height;
  const colour = new Float32Array(pixels * 3), coverage = new Float32Array(pixels);
  for (let i = 0; i < pixels; i++) for (let c = 0; c < 3; c++) colour[i * 3 + c] = toLinear[base[i * 4 + c]];
  const camo = model.camouflage, neutral = [camo.neutral.r, camo.neutral.g, camo.neutral.b];
  const set = model.painter.triangles, masked = model.painter.maskedParts;
  if (masked.size) {
    for (let t = 0; t < set.count; t++) {
      if (set.layer[t] !== index || !masked.has(set.part[t])) continue;
      let wx = Math.abs(set.normals[t * 3]) ** 6, wy = Math.abs(set.normals[t * 3 + 1]) ** 6, wz = Math.abs(set.normals[t * 3 + 2]) ** 6;
      const sum = Math.max(wx + wy + wz, 1e-5);
      wx /= sum; wy /= sum; wz /= sum;
      const tile = readTile(camo.parts.get(set.part[t])?.value);
      rasterTriangle(set, t, width, height, undefined, (pixel, x, y, z) => {
        const cover = Math.min(1, Math.max(0, (base[pixel * 4 + 3] - 128) / 127));
        coverage[pixel] = cover;
        if (!tile || !camo.enabled || !cover) return;
        const sample = (u: number, v: number, c: number) => {
          const tx = ((Math.floor(u * tile.width) % tile.width) + tile.width) % tile.width;
          const ty = ((Math.floor(v * tile.height) % tile.height) + tile.height) % tile.height;
          return toLinear[tile.data[(ty * tile.width + tx) * 4 + c]];
        };
        const k = camo.repeatsPerMeter, px = x * k, py = y * k, pz = z * k;
        for (let c = 0; c < 3; c++) {
          const tint = sample(pz, py, c) * wx + sample(px, pz, c) * wy + sample(px, py, c) * wz;
          const original = toLinear[base[pixel * 4 + c]];
          colour[pixel * 3 + c] = original * (1 + (tint / neutral[c] - 1) * cover);
        }
      }, 0.75);
    }
  }
  const out = new Uint8ClampedArray(pixels * 4);
  for (let i = 0; i < pixels; i++) {
    const a = layer.data[i * 4 + 3] / 255, cover = coverage[i];
    for (let c = 0; c < 3; c++) {
      const shade = 1 + (toLinear[base[i * 4 + c]] / neutral[c] - 1) * cover;
      const paint = toLinear[layer.data[i * 4 + c]] * shade;
      out[i * 4 + c] = toSrgb(colour[i * 3 + c] * (1 - a) + paint * a);
    }
    out[i * 4 + 3] = 255;
  }
  return out;
}

async function png(width: number, height: number, data: Uint8ClampedArray | Uint8Array) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw Error('PNG encoding failed');
  return new Uint8Array(await blob.arrayBuffer());
}

async function dataUrlBytes(url: string) {
  return new Uint8Array(await (await fetch(url)).arrayBuffer());
}

const stem = (file: string) => file.replace(/\.[a-z0-9]+$/i, '');

const README = `WTWIKI 涂装包

paint/      你画的涂装层（透明 PNG），与 textures/ 同名的贴图一一对应。
textures/   合成好的整张颜色贴图：原贴图 + 迷彩 + 你画的涂装，可在其他软件里继续编辑。
preview.png 导出时的 3D 视图截图。
skin.json   载具、迷彩和图层信息。在 wtwiki.pw/models/paint/ 点「打开涂装包」可以继续编辑。

贴图文件名是网站对游戏贴图的编号，不是游戏里的原始文件名，因此不能直接放进游戏的 UserSkins 文件夹使用。
`;

/** Builds the downloadable skin package. `progress` gets a value from 0 to 1. */
export async function exportSkin(model: PaintModel, info: SkinInfo, preview: string, progress: (value: number) => void = () => {}) {
  const entries: ZipEntry[] = [];
  const manifest: SkinManifest = { format: 'wtwiki-skin', version: 1, created: new Date().toISOString(), ...info, layers: [] };
  const bakeCamouflage = info.camouflage !== '' && model.hasCamouflage;
  for (const [index, layer] of model.layers.entries()) {
    progress(index / model.layers.length);
    await new Promise(resolve => setTimeout(resolve));
    const painted = hasPaint(layer);
    if (!painted && !(bakeCamouflage && layer.mask)) continue;
    const name = stem(layer.source);
    const entry: SkinManifest['layers'][number] = { paint: `paint/${name}.png`, source: layer.source, width: layer.width, height: layer.height };
    entries.push({ name: entry.paint, data: await png(layer.width, layer.height, layer.data) });
    entry.texture = `textures/${name}.png`;
    entries.push({ name: entry.texture, data: await png(layer.width, layer.height, bakeLayer(model, index)) });
    manifest.layers.push(entry);
  }
  entries.unshift(
    { name: 'skin.json', data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)) },
    { name: 'README.txt', data: new TextEncoder().encode(README) },
    { name: 'preview.png', data: await dataUrlBytes(preview) },
  );
  progress(1);
  return new Blob([writeZip(entries) as BlobPart], { type: 'application/zip' });
}

/** Reads a skin package written by exportSkin. */
export async function readSkin(file: Blob) {
  // The page shows these messages: any damaged or foreign file reads as "not a skin package".
  const notSkin = () => Error('不是 WTWIKI 涂装包');
  let entries: Awaited<ReturnType<typeof readZip>>;
  try { entries = await readZip(new Uint8Array(await file.arrayBuffer())); } catch { throw notSkin(); }
  const find = (name: string) => entries.find(entry => entry.name === name);
  const manifestEntry = find('skin.json');
  if (!manifestEntry) throw notSkin();
  let manifest: SkinManifest;
  try { manifest = JSON.parse(new TextDecoder().decode(manifestEntry.data)) as SkinManifest; } catch { throw notSkin(); }
  if (manifest?.format !== 'wtwiki-skin' || !Array.isArray(manifest.layers)) throw notSkin();
  return { manifest, file: (name: string) => find(name)?.data };
}

/** Puts a package's paint layers into the loaded model. Returns how many layers matched. */
export async function applySkin(model: PaintModel, skin: Awaited<ReturnType<typeof readSkin>>) {
  let applied = 0;
  for (const entry of skin.manifest.layers) {
    const index = model.layers.findIndex(layer => layer.source === entry.source);
    const data = skin.file(entry.paint);
    if (index < 0 || !data) continue;
    const layer = model.layers[index];
    const bitmap = await createImageBitmap(new Blob([data as BlobPart], { type: 'image/png' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    try {
      model.painter.replace(index, new Uint8Array(imagePixels(bitmap, layer.width, layer.height).buffer));
    } finally {
      bitmap.close();
    }
    applied++;
  }
  return applied;
}
