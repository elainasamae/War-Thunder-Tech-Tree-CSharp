import { build } from 'esbuild';
await build({
  entryPoints: ['src/self-host/server.ts'],
  outfile: 'artifacts/self-host/server.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  // @napi-rs/canvas is a native module installed next to the server (tree images, /api/tree/image).
  external: ['mysql2/promise', '@napi-rs/canvas'],
  // Nation flags are bundled as SVG text.
  loader: { '.svg': 'text' },
});
// The replay download server (its own machine, see src/self-host/replay-worker.ts).
await build({
  entryPoints: ['src/self-host/replay-worker.ts'],
  outfile: 'artifacts/self-host/replay-worker.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
});
