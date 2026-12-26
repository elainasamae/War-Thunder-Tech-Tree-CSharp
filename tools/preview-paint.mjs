import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { paintPage } from './paint-shell.mjs';

const html = await paintPage(await readFile('pages/paint/index.html', 'utf8'), {
  script: '/paint/editor.js',
  style: '/paint/style.css',
});
const armor = JSON.parse(await readFile('src/paint/armor.json', 'utf8'));
const models = new Set(
  Object.values({ ...JSON.parse(await readFile('src/paint/vehicles.json', 'utf8')), ...armor }).map(
    (v) => '/shot/exterior/' + v.file,
  ),
);
const extra = new Set(
  Object.values(JSON.parse(await readFile('src/paint/catalogue.json', 'utf8'))).map(
    (v) => '/shot/exterior/' + v.file,
  ),
);
const shell = new Map();
const port = Number(process.env.PAINT_PORT) || 5192;
const depot = process.env.WT_EXTERIOR_ROOT ?? 'E:/wt-exteriors-all/exterior',
  hangar = process.env.WT_AIRCRAFT_ROOT ?? 'E:/wt-paint-air/work/ready';
const { outputFiles } = await build({
  entryPoints: { editor: 'src/paint/main.ts', style: 'src/paint/paint.css' },
  outdir: 'paint',
  bundle: true,
  format: 'esm',
  loader: { '.svg': 'dataurl' },
  write: false,
});
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  function send(mime, data) {
    res.setHeader('Content-Type', mime);
    res.end(data);
  }
  if (path === '/' || path === '/paint/') return send('text/html; charset=utf-8', html);
  const built = outputFiles.find((file) => file.path.replaceAll('\\', '/').endsWith(path));
  if (built && path.startsWith('/paint/'))
    return send(path.endsWith('.css') ? 'text/css' : 'text/javascript', built.contents);
  // The files of the live site for the shell around the workshop.
  if (/^\/(?:assets|fonts)\//.test(path)) {
    // Kept: a page waits for its styles, and now and then an answer hangs.
    for (let n = 0; n < 3 && !shell.has(path); n++) {
      const file = await fetch('https://wtwiki.pw' + path, { signal: AbortSignal.timeout(5000) })
        .then(
          async (r) => r.ok && [r.headers.get('content-type'), Buffer.from(await r.arrayBuffer())],
        )
        .catch(() => (console.error('No answer for ' + path), null));
      if (file) shell.set(path, file);
    }
    if (shell.has(path)) return send(...shell.get(path));
  }
  if (/^\/shot\/aircraft\/(?:textures\/[a-f0-9]+\.webp|[\w.-]+\.glb)$/.test(path)) {
    const file = await readFile(hangar + path.slice('/shot/aircraft'.length)).catch(() => null);
    if (file) return send(path.endsWith('.glb') ? 'model/gltf-binary' : 'image/webp', file);
  }
  if (
    path === '/favicon.svg' ||
    models.has(path) ||
    extra.has(path) ||
    /^\/shot\/exterior\/textures\/[a-f0-9]+\.webp$/.test(path)
  ) {
    try {
      return send(
        path.endsWith('.svg')
          ? 'image/svg+xml'
          : path.endsWith('.glb')
            ? 'model/gltf-binary'
            : 'image/webp',
        await readFile('Data' + path).catch((err) => {
          if (!path.startsWith('/shot/exterior/')) throw err;
          return readFile(depot + path.slice('/shot/exterior'.length));
        }),
      );
    } catch {
      /* missing model or texture */
    }
  }
  res.writeHead(404).end();
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/paint/`));
