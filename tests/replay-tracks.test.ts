import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTrackHandler, replayIdFrom, type ReplayTracks } from '../src/replays/replay-tracks';
import { playerLives, rle0kiDecompress, type VehicleTrack } from '../src/replays/timeline-tracks';
import { findReplayMission, guessDifficulty, lifeAt, lifePoints, playerKills, playerTeams } from '../src/maps/tracks';
import type { GroundData } from '../src/maps/model';
import { MissileModels } from '../src/replays/missile-models';
import { MissileTracks } from '../src/replays/timeline-tracks';

test('a named replay hit identifies the same projectile property on a miss, without assigning the miss a victim', () => {
  const models = new MissileModels(), missiles = new MissileTracks();
  const first = missiles.launch(100, 6, 1000, 0, 0)!;
  const second = missiles.launch(101, 6, 2000, 0, 0)!;
  for (const [i, track] of [first, second].entries()) {
    models.launch(track, { entity: 100 + i, prop: 184, slot: 6, weapon: 'su_r_73e', equipped: ['su_r_73e', 'su_rvv_ae'], x: 0, z: 0 });
  }
  missiles.onHit = (track, time, from, to) => models.hit(track, time, from, to);
  missiles.hit(100, 5000, 7, { slot: 3 });
  assert.equal(first.hits, undefined);
  missiles.hit(100, 5000, 6, { slot: 9, name: 'Pilot' });
  models.resolve([{ kind: 'kill', timeMs: 5000, slot: 6, targetSlot: 9, weapon: 'su_rvv_ae' }]);
  assert.equal(first.model, 'RVV-AE');
  assert.equal(second.model, 'RVV-AE');
  assert.deepEqual(first.hits, [{ slot: 9, name: 'Pilot' }]);
  assert.equal(second.hits, undefined);
});

test('replay links and bare ids give the decimal replay id', () => {
  assert.equal(replayIdFrom('https://warthunder.com/en/tournament/replay/1331658428352038179'), '1331658428352038179');
  assert.equal(replayIdFrom(' https://warthunder.com/zh/tournament/replay/1331658428352038179/ '), '1331658428352038179');
  assert.equal(replayIdFrom('1331658428352038179'), '1331658428352038179');
  assert.equal(replayIdFrom('https://example.com/tournament/replay/1331658428352038179'), undefined);
  assert.equal(replayIdFrom('99999999999999999999'), undefined); // ≥ 2^64
  assert.equal(replayIdFrom('abc'), undefined);
});

test('rle0ki decompression of zero runs and literal units (Dagor net delta)', () => {
  // ZR0 with count 1 → 4 zero units; parity 111: the last data byte holds one nibble.
  assert.deepEqual([...rle0kiDecompress(new Uint8Array([0x04, 111]))], [0x00]);
  // Two KI2 codes, each one unit of value 3.
  assert.deepEqual([...rle0kiDecompress(new Uint8Array([0xee, 222]))], [0x0f]);
  // KI6: three literal units 1, 2, 3.
  assert.deepEqual([...rle0kiDecompress(new Uint8Array([0xe5, 222]))], [0x39]);
  // A wrong parity byte is not a compressed stream.
  assert.equal(rle0kiDecompress(new Uint8Array([0x04, 5])).length, 0);
});

test('lives end at the death; the wreck that keeps reporting afterwards is dropped', () => {
  const at = (t: number, x: number) => ({ timeMs: t * 1000, x, z: 0 });
  const tracks: VehicleTrack[] = [
    { slot: 4, vehicle: 'a', points: [at(30, 0), at(40, 10), at(50, 20), at(60, 20), at(70, 20)] },
    { slot: 4, vehicle: 'b', points: [at(80, 500), at(90, 510), at(100, 520)] },
    { slot: 5, vehicle: 'c', points: [at(30, 900), at(31, 901)] },
  ];
  const lives = playerLives(tracks, 4, [50000]);
  assert.equal(lives.length, 2);
  assert.deepEqual(lives[0].points.map((p) => p.x), [0, 10, 20]);
  assert.equal(lives[0].died, true);
  assert.equal(lives[1].died, false);
  assert.equal(lives[1].vehicle, 'b');
});

test('a replay finds its map by mission file and its difficulty by spawns and battle area', () => {
  const data: GroundData = JSON.parse(readFileSync('Data/maps/ground.json', 'utf8'));
  const target = findReplayMission(data, { mission: 'karpaty_dom', level: 'avg_karpaty_passage' })!;
  assert.equal(target.map.id, 'karpaty');
  assert.equal(target.mission.id, 'karpaty_dom');
  assert.equal(findReplayMission(data, { level: 'avg_karpaty_passage' })?.map.level, 'avg_karpaty_passage');
  assert.equal(findReplayMission(data, { mission: 'nope', level: 'nope' }), undefined);
  const spawns = target.mission.variants.realistic!.spawns;
  const life = (x: number, z: number) => ({ vehicle: 'v', vehicleName: 'v', startMs: 0, endMs: 1, died: false, points: [300, x, z, 310, x + 5, z + 5] });
  const tracks: ReplayTracks = {
    replayId: '1', durationMs: 1, complete: true,
    players: spawns.map((s, i) => ({ slot: i, name: `p${i}`, lives: [life(s.x + 10, s.z - 10)] })),
  };
  assert.equal(guessDifficulty(target.mission, tracks), 'realistic');
  assert.deepEqual(lifePoints(tracks.players[0].lives[0])[1], { timeMs: 31000, x: spawns[0].x + 15, z: spawns[0].z - 5 });
});

test('the track API validates input and reports replays the CDN no longer has', async () => {
  const urls: string[] = [];
  const handler = createTrackHandler(async (input, init) => {
    urls.push(String(input));
    assert.equal((init as RequestInit).credentials, 'omit');
    return new Response(null, { status: 404 });
  });
  const bad = await handler(new Request('https://wtwiki.pw/api/replays/track?replay=hello'));
  assert.equal(bad.status, 400);
  const missing = await handler(new Request('https://wtwiki.pw/api/replays/track?replay=https://warthunder.com/en/tournament/replay/1331658428352038179'));
  assert.match(missing.headers.get('Content-Type')!, /ndjson/);
  const lines = (await missing.text()).trim().split('\n').map((l) => JSON.parse(l));
  assert.match(lines.at(-1).error, /两周/);
  assert.ok(urls.every((u) => /^https:\/\/(wt-replays-cdnnow\.cdn\.gaijin\.net|wt-game-replays\.warthunder\.com)\/127b004900140523\/\d{4}\.wrpl$/.test(u)));
  const post = await handler(new Request('https://wtwiki.pw/api/replays/track?replay=1', { method: 'POST' }));
  assert.equal(post.status, 405);
});

test('the timeline shows a life up to the chosen moment, interpolating the current position', () => {
  const life = { vehicle: 'v', vehicleName: 'v', startMs: 10000, endMs: 30000, died: true, points: [100, 0, 0, 200, 100, 50, 300, 200, 50] };
  assert.equal(lifeAt(life, 5000), undefined);
  const mid = lifeAt(life, 15000)!;
  assert.deepEqual(mid.points.at(-1), { timeMs: 15000, x: 50, z: 25 });
  assert.equal(mid.active, true);
  assert.equal(mid.destroyed, false);
  const end = lifeAt(life, 40000)!;
  assert.equal(end.points.length, 3);
  assert.equal(end.active, false);
  assert.equal(end.destroyed, true);
});

test('a player\u2019s kills are the other lives they destroyed, at the victim\u2019s last position', () => {
  const life = (died: boolean, by: string | undefined, points: number[]) => ({
    vehicle: 'v', vehicleName: '坦克', startMs: 0, endMs: 50000, died, points,
    killedBy: by ? { player: by } : undefined,
  });
  const tracks: ReplayTracks = {
    replayId: '1', durationMs: 60000, complete: true,
    players: [
      { slot: 1, name: 'Hunter', lives: [life(true, 'Victim', [100, 0, 0, 200, 5, 5])] },
      { slot: 2, name: 'Victim', lives: [life(true, 'Hunter', [100, 10, 10, 400, 30, 40]), life(true, 'Someone', [500, 1, 1, 510, 2, 2])] },
      { slot: 3, name: 'Survivor', lives: [life(false, undefined, [100, 1, 1, 200, 2, 2])] },
    ],
  };
  assert.deepEqual(playerKills(tracks, 'Hunter'), [{ timeMs: 50000, x: 30, z: 40, victim: 'Victim', vehicleName: '坦克' }]);
  assert.equal(playerKills(tracks, 'Survivor').length, 0);
});

test('flown lives do not decide teams, and keep their kind through playerLives', () => {
  const lives = playerLives(
    [
      { slot: 1, vehicle: 'tank', points: [{ timeMs: 0, x: 0, z: 0 }, { timeMs: 1000, x: 5, z: 0 }] },
      { slot: 1, vehicle: 'jet', air: true, points: [{ timeMs: 5000, x: 9000, z: 0 }, { timeMs: 6000, x: 8800, z: 0 }] },
    ],
    1,
    [2000],
  );
  assert.deepEqual(lives.map((l) => [l.vehicle, l.air ?? false]), [['tank', false], ['jet', true]]);
  const variant = { area: { x: 0, z: 0, w: 1000, h: 1000, angle: 0 }, captures: [], spawns: [{ x: -400, z: 0, team: 1, angle: 0 }, { x: 400, z: 0, team: 2, angle: 0 }] };
  const tracks: ReplayTracks = {
    replayId: '1', durationMs: 60000, complete: true,
    players: [
      // Took off from the far east airfield first, then drove from the west spawn.
      { slot: 7, name: 'A', lives: [
        { vehicle: 'jet', vehicleName: 'jet', startMs: 0, endMs: 100, died: false, points: [0, 9000, 0, 1, 8000, 0], kind: 'aircraft' },
        { vehicle: 'tank', vehicleName: 'tank', startMs: 200, endMs: 300, died: false, points: [2, -390, 10, 3, -300, 0] },
      ] },
    ],
  };
  assert.equal(playerTeams(tracks, variant as never).get(7), 1);
});
