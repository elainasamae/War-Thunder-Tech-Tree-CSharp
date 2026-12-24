import test from 'node:test';
import assert from 'node:assert/strict';
import { radarArrayType, radarArrayEvidence } from '../src/tree/radarArrayType';
test('only exact verified sensor/model pairs receive array labels', () => {
 for (const [key, evidence] of Object.entries(radarArrayEvidence)) {
  assert.equal(radarArrayType({sensorPath:`gamedata/sensors/${key}.blkx`,model:evidence.model}), evidence.type);
  for (const model of evidence.aliases ?? []) assert.equal(radarArrayType({sensorPath:`gamedata/sensors/${key}.blkx`,model}), evidence.type);
  assert.match(evidence.source,/^https:\/\//);
  assert.equal(radarArrayType({sensorPath:`gamedata/sensors/${key}.blkx`,model:'different variant'}),null);
 }
 for (const key of ['us_an_apg_63','us_an_apg_63_v_1','uk_captor_m','unknown']) assert.equal(radarArrayType({sensorPath:`gamedata/sensors/${key}.blkx`,model:'AN/APG-63'}),null);
});
test('APG-81 radar and its ESM channel are distinct', () => {
 assert.equal(radarArrayType({sensorPath:'gamedata/sensors/us_an_apg_81.blkx',model:'AN/APG-81'}),'AESA');
 assert.equal(radarArrayType({sensorPath:'gamedata/sensors/us_an_apg_81_esm.blkx',model:'AN/APG-81 ESM'}),null);
});
