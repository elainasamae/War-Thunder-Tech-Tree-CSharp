import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, brotliDecompressSync } from 'node:zlib';
import { POLICY, needsUpdate, refreshCompressed, pruneReleases, assertProvenance, writeSyncManifest } from '../tools/game-sync-publication.mjs';

test('same-version hotfixes, mixed snapshots and policy changes trigger refresh', () => {
  const index = { commit: 'old', version: '2.61.0.15' }, manifest = { policy_revision: POLICY };
  assert.equal(needsUpdate([index], 'new', manifest), true);
  assert.equal(needsUpdate([index], 'old', manifest), false);
  assert.equal(needsUpdate([index], 'old', null), true);
  assert.equal(needsUpdate([index], 'old', manifest, true), true);
  assert.equal(needsUpdate([index, { commit: 'new' }], 'old', manifest), true);
});
test('final validation catches stale embedded game sources while allowing official Wiki metadata', () => {
  const sha='a'.repeat(40),old='b'.repeat(40);
  assert.doesNotThrow(()=>assertProvenance({source:'Official Wiki',game_source:{commit:sha}},sha));
  assert.throws(()=>assertProvenance({game_source:{commit:old}},sha),/Mixed game provenance/);
  assert.throws(()=>assertProvenance({battle_zone_damage:{source_revision:old}},sha),/Mixed game provenance/);
  assert.throws(()=>assertProvenance({game_data_commit:old},sha),/Mixed game provenance/);
});
test('files that a skipped step left as they were may be older, all others may not', async () => {
  const sha = 'a'.repeat(40), old = 'b'.repeat(40), release = await fs.mkdtemp(join(tmpdir(), 'wt-kept-'));
  try {
    await fs.mkdir(join(release, 'shot/geometry'), { recursive: true });
    await fs.writeFile(join(release, 'vehicle-specifications.json'), JSON.stringify({ vehicles: { a: { source: 'game' } } }));
    await fs.writeFile(join(release, 'shot/targets.json'), JSON.stringify({ datamine: sha }));
    await fs.writeFile(join(release, 'shot/geometry/index.json'), JSON.stringify({ datamine: old }));
    const run = { commit: sha, version: '2.63.0.45', files: ['shot/targets.json', 'shot/geometry/index.json'], steps: [] };
    await assert.rejects(writeSyncManifest(release, run), /Mixed game provenance: shot\/geometry\/index.json/);
    const manifest = await writeSyncManifest(release, { ...run, kept: ['shot/geometry/index.json'] });
    assert.deepEqual(manifest.kept, ['shot/geometry/index.json']);
    assert.deepEqual(Object.keys(manifest.outputs), ['shot/geometry/index.json', 'shot/targets.json']);
    await fs.writeFile(join(release, 'shot/targets.json'), JSON.stringify({ datamine: old }));
    await assert.rejects(writeSyncManifest(release, { ...run, kept: ['shot/geometry/index.json'] }), /shot\/targets.json/);
  } finally {
    await fs.rm(release, { recursive: true, force: true });
  }
});
test('updated data replaces stale gzip and Brotli sidecars', async () => {
  const root = await fs.mkdtemp(join(tmpdir(), 'wt-sync-compression-'));
  try {
    const file = join(root, 'data.json');
    await fs.writeFile(file, '{"new":true}'); await fs.writeFile(file+'.gz', 'stale'); await fs.writeFile(file+'.br', 'stale');
    await refreshCompressed(file);
    assert.equal(gunzipSync(await fs.readFile(file+'.gz')).toString(), '{"new":true}');
    assert.equal(brotliDecompressSync(await fs.readFile(file+'.br')).toString(), '{"new":true}');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
test('cleanup keeps current plus rollback and never deletes outside the release directory', async () => {
  const root = await fs.mkdtemp(join(tmpdir(), 'wt-sync-prune-'));
  try {
    const releases = join(root, 'releases'); await fs.mkdir(releases);
    const names = ['20261113-current', '20261113-rollback', '20261112-old', 'manual-files'];
    for (const name of names) await fs.mkdir(join(releases,name));
    await assert.rejects(pruneReleases(root, root, join(releases,names[1])), /Unsafe/);
    assert.deepEqual(await pruneReleases(root, join(releases,names[0]), join(releases,names[1])), ['20261112-old']);
    assert.deepEqual((await fs.readdir(releases)).sort(), [names[0],names[1],names[3]].sort());
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
