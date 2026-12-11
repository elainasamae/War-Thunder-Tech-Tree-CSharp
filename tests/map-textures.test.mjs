import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeBlocks, readTexturePack } from '../tools/map-textures.mjs';
test('BC1 decodes RGB565, transparency and clipped small mip edges', () => {
  const red = Buffer.alloc(8); red.writeUInt16LE(0xf800); red.writeUInt16LE(0x07e0, 2);
  assert.deepEqual([...decodeBlocks(red, 1, 1, 'DXT1')], [255, 0, 0, 255]);
  const transparent = Buffer.alloc(8); transparent.writeUInt32LE(0xffffffff, 4);
  assert.deepEqual([...decodeBlocks(transparent, 1, 1, 'DXT1')], [0, 0, 0, 0]);
  assert.throws(() => decodeBlocks(Buffer.alloc(7), 4, 4, 'DXT1'), /Truncated/);
});
test('BC3 uses separate alpha palette and always four color selectors', () => {
  const bytes = Buffer.alloc(16); bytes[0] = 255; bytes[1] = 0;
  bytes.writeUInt16LE(0, 8); bytes.writeUInt16LE(0xffff, 10); bytes.writeUInt32LE(0xffffffff, 12);
  assert.deepEqual([...decodeBlocks(bytes, 1, 1, 'DXT5')], [170, 170, 170, 255]);
  bytes[2] = 1; assert.equal(decodeBlocks(bytes, 1, 1, 'DXT5')[3], 0);
});
test('malformed packs fail before out-of-directory access', () => {
  assert.throws(() => readTexturePack(Buffer.alloc(64)), /Invalid map/);
  const bytes = Buffer.alloc(64); bytes.write('DxP2'); bytes.writeUInt32LE(0xffffffff, 8);
  assert.throws(() => readTexturePack(bytes), /Invalid texture directory/);
});
