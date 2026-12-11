import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const data = JSON.parse(fs.readFileSync('Data/aircraft-loadouts.json', 'utf8'));
test('fixed helicopter presets retain their complete missile counts, positions and local icons', () => {
  const expected = {
    sa_313b: 4,
    sa_313b_france: 4,
    sa_316b: 4,
    hkp2: 4,
    hkp3c: 6,
    scout_ah_mk1: 4,
  };
  for (const [id, count] of Object.entries(expected)) {
    const entry = data.vehicles[id];
    const weapon = entry.weapons[0];
    assert.equal(entry.mounting_type, 'fixed_preset', id);
    assert.equal(entry.slot_count, count, id);
    assert.equal(new Set(entry.slot_emitters).size, count, id);
    assert.deepEqual(
      weapon.available_slots,
      Array.from({ length: count }, (_, i) => i + 1),
      id,
    );
    assert.equal(
      Object.values(weapon.slot_ammunition_count).reduce((a, b) => a + b, 0),
      count,
      id,
    );
    assert.equal(
      Number.parseFloat(weapon.weight),
      Number((weapon.ammunition_mass_kg * count).toFixed(2)),
      id,
    );
    assert.match(
      entry.mounting_sources[1],
      // The datamine commit changes whenever the server rebuilds the data for a new game version.
      /\/[0-9a-f]{40}\/.+weaponpresets\/.+\.blkx$/,
    );
    assert.match(weapon.icon_url, /^\/weapon-icons\//);
    assert.equal(
      fs.readFileSync(`Data${weapon.icon_url}`).subarray(0, 8).toString('hex'),
      '89504e470d0a1a0a',
    );
  }
  // A custom-loadout vehicle must keep the original independent hardpoint mapping.
  assert.equal(data.vehicles.su_30sm2.slot_count, 13);
  assert.equal(data.vehicles.su_30sm2.mounting_type, undefined);
});
