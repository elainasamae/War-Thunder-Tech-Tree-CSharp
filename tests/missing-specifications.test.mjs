import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { aircraftSpecificationsFromGame, fillSharedAircraftEngines, flapLimitAt, internalFuelMass, writeJson } from '../tools/update-missing-specifications.mjs';
import { TREE_FILES } from '../tools/update-tech-trees.mjs';

test('a missing engine follows the exact shared flight model until the sources disagree or the variant changes', () => {
  const model = 'aces.vromfs.bin_u/gamedata/flightmodels/fm/shared.blkx';
  const entries = ['base', 'other', 'variant'].map(id => ({ id, group: 'aircraft', related: [{file: model}] }));
  const specs = { vehicles: { base: { aircraft: true, engine: 'Engine A' }, other: { aircraft: true, engine: 'Engine A' }, variant: { aircraft: true } } };
  fillSharedAircraftEngines(specs, entries);
  assert.equal(specs.vehicles.variant.engine, 'Engine A');
  assert.deepEqual(specs.shared_engine_sources.variant, { engine: 'Engine A', from: 'base', model });
  const first = structuredClone(specs);
  fillSharedAircraftEngines(specs, entries);
  assert.deepEqual(specs, first);
  specs.vehicles.other.engine = 'Engine B';
  fillSharedAircraftEngines(specs, entries);
  assert.equal(specs.vehicles.variant.engine, undefined);
  specs.vehicles.other.engine = 'Engine A';
  fillSharedAircraftEngines(specs, entries);
  entries[2].related = [{file: model.replace('shared', 'other')}];
  fillSharedAircraftEngines(specs, entries);
  assert.equal(specs.vehicles.variant.engine, undefined);
  specs.vehicles.variant.engine = 'Documented name';
  entries[2].related = entries[0].related;
  fillSharedAircraftEngines(specs, entries);
  assert.equal(specs.vehicles.variant.engine, 'Documented name');
});

// Trimmed from aces.vromfs.bin_u/gamedata/flightmodels/fm/f_15ex.blkx at
// gszabi99/War-Thunder-Datamine 7897e5c17bfb66ed6582772f4bba3ab1db1de9f3 (2.61.0.9).
const f15ex = {
  Crew: 2, Length: 19.4, MaxSpeedNearGround: 900, MaxSpeedAtAltitude: 930,
  AvailableControls: { hasFlapsControl: true, hasAirbrake: true, hasGearControl: true },
  Aerodynamics: {
    WingPlane: { Span: 13.06, Strength: { CritOverload: [-400000, 1190000], VNE: 1629, MNE: 2.55 } },
    FlapsAxis: {
      Combat: { Presents: false, Flaps: 0.2 },
      Takeoff: { Presents: true, Flaps: 0.9 },
      Landing: { Presents: true, Flaps: 1 },
    },
  },
  Mass: {
    EmptyMass: 16100, MaxFuelMass0: 16080, SeparateFuelTanks: true, GearDestructionIndSpeed: 700,
    FlapsDestructionIndSpeedP0: [0.2, 1018], FlapsDestructionIndSpeedP1: [1, 481],
    Parts: {
      tank1_capacity: 1769, tank1_external: false, tank2_capacity: 940, tank2_external: false,
      tank3_capacity: 512, tank3_external: false, tank4_capacity: 238, tank4_external: false,
      tank5_capacity: 1452, tank5_external: false, tank6_capacity: 1452, tank6_external: false,
      tank7_capacity: 1791, tank7_external: true, tank8_capacity: 1791, tank8_external: true,
      tank9_capacity: 1791, tank9_external: true, tank10_capacity: 2157, tank10_external: true,
      tank11_capacity: 2157, tank11_external: true,
    },
  },
  Passport: { Alt: { maxClimbRateNom: [0, 17.3], minTurnTimeNom: [1000, 18.8] } },
};

test('F-15EX uses explicit structural limits and internal fuel, not placeholder flight performance', () => {
  const spec = aircraftSpecificationsFromGame(f15ex);
  assert.deepEqual(spec, {
    aircraft: true, crew: 2, length: '19.4 m', wingspan: '13.1 m', fuel: '6.363 t',
    speed_limit: '1,629 km/h', mach_limit: '2.55 M', gear_speed_limit: '700 km/h',
    flaps: { 'Landing flaps': true, 'Take-off flaps': true, 'Combat flaps': false, 'Air brake': true },
    flap_speed_limit: '481 / 548 km/h', flap_speed_positions: ['L', 'T'],
  });
  for (const key of ['maximum_speed', 'climb_rate', 'turn_time', 'max_altitude', 'takeoff_run', 'base_weight', 'g_limit', 'engine'])
    assert.equal(Object.hasOwn(spec, key), false, key);
});

test('legacy flight models expose their own wingspan and structural limits', () => {
  assert.deepEqual(aircraftSpecificationsFromGame({ Crew: 1, Length: 9.83, Wingspan: 11.28, Vne: 855, VneMach: 0.81 }), {
    aircraft: true, crew: 1, length: '9.8 m', wingspan: '11.3 m', speed_limit: '855 km/h', mach_limit: '0.81 M',
  });
  // 12.65 is 12.6 on the official cards (single precision).
  assert.equal(aircraftSpecificationsFromGame({ Length: 12.65 }).length, '12.6 m');
  // Swing wings (F-111A): the range over the sweep positions, never one position as a universal limit.
  const sweep = (Span, VNE, MNE) => ({ Span, Strength: { VNE, MNE } });
  assert.deepEqual(aircraftSpecificationsFromGame({ Aerodynamics: { WingPlaneSweep0: sweep(19.2, 808, 0.9), WingPlaneSweep1: sweep(14, 1347, 1.5), WingPlaneSweep2: sweep(9.7, 1617, 2.45) } }),
    { aircraft: true, wingspan: '9.7 — 19.2 m', speed_limit: '808 — 1,617 km/h', mach_limit: '0.9 — 2.45 M' });
  assert.deepEqual(aircraftSpecificationsFromGame({ Aerodynamics: { WingPlaneSweep0: { Strength: { VNE: 1000 } }, WingPlaneSweep1: {} } }), { aircraft: true });
});

test('flap limits support pair knots and packed legacy curves, and keep the end values beyond them', () => {
  assert.equal(flapLimitAt({ FlapsDestructionIndSpeedP0: [0.2, 644], FlapsDestructionIndSpeedP1: [0.4, 442] }, 0.33), 512.7);
  assert.equal(Math.round(flapLimitAt({ FlapsDestructionIndSpeedP: [0.1, 550.4, 1, 450.4] }, 0.33)), 525);
  assert.equal(flapLimitAt({ FlapsDestructionIndSpeedP0: [0.2, 644] }, 0.1), 644);
  assert.equal(flapLimitAt({ FlapsDestructionIndSpeedP0: [0.2, 644] }, 1), 644);
  assert.equal(flapLimitAt({}, 1), null);
  // Su-25: P1 is missing, so the game never gets to P2 (official card: 900 / 900 km/h).
  assert.equal(flapLimitAt({ FlapsDestructionIndSpeedP0: [0.25, 900], FlapsDestructionIndSpeedP2: [1, 420] }, 1), 900);
  assert.equal(flapLimitAt({ FlapsDestructionIndSpeedP0: [0.2, -1] }, 0.2), null);
  assert.equal(flapLimitAt({ FlapsDestructionIndSpeedP: [0.2, 644, 0.4] }, 0.2), null);
  assert.equal(flapLimitAt({ FlapsDestructionIndSpeedP0: [0.2, 644], FlapsDestructionIndSpeedP1: [0.2, 500] }, 0.2), null);
  const fm = structuredClone(f15ex);
  fm.Mass = { FlapsDestructionIndSpeedP0: [1, 481] };
  const spec = aircraftSpecificationsFromGame(fm);
  assert.equal(spec.flap_speed_limit, '481 / 481 km/h');
  assert.deepEqual(spec.flap_speed_positions, ['L', 'T']);
});

test('internal fuel requires an unambiguous tank layout and excludes external and conformal tanks', () => {
  assert.equal(internalFuelMass(f15ex.Mass), 6363);
  assert.equal(internalFuelMass({ MaxFuelMass0: 16080 }), null);
  assert.equal(internalFuelMass({ SeparateFuelTanks: true, MaxFuelMass0: 16080 }), null);
  assert.equal(internalFuelMass({ Parts: { tank1_capacity: 1000 } }), null);
  assert.equal(internalFuelMass({ Parts: { tank1_capacity: -5, tank1_external: false } }), null);
  assert.equal(internalFuelMass({ Parts: { tank1_capacity: Infinity, tank1_external: false } }), null);
  assert.equal(internalFuelMass({ Parts: { tank1_capacity: 500, tank1_external: true } }), null);
  // Me 262 C-1a: the second system is the rocket engine's (official card: 0.83 t).
  assert.equal(internalFuelMass({ SeparateFuelTanks: false, MaxFuelMass0: 1100, MaxFuelMass1: 100 }), 1100);
  assert.equal(internalFuelMass({ SeparateFuelTanks: true, Parts: { tank1_capacity: 900, tank1_system: 1, tank1_external: false, tank2_capacity: 833, tank2_system: 0, tank2_external: false } }), 833);
  // F3D-1: tanks that are not separate only place the total, they do not add up to it (official card: 3.68 t).
  assert.equal(internalFuelMass({ SeparateFuelTanks: false, MaxFuelMass0: 3674, Parts: { tank1_capacity: 1026, tank1_external: false } }), 3674);
  assert.equal(internalFuelMass({ SeparateFuelTanks: false, MaxFuelMass0: 5440, MaxFuelMassExternal0: 1020 }), 4420);
  // Seafire: tanks without the external flag. Il-2M: a tank given twice.
  assert.equal(internalFuelMass({ SeparateFuelTanks: true, Parts: { tank1_capacity: 158, tank2_capacity: 166 } }), 324);
  assert.equal(internalFuelMass({ SeparateFuelTanks: true, Parts: { tank1_capacity: [235.25, 135.25], tank1_external: [false, false] } }), 235.25);
  assert.equal(internalFuelMass({ SeparateFuelTanks: false, MaxFuelMass0: 1100, Parts: { tank1_external: true } }), null);
});

test('disabled controls and helicopters do not inherit fictitious flap or gear capabilities', () => {
  const fm = structuredClone(f15ex);
  fm.AvailableControls = { hasFlapsControl: false, hasAirbrake: false, hasGearControl: false };
  const jet = aircraftSpecificationsFromGame(fm);
  assert.equal(jet.flap_speed_limit, undefined);
  assert.equal(jet.gear_speed_limit, undefined);
  assert.ok(Object.values(jet.flaps).every((present) => present === false));
  fm.PropellerType0 = { Controls: { HasCyclicPitchControl: true }, Mass: { Diameter: 14.6 } };
  fm.PropellerType1 = { Controls: { HasCyclicPitchControl: false }, Mass: { Diameter: 2.4 } };
  const helicopter = aircraftSpecificationsFromGame(fm, { helicopter: true });
  assert.equal(helicopter.rotor_diameter, '14.6 m');
  assert.equal(aircraftSpecificationsFromGame({ Propeller0: { Mass: { Diameter: 14 } }, Propeller1: { Mass: { Diameter: 3 } } }, { helicopter: true }).rotor_diameter, '14 m');
  for (const key of ['flaps', 'speed_limit', 'mach_limit', 'flap_speed_limit', 'gear_speed_limit']) assert.equal(helicopter[key], undefined, key);
  const limits = aircraftSpecificationsFromGame({ ...fm, Vne: 450, VneControl: 320, VneMach: 0.79 }, { helicopter: true });
  assert.equal(limits.speed_limit, '450 km/h');
  assert.equal(limits.mach_limit, '0.79 M');
  assert.equal(aircraftSpecificationsFromGame({ Vne: -1, VneMach: 0, VneControl: 320 }, { helicopter: true }).speed_limit, undefined);
});

test('missing, malformed and sentinel values remain absent, never zero or NaN specifications', () => {
  assert.deepEqual(aircraftSpecificationsFromGame({}), { aircraft: true });
  assert.deepEqual(aircraftSpecificationsFromGame({ Crew: 1.5, Length: Infinity, Wingspan: '11.3', Vne: -1, VneMach: NaN }), { aircraft: true });
  assert.deepEqual(aircraftSpecificationsFromGame({ Aerodynamics: { FlapsAxis: f15ex.Aerodynamics.FlapsAxis } }), { aircraft: true });
});

test('the updater fills absent/datamine aircraft and leaves existing Wiki specifications untouched', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wt-aircraft-specs-'));
  const save = async (name, data) => {
    const target = path.join(root, name);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, typeof data === 'string' ? data : JSON.stringify(data));
  };
  try {
    const known = { aircraft: true, vehicle: 'Known wiki', fetch_status: 'OK', maximum_speed: { rb: 999, unit: 'km/h' }, fuel: 'Wiki fuel', custom_field: 'preserved' };
    await save('Data/vehicle-specifications.json', { keep_metadata: true, vehicles: { known, stale: { aircraft: true, source: 'datamine', vehicle: 'Stale' } } });
    const entries = ['known', 'fresh', 'stale'].map((id) => ({ id, group: 'aircraft', detailUrl: `/datamine/${id}.json`, related: [{ detailUrl: `/datamine/${id}-fm.json` }] }));
    await save('Data/datamine/vehicles/index.json', { commit: 'test-commit', version: 'test-version', entries });
    for (const entry of entries) {
      await save(`Data${entry.detailUrl}`, {});
      await save(`Data${entry.related[0].detailUrl}`, entry.id === 'known' ? { Crew: 1, Mass: { EmptyMass: 999 } } : f15ex);
    }
    for (const file of TREE_FILES) await save(`Data/${file}`, { vehicles: file === 'usa-aviation.json' ? entries.map(({ id }) => ({ unit_id: id, vehicle: id })) : [] });
    await save('artifacts/missing-specifications/test-commit/units_weaponry.csv', '"<ID|readonly|noverify>";"<English>";"<Chinese>"\n');
    const script = fileURLToPath(new URL('../tools/update-missing-specifications.mjs', import.meta.url));
    const run = (extra = {}) => {
      const result = spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8', env: { ...process.env, DATAMINE_COMMIT: 'test-commit', ...extra } });
      assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    };
    run();
    const result = JSON.parse(await readFile(path.join(root, 'Data/vehicle-specifications.json'), 'utf8'));
    assert.deepEqual(result.vehicles.known, known);
    assert.equal(result.keep_metadata, true);
    for (const id of ['fresh', 'stale']) {
      assert.equal(result.vehicles[id].speed_limit, '1,629 km/h');
      assert.equal(result.vehicles[id].fuel, '6.363 t');
      assert.equal(result.vehicles[id].source, 'datamine');
      assert.equal(result.vehicles[id].maximum_speed, undefined);
    }
    run();
    assert.deepEqual(JSON.parse(await readFile(path.join(root, 'Data/vehicle-specifications.json'), 'utf8')), result);
    // Production mode updates every existing Wiki vehicle but keeps engine-dependent Wiki figures.
    run({ GAME_FIRST: '1' });
    const merged = JSON.parse(await readFile(path.join(root, 'Data/vehicle-specifications.json'), 'utf8'));
    assert.equal(merged.vehicles.known.crew, 1);
    assert.equal(merged.vehicles.known.source, 'game+wiki');
    assert.deepEqual(merged.vehicles.known.maximum_speed, known.maximum_speed);
    assert.equal(merged.vehicles.known.fuel, 'Wiki fuel');
    assert.equal(merged.game_source.vehicles, 3);
    run({ GAME_FIRST: '1' });
    assert.deepEqual(JSON.parse(await readFile(path.join(root, 'Data/vehicle-specifications.json'), 'utf8')), merged);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('writing record by record gives the text of JSON.stringify', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wt-write-json-'));
  try {
    for (const data of [{}, { a: 1, skip: undefined, none: {}, list: [1, { b: '中\n"' }], vehicles: { x: { y: [], z: { q: null } }, gone: undefined, w: 'text' }, last: null }]) {
      await writeJson(path.join(root, 'out.json'), data);
      assert.equal(await readFile(path.join(root, 'out.json'), 'utf8'), JSON.stringify(data, null, 2) + '\n');
    }
  } finally { await rm(root, { recursive: true, force: true }); }
});
