import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveGroundSpawns } from '../tools/ground-map-spawns.mjs';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/ground-map-spawns/american-desert.json', import.meta.url)));
const documents = () => structuredClone(fixture.documents);

test('American Desert resolves actual 16-slot groups; RB falls back to AB, not nearby stale briefing or squad pivots', () => {
  const result = resolveGroundSpawns(documents(), 'realistic', '_Dom');
  assert.equal(result.complete, true);
  assert.deepEqual(result.missingMembers, []);
  assert.deepEqual(result.spawns.map(({ x, z, team, slots }) => ({ x, z, team, slots })), [
    { x: 2574.3, z: 1771.9, team: 1, slots: 16 }, { x: 2322.7, z: 1572.9, team: 1, slots: 16 },
    { x: 1728.3, z: 2496.3, team: 2, slots: 16 }, { x: 1909.9, z: 2658.3, team: 2, slots: 16 },
  ]);
  assert.ok(result.spawns.every(spawn => spawn.source.endsWith('_arcade')));
  const sb = resolveGroundSpawns(documents(), 'simulator', '_Dom');
  assert.equal(sb.complete, true);
  assert.ok(sb.spawns.every(spawn => spawn.source.endsWith('_hardcore')));
  assert.equal(result.spawns.length, 4, 'random and individually numbered registrations share the same physical groups');
});

test('game difficulty fallback checks required capture zones as well as squad existence', () => {
  const docs = documents(), main = docs[2].data;
  for (const squad of [...main.units.area_squad].filter(s => s.name.endsWith('_arcade')))
    main.units.area_squad.push({ ...structuredClone(squad), name: squad.name.replace('_arcade', '_realistic') });
  assert.ok(resolveGroundSpawns(docs, 'realistic', '_Dom').spawns.every(s => s.source.endsWith('_arcade')),
    'realistic squads alone must not select RB when the template requires all three RB capture zones');
  for (const name of ['dom_capture_area_01', 'dom_capture_area_02', 'dom_capture_area_03'])
    main.areas[name + '_realistic'] = structuredClone(main.areas[name + '_arcade']);
  assert.ok(resolveGroundSpawns(docs, 'realistic', '_Dom').spawns.every(s => s.source.endsWith('_realistic')));
});

test('a missing slot or unsupported spawn-affecting condition fails closed', () => {
  const missing = documents();
  delete missing[2].data.areas.t1_tankSpawn01_zone01;
  const result = resolveGroundSpawns(missing, 'realistic', '_Dom');
  assert.equal(result.complete, false);
  assert.ok(result.missingMembers.includes('t1_tankSpawn01_zone01'));
  const unknown = documents();
  unknown[3].data.triggers.dom_init.conditions.futureGameCondition = { enabled: true };
  const blocked = resolveGroundSpawns(unknown, 'realistic', '_Dom');
  assert.equal(blocked.complete, false);
  assert.ok(blocked.unresolvedSpawns.includes('dom_init'));
});

test('team and visibility come from respawn registration, never marker names; disabled and air spawns are excluded', () => {
  const area = (x,z) => ({ tm: [[1,0,0],[0,1,0],[0,0,1],[x,0,z]] });
  const trigger = actions => ({ is_enabled: true, events: { initMission: {} }, actions });
  const docs = [{ tag: 'any', data: {
    areas: { t2_misleading: area(1,2), t1_misleading: area(10,20), air: area(9999,9999) },
    triggers: { init: trigger({ missionMarkAsRespawnPoint: [
      { target:'t2_misleading', team:'A', tags:{tank:true},showOnMap:true },
      { target:'t1_misleading', team:'B', tags:{tank:true},showOnMap:true },
      { target:'air', team:'A', tags:{aircraft:true},showOnMap:true },
      { target:'air', team:'B', tags:{tank:true},showOnMap:false },
    ] }), disabled: { ...trigger({ missionMarkAsRespawnPoint: { target:'air', team:'A', tags:{tank:true} } }), is_enabled:false } },
  } }];
  assert.deepEqual(resolveGroundSpawns(docs,'arcade','_Dom').spawns.map(({x,z,team})=>({x,z,team})),
    [{x:1,z:2,team:1},{x:10,z:20,team:2}]);
});

test('difficulty-specific imports do not leak into other modes', () => {
  const docs=documents();
  docs.unshift({ tag:'realistic', data:{ areas:{ t1_tankSpawn01_zone01: { tm:[[1,0,0],[0,1,0],[0,0,1],[10000,0,10000]] } } } });
  assert.equal(resolveGroundSpawns(docs,'arcade','_Dom').spawns[0].x,2574.3);
  assert.notEqual(resolveGroundSpawns(docs,'realistic','_Dom').spawns[0].x,2574.3);
});

test('template-declared initial variables drive sorted spawn registration without an explicit setter', () => {
  const docs=documents();
  // Bttl uses the same sorting switch but relies on its root variable default.
  delete docs[3].data.triggers.dom_init.actions.varSetBool;
  assert.equal(docs[3].data.variables.is_spawn_proximity_sorted,true);
  const result=resolveGroundSpawns(docs,'realistic','_Dom');
  assert.equal(result.complete,true);
  assert.equal(result.spawns.length,4);
  assert.ok(result.executed.includes('dom_set_random_spawn_sorted'));
});

test('copied spawn-name variables use input_var rather than the empty fallback literal', () => {
  const docs=documents();
  const actions=docs[3].data.triggers.dom_init.actions;
  actions.varSetString.unshift({var:'source_spawn_name',value:'dom_t1_tank_spawn_01'});
  const original=actions.varSetString.find(item=>item.value==='dom_t1_tank_spawn_01'&&Array.isArray(item.var));
  original.value='';original.input_var='source_spawn_name';
  const result=resolveGroundSpawns(docs,'realistic','_Dom');
  assert.equal(result.complete,true);
  assert.equal(result.spawns[0].source,'dom_t1_tank_spawn_01_arcade');
});

test('an empty condition block is unconditional even when its combiner is ANY (DeepDef initialization)', () => {
  const docs=documents();docs[3].data.triggers.dom_init.props.conditionsType='ANY';
  assert.equal(resolveGroundSpawns(docs,'realistic','_Dom').complete,true);
});
