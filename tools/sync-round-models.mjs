// The game's own in-flight models of missiles and rockets for the /models/ shot animation
// (Data/shot/rounds/: index.json maps a bullet key of attackers.json to a .glb; user 2026-12-16).
//
// Incremental: only bullet keys that have no model yet, and were not already tried with this YUP
// version, are looked up, so most runs download nothing. Packs come from Gaijin's official launcher
// web seeds (SHA-1 checked against the version-pinned YUP manifest), as in sync-shot-models.mjs.
// The model is exported by wt-unpack (the exteriors exporter with tools/shot-exteriors/round-models/
// wt-unpack-round-models.patch, built for x86_64-unknown-linux-musl); canisters and their caps stay
// on the launcher and are removed; textures become WebP (max 512 px) inside the .glb.
// Gun shells use the game's generic models (tank_shell_*, ac_*), built 100 mm across: the game scales
// them by calibre / 0.1 m (sub-calibre darts by their penetrator diameter), so an index value is
// `file#scale` for them; missiles and rockets are at their real size (plain `file`).
//
// A failure never blocks the release: the live index is written back unchanged and the reason logged.
//
// Env: ROUND_EXPORTER (wt-unpack), ROUND_MODEL_CACHE (header cache), MAP_TEXTURE_CACHE (the YUP
// manifest), MAP_CANVAS_MODULE (@napi-rs/canvas), SITE_ROOT, ROUND_FORCE=1 (retry tried keys).
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import { parseYup, rankSeeds, resumableDownload } from './sync-map-texture-pack.mjs';

const run = promisify(execFile);
const WORK = process.env.WORK_DIR || 'artifacts';
const CACHE = process.env.ROUND_MODEL_CACHE || path.join(WORK, 'round-models');
const MAP_CACHE = process.env.MAP_TEXTURE_CACHE || path.join(WORK, 'map-textures');
const EXPORTER = process.env.ROUND_EXPORTER || '/opt/wt-datamine-update/bin/wt-unpack';
const CANVAS = process.env.MAP_CANVAS_MODULE || '/opt/wt-datamine-update/node_modules/@napi-rs/canvas/index.js';
const SITE_ROOT = process.env.SITE_ROOT || '/var/www/war-thunder-tech-tree';
const OUT = 'Data/shot/rounds';
const MASTERS = ['https://yupmaster.gaijinent.com', 'https://yupmaster-proxy-01.gaijin.net', 'https://yupmaster-proxy-02.gaijin.net'];
// Parts that stay on the launcher or fall off at launch.
const SHED = /container|^cap(_\d+)?$/;
// Launcher files that name these rockets one level above their rocket block.
const LAUNCHER_ROCKETS = {
  'atgm_302@220': 'hj8_rocket_deployed', '120mm_type64@85': 'type_64_mat_rocket_deployed', '130mm_type75@700': '130mm_type_75_rocket',
  '130mm_9m114@550': '9m114_rocket_deployed', '114mm_m8@260': 'm8_rocket', '103_milan@200': 'milan_rocket_deployed', '152mm_rp_3@260': 'rp3_rocket',
  '127_bgm_71_tow@299': 'bgm_71_tow_rocket_deployed', '136mm_k3s_hot@250': 'waffensystem_hot_rocket_deployed', '164mm_lfk_ss_11@220': 'ss11_rocket_deployed',
  '132mm_m_13@355': 'm_13uk_rocket', '300mm_m_31_uk@245': 'm_31_rocket', '82mm_m_8@315': 'm_8_rocket', '125mm_9M14@140': '9m14m_rocket_deployed',
  '250kg_tt@135': 'tt_250_rocket', '164mm_robot_52@220': 'ss11_rocket_deployed', '125mm_hj_73@140': 'aft07c_rocket',
};
const GRP = /^(?:patch\/)?content\/base\/res\/(?:[^/]+\/)?[^/]+\.grp$/;
const DXP = /^(?:patch\/)?content\/base\/res\/(?:[^/]+\/)?[^/]+\.dxp\.bin$/;
const MAX_PACK = 2048 * 1024 * 1024;

const logical = (file) => file.replace(/^patch\//, '');
const readJson = async (file, fallback) => { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (e) { if (fallback !== undefined && (e.code === 'ENOENT' || e instanceof SyntaxError)) return fallback; throw e; } };
async function writeJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(`${file}.tmp`, JSON.stringify(value) + '\n');
  await fs.rename(`${file}.tmp`, file);
}

/** The index the site serves now (model store of `current`), else the last one this step wrote. */
async function liveIndex() {
  try {
    const revision = path.basename(await fs.readlink(path.join(SITE_ROOT, 'current/shot/.wtwiki-model-set')));
    const res = await fetch(`http://127.0.0.1:8443/${revision}/shot/rounds/index.json`, { signal: AbortSignal.timeout(30000) });
    if (res.ok) return { index: await res.json(), from: 'live' };
  } catch { /* fall back to the cache copy */ }
  return { index: await readJson(path.join(CACHE, 'index.json'), {}), from: 'cache' };
}

async function masterPost(endpoint) {
  let last;
  for (const master of MASTERS)
    try {
      const res = await fetch(master + endpoint, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'proj=warthunder', signal: AbortSignal.timeout(45000) });
      const text = await res.text();
      if (res.ok && text !== 'ERROR') return text;
    } catch (e) { last = e; }
  throw last ?? Error('Launcher metadata unavailable');
}

async function webSeeds() {
  const conf = JSON.parse(await masterPost('/launcher/cdn_conf.php'));
  const seeds = [...new Set((conf.seeds ?? []).filter((s) => s.https === 1).map((s) => {
    const url = new URL(s.url);
    if (!/(^|\.)cdn\.gaijin\.net$/.test(url.hostname) || url.username || url.password || url.port) throw Error('Unexpected CDN host');
    url.protocol = 'https:';
    return url.href.replace(/\/?$/, '/');
  }))];
  if (!seeds.length) throw Error('No HTTPS CDN seeds available');
  return seeds;
}

function manifestFiles(manifest) {
  const files = new Map();
  for (const r of manifest.info.files ?? []) {
    if (!r?.sha1 || r.path === undefined) continue;
    const file = Array.isArray(r.path) ? r.path.map(String).join('/') : String(r.path);
    files.set(file, { file, size: Number(r.length), sha1: Buffer.from(r.sha1).toString('hex') });
  }
  return files;
}

async function range(ctx, file, from, to) {
  for (let i = 0; i < 8; i++) {
    const seed = ctx.seeds[i % ctx.seeds.length];
    try {
      const res = await fetch(`${seed}warthunder/${ctx.version}/${ctx.folder}/${file}`, { headers: { Range: `bytes=${from}-${to}` }, signal: AbortSignal.timeout(30000) });
      if (res.status === 206 || res.status === 200) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length >= to - from + 1 || res.status === 200) return buf.subarray(0, to - from + 1);
      }
    } catch { /* next seed */ }
  }
  throw Error(`range failed ${file}`);
}

/** Resource names of a .grp, texture names of a .dxp.bin, from the pack header only. */
async function headerNames(ctx, entry, kind) {
  const head = await range(ctx, entry.file, 0, 15);
  const size = kind === 'grp' ? head.readUInt32LE(8) : head.readUInt32LE(12);
  if (size > 16e6 || size > entry.size) return [];
  const body = await range(ctx, entry.file, 16, 16 + size - 1);
  return kind === 'grp'
    ? [...body.toString('latin1').matchAll(/[A-Za-z0-9_\-$]{3,}(?=\0)/g)].map((m) => m[0])
    : [...body.toString('latin1').matchAll(/[\x21-\x7e]{3,}(?=\0)/g)].map((m) => m[0].split('*')[0].toLowerCase());
}

async function download(ctx, entry, dest) {
  if (entry.size > (typeof MAX_PACK === 'number' ? MAX_PACK : Infinity)) throw Error(`${entry.file} is too large (${entry.size})`);
  return resumableDownload({ seeds: ctx.seeds, release: `warthunder/${ctx.version}/${ctx.folder}`, file: entry.file, size: entry.size, sha1: entry.sha1 }, dest);
}

/** bullet key -> { model the game names for it (rocket mesh, modelName, gbufferModelName), scale }. */
async function ownModels(keys) {
  const index = await readJson('Data/datamine/ammunition/index.json');
  const docs = new Map(), out = {};
  for (const e of index.entries ?? []) {
    if (!e.detailUrl) continue;
    if (!docs.has(e.detailUrl)) docs.set(e.detailUrl, await readJson(path.join('Data', e.detailUrl), null));
    let raw = docs.get(e.detailUrl);
    for (const k of e.path ?? []) raw = raw?.[k];
    if (Array.isArray(raw)) raw = raw.find((b) => b?.bulletName === e.bulletName) ?? raw[0];
    if (!raw || typeof raw !== 'object') continue;
    const rocket = raw.rocket ?? {}, b = { ...raw, ...rocket };
    const key = `${e.bulletName}@${b.speed ?? b.endSpeed ?? b.startSpeed}`;
    if (!keys.has(key) || out[key]) continue;
    const model = rocket.mesh ?? raw.mesh ?? raw.modelName ?? raw.gbufferModelName;
    if (typeof model !== 'string' || !model) continue;
    // Darts (the sabot is a model of its own) are sized by the penetrator, other shells by the calibre.
    const calibre = /apdsfs|apfsds|apds_fs/.test(model) ? raw.damageCaliber ?? raw.ballisticCaliber ?? raw.caliber : raw.caliber;
    // Rocket and missile models (also gun-fired ones such as Wgr. 41) are at their real size.
    const scale = raw.rocket || /rocket|missile/.test(model) || !(calibre > 0) ? 1 : Math.round(calibre / 0.1 * 1e4) / 1e4;
    out[key] = { model, scale };
  }
  for (const [key, model] of Object.entries(LAUNCHER_ROCKETS)) if (keys.has(key)) out[key] ??= { model, scale: 1 };
  return out;
}

/** glTF + textures from the exporter -> one .glb with WebP textures (as pack-mounted.py's pack_model). */
async function packGlb(dir, name, canvas) {
  const doc = JSON.parse(await fs.readFile(path.join(dir, `${name}.gltf`), 'utf8'));
  const [source] = doc.buffers;
  const parts = [await fs.readFile(path.join(dir, source.uri))];
  delete source.uri;
  let length = parts[0].length;
  const pad = () => { const n = -length % 4 & 3; if (n) { parts.push(Buffer.alloc(n)); length += n; } };
  for (const image of doc.images ?? []) {
    const picture = await canvas.loadImage(await fs.readFile(path.join(dir, image.uri)));
    delete image.uri;
    const scale = Math.min(1, 512 / Math.max(picture.width, picture.height));
    const w = Math.max(1, Math.round(picture.width * scale)), h = Math.max(1, Math.round(picture.height * scale));
    const c = canvas.createCanvas(w, h), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(picture, 0, 0, w, h);
    const data = await c.encode('webp', 90);
    pad();
    image.bufferView = doc.bufferViews.length;
    image.mimeType = 'image/webp';
    doc.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: data.length });
    parts.push(data); length += data.length;
  }
  for (const texture of doc.textures ?? []) { texture.extensions = { EXT_texture_webp: { source: texture.source } }; delete texture.source; }
  if (doc.textures?.length) doc.extensionsUsed = doc.extensionsRequired = ['EXT_texture_webp'];
  source.byteLength = length;
  pad();
  let json = Buffer.from(JSON.stringify(doc));
  json = Buffer.concat([json, Buffer.alloc(-json.length & 3, 0x20)]);
  const bin = Buffer.concat(parts);
  const header = Buffer.alloc(20);
  header.write('glTF', 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + json.length + bin.length, 8);
  header.writeUInt32LE(json.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
  const binHeader = Buffer.alloc(8); binHeader.writeUInt32LE(bin.length, 0); binHeader.write('BIN\0', 4);
  return Buffer.concat([header, json, binHeader, bin]);
}

async function exportModel(game, pack, model, dest) {
  await fs.rm(dest, { recursive: true, force: true });
  await fs.mkdir(dest, { recursive: true });
  const { stderr } = await run(EXPORTER, ['model', '--game', game, '--out', dest, pack, model], { maxBuffer: 16 * 1048576, timeout: 600000 });
  return [...new Set([...stderr.matchAll(/missing texture (\S+)/g)].map((m) => m[1].toLowerCase()))];
}

async function sync(log, index) {
  const attackers = await readJson('Data/shot/attackers.json');
  const bullets = new Set();
  for (const a of attackers.attackers ?? []) for (const s of a.shells ?? []) if (s.bullet) bullets.add(s.bullet);
  const state = await readJson(path.join(CACHE, 'state.json'), { tried: {} });
  const own = await ownModels(bullets);
  const { version } = await readJson('Data/shot/targets.json');
  const tag = (key) => `${version}:${own[key].model}`;
  // Every value gets its key's current scale (also entries made before scales were written).
  const rescale = () => {
    for (const [key, value] of Object.entries(index)) {
      const [file, old] = String(value).split('#'), scale = own[key]?.scale ?? (Number(old) || 1);
      index[key] = scale === 1 ? file : `${file}#${scale}`;
    }
  };
  const todo = Object.keys(own).filter((key) => !index[key] && (process.env.ROUND_FORCE || state.tried[key] !== tag(key)));
  if (!todo.length) { rescale(); return `${Object.keys(index).length} rounds, nothing new`; }

  const yup = path.join(MAP_CACHE, `warthunder-${version}.yup`);
  if (!existsSync(yup)) throw Error(`no YUP manifest for ${version}`);
  const manifest = parseYup(await fs.readFile(yup));
  if (String(manifest.info.version) !== String(version)) throw Error(`YUP ${manifest.info.version} is not ${version}`);
  const ctx = { version: String(manifest.info.version), folder: String(manifest.info.name) };
  ctx.seeds = await rankSeeds(await webSeeds(), `warthunder/${ctx.version}/${ctx.folder}/content/base/res/dynModelDesc.bin`);
  const files = manifestFiles(manifest);

  // Pack headers (cached by SHA-1): model name -> .grp, texture name -> .dxp.bin; patch/ wins.
  const headers = await readJson(path.join(CACHE, 'headers.json'), {});
  const wanted = [...files.values()].flatMap((f) => (GRP.test(f.file) ? [[f, 'grp']] : DXP.test(f.file) ? [[f, 'dxp']] : []));
  const queue = wanted.filter(([f]) => !headers[f.sha1]);
  let failed = 0;
  await Promise.all(Array.from({ length: 12 }, async () => {
    for (let job; (job = queue.shift());)
      try { headers[job[0].sha1] = await headerNames(ctx, job[0], job[1]); } catch { failed++; }
  }));
  const live = new Set(wanted.map(([f]) => f.sha1));
  for (const sha of Object.keys(headers)) if (!live.has(sha)) delete headers[sha];
  await writeJson(path.join(CACHE, 'headers.json'), headers);
  if (failed > wanted.length / 20) throw Error(`${failed} pack headers unreadable`);
  const where = { grp: new Map(), dxp: new Map() };
  for (const [f, kind] of wanted)
    for (const name of headers[f.sha1] ?? [])
      if (!where[kind].has(name) || f.file.startsWith('patch/')) where[kind].set(name, f);

  // Model per key: the deployed-fins variant when the game has one.
  const models = new Map();
  for (const key of todo) {
    let model = own[key].model;
    if (/_rocket$/.test(model) && where.grp.has(`${model}_deployed`)) model += '_deployed';
    if (where.grp.has(model)) (models.get(model) ?? models.set(model, []).get(model)).push(key);
    else state.tried[key] = tag(key);
  }
  if (!models.size) {
    rescale();
    await writeJson(path.join(CACHE, 'state.json'), state);
    return `${Object.keys(index).length} rounds; ${todo.length} new keys have no model in the game packs`;
  }

  const tmp = await fs.mkdtemp(path.join(CACHE, 'tmp-'));
  try {
    const game = path.join(tmp, 'game');
    const fetched = new Set();
    let bytes = 0;
    const fetchEntry = async (entry) => {
      if (fetched.has(entry.file)) return false;
      fetched.add(entry.file);
      bytes += await download(ctx, entry, path.join(game, entry.file));
      return true;
    };
    for (const name of ['content/base/res/dynModelDesc.bin', 'patch/content/base/res/dynModelDesc.bin'])
      if (files.has(name)) await fetchEntry(files.get(name));
    const canvas = createRequire(import.meta.url)(CANVAS);
    await fs.mkdir(OUT, { recursive: true });
    const made = [];
    for (const [model, keys] of models) {
      try {
        const entry = where.grp.get(model);
        await fetchEntry(entry);
        const pack = path.join(game, entry.file), dest = path.join(tmp, 'out', model);
        let missing = await exportModel(game, pack, model, dest);
        // Texture packs the export reports missing, then once more.
        for (let pass = 0; missing.length && pass < 2; pass++) {
          let added = false;
          for (const tex of missing) { const dxp = where.dxp.get(tex); if (dxp) added = (await fetchEntry(dxp)) || added; }
          if (!added) break;
          missing = await exportModel(game, pack, model, dest);
        }
        const { stdout: listing } = await run(EXPORTER, ['grp', '--model', model, pack], { maxBuffer: 16 * 1048576, timeout: 600000 });
        const nodes = new Map([...listing.matchAll(/^node (\d+) (\S*) \(parent/gm)].map((m) => [Number(m[1]), m[2]]));
        const gltf = path.join(dest, `${model}.gltf`);
        const doc = JSON.parse(await fs.readFile(gltf, 'utf8'));
        const prims = doc.meshes[0].primitives;
        const kept = prims.filter((p) => !SHED.test(nodes.get(p.extras?.node ?? -1) ?? ''));
        if (!kept.length) throw Error('every part is a canister');
        doc.meshes[0].primitives = kept;
        await fs.writeFile(gltf, JSON.stringify(doc));
        const blob = await packGlb(dest, model, canvas);
        const file = `${model}-${createHash('sha256').update(blob).digest('hex').slice(0, 12)}.glb`;
        await fs.writeFile(path.join(OUT, file), blob);
        for (const key of keys) index[key] = file;
        made.push(`${model} ${Math.round(blob.length / 1024)} KB${prims.length - kept.length ? `, shed ${prims.length - kept.length}` : ''}${missing.length ? `, missing ${missing.join(' ')}` : ''} (${keys.join(' ')})`);
      } catch (e) {
        made.push(`${model} failed: ${String(e.message).split('\n')[0]}`);
      }
      for (const key of keys) state.tried[key] = tag(key);
      await fs.rm(path.join(tmp, 'out', model), { recursive: true, force: true });
    }
    rescale();
    await writeJson(path.join(CACHE, 'state.json'), state);
    return `${Object.keys(index).length} rounds, ${made.filter((m) => !m.includes(' failed: ')).length} new models (${Math.round(bytes / 1048576)} MB downloaded)\n${made.join('\n')}`;
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}

await fs.mkdir(CACHE, { recursive: true });
const { index, from } = await liveIndex();
const before = JSON.stringify(index);
await writeJson(path.join(OUT, 'index.json'), index);
let summary;
try {
  summary = await sync(console.error, index);
  await writeJson(path.join(OUT, 'index.json'), index);
  if (JSON.stringify(index) !== before || from === 'live') await writeJson(path.join(CACHE, 'index.json'), index);
} catch (e) {
  summary = `${Object.keys(index).length} rounds kept (${from}); round models not synced: ${String(e.message).split('\n')[0]}`;
  await writeJson(path.join(OUT, 'index.json'), JSON.parse(before));
}
console.log(summary);
