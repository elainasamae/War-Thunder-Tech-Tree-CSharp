// The game's x-ray models of the internal parts for the /models/ page (user 2026-12-16: 「细化一下车辆的内构，
// 最好和游戏中一致」). Every tank pack holds `<model>_xray`, the detailed mesh the game's x-ray view draws, with one
// node per damage-model part (`gunner_xray` for `gunner_dm`). This step exports it per target vehicle and keeps
// the internal parts as a small .glb (positions and indices only; each node named after its `*_dm` part):
// Data/shot/xray/<id>-<hash>.glb and Data/shot/xray/index.json { id: file }. The page draws these meshes in
// place of the coarse collision meshes; the collision meshes stay for the simulation, as in the game.
//
// Incremental: a vehicle is exported again only when its pack changed (pack SHA-1 + model name), so most runs
// download nothing. A failure keeps the live index. Packs come from the official web seeds (rankSeeds), resumed.
// Env: XRAY_MODEL_CACHE, ROUND_MODEL_CACHE (shared pack-header cache), MAP_TEXTURE_CACHE, ROUND_EXPORTER,
// SITE_ROOT, XRAY_MAX (vehicles per run, default all).
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { parseYup, rankSeeds, resumableDownload } from './sync-map-texture-pack.mjs';

const run = promisify(execFile);
const WORK = process.env.WORK_DIR || 'artifacts';
const CACHE = process.env.XRAY_MODEL_CACHE || path.join(WORK, 'xray-models');
const HEADERS = path.join(process.env.ROUND_MODEL_CACHE || path.join(WORK, 'round-models'), 'headers.json');
const MAP_CACHE = process.env.MAP_TEXTURE_CACHE || path.join(WORK, 'map-textures');
const EXPORTER = process.env.ROUND_EXPORTER || '/opt/wt-datamine-update/bin/wt-unpack';
const SITE_ROOT = process.env.SITE_ROOT || '/var/www/war-thunder-tech-tree';
const MAX = Number(process.env.XRAY_MAX) || Infinity;
const OUT = 'Data/shot/xray';
const MASTERS = ['https://yupmaster.gaijinent.com', 'https://yupmaster-proxy-01.gaijin.net', 'https://yupmaster-proxy-02.gaijin.net'];
const GRP = /^(?:patch\/)?content\/base\/res\/(?:[^/]+\/)?[^/]+\.grp$/;
// Outside parts the page draws from the vehicle's own exterior and armour meshes. The barrel and the external
// fuel drums stay: the game's x-ray view draws them as modules (user 2026-12-17).
const OUTSIDE = /^(?:ex_(?!fuel_tank)|emtr_|bone_|root$)|(?:^|_)era_|antenna|track|wheel|suspension|decor/;
// Bumped when the exported part set changes, so every vehicle is exported again once.
const EXPORT_TAG = 'x3';

const readJson = async (file, fallback) => { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (e) { if (fallback !== undefined && (e.code === 'ENOENT' || e instanceof SyntaxError)) return fallback; throw e; } };
async function writeJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(`${file}.tmp`, JSON.stringify(value) + '\n');
  await fs.rename(`${file}.tmp`, file);
}

async function liveIndex() {
  try {
    const revision = path.basename(await fs.readlink(path.join(SITE_ROOT, 'current/shot/.wtwiki-model-set')));
    const res = await fetch(`http://127.0.0.1:8443/${revision}/shot/xray/index.json`, { signal: AbortSignal.timeout(30000) });
    if (res.ok) return { index: await res.json(), from: 'live' };
  } catch { /* cache copy */ }
  return { index: await readJson(path.join(CACHE, 'index.json'), {}), from: 'cache' };
}

async function webSeeds(version, folder) {
  let conf, last;
  for (const master of MASTERS)
    try {
      const res = await fetch(master + '/launcher/cdn_conf.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'proj=warthunder', signal: AbortSignal.timeout(45000) });
      conf = JSON.parse(await res.text()); break;
    } catch (e) { last = e; }
  if (!conf) throw last ?? Error('Launcher metadata unavailable');
  const seeds = [...new Set((conf.seeds ?? []).filter((s) => s.https === 1).map((s) => {
    const url = new URL(s.url);
    if (!/(^|\.)cdn\.gaijin\.net$/.test(url.hostname) || url.username || url.password || url.port) throw Error('Unexpected CDN host');
    url.protocol = 'https:';
    return url.href.replace(/\/?$/, '/');
  }))];
  return rankSeeds(seeds, `warthunder/${version}/${folder}/content/base/res/dynModelDesc.bin`);
}

async function range(ctx, file, from, to) {
  for (let i = 0; i < 8; i++) {
    try {
      const res = await fetch(`${ctx.seeds[i % ctx.seeds.length]}warthunder/${ctx.version}/${ctx.folder}/${file}`, { headers: { Range: `bytes=${from}-${to}` }, signal: AbortSignal.timeout(30000) });
      if (res.status === 206 || res.status === 200) return Buffer.from(await res.arrayBuffer()).subarray(0, to - from + 1);
    } catch { /* next seed */ }
  }
  throw Error(`range failed ${file}`);
}

/** Streamed and resumed across the answering seeds, SHA-1 checked. */
async function download(ctx, entry, dest) {
  if (entry.size > (typeof MAX_PACK === 'number' ? MAX_PACK : Infinity)) throw Error(`${entry.file} is too large (${entry.size})`);
  return resumableDownload({ seeds: ctx.seeds, release: `warthunder/${ctx.version}/${ctx.folder}`, file: entry.file, size: entry.size, sha1: entry.sha1 }, dest);
}

/** The exporter's glTF (one node, primitives tagged with their game node) → internal parts as named nodes. */
async function buildGlb(gltfFile, listing, extra = new Map()) {
  const doc = JSON.parse(await fs.readFile(gltfFile, 'utf8'));
  const bin = await fs.readFile(path.join(path.dirname(gltfFile), doc.buffers[0].uri));
  const names = new Map([...listing.matchAll(/^node (\d+) (\S*) \(parent/gm)].map((m) => [Number(m[1]), m[2]]));
  const view = (accessor) => {
    const a = doc.accessors[accessor], bv = doc.bufferViews[a.bufferView];
    const offset = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const Type = a.componentType === 5126 ? Float32Array : a.componentType === 5125 ? Uint32Array : a.componentType === 5123 ? Uint16Array : Uint8Array;
    const width = a.type === 'VEC3' ? 3 : 1;
    return new Type(bin.buffer.slice(bin.byteOffset + offset, bin.byteOffset + offset + a.count * width * Type.BYTES_PER_ELEMENT));
  };
  const parts = new Map();
  for (const prim of doc.meshes[0].primitives) {
    const node = names.get(prim.extras?.node ?? -1) ?? '';
    if (!node.endsWith('_xray')) continue;
    const base = node.slice(0, -'_xray'.length);
    if (OUTSIDE.test(base) || prim.indices == null) continue;
    const pos = view(prim.attributes.POSITION), idx = view(prim.indices);
    const part = parts.get(base) ?? parts.set(base, { pos: [], idx: [], count: 0 }).get(base);
    for (const i of idx) part.idx.push(i + part.count);
    for (const v of pos) part.pos.push(v);
    part.count += pos.length / 3;
  }
  for (const [base, part] of extra) if (!parts.has(base)) parts.set(base, part);
  if (!parts.size) return null;
  const chunks = [], bufferViews = [], accessors = [], meshes = [], nodes = [];
  let length = 0;
  const push = (typed, target) => {
    const data = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = -length & 3;
    if (pad) { chunks.push(Buffer.alloc(pad)); length += pad; }
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: data.length, target });
    chunks.push(data); length += data.length;
    return bufferViews.length - 1;
  };
  for (const [base, part] of [...parts].sort((a, b) => a[0].localeCompare(b[0]))) {
    // KHR_mesh_quantization: unsigned 16-bit positions, the node's translation/scale restore metres
    // (a part spans a few metres: steps well under 0.1 mm).
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < part.pos.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], part.pos[i + k]); max[k] = Math.max(max[k], part.pos[i + k]); }
    const step = min.map((m, k) => Math.max(max[k] - m, 1e-6) / 65535);
    // glTF aligns each vertex to 4 bytes: x, y, z and one padding short (stride 8).
    const q = new Uint16Array(part.count * 4), qmin = [65535, 65535, 65535], qmax = [0, 0, 0];
    for (let v = 0; v < part.count; v++) for (let k = 0; k < 3; k++) {
      const value = Math.round((part.pos[v * 3 + k] - min[k]) / step[k]);
      q[v * 4 + k] = value; qmin[k] = Math.min(qmin[k], value); qmax[k] = Math.max(qmax[k], value);
    }
    const idx = part.count > 65535 ? new Uint32Array(part.idx) : new Uint16Array(part.idx);
    accessors.push({ bufferView: push(q, 34962), byteOffset: 0, componentType: 5123, count: part.count, type: 'VEC3', min: qmin, max: qmax });
    bufferViews[bufferViews.length - 1].byteStride = 8;
    accessors.push({ bufferView: push(idx, 34963), componentType: idx instanceof Uint32Array ? 5125 : 5123, count: idx.length, type: 'SCALAR' });
    meshes.push({ primitives: [{ attributes: { POSITION: accessors.length - 2 }, indices: accessors.length - 1 }] });
    nodes.push({ name: `${base}_dm`, mesh: meshes.length - 1, translation: min, scale: step });
  }
  const pad = -length & 3;
  if (pad) { chunks.push(Buffer.alloc(pad)); length += pad; }
  const gltf = { asset: { version: '2.0', generator: 'WTWIKI sync-xray-models' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes, meshes, accessors, bufferViews, buffers: [{ byteLength: length }] };
  let json = Buffer.from(JSON.stringify(gltf));
  json = Buffer.concat([json, Buffer.alloc(-json.length & 3, 0x20)]);
  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(20);
  header.write('glTF', 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + json.length + body.length, 8);
  header.writeUInt32LE(json.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
  const binHeader = Buffer.alloc(8); binHeader.writeUInt32LE(body.length, 0); binHeader.write('BIN\0', 4);
  return { glb: Buffer.concat([header, json, binHeader, body]), parts: parts.size };
}

/**
 * Crew the game draws as separate characters: open-top vehicles have no crew in their x-ray model. The vehicle
 * file's ikGunner names each crew part (dmName) and its targets in the vehicle skeleton (`Bip01 Pelvis_<n>`,
 * pedals); tankers.grp holds the game's posed crew figures (ussr_gunner_sit / _standing), modelled in the pelvis
 * bone's frame. A figure stands when the pelvis is well above the pedals (standing gunners ~0.7 m, seated
 * drivers ~0.1 m). The exporter lists node transforms in model space (a pelvis under bone_turret already carries
 * the turret height); Dagor is left-handed (the glTF export flips z).
 */
const CREW_TAG = 'crew1';
function skeleton(listing) {
  const nodes = new Map();
  for (const line of listing.split('\n')) {
    const m = line.match(/^node \d+ (.+?) \(parent ([^)]*)\) at \[([^\]]+)\].*?axes x \[([^\]]+)\] y \[([^\]]+)\] z \[([^\]]+)\]/);
    if (m) nodes.set(m[1], { parent: m[2], p: m[3].split(',').map(Number), r: [m[4], m[5], m[6]].map((v) => v.split(',').map(Number)) });
  }
  return (name) => nodes.get(name) ?? null;
}
function crewParts(doc, listing, poses) {
  const out = new Map(), world = skeleton(listing);
  for (const g of [].concat(doc.ikGunner ?? [])) {
    if (!g?.dmName || g.suffix == null) continue;
    const pelvis = world(`${g.pelvisTargetNode ?? 'Bip01 Pelvis_'}${g.suffix}`);
    if (!pelvis) continue;
    const feet = ['pedal_lfoot_', 'pedal_rfoot_'].map((n) => world(`${n}${g.suffix}`)).filter(Boolean);
    const drop = feet.length ? pelvis.p[1] - feet.reduce((a, f) => a + f.p[1], 0) / feet.length : 0.7;
    const pose = poses[drop > 0.45 ? 'standing' : 'sit'];
    const pos = [];
    for (let i = 0; i < pose.pos.length; i += 3) {
      const l = [pose.pos[i], pose.pos[i + 1], -pose.pos[i + 2]];
      const v = [0, 1, 2].map((k) => pelvis.p[k] + pelvis.r[0][k] * l[0] + pelvis.r[1][k] * l[1] + pelvis.r[2][k] * l[2]);
      pos.push(v[0], v[1], -v[2]);
    }
    out.set(g.dmName.replace(/_dm$/, ''), { pos, idx: [...pose.idx], count: pose.pos.length / 3 });
  }
  return out;
}
async function poseMesh(gltfFile) {
  const doc = JSON.parse(await fs.readFile(gltfFile, 'utf8'));
  const bin = await fs.readFile(path.join(path.dirname(gltfFile), doc.buffers[0].uri));
  const pos = [], idx = [];
  for (const prim of doc.meshes[0].primitives) {
    const read = (accessor) => {
      const a = doc.accessors[accessor], bv = doc.bufferViews[a.bufferView], offset = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
      const Type = a.componentType === 5126 ? Float32Array : a.componentType === 5125 ? Uint32Array : Uint16Array;
      return new Type(bin.buffer.slice(bin.byteOffset + offset, bin.byteOffset + offset + a.count * (a.type === 'VEC3' ? 3 : 1) * Type.BYTES_PER_ELEMENT));
    };
    const base = pos.length / 3;
    for (const v of read(prim.attributes.POSITION)) pos.push(v);
    for (const i of read(prim.indices)) idx.push(i + base);
  }
  return { pos, idx };
}

async function sync(index) {
  const { targets, version } = await readJson('Data/shot/targets.json');
  const yup = path.join(MAP_CACHE, `warthunder-${version}.yup`);
  if (!existsSync(yup)) throw Error(`no YUP manifest for ${version}`);
  const manifest = parseYup(await fs.readFile(yup));
  if (String(manifest.info.version) !== String(version)) throw Error(`YUP ${manifest.info.version} is not ${version}`);
  const ctx = { version: String(manifest.info.version), folder: String(manifest.info.name) };
  const packs = [];
  for (const r of manifest.info.files ?? []) {
    if (!r?.sha1 || r.path === undefined) continue;
    const file = Array.isArray(r.path) ? r.path.map(String).join('/') : String(r.path);
    if (GRP.test(file)) packs.push({ file, size: Number(r.length), sha1: Buffer.from(r.sha1).toString('hex') });
  }
  // Pack headers (resource names), shared with sync-round-models; probed only when not cached.
  const headers = await readJson(HEADERS, {});
  const queue = packs.filter((p) => !headers[p.sha1]);
  if (queue.length) {
    ctx.seeds ??= await webSeeds(ctx.version, ctx.folder);
    await Promise.all(Array.from({ length: 12 }, async () => {
      for (let p; (p = queue.shift());) {
        try {
          const head = await range(ctx, p.file, 0, 15), size = head.readUInt32LE(8);
          if (size > 16e6) continue;
          const body = await range(ctx, p.file, 16, 16 + size - 1);
          headers[p.sha1] = [...body.toString('latin1').matchAll(/[A-Za-z0-9_\-$]{3,}(?=\0)/g)].map((m) => m[0]);
        } catch { /* tried again next run */ }
      }
    }));
    await writeJson(HEADERS, headers);
  }
  const where = new Map();
  for (const p of packs) for (const name of headers[p.sha1] ?? [])
    if (name.endsWith('_xray') && (!where.has(name) || p.file.startsWith('patch/'))) where.set(name, p);

  // The model name: the target's paint record, else the vehicle file of the snapshot (`model`).
  const vehicles = new Map((await readJson('Data/datamine/vehicles/index.json', { entries: [] })).entries.map((e) => [e.id, e]));
  const docOf = async (t) => {
    const entry = vehicles.get(t.id);
    return entry ? readJson(path.join('Data', entry.detailUrl), {}) : {};
  };
  const state = await readJson(path.join(CACHE, 'state.json'), {});
  const todo = [];
  for (const t of targets) {
    const doc = await docOf(t);
    const model = t.paint?.model ?? doc.model;
    const pack = model && where.get(`${model}_xray`);
    if (!pack) continue;
    const crew = [].concat(doc.ikGunner ?? []).some((g) => g?.dmName);
    const tag = `${pack.sha1}:${model}:${EXPORT_TAG}${crew ? `:${CREW_TAG}` : ''}`;
    if (index[t.id] && state[t.id] === tag) continue;
    todo.push({ id: t.id, model, pack, tag, doc: crew ? doc : null });
  }
  if (!todo.length) return `${Object.keys(index).length} vehicles, nothing new`;

  ctx.seeds ??= await webSeeds(ctx.version, ctx.folder);
  const tmp = await fs.mkdtemp(path.join(CACHE, 'tmp-'));
  await fs.mkdir(OUT, { recursive: true });
  let made = 0, failed = 0, bytes = 0;
  try {
    const game = path.join(tmp, 'game');
    for (const name of ['content/base/res/dynModelDesc.bin', 'patch/content/base/res/dynModelDesc.bin']) {
      const r = manifest.info.files.find((f) => (Array.isArray(f.path) ? f.path.map(String).join('/') : '') === name);
      if (r) await download(ctx, { file: name, size: Number(r.length), sha1: Buffer.from(r.sha1).toString('hex') }, path.join(game, name));
    }
    // The game's posed crew figures (tankers.grp), loaded when a vehicle needs them.
    let poses;
    const loadPoses = async () => {
      // The pack that holds both figures (a patch copy may hold only some resources).
      const pack = packs.filter((p) => ['ussr_gunner_sit', 'ussr_gunner_standing'].every((m) => headers[p.sha1]?.includes(m)))
        .sort((x, y) => Number(y.file.startsWith('patch/')) - Number(x.file.startsWith('patch/')))[0];
      if (!pack) throw Error('no crew pose pack');
      const local = path.join(game, pack.file);
      await download(ctx, pack, local);
      const out = {};
      for (const [key, model] of [['sit', 'ussr_gunner_sit'], ['standing', 'ussr_gunner_standing']]) {
        const dir = path.join(tmp, 'poses');
        await fs.mkdir(dir, { recursive: true });
        await run(EXPORTER, ['model', '--game', game, '--out', dir, local, model], { maxBuffer: 16 * 1048576, timeout: 300000 });
        out[key] = await poseMesh(path.join(dir, `${model}.gltf`));
      }
      return out;
    };
    // One pack at a time (packs are deleted after use); vehicles of a shared pack together.
    const byPack = new Map();
    for (const item of todo.slice(0, MAX)) (byPack.get(item.pack.file) ?? byPack.set(item.pack.file, []).get(item.pack.file)).push(item);
    for (const [file, items] of byPack) {
      const local = path.join(game, file);
      try {
        await download(ctx, items[0].pack, local);
        bytes += items[0].pack.size;
      } catch { failed += items.length; continue; }
      for (const item of items) {
        const dest = path.join(tmp, 'out', item.id);
        try {
          await fs.mkdir(dest, { recursive: true });
          await run(EXPORTER, ['model', '--game', game, '--out', dest, local, `${item.model}_xray`], { maxBuffer: 16 * 1048576, timeout: 300000 });
          const { stdout } = await run(EXPORTER, ['grp', '--model', `${item.model}_xray`, local], { maxBuffer: 16 * 1048576, timeout: 300000 });
          let extra = new Map();
          if (item.doc) {
            try {
              poses ??= await loadPoses();
              const visual = await run(EXPORTER, ['grp', '--model', item.model, local], { maxBuffer: 16 * 1048576, timeout: 300000 });
              extra = crewParts(item.doc, visual.stdout, poses);
            } catch { /* the x-ray model without the extra crew */ }
          }
          const built = await buildGlb(path.join(dest, `${item.model}_xray.gltf`), stdout, extra);
          if (built) {
            const name = `${item.id}-${createHash('sha256').update(built.glb).digest('hex').slice(0, 12)}.glb`;
            await fs.writeFile(path.join(OUT, name), built.glb);
            index[item.id] = name; made++;
          }
          state[item.id] = item.tag;
        } catch { failed++; }
        await fs.rm(dest, { recursive: true, force: true });
      }
      await fs.rm(local, { force: true });
      await writeJson(path.join(CACHE, 'state.json'), state);
    }
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
  return `${Object.keys(index).length} vehicles, ${made} new x-ray models, ${failed} failed, ${todo.length - Math.min(todo.length, MAX)} left (${Math.round(bytes / 1048576)} MB downloaded)`;
}

await fs.mkdir(CACHE, { recursive: true });
const { index, from } = await liveIndex();
const before = JSON.stringify(index);
await writeJson(path.join(OUT, 'index.json'), index);
let summary;
try {
  summary = await sync(index);
  await writeJson(path.join(OUT, 'index.json'), index);
  await writeJson(path.join(CACHE, 'index.json'), index);
} catch (e) {
  summary = `${Object.keys(index).length} x-ray models kept (${from}); not synced: ${String(e.message).split('\n')[0]}`;
  await writeJson(path.join(OUT, 'index.json'), JSON.parse(before));
}
console.log(summary);
