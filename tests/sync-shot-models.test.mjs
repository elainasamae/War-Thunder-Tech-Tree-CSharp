import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { parseYup } from '../tools/sync-map-texture-pack.mjs';
import { tankGrpEntries, rankCandidatePacks, syncShotModels } from '../tools/sync-shot-models.mjs';

const sha1 = (b) => createHash('sha1').update(b).digest('hex');
const bencode = (v) => Buffer.isBuffer(v)
  ? Buffer.concat([Buffer.from(v.length + ':'), v])
  : typeof v === 'string' ? bencode(Buffer.from(v))
    : typeof v === 'number' ? Buffer.from('i' + v + 'e')
      : Array.isArray(v) ? Buffer.concat([Buffer.from('l'), ...v.map(bencode), Buffer.from('e')])
        : Buffer.concat([Buffer.from('d'), ...Object.entries(v).flatMap(([k, x]) => [bencode(k), bencode(x)]), Buffer.from('e')]);

/** Builds a minimal valid GRP2 pack containing `<model>_collision` (v3 zstd quad-BLAS). */
function buildSyntheticGrp(model, thicknessMarker = 1) {
  const nodeSpecs = [
    { name: 'cls_body', verts: [[-3, 0.5, -1.5], [3, 0.5, -1.5], [3, 1.8, -1.5], [-3, 0.5, 1.5], [3, 0.5, 1.5], [3, 1.8, 1.5]] },
    { name: 'body_front_dm', verts: [[2.9 * thicknessMarker, 0.5, -1.4], [3, 0.5, 1.4], [2.5, 1.7, 0]] },
    { name: 'driver_dm', verts: [[1.2, 0.7, 0.2], [1.6, 0.7, 0.6], [1.4, 1.4, 0.4]] },
  ];
  const chunks = [];
  const u8 = (v) => { const b = Buffer.alloc(1); b[0] = v; chunks.push(b); };
  const u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16LE(v); chunks.push(b); };
  const i16 = (v) => { const b = Buffer.alloc(2); b.writeInt16LE(v); chunks.push(b); };
  const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); chunks.push(b); };
  const f32 = (v) => { const b = Buffer.alloc(4); b.writeFloatLE(v); chunks.push(b); };
  const f32s = (arr) => arr.forEach(f32);

  // Collision stream header
  f32s(new Array(8).fill(0)); // spheres
  f32s([-3, 0.5, -1.5, 3, 1.8, 1.5]); // bbox
  f32(0); u32(0);

  // Name table (leading NUL so offset 0 is empty)
  const nameParts = [Buffer.from([0])];
  const nameOfs = [];
  let curOfs = 1;
  for (const n of nodeSpecs) {
    nameOfs.push(curOfs);
    const nb = Buffer.from(n.name + '\0', 'latin1');
    nameParts.push(nb);
    curOfs += nb.length;
  }
  const namesBuf = Buffer.concat(nameParts);

  const counts = [nodeSpecs.length, nodeSpecs.length, 0, 0, 0, 0, 0, 0, 0, namesBuf.length, 0];
  counts.forEach(u32);
  chunks.push(Buffer.alloc(nodeSpecs.length * 8)); // bind records

  for (let i = 0; i < nodeSpecs.length; i++) {
    const trisCount = nodeSpecs[i].verts.length / 3;
    u32(nameOfs[i]); u32(trisCount * 3); u16(0); i16(0); u16(0); u16(0); u16(0); u8(0); u8(0);
    f32s([-3, 0.5, -1.5, 3, 1.8, 1.5]); f32(3);
  }
  // Identity 4x3 authored TMs
  for (let i = 0; i < nodeSpecs.length; i++) f32s([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);

  // Per-node quad-BLAS streams
  for (const n of nodeSpecs) {
    f32s([1, 1, 1]); // scale
    f32s([1, 1, 1]); // invScale
    f32s([-10, -10, -10]); // bmin
    u32(0x694c4264); // 'dBLi'
    u16(1); u8(8); u8(8); u32(0); u32(n.verts.length);
    f32s([-3, 0.5, -1.5, 3, 1.8, 1.5]);
    for (const [x, y, z] of n.verts) {
      const qx = BigInt(Math.round((x + 10) * 32));
      const qy = BigInt(Math.round((y + 10) * 32));
      const qz = BigInt(Math.round((z + 10) * 32));
      const raw = qx | (qy << 21n) | (qz << 42n);
      const vb = Buffer.alloc(8);
      vb.writeUInt32LE(Number(raw & 0xffffffffn), 0);
      vb.writeUInt32LE(Number((raw >> 32n) & 0xffffffffn), 4);
      chunks.push(vb);
    }
    // One SHORT_LEAF (0xfe) per triangle: o1 = 1, o2 = 2, o3 = 2 (single triangle)
    for (let base = 0; base < n.verts.length; base += 3) {
      u8(0xfe);
      const w0 = (1 & 0x1fff) | ((2 & 0x1fff) << 13) | ((2 & 0x1f) << 26);
      const w1 = (base & 0xffffff) | (((2 >> 5) & 0xff) << 24);
      u32(w0); u32(w1);
    }
  }
  chunks.push(namesBuf);

  const compressed = zlib.zstdCompressSync(Buffer.concat(chunks));
  const resHeader = Buffer.alloc(8);
  resHeader.writeUInt32LE(0xace50003, 0);
  resHeader.writeUInt32LE(compressed.length, 4);
  const resBody = Buffer.concat([resHeader, compressed]);

  // GRP2 header: 48 bytes header + 4 bytes name ptr + 12 bytes resource entry + name string
  const resName = Buffer.from(`${model}_collision\0`, 'latin1');
  const namesTabOfs = 48;
  const resTabOfs = 52;
  const strOfs = 64;
  const dataOfs = strOfs + resName.length;
  const grpHead = Buffer.alloc(dataOfs);
  grpHead.write('GRP2', 0, 'latin1');
  grpHead.writeUInt32LE(namesTabOfs, 16); grpHead.writeUInt32LE(1, 20);
  grpHead.writeUInt32LE(resTabOfs, 32); grpHead.writeUInt32LE(1, 36);
  grpHead.writeInt32LE(strOfs, namesTabOfs);
  grpHead.writeUInt32LE(0, resTabOfs);
  grpHead.writeUInt32LE(dataOfs, resTabOfs + 4);
  grpHead.writeUInt16LE(0, resTabOfs + 8);
  resName.copy(grpHead, strOfs);
  return Buffer.concat([grpHead, resBody]);
}

test('tankGrpEntries lists base and patch/ packs (a patch may hold only some models) and enforces version matching', () => {
  const baseGrp = buildSyntheticGrp('leopard_2a8', 1);
  const patchGrp = buildSyntheticGrp('leopard_2a8', 0.95);
  const yup = parseYup(bencode({
    info: {
      version: '2.63.0.12',
      name: 'b'.repeat(40),
      files: [
        { length: baseGrp.length, path: ['content', 'base', 'res', 'tanks', 'germ_leopard_2a8.grp'], sha1: Buffer.from(sha1(baseGrp), 'hex') },
        { length: patchGrp.length, path: ['patch', 'content', 'base', 'res', 'tanks', 'germ_leopard_2a8.grp'], sha1: Buffer.from(sha1(patchGrp), 'hex') },
        { length: 128, path: ['content.hq', 'uhq_vehicles', 'res', 'uhq.dxp.bin'], sha1: Buffer.alloc(20, 1) },
      ],
    },
  }));
  const { packs } = tankGrpEntries(yup, '2.63.0.12');
  assert.equal(packs.length, 2);
  const patch = packs.find((p) => p.isPatch);
  assert.equal(patch.file, 'patch/content/base/res/tanks/germ_leopard_2a8.grp');
  assert.equal(patch.sha1, sha1(patchGrp));
  assert.equal(packs.find((p) => !p.isPatch).sha1, sha1(baseGrp));
  assert.throws(() => tankGrpEntries(yup, '2.63.0.11'), /differs from datamine/);
  assert.equal(tankGrpEntries(yup, '2.63.0.11', { allowPatchDrift: true }).version, '2.63.0.12');
  assert.throws(() => tankGrpEntries(yup, '2.61.0.71', { allowPatchDrift: true }), /incompatible/);
});

test('rankCandidatePacks prioritises exact stem, shared model suffix and family prefix', () => {
  const mk = (stem, isPatch = false) => ({
    file: `${isPatch ? 'patch/' : ''}content/base/res/tanks/${stem}.grp`,
    logical: `content/base/res/tanks/${stem}.grp`,
    isPatch, inTanksDir: true, stem, size: 1000, sha1: '0'.repeat(40),
  });
  const list = [mk('ussr_t_90m'), mk('jp_type_90'), mk('germ_leopard_2a8', true), mk('usa_sl_amraam')];
  assert.equal(rankCandidatePacks(list, 'leopard_2a8', ['sw_leopard_2a8no'])[0].stem, 'germ_leopard_2a8');
  assert.equal(rankCandidatePacks(list, 'type_90b', ['jp_type_90b'])[0].stem, 'jp_type_90');
  assert.equal(rankCandidatePacks(list, 'sl_amraam_fcs', ['us_nasams_fcs'])[0].stem, 'usa_sl_amraam');
});

test('syncShotModels fetches only missing or updated packs via Range probes and updates rollback-20261111', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wt-sync-shot-'));
  try {
    const dataDir = path.join(tmp, 'Data');
    const cacheDir = path.join(tmp, 'cache');
    const mapCacheDir = path.join(tmp, 'map-cache');
    const commit = 'c'.repeat(40);
    let currentVersion = '2.63.0.12';
    let currentGrp = buildSyntheticGrp('new_mbt_2027', 1);
    const unrelatedGrp = buildSyntheticGrp('other_tank', 1);

    await fs.mkdir(path.join(dataDir, `datamine/vehicles/${commit}`), { recursive: true });
    await fs.mkdir(path.join(dataDir, 'shot/geometry'), { recursive: true });
    await fs.mkdir(path.join(dataDir, 'shot/rollback-20261111/geometry'), { recursive: true });

    const vehicleDoc = {
      model: 'new_mbt_2027',
      tank_crew: { driver: { dmPart: 'driver_dm' } },
      DamageParts: { hull: { armorClass: 'RHA_tank_modern', body_front_dm: { armorThickness: 80 } } },
    };
    const dmUrl = `/datamine/vehicles/${commit}/11223344556677889900aabb.json`;
    await fs.writeFile(path.join(dataDir, dmUrl), JSON.stringify(vehicleDoc));

    const writeTargets = async (ver) => {
      await fs.writeFile(path.join(dataDir, 'shot/targets.json'), JSON.stringify({
        generatedAt: '2026-12-15T12:00:00.000Z',
        datamine: commit,
        version: ver,
        targets: [{ id: 'germ_new_mbt_2027', name: 'New MBT', rank: 8, crew: ['driver'], armor: {}, era: {}, dm: dmUrl }],
      }));
    };
    await writeTargets(currentVersion);
    await fs.writeFile(path.join(dataDir, 'shot/attackers.json'), JSON.stringify({ datamine: commit, version: currentVersion, attackers: [{ id: 'a1' }], bullets: {} }));
    await fs.writeFile(path.join(dataDir, 'shot/damage-model.json'), JSON.stringify({ datamine: commit, version: currentVersion, ricochet: { ap: [] }, classes: { RHA_tank_modern: {} } }));
    await fs.writeFile(path.join(dataDir, 'shot/geometry/index.json'), JSON.stringify({ vehicles: ['existing_tank'] }));
    await fs.writeFile(path.join(dataDir, 'shot/rollback-20261111/geometry/index.json'), JSON.stringify({ vehicles: ['existing_tank'] }));

    let rangeHits = 0, fullHits = 0;
    const fetcher = async (url, opts = {}) => {
      if (url.endsWith('/get_yup.php')) {
        return new Response(bencode({
          info: {
            version: currentVersion,
            name: 'd'.repeat(40),
            files: [
              { length: unrelatedGrp.length, path: ['content', 'base', 'res', 'tanks', 'ussr_other.grp'], sha1: Buffer.from(sha1(unrelatedGrp), 'hex') },
              { length: currentGrp.length, path: ['patch', 'content', 'base', 'res', 'tanks', 'germ_new_mbt_2027.grp'], sha1: Buffer.from(sha1(currentGrp), 'hex') },
            ],
          },
        }));
      }
      if (url.endsWith('/cdn_conf.php')) {
        return Response.json({ status: 'OK', project: 'warthunder', seeds: [{ url: 'https://seed-01.cdn.gaijin.net/content/', https: 1 }] });
      }
      const packBuf = url.endsWith('germ_new_mbt_2027.grp') ? currentGrp : unrelatedGrp;
      // rankSeeds' one-byte probe of each seed is not a pack header probe.
      if (opts.headers?.Range === 'bytes=0-0') return new Response(packBuf.subarray(0, 1), { status: 206 });
      if (opts.headers?.Range) {
        rangeHits++;
        return new Response(packBuf.subarray(0, 65536), { status: 206 });
      }
      fullHits++;
      return new Response(packBuf, { status: 200 });
    };

    // 1. First sync: finds germ_new_mbt_2027.grp on first Range probe, downloads it once, writes both directories.
    const first = await syncShotModels({ dataDir, cacheDir, mapCacheDir, fetcher });
    assert.equal(first.probedHeaders, 1);
    assert.equal(first.downloadedPacks, 1);
    assert.equal(first.generatedVehicles, 1);
    assert.equal(rangeHits, 1);
    assert.equal(fullHits, 1);

    const rbIdx = JSON.parse(await fs.readFile(path.join(dataDir, 'shot/rollback-20261111/geometry/index.json'), 'utf8'));
    assert.deepEqual(rbIdx.vehicles, ['existing_tank', 'germ_new_mbt_2027']);
    const rbTargets = JSON.parse(await fs.readFile(path.join(dataDir, 'shot/rollback-20261111/targets.json'), 'utf8'));
    assert.equal(rbTargets.targets[0].dm, '/shot/rollback-20261111/datamine/11223344556677889900aabb.json');
    const rbMesh = JSON.parse(await fs.readFile(path.join(dataDir, 'shot/rollback-20261111/mesh/germ_new_mbt_2027.json'), 'utf8'));
    assert.equal(rbMesh.parts.some((p) => p.n === 'driver_dm' && p.g === 'int'), true);

    // 2. Second sync with unchanged YUP: 0 probes, 0 pack downloads!
    const second = await syncShotModels({ dataDir, cacheDir, mapCacheDir, fetcher });
    assert.equal(second.probedHeaders, 0);
    assert.equal(second.downloadedPacks, 0);
    assert.equal(second.generatedVehicles, 0);
    assert.equal(fullHits, 1);

    // 3. Third sync after Gaijin updates germ_new_mbt_2027.grp SHA-1 in patch/: automatically re-measures!
    currentVersion = '2.63.0.13';
    currentGrp = buildSyntheticGrp('new_mbt_2027', 0.9);
    await writeTargets(currentVersion);
    const third = await syncShotModels({ dataDir, cacheDir, mapCacheDir, fetcher });
    assert.equal(third.downloadedPacks, 1);
    assert.equal(third.generatedVehicles, 1);
    assert.equal(fullHits, 2);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
