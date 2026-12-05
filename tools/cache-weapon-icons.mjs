import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Run explicitly when the source dataset changes. Builds remain fully offline.
const source = JSON.parse(await readFile('Data/aircraft-loadouts.json', 'utf8'));
const urls = [...new Set(Object.values(source.vehicles).flatMap((vehicle) =>
  (vehicle.weapons ?? []).map((weapon) => weapon.icon_url).filter((url) =>
    typeof url === 'string' && url.startsWith('https://static.encyclopedia.warthunder.com/gui_skin/'))))];
const directory = resolve('Data/weapon-icons/cache');
await mkdir(directory, { recursive: true });
let existing = {};
try { existing = JSON.parse(await readFile(`${directory}/index.json`, 'utf8')).icons; } catch {}
const icons = {};
const failed = [];
let position = 0;
function validPng(bytes) {
  return bytes.length > 8 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
}
async function download(url) {
  if (existing[url]) {
    try {
      if (validPng(await readFile(resolve('Data', `.${existing[url]}`)))) {
        icons[url] = existing[url];
        return;
      }
    } catch {}
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!validPng(bytes)) throw new Error('Not a PNG');
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
      const name = new URL(url).pathname.split('/').pop();
      const file = `${hash}-${name}`;
      await writeFile(`${directory}/${file}`, bytes);
      icons[url] = `/weapon-icons/cache/${file}`;
      return;
    } catch (error) {
      if (attempt === 2) failed.push({ url, error: error.message });
    }
  }
}
await Promise.all(Array.from({ length: 8 }, async () => {
  while (position < urls.length) await download(urls[position++]);
}));
await writeFile(`${directory}/index.json`, JSON.stringify({ icons: Object.fromEntries(Object.entries(icons).sort()) }));
console.log(JSON.stringify({ total: urls.length, cached: Object.keys(icons).length, failed }));
if (failed.length) process.exitCode = 1;
