import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { assertProvenance } from '../tools/game-sync-publication.mjs';

const run = promisify(execFile);
const script = fileURLToPath(new URL('../tools/build-ground-map-images.mjs', import.meta.url));
const digest = value => createHash('sha256').update(value).digest('hex');
const OLD = 'a'.repeat(40), NEW = 'b'.repeat(40);

/** New map data (2.63.0.41) in `data`, the live release (pictures of 2.63.0.32) in `live`, no network. */
async function fixture(change = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'wt-map-keep-'));
  const write = async (file, value) => {
    const target = path.join(root, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, typeof value === 'string' ? value : JSON.stringify(value));
  };
  const images = {};
  const picture = async (key, texture) => {
    const bytes = `picture of ${texture}`, sha256 = digest(bytes), url = `/maps/${key}-${sha256.slice(0, 16)}.webp`;
    await write(`live${url}`, bytes);
    images[key] = { url, sha256, texture, texture_sha256: digest(texture), pack: 'content/base/res/locations_maps.dxp.bin', width: 1024, height: 1024 };
    return url;
  };
  const old = { town: await picture('ground/town', 'town_tankmap'), full: await picture('ground/town-full', 'town_map'),
    air: await picture('air/air_sea', 'air_sea_map') };
  // A picture that only the live map list names.
  const listed = `/maps/ground/hill-${digest('hill').slice(0, 16)}.webp`;
  await write(`live${listed}`, 'hill');
  await write('live/maps/ground.json', { maps: [{ level: 'town', image: old.town, fullImage: old.full, missions: [] }, { level: 'hill', image: listed, fullImage: null, missions: [] }] });
  await write('live/maps/air-sim.json', { maps: [{ level: 'air_sea', image: old.air }] });
  await write('live/maps/air-replay.json', { maps: [{ level: 'air_sea', image: old.air }] });
  await write('live/maps/images.json', { schema: 1, commit: OLD, version: '2.63.0.32', encoder: 'canvas-webp-82-max1024-v1',
    source: { version: '2.63.0.32', fingerprint: 'f'.repeat(64), packs: [{ file: 'content/base/res/locations_maps.dxp.bin', sha1: 'c'.repeat(40) }] }, images, ...change });

  const source = { repository: 'x', commit: NEW, version: '2.63.0.41' };
  await write('data/maps/ground.json', { source, maps: [
    { level: 'town', image: null, fullImage: null, missions: [{ id: 'town_dom' }, { id: 'town_new', level: 'town_new', image: null, fullImage: null }] },
    { level: 'hill', image: null, fullImage: null, missions: [] }] });
  await write('data/maps/air-sim.json', { source, maps: [{ level: 'air_sea', image: null }] });
  // town_new is a new level drawn with a texture that already has a picture; hill names a new texture.
  const levels = { town: {}, town_new: { customLevelTankMap: 'town_tankmap*' }, hill: { customLevelTankMap: 'hill_v2_tankmap*' } };
  for (const [level, value] of Object.entries(levels)) await write(`source/${NEW}/maps/level-${level}.json`, value);
  await write(`source/${NEW}/air-maps/level-air_sea.json`, {});
  const replay = 'textures/air-replay';
  const mission = letter => ({ path: `historical/bfd/air_${letter}_bfd.blkx`, sha: digest(letter).slice(0, 40) });
  await write(`${replay}/planes-tree-${NEW}.json`, [mission('sea'), mission('new')]);
  await write(`${replay}/ground-target-kinds-v1-${NEW}.json`, { m109: 'howitzer' });
  await write(`${replay}/names-${NEW}.json`, {});
  await write(`${replay}/mission-names-en-zh-${NEW}.json`, {});
  for (const letter of ['sea', 'new']) {
    await write(`${replay}/objects-v4-${NEW}-${mission(letter).sha}.json`, { level: `air_${letter}`, points: [], imports: [], locName: '' });
    await write(`${replay}/level-${NEW}-air_${letter}.json`, { min: [-10, -10], max: [10, 10] });
  }
  const env = { ...process.env, MAP_DATA_ROOT: path.join(root, 'data'), MAP_IMAGE_ROOT: path.join(root, 'live'),
    MAP_SOURCE_CACHE: path.join(root, 'source'), MAP_TEXTURE_CACHE: path.join(root, 'textures'), MAP_IMAGES_KEEP: '1' };
  const read = async file => JSON.parse(await fs.readFile(path.join(root, file), 'utf8'));
  return { root, env, old, listed, read, build: () => run(process.execPath, [script], { env }), done: () => fs.rm(root, { recursive: true, force: true }) };
}

test('without the matching launcher version new map data keep every picture the live release has', async () => {
  const f = await fixture();
  try {
    const { stdout } = await f.build();
    assert.deepEqual(JSON.parse(stdout).missing, ['ground/town_new-full', 'ground/hill-full', 'air/air_new']);
    const [ground, air, replay, manifest] = await Promise.all(['ground', 'air-sim', 'air-replay', 'images'].map(name => f.read(`data/maps/${name}.json`)));
    const [town, hill] = ground.maps;
    assert.equal(ground.source.commit, NEW);
    assert.deepEqual([town.image, town.fullImage], [f.old.town, f.old.full]);
    // The level is new, the texture it names is not.
    assert.equal(town.missions[1].image, f.old.town);
    assert.equal(town.missions[1].fullImage, null);
    // images.json does not name it, the live map list does.
    assert.equal(hill.image, f.listed);
    assert.equal(air.maps[0].image, f.old.air);
    // The new air map comes without a picture instead of holding everything back.
    assert.deepEqual(replay.maps.map(map => [map.level, map.image]), [['air_new', null], ['air_sea', f.old.air]]);
    for (const url of [f.old.town, f.old.air, f.listed]) await fs.access(path.join(f.root, 'data', url));

    // Published with the new commit, described as made from the older pack, and due for a rebuild:
    // datamine-auto-update.mjs compares this fingerprint with that of the matching launcher's pack.
    assertProvenance(manifest, NEW, 'maps/images.json');
    assert.equal(manifest.commit, NEW);
    assert.equal(manifest.version, '2.63.0.32');
    assert.equal(manifest.source.version, '2.63.0.32');
    assert.equal(manifest.source.fingerprint, `kept:${'f'.repeat(64)}`);
    assert.equal(manifest.source.packs[0].sha1, 'c'.repeat(40));
  } finally { await f.done(); }
});

test('pictures can be kept over several hot patches', async () => {
  const f = await fixture({ source: { version: '2.63.0.32', fingerprint: `kept:${'f'.repeat(64)}`, kept: true, packs: [{ sha1: 'c'.repeat(40) }] } });
  try {
    await f.build();
    assert.equal((await f.read('data/maps/images.json')).source.fingerprint, `kept:${'f'.repeat(64)}`);
  } finally { await f.done(); }
});

test('nothing is written when there are no earlier pictures, or most of their files are gone', async () => {
  const bare = await fixture({ source: undefined });
  const broken = await fixture();
  try {
    await assert.rejects(bare.build(), /No earlier map pictures to keep/);
    await fs.rm(path.join(broken.root, 'live', broken.old.air));
    await assert.rejects(broken.build(), /Map texture coverage is incomplete/);
    for (const f of [bare, broken]) await assert.rejects(fs.access(path.join(f.root, 'data/maps/images.json')));
  } finally { await bare.done(); await broken.done(); }
});
