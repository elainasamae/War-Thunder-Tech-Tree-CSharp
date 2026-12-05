import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ROW_KEYS, airArea, airCell, airGridLines, tierLabel, type AirSimData } from '../src/maps/air';
import { rowLabel } from '../src/maps/model';

const data = JSON.parse(readFileSync('Data/maps/air-sim.json', 'utf8')) as AirSimData;
const byId = (id: string) => data.maps.find((m) => m.id === id)!;

test('grid rows go past Z for the large air maps', () => {
  assert.deepEqual([0, 9, 25, 26, 27, 31].map(rowLabel), ['A', 'J', 'Z', 'AA', 'AB', 'AF']);
});

test('every air map has the 10 × 10 grid the game shows over the whole level', () => {
  for (const map of data.maps) {
    assert.equal(map.grid.cols, 10, map.id);
    assert.equal(map.grid.rows, 10, map.id);
  }
  // Sinai is a tank level whose own grid steps (4096 m) would make 32 × 32 squares.
  const sinai = byId('egypt_sinai');
  assert.deepEqual(sinai.grid, { x: -65536, z: 65536, step: [13107.2, 13107.2], cols: 10, rows: 10 });
  assert.deepEqual(airArea(sinai), { x: 0, z: 0, w: 131072, h: 131072, angle: 0 });
  const lines = airGridLines(sinai);
  assert.equal(lines.xs.length, 11);
  assert.equal(lines.xs[0], -65536);
  assert.equal(lines.zs[0], 65536);
  assert.equal(airCell(sinai, { x: -65000, z: 65000 }), 'A1');
  assert.equal(airCell(sinai, { x: 65000, z: -65000 }), 'J10');
  assert.equal(airCell(sinai, { x: 0, z: 0 }), 'F6');
  // A point on or past the edge gets the nearest square.
  assert.equal(airCell(sinai, { x: 70000, z: 0 }), 'F10');
});

test('each rank set opens the airfields its file counts, row by row, in one line per row', () => {
  for (const map of data.maps) {
    assert.deepEqual(map.tiers.map(tierLabel), ['1.0–3.3', '3.7–7.3', '7.7+'], map.id);
    for (const tier of map.tiers)
      for (const team of [1, 2])
        ROW_KEYS.forEach((row, i) => {
          const fields = map.airfields.filter((a) => a.tier === tier.id && a.team === team && a.row === i + 1);
          assert.ok(fields.length <= tier.counts[team][row], `${map.id} ${tier.id} team ${team} ${row}`);
          if (tier.counts[team][row]) assert.ok(fields.length > 0, `${map.id} ${tier.id} team ${team} ${row} has places`);
          // Places of a row sit on one line, along x or along z.
          if (fields.length > 1)
            assert.ok(new Set(fields.map((a) => a.x)).size === 1 || new Set(fields.map((a) => a.z)).size === 1, `${map.id} ${tier.id} ${team} ${row} in line`);
          for (const a of fields) assert.deepEqual(a.points.map((p) => p.n), [0, 1, 2, 3]);
        });
    assert.ok(map.image, `${map.id} image`);
  }
});

test('the game files give three edge airfields at 7.7+ on most maps, more rows on Denmark', () => {
  const afghan = byId('air_afghan');
  assert.deepEqual(afghan.tiers.map((t) => t.counts[1]), [
    { far: 2, mid: 2, near: 3 },
    { far: 2, mid: 3, near: 0 },
    { far: 3, mid: 0, near: 0 },
  ]);
  const top = afghan.airfields.filter((a) => a.tier === '20-50');
  assert.deepEqual([1, 2].map((team) => top.filter((a) => a.team === team && a.row === 1).length), [3, 3]);
  assert.ok(top.every((a) => a.row === 1));
  assert.deepEqual(byId('air_denmark').tiers.at(-1)!.counts[2], { far: 2, mid: 3, near: 0 });
});

test('CCRP points sit at the airfield, in the order runway, fuel, hangars, houses', () => {
  // At 7.7+ Afghanistan's eastern edge place stands for one slot (ft_t1_airfield_01_01, a 3.2 km runway).
  const field = byId('air_afghan').airfields.find((a) => a.tier === '20-50' && a.team === 1 && a.row === 1 && a.n === 3)!;
  assert.equal(field.candidates, 1);
  const [a, b] = field.runway!;
  assert.equal(Math.round(Math.hypot(a.x - b.x, a.z - b.z)), 3200);
  for (const p of field.points) assert.ok(Math.hypot(p.x - field.x, p.z - field.z) < 1500, `point ${p.n}`);
  // The runway point is the runway's middle.
  const runway = field.points[0];
  assert.ok(Math.hypot(runway.x - (a.x + b.x) / 2, runway.z - (a.z + b.z) / 2) < 2);
});

test('a team has one carrier on the sea maps, between its two start points', () => {
  const withCarriers = data.maps.filter((m) => m.carriers.length).map((m) => m.id).sort();
  assert.deepEqual(withCarriers, ['air_denmark', 'dover', 'port_moresby', 'sicily', 'tunisia']);
  for (const id of withCarriers)
    for (const team of [1, 2]) assert.equal(byId(id).carriers.filter((c) => c.team === team).length, 1, `${id} team ${team}`);
  // Denmark team 1 starts at (-14519, -38757) or (-1808, -38757).
  assert.deepEqual(byId('air_denmark').carriers[0], { team: 1, x: -8163, z: -38757, heading: 90, candidates: 2 });
});

test('every airfield and carrier lies inside the level the page frames', () => {
  for (const map of data.maps) {
    const [x0, z0, x1, z1] = map.map;
    for (const p of [...map.airfields, ...map.carriers])
      assert.ok(p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1, `${map.id} ${p.x},${p.z}`);
  }
});

test('airfield module HP follows the room battle rating, the runway twice the other modules', () => {
  assert.deepEqual(data.airfieldHp, [
    { minBr: 1, maxBr: 2, runway: 24000, module: 12000, restore: 300 },
    { minBr: 2.3, maxBr: 3.3, runway: 68000, module: 34000, restore: 850 },
    { minBr: 3.7, maxBr: 4.7, runway: 96000, module: 48000, restore: 1200 },
    { minBr: 5, maxBr: 6.3, runway: 200000, module: 100000, restore: 2500 },
    { minBr: 6.7, maxBr: 7.7, runway: 240000, module: 120000, restore: 3000 },
    { minBr: 8, maxBr: null, runway: 280000, module: 160000, restore: 4000 },
  ]);
});
