import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import {
  createPresetReader,
  mapConcurrent,
  gamePresets,
} from '../tools/update-loadout-game-presets.mjs';
const run = promisify(execFile),
  commit = 'a'.repeat(40);
async function temporary(t) {
  const dir = await fs.mkdtemp(join(tmpdir(), 'wt-preset-test-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return dir;
}

test('preset reads coalesce, reuse disk, and cache 404 across runs without caching transport failure', async (t) => {
  const cacheDir = await temporary(t);
  let calls = 0;
  const source = createPresetReader(commit, {
    cacheDir,
    fetchImpl: async (url) => {
      calls++;
      return url.endsWith('missing.blkx')
        ? new Response('', { status: 404 })
        : new Response('{"value":7}');
    },
  });
  assert.deepEqual(
    await Promise.all(Array.from({ length: 20 }, () => source.json('a.blkx'))),
    Array(20).fill({ value: 7 }),
  );
  assert.equal(calls, 1);
  assert.equal(await source.json('missing.blkx'), null);
  assert.equal(await source.json('missing.blkx'), null);
  const second = createPresetReader(commit, {
    cacheDir,
    fetchImpl: () => {
      throw Error('must stay offline');
    },
  });
  assert.deepEqual(await second.json('a.blkx'), { value: 7 });
  assert.equal(await second.json('missing.blkx'), null);
  assert.equal(calls, 2);
  let failures = 0;
  const failing = createPresetReader(commit, {
    cacheDir,
    sleep: async () => {},
    fetchImpl: async () => {
      failures++;
      throw Error('unavailable');
    },
  });
  await assert.rejects(failing.json('error.blkx'), /unavailable/);
  assert.equal(failures, 4);
  await assert.rejects(fs.access(join(cacheDir, 'error.blkx.missing')));
});

test('preset request fanout is limited and preserves immutable source commit', async (t) => {
  let active = 0,
    peak = 0;
  const urls = [];
  const source = createPresetReader(commit, {
    cacheDir: await temporary(t),
    concurrency: 3,
    fetchImpl: async (url) => {
      urls.push(url);
      peak = Math.max(peak, ++active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      return new Response('{}');
    },
  });
  await Promise.all(Array.from({ length: 15 }, (_, n) => source.json(`${n}.blkx`)));
  assert.equal(peak, 3);
  assert.equal(urls.length, 15);
  assert.ok(urls.every((url) => url.includes(`/${commit}/`)));
});

test('corrupt JSON is rejected and never committed to the cache', async (t) => {
  const cacheDir = await temporary(t);
  const source = createPresetReader(commit, {
    cacheDir,
    sleep: async () => {},
    fetchImpl: async () => new Response('{'),
  });
  await assert.rejects(source.json('broken.blkx'));
  await assert.rejects(fs.access(join(cacheDir, 'broken.blkx')));
});

test('bounded workers visit all items once and reject invalid limits', async () => {
  const seen = [];
  let active = 0,
    peak = 0;
  await mapConcurrent([1, 2, 3, 4, 5], 2, async (n) => {
    peak = Math.max(peak, ++active);
    await new Promise((r) => setTimeout(r, 1));
    seen.push(n);
    active--;
  });
  assert.equal(peak, 2);
  assert.deepEqual(seen.sort(), [1, 2, 3, 4, 5]);
  await assert.rejects(
    mapConcurrent([1], 0, () => {}),
    /Invalid concurrency/,
  );
});

test('prefetched game presets preserve order, counts and rules; slot stores are reused', async () => {
  let containers = 0;
  const model = {
    WeaponSlots: {
      WeaponSlot: [
        {
          index: 1,
          WeaponPreset: [
            {
              name: 'pod',
              Weapon: { blk: 'weapons/containers/pod.blk', bullets: 2 },
              BannedWeaponPreset: { slot: 1, preset: 'pod' },
            },
          ],
        },
      ],
    },
    weapon_presets: {
      preset: [
        { name: 'slow_default', blk: 'slow' },
        { name: 'fast', blk: 'fast' },
      ],
    },
  };
  const output = await gamePresets(
    model,
    () => ({ en: 'Rocket', zh: 'Rocket' }),
    async (blk) => {
      if (blk === 'slow') await new Promise((r) => setTimeout(r, 10));
      return { Weapon: { slot: 1, preset: 'pod' } };
    },
    async () => {
      containers++;
      return { container: true, blk: 'weapons/rocket.blk', bullets: 7 };
    },
  );
  assert.deepEqual(
    output.presets.map((p) => p.id),
    ['slow_default', 'fast'],
  );
  assert.equal(output.presets[0].weapons[0].count, 14);
  assert.equal(output.rules[0].excludes[0].name, '14 × Rocket');
  assert.equal(containers, 1);
});

test('CLI leaves original output byte-for-byte unchanged when one model fails', async (t) => {
  const dir = await temporary(t),
    dataDir = join(dir, 'Data');
  await fs.mkdir(join(dataDir, 'datamine/vehicles'), { recursive: true });
  const cacheDir = join(dir, `artifacts/datamine-expanded/cache/${commit}/presets`);
  await fs.mkdir(cacheDir, { recursive: true });
  await fs.writeFile(
    join(cacheDir, 'lang.vromfs.bin_u__lang__units_weaponry.csv'),
    '"key";"<English>";"<Chinese>"\n',
  );
  const original = JSON.stringify({
    vehicles: { plane: { slot_count: 1, game_presets: [{ id: 'keep' }], slot_rules: ['keep'] } },
  });
  await fs.writeFile(join(dataDir, 'aircraft-loadouts.json'), original);
  await fs.writeFile(
    join(dataDir, 'datamine/vehicles/index.json'),
    JSON.stringify({
      entries: [{ id: 'plane', group: 'aircraft', detailUrl: '/missing-model.json' }],
    }),
  );
  await assert.rejects(
    run(process.execPath, [resolve('tools/update-loadout-game-presets.mjs')], {
      cwd: dir,
      env: { ...process.env, DATAMINE_COMMIT: commit },
    }),
    /Game presets incomplete/,
  );
  assert.equal(await fs.readFile(join(dataDir, 'aircraft-loadouts.json'), 'utf8'), original);
});
