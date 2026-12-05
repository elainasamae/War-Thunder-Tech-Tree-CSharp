import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {enrichGroundMissiles,seekerIrccm} from '../tools/update-ground-missile-irccm.mjs';

test('ground seeker resistance follows game rules and preserves unknown definitions',()=>{
  assert.equal(seekerIrccm({}),null);
  assert.equal(seekerIrccm({guidanceType:'optical',guidance:{opticalSeeker:{fov:3,gateWidth:3}}}),false);
  assert.equal(seekerIrccm({guidanceType:'optical',guidance:{opticalSeeker:{bandMaskToReject:4}}}),true);
  assert.equal(seekerIrccm({guidanceType:'optical',guidance:{opticalSeeker:{fov:3,gateWidth:.25}}}),true);
  const data=JSON.parse(readFileSync('Data/vehicle-ammunition.json'));
  const catalog=JSON.parse(readFileSync('Data/surface-to-air-ballistics.json'));
  const before=data.vehicles.jp_type_74_f.ammunition.find(x=>x.name==='Type 91');
  const saved=structuredClone(before);
  enrichGroundMissiles(data,catalog);
  assert.deepEqual(before,saved);
  for(const name of ['FB-10','FB-10A']) {
    const round=data.vehicles.cn_pgz_625_fb10.ammunition.find(x=>x.name===name);
    assert.equal(round.characteristics.find(x=>x.label==='IRCCM').value,true);
    assert.ok(round.irccm_source.includes(catalog.commit));
  }
  for(const name of ['FIM-92E','FIM-92K']) assert.equal(data.vehicles.us_lav_ad.ammunition.find(x=>x.name===name).characteristics.find(x=>x.label==='IRCCM').value,true);
  const once=JSON.stringify(data);enrichGroundMissiles(data,catalog);assert.equal(JSON.stringify(data),once);
});
