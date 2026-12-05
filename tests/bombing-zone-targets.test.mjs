import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { BOMBING_ZONE_TARGET_PATHS as paths, bombingZoneTargetCatalog, bombingZoneRankCeiling, bombingZoneTargets, isAirRealisticAircraft } from '../tools/bombing-zone-targets.mjs';

const fixture = JSON.parse(await fs.readFile(new URL('./fixtures/bombing-zone-targets.json', import.meta.url)));
const originals = Object.fromEntries(Object.entries(fixture.sources).map(([path, source]) => [path, source.document]));
const modes = 'const RESPAWN_COUNT_MODE = { UNLIMITED = -2; ONE_FOR_EACH_CREW = -1; SINGLE_SPAWN = 1 }';
const data = () => structuredClone(originals);
const rankRules = { conversion: 'let calcBattleRatingFromRank = @(economicRank) round_by_value(economicRank / 3.0 + 1, 0.1)',
  spread: 'const DEFAULT_MM_RANGE_MRANK_SPREAD = 3\n' };
const catalog = (docs = data(), sourceModes = modes, ceiling = 42) => bombingZoneTargetCatalog(docs, sourceModes, ceiling, rankRules);
const aircraft = (rank, modifications = {}) => ({ unitClass: 'exp_fighter', economicRankHistorical: rank, modifications });
const profile = (rank, modifications) => bombingZoneTargets(catalog(), aircraft(rank, modifications));

test('ordinary four-base Air RB uses only the standard six health bands', () => {
  assert.deepEqual(Object.keys(paths), ['respawning']);
  assert.deepEqual([...new Set(catalog().bands.map(v => v.health))].sort((a, b) => a - b),
    [4000, 6000, 10000, 16000, 22000, 25900]);
  const result = profile(0);
  assert.equal(result.mode, 'air_realistic');
  assert.equal(result.burnout_remaining_fraction, 0.1);
  assert.equal(result.burnout_requires_strictly_below, true);
  assert.deepEqual(result.variants.map(v => v.health), [4000]);
  assert(result.variants.every(v => v.room_br_min === 1 && v.room_br_max === 2));
  assert.match(result.note, /四基地/);
  assert.match(result.note, /组队/);
});

test('legacy and special JIP documents cannot add health alternatives to normal Air RB', () => {
  const onlyStandard = { [paths.respawning]: data()[paths.respawning] };
  assert.deepEqual(catalog(onlyStandard), catalog());
  const unrelated = data();
  for (const path of Object.keys(unrelated)) if (path !== paths.respawning)
    unrelated[path] = { obsolete: true, arbitraryHealth: 999999 };
  assert.deepEqual(catalog(unrelated), catalog());
  for (let rank = 21; rank <= 42; rank++)
    assert.deepEqual(profile(rank).variants.map(v => v.health), [25900]);
});

test('normal room TOP ranks use own through own+3, including the 5.0 and 8.0 boundaries', () => {
  assert.deepEqual(profile(9).variants.map(v => v.health), [10000, 16000]); // own 4.0, room top 4.0..5.0
  assert.deepEqual(profile(12).variants.map(v => [v.health, v.room_br_min, v.room_br_max]),
    [[16000, 5, 6]]);
  assert.deepEqual(profile(18).variants.map(v => [v.health, v.room_br_min, v.room_br_max]),
    [[22000, 7, 7.7], [25900, 8, 8]]);
  assert.deepEqual(profile(21).variants.map(v => [v.health, v.room_br_min, v.room_br_max]),
    [[25900, 8, 9]]);
});

test('selected dynamic BR configurations union their possible rooms, never sum modifications or force weapon minimum', () => {
  const result = profile(9, { first: { addMrank: 3 }, duplicate: { addMrank: 3 }, second: { addMrank: 4 }, irrelevant: {} });
  assert.deepEqual(result.variants.map(v => [v.health, v.room_br_min, v.room_br_max]),
    [[10000, 4, 4.7], [16000, 5, 6.3]]);
  assert.deepEqual(profile(12, { distant: { addMrank: 9 } }).variants.map(v => v.health), [16000, 25900]); // no invented 22000 gap
  assert.throws(() => profile(21, { distant: { addMrank: 9 } }), /Disjoint/);
});

test('game and aircraft ceilings prevent impossible top-tier rooms and update with the snapshot', () => {
  const costs = { economicRankMax: 42, ordinary: aircraft(40), dynamic: aircraft(39, { advanced: { addMrank: 3 } }),
    tank: { unitClass: 'exp_tank', economicRankHistorical: 80 } };
  assert.equal(bombingZoneRankCeiling(costs), 42);
  assert(profile(42).variants.every(v => v.room_br_min === 15 && v.room_br_max === 15));
  costs.economicRankMax = 45;
  assert.equal(bombingZoneRankCeiling(costs), 42); // another mode's cap does not raise Air RB
  costs.ordinary.economicRankHistorical = 43;
  assert.equal(bombingZoneRankCeiling(costs), 43);
  const expanded = bombingZoneTargets(catalog(data(), modes, 43), aircraft(42));
  assert(expanded.variants.every(v => v.room_br_max === 15.3));
});

test('invalid Air RB or dynamic rank data fails closed instead of borrowing ground BR', () => {
  for (const rank of [undefined, null, -1, 12.5, '12', NaN])
    assert.throws(() => bombingZoneTargets(catalog(), { ...aircraft(rank), economicRankTankHistorical: 12 }), /economic rank/);
  for (const delta of [-1, 1.5, '3', [3], NaN]) assert.throws(() => profile(12, { invalid: { addMrank: delta } }), /addMrank/);
  assert.throws(() => profile(43), /ceiling/);
  assert.throws(() => bombingZoneRankCeiling({ plane: aircraft(12) }), /ceiling/);
  assert.throws(() => bombingZoneRankCeiling({ economicRankMax: 42 }), /No aircraft/);
  assert.equal(bombingZoneTargets(catalog(), { unitClass: 'exp_helicopter' }), null);
});

test('same-snapshot GUI conversion or default matchmaking changes stop automatic publication', () => {
  assert.throws(() => bombingZoneTargetCatalog(data(), modes, 42), /conversion changed/);
  assert.throws(() => bombingZoneTargetCatalog(data(), modes, 42, { ...rankRules,
    conversion: rankRules.conversion.replace('/ 3.0', '/ 4.0') }), /conversion changed/);
  assert.throws(() => bombingZoneTargetCatalog(data(), modes, 42, { ...rankRules,
    spread: 'const DEFAULT_MM_RANGE_MRANK_SPREAD = 4\n' }), /spread changed/);
});

test('health changes in the game snapshot automatically replace a health alternative', () => {
  const docs = data();
  docs[paths.respawning].triggers.bdt_balance_routine.bomb_areas_21_50_check.actions.varSetReal.value = 27000;
  const values = bombingZoneTargets(catalog(docs), aircraft(21)).variants.map(v => v.health);
  assert.deepEqual(values, [27000]); // no stale legacy/JIP value survives
});

test('unexplained writes, missing templates, nonliteral or invalid health fail before publishing', () => {
  const missing = data(); delete missing[paths.respawning];
  assert.throws(() => catalog(missing), /Missing/);
  for (const value of [0, -100, null, '25900', 25900.5]) {
    const docs = data(); docs[paths.respawning].triggers.bdt_balance_routine.bomb_areas_21_50_check.actions.varSetReal.value = value;
    assert.throws(() => catalog(docs), /Invalid/);
  }
  const unknown = data();
  unknown[paths.respawning].triggers.extra = { actions: { varModify: { var: 'bdt_base_hp', operator: 'mul', value: 2 } } };
  assert.throws(() => catalog(unknown), /Unrecognized/);
  const indirect = data();
  indirect[paths.respawning].triggers.bdt_balance_routine.bomb_areas_0_3_check.actions.varSetReal.input_var = 'another_hp';
  assert.throws(() => catalog(indirect), /literal health/);
});

test('gaps, unactivated balance bands and no-longer-variable bases fail closed', () => {
  const docs = data();
  docs[paths.respawning].triggers.bdt_balance_routine.bomb_areas_4_7_check.conditions.varCompareInt[0].value = 4;
  assert.throws(() => catalog(docs), /gaps/);
  const disabled = data(); disabled[paths.respawning].triggers.bdt_init.actions.triggerEnable = [];
  assert.throws(() => catalog(disabled), /not activated/);
  const direct = data(); direct[paths.respawning].triggers.bdt_spawn_routine.bdt_t1_spawn_zone_show.actions.missionSetBombingArea.use_variable = false;
  assert.throws(() => catalog(direct), /calculated health/);
});

test('normal Air RB stays single-spawn and does not use the helicopter adjustment', () => {
  assert.throws(() => catalog(data(), modes.replace('SINGLE_SPAWN = 1', 'SINGLE_SPAWN = 2')), /Single-spawn/);
  const heli = data(); heli[paths.respawning].variables.bdt_mission_mode = 'heli';
  assert.throws(() => catalog(heli), /plane mode/);
  const condition = data(); condition[paths.respawning].triggers.bdt_balance_routine.bomb_areas_helicpoters_check.conditions.varCompareString.value = 'planes';
  assert.throws(() => catalog(condition), /helicopter-only/);
});

test('plane-only profiles exclude helicopters, ground vehicles and unidentified classes', () => {
  for (const unitClass of ['exp_fighter', 'exp_assault', 'exp_bomber']) assert(isAirRealisticAircraft({ unitClass }));
  for (const unitClass of ['exp_helicopter', 'exp_tank', 'exp_human', null]) assert.equal(isAirRealisticAircraft({ unitClass }), false);
  assert.equal(isAirRealisticAircraft(undefined), false);
});

test('burnout scalars sync from the game, while invalid or differing team rules stop publication', () => {
  for (const [field, value] of [['hpFireMult', 0], ['hpFireMult', -0.1], ['hpFireMult', 1],
    ['hpFireMult', undefined], ['hpFireMult', NaN], ['fireSpeed', 0], ['fireSpeed', -0.01], ['fireSpeed', undefined]]) {
    const docs = data();
    docs[paths.respawning].triggers.bdt_spawn_routine.bdt_t1_spawn_zone_show.actions.missionSetBombingArea[field] = value;
    assert.throws(() => catalog(docs), /burnout fraction|fire speed/);
  }
  const changed = data();
  const set1 = changed[paths.respawning].triggers.bdt_spawn_routine.bdt_t1_spawn_zone_show.actions.missionSetBombingArea;
  const set2 = changed[paths.respawning].triggers.bdt_spawn_routine.bdt_t2_spawn_zone_show.actions.missionSetBombingArea;
  set1.hpFireMult = 0.08;
  assert.throws(() => catalog(changed), /team burnout parameters differ/);
  set2.hpFireMult = 0.08;
  set1.fireSpeed = set2.fireSpeed = 0.04;
  const result = bombingZoneTargets(catalog(changed), aircraft(21));
  assert.equal(result.burnout_remaining_fraction, 0.08);
  assert.equal(result.burnout_requires_strictly_below, true);
});
