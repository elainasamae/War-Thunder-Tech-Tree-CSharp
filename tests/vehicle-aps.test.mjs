import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('active protection systems keep coverage angles, target speeds and modules from the datamine', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wt-aps-'));
  try {
    const output = join(dir, 'vehicle-aps.json');
    execFileSync(process.execPath, ['tools/update-vehicle-aps.mjs', 'Data', output]);
    const { vehicles } = JSON.parse(readFileSync(output, 'utf8'));
    const trophy = vehicles.il_merkava_mk_4m;
    assert.equal(trophy.model, 'trophy_hv');
    assert.deepEqual([trophy.horizontal, trophy.vertical, trophy.targetSpeed], [[-180, 180], [-15, 35], [70, 1000]]);
    assert.deepEqual(trophy.modules.map((m) => [m.name, m.mount, m.horizontal, m.shotCount]), [
      ['LeftModule', 'turret', [-185, 15], 3],
      ['RightModule', 'turret', [-15, 185], 3],
    ]);
    assert.deepEqual(trophy.modules[0].targets, [
      { type: 'fpv', speed: [2, 200] },
      { type: 'lowspeed', speed: [70, 1000] },
    ]);
    // Drozd covers the front only; AMAP-ADS sits on the hull.
    assert.deepEqual(vehicles.ussr_t_80um2.horizontal, [-40, 40]);
    assert.ok(vehicles.uk_boxer_crv_block2.modules.every((m) => m.mount === 'hull'));
    // Vehicles without APS are left out.
    assert.equal(vehicles.us_m1a2_abrams, undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the published APS file names only tech tree ground vehicles', () => {
  const { vehicles } = JSON.parse(readFileSync('Data/vehicle-aps.json', 'utf8'));
  const countries = JSON.parse(readFileSync('Data/countries.json', 'utf8')).countries.map((c) => c.code);
  const ids = new Set(
    countries.flatMap((c) => JSON.parse(readFileSync(`Data/${c}-ground.json`, 'utf8')).vehicles.map((v) => v.unit_id)),
  );
  assert.ok(Object.keys(vehicles).length >= 15);
  for (const id of Object.keys(vehicles)) assert.ok(ids.has(id), id);
});
