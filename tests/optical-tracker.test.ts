import test from 'node:test';
import assert from 'node:assert/strict';
import { splitOptics, splitEsm } from '../src/tree/OpticalTracker';

test('ESM is grouped by exact sensor, independently of the radar and optical cards', () => {
  const sensor = (name: string) => ({sensorPath: `gamedata/sensors/${name}.blkx`, trackingTargetsMax: null});
  const other = ['us_an_apg_81', 'ir_tracker_tgp'].map(sensor);
  const esm = sensor('us_an_apg_81_esm');
  const { cards, remaining } = splitEsm([...other, esm, esm, sensor('su_spo_150_esm')]);
  assert.equal(cards.size, 2);
  assert.deepEqual(remaining, other);
  const l150 = cards.get(sensor('su_spo_150_esm').sensorPath)!.data;
  assert.deepEqual([l150.range, l150.maximum, l150.scales, l150.targetLimit], [100000, 250000, [200000], 100]);
  assert.deepEqual(l150.targets, ['groundVehicles', 'ships']);
});

test('only the IR targeting camera is separated from the original radar cards', () => {
  const sensor = (name: string) => ({sensorPath: `gamedata/sensors/${name}.blkx`, trackingTargetsMax: null});
  const camera = sensor('ir_tracker_tgp');
  const others = ['us_an_apg_81', 'us_an_apg_81_esm', 'tv_tracker_tgp_platan'].map(sensor);
  assert.deepEqual(splitOptics([...others, camera]), {optical: camera, radars: others});
  assert.deepEqual(splitOptics([camera]), {optical: camera, radars: []});
  assert.deepEqual(splitOptics(others), {optical: undefined, radars: others});
});
