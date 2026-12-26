import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { aircraftCard, behindGame, cardCorrections, newFacts } from '../tools/update-aircraft-specifications.mjs';
import { noteGame, noteReading, readingOrder } from '../tools/update-new-vehicles-wiki.mjs';
import { parseAircraftPage } from '../tools/update-aircraft-specs-wiki.mjs';
import { TREE_FILES } from '../tools/update-tech-trees.mjs';

// Trimmed from gszabi99/War-Thunder-Datamine b25b9c9 (2.63.0.32): flightmodels/fm/p_43a_1.blkx, unittags.blkx, modifications.blkx.
const p43 = {
  Crew: 1, Length: 8.6805,
  Mass: { EmptyMass: 2596.5, OilMass: 50, MaxNitro: 0, MaxFuelMass0: 593, SeparateFuelTanks: true,
    Parts: { tank1_capacity: 296.5, tank1_external: false, tank2_capacity: 296.5, tank2_external: false } },
  Aerodynamics: { WingPlane: { Span: 10.97, Strength: { CritOverload: [-130815, 174420], VNE: 760, MNE: 0.75 },
    Areas: { LeftIn: 5.3426, LeftMid: 3.2, LeftOut: 1.85, RightIn: 5.3426, RightMid: 3.2, RightOut: 1.85, Aileron: 0.907663 } } },
};
const shop = { maxAltitude: 11000, maxSpeed: 159.167, turnTime: 19, airfieldLen: 320, maxSpeedAlt: 6096, climbSpeed: 12.48, wingLoading: 162 };
const table = {
  structure_str: { invertEnableLogic: true, effects: { mulMass: 1.025 } },
  new_cover: { invertEnableLogic: true, effects: { mulMass: 1.03, mulCdmin: 1.025 } },
  hp_105: { invertEnableLogic: true, effects: { mulHorsePowers: 0.945 } },
  '150_octan_fuel': { invertEnableLogic: false, effects: { mulHorsePowers: 1.05 } },
  g_suit: { invertEnableLogic: false, effects: { gForceTolerationMult: 0.9 } },
};
const modifications = { structure_str: {}, new_cover: {}, hp_105: {}, g_suit: {} };
const range = (minimum, maximum) => ({ minimum, maximum });
const modes = (rb, ab, unit) => ({ ab, rb, sb: { ...rb }, unit });
// The official card of the current version (reference values: speed 573, climb 12.5, turn 19, weight 2.74 / arcade 2.67 t).
const current = {
  aircraft: true, maximum_speed: modes(range(538, 573), range(554, 595), 'km/h'), climb_rate: modes(range(9.6, 12.5), range(9.7, 15.9), 'm/s'),
  turn_time: modes(range(19, 20.6), range(18.2, 19.9), 's'), base_weight: modes(range(2.74, 2.82), range(2.67, 2.81), 't'),
  max_speed_altitude: 6096, max_altitude: '11,000 m', takeoff_run: '320 m', wing_loading: '160 kg/m²', g_limit: '≈ -8/11 G',
};

test('the fully modified card follows from the statcard table and the flight model', () => {
  const card = aircraftCard({ fm: p43, shop, modifications, table });
  assert.equal(Math.round(card.maximum_speed), 573);
  assert.deepEqual([card.climb_rate, card.turn_time, card.max_altitude, card.takeoff_run], [12.48, 19, 11000, 320]);
  assert.equal(card.base_weight.rb.toFixed(2), '2.74');
  assert.equal(card.base_weight.ab.toFixed(2), '2.67');
  assert.equal(Math.round(card.wing_loading), 160);
  assert.deepEqual(card.g_limit.map(Math.round), [-8, 11]);
  assert.deepEqual(cardCorrections(current, card), {});
  assert.deepEqual(behindGame(current, card, { length: '8.7 m' }), []);
});

test('better fuel and other guns are not in the statcard value: those performance figures stay the wiki\'s', () => {
  for (const extra of [{ '150_octan_fuel': {} }, { heavy_guns: { invertEnableLogic: false, effects: { commonWeapons: { Weapon: {} } } } }]) {
    const card = aircraftCard({ fm: p43, shop, modifications: { ...modifications, ...extra }, table });
    for (const field of ['maximum_speed', 'climb_rate', 'turn_time']) assert.equal(card[field], undefined, field);
    assert.equal(card.max_altitude, 11000);
  }
  const helicopter = aircraftCard({ fm: p43, shop, modifications, table, helicopter: true });
  for (const field of ['turn_time', 'takeoff_run', 'wing_loading', 'g_limit']) assert.equal(helicopter[field], undefined, field);
});

test('only what the game files contradict is replaced, and an absent card is filled', () => {
  const card = aircraftCard({ fm: p43, shop, modifications, table });
  const old = { ...current, maximum_speed: modes(range(530, 566), range(546, 587), 'km/h'), base_weight: modes(range(2.81, 2.9), range(2.74, 2.88), 't'), max_altitude: '9,700 m', wing_loading: '154 kg/m²' };
  assert.deepEqual(cardCorrections(old, card), {
    maximum_speed: { rb: 573, sb: 573, unit: 'km/h' }, base_weight: { ab: 2.67, rb: 2.74, sb: 2.74, unit: 't' }, max_altitude: '11,000 m', wing_loading: '160 kg/m²',
  });
  assert.deepEqual(behindGame({ ...current, fuel: '0.4 t (1h 5m)', length: '8.5 m' }, card, { fuel: '0.593 t', length: '8.7 m' }).sort(), ['fuel', 'length']);
  // Where the wiki says the same its own text stays (with the endurance); a swing wing's range counts as a whole.
  const wiki = { fuel: '0.59 t (1h 37m)', mach_limit: '0.61 M', wingspan: '9.7 — 19.2 m' };
  assert.deepEqual(newFacts(wiki, { crew: 1, fuel: '0.593 t', mach_limit: '0.607 M', wingspan: '9.7 — 19.2 m' }), { crew: 1 });
  assert.deepEqual(newFacts(wiki, { fuel: '0.65 t', wingspan: '9.7 — 19.5 m', length: '8.7 m' }), { fuel: '0.65 t', wingspan: '9.7 — 19.5 m', length: '8.7 m' });
  assert.deepEqual(Object.keys(cardCorrections({ aircraft: true }, card)).sort(), Object.keys(current).filter((field) => field !== 'aircraft').sort());
  // An official G limit off the formula stays as long as the weight it belongs to is current.
  assert.deepEqual(cardCorrections({ ...current, g_limit: '≈ -8/13 G' }, card), {});
  assert.deepEqual(cardCorrections({ aircraft: true }, aircraftCard({})), {});
});

test('the flap limit of a single position is its own line, not the gear limit below it', () => {
  const line = (header, rest) => `<div class="game-unit_chars-line"> <span class="game-unit_chars-header">${header}</span> ${rest} </div>`;
  const value = (text) => `<span class="game-unit_chars-value"> ${text} </span>`;
  const gear = line('Gear Speed Limit (IAS)', value('320 km/h'));
  const one = parseAircraftPage(`<div id="specification">${line('Flap Speed Limit (IAS)', value('270 km/h'))}${gear}</div>`);
  assert.deepEqual([one.flap_speed_limit, one.flap_speed_positions, one.gear_speed_limit], ['270 km/h', undefined, '320 km/h']);
  const several = parseAircraftPage(`<div id="specification">${line('Flap Speed Limit (IAS)', '<span class="game-unit_chars-info"> L / T / C </span>')}<div class="game-unit_chars-subline"> <span></span> ${value('320 / 469 / 498 km/h')} </div>${gear}</div>`);
  assert.deepEqual([several.flap_speed_limit, several.flap_speed_positions], ['320 / 469 / 498 km/h', ['L', 'T', 'C']]);
});

test('a page is read again when the game files of its vehicle change', () => {
  assert.deepEqual(noteGame(undefined, 'a'), { game: 'a' });
  assert.deepEqual(noteGame({ status: 'ok' }, 'a', true), { status: 'ok', game: 'a', again: 2 });
  const changed = noteGame({ status: 'ok', game: 'a', tries: 5 }, 'b');
  assert.deepEqual(changed, { status: 'ok', game: 'b', again: 2 });
  // Read twice: the wiki may still show the old version the first time.
  const once = noteReading(changed);
  assert.deepEqual(once, { status: 'ok', game: 'b', again: 1 });
  assert.deepEqual(noteReading(once), { status: 'ok', game: 'b' });
  // A page the game files keep contradicting is given up after some tries, until the next change.
  let record = changed, readings = 0;
  while ((record = noteGame(record, 'b', true)).again) { record = noteReading(record, true); readings++; }
  assert.equal(readings, 5);
  assert.equal(noteGame(record, 'c', true).again, 2);
});

test('vehicles without a page and changed ones come first, the rest in turn', () => {
  const vehicles = ['recent', 'old', 'never', 'changed', 'new'].map((id) => ({ id, waiting: id === 'new' }));
  const history = { recent: { attempted_at: '2026-12-22' }, old: { attempted_at: '2026-11-13' }, changed: { attempted_at: '2026-12-22', again: 2 }, new: { attempted_at: '2026-12-23' } };
  assert.deepEqual(readingOrder(vehicles, history).map((v) => v.id), ['new', 'changed', 'never', 'old', 'recent']);
  const many = Array.from({ length: 1000 }, (_, i) => ({ id: String(i).padStart(4, '0'), waiting: false }));
  const owed = Object.fromEntries(many.slice(0, 500).map((v) => [v.id, { again: 1 }]));
  const queue = readingOrder(many, owed);
  assert.equal(queue.filter((v) => owed[v.id]).length, 240);
  assert.equal(queue.length, 320);
});

test('the step corrects stale cards, reads default flight models and gives the same result twice', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wt-aircraft-card-'));
  const save = async (name, data) => {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await writeFile(path.join(root, name), typeof data === 'string' ? data : JSON.stringify(data));
  };
  try {
    const old = { ...current, vehicle: 'P-43A-1', fetch_status: 'OK', maximum_speed: modes(range(530, 566), range(546, 587), 'km/h'), length: '8.5 m', armament: [] };
    await save('Data/vehicle-specifications.json', { vehicles: { stale: old, current: { ...current, vehicle: 'Current', fetch_status: 'OK' } } });
    await save('Data/datamine/vehicles/index.json', { commit: 'c', version: 'v', entries: [
      { id: 'stale', group: 'aircraft', file: 'aces.vromfs.bin_u/gamedata/flightmodels/stale.blkx', detailUrl: '/unit.json', related: [] },
      { id: 'current', group: 'aircraft', file: 'aces.vromfs.bin_u/gamedata/flightmodels/current.blkx', detailUrl: '/unit.json', related: [{ file: 'aces.vromfs.bin_u/gamedata/flightmodels/fm/x.blkx', detailUrl: '/fm.json' }] },
      { id: 'fresh', group: 'aircraft', file: 'aces.vromfs.bin_u/gamedata/flightmodels/fresh.blkx', detailUrl: '/unit.json', related: [{ file: 'aces.vromfs.bin_u/gamedata/flightmodels/fm/x.blkx', detailUrl: '/fm.json' }] },
    ] });
    await save('Data/unit.json', { modifications });
    await save('Data/fm.json', p43);
    const cache = 'artifacts/missing-specifications/c';
    await save(`${cache}/fm__stale.blkx`, p43);
    await save(`${cache}/unittags.blkx`, { Stale: { Shop: shop }, current: { Shop: shop }, fresh: { Shop: shop } });
    await save(`${cache}/modifications.blkx`, { modifications: table });
    for (const file of TREE_FILES) await save(`Data/${file}`, { vehicles: file === 'usa-aviation.json' ? ['stale', 'current', 'fresh'].map((id) => ({ unit_id: id, vehicle: id })) : [] });
    const run = async () => {
      const result = spawnSync(process.execPath, [fileURLToPath(new URL('../tools/update-aircraft-specifications.mjs', import.meta.url))], { cwd: root, encoding: 'utf8', env: { ...process.env, DATAMINE_COMMIT: 'c' } });
      assert.equal(result.status, 0, result.stderr);
      return readFile(path.join(root, 'Data/vehicle-specifications.json'), 'utf8');
    };
    const first = await run();
    const { vehicles } = JSON.parse(first);
    assert.deepEqual(vehicles.stale.maximum_speed, { ab: range(546, 587), rb: 573, sb: 573, unit: 'km/h' });
    assert.equal(vehicles.stale.length, '8.7 m');
    assert.deepEqual(vehicles.stale.armament, []);
    assert.equal(vehicles.stale.source, 'game+wiki');
    for (const field of ['maximum_speed', 'climb_rate', 'turn_time', 'base_weight', 'max_altitude']) assert.deepEqual(vehicles.current[field], current[field], field);
    assert.equal(vehicles.fresh.source, 'datamine');
    assert.deepEqual(vehicles.fresh.maximum_speed, { rb: 573, sb: 573, unit: 'km/h' });
    assert.equal(await run(), first);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
