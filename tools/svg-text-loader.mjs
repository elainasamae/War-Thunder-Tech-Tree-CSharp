// Node module hooks for tests and local scripts: `.svg` imports become the file's text, as the
// server bundle's esbuild text loader does (tools/build-self-host.mjs).
//   node --import ./tools/svg-text-loader.mjs …
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { isMainThread } from 'node:worker_threads';

export async function load(url, context, next) {
  if (url.endsWith('.svg'))
    return { format: 'module', shortCircuit: true, source: `export default ${JSON.stringify(readFileSync(new URL(url), 'utf8'))};` };
  if (url.endsWith('.png'))
    return { format: 'module', shortCircuit: true, source: `export default "data:image/png;base64,${readFileSync(new URL(url)).toString('base64')}";` };
  return next(url, context);
}
// Imported with --import on the main thread: register this file as the hook module (the hooks
// then load it again on their own thread, where nothing is registered).
if (isMainThread) register(import.meta.url, import.meta.url);
