import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gzip, brotliCompress } from 'node:zlib';
import { promisify } from 'node:util';

export const POLICY = '20261113-game-first-v1';
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export function needsUpdate(indices, head, manifest, force = false) {
  return force || indices.some(index => index.commit !== head) || manifest?.policy_revision !== POLICY;
}
export async function refreshCompressed(file) {
  const bytes = await fs.readFile(file);
  await fs.writeFile(file + '.gz', await promisify(gzip)(bytes));
  // Nginx may prefer a stale Brotli sidecar if one was deployed earlier.
  try { await fs.access(file + '.br'); await fs.writeFile(file + '.br', await promisify(brotliCompress)(bytes)); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
/** `kept`: files of the live release that a skipped step left as they were; they may come from an older game version. */
export async function writeSyncManifest(release, { commit, version, files, steps, kept = [] }) {
  const outputs = {};
  for (const file of [...new Set(files)].sort()) {
    const bytes = await fs.readFile(path.join(release, file));
    const data = JSON.parse(bytes.toString('utf8'));
    if (!kept.includes(file)) assertProvenance(data, commit, file);
    outputs[file] = sha256(bytes);
  }
  const specs = JSON.parse(await fs.readFile(path.join(release, 'vehicle-specifications.json'), 'utf8'));
  const manifest = {
    schema: 1, policy_revision: POLICY, policy: 'game-first-wiki-fallback',
    repository: 'gszabi99/War-Thunder-Datamine', commit, version,
    published_at: new Date().toISOString(), steps, outputs, ...(kept.length ? { kept: [...kept].sort() } : {}),
    specification_sources: Object.values(specs.vehicles).reduce((out, v) => { const key = v.source || 'wiki'; out[key] = (out[key] || 0) + 1; return out; }, {}),
    notes: ['游戏配置中可可靠提取的参数优先，缺少的项目保留官方 Wiki 数据。',
      '官方 Wiki 分批刷新；飞行性能等引擎相关数值不作无依据推算。',
      '游戏文件来自公开拆包仓库，游戏更新至仓库更新之间可能存在延迟。',
      '玩家战绩、市场与账号等实时服务不属于游戏配置同步范围。'],
  };
  await fs.writeFile(path.join(release, 'game-data-sync.json'), JSON.stringify(manifest, null, 2) + '\n');
  await refreshCompressed(path.join(release, 'game-data-sync.json'));
  return manifest;
}

export function assertProvenance(data, commit, file = 'data') {
  for (const [name, value] of Object.entries(data)) {
    const references = typeof value === 'string' && /(?:commit|revision|datamine)$/.test(name) ? [value]
      : value && !Array.isArray(value) && typeof value === 'object'
        ? ['commit', 'revision', 'source_revision'].map(key => value[key]) : [];
    for (const reference of references)
      if (typeof reference === 'string' && /^[a-f0-9]{40}$/.test(reference) && reference !== commit)
        throw Error(`Mixed game provenance: ${file}.${name} (${reference})`);
  }
}

export async function pruneCustomLoadouts(directory, catalogs) {
  const root = await fs.realpath(directory);
  const keep = new Set(catalogs.flatMap(catalog => Object.values(catalog?.vehicles ?? {}).map(value => value.url))
    .filter(url => typeof url === 'string' && /^\/custom-loadouts\/[a-zA-Z0-9_.-]+-[a-f0-9]{16}\.json$/.test(url))
    .map(url => path.basename(url)));
  if (!keep.size) throw Error('Refusing to prune custom loadouts without a valid catalog');
  const removed = [];
  for (const entry of await fs.readdir(root, { withFileTypes: true })) {
    if (!entry.isFile() || !/^[a-zA-Z0-9_.-]+-[a-f0-9]{16}\.json(?:\.gz|\.br)?$/.test(entry.name)) continue;
    if (keep.has(entry.name.replace(/\.(?:gz|br)$/, ''))) continue;
    const target = path.join(root, entry.name);
    if (path.dirname(await fs.realpath(target)) !== root) throw Error('Unsafe custom-loadout cleanup path');
    await fs.unlink(target); removed.push(entry.name);
  }
  return removed;
}

/** Only direct real directories inside releases; never follow symlinks during pruning. */
export async function pruneReleases(root, current, rollback) {
  const releases = await fs.realpath(path.join(root, 'releases'));
  const retained = await Promise.all([current, rollback].map(keep => fs.realpath(keep)));
  for (const keep of retained)
    if (path.dirname(keep) !== releases) throw Error('Unsafe retained release path');
  const removed = [];
  for (const entry of await fs.readdir(releases, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^\d{8}-[a-zA-Z0-9._-]+$/.test(entry.name)) continue;
    const target = path.join(releases, entry.name);
    const resolved = await fs.realpath(target);
    if (retained.includes(resolved)) continue;
    if (path.dirname(resolved) !== releases) throw Error('Unsafe release cleanup path');
    await fs.rm(target, { recursive: true, force: true });
    removed.push(entry.name);
  }
  return removed;
}
