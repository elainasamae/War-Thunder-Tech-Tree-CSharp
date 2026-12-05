import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gridCell, missionLabels, missionLevel, resolveSelection, toLocal, viewBoxFor, type GroundData } from '../src/maps/model';

const data: GroundData = JSON.parse(readFileSync('Data/maps/ground.json', 'utf8'));

test('published ground maps cover the random-battle locations with usable variants', () => {
  assert.ok(data.maps.length >= 50);
  for (const map of data.maps) {
    assert.ok(map.name.zh && map.missions.length, map.id);
    for (const mission of map.missions) {
      assert.ok(!/[【】[\]]/.test(mission.mode.zh), mission.mode.zh);
      for (const [difficulty, v] of Object.entries(mission.variants)) {
        const where = `${mission.id} ${difficulty}`;
        assert.ok(v.area.w > 100 && v.area.h > 100, where);
        assert.ok(Math.abs(v.area.angle) <= 45, where);
        assert.ok(v.captures.length + v.spawns.length > 0, where);
        assert.ok(v.spawns.every((s) => s.team === 1 || s.team === 2), where);
        // Regular modes have a handful of zones and spawn groups, not every spawn slot.
        assert.ok(v.captures.length <= 8 && v.spawns.length <= 8, where);
        // Zones and spawns belong to the battle area they are shown in, with real zone sizes.
        const inside = (p: { x: number; z: number }, slack: number) =>
          Math.abs(p.x - v.area.x) <= (v.area.w / 2) * (1 + slack) + 5 && Math.abs(p.z - v.area.z) <= (v.area.h / 2) * (1 + slack) + 5;
        assert.ok(v.captures.every((c) => inside(c, 0) && c.r >= 8), `${where} captures`);
        assert.ok(v.spawns.every((s) => inside(s, 0.25)), `${where} spawns`);
      }
    }
  }
  const names = data.maps.map((m) => m.name.zh);
  assert.equal(new Set(names).size, names.length, 'map names are distinct');
});

test('mode-specific zones: domination 3, conquest 1, battle 2 team bases; circular areas span their diameter', () => {
  const missions = data.maps.flatMap((m) => m.missions);
  for (const mission of missions)
    for (const v of Object.values(mission.variants)) {
      if (/^_Dom/.test(mission.modeKey)) assert.equal(v.captures.length, 3, mission.id);
      if (/^_Conq/.test(mission.modeKey)) assert.equal(v.captures.length, 1, mission.id);
      if (/^_Bttl/.test(mission.modeKey)) assert.deepEqual(v.captures.map((c) => c.team).sort(), [1, 2], mission.id);
    }
  // Finland's domination area is a cylinder of radius 850 m; Ash River has two spawns per team.
  const finland = missions.find((m) => m.id === 'finland_dom')!.variants.arcade!;
  assert.equal(finland.area.w, 1700);
  assert.deepEqual(finland.captures.map((c) => Math.round(c.r)), [35, 36, 73]);
  const ashRiver = missions.find((m) => m.id === 'ireland_dom')!.variants.arcade!;
  assert.deepEqual([1, 2].map((t) => ashRiver.spawns.filter((s) => s.team === t).length), [2, 2]);
});

test('Poland domination matches the in-game briefing: A–C in the town, teams west and east', () => {
  const poland = data.maps.find((m) => m.id === 'poland')!;
  assert.equal(poland.image, '/maps/ground/avg_poland.webp');
  const dom = poland.missions.find((m) => m.id === 'poland_dom')!;
  const arcade = dom.variants.arcade!;
  assert.deepEqual(arcade.captures.map((c) => c.label), ['A', 'B', 'C']);
  assert.equal(arcade.area.w, 1900);
  assert.equal(dom.variants.realistic!.area.w, 2700);
  const west = (team: number) => arcade.spawns.filter((s) => s.team === team).every((s) => s.x < arcade.area.x);
  assert.ok(west(2) && !west(1));
});

test('every location has team 1 and team 2 airfields, helipads where the game has them, and the whole-level frame', () => {
  for (const map of data.maps) {
    const airfields = map.airfields ?? [], helipads = map.helipads ?? [];
    assert.deepEqual([...new Set(airfields.map((a) => a.team))].sort(), [1, 2], map.id);
    assert.ok(airfields.every((a) => a.length >= 500 && a.length <= 5000), map.id);
    if (helipads.length) assert.deepEqual([...new Set(helipads.map((h) => h.team))].sort(), [1, 2], map.id);
    // Every level has its whole map image, also where the level names its own texture (Campania).
    assert.ok(map.fullImage, `${map.id} full image`);
    const [x0, z0, x1, z1] = map.fullMap!;
    // Bases lie on the whole level, which contains the tank map.
    assert.ok([...airfields, ...helipads].every((p) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1), map.id);
    assert.ok(x0 <= map.tankMap[0] && z0 <= map.tankMap[1] && x1 >= map.tankMap[2] && z1 >= map.tankMap[3], map.id);
  }
  const poland = data.maps.find((m) => m.id === 'poland')!;
  assert.equal(poland.fullImage, '/maps/ground/avg_poland-full.webp');
  assert.deepEqual(poland.airfields!.map((a) => a.ranks).sort(), ['high', 'high', 'low', 'low']);
});

test('grid squares follow the game: rows A–J top-down, columns 1–10 left to right', () => {
  const area = { x: 0, z: 0, w: 1000, h: 1000, angle: 0 };
  assert.equal(gridCell(area, -499, 499), 'A1');
  assert.equal(gridCell(area, 499, -499), 'J10');
  assert.equal(gridCell(area, 0, 0), 'F6');
  assert.equal(gridCell(area, 600, 0), undefined);
  const turned = { ...area, angle: 30 };
  const { u, v } = toLocal(turned, Math.cos(Math.PI / 6) * 100, Math.sin(Math.PI / 6) * 100);
  assert.ok(Math.abs(u - 100) < 1e-9 && Math.abs(v) < 1e-9);
  const box = viewBoxFor(area, 0.05);
  assert.deepEqual([box.x, box.y, box.w, box.h], [-550, -550, 1100, 1100]);
});

test('selection falls back to valid choices and labels repeated modes', () => {
  const pick = resolveSelection(data, new URLSearchParams('map=nope&d=bad'));
  assert.equal(pick.map, data.maps[0]);
  assert.ok(pick.mission && pick.mission.variants[pick.difficulty]);
  const poland = resolveSelection(data, new URLSearchParams('map=poland&mission=poland_dom&d=simulator'));
  assert.equal(poland.mission!.id, 'poland_dom');
  assert.equal(poland.difficulty, 'simulator');
  const labels = missionLabels([{ mode: { zh: '战区控制', en: '' } }, { mode: { zh: '战区控制', en: '' } }, { mode: { zh: '战区攻陷', en: '' } }] as never);
  assert.deepEqual(labels, ['战区控制 1', '战区控制 2', '战区攻陷']);
  // A mission on another level of the same location uses that level's tactical map.
  const map = data.maps[0];
  const other = { ...map.missions[0], level: 'avg_other', tankMap: [0, 0, 2048, 2048] as [number, number, number, number], image: null };
  assert.deepEqual(missionLevel(map, other), { level: 'avg_other', tankMap: [0, 0, 2048, 2048], image: null, fullMap: undefined, fullImage: null });
  assert.equal(missionLevel(map, map.missions[0]), map);
});

test('alternate-level missions retain their own full-map bounds and image rather than the parent level', () => {
  const map = data.maps[0];
  const fullMap: [number, number, number, number] = [-16000, -24000, 16000, 24000];
  const mission = { ...map.missions[0], level: 'avg_other', tankMap: [0, 0, 2048, 2048] as [number, number, number, number],
    image: '/maps/ground/avg_other-current.webp', fullMap, fullImage: '/maps/ground/avg_other-full-current.webp' };
  const result = missionLevel(map, mission);
  assert.deepEqual(result.fullMap, fullMap);
  assert.equal(result.fullImage, mission.fullImage);
  assert.equal(result.image, mission.image);
  assert.notEqual(result.fullImage, map.fullImage);
  assert.equal(missionLevel(map, { ...mission, fullImage: null }).fullImage, null, 'a missing alternate image must not borrow the parent map');
});
