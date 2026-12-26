import { zipSync, strToU8, type Zippable } from 'fflate';

import { fleet as vehicles } from './fleet';
import type { Layer } from './brush';
import type { Picture } from './camo';
import { WHOLE } from './whole';
export type Part = string;

// Uncompressed true-colour TGA, bottom-left origin, 8 bits of coverage.
export function tga({ width, height, data }: Layer) {
  const bytes = new Uint8Array(18 + data.length);
  bytes[2] = 2;
  const header = new DataView(bytes.buffer);
  header.setUint16(12, width, true);
  header.setUint16(14, height, true);
  bytes[16] = 32;
  bytes[17] = 8;
  let out = 18;
  for (let y = height - 1; y >= 0; y--) {
    for (let i = y * width * 4; i < (y + 1) * width * 4; i += 4) {
      bytes[out++] = data[i + 2];
      bytes[out++] = data[i + 1];
      bytes[out++] = data[i];
      bytes[out++] = data[i + 3];
    }
  }
  return bytes;
}

export const inked = ({ data }: Layer) => {
  for (let i = 3; i < data.length; i += 4) if (data[i]) return true;
  return false;
};
/** The alpha of the game's own camouflage textures lies around this. */
const SHEEN = 160;
/**
 * The camouflage of the whole vehicle with the paint on it. The game lays a camouflage twice over the vehicle at 100 % and
 * once at 200 %, about the middle of the picture; the standard pattern therefore stands in it twice each way, which keeps
 * its usual size.
 */
export function wholeCamouflage(paint: Layer, pattern: Pattern): Layer {
  const { width } = paint;
  let data: Layer['data'];
  if ('data' in pattern) data = pattern.data.slice();
  else {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = width;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    // At 100 % the pattern's corner lies half a picture before the vehicle's, here a quarter.
    for (const x of [-1, 1, 3])
      for (const y of [-1, 1, 3])
        ctx.drawImage(pattern, (x * width) / 4, (y * width) / 4, width / 2, width / 2);
    data = ctx.getImageData(0, 0, width, width).data;
  }
  for (let i = 0; i < data.length; i += 4) {
    const a = paint.data[i + 3] / 255;
    if (a) for (let k = i; k < i + 3; k++) data[k] = data[k] * (1 - a) + paint.data[k] * a;
    data[i + 3] = SHEEN;
  }
  return { width, height: width, data };
}

/** The camouflage textures of a vehicle that the layer over the whole vehicle replaces, by name. */
export type Patterns = Map<string, Pattern>;
/** A tile of the game, or a finished picture of all of it in the size of the paint (camo.ts). */
export type Pattern = CanvasImageSource | Picture;

/** Whether the skin needs its camouflage laid once over the vehicle (whole.ts). */
export const isWhole = (layers: Map<Part, Layer>) => layers.has(WHOLE) && inked(layers.get(WHOLE)!);

export function skinZip(
  layers: Map<Part, Layer>,
  id: string,
  patterns: Patterns = new Map(),
  /** The parts' textures have the camouflage in them as it lies at 100 % (sheer.ts). */
  sheer = false,
  /** The patterns are not the vehicle's own ones: they go into the skin whatever is painted on them. */
  recoloured = false,
  /** Files that lie beside the skin's own; the game reads nothing but what the .blk names. */
  more: Zippable = {},
) {
  const files: Record<string, Uint8Array> = {},
    { folder } = vehicles[id];
  let config = 'name:t="user"\r\n';
  const whole = isWhole(layers) || recoloured;
  if (whole) {
    config += 'scale:r=2.0\r\nrotation:r=0.0\r\n';
    for (const [name, pattern] of patterns) {
      files[name + '.tga'] = tga(wholeCamouflage(layers.get(WHOLE)!, pattern));
      config += [
        '',
        'replace_tex{',
        '  from:t="' + name + '*"',
        '  to:t="' + name + '.tga"',
        '}',
        '',
      ].join('\r\n');
    }
    files['使用说明.txt'] = strToU8(
      '\ufeff' +
        [
          '这套涂装的部分图案画在覆盖全车的迷彩上。',
          '请在游戏的自定义外观里选中它，并确认“涂装大小”为 200%、“涂装旋转”为 0。',
          '数值不对时，图案会错位或重复出现。',
        ].join('\r\n'),
    );
  }
  if (sheer && !whole) config += 'scale:r=1.0\r\nrotation:r=0.0\r\n';
  for (const [part, image] of layers) {
    if (part === WHOLE || !inked(image)) continue;
    const name = part;
    files[name + '.tga'] = tga(image);
    config += [
      '',
      'set_tex{',
      '  from:t="' + name + '_c*"',
      '  to:t="' + name + '.tga"',
      '  param:t="camo_skin_tex"',
      '}',
      '',
    ].join('\r\n');
  }
  if (!Object.keys(files).length) throw Error('请先在可绘制区域添加图案。');
  files[id + '.blk'] = strToU8(config);
  return zipSync({ [folder]: { ...files, ...more } }, { level: 3 });
}
