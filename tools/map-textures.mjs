import { createHash } from 'node:crypto';
import { decompress } from './oodle.mjs';
export const hash = value => createHash('sha256').update(value).digest('hex');
const check = (ok, message) => { if (!ok) throw Error(message); };
export function readTexturePack(pack, origin = '') {
  check(pack.length >= 64 && pack.toString('latin1', 0, 4) === 'DxP2', 'Invalid map texture pack');
  const count = pack.readUInt32LE(8), names = pack.readUInt32LE(16) + 16, headers = pack.readUInt32LE(32) + 16, records = pack.readUInt32LE(48) + 16;
  check(count > 0 && count < 100000 && names + count * 8 <= pack.length && headers + count * 32 <= pack.length && records + count * 24 <= pack.length, 'Invalid texture directory');
  const textures = new Map();
  for (let i = 0; i < count; i++) {
    const at = Number(pack.readBigUInt64LE(names + i * 8)) + 16;
    check(Number.isSafeInteger(at) && at >= 0 && at < pack.length, 'Invalid texture name');
    const end = pack.indexOf(0, at); check(end >= at && end - at < 1024, 'Unterminated texture name');
    const name = pack.toString('latin1', at, end).split('*')[0], header = headers + i * 32;
    const texture = { name, fmt: pack.toString('latin1', header + 4, header + 8), flags: pack.readUInt32LE(header + 8), w: pack.readUInt16LE(header + 12), h: pack.readUInt16LE(header + 14), size: pack.readUInt32LE(header + 24), offset: pack.readUInt32LE(records + i * 24 + 12), packed: pack.readUInt32LE(records + i * 24 + 16), origin };
    check(texture.offset + texture.packed <= pack.length, 'Texture outside pack: ' + name);
    texture.bytes = pack.subarray(texture.offset, texture.offset + texture.packed);
    texture.digest = hash(Buffer.concat([pack.subarray(header, header + 32), texture.bytes])); textures.set(name, texture);
  }
  return textures;
}
// BC1/BC3 top mip. Later patch-pack texture entries replace base-pack entries.
export function decodeBlocks(raw, w, h, format) {
  check(['DXT1', 'DXT5'].includes(format), 'Unsupported map texture: ' + format);
  check(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0 && w <= 16384 && h <= 16384, 'Invalid map dimensions');
  const stride = format === 'DXT5' ? 16 : 8;
  check(raw.length >= Math.ceil(w / 4) * Math.ceil(h / 4) * stride, 'Truncated map pixels');
  const out = new Uint8ClampedArray(w * h * 4), rgb = c => [((c >> 11) & 31) * 255 / 31, ((c >> 5) & 63) * 255 / 63, (c & 31) * 255 / 31];
  let p = 0;
  for (let by = 0; by < Math.ceil(h / 4); by++) for (let bx = 0; bx < Math.ceil(w / 4); bx++, p += stride) {
    const cp = p + (stride === 16 ? 8 : 0), c0 = raw.readUInt16LE(cp), c1 = raw.readUInt16LE(cp + 2), bits = raw.readUInt32LE(cp + 4), a = rgb(c0), b = rgb(c1), four = stride === 16 || c0 > c1;
    const palette = four ? [a, b, a.map((v, i) => (2 * v + b[i]) / 3), a.map((v, i) => (v + 2 * b[i]) / 3)] : [a, b, a.map((v, i) => (v + b[i]) / 2), [0, 0, 0]];
    let alpha, alphaBits = 0n;
    if (stride === 16) {
      const a0 = raw[p], a1 = raw[p + 1]; alpha = [a0, a1];
      if (a0 > a1) for (let k = 1; k <= 6; k++) alpha.push(((7 - k) * a0 + k * a1) / 7);
      else { for (let k = 1; k <= 4; k++) alpha.push(((5 - k) * a0 + k * a1) / 5); alpha.push(0, 255); }
      for (let k = 0; k < 6; k++) alphaBits |= BigInt(raw[p + 2 + k]) << BigInt(k * 8);
    }
    for (let i = 0; i < 16; i++) {
      const x = bx * 4 + (i & 3), y = by * 4 + (i >> 2); if (x >= w || y >= h) continue;
      const index = (bits >>> (2 * i)) & 3, color = palette[index], o = (y * w + x) * 4;
      out[o] = color[0]; out[o + 1] = color[1]; out[o + 2] = color[2]; out[o + 3] = alpha ? alpha[Number((alphaBits >> BigInt(i * 3)) & 7n)] : (!four && index === 3 ? 0 : 255);
    }
  }
  return out;
}
export function texturePixels(texture) {
  const top = Math.ceil(texture.w / 4) * Math.ceil(texture.h / 4) * (texture.fmt === 'DXT5' ? 16 : 8);
  let raw = Buffer.from(decompress(texture.bytes, texture.size));
  check(raw.length === texture.size && raw.length >= top, 'Incorrect decoded map length: ' + texture.name);
  if (texture.flags & 0x40000) raw = raw.subarray(raw.length - top);
  return decodeBlocks(raw, texture.w, texture.h, texture.fmt);
}
