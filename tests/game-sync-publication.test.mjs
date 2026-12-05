import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, brotliDecompressSync } from 'node:zlib';
import { POLICY, needsUpdate, refreshCompressed, pruneReleases, assertProvenance } from '../tools/game-sync-publication.mjs';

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
