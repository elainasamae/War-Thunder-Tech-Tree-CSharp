// Keeps the shot simulator's damage-model meshes (geometry/*.json, mesh/*.json) and the active
// /shot/rollback-20261111/ data catalogue in step with new game releases on the server, without
// needing an installed desktop client. Only missing or changed tank .grp packs (~4 MB each) are
// fetched from Gaijin's official launcher HTTPS web seeds and verified against the YUP SHA-1 list.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseYup, rankSeeds } from './sync-map-texture-pack.mjs';
import { readGrp } from './wt-collision.mjs';
import { loadArmorClasses, measureVehicleCollision } from './build-shot-geometry.mjs';

const MASTERS = ['https://yupmaster.gaijinent.com', 'https://yupmaster-proxy-01.gaijin.net', 'https://yupmaster-proxy-02.gaijin.net'];
const TANK_GRP_PATTERN = /^(?:patch\/)?content\/base\/res\/(?:tanks\/)?[^/]+\.grp$/;
const MAX_GRP_SIZE = 96 * 1024 * 1024;
const NATIONS = /^(?:germ|ussr|usa|us|uk|jp|cn|it|fr|sw|il)_/;

const sha1 = (buf) => createHash('sha1').update(buf).digest('hex');
const assert = (cond, msg) => { if (!cond) throw Error(msg); };
const stripNation = (s) => s.replace(NATIONS, '');

function commonPrefixLen(a, b) {
  const n = Math.min(a.length, b.length);
  let i = 0;
  while (i < n && a[i] === b[i]) i++;
  return i;
}

/**
 * Tank/base .grp entries from a parsed YUP manifest: base `content/` packs and their `patch/` copies both,
 * since a patch pack may carry only some resources of its base pack (2.63.0.9: patch/…/cn_vn_20.grp holds
 * just the x-ray model, vn_20_collision stays in the base pack). indexKnownPacks prefers the patch copy
 * of a model both hold.
 */
export function tankGrpEntries(manifest, expectedVersion, { allowPatchDrift = false } = {}) {
  const actualVersion = manifest?.info?.version?.toString() ?? '';
  assert(/^\d+\.\d+\.\d+\.\d+$/.test(actualVersion), 'Invalid YUP manifest version');
  if (expectedVersion) {
    if (allowPatchDrift) {
      const majorMinor = (v) => v.split('.').slice(0, 2).join('.');
      assert(majorMinor(actualVersion) === majorMinor(expectedVersion), `YUP version ${actualVersion} incompatible with ${expectedVersion}`);
    } else {
      assert(actualVersion === expectedVersion, `YUP version ${actualVersion} differs from datamine ${expectedVersion}`);
    }
  }
  const folder = manifest?.info?.name?.toString() ?? '';
  assert(/^[a-f0-9]{40}$/.test(folder), 'Invalid YUP web-seed folder');
  assert(Array.isArray(manifest?.info?.files), 'Missing YUP file list');

  const byLogicalPath = new Map();
  for (const record of manifest.info.files) {
    const file = Array.isArray(record.path) ? record.path.map((p) => p.toString()).join('/') : '';
    if (!TANK_GRP_PATTERN.test(file)) continue;
    if (!Number.isSafeInteger(record.length) || record.length < 64 || record.length > MAX_GRP_SIZE) continue;
    if (!Buffer.isBuffer(record.sha1) || record.sha1.length !== 20) continue;
    const isPatch = file.startsWith('patch/');
    const logical = isPatch ? file.slice('patch/'.length) : file;
    if (!byLogicalPath.has(file)) {
      byLogicalPath.set(file, {
        file,
        logical,
        isPatch,
        inTanksDir: logical.includes('/tanks/'),
        stem: path.basename(logical, '.grp'),
        size: record.length,
        sha1: record.sha1.toString('hex'),
      });
    }
  }
  return { version: actualVersion, folder, packs: [...byLogicalPath.values()] };
}

/** Ranks candidate .grp packs by filename affinity to (model, vehicleIds) so 1-2 header probes suffice. */
export function rankCandidatePacks(packs, model, vehicleIds = []) {
  const mCore = stripNation(model);
  const idCores = vehicleIds.map(stripNation);
  const scoreOf = (pack) => {
    const stem = pack.stem;
    const sCore = stripNation(stem);
    let score = pack.inTanksDir ? 100 : 0;
    if (pack.isPatch) score += 5;
    if (vehicleIds.includes(stem) || stem === model || stem.endsWith('_' + model)) score += 1000;
    else if (sCore === mCore || idCores.includes(sCore)) score += 900;
    else if (mCore.startsWith(sCore + '_') || sCore.startsWith(mCore + '_')) score += 700 + Math.min(sCore.length, mCore.length);
    else if (mCore.startsWith(sCore) || sCore.startsWith(mCore)) score += 600 + Math.min(sCore.length, mCore.length);
    else {
      const bestPrefix = Math.max(commonPrefixLen(sCore, mCore), ...idCores.map((c) => commonPrefixLen(sCore, c)));
      if (bestPrefix >= 4) score += 300 + bestPrefix * 10;
    }
    return score;
  };
  return [...packs]
    .map((pack) => ({ pack, score: scoreOf(pack) }))
    .sort((a, b) => b.score - a.score || a.pack.size - b.pack.size || a.pack.file.localeCompare(b.pack.file))
    .map((x) => x.pack);
}

/** Required byte length to read the entire GRP2 resource name directory cleanly. */
export function grpHeaderBytesNeeded(buf) {
  assert(buf.length >= 48 && buf.toString('latin1', 0, 4) === 'GRP2', 'Not a GRP2 pack');
  const namesOfs = buf.readUInt32LE(16), namesCnt = buf.readUInt32LE(20);
  const tabOfs = buf.readUInt32LE(32), tabCnt = buf.readUInt32LE(36);
  let need = Math.max(48, namesOfs + namesCnt * 4, tabOfs + tabCnt * 12);
  if (buf.length >= namesOfs + namesCnt * 4) {
    for (let i = 0; i < namesCnt; i++) {
      const o = buf.readInt32LE(namesOfs + i * 4);
      if (o >= 0) {
        if (o >= buf.length) return Math.max(need, o + 256);
        const nul = buf.indexOf(0, o);
        if (nul < 0) return Math.max(need, buf.length * 2);
        need = Math.max(need, nul + 1);
      }
    }
  }
  return need;
}

export function collisionModelsInHeader(buf) {
  const models = [];
  for (const r of readGrp(buf)) {
    if (r.name.endsWith('_collision')) models.push(r.name.slice(0, -10));
  }
  return [...new Set(models)];
}

async function limitedBody(response, maximum) {
  assert((response.ok || response.status === 206) && response.body, `HTTP ${response.status}`);
  const chunks = [];
  let count = 0;
  for await (const chunk of response.body) {
    count += chunk.length;
    assert(count <= maximum, `Response exceeds ${maximum} bytes`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function masterPost(endpoint, maximum, fetcher) {
  let last;
  for (const master of MASTERS) {
    try {
      const response = await fetcher(master + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'proj=warthunder',
        signal: AbortSignal.timeout(45000),
      });
      const bytes = await limitedBody(response, maximum);
      assert(bytes.toString('ascii') !== 'ERROR', 'Launcher metadata unavailable');
      return bytes;
    } catch (error) { last = error; }
  }
  throw last;
}

async function loadWebSeeds(fetcher) {
  const bytes = await masterPost('/launcher/cdn_conf.php', 256 * 1024, fetcher);
  const config = JSON.parse(bytes.toString('utf8'));
  assert(config.status === 'OK' && config.project === 'warthunder', 'Unexpected launcher CDN config');
  const seeds = [...new Set((config.seeds ?? []).filter((s) => s.https === 1).map((s) => {
    const url = new URL(s.url);
    assert(/(^|\.)cdn\.gaijin\.net$/.test(url.hostname) && !url.username && !url.password && !url.port, 'Unexpected CDN host');
    url.protocol = 'https:';
    return url.href.replace(/\/?$/, '/');
  }))];
  assert(seeds.length > 0, 'No HTTPS CDN seeds available');
  return seeds;
}

async function loadYupManifest(version, mapCacheDir, fetcher) {
  if (mapCacheDir && version) {
    const cached = path.join(mapCacheDir, `warthunder-${version}.yup`);
    if (existsSync(cached)) {
      try {
        const manifest = parseYup(await fs.readFile(cached));
        if (manifest?.info?.version?.toString() === version) return manifest;
      } catch { /* fall through to live fetch */ }
    }
  }
  const bytes = await masterPost('/yuitem/get_yup.php', 32 * 1024 * 1024, fetcher);
  return parseYup(bytes);
}

async function fetchPackHeaderModels(pack, { version, folder, seeds, fetcher }) {
  let rangeEnd = Math.min(65535, pack.size - 1);
  for (let pass = 0; pass < 3; pass++) {
    let buf, last;
    for (const seed of seeds.slice(0, 8)) {
      const url = `${seed}warthunder/${version}/${folder}/${pack.file}`;
      try {
        const res = await fetcher(url, {
          headers: { Range: `bytes=0-${rangeEnd}` },
          signal: AbortSignal.timeout(30000),
        });
        buf = await limitedBody(res, res.status === 200 ? pack.size : rangeEnd + 1);
        break;
      } catch (error) { last = error; }
    }
    if (!buf) throw last ?? Error(`Header fetch failed for ${pack.file}`);
    const needed = Math.min(pack.size, grpHeaderBytesNeeded(buf));
    if (buf.length >= needed) return collisionModelsInHeader(buf);
    rangeEnd = Math.min(pack.size - 1, Math.max(needed + 4096, (rangeEnd + 1) * 4 - 1));
  }
  throw Error(`GRP header exceeded probe bounds for ${pack.file}`);
}

async function fetchFullPack(pack, { version, folder, seeds, fetcher }) {
  // Resumed with Range requests across the answering seeds: a slow seed cut transfers off mid-pack
  // ("terminated", 2026-12-16), and restarting from byte 0 never finished.
  let last, got = 0;
  const chunks = [];
  for (let attempt = 0; attempt < 20 && got < pack.size; attempt++) {
    const url = `${seeds[attempt % Math.min(seeds.length, 10)]}warthunder/${version}/${folder}/${pack.file}`;
    try {
      const res = await fetcher(url, { headers: got ? { Range: `bytes=${got}-` } : {}, signal: AbortSignal.timeout(300000) });
      assert(got ? res.status === 206 : res.ok, `HTTP ${res.status}`);
      assert(res.body, 'No response body');
      for await (const chunk of res.body) {
        assert(got + chunk.length <= pack.size, `Response exceeds ${pack.size} bytes`);
        chunks.push(chunk); got += chunk.length;
      }
    } catch (error) { last = error; }
  }
  const bytes = Buffer.concat(chunks);
  if (bytes.length !== pack.size) throw last ?? Error(`Failed to download ${pack.file}`);
  assert(bytes.toString('latin1', 0, 4) === 'GRP2' && sha1(bytes) === pack.sha1, `GRP integrity mismatch for ${pack.file}`);
  return bytes;
}

async function readJsonOr(file, fallback) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return fallback; throw error; }
}

async function writeJsonAtomic(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  await fs.writeFile(tmp, JSON.stringify(value));
  await fs.rename(tmp, file);
}

export async function syncShotModels({
  dataDir = 'Data',
  cacheDir = process.env.SHOT_MODEL_CACHE || path.join(process.env.WORK_DIR || 'artifacts', 'shot-models'),
  mapCacheDir = process.env.MAP_TEXTURE_CACHE || path.join(process.env.WORK_DIR || 'artifacts', 'map-textures'),
  allowPatchDrift = false,
  fetcher = fetch,
  // Every rank since 2026-12-15 (the models page lists all ranks); SHOT_MIN_RANK=7 restores the old scope.
  minRank = Number(process.env.SHOT_MIN_RANK ?? 0),
  // SHOT_MAX_MODELS=n: measure at most n packs in this run (a first full sync in batches; the rest waits for the next run).
  maxModels = Number(process.env.SHOT_MAX_MODELS) || Infinity,
  // SHOT_FORCE=1: measure every vehicle again (after a decoder fix; e.g. 2026-12-16 shared packs took their first model).
  force = Boolean(process.env.SHOT_FORCE),
} = {}) {
  const shotDir = path.join(dataDir, 'shot');
  const rbDir = path.join(shotDir, 'rollback-20261111');
  const targetsData = JSON.parse(await fs.readFile(path.join(shotDir, 'targets.json'), 'utf8'));
  const attackersBytes = await fs.readFile(path.join(shotDir, 'attackers.json'));
  const damageModelBytes = await fs.readFile(path.join(shotDir, 'damage-model.json'));
  const damageModel = JSON.parse(damageModelBytes.toString('utf8'));
  const { datamine: commit, version } = targetsData;
  const armorClasses = loadArmorClasses(dataDir, commit, damageModel.classes ?? {});

  const rootIndex = await readJsonOr(path.join(shotDir, 'geometry/index.json'), { vehicles: [] });
  const rbIndex = await readJsonOr(path.join(rbDir, 'geometry/index.json'), { vehicles: [] });
  const rootSet = new Set(rootIndex.vehicles ?? []);
  const rbSet = new Set(rbIndex.vehicles ?? []);

  await fs.mkdir(cacheDir, { recursive: true });
  const headersFile = path.join(cacheDir, 'grp-headers.json');
  const measuredFile = path.join(cacheDir, 'measured-packs.json');
  const grpHeaders = await readJsonOr(headersFile, {});
  const measuredPacks = await readJsonOr(measuredFile, {});

  const manifest = await loadYupManifest(version, mapCacheDir, fetcher);
  const { version: yupVersion, folder, packs } = tankGrpEntries(manifest, version, { allowPatchDrift });
  const packByFile = new Map(packs.map((p) => [p.file, p]));

  const indexKnownPacks = () => {
    const map = new Map();
    for (const pack of packs) {
      const models = grpHeaders[pack.sha1];
      if (!Array.isArray(models)) continue;
      for (const m of models) {
        const prev = map.get(m);
        if (!prev || (pack.isPatch && !prev.isPatch)) map.set(m, pack);
      }
    }
    return map;
  };
  let knownModelToPack = indexKnownPacks();

  // Load vehicle documents for all targets (needed both for rollback datamine mirror and the rank checks).
  const docs = new Map();
  await fs.mkdir(path.join(rbDir, 'datamine'), { recursive: true });
  const rbTargets = [];
  for (const target of targetsData.targets) {
    const dmRel = target.dm;
    let srcFile = dmRel ? path.join(dataDir, dmRel) : '';
    if (!srcFile || !existsSync(srcFile)) {
      const fallback = dmRel ? path.join(rbDir, 'datamine', path.basename(dmRel)) : '';
      if (fallback && existsSync(fallback)) srcFile = fallback;
      else throw Error(`Missing referenced vehicle datamine file for ${target.id}: ${dmRel}`);
    }
    const baseName = path.basename(srcFile);
    const dstFile = path.join(rbDir, 'datamine', baseName);
    if (path.resolve(srcFile) !== path.resolve(dstFile)) await fs.copyFile(srcFile, dstFile);
    if ((target.rank ?? 0) >= minRank) docs.set(target.id, JSON.parse(await fs.readFile(srcFile, 'utf8')));
    rbTargets.push({ ...target, dm: `/shot/rollback-20261111/datamine/${baseName}` });
  }

  // Determine which vehicles of the synced ranks are missing or have an updated .grp pack in the official YUP.
  const todoByModel = new Map();
  const rank7Targets = targetsData.targets.filter((t) => (t.rank ?? 0) >= minRank);
  for (const target of rank7Targets) {
    const doc = docs.get(target.id);
    const model = doc?.model;
    if (!model) continue;
    const inBoth = rootSet.has(target.id) && rbSet.has(target.id);
    const prev = measuredPacks[target.id];
    let needsMeasure = !inBoth || force;
    if (!needsMeasure && prev) {
      // The pack that holds the model now (base and patch copies are both listed).
      const currentPack = knownModelToPack.get(model) ?? packByFile.get(prev.file);
      if (prev.model !== model || (currentPack && currentPack.sha1 !== prev.sha1)) needsMeasure = true;
    } else if (!needsMeasure && !prev) {
      const known = knownModelToPack.get(model);
      if (known) measuredPacks[target.id] = { model, file: known.file, sha1: known.sha1 };
    }
    if (needsMeasure) {
      const group = todoByModel.get(model) ?? [];
      group.push({ target, doc });
      todoByModel.set(model, group);
    }
  }

  let seeds;
  let probedHeaders = 0, downloadedPacks = 0, generatedVehicles = 0;
  const skippedModels = [];
  let processedModels = 0;

  for (const [model, items] of todoByModel) {
    if (processedModels++ >= maxModels) break;
    knownModelToPack = indexKnownPacks();
    let pack = knownModelToPack.get(model);
    if (!pack) {
      seeds ??= await rankSeeds(await loadWebSeeds(fetcher), `warthunder/${yupVersion}/${folder}/${packs[0].file}`, fetcher);
      const unindexed = packs.filter((p) => !Array.isArray(grpHeaders[p.sha1]));
      const candidates = rankCandidatePacks(unindexed, model, items.map((x) => x.target.id));
      for (const candidate of candidates) {
        const models = await fetchPackHeaderModels(candidate, { version: yupVersion, folder, seeds, fetcher });
        grpHeaders[candidate.sha1] = models;
        probedHeaders++;
        if (models.includes(model)) {
          pack = candidate;
          break;
        }
      }
      // Periodically persist discovered headers so retries never re-probe.
      if (probedHeaders > 0) await writeJsonAtomic(headersFile, grpHeaders);
    }
    if (!pack) {
      skippedModels.push({ model, vehicles: items.map((x) => x.target.id) });
      continue;
    }
    seeds ??= await rankSeeds(await loadWebSeeds(fetcher), `warthunder/${yupVersion}/${folder}/${pack.file}`, fetcher);
    const packBytes = await fetchFullPack(pack, { version: yupVersion, folder, seeds, fetcher });
    downloadedPacks++;
    if (!Array.isArray(grpHeaders[pack.sha1])) {
      grpHeaders[pack.sha1] = collisionModelsInHeader(packBytes);
      await writeJsonAtomic(headersFile, grpHeaders);
    }

    for (const { target, doc } of items) {
      // One pack the decoder cannot read (another compression, an older stream) must not stop the whole sync.
      let measured;
      try { measured = measureVehicleCollision(doc, packBytes, armorClasses); }
      catch (error) { skippedModels.push({ model, vehicles: [target.id], pack: pack.file, reason: String(error?.message ?? error) }); continue; }
      if (!measured || !measured.mesh?.parts?.length) {
        skippedModels.push({ model, vehicles: [target.id], reason: 'empty-collision-geometry' });
        continue;
      }
      const { mesh, ...geometry } = measured;
      for (const baseDir of [shotDir, rbDir]) {
        await writeJsonAtomic(path.join(baseDir, 'geometry', `${target.id}.json`), geometry);
        await writeJsonAtomic(path.join(baseDir, 'mesh', `${target.id}.json`), mesh);
      }
      rootSet.add(target.id);
      rbSet.add(target.id);
      measuredPacks[target.id] = { model, file: pack.file, sha1: pack.sha1 };
      generatedVehicles++;
    }
    await writeJsonAtomic(measuredFile, measuredPacks);
  }

  // Record known pack hashes for already-indexed vehicles whenever headers are now available.
  knownModelToPack = indexKnownPacks();
  for (const target of rank7Targets) {
    if (measuredPacks[target.id]) continue;
    const model = docs.get(target.id)?.model;
    const known = model && knownModelToPack.get(model);
    if (known) measuredPacks[target.id] = { model, file: known.file, sha1: known.sha1 };
  }
  await writeJsonAtomic(headersFile, grpHeaders);
  await writeJsonAtomic(measuredFile, measuredPacks);

  const mergedVehicles = [...new Set([...rootSet, ...rbSet])].sort();
  assert(mergedVehicles.length >= Math.max(rootIndex.vehicles?.length ?? 0, rbIndex.vehicles?.length ?? 0),
    'Refusing to shrink shot geometry vehicle index');

  const generatedAt = new Date().toISOString();
  await writeJsonAtomic(path.join(shotDir, 'geometry/index.json'), {
    generatedAt, datamine: commit, version,
    source: 'game damage models (measured values; meshes in Data/shot/mesh)',
    vehicles: mergedVehicles,
  });
  await writeJsonAtomic(path.join(rbDir, 'geometry/index.json'), {
    generatedAt, datamine: commit, version,
    source: 'game damage models (measured values; meshes in Data/shot/rollback-20261111/mesh)',
    vehicles: mergedVehicles,
  });
  await writeJsonAtomic(path.join(rbDir, 'targets.json'), {
    generatedAt: targetsData.generatedAt ?? generatedAt,
    datamine: commit,
    version,
    targets: rbTargets,
  });
  await fs.writeFile(path.join(rbDir, 'attackers.json'), attackersBytes);
  await fs.writeFile(path.join(rbDir, 'damage-model.json'), damageModelBytes);

  return {
    version,
    yupVersion,
    datamine: commit,
    rank7Targets: rank7Targets.length,
    minRank,
    pendingModels: Math.max(0, todoByModel.size - maxModels),
    indexedVehicles: mergedVehicles.length,
    generatedVehicles,
    downloadedPacks,
    probedHeaders,
    skippedModels,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dataDirIdx = process.argv.indexOf('--data-dir');
  const dataDir = dataDirIdx >= 0 && process.argv[dataDirIdx + 1] ? process.argv[dataDirIdx + 1] : 'Data';
  const allowPatchDrift = process.argv.includes('--allow-patch-drift') || Boolean(process.env.ALLOW_YUP_PATCH_DRIFT);
  const summary = await syncShotModels({ dataDir, allowPatchDrift });
  console.log(JSON.stringify(summary));
}
