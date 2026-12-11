import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCsv,
  missileCategory,
  motorStages,
  weaponLocales,
  weaponNames,
  uniqueMissiles,
  groundMissileEntries,
  groundWeaponNames,
} from '../tools/missile-catalog.mjs';

test('ground extraction includes nested SAM ammunition and excludes ballistic ground targets', () => {
  const bullet = (bulletName, guidanceType) => ({
    bulletType: 'sam_tank',
    bulletName,
    rocket: { mass: 20, guidanceType, guidance: {} },
  });
  const data = {
    bullet: bullet('stinger_e', 'ir'),
    stinger_k: { bullet: bullet('stinger_k', 'ir') },
    mgm: { bullet: bullet('mgm52', 'sns') },
    groundOnly: {
      bullet: {
        ...bullet('ground', 'radar'),
        rocket: {
          guidance: { radarSeeker: { aircraftAsTarget: false, groundVehiclesAsTarget: true } },
        },
      },
    },
  };
  assert.deepEqual(
    groundMissileEntries(data).map((m) => m.bulletName),
    ['stinger_e', 'stinger_k'],
  );
  const locale = weaponLocales(
    '"<ID|readonly|noverify>";"<English>";"<Chinese>"\n"HN_6";"HN-6";"红缨-6"',
  );
  assert.equal(groundWeaponNames(locale, '72mm_hn6_launcher.blkx', 'hn_6').nameZh, '红缨-6');
});
test('locale CSV handles quoted fields and embedded newlines without shifting Chinese columns', () => {
  assert.deepEqual(parseCsv('"a;b";"two""quotes"\n"multi\nline";x'), [
    ['a;b', 'two"quotes'],
    ['multi\nline', 'x'],
  ]);
  const locales = weaponLocales(
    '"<ID|readonly|noverify>";"<English>";"<Chinese>"\n"weapons/su_pl5b";"PL-5B air-to-air missiles";"霹​雳​-5B 空​对​空​导​弹"',
  );
  assert.equal(weaponNames(locales, 'su_pl5b.blkx', 'su_pl5b').nameZh, '霹雳-5B');
});
test('shared bullet names do not erase physically different missiles, while packaging stays deduplicated', () => {
  const missile = (file, mass) => ({
    id: 'spike_er',
    file,
    name: file,
    rocket: { mass, caliber: 0.17 },
  });
  const models = uniqueMissiles([
    missile('spike_er_default.blkx', 34),
    missile('spike_nlos.blkx', 50),
    missile('spike_er.blkx', 34),
    missile('spike_nlos_default.blkx', 50),
  ]);
  assert.deepEqual(
    models.map((m) => m.id),
    ['spike_er', 'spike_nlos'],
  );
});
test('classify guidance and targets instead of treating every Chinese prefix as an air-to-air weapon', () => {
  assert.equal(missileCategory('su_pl8.blkx', { bulletType: 'aam', guidance: {} }), 'air-to-air');
  assert.equal(
    missileCategory('cn_ld10.blkx', {
      bulletType: 'aam',
      guidance: { radarSeeker: { aircraftAsTarget: false, groundVehiclesAsTarget: true } },
    }),
    'air-to-ground',
  );
  assert.equal(
    missileCategory('su_9m133_kornet.blkx', { bulletType: 'atgm_tank', guidance: {} }),
    null,
  );
  assert.equal(missileCategory('event.blkx', { bulletType: 'aam' }), null);
});
test('motor conversion retains separation and rejects negative fuel or unsupported structures', () => {
  const r = {
    mass: 100,
    propulsion0: {
      fireDelay: 0.5,
      impulse0: { time: 2, force: 1000, massLost: 10 },
      impulse1: { time: 0, force: 0, massLost: 20 },
    },
    propulsion1: { impulse0: { massFlow: 2, isp: 3000, massLost: 20 } },
  };
  const { motorStages: stages, propulsionApproximation } = motorStages(r);
  assert.equal(propulsionApproximation, 'nominal-full-flow');
  assert.deepEqual(stages.at(-1), {
    start: 2.5,
    duration: 10,
    force: 6000,
    massStart: 70,
    massEnd: 50,
    propulsion: 1,
  });
  assert.throws(() =>
    motorStages({ mass: 5, propulsion0: { impulse0: { force: 1, time: 1, massLost: 10 } } }),
  );
  assert.throws(() => motorStages({ mass: 100, propulsion0: { impulse0: { unknown: true } } }));
});
