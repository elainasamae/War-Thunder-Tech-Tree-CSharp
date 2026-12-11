import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildModel, defaultSlopes, meshAim, type Target, type Vec3, type Zone } from '../src/shot/model';
import type { Shell } from '../src/shot/sim';
import { analyzeShot, prepareTarget, simulateGame, simulateGameMany, type TankDoc } from '../src/shot/engine';
import { armorPower, formulaPower, kindOf, ricochetChance, statCardAngle, type DamageModel, type GameBullet, type Points } from '../src/shot/game';

const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const damage: DamageModel = json('Data/shot/damage-model.json');
const data: { attackers: { id: string; rank?: number; shells: Shell[] }[]; bullets: Record<string, GameBullet> } = json('Data/shot/attackers.json');
const targets: (Target & { dm?: string })[] = json('Data/shot/targets.json').targets;
const vehicles: { id: string; detailUrl: string }[] = json('Data/datamine/vehicles/index.json').entries;
const table = (s: Shell) => s.distances.map((d, i) => [d, s.table[i][0]]) as Points;
// Kinetic-energy missiles (LOSAT) fly on their own motor: their stat cards are not a gun round's.
const modern = data.attackers.filter((a) => (a.rank ?? 0) >= 7).flatMap((a) => a.shells.filter((s) => s.bullet).map((s) => ({ s, b: data.bullets[s.bullet!] })))
  .filter(({ b }) => !/^atgm_ke/.test(b.bt));
const round = (vehicle: string, name: string) => {
  const s = data.attackers.find((a) => a.id === vehicle)!.shells.find((x) => x.name === name)!;
  return { shell: s, bullet: data.bullets[s.bullet!] };
};
const ready = new Map<string, { model: ReturnType<typeof buildModel>; target: NonNullable<ReturnType<typeof prepareTarget>> }>();
function vehicle(id: string) {
  if (!ready.has(id)) {
    const t = targets.find((x) => x.id === id)!;
    const geometry = json(`Data/shot/geometry/${id}.json`), mesh = json(`Data/shot/mesh/${id}.json`);
    const model = buildModel(t, defaultSlopes(t, geometry), geometry, mesh);
    // The vehicle's own file from the local datamine snapshot (the published data may name a newer one).
    const entry = vehicles.find((e) => e.id === id)!;
    ready.set(id, { model, target: prepareTarget(model, json('Data' + entry.detailUrl) as TankDoc, damage)! });
  }
  return ready.get(id)!;
}
const FROM: Record<string, Vec3> = { front: [-1, 0, 0], side: [0, 0, -1], rear: [1, 0, 0], above: [0, -1, 0] };
function aimed(id: string, zone: Zone, from: keyof typeof FROM) {
  const { model, target } = vehicle(id), dir = FROM[from], at = meshAim(model, zone, dir)!;
  return { model, target, origin: [at[0] - dir[0] * 15, at[1] - dir[1] * 15, at[2] - dir[2] * 15] as Vec3, dir };
}

test('every modern round has its game parameters, of its own family', () => {
  assert.ok(modern.length > 600);
  for (const { s, b } of modern) {
    const kind = kindOf(b);
    if (s.family === 'apfsds') assert.ok(kind === 'longRod' || kind === 'kinetic', s.name);
    if (s.family === 'heat' || s.family === 'hesh') assert.ok(kind === 'cumulative' || kind === 'hesh', s.name);
  }
});

test('Lanz-Odermatt and de Marre reproduce the stat cards', () => {
  // The wiki's stat cards can lag a game update behind the datamine: nearly all, not all, must agree.
  let checked = 0, off = 0;
  for (const { s, b } of modern) {
    // A belt's table is its best round at each distance, not always the round it is matched through.
    if (s.belt) continue;
    if (!b.lo && !(b.de && !(b.dm && b.dc && b.dc < b.c) && kindOf(b) === 'kinetic')) continue;
    const agree = s.distances.every((d, i) => {
      const card = s.table[i][0], ours = formulaPower(b, d, damage)!;
      // Exact at the muzzle; the drag model drifts by a few per cent at most at long range.
      return Math.abs(ours - card) <= Math.max(2, card * (d <= 100 ? 0.01 : 0.03));
    });
    if (!agree) off++;
    // The simulation uses the formula, sub-calibre cores the stat card.
    assert.equal(armorPower(b, 1000, damage, table(s)), formulaPower(b, 1000, damage));
    checked++;
  }
  assert.ok(checked > 200, `${checked} rounds checked`);
  assert.ok(off / checked < 0.05, `${off} of ${checked} rounds differ from their stat card`);
  const core = modern.find(({ b }) => !b.lo && b.dm && b.dc && b.dc < b.c && !b.ap);
  if (core) assert.equal(armorPower(core.b, core.s.distances[1], damage, table(core.s)), core.s.table[1][0]);
});

test('the slope-effect tables give the stat card value at 60 degrees', () => {
  for (const { s, b } of modern.filter(({ b }) => b.lo).slice(0, 80)) {
    const power = armorPower(b, s.distances[0], damage, table(s));
    const card = s.table[0][2];
    assert.ok(Math.abs(statCardAngle(damage, b, power, 60) - card) <= Math.max(3, card * 0.03), `${s.name}: ${statCardAngle(damage, b, power, 60).toFixed(0)} vs ${card}`);
  }
});

test('ricochet presets: long rods glance off only at grazing angles, full-calibre shot much sooner', () => {
  assert.equal(ricochetChance(damage, 'apds_fs_long', 85, 1), 1);
  assert.equal(ricochetChance(damage, 'apds_fs_long', 60, 1), 0);
  assert.ok(ricochetChance(damage, 'ap', 70, 1) > 0.9);
  assert.equal(ricochetChance(damage, 'ap', 30, 1), 0);
  // Overmatching a thin plate makes a ricochet less likely.
  assert.ok(ricochetChance(damage, 'ap', 62, 3) < ricochetChance(damage, 'ap', 62, 1));
});

test('the crew compartments are enclosed by the armour of the damage model', () => {
  for (const id of ['germ_leopard_2a6', 'ussr_t_80bvm', 'us_m1a2_sep2_abrams']) {
    const { target } = vehicle(id);
    const interior = target.interior;
    for (const part of target.parts.filter((p) => p.kind === 'crew')) {
      const k = [0, 1, 2].map((a) => Math.floor(((part.box.min[a] + part.box.max[a]) / 2 - interior.min[a]) / interior.cell));
      assert.equal(interior.cells[(k[2] * interior.dims[1] + k[1]) * interior.dims[0] + k[0]], 3, `${id} ${part.name}`);
    }
  }
});

test('a modern long rod is stopped by a Leopard 2A6 turret face but not by its turret side', () => {
  const { shell, bullet } = round('ussr_t_80bvm', '3BM60');
  const face = aimed('germ_leopard_2a6', 'turretFront', 'front');
  const front = simulateGameMany({ target: face.target, model: face.model, damage, shell, bullet }, 1000, face.origin, face.dir, 40, 3);
  assert.equal(front.pen, 0);
  const flank = aimed('germ_leopard_2a6', 'turretSide', 'side');
  const side = simulateGameMany({ target: flank.target, model: flank.model, damage, shell, bullet }, 1000, flank.origin, flank.dir, 40, 3);
  assert.equal(side.pen, 40);
  assert.ok(side.crewKilled >= 40, 'side penetrations kill crew');
});

test('a tandem missile through a T-80BVM turret face sets off the ammunition most of the time', () => {
  const { shell, bullet } = round('ussr_t_80bvm', '9M119M1');
  const face = aimed('ussr_t_80bvm', 'turretFront', 'front');
  const stats = simulateGameMany({ target: face.target, model: face.model, damage, shell, bullet }, 1000, face.origin, face.dir, 40, 5);
  assert.ok(stats.pen >= 35, `pen ${stats.pen}`);
  assert.ok(stats.destroyed >= 20, `destroyed ${stats.destroyed}`);
});

test('a shot is repeatable and its log names the layers it crossed', () => {
  const { shell, bullet } = round('ussr_t_80bvm', '3BM60');
  const flank = aimed('us_m1a2_sep2_abrams', 'hullSide', 'side');
  const shot = { target: flank.target, model: flank.model, damage, shell, bullet };
  const a = simulateGame(shot, 1000, flank.origin, flank.dir, 9), b = simulateGame(shot, 1000, flank.origin, flank.dir, 9);
  assert.deepEqual(a, b);
  assert.equal(a.game, true);
  assert.ok(a.hit && a.hit.pen > 500);
  assert.ok(a.log.some((line) => line.startsWith('命中')));
});

test('compartments: the engine bay and armoured ammunition stowage are apart from the crew, a driver beside the turret is not', () => {
  const room = (id: string, name: RegExp) => vehicle(id).target.parts.filter((p) => name.test(p.name)).map((p) => p.room);
  const crew = (id: string) => new Set(vehicle(id).target.parts.filter((p) => p.kind === 'crew').map((p) => p.room));
  for (const id of ['us_m1a2_sep2_abrams', 'germ_leopard_2a6', 'ussr_t_80bvm']) {
    assert.equal(crew(id).size, 1, `${id}: one fighting compartment`);
    assert.ok(!crew(id).has(room(id, /^engine/)[0]), `${id}: engine bay apart`);
  }
  // Abrams: bustle and hull racks behind their own armour; Leopard 2: the turret bustle rack.
  assert.ok(room('us_m1a2_sep2_abrams', /^ammo_turret/).every((r) => r && !crew('us_m1a2_sep2_abrams').has(r)));
  assert.ok(room('germ_leopard_2a6', /^ammo_turret/).every((r) => r && !crew('germ_leopard_2a6').has(r)));
  assert.ok(room('germ_leopard_2a6', /^ammo_body/).every((r) => crew('germ_leopard_2a6').has(r)));
});

test('high explosive through a thin roof overpressures the crew compartment, not through a turret face', () => {
  const { shell, bullet } = round('ussr_t_80bvm', '3OF26');
  assert.equal(bullet.pd, 1);
  const roof = aimed('germ_leopard_2a6', 'turretRoof', 'above');
  const shot = { target: roof.target, model: roof.model, damage, shell, bullet };
  const stats = simulateGameMany(shot, 1000, roof.origin, roof.dir, 30, 3);
  assert.ok(stats.knockedOut >= 28, `knocked out ${stats.knockedOut}`);
  const one = simulateGame(shot, 1000, roof.origin, roof.dir, 3);
  assert.ok(one.log.some((line) => line.startsWith('超压')));
  assert.ok(one.pressure?.length);
  const face = aimed('germ_leopard_2a6', 'turretFront', 'front');
  const front = simulateGameMany({ target: face.target, model: face.model, damage, shell, bullet }, 1000, face.origin, face.dir, 30, 3);
  assert.equal(front.crewKilled, 0);
});

test('fragments through a breach in a light vehicle trigger overpressure; a filler under 170 g TNT has none', () => {
  const he = round('ussr_t_80bvm', '3OF26');
  const flank = aimed('ussr_bmp_2m', 'hullSide', 'side');
  const stats = simulateGameMany({ target: flank.target, model: flank.model, damage, ...he }, 1000, flank.origin, flank.dir, 30, 3);
  assert.ok(stats.knockedOut >= 28, `knocked out ${stats.knockedOut}`);
  const small = round('fr_cv_9035_nl', 'DM13');
  assert.ok(!small.bullet.pd);
  const turret = aimed('ussr_bmp_2m', 'turretSide', 'side');
  const r = simulateGame({ target: turret.target, model: turret.model, damage, ...small }, 500, turret.origin, turret.dir, 3);
  assert.ok(!r.log.some((line) => line.startsWith('超压')));
});

test('protection analysis: green gets in even at the lower penetration, red does not, as simulated shots turn out', () => {
  const kinetic = round('ussr_t_80bvm', '3BM60'), he = round('ussr_t_80bvm', '3OF26');
  const at = (id: string, zone: Zone, from: keyof typeof FROM, r = kinetic) => {
    const a = aimed(id, zone, from);
    return analyzeShot({ target: a.target, model: a.model, damage, ...r }, 1000, a.origin, a.dir)!;
  };
  const face = at('germ_leopard_2a6', 'turretFront', 'front');
  assert.equal(face.verdict, 'ineffective');
  assert.ok(face.high < face.armor);
  const side = at('germ_leopard_2a6', 'turretSide', 'side');
  assert.equal(side.verdict, 'effective');
  // The game's ±5 % penetration dispersion.
  assert.ok(side.low >= side.armor && side.low < side.pen && side.pen < side.high);
  assert.ok(Math.abs(side.high / side.pen - 1 - (damage.k.pierce ?? 0.05)) < 1e-9);
  // High explosive: a thin roof breaks into the fighting compartment; the glacis does not break.
  assert.equal(at('germ_leopard_2a6', 'turretRoof', 'above', he).verdict, 'effective');
  assert.equal(at('germ_leopard_2a6', 'hullUpper', 'front', he).verdict, 'ineffective');
  // Nothing to colour off the vehicle.
  const { target, model } = vehicle('germ_leopard_2a6');
  assert.equal(analyzeShot({ target, model, damage, ...kinetic }, 1000, [0, 20, 0], [0, 1, 0]), null);
  // Over a grid of lines of fire the colours match single simulated shots.
  for (const [r, name] of [[kinetic, '3BM60'], [he, '3OF26']] as const) {
    const shot = { target, model, damage, ...r };
    let green = 0, greenGotIn = 0, red = 0, redHarmless = 0;
    for (let y = 2.6; y >= 0.4; y -= 0.2) for (let u = -2.2; u <= 2.2; u += 0.4) for (const [origin, dir] of [[[12, y, u], [-1, 0, 0]], [[u * 1.6, y, 12], [0, 0, -1]]] as [Vec3, Vec3][]) {
      const a = analyzeShot(shot, 1000, origin, dir);
      if (!a || a.verdict === 'chance') continue;
      const s = simulateGame(shot, 1000, origin, dir, 7);
      if (a.verdict === 'effective') { green++; if (s.outcome === 'pen') greenGotIn++; }
      else { red++; if (s.crewKilled === 0) redHarmless++; }
    }
    assert.ok(green >= 15 && greenGotIn / green >= 0.95, `${name} green: ${greenGotIn}/${green} penetrated`);
    assert.ok(red >= 40 && redHarmless / red >= 0.9, `${name} red: ${redHarmless}/${red} killed no one`);
  }
});
