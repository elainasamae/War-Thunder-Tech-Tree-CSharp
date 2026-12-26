// Standalone static deployment. Pin the four preview models and their WebP dependencies
// together so future changes to the main model catalogue cannot break UV bindings.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { paintPage } from './paint-shell.mjs';
const out = process.argv[2];
assert(out, 'Supply an empty staging directory');
const root = join(out, 'paint');
await mkdir(out, { recursive: true });
await mkdir(root);
await mkdir(join(root, 'models', 'textures'), { recursive: true });
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));
const configs = await json('src/paint/vehicles.json'),
  armor = await json('src/paint/armor.json');
const catalogue = await json('Data/shot/exterior/index.json');
const files = new Set();
for (const [id, base] of Object.entries(configs)) {
  assert.equal(base.file, catalogue[id]);
  if (armor[id]) assert.equal(armor[id].source, base.file);
  const file = armor[id]?.file ?? base.file;
  const b = await readFile(join('Data/shot/exterior', file));
  const gltf = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  for (const { uri } of gltf.images) {
    assert(/^textures\/[a-f0-9]+\.webp$/.test(uri));
    files.add(uri);
  }
  files.add(file);
}
for (const file of files)
  await copyFile(join('Data/shot/exterior', file), join(root, 'models', file));
const { metafile } = await build({
  entryPoints: { editor: 'src/paint/main.ts', style: 'src/paint/paint.css' },
  outdir: root,
  entryNames: '[name]-[hash]',
  loader: { '.svg': 'dataurl' },
  metafile: true,
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  define: { 'import.meta.env': JSON.stringify({ VITE_PAINT_MODELS: '/paint/models/' }) },
});
const outputs = Object.keys(metafile.outputs);
const [script, style] = ['.js', '.css'].map(
  (end) =>
    '/paint/' +
    outputs
      .find((file) => file.endsWith(end))
      .split('/')
      .at(-1),
);
const html = await paintPage(await readFile('pages/paint/index.html', 'utf8'), { script, style });
await writeFile(join(root, 'index.html'), html);
// The page itself has no .gz: nginx puts the assistant into it (wt-chat-map.conf), which a finished .gz would skip.
for (const path of outputs)
  await writeFile(path + '.gz', gzipSync(await readFile(path), { level: 9 }));
console.log(script, style, files.size);
