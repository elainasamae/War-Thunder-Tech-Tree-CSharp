import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
// @ts-expect-error Build tools are JavaScript modules.
import { prepareVehicleDetails } from '../tools/prepare-vehicle-details.mjs';
import { readVehicleDetail } from '../src/tree/detailData';

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'wt-radar-shards-'));
  const write = async (name: string, value: unknown) => writeFile(join(root, name), JSON.stringify(value));
  await write('countries.json', { countries: [{ code: 'usa' }] });
  for (const type of ['ground', 'aviation', 'helicopter']) {
    await write('usa-' + type + '.json', { vehicles: type === 'aviation' ? [{ unit_id: 'equipped' }, { unit_id: 'no_radar' }] : [] });
  }
  for (const file of ['vehicle-auxiliary-equipment.json', 'vehicle-specifications.json', 'vehicle-ammunition.json', 'aircraft-loadouts.json']) {
    await write(file, { vehicles: {} });
  }
  return { root, write };
}

test('radar shards retain full mode data and source provenance; no-radar aircraft loads null', async () => {
  const { root, write } = await fixture();
  try {
    const expected = { version: '2.61.0.12', commit: 'a'.repeat(40), radars: [{ model: 'Test radar', modes: [{ name: 'TWS', rangeScales: [10000, 37000], maxTrackedTargets: 10, targetTypes: ['aircraft'] }] }] };
    await write('aircraft-radar-details.json', { schemaVersion: 1, vehicles: { equipped: expected } });
    const manifest = await prepareVehicleDetails(root);
    assert.match(manifest.tabs.radars, /^[a-f0-9]{16}$/);
    const requests: string[] = [];
    const read = async <T>(file: string): Promise<T> => {
      requests.push(file);
      return JSON.parse(await readFile(join(root, file), 'utf8')) as T;
    };
    assert.deepEqual(await readVehicleDetail(read, 'radars', 'equipped', 'aircraft-radar-details.json'), expected);
    assert.equal(await readVehicleDetail(read, 'radars', 'no_radar', 'aircraft-radar-details.json'), null);
    assert.ok(requests.every((file) => file.startsWith('vehicle-details/')));
    const compressed = await readFile(join(root, 'vehicle-details/radars-' + manifest.tabs.radars + '/equipped.json.gz'));
    assert.deepEqual(JSON.parse(gunzipSync(compressed).toString()), expected);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('older installations without radar details retain all existing detail tabs', async () => {
  const { root } = await fixture();
  try {
    const manifest = await prepareVehicleDetails(root);
    assert.deepEqual(Object.keys(manifest.tabs).sort(), ['ammunition', 'equipment', 'loadouts', 'specifications']);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('a corrupt radar dataset fails before publishing a new manifest', async () => {
  const { root } = await fixture();
  try {
    const before = await prepareVehicleDetails(root);
    await writeFile(join(root, 'aircraft-radar-details.json'), '{');
    await assert.rejects(prepareVehicleDetails(root), SyntaxError);
    assert.deepEqual(JSON.parse(await readFile(join(root, 'vehicle-details/index.json'), 'utf8')), before);
  } finally { await rm(root, { recursive: true, force: true }); }
});
