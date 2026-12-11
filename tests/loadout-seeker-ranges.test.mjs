import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { groundSeekerRanges, seekerNameKey, uniqueSeekerCandidates, applySeekerRanges, clearSeekerRanges } from '../tools/loadout-seeker-ranges.mjs';

test('removed game seeker ranges do not linger as unlabelled Wiki parameters', () => {
  const weapon={parameters:[{label:'Guidance',value:'TV'},{label:'Launch range',value:'20 km'}]};
  applySeekerRanges(weapon,{lock_m:12000,moving_m:6000});
  clearSeekerRanges(weapon);
  assert.deepEqual(weapon.parameters,[{label:'Guidance',value:'TV'},{label:'Launch range',value:'20 km'}]);
  assert.equal(weapon.seeker_ranges,undefined);
});

const index = JSON.parse(readFileSync('Data/datamine/ammunition/index.json', 'utf8'));
const loadouts = JSON.parse(readFileSync('Data/aircraft-loadouts.json', 'utf8'));
function projectile(name) {
  const entry = index.entries.find(item => item.nameEn === name);
  assert.ok(entry, name);
  let raw = JSON.parse(readFileSync(`Data${entry.detailUrl}`, 'utf8'));
  for (const key of entry.path) raw = raw[key];
  return raw.rocket ?? raw;
}

test('IR missiles and TV/IR bombs keep seeker ceilings separate from nominal target identification and launch range', () => {
  for (const [name, maximum, moving] of [
    ['AGM-65A air-to-ground missile', 24000, 6000],
    ['AGM-65B air-to-ground missile', 24000, 12000],
    ['AGM-65D air-to-ground missile', 24000, 20000],
    ['GBU-8', 40000, 6000],
    ['GBU-15(V)2/B guided bomb', 40000, 20000],
    ['AGM-130A-12 guided bomb', 64000, 20000],
  ]) {
    const raw = projectile(name);
    const ranges = groundSeekerRanges({ ...raw, rangeMax: 999999, maxDistance: 999999 });
    assert.equal(ranges.lock_m, maximum, name);
    assert.equal(ranges.moving_m, moving, name);
  }
});

test('radar, laser, air-to-air and absent/invalid ranges do not invent ground lock distances', () => {
  assert.equal(groundSeekerRanges(projectile('AGM-65E air-to-ground missile')), null);
  assert.equal(groundSeekerRanges({ guidanceType: 'optical', guidance: { opticalSeeker: { rangeMax: 20000, rangeBand0: 10000 } } }), null);
  assert.equal(groundSeekerRanges({ guidanceType: 'optical', guidance: { opticalSeeker: { groundVehiclesAsTarget: true, rangeMax: -10, rangeBand0: '20' } } }), null);
  const partial = groundSeekerRanges({ guidanceType: 'optical', guidance: { opticalSeeker: { groundVehiclesAsTarget: true, rangeMax: 20000, rangeBand0: 12000 } } });
  assert.equal(partial.lock_m, 20000);
  assert.equal(partial.moving_m, null);
});

test('exact model matching handles multiweapon loads and rejects conflicting variants', () => {
  assert.equal(seekerNameKey('Conformal fuel tank2 × GBU-15(V)2/B guided bomb'), seekerNameKey('GBU-15(V)2/B guided bomb'));
  assert.equal(seekerNameKey('3 × AGM-65D air-to-ground missile'), seekerNameKey('AGM-65D'));
  assert.notEqual(seekerNameKey('AGM-65D'), seekerNameKey('AGM-65B'));
  assert.notEqual(seekerNameKey('GBU-15(V)2/B'), seekerNameKey('GBU-15(V)22/B'));
  const candidate = { ranges: { lock_m: 24000, moving_m: 20000, signature: 'infraRed' }, source: 'original' };
  assert.equal(uniqueSeekerCandidates([candidate, { ...candidate, ranges: { ...candidate.ranges, moving_m: 12000 } }]), null);
  assert.equal(uniqueSeekerCandidates([candidate, { ranges: null }]), null);
});

test('enrichment is idempotent and preserves launch range, release speed, icons and counts', () => {
  const weapon = loadouts.vehicles.f_15e.weapons.find(item => item.name === 'AGM-65D air-to-ground missile');
  assert.ok(weapon);
  const before = JSON.stringify(weapon);
  applySeekerRanges(weapon, weapon.seeker_ranges);
  assert.equal(JSON.stringify(weapon), before);
  assert.deepEqual(weapon.parameters.filter(item => /lock range/i.test(item.label)), [
    { label: 'Lock range', value: '24 km' }, { label: 'Moving target lock range', value: '20 km' },
  ]);
  assert.equal(weapon.parameters.find(item => item.label === 'Launch range').value, '23 km');
  assert.equal(weapon.release_limit_by_slot['2'].mach, 1.4);
  assert.equal(loadouts.vehicles.f_15e.weapons.length, 63);
  assert.equal(loadouts.vehicles.f_15e.slot_count, 13);
  assert.equal(weapon.icon_url, 'https://static.encyclopedia.warthunder.com/gui_skin/missile_air_to_uni.png');
  const triple = loadouts.vehicles.f_15e.weapons.find(item => item.name === '3 × AGM-65D air-to-ground missile');
  assert.deepEqual(triple.seeker_ranges, weapon.seeker_ranges);
});
