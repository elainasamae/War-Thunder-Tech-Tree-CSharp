import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { missileName, matchesMissile, motor, simulate, DEFAULTS, type Dataset } from '../src/missiles/physics';
import { sampleAtTime } from '../src/missiles/telemetry';
import { sortByName } from '../src/shared/search-key';
const air: Dataset = JSON.parse(fs.readFileSync('Data/air-to-air-ballistics.json', 'utf8'));
const ground: Dataset = JSON.parse(fs.readFileSync('Data/air-to-ground-ballistics.json', 'utf8'));
const get = (id: string, data = air) => {
  const m = data.missiles.find(m => m.id === id);
  assert.ok(m, `missing ${id}`);
  return m;
};
test('previously omitted aircraft families and helicopter missiles are available in the same snapshot', () => {
  for (const id of ['su_pl2','su_pl5b','su_pl5c','pl_5e2','su_pl7','su_pl8','cn_pl9','ir_fakour_90','r_darter','swd_rb24','swd_rb71','swd_rb74','swd_rb99','atam_mistral','us_aim7p_sparrow']) get(id);
  for (const id of ['su_kh_31a','cn_yj91a','cn_ld10','euro_atgw3','lmur','us_apkws_m151','us_bgm_71_tow_heli','gr_as34_kormoran','fr_exocet_am39_block_2','is_delilah']) get(id, ground);
  assert.equal(air.commit, ground.commit);
  for (const data of [air,ground]) {
    assert.equal(new Set(data.missiles.map(m => m.id)).size, data.missiles.length);
    assert.ok(data.missiles.every(m => m.source.includes(data.commit)));
  }
  assert.ok(!air.missiles.some(m => m.id === 'cn_ld10'));
  assert.ok(!ground.missiles.some(m => m.id === 'fr_mm38_exocet'));
  assert.ok(!ground.missiles.some(m => m.id === 'su_9m133_kornet'));
});
test('lists sort missiles by the numbers in their names', () => {
  const names = (data: Dataset, chinese: boolean) => sortByName(data.missiles, m => missileName(m, chinese)).map(m => missileName(m, chinese));
  const inOrder = (list: string[], ...wanted: string[]) => assert.deepEqual(list.filter(n => wanted.includes(n)), wanted);
  inOrder(names(air, true), '霹雳-2', '霹雳-5B', '霹雳-9', '霹雳-12', '霹雳-15');
  inOrder(names(air, false), 'AIM-9B', 'AIM-54A', 'PL-2', 'PL-15');
  inOrder(names(ground, false), 'AGM-65D', 'AGM-114B');
});
test('game Chinese names retain English/designation searches and safely fall back', () => {
  const pl = get('su_pl5b');
  assert.equal(missileName(pl), '霹雳-5B');
  assert.equal(missileName(pl, false), 'PL-5B');
  assert.ok(matchesMissile(pl,'霹雳5b'));
  assert.ok(matchesMissile(pl, '霹雳-\u20605B'));
  assert.ok(matchesMissile(pl, 'PL-\u20605B'));
  assert.ok(matchesMissile(pl,'pl5b'));
  assert.ok(matchesMissile(get('us_aim9l_sidewinder'),'Sidewinder'));
  assert.ok(matchesMissile(get('us_agm_65d',ground),'小牛'));
  assert.equal(missileName({ ...pl, nameZh: undefined }), 'PL-5B');
  assert.ok([...air.missiles,...ground.missiles].every(m => !/[\u200b-\u200d]/.test(missileName(m))));
});
test('Mistral zero-duration release loses mass before sustained thrust; flow propulsion is labeled', () => {
  const r = get('atam_mistral').rocket;
  assert.equal(motor(r, 0).thrust, 0);
  assert.equal(motor(r, r.fireDelay!).thrust, r.force1);
  assert.equal(motor(r, r.fireDelay!).mass, r.massEnd);
  const kh = get('su_kh_31a',ground);
  assert.equal(kh.propulsionApproximation,'nominal-full-flow');
  const final = kh.rocket.motorStages!.at(-1)!;
  assert.ok(final.duration > 0 && final.massEnd > 0);
  assert.equal(motor(kh.rocket,final.start + final.duration + 0.1).mass, final.massEnd);
});
test('a dual-pulse motor waits for its ignition conditions before the second pulse', () => {
  const pl15 = get('cn_pl15');
  const [first, second] = pl15.rocket.motorStages!;
  assert.deepEqual([first.propulsion, second.propulsion], [0, 1]);
  // Far away: the first pulse burns out at 6 s, then the motor stays off until the target is close.
  const far = simulate(pl15, { ...DEFAULTS, distance: 40000 });
  const lit = far.ignitions[1];
  assert.ok(lit > first.duration + 5, `lit at ${lit}`);
  assert.equal(sampleAtTime(far, (first.duration + lit) / 2)!.thrust, 0);
  assert.equal(sampleAtTime(far, lit + 0.5)!.thrust, second.force);
  assert.equal(motor(pl15.rocket, lit + second.duration + 1, far.ignitions).mass, second.massEnd);
  // Without a lit pulse the motor holds its fuel.
  assert.equal(motor(pl15.rocket, 20, {}).mass, first.massEnd);
  // Close in, the time to hit is short already, so it lights as soon as the first pulse is done.
  const near = simulate(pl15, { ...DEFAULTS, distance: 10000 });
  assert.ok(near.ignitions[1] === undefined || near.ignitions[1] - (first.start + first.duration) < 0.1);
});
