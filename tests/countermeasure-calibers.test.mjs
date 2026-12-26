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
        { index: 1, tier: 3, WeaponPreset: [{ Weapon: [] }, { Weapon: [launcher(false, 60), launcher(true, 30)] }] },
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

test('launchers a modification adds are built in, a pod on a pylon stays optional', () => {
  const preset = (name, ...weapons) => ({ name, Weapon: weapons });
  // Buccaneer S.2B: the stock preset of the fixed slot has one launcher, the researched one three.
  const fixed = { index: 0, WeaponPreset: [preset('ltc_common', launcher(true, 30)), preset('ltc_external_common', launcher(true, 30), launcher(true, 30), launcher(true, 30))] };
  const model = {
    commonWeapons: { Weapon: { slot: 0, preset: 'ltc_common' } },
    modifications: { countermeasures_belt_pack: { effects: { commonWeapons: { Weapon: { slot: 0, preset: 'ltc_external_common' } } } } },
    WeaponSlots: { WeaponSlot: [fixed, { index: 4, tier: 1, WeaponPreset: preset('boz', launcher(true, 628)) }] },
  };
  assert.deepEqual(countermeasures(model), { builtin: { large: 90, small: 0 }, optional: { large: 628, small: 0 } });
  // A preset neither the aircraft nor a modification uses is not carried.
  assert.deepEqual(countermeasures({ ...model, modifications: {} }).builtin, { large: 30, small: 0 });
});
