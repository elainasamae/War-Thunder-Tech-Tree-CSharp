import assert from 'node:assert/strict';
import test from 'node:test';
import { countermeasures } from '../tools/update-countermeasure-calibers.mjs';

const launcher = (large, bullets) => ({
  trigger: 'countermeasures',
  blk: `gameData/Weapons/rocketGuns/countermeasure${large ? '_large' : ''}_split_launcher_jet.blk`,
  bullets,
});
test('dispensers split into large and small cartridges, built in or only in some presets', () => {
  const model = {
    commonWeapons: { Weapon: [{ blk: 'gameData/Weapons/gunM61.blk', bullets: 500 }] },
    WeaponSlots: {
      WeaponSlot: [
        // A fixed slot: every cartridge is built in.
        { WeaponPreset: { Weapon: [launcher(true, 15), launcher(false, 30), launcher(true, 15)] } },
        // A pylon with an optional pod (as the F-15E's targeting pod or a BOL rail).
        { WeaponPreset: [{ Weapon: [] }, { Weapon: [launcher(false, 60), launcher(true, 30)] }] },
        // Jammers are not cartridges.
        { WeaponPreset: { Weapon: [{ blk: 'gameData/counterMeasures/l_166.blk' }] } },
      ],
    },
  };
  assert.deepEqual(countermeasures(model), {
    builtin: { large: 30, small: 30 },
    optional: { large: 30, small: 60 },
  });
  assert.equal(countermeasures({ commonWeapons: { Weapon: [] } }), null);
});
