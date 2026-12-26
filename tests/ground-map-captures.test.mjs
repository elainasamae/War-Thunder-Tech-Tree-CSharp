import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { areaBox, resolveGroundCaptures } from '../tools/ground-map-captures.mjs';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/ground-map-spawns/american-desert.json', import.meta.url)));
const documents = () => structuredClone(fixture.documents);
const area = (x, z, r = 25) => ({ type: 'Cylinder', tm: [[r, 0, 0], [0, 10, 0], [0, 0, r], [x, 0, z]] });
const trigger = (actions, more = {}) => ({ is_enabled: true, events: { initMission: {} }, actions, ...more });
const capture = (target, army = 0, more = {}) => ({ target, army, canCaptureByGM: true, ...more });
const simple = (areas, triggers, variables = {}) => [{ tag: 'any', data: { areas, triggers, variables } }];

test('American Desert uses registered areas, true radii and registration labels, never briefing markers', () => {
  const docs = documents();
  for (const doc of docs) for (const [name, value] of Object.entries(doc.data.areas ?? {}))
    if (name.startsWith('briefing_')) value.tm[3] = [9999, 0, 9999];
  const result = resolveGroundCaptures(docs, 'realistic', '_Dom');
  assert.equal(result.complete, true);
  assert.deepEqual(result.captures, [
    { x: 1773.3, z: 1818.2, r: 50, team: 0, label: 'A', source: 'dom_capture_area_01_arcade', index: 0 },
    { x: 2044, z: 2054.3, r: 50.6, team: 0, label: 'B', source: 'dom_capture_area_02_arcade', index: 1 },
    { x: 2416.3, z: 2344.2, r: 47.3, team: 0, label: 'C', source: 'dom_capture_area_03_arcade', index: 2 },
  ]);
  const sb = resolveGroundCaptures(docs, 'simulator', '_Dom');
  assert.equal(sb.complete, true);
  assert.ok(sb.captures.every(point => point.source.endsWith('_hardcore')));
});

test('difficulty fallback is decided by the complete game prerequisite set including spawn squads', () => {
  const docs = documents(), main = docs[2].data;
  for (const name of ['dom_capture_area_01', 'dom_capture_area_02', 'dom_capture_area_03'])
    main.areas[name + '_realistic'] = { ...structuredClone(main.areas[name + '_arcade']), tm: area(800, 900).tm };
  assert.ok(resolveGroundCaptures(docs, 'realistic', '_Dom').captures.every(point => point.source.endsWith('_arcade')));
  for (const squad of [...main.units.area_squad].filter(squad => squad.name.endsWith('_arcade')))
    main.units.area_squad.push({ ...structuredClone(squad), name: squad.name.replace('_arcade', '_realistic') });
  const rb = resolveGroundCaptures(docs, 'realistic', '_Dom');
  assert.equal(rb.complete, true);
  assert.ok(rb.captures.every(point => point.source.endsWith('_realistic') && point.x === 800));
});

test('mission ownership, import switches and difficulty filtering determine the active geometry', () => {
  const docs = simple({ zone: area(10, 20) }, { init: trigger({ missionMarkAsCaptureZone: capture('zone') }) });
  docs.push({ tag: 'any', data: { areas: { zone: area(900, 900) } } });
  docs.unshift({ tag: 'realistic', data: { areas: { zone: area(30, 40) } } });
  docs.unshift({ tag: 'any', importAreas: false, data: { areas: { zone: area(1000, 1000) } } });
  assert.equal(resolveGroundCaptures(docs, 'arcade', '_Dom').captures[0].x, 10);
  assert.equal(resolveGroundCaptures(docs, 'realistic', '_Dom').captures[0].x, 30);
});

test('army controls ownership; name sorting does not reorder capture labels or change team bases', () => {
  const docs = simple({ z_last: area(10, 0), a_first: area(20, 0), team1_named: area(30, 0) }, {
    init: trigger({ missionMarkAsCaptureZone: [capture('z_last'), capture('a_first'), capture('team1_named', 2)] }),
  });
  assert.deepEqual(resolveGroundCaptures(docs, 'arcade', '_Dom').captures.map(({ source, label, team }) => ({ source, label, team })), [
    { source: 'z_last', label: 'A', team: 0 }, { source: 'a_first', label: 'B', team: 0 }, { source: 'team1_named', label: '', team: 2 },
  ]);
});

test('Defense initialization follows its enabled short timer, variable existence check and actual postfix', () => {
  const docs = simple({ left: area(1, 2), right: area(3, 4) }, {
    a: trigger({ varSetString: { var: 'zone', value: 'left' }, triggerEnable: { target: 'start' } },
      { conditions: { missionNamePostfix: { postfix: '_DBttlA' } } }),
    b: trigger({ varSetString: { var: 'zone', value: 'right' }, triggerEnable: { target: 'start' } },
      { conditions: { missionNamePostfix: { postfix: '_DBttlB' } } }),
    start: trigger({ missionMarkAsCaptureZone: capture('@zone', 2) }, { is_enabled: false,
      events: { timeExpires: { time: 0.01 } }, conditions: { objectExists: { target: 'isAADef', type: 'var' },
        varCompareBool: { var_value: 'isAADef', value: false, comparasion_func: 'equal' } } }),
  }, { isAADef: false });
  const result = resolveGroundCaptures(docs, 'realistic', '_DBttlB');
  assert.equal(result.complete, true);
  assert.deepEqual(result.captures.map(point => point.source), ['right']);
});

test('Break initializes numbered areas through periodic trigger chains without showing future captured stages', () => {
  const docs = simple({ point_01: area(1, 2), point_02: area(300, 400) }, {
    init: trigger({ varSetInt: { var: 'stage', value: 1 }, triggerEnable: { target: 'fill' } }),
    fill: trigger({ varSetString: { var: 'name', value: 'point_' }, varAddString: { var: 'name', value: '@stage', digits: 2 },
      triggerEnable: { target: 'activate' } }, { is_enabled: false, events: { periodicEvent: { time: 0.1 } } }),
    activate: trigger({ missionMarkAsCaptureZone: capture('@name', 1, { canCaptureOnGround: false }),
      triggerEnable: { target: 'captured' } }, { is_enabled: false, events: { periodicEvent: { time: 0.1 } } }),
    captured: trigger({ varModify: { var: 'stage', operator: 'add', value: 1 }, triggerEnable: { target: 'fill' } },
      { is_enabled: false, events: { periodicEvent: { time: 1 } }, conditions: { missionIsZoneCaptured: { target: '@name', army: 2 } } }),
  });
  const result = resolveGroundCaptures(docs, 'realistic', '_Bto');
  assert.equal(result.complete, true);
  assert.equal(result.captures.length, 1);
  assert.equal(result.captures[0].source, 'point_01');
  assert.deepEqual(result.deferred, ['captured']);
});

test('explicit icon indexes retain the game label even for a defended team objective', () => {
  const docs = simple({ zone: area(1, 2), second: area(3, 4) }, {
    init: trigger({ missionMarkAsCaptureZone: [capture('zone', 1, { iconIndex: 0 }), capture('second', 2, { iconIndexVar: 'index' })] }),
  }, { index: 2 });
  assert.deepEqual(resolveGroundCaptures(docs, 'arcade', '_deepdefa').captures.map(point => point.label), ['A', 'C']);
});

test('removed, disabled and air-only capture registrations do not become ground objectives', () => {
  const docs = simple({ zone: area(1, 2), air: area(9, 9), keep: area(5, 6) }, {
    init: trigger({ missionMarkAsCaptureZone: [capture('zone'), capture('keep'), { target: 'zone', disableZone: true },
      { target: 'air', army: 0, canCaptureInAir: true } ] }),
    neverEnabled: trigger({ missionMarkAsCaptureZone: capture('air') }, { is_enabled: false }),
  });
  assert.deepEqual(resolveGroundCaptures(docs, 'arcade', '_Dom').captures.map(point => point.source), ['keep']);
});

test('missing areas, unsupported geometry and unknown capture-affecting branches fail closed', () => {
  const missing = simple({}, { init: trigger({ missionMarkAsCaptureZone: capture('missing') }) });
  assert.equal(resolveGroundCaptures(missing, 'arcade', '_Dom').complete, false);
  assert.deepEqual(resolveGroundCaptures(missing, 'arcade', '_Dom').missingAreas, ['missing']);
  const unknown = simple({ zone: area(1, 2) }, { init: trigger({ triggerEnable: { target: 'start' } },
    { conditions: { futureCondition: {} } }), start: trigger({ missionMarkAsCaptureZone: capture('zone') }, { is_enabled: false }) });
  assert.deepEqual(resolveGroundCaptures(unknown, 'arcade', '_Dom').unresolvedCaptures, ['init']);
  const shape = simple({ zone: { ...area(1, 2), type: 'Point' } }, { init: trigger({ missionMarkAsCaptureZone: capture('zone') }) });
  assert.equal(resolveGroundCaptures(shape, 'arcade', '_Dom').complete, false);
  assert.deepEqual(resolveGroundCaptures(shape, 'arcade', '_Dom').unsupportedGeometry, ['zone:Point']);
});

test('box transforms describe complete edge lengths and elliptic areas retain both horizontal radii', () => {
  const turn = Math.PI / 6, vector = (length, quarter = 0) => [Math.cos(turn + quarter) * length, 0, Math.sin(turn + quarter) * length];
  const box = { type: 'Box', tm: [vector(40), [0, 10, 0], vector(20, Math.PI / 2), [1, 0, 2]] };
  const ellipse = { type: 'Cylinder', tm: [vector(48.06158), [0, 10, 0], vector(47.7558, Math.PI / 2), [3, 0, 4]] };
  const result = resolveGroundCaptures(simple({ box, ellipse }, { init: trigger({ missionMarkAsCaptureZone: [capture('box'), capture('ellipse')] }) }), 'arcade', '_Dom');
  assert.equal(result.complete, true);
  assert.deepEqual(result.captures[0], { x: 1, z: 2, r: 22.4, shape: 'box', w: 40, h: 20, angle: 30, team: 0, label: 'A', source: 'box', index: 0 });
  assert.deepEqual(result.captures[1], { x: 3, z: 4, r: 48.1, shape: 'ellipse', rx: 48.1, rz: 47.8, angle: 30, team: 0, label: 'B', source: 'ellipse', index: 1 });
});

test('string suffix copies, variable comparisons and missing explicit index values do not use fallback guesses', () => {
  const docs = simple({ point_02: area(1, 2) }, {
    init: trigger({ varAddString: { var: 'name', input_var: 'stage', value: 99, digits: 2 }, triggerEnable: { target: 'start' } }),
    start: trigger({ missionMarkAsCaptureZone: capture('@name', 0, { iconIndexVar: 'index' }) }, { is_enabled: false,
      conditions: { varCompareInt: { var_value: 'stage', var_value_other: 'targetStage', value: 0, comparasion_func: 'equal' } } }),
  }, { name: 'point_', stage: 2, targetStage: 2, index: 1 });
  assert.equal(resolveGroundCaptures(docs, 'arcade', '_Dom').captures[0].label, 'B');
  delete docs[0].data.variables.index;
  const unknownIndex = resolveGroundCaptures(docs, 'arcade', '_Dom');
  assert.equal(unknownIndex.complete, false);
  assert.deepEqual(unknownIndex.unresolvedCaptures, ['start:iconIndexVar']);
});

test('late timers and action waits cannot expose future objectives as initial points', () => {
  const docs = simple({ now: area(1, 2), future: area(3, 4) }, {
    init: trigger({ missionMarkAsCaptureZone: capture('now'), wait: { time: 30 }, triggerEnable: { target: 'later' } }),
    later: trigger({ missionMarkAsCaptureZone: capture('future') }, { is_enabled: false, events: { timeExpires: { time: 30 } } }),
  });
  const waited = resolveGroundCaptures(docs, 'arcade', '_Dom');
  assert.equal(waited.complete, true);
  assert.deepEqual(waited.captures.map(point => point.source), ['now']);
  assert.deepEqual(waited.deferred, ['init:wait']);
  delete docs[0].data.triggers.init.actions.wait;
  const late = resolveGroundCaptures(docs, 'arcade', '_Dom');
  assert.equal(late.complete, false);
  assert.deepEqual(late.unresolvedCaptures, ['later:delayed event']);
});

test('the battle area is the one the triggers put on the map, not one that is only named after the difficulty', () => {
  // Finland: a realistic battle without its own zones falls back to the arcade area; the template also holds
  // fake_battlearea, which nothing uses.
  const box = (x, z, w, h = w) => ({ type: 'Box', tm: [[0, 0, w], [0, 100, 0], [-h, 0, 0], [x, 0, z]] });
  const docs = simple({ zone: area(1, 2), fake_battlearea: box(1109.8, 1069.8, 1469.7), dom_battle_area_arcade: box(1036.2, 1054.4, 1700, 1600), kill: area(0, 0, 150) }, {
    init: trigger({ missionMarkAsCaptureZone: capture('zone'), varSetString: { var: 'battle_area_name', value: 'dom_battle_area' }, triggerEnable: { target: 'fallback' } }),
    fallback: trigger({ varAddString: { var: 'battle_area_name', value: '_arcade' }, triggerEnable: { target: ['show', 'kill'] } }, { is_enabled: false }),
    show: trigger({ missionBattleArea: { ground: true, mapArea: true, area: '@battle_area_name' } }, { is_enabled: false, conditions: { objectExists: { type: 'area', target: '@battle_area_name' } } }),
    kill: trigger({ missionBattleArea: { ground: true, mapArea: false, killArea: true, area: 'kill' } }, { is_enabled: false }),
  });
  const { battleArea } = resolveGroundCaptures(docs, 'realistic', '_Dom');
  assert.equal(battleArea.name, 'dom_battle_area_arcade');
  // Turned by 90°: the sides change places, the grid stays upright. A cylinder spans twice its radius.
  assert.deepEqual(areaBox(battleArea.area), { x: 1036.2, z: 1054.4, w: 1600, h: 1700, angle: 0 });
  assert.deepEqual(areaBox(area(5, 6, 150)), { x: 5, z: 6, w: 300, h: 300, angle: 0 });
});
