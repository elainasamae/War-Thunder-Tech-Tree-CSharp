import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { readVehicleDetail } from '../src/tree/detailData';
import type { JsonObject } from '../src/tree/types';

test('each released tech tree vehicle has a usable performance record and matching detail file', () => {
  const read = (file: string) => JSON.parse(readFileSync(`Data/${file}`, 'utf8'));
  const { countries } = read('countries.json');
  const { vehicles } = read('vehicle-specifications.json');
  const { tabs } = read('vehicle-details/index.json');
  const metadata = new Set(['vehicle', 'source_url', 'source', 'fetch_status', 'aircraft', 'naval']);
  for (const { code, types } of countries) {
    for (const type of Object.keys(types)) {
      const tree = read(`${code}-${type}.json`);
      for (const { unit_id: id, in_development } of tree.vehicles) {
        if (in_development) continue;
        const record = vehicles[id];
        assert.ok(record, `Missing performance record for ${id}`);
        assert.ok(Object.entries(record).some(([key, value]) =>
          !metadata.has(key) && value != null && (typeof value !== 'object' || Object.keys(value).length > 0)
        ), `Empty performance record for ${id}`);
        const file = `vehicle-details/specifications-${tabs.specifications}/${id}.json`;
        assert.deepEqual(read(file), record, file);
        assert.deepEqual(JSON.parse(gunzipSync(readFileSync(`Data/${file}.gz`)).toString()), record, file);
      }
    }
  }
});

test('detail loads only the selected vehicle and does not request the full dataset', async () => {
  const requests: string[] = [];
  const expected = { slot_count: 15, weapons: [{ name: 'AIM-9L', available_slots: [1, 3] }] };
  const read = async <T>(file: string): Promise<T> => {
    requests.push(file);
    if (file === 'vehicle-details/index.json') return { version: 1, tabs: { loadouts: '0123456789abcdef' } } as T;
    assert.equal(file, 'vehicle-details/loadouts-0123456789abcdef/f_15e.json');
    return expected as T;
  };
  assert.deepEqual(await readVehicleDetail(read, 'loadouts', 'f_15e', 'aircraft-loadouts.json'), expected);
  assert.equal(requests.length, 2);
});

test('missing vehicle data stays empty without downloading an entire dataset', async () => {
  const read = async <T>(file: string): Promise<T> => file.endsWith('index.json')
    ? { version: 1, tabs: { loadouts: '0123456789abcdef' } } as T : null as T;
  assert.equal(await readVehicleDetail(read, 'loadouts', 'missing', 'aircraft-loadouts.json'), null);
});

test('failed or incompatible manifests and unavailable shards fall back to existing data', async () => {
  for (const failure of ['manifest', 'shard', 'version', 'revision']) {
    const expected = { slot_count: 4 };
    const read = async <T>(file: string): Promise<T> => {
      if (file === 'aircraft-loadouts.json') return { vehicles: { sa_313b: expected } } as T;
      if (file === 'vehicle-details/index.json') {
        if (failure === 'manifest') throw new Error('temporary failure');
        return { version: failure === 'version' ? 2 : 1, tabs: { loadouts: failure === 'revision' ? '../../invalid' : '0123456789abcdef' } } as T;
      }
      throw new Error('shard unavailable');
    };
    assert.deepEqual(await readVehicleDetail(read, 'loadouts', 'sa_313b', 'aircraft-loadouts.json'), expected);
  }
});

test('generated F-15E and helicopter data preserve every weapon, hardpoint and cached or official icon', () => {
  const manifest = JSON.parse(readFileSync('Data/vehicle-details/index.json', 'utf8'));
  const original = JSON.parse(readFileSync('Data/aircraft-loadouts.json', 'utf8'));
  const icons = JSON.parse(readFileSync('Data/weapon-icons/cache/index.json', 'utf8')).icons;
  for (const id of ['f_15e', 'sa_313b', 'su_30sm2']) {
    const shard = JSON.parse(readFileSync(`Data/vehicle-details/loadouts-${manifest.tabs.loadouts}/${id}.json`, 'utf8'));
    assert.deepEqual(JSON.parse(gunzipSync(readFileSync(`Data/vehicle-details/loadouts-${manifest.tabs.loadouts}/${id}.json.gz`)).toString()), shard);
    const expected = structuredClone(original.vehicles[id]);
    for (const weapon of expected.weapons) {
      if (icons[weapon.icon_url]) weapon.icon_url = icons[weapon.icon_url];
    }
    assert.deepEqual(shard, expected, id);
    for (const weapon of shard.weapons as JsonObject[]) {
      if (String(weapon.icon_url).startsWith('https://')) {
        assert.match(String(weapon.icon_url), /^https:\/\/static\.encyclopedia\.warthunder\.com\/gui_skin\/[\w-]+\.png$/);
        assert.equal(icons[String(weapon.icon_url)], undefined);
        continue;
      }
      assert.match(String(weapon.icon_url), /^\/weapon-icons\//);
      const png = readFileSync(`Data${weapon.icon_url}`);
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    }
  }
  for (const [tab, source] of Object.entries({ equipment: 'vehicle-auxiliary-equipment.json', specifications: 'vehicle-specifications.json', ammunition: 'vehicle-ammunition.json' })) {
    const originals = JSON.parse(readFileSync(`Data/${source}`, 'utf8')).vehicles;
    for (const id of ['f_15e', 'us_m1a2_sep3_abrams']) {
      const shard = JSON.parse(readFileSync(`Data/vehicle-details/${tab}-${manifest.tabs[tab]}/${id}.json`, 'utf8'));
      assert.deepEqual(shard, originals[id] ?? null);
    }
  }
});
