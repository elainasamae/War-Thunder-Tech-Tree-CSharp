import assert from 'node:assert/strict';
import test from 'node:test';
import standard from '../src/paint/catalogue.json';
import special from '../src/paint/vehicles.json';
import planes from '../src/paint/aircraft.json';
import { identifyVariants } from '../src/paint/variants';

test('each vehicle has a distinct label within its nation, rank and category', () => {
  const fleet: Parameters<typeof identifyVariants>[0] = {};
  for (const [id, data] of Object.entries({ ...special, ...standard }))
    fleet[id] = { kind: 'ground', nation: id.split('_')[0], ...data };
  for (const [id, row] of Object.entries(planes.aircraft)) {
    const [name, nation, rank, rotor, file] = row as [
      string,
      string,
      number,
      number,
      string,
      ...unknown[],
    ];
    fleet[id] = { name, nation, rank, kind: rotor ? 'heli' : 'air', file };
  }
  const before = Object.entries(fleet).map(([key, v]) => [key, v.file]);
  identifyVariants(fleet);
  const labels = new Set(
    Object.values(fleet).map((v) => [v.kind, v.nation, v.rank, v.name].join('|')),
  );
  assert.equal(labels.size, before.length);
  assert.deepEqual(
    Object.entries(fleet).map(([key, v]) => [key, v.file]),
    before,
  );
  assert.equal(fleet.ussr_2s38.name, '2S38');
  assert.equal(fleet.uk_challenger_ii_yt_cup_2019.thumbnail, 'uk_challenger_ii');
  assert.match(fleet.uk_challenger_ii_yt_cup_2019.name, /2019/);
  assert.match(fleet.uk_challenger_2_megatron_sm.name, /SM/);
  for (const v of Object.values(fleet))
    if (v.thumbnail) assert.equal(v.file, fleet[v.thumbnail].file);
});

test('different exterior files keep independent thumbnails even for a tournament pair', () => {
  const base = { name: 'Example', nation: 'us', kind: 'air', file: 'a.glb' };
  const fleet: Parameters<typeof identifyVariants>[0] = {
    example: base,
    example_yt_cup_2019: { ...base, file: 'b.glb' },
    different: { ...base, nation: 'jp' },
  };
  identifyVariants(fleet);
  assert.equal(fleet.example_yt_cup_2019.thumbnail, undefined);
  assert.equal(fleet.different.name, 'Example');
});
