import { createHash } from 'node:crypto';
import { appendFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, brotliDecompressSync, constants, gzip, gunzipSync } from 'node:zlib';

const [snapshot, output, ...requested] = process.argv.slice(2);
if (!snapshot || !output || !requested.length) {
  throw new Error('Usage: node pack-brotli.mjs SNAPSHOT OUTPUT --all | MODEL [MODEL...]');
}

const manifestText = await readFile(join(snapshot, 'manifest.json'), 'utf8');
const manifest = JSON.parse(manifestText);
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const all = requested.length === 1 && requested[0] === '--all';
const models = all ? Object.keys(manifest).filter((name) => name.endsWith('.glb')) : [...new Set(requested)];
const encodeBrotli = promisify(brotliCompress);
const encodeGzip = promisify(gzip);
const checkpoint = join(output, `${hash(manifestText)}.ndjson`);
const variants = {};
await mkdir(output, { recursive: true });

const previous = new Map();
if (all) {
  try {
    for (const line of (await readFile(checkpoint, 'utf8')).split('\n')) {
      if (!line) continue;
      const result = JSON.parse(line);
      previous.set(result.name, result);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

let complete = 0;
let eligible = 0;
let savedBytes = 0;
let next = 0;

async function pack(name) {
  if (!/^(?:[a-zA-Z0-9_.-]+\/)+[a-zA-Z0-9_.-]+-[a-f0-9]{12}\.glb$/.test(name) ||
      name.split('/').some((part) => part.startsWith('.')) ||
      !Object.hasOwn(manifest, name) || !Object.hasOwn(manifest, `${name}.gz`)) {
    throw new Error(`Model or gzip fallback is missing from the snapshot: ${name}`);
  }
  const originalPath = join(snapshot, 'shot', name);
  const originalDigest = manifest[name];
  const gzipBytes = (await stat(`${originalPath}.gz`)).size;

  if (all && Object.hasOwn(manifest, `${name}.br`)) {
    return { name, before: (await stat(`${originalPath}.br`)).size };
  }
  const original = await readFile(originalPath);
  if (hash(original) !== originalDigest) throw new Error(`Model checksum mismatch: ${name}`);
  const options = { maxOutputLength: original.length };
  const compress = (quality) => encodeBrotli(original, {
    params: { [constants.BROTLI_PARAM_QUALITY]: quality },
  });
  let suffix = 'br';
  let encoded = await compress(all ? 9 : 11);
  if (all && encoded.length >= gzipBytes) {
    suffix = 'gz';
    encoded = await encodeGzip(original, { level: 9 });
    if (encoded.length >= gzipBytes) {
      suffix = 'br';
      encoded = await compress(10);
    }
  }
  if (encoded.length >= gzipBytes) return { name, before: gzipBytes };
  const decoded = suffix === 'br' ? brotliDecompressSync(encoded, options) : gunzipSync(encoded, options);
  if (!decoded.equals(original)) throw new Error(`Compression round trip changed the model: ${name}`);
  const digest = hash(encoded);
  await writeFile(join(output, digest), encoded, { mode: 0o600 });
  return { name, before: gzipBytes, size: encoded.length, suffix, digest };
}

async function worker() {
  while (next < models.length) {
    const name = models[next++];
    const cached = previous.get(name);
    const result = cached ?? await pack(name);
    if (cached?.digest && hash(await readFile(join(output, cached.digest))) !== cached.digest) {
      throw new Error(`Checkpoint object checksum mismatch: ${name}`);
    }
    if (all && !cached) await appendFile(checkpoint, `${JSON.stringify(result)}\n`, { mode: 0o600 });
    if (result.digest) {
      variants[`${name}.${result.suffix}`] = result.digest;
      eligible++;
      savedBytes += result.before - result.size;
      if (!all) console.error(`${name} ${result.before} -> ${result.size} bytes`);
    }
    complete++;
    if (all && (complete % 50 === 0 || complete === models.length)) {
      console.error(`${complete}/${models.length} checked, ${eligible} smaller, ${savedBytes} bytes saved`);
    }
  }
}

await Promise.all(Array.from({ length: all ? 2 : 1 }, worker));
console.log(JSON.stringify(Object.fromEntries(Object.entries(variants).sort())));
