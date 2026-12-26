import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createMapRatings, locationOf, mysqlMapRatingHistory, prune, summarize, type MapSample } from '../src/self-host/map-ratings';
import { BATTLE_RATINGS, battleRatings, mapRating, type GroundMap, type MapRatings } from '../src/maps/model';

const now = Date.UTC(2026, 9, 21) / 1000;
const sample = (l: string, b: number, t = now, m: MapSample['m'] = 'realistic'): MapSample => ({ l, m, b, t });

test('the location is the official mission name without its mode', () => {
  assert.equal(locationOf(' [Domination #2] Fire arc'), 'Fire arc');
  assert.equal(locationOf('[Conquest #1] Poland (winter)'), 'Poland (winter)');
  assert.equal(locationOf('Stalingrad'), 'Stalingrad');
});

test('room BR samples sum up per map and mode, with battles per whole BR', () => {
  const maps = summarize([sample('Stalingrad', 4.3), sample('Stalingrad', 7.7), sample('Stalingrad', 7.3), sample('Stalingrad', 2, now, 'arcade')]);
  assert.deepEqual(maps.Stalingrad.realistic, { n: 3, min: 4.3, max: 7.7, bands: { 4: 1, 7: 2 } });
  assert.equal(maps.Stalingrad.arcade?.n, 1);
});

test('old samples leave the window and each map keeps only its newest ones', () => {
  const day = 86400;
  const kept = prune(
    {
      a: sample('Mozdok', 3, now - 1 * day),
      b: sample('Mozdok', 4, now - 2 * day),
      c: sample('mozdok', 5, now - 3 * day),
      d: sample('Mozdok', 6, now - 90 * day),
      e: sample('Kursk', 6, now - 5 * day),
    },
    now * 1000,
    60 * day * 1000,
    2,
  );
  assert.deepEqual(Object.keys(kept).sort(), ['a', 'b', 'e']);
});

test('history fills gaps even with sampling paused, counting each recent ground battle once', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'map-history-'));
  try {
    const file = join(dir, 'ratings.json');
    const t = Math.floor(Date.now() / 1000);
    writeFileSync(file, JSON.stringify({ updated_at: null, samples: { '10': sample('Abandoned Factory', 3.7, t, 'arcade') } }));
    const row = { id: '10', t, mission: '[Battle] Abandoned factory', m: 'arcade', b: '3.7' };
    const history = mysqlMapRatingHistory({ execute: async (sql, values) => {
      assert.match(sql, /vehicleType' = 'tank'/);
      assert.equal(values.length, 1);
      return [[row, row, { ...row, id: '11', b: '6.3' }, { ...row, id: '12', m: 'realistic' },
        { ...row, id: '13', t: t - 61 * 86400 }, { ...row, id: '14', b: '0' },
        { ...row, id: '15', mission: '[Battle] Arctic. Polar Base' }, { ...row, id: '16', mission: '[Conquest #1] Arctic' }], []];
    } });
    const ratings = createMapRatings({ file, mapsFile: '', history, session: { fetch, status: () => ({ configured: false, code: '' }) } });
    const stop = ratings.start();
    try {
      await new Promise<void>((resolve) => setImmediate(resolve));
      const body = await ratings.handler().json();
      assert.equal(body.samples, 5);
      assert.equal(body.maps.Arctic.arcade.n, 2);
      const factory = Object.entries(body.maps as MapRatings['maps']).find(([name]) => name.toLowerCase() === 'abandoned factory')![1];
      assert.deepEqual(factory.arcade, { n: 2, min: 3.7, max: 6.3, bands: { 3: 1, 6: 1 } });
      assert.equal(factory.realistic?.n, 1);
    } finally { stop(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the battle ratings API sums up the stored samples', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'map-ratings-'));
  try {
    const file = join(dir, 'ratings.json');
    writeFileSync(file, JSON.stringify({ updated_at: '2026-10-21T00:00:00Z', samples: { 1: sample('Attica', 6.7, Date.now() / 1000), 2: sample('Attica', 12, Date.now() / 1000) } }));
    const ratings = createMapRatings({ file, mapsFile: join(dir, 'none.json'), session: { fetch, status: () => ({ configured: false, code: 'UNCHECKED' }) } });
    const response = ratings.handler();
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=600');
    const body = await response.json();
    assert.equal(body.samples, 2);
    assert.deepEqual(body.maps.Attica.realistic, { n: 2, min: 6.7, max: 12, bands: { 6: 1, 12: 1 } });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the sampler lists a map, reads its battles and stays put while the session is refused', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'map-ratings-'));
  try {
    const mapsFile = join(dir, 'ground.json');
    writeFileSync(mapsFile, JSON.stringify({ maps: [{ level: 'avg_stalingrad', name: { en: 'Stalingrad' } }] }));
    const calls: string[] = [];
    let listStatus = 200;
    const session = {
      status: () => ({ configured: true, code: 'OK' }),
      fetch: (async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        calls.push(url);
        if (url === 'https://warthunder.com/en/api/replay') {
          assert.equal(JSON.parse(String(init?.body)).findMissionValue, 'avg_stalingrad');
          if (listStatus !== 200) return new Response('', { status: listStatus });
          return Response.json({
            items: [{ sessionId: '5391392491559198926', missionName: ' [Domination] Stalingrad', isCompleted: true, gameType: 'randomBattle', gameMode: 'realistic', statisticGroup: 'tank', startTime: 1792539322, players: { team_1: [{ name: 'someone' }] } }],
          });
        }
        // The battle's results cannot be read here; it is skipped, not counted.
        return new Response('', { status: 404 });
      }) as typeof fetch,
    };
    const logs: string[] = [];
    const ratings = createMapRatings({ file: join(dir, 'ratings.json'), mapsFile, session, intervalMs: 5, log: (line) => logs.push(line) });
    const stop = ratings.start();
    await new Promise((resolve) => setTimeout(resolve, 60));
    stop();
    assert.ok(calls.includes('https://warthunder.com/en/api/replay/5391392491559198926'));
    assert.equal((await ratings.handler().json()).samples, 0);

    listStatus = 403;
    calls.length = 0;
    const refused = createMapRatings({ file: join(dir, 'ratings2.json'), mapsFile, session, intervalMs: 5, log: (line) => logs.push(line) });
    const stopRefused = refused.start();
    await new Promise((resolve) => setTimeout(resolve, 60));
    stopRefused();
    assert.equal(calls.length, 1, 'one refused list request pauses the sampler');
    assert.ok(logs.some((line) => line.includes('paused')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the maps page reads a sampled range by the English map name', () => {
  const map = { name: { en: 'Fire arc', zh: '火弧' } } as GroundMap;
  const ratings: MapRatings = {
    updated_at: null,
    window_days: 60,
    samples: 20,
    maps: { 'Fire Arc': { realistic: { n: 20, min: 12.3, max: 13, bands: { 12: 12, 13: 8 } } } },
  };
  const stat = mapRating(ratings, map, 'realistic');
  assert.equal(stat?.min, 12.3);
  assert.equal(mapRating(ratings, map, 'arcade'), undefined);
  assert.deepEqual(BATTLE_RATINGS.slice(0, 4), [1, 1.3, 1.7, 2]);
  assert.equal(BATTLE_RATINGS.at(-1), 15.3);
  assert.equal(battleRatings(14).length, 40);
  assert.deepEqual(battleRatings(2.7), [1, 1.3, 1.7, 2, 2.3, 2.7]);
});

test('the game ranges name real maps and win over samples in their mode', async () => {
  const { readFileSync } = await import('node:fs');
  const { formatRange, mapRange } = await import('../src/maps/model');
  const game = JSON.parse(readFileSync('Data/maps/ground-battle-ratings.json', 'utf8'));
  const ground = JSON.parse(readFileSync('Data/maps/ground.json', 'utf8')) as { maps: GroundMap[] };
  const ids = new Set(ground.maps.map((m) => m.id));
  for (const [id, range] of Object.entries(game.maps) as [string, { min: number; max: number | null }][]) {
    assert.ok(ids.has(id), id);
    assert.ok(BATTLE_RATINGS.includes(range.min), id);
    assert.ok(range.max === null || (BATTLE_RATINGS.includes(range.max) && range.max > range.min), id);
  }
  const red = ground.maps.find((m) => m.id === 'red_desert')!;
  const sampled: MapRatings = { updated_at: null, window_days: 60, samples: 9, maps: { 'Red Desert': { realistic: { n: 9, min: 11.7, max: 13, bands: {} }, arcade: { n: 9, min: 10.3, max: 12, bands: {} } } } };
  const rb = mapRange(game, sampled, red, 'realistic')!;
  assert.equal(rb.source, 'game');
  assert.equal(formatRange(rb), '9.7+');
  const ab = mapRange(game, sampled, red, 'arcade')!;
  assert.equal(ab.source, 'sampled');
  assert.equal(formatRange(ab), '10.3–12.0');
  const stalingrad = ground.maps.find((m) => m.id === 'stalingrad_factory')!;
  assert.equal(formatRange(mapRange(game, null, stalingrad, 'realistic')!), '2.3–7.7');
  // Weather versions share the map's ratings, in both directions.
  const byId = (id: string) => ground.maps.find((m) => m.id === id)!;
  assert.equal(formatRange(mapRange(game, null, byId('ardennes_snow'), 'realistic')!), '3.7+');
  assert.equal(formatRange(mapRange(game, null, byId('soviet_suburban_snow'), 'realistic')!), '1.0+');
  assert.equal(formatRange(mapRange(game, null, byId('sector_montmedy'), 'realistic')!), '5.0+');
  assert.equal(mapRange(game, null, byId('alps'), 'realistic')?.min, 1);
  assert.equal(mapRange(game, null, byId('poland'), 'realistic'), undefined);
});

test('the sampler skips the modes the game already lists for a map', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'map-ratings-'));
  try {
    const mapsFile = join(dir, 'ground.json');
    const knownFile = join(dir, 'known.json');
    writeFileSync(mapsFile, JSON.stringify({ maps: [{ id: 'stalingrad_factory', level: 'avg_stalingrad_factory', name: { en: 'Stalingrad' } }] }));
    writeFileSync(knownFile, JSON.stringify({ mode: 'realistic', maps: { stalingrad_factory: { min: 2.3, max: 7.7 } } }));
    const modes: string[] = [];
    const session = {
      status: () => ({ configured: true, code: 'OK' }),
      fetch: (async (_input: string | URL | Request, init?: RequestInit) => {
        modes.push(JSON.parse(String(init?.body)).gameMode[0]);
        return Response.json({ items: [] });
      }) as typeof fetch,
    };
    const ratings = createMapRatings({ file: join(dir, 'ratings.json'), mapsFile, knownFile, session, intervalMs: 5, log: () => {} });
    const stop = ratings.start();
    await new Promise((resolve) => setTimeout(resolve, 60));
    stop();
    assert.ok(modes.length >= 2);
    assert.ok(!modes.includes('realistic'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
