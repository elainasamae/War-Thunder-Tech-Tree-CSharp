// Fetch only the tactical-map texture packs using the same public YUP manifest and
// HTTPS web seeds as the game launcher. A version mismatch never replaces the cache.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const MASTERS = ['https://yupmaster.gaijinent.com', 'https://yupmaster-proxy-01.gaijin.net', 'https://yupmaster-proxy-02.gaijin.net'];
const BASE = 'content/base/res/locations_maps.dxp.bin';
const PATCH = 'patch/' + BASE;
const hash = (buffer, algorithm = 'sha256') => createHash(algorithm).update(buffer).digest('hex');
const assert = (condition, message) => { if (!condition) throw Error(message); };

/** YUP is bencoded. Keep binary strings intact, notably the per-file SHA-1s. */
export function parseYup(bytes) {
  const input = Buffer.from(bytes); let offset = 0;
  const parse = (depth = 0) => {
    assert(depth < 64 && offset < input.length, 'Invalid YUP nesting or truncated value');
    const type = input[offset++];
    if (type === 100 || type === 108) {
      const result = type === 100 ? Object.create(null) : [];
      while (input[offset] !== 101) {
        assert(offset < input.length, 'Truncated YUP collection');
        if (type === 108) result.push(parse(depth + 1));
        else {
          const key = parse(depth + 1); assert(Buffer.isBuffer(key), 'Invalid YUP key');
          const name = key.toString('utf8'); assert(!Object.hasOwn(result, name), 'Duplicate YUP key');
          result[name] = parse(depth + 1);
        }
      }
      offset++; return result;
    }
    if (type === 105) {
      const end = input.indexOf(101, offset); assert(end >= offset, 'Truncated YUP integer');
      const text = input.subarray(offset, end).toString('ascii');
      assert(/^-?(?:0|[1-9]\d*)$/.test(text), 'Invalid YUP integer');
      const number = Number(text); assert(Number.isSafeInteger(number), 'Unsafe YUP integer');
      offset = end + 1; return number;
    }
    offset--;
    const end = input.indexOf(58, offset); assert(end >= offset && end - offset < 12, 'Invalid YUP string length');
    const text = input.subarray(offset, end).toString('ascii'); assert(/^(?:0|[1-9]\d*)$/.test(text), 'Invalid YUP string length');
    const size = Number(text); offset = end + 1;
    assert(offset + size <= input.length, 'Truncated YUP string');
    const value = input.subarray(offset, offset + size); offset += size; return value;
  };
  const manifest = parse(); assert(offset === input.length, 'Trailing YUP bytes'); return manifest;
}

export function mapPackEntries(manifest, version) {
  assert(manifest?.info?.version?.toString() === version, 'Map texture manifest and game data versions differ');
  assert(/^[a-f0-9]{40}$/.test(manifest.info.name?.toString() ?? ''), 'Invalid YUP web-seed folder');
  assert(Array.isArray(manifest.info.files), 'Missing YUP file records');
  const records = manifest.info.files.map(record => ({ ...record,
    file: Array.isArray(record.path) ? record.path.map(part => part.toString()).join('/') : '',
  })).filter(record => [BASE, PATCH].includes(record.file));
  assert(records.filter(record => record.file === BASE).length === 1, 'Expected exactly one base map pack');
  assert(records.filter(record => record.file === PATCH).length <= 1, 'Duplicate patch map pack');
  return records.sort((a, b) => a.file === BASE ? -1 : b.file === BASE ? 1 : 0).map(record => {
    assert(Number.isSafeInteger(record.length) && record.length >= 64 && record.length <= 512 * 1024 * 1024, 'Invalid map pack size');
    assert(Buffer.isBuffer(record.sha1) && record.sha1.length === 20, 'Missing map pack SHA-1');
    return { file: record.file, size: record.length, sha1: record.sha1.toString('hex') };
  });
}

async function limitedBody(response, maximum) {
  assert(response.ok && response.body, `Map source HTTP ${response.status}`);
  const chunks = []; let count = 0;
  for await (const chunk of response.body) { count += chunk.length; assert(count <= maximum, 'Map source exceeds expected size'); chunks.push(chunk); }
  return Buffer.concat(chunks);
}

async function masterRequest(endpoint, maximum, fetcher) {
  let last;
  for (const master of MASTERS) {
    const url = master + endpoint;
    try {
      const response = await fetcher(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'proj=warthunder', signal: AbortSignal.timeout(45000) });
      const bytes = await limitedBody(response, maximum);
      assert(bytes.toString('ascii') !== 'ERROR', 'Launcher metadata unavailable');
      return { url, bytes };
    } catch (error) { last = error; }
  }
  throw last;
}

function webSeeds(config) {
  assert(config.status === 'OK' && config.project === 'warthunder' && config.tag === 'production', 'Unexpected launcher CDN channel');
  const seeds = [...new Set((config.seeds ?? []).filter(seed => seed.https === 1).map(seed => {
    const url = new URL(seed.url);
    assert(/(^|\.)cdn\.gaijin\.net$/.test(url.hostname) && !url.username && !url.password && !url.port, 'Unexpected launcher CDN host');
    url.protocol = 'https:'; return url.href.replace(/\/?$/, '/');
  }))];
  assert(seeds.length > 0, 'No verified HTTPS game web seeds');
  return seeds;
}

async function verifiedFile(filename, record) {
  try {
    const stat = await fs.stat(filename); if (stat.size !== record.size) return null;
    const bytes = await fs.readFile(filename);
    if (bytes.toString('ascii', 0, 4) !== 'DxP2' || hash(bytes, 'sha1') !== record.sha1) return null;
    return { ...record, path: path.resolve(filename), sha256: hash(bytes) };
  } catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

const probes = new Map();
/** Lightweight launcher version check for the updater's unchanged-commit path. */
export async function getOfficialGameVersion({ fetcher = fetch } = {}) {
  const response = await masterRequest('/yuitem/get_version.php', 128, fetcher);
  const version = response.bytes.toString('utf8').trim();
  assert(/^\d+\.\d+\.\d+\.\d+$/.test(version), 'Invalid official game version');
  return version;
}
/** The 10 MB official file inventory is the probe: unlike the version number, its
 * pack hashes also detect texture-only changes republished under the same version. */
export async function probeMapTexturePack({ version, fetcher = fetch } = {}) {
  if (version !== undefined) assert(/^\d+\.\d+\.\d+\.\d+$/.test(version), 'Invalid pinned game version');
  const metadata = await masterRequest('/yuitem/get_yup.php', 32 * 1024 * 1024, fetcher);
  const manifest = parseYup(metadata.bytes);
  const actualVersion = manifest?.info?.version?.toString();
  assert(/^\d+\.\d+\.\d+\.\d+$/.test(actualVersion ?? ''), 'Invalid game manifest version');
  const entries = mapPackEntries(manifest, version ?? actualVersion);
  const folder = manifest.info.name.toString();
  const fingerprint = hash(Buffer.from(JSON.stringify(entries)));
  const result = { version: actualVersion, fingerprint, manifestUrl: metadata.url,
    manifestSha256: hash(metadata.bytes), manifestFolder: folder, entries };
  probes.set(result.manifestSha256, { metadata, result });
  return result;
}

export async function syncMapTexturePack({ version, cacheDir = 'artifacts/map-textures', fetcher = fetch, probe } = {}) {
  assert(/^\d+\.\d+\.\d+\.\d+$/.test(version ?? ''), 'A pinned game version is required for map textures');
  await fs.mkdir(cacheDir, { recursive: true });
  const state = probe && probes.get(probe.manifestSha256)
    || probes.get((await probeMapTexturePack({ version, fetcher })).manifestSha256);
  assert(state.result.version === version, 'Map texture manifest and game data versions differ');
  const { metadata } = state;
  const { entries, manifestFolder: folder } = state.result;
  let seeds; const packs = [];
  for (const entry of entries) {
    const destination = path.join(cacheDir, entry.sha1 + '.dxp.bin');
    let verified = await verifiedFile(destination, entry);
    if (!verified) {
      if (!seeds) {
        const response = await masterRequest('/launcher/cdn_conf.php', 256 * 1024, fetcher);
        seeds = webSeeds(JSON.parse(response.bytes));
      }
      let last;
      for (const seed of seeds.slice(0, 12)) {
        const url = `${seed}warthunder/${version}/${folder}/${entry.file}`;
        const temporary = destination + '.' + randomUUID() + '.part';
        try {
          const response = await fetcher(url, { signal: AbortSignal.timeout(180000) });
          const bytes = await limitedBody(response, entry.size);
          assert(bytes.length === entry.size && bytes.toString('ascii', 0, 4) === 'DxP2' && hash(bytes, 'sha1') === entry.sha1, 'Game map pack integrity mismatch');
          await fs.writeFile(temporary, bytes, { flag: 'wx' });
          await fs.rename(temporary, destination);
          verified = { ...entry, path: path.resolve(destination), sha256: hash(bytes), downloadedFrom: url };
          break;
        } catch (error) { last = error; } finally { await fs.rm(temporary, { force: true }); }
      }
      if (!verified) throw last ?? Error('Map pack download failed');
    }
    packs.push(verified);
  }
  const result = { version, fingerprint: state.result.fingerprint, manifestUrl: metadata.url, manifestSha256: hash(metadata.bytes),
    manifestFolder: folder, packs };
  const manifestFile = path.join(cacheDir, `warthunder-${version}.yup`);
  await fs.writeFile(manifestFile + '.next', metadata.bytes); await fs.rename(manifestFile + '.next', manifestFile);
  await fs.writeFile(path.join(cacheDir, 'current.json.next'), JSON.stringify(result, null, 2) + '\n');
  await fs.rename(path.join(cacheDir, 'current.json.next'), path.join(cacheDir, 'current.json'));
  return result;
}

/** After successful image generation, keep the new and still-live image sources.
 * Only files owned by this downloader are eligible; links, directories and unknown names stay.
 */
export async function pruneMapTextureCache({ cacheDir, current, previous } = {}) {
  const root = path.resolve(cacheDir);
  const rootStat = await fs.lstat(root);
  assert(rootStat.isDirectory() && !rootStat.isSymbolicLink() && await fs.realpath(root) === root, 'Map cache must be a canonical directory');
  const retained = new Set();
  for (const source of [current, previous].filter(Boolean)) {
    assert(/^\d+\.\d+\.\d+\.\d+$/.test(source.version ?? '') && Array.isArray(source.packs) && source.packs.length > 0, 'Invalid retained map source');
    retained.add(`warthunder-${source.version}.yup`);
    for (const pack of source.packs) {
      assert(/^[a-f0-9]{40}$/.test(pack.sha1 ?? ''), 'Invalid retained map pack hash');
      retained.add(pack.sha1 + '.dxp.bin');
    }
  }
  assert(current && retained.size >= 2, 'Current map source required before cache cleanup');
  const removed = [];
  for (const name of await fs.readdir(root)) {
    if (retained.has(name) || !/^(?:[a-f0-9]{40}\.dxp\.bin|warthunder-\d+\.\d+\.\d+\.\d+\.yup)$/.test(name)) continue;
    const file = path.join(root, name), stat = await fs.lstat(file);
    if (!stat.isFile() || stat.isSymbolicLink()) continue;
    assert(path.dirname(file) === root && await fs.realpath(file) === file, 'Map cache cleanup path escaped');
    await fs.unlink(file); removed.push({ name, bytes: stat.size });
  }
  return { retained: [...retained].sort(), removed };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await syncMapTexturePack({ version: process.argv[2], cacheDir: process.argv[3] });
  console.log(JSON.stringify(result));
}
