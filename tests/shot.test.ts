import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { buildModel, defaultSlopes, type DamageMesh, type Geometry, type Target, type Vec3 } from '../src/shot/model';
import { firstPlate, intersectBox, moduleRange, penetration, shellKindLabel, simulate, simulateMany, type Shell } from '../src/shot/sim';
import { buildTimeline } from '../src/shot/effects';
import { buildAmmoMesh, createClassicTracks } from '../src/shot/classicTracks';

const targets: Target[] = JSON.parse(readFileSync('Data/shot/targets.json', 'utf8')).targets;
const attackers: { name: string; shells: Shell[] }[] = JSON.parse(readFileSync('Data/shot/attackers.json', 'utf8')).attackers;
const target = (name: string) => targets.find((t) => t.name === name)!;
const shell = (vehicle: string, name: string) => attackers.find((a) => a.name === vehicle)!.shells.find((s) => s.name === name)!;
const fromFront = (y: number, z = 0.3): [Vec3, Vec3] => [[30, y, z], [-1, 0, 0]];
const fromLeft = (y: number, x = 0.3): [Vec3, Vec3] => [[x, y, 30], [0, 0, -1]];

test('published data covers armor zones, crew and shell tables for every vehicle', () => {
  assert.ok(targets.length > 1000);
  for (const t of targets) {
    assert.ok(t.crew.length > 0, t.id);
    assert.ok(t.armor.hullUpper && t.armor.hullSide, t.id);
    assert.ok(!/^[\p{So}\p{Co}]/u.test(t.name), t.name);
  }
  for (const a of attackers) for (const s of a.shells) assert.equal(s.table.length, s.distances.length, `${a.name} ${s.name}`);
});

test('penetration interpolates range and angle and keeps falling beyond 60°', () => {
  const apfsds = shell('T-90M', '3BM60');
  assert.equal(Math.round(penetration(apfsds, 10, 0)), apfsds.table[0][0]);
  assert.ok(penetration(apfsds, 2000, 0) < penetration(apfsds, 100, 0));
  assert.ok(penetration(apfsds, 1000, 30) < penetration(apfsds, 1000, 0));
  assert.ok(penetration(apfsds, 1000, 75) < penetration(apfsds, 1000, 60));
});

test('schematic models are closed: rays from outside meet armor before any module', () => {
  for (const vehicle of targets) {
    const name = vehicle.name, model = buildModel(vehicle);
    assert.ok(model.modules.filter((m) => m.kind === 'crew').length === vehicle.crew.length, name);
    for (const module of model.modules) {
      const center = module.min.map((v, i) => (v + module.max[i]) / 2) as Vec3;
      for (const dir of [[-1, 0, 0], [0, 0, -1], [1, 0, 0]] as Vec3[]) {
        const origin: Vec3 = [center[0] - dir[0] * 30, center[1], center[2] - dir[2] * 30];
        const plate = firstPlate(model, origin, dir);
        const box = intersectBox(origin, dir, module.min, module.max)!;
        assert.ok(plate && plate.t < box[0], `${name} ${module.id} reachable without armor`);
      }
    }
  }
});

test('weak guns fail against thick frontal armor, strong rounds penetrate and harm the crew', () => {
  const tiger = target('虎'), tigerModel = buildModel(tiger);
  const weak = simulate(tigerModel, tiger, shell('M4A1', 'M72 shot'), 500, ...fromFront(1.0), 5);
  assert.notEqual(weak.outcome, 'pen');
  const side = simulateMany(tigerModel, tiger, shell('T-34-85', 'BR-365K'), 500, ...fromLeft(1.0), 50);
  assert.equal(side.pen, 50);
  const t72 = target('T-72B3'), t72Model = buildModel(t72);
  const stats = simulateMany(t72Model, t72, shell('T-90M', '3BM60'), 1000, ...fromLeft(1.0), 100);
  assert.equal(stats.pen, 100);
  assert.ok(stats.crewKilled > 50, 'side penetrations of a three-man tank kill crew');
});

test('composite turret front stops a round that the hull side cannot', () => {
  const abrams = target('M1A2 SEPv2'), model = buildModel(abrams);
  const y = model.turretCenter[1] + 0.3;
  const front = simulate(model, abrams, shell('T-90M', '3BM60'), 1000, [30, y, 0.9], [-1, 0, 0], 3);
  assert.equal(front.hit?.zone, 'turretFront');
  assert.equal(front.outcome, 'noPen');
});

test('blow-out panels vent bustle detonations instead of destroying the tank', () => {
  const leo = target('豹 2A6');
  assert.ok(leo.blowout);
  const model = buildModel(leo);
  const bustle = model.modules.find((m) => m.id === 'ammo-bustle')!;
  assert.ok(bustle.blowout);
  const y = (bustle.min[1] + bustle.max[1]) / 2, x = (bustle.min[0] + bustle.max[0]) / 2;
  for (let seed = 1; seed < 40; seed++) {
    const r = simulate(model, leo, shell('T-90M', '3BM60'), 1000, [x, y, 30], [0, 0, -1], seed);
    if (r.modules['ammo-bustle'].detonated) assert.notEqual(r.verdict, 'destroyed');
  }
});

test('simulation is deterministic for a seed', () => {
  const t = target('T-72B3'), model = buildModel(t);
  const a = simulate(model, t, shell('T-90M', '3BM60'), 1000, ...fromLeft(1.0), 42);
  const b = simulate(model, t, shell('T-90M', '3BM60'), 1000, ...fromLeft(1.0), 42);
  assert.deepEqual(a, b);
});

test('belts, light vehicles and towed guns are covered; gaps in the files are marked as estimates', () => {
  const pgz = attackers.find((a) => a.name === 'PGZ09')!;
  const dm23 = pgz.shells.find((s) => s.name === 'DM23')!;
  assert.equal(dm23.family, 'apds');
  assert.ok(pgz.shells.some((s) => s.belt));
  assert.ok(pgz.shells.every((s) => s.caliber === 35));
  for (const name of ['BMP-1', 'M113', 'AMX 13', '75 毫米 Pak 40', 'T-26']) assert.ok(target(name), name);
  const t26 = target('T-26');
  assert.ok(t26.estimated && t26.armor.hullUpper?.est);
  assert.ok(target('M113').armor.turretFront!.k < 100, 'placeholder plates are not used as armour');
  assert.ok(!targets.some((t) => /_ai_|tutorial/.test(t.id)));
});

test('glacis angles follow the vehicle: early boxes stay upright, known families use reference values', () => {
  const a7v = target('A7V');
  assert.equal(a7v.armor.hullUpper!.layers.length, 1, 'plain inner steel is not treated as composite');
  const slopes = defaultSlopes(a7v);
  assert.ok(slopes.upper <= 15, `A7V glacis ${slopes.upper}°`);
  const model = buildModel(a7v);
  const ufp = model.plates.find((p) => p.id === 'ufp')!;
  const center = ufp.points.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]) as Vec3;
  const stats = simulateMany(model, a7v, shell('M4A1', 'M72 shot'), 500, [center[0] + 15, center[1], center[2]], [-1, 0, 0], 50);
  assert.equal(stats.pen, 50, 'a WWII 75 mm shot defeats the A7V front');
  assert.equal(defaultSlopes(target('虎')).upper, 10);
  assert.equal(defaultSlopes(target('T-34 1941 型')).upper, 60);
  assert.equal(defaultSlopes(target('四号歼击坦克')).source, 'reference');
  assert.notEqual(defaultSlopes(target('99 式自行榴弹炮')).upper, 68);
  // A user override changes the generated plate.
  const steep = buildModel(a7v, { upper: 60, lower: 10 }).plates.find((p) => p.id === 'ufp')!;
  assert.ok(Math.abs(steep.normal[1]) > Math.abs(ufp.normal[1]));
});

test('interior layout stays put for any glacis angle: driver up front, roof intact, nothing exposed', () => {
  const modernTargets = targets.filter((t) => (t.rank ?? 0) >= 7);
  for (const vehicle of modernTargets) {
    for (const slopes of [defaultSlopes(vehicle), { upper: 0, lower: 0 }, { upper: 85, lower: 70 }, { upper: 85, lower: 0 }]) {
      const model = buildModel(vehicle, slopes), tag = `${vehicle.name} ${slopes.upper}/${slopes.lower}`;
      const driver = model.modules.find((m) => m.role === 'driver');
      if (driver) assert.ok((driver.min[0] + driver.max[0]) / 2 > model.turretCenter[0], `${tag}: driver behind the turret`);
      const roof = model.plates.find((p) => p.id === 'roof')!.points.map((p) => p[0]);
      assert.ok(Math.max(...roof) - Math.min(...roof) > model.length * 0.3, `${tag}: roof squeezed out`);
      for (const module of model.modules) {
        const center = module.min.map((v, i) => (v + module.max[i]) / 2) as Vec3;
        for (const dir of [[-1, 0, 0], [0, 0, -1], [1, 0, 0], [0, -1, 0]] as Vec3[]) {
          const origin: Vec3 = [center[0] - dir[0] * 30, center[1] - dir[1] * 30, center[2] - dir[2] * 30];
          const plate = firstPlate(model, origin, dir);
          assert.ok(plate && plate.t < intersectBox(origin, dir, module.min, module.max)![0], `${tag}: ${module.id} exposed`);
        }
      }
    }
  }
});

test('layered turret fronts stack wedge, main block and backing plate (Leopard 2A7V)', () => {
  const leo = target('豹 2A7V');
  const front = leo.armor.turretFront!;
  assert.deepEqual(front.layers.map((l) => l.part), ['turret_04_front_dm', 'turret_05_bottom_dm', 'turret_front_dm']);
  assert.ok(front.k >= 600, `Leopard 2A7V turret face ${front.k} mm`);
  const model = buildModel(leo);
  const y = model.turretCenter[1] + 0.3;
  const shot = simulateMany(model, leo, shell('T-90M', '3BM60'), 1000, [30, y, 0.9], [-1, 0, 0], 50);
  assert.equal(shot.pen, 0, '3BM60 does not defeat the Leopard 2A7V turret face');
  assert.ok(!front.volumetric);
  assert.ok(target('勒克莱尔 S2').armor.turretFront!.volumetric, 'unmeasurable volumetric armour is flagged');
});

const measuredIds: string[] = JSON.parse(readFileSync('Data/shot/geometry/index.json', 'utf8')).vehicles;
const missingGeometry = new Set(measuredIds.filter(id => !existsSync(`Data/shot/geometry/${id}.json`)));

test('every indexed vehicle has a geometry file', () => {
  assert.ok(measuredIds.length >= 240);
  assert.equal(missingGeometry.size, 0, `Missing ${missingGeometry.size} geometry files, starting with ${[...missingGeometry].slice(0, 5).join(', ')}`);
});

test('measured vehicles use the game-derived layout and protection maps, and stay closed', () => {
  // Missing files still fail the integrity test above, without masking errors in the models we have.
  const available = measuredIds.filter(id => !missingGeometry.has(id));
  assert.ok(available.length >= 240);
  for (const id of available) {
    const vehicle = targets.find((t) => t.id === id)!;
    const geometry: Geometry = JSON.parse(readFileSync(`Data/shot/geometry/${id}.json`, 'utf8'));
    const model = buildModel(vehicle, defaultSlopes(vehicle, geometry), geometry);
    assert.equal(model.modules.filter((m) => m.kind === 'crew').length, geometry.layout.filter((l) => l.kind === 'crew').length, id);
    // Every box of a measured shape (a ring's centre is empty) is checked from its own centre.
    for (const module of model.modules) for (const part of module.boxes ?? [module]) {
      const center = part.min.map((v, i) => (v + part.max[i]) / 2) as Vec3;
      for (const dir of [[-1, 0, 0], [0, 0, -1], [1, 0, 0], [0, -1, 0]] as Vec3[]) {
        const origin: Vec3 = [center[0] - dir[0] * 30, center[1] - dir[1] * 30, center[2] - dir[2] * 30];
        const plate = firstPlate(model, origin, dir);
        assert.ok(plate && plate.t < moduleRange(origin, dir, module)![0], `${id}: ${module.id} exposed`);
      }
    }
  }
});

test('measured protection reproduces the in-game protection analysis verdicts', () => {
  const shot = shell('T-90M', '3BM60');
  const verdict = (id: string, y: number, z: number) => {
    const vehicle = targets.find((t) => t.id === id)!;
    const geometry: Geometry = JSON.parse(readFileSync(`Data/shot/geometry/${id}.json`, 'utf8'));
    // The page loads the game's damage model too: the shell strikes its real faces.
    const mesh: DamageMesh = JSON.parse(readFileSync(`Data/shot/mesh/${id}.json`, 'utf8'));
    return simulate(buildModel(vehicle, defaultSlopes(vehicle, geometry), geometry, mesh), vehicle, shot, 0, [30, y, z], [-1, 0, 0], 3);
  };
  // Screenshots of the in-game analysis with 3BM60 at 0 m (2026-10-07).
  assert.equal(verdict('us_m1a2_sep2_abrams', 2.0, 0.9).outcome, 'noPen'); // turret cheek 696 mm
  assert.equal(verdict('us_m1a2_sep2_abrams', 1.0, -0.2).outcome, 'pen'); // lower hull 390 mm
  assert.equal(verdict('germ_leopard_2a7v', 0.9, -0.2).outcome, 'pen'); // lower hull 333 mm
  const edge = verdict('germ_leopard_2a7v', 2.44, 0.4); // turret top edge 410 mm: penetrable, though the steep roof may deflect
  assert.ok(edge.hit!.armor < edge.hit!.pen, `edge ${edge.hit!.armor}`);
  assert.equal(verdict('germ_leopard_2a7v', 2.05, 0.75).outcome, 'noPen'); // turret cheek
  const leclerc = verdict('fr_leclerc_s2', 2.0, 0.6);
  assert.equal(leclerc.outcome, 'pen'); // turret face 263 mm
  assert.ok(leclerc.hit!.measured && Math.abs(leclerc.hit!.armor - 263) < 40, `Leclerc ${leclerc.hit!.armor}`);
  // Leopard 2A7V upper glacis: the real plate lies about 81° from vertical, so most darts glance off.
  const glacis = verdict('germ_leopard_2a7v', 1.45, 0);
  assert.equal(glacis.hit!.zone, 'hullUpper');
  assert.ok(glacis.hit!.angle > 75, `glacis angle ${glacis.hit!.angle}`);
  // Hits land on the game's own parts, and the M1A2's hull front (named turret_* in its model) stays hull.
  assert.match(glacis.hit!.plate, /_dm#\d+$/);
  assert.equal(verdict('us_m1a2_sep2_abrams', 1.0, -0.2).hit!.zone, 'hullLower');
});

test('measured crew sit on the real side of the vehicle (+z is the right in the rendered scene)', () => {
  const side = (id: string, role: string) => {
    const geometry: Geometry = JSON.parse(readFileSync(`Data/shot/geometry/${id}.json`, 'utf8'));
    const crew = geometry.layout.find((l) => l.kind === 'crew' && l.role === role)!;
    return (crew.min[2] + crew.max[2]) / 2;
  };
  // Leopard 2: driver front right, gunner and commander right, loader left.
  assert.ok(side('germ_leopard_2a7v', 'driver') > 0.3 && side('germ_leopard_2a7v', 'gunner') > 0.3 && side('germ_leopard_2a7v', 'loader') < -0.3);
  // T-72: gunner left, commander right, driver on the centre line.
  assert.ok(side('ussr_t_72b3_2011', 'gunner') < -0.3 && side('ussr_t_72b3_2011', 'commander') > 0.3 && Math.abs(side('ussr_t_72b3_2011', 'driver')) < 0.15);
});

test('with the game model loaded, modules keep their measured place and fragments reach the crew drawn there', () => {
  const id = 'us_m1a2_sep3_abrams', vehicle = targets.find((t) => t.id === id)!;
  const geometry: Geometry = JSON.parse(readFileSync(`Data/shot/geometry/${id}.json`, 'utf8'));
  const mesh: DamageMesh = JSON.parse(readFileSync(`Data/shot/mesh/${id}.json`, 'utf8'));
  const model = buildModel(vehicle, defaultSlopes(vehicle, geometry), geometry, mesh);
  const measured = geometry.layout.find((l) => l.kind === 'crew' && l.role === 'gunner')!;
  const gunner = model.modules.find((m) => m.role === 'gunner')!;
  assert.deepEqual(gunner.min, measured.min);
  assert.deepEqual(gunner.max, measured.max);
  assert.equal(model.modules.length, geometry.layout.length);
  // 3BM60 through the right turret side at the gunner's seat (screenshot report, 2026-10-08).
  const shot = shell('T-90M', '3BM60'), mid = (k: number) => (gunner.min[k] + gunner.max[k]) / 2;
  const r = simulate(model, vehicle, shot, 10, [mid(0), 1.75, 12], [0, 0, -1], 1);
  assert.equal(r.outcome, 'pen');
  assert.equal(r.modules[gunner.id].state, 'destroyed');
});

test('the hit replay reaches every damaged module in order and ends after the last effect', () => {
  const id = 'us_m1a2_sep3_abrams', vehicle = targets.find((t) => t.id === id)!;
  const geometry: Geometry = JSON.parse(readFileSync(`Data/shot/geometry/${id}.json`, 'utf8'));
  const mesh: DamageMesh = JSON.parse(readFileSync(`Data/shot/mesh/${id}.json`, 'utf8'));
  const model = buildModel(vehicle, defaultSlopes(vehicle, geometry), geometry, mesh);
  const gunner = model.modules.find((m) => m.role === 'gunner')!;
  const r = simulate(model, vehicle, shell('T-90M', '3BM60'), 10, [(gunner.min[0] + gunner.max[0]) / 2, 1.75, 12], [0, 0, -1], 1);
  const timeline = buildTimeline(r, model);
  assert.ok(timeline.hitAt > 0);
  // The shell flies first; every interior path starts at or after the hit.
  assert.ok(timeline.tracks.filter((t) => t.kind !== 'shell').every((t) => t.start >= timeline.hitAt && t.end >= t.start));
  for (const module of model.modules) {
    if (r.modules[module.id].state === 'ok') continue;
    const at = timeline.arrivals[module.id];
    assert.ok(at >= timeline.hitAt && at <= timeline.end, `${module.label} at ${at}`);
  }
  // The gunner sits right behind the plate: hit long before the far side of the turret.
  assert.ok(timeline.arrivals[gunner.id] < timeline.hitAt + 0.5, `gunner ${timeline.arrivals[gunner.id]}`);
  // A bounce has no interior paths, only sparks and the deflected shell.
  const bounce = buildTimeline({ ...r, outcome: 'ricochet', segments: r.segments.filter((s) => s.kind === 'shell'), explosions: [],
    modules: Object.fromEntries(Object.keys(r.modules).map((k) => [k, { state: 'ok', damage: 0 }])) }, model);
  assert.ok(bounce.tracks.some((t) => t.kind === 'spark'));
  assert.deepEqual(bounce.arrivals, {});
});

test('the penetrator and spall keep going through thin interior plates (T-90M hull side, report 2026-10-08)', () => {
  const id = 'ussr_t_90m_arena_m', vehicle = targets.find((t) => t.id === id)!;
  const geometry: Geometry = JSON.parse(readFileSync(`Data/shot/geometry/${id}.json`, 'utf8'));
  const mesh: DamageMesh = JSON.parse(readFileSync(`Data/shot/mesh/${id}.json`, 'utf8'));
  const model = buildModel(vehicle, defaultSlopes(vehicle, geometry), geometry, mesh);
  const shot = shell('M1A1HC', 'M829A2');
  let destroyed = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const r = simulate(model, vehicle, shot, 10, [0.3, 1.0, -12], [0, 0, 1], seed);
    assert.equal(r.outcome, 'pen');
    const core = r.segments.find((s) => s.kind === 'penetrator')!;
    assert.ok(Math.hypot(core.to[0] - core.from[0], core.to[1] - core.from[1], core.to[2] - core.from[2]) > 1.5, 'penetrator crosses the hull');
    if (r.verdict === 'destroyed' || r.verdict === 'knockedOut') destroyed++;
  }
  // Through the carousel and the crew compartment: the tank does not survive.
  assert.equal(destroyed, 10);
});

test('reactive armour works per block: heavy ERA turns long rods, gaps between blocks give nothing', () => {
  const id = 'ussr_t_90m_arena_m', vehicle = targets.find((t) => t.id === id)!;
  const geometry: Geometry = JSON.parse(readFileSync(`Data/shot/geometry/${id}.json`, 'utf8'));
  const mesh: DamageMesh = JSON.parse(readFileSync(`Data/shot/mesh/${id}.json`, 'utf8'));
  const model = buildModel(vehicle, defaultSlopes(vehicle, geometry), geometry, mesh);
  const dart = shell('M1A1HC', 'M829A2');
  // Glacis Relikt block (kinetic equivalent 250 mm in the game files).
  const onBlock = simulate(model, vehicle, dart, 10, [12, 1.22, 0.45], [-1, 0, 0], 1);
  assert.equal(onBlock.hit!.era?.name, 'ERA_Relict');
  assert.equal(onBlock.hit!.era?.value, 250);
  assert.ok((onBlock.hit!.era?.deflection ?? 0) > 0);
  const [before, after] = onBlock.segments.filter((s) => s.kind === 'shell');
  const turn = (s: { from: Vec3; to: Vec3 }) => { const d = s.to.map((v, i) => v - s.from[i]); const n = Math.hypot(...d); return d.map((v) => v / n); };
  const cos = turn(before).reduce((sum, v, i) => sum + v * turn(after)[i], 0);
  assert.ok(Math.acos(Math.min(1, cos)) * 180 / Math.PI > 3, 'the rod leaves its line of fire');
  assert.ok(onBlock.segments.some((s) => s.kind === 'aim'));
  const timeline = buildTimeline(onBlock, model);
  assert.equal(timeline.era?.part, onBlock.hit!.era?.part);
  // Between two blocks no charge goes off.
  assert.equal(simulate(model, vehicle, dart, 10, [12, 1.22, 0.295], [-1, 0, 0], 1).hit!.era, undefined);
  // Shaped charges are not turned, only weakened.
  const heat = attackers.find((a) => a.shells.some((s) => s.family === 'heat' && !/tandem/i.test(s.type)))!.shells.find((s) => s.family === 'heat' && !/tandem/i.test(s.type))!;
  const jet = simulate(model, vehicle, heat, 10, [12, 1.22, 0.45], [-1, 0, 0], 1);
  assert.equal(jet.hit!.era?.deflection, undefined);
  assert.equal(jet.hit!.era?.value, 600);
});

test('spall liners (game armour class armour_aramide_fabric) cut down the fragments a round makes', () => {
  const id = 'ussr_t_90m_arena_m', vehicle = targets.find((t) => t.id === id)!;
  const geometry: Geometry = JSON.parse(readFileSync(`Data/shot/geometry/${id}.json`, 'utf8'));
  const mesh: DamageMesh = JSON.parse(readFileSync(`Data/shot/mesh/${id}.json`, 'utf8'));
  // The liners are marked and only 6 mm thick to fragments (secondaryShatterEffectiveThicknessMax).
  const liners = mesh.parts.filter((p) => p.l);
  assert.ok(liners.some((p) => /spall_liner/.test(p.n)));
  assert.ok(liners.filter((p) => /spall_liner/.test(p.n)).every((p) => (p.a ?? 0) <= 6));
  const shot = shell('M1A1HC', 'M829A2');
  const run = (m: DamageMesh) => simulate(buildModel(vehicle, defaultSlopes(vehicle, geometry), geometry, m), vehicle, shot, 10, [0.3, 1.0, -12], [0, 0, 1], 1);
  const lined = run(mesh), bare = run({ parts: mesh.parts.map(({ l, ...p }) => p) });
  const spall = (r: ReturnType<typeof run>) => r.segments.filter((s) => s.kind === 'spall');
  assert.ok(lined.log.some((l) => l.includes('防崩落内衬')));
  assert.ok(!bare.log.some((l) => l.includes('防崩落内衬')));
  assert.ok(spall(lined).length < spall(bare).length, `${spall(lined).length} vs ${spall(bare).length}`);
});

test('missiles are named as missiles, HEAT shells as HEAT', () => {
  assert.equal(shellKindLabel({ family: 'heat', type: 'HEATFS' }), '破甲弹');
  assert.equal(shellKindLabel({ family: 'heat', type: 'HEAT MP' }), '破甲弹');
  assert.equal(shellKindLabel({ family: 'heat', type: 'ATGM' }), '反坦克导弹');
  assert.equal(shellKindLabel({ family: 'heat', type: 'ATGM (tandem)' }), '反坦克导弹');
  assert.equal(shellKindLabel({ family: 'he', type: 'ATGM-HE' }), '高爆战斗部反坦克导弹');
  assert.equal(shellKindLabel({ family: 'he', type: 'ATGM-VT' }), '近炸引信反坦克导弹');
  assert.equal(shellKindLabel({ family: 'he', type: 'HE' }), '高爆弹');
});

test('3D projectile tracks replace shell/penetrator/spall rays with realistic-scale rounds and shards', () => {
  const apfsds = buildAmmoMesh({ ammo: 'apfsds', caliber: 125, shellType: 'APFSDS' });
  const atgm = buildAmmoMesh({ ammo: 'heat', caliber: 125, shellType: 'ATGM (tandem)' });
  const heatfs = buildAmmoMesh({ ammo: 'heat', caliber: 125, shellType: 'HEATFS' });
  const he = buildAmmoMesh({ ammo: 'he', caliber: 125, shellType: 'HE' });
  assert.equal(apfsds.children.length, 8);
  assert.equal(apfsds.scale.x, 1);
  assert.notEqual(atgm.children.length, heatfs.children.length);
  assert.ok(he.children.length >= 9);

  const t72 = target('T-72B3'), model = buildModel(t72);
  const res = simulate(model, t72, shell('T-90M', '3BM60'), 500, ...fromLeft(1.0), 7);
  const tl = buildTimeline(res, model);
  const tracks = createClassicTracks(() => ({ ammo: 'apfsds', caliber: 125, shellType: 'APFSDS' }));
  tracks.build(tl.tracks);
  // Shell is a THREE.Group (3D projectile), spall/fragments are shard meshes, and no penetrator ray tube is added.
  const ammoGroups = tracks.group.children.filter((c) => c.type === 'Group');
  assert.equal(ammoGroups.length, tl.tracks.filter((t) => t.kind === 'shell').length);
  tracks.show(tl.hitAt * 0.5, tl.hitAt);
  assert.equal(ammoGroups[0].visible, true);
  tracks.show(tl.end, tl.hitAt);
  assert.equal(ammoGroups[ammoGroups.length - 1].visible, true);
  tracks.dispose();
});
