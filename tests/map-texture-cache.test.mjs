import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pruneMapTextureCache } from '../tools/sync-map-texture-pack.mjs';

test('map cache retains the generated and live sources, and never touches unknown files or directories', async () => {
  const tempRoot = await fs.realpath(os.tmpdir());
  const root = await fs.mkdtemp(path.join(tempRoot, 'wt-map-cache-'));
  const source = (version, character) => ({ version, packs: [{ sha1: character.repeat(40) }] });
  const current = source('2.61.0.17', 'a'), previous = source('2.61.0.11', 'b');
  const keep = ['a'.repeat(40) + '.dxp.bin', 'b'.repeat(40) + '.dxp.bin', 'warthunder-2.61.0.17.yup', 'warthunder-2.61.0.11.yup', 'current.json', 'notes.txt', 'download.part'];
  const obsolete = ['c'.repeat(40) + '.dxp.bin', 'warthunder-2.59.0.46.yup'];
  try {
    for (const name of [...keep, ...obsolete]) await fs.writeFile(path.join(root, name), name);
    const directory = 'd'.repeat(40) + '.dxp.bin'; await fs.mkdir(path.join(root, directory));
    await assert.rejects(pruneMapTextureCache({ cacheDir: root, current: source('2.61.0.17', '../') }), /Invalid retained/);
    assert.deepEqual((await fs.readdir(root)).sort(), [...keep, ...obsolete, directory].sort());
    const result = await pruneMapTextureCache({ cacheDir: root, current, previous });
    assert.deepEqual(result.removed.map(v => v.name).sort(), obsolete.sort());
    assert.deepEqual((await fs.readdir(root)).sort(), [...keep, directory].sort());
    assert.deepEqual((await pruneMapTextureCache({ cacheDir: root, current, previous })).removed, []);
  } finally {
    // This exact mkdtemp-owned test folder is the only recursive cleanup target.
    assert.equal(await fs.realpath(root), root); assert.ok(root.startsWith(path.join(tempRoot, 'wt-map-cache-')));
    await fs.rm(root, { recursive: true, force: true });
  }
});
