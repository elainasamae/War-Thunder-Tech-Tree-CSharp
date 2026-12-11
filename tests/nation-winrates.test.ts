import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  battleTotals,
  battleRejection,
  samplerError,
  retryAfterDelay,
  createNationWinrates,
  dateOf,
  memoryWinrates,
  monthOf,
  mysqlWinrates,
  summarize,
  type Total,
} from '../src/self-host/nation-winrates';
import names from '../Data/vehicle-names-zh.json';
import { cetDay, cetDayStart, cetDaysBefore } from '../src/shared/cet-day';

type Teams = Parameters<typeof battleTotals>[0];
const now = Date.UTC(2026, 9, 21, 12);
const player = (userId: string, team: 1 | 2, nation: string | null, ranks: Record<string, number> = {}) => ({
  userId,
  team,
  nation,
  ranks,
});
const battle = (overrides: Partial<Teams> = {}): Teams => ({
  gameMode: 'realistic',
  statisticGroup: 'tank',
  startTime: now / 1000 - 3600,
  roomBattleRating: 9.7,
  outcome: { 1: 'defeat', 2: 'victory' },
  players: [
    player('1', 1, 'usa'),
    player('2', 1, 'usa'),
    player('3', 1, 'sweden'),
    player('4', 2, 'ussr'),
    player('5', 2, 'germany'),
    player('6', 2, null),
  ],
  sorties: null,
  ...overrides,
});
// A battle from 12.0 read whole: who spawned which vehicles during the battle.
const topBattle = () =>
  battle({
    roomBattleRating: 13,
    players: [
      // Two tanks in one battle both count; the drone does not.
      player('1', 1, 'usa', { us_m1a2_sep2_abrams: 35, us_m1a1_hc_abrams: 33 }),
      // 11.7 is below the ranking.
      player('2', 1, 'usa', { us_m1a1_abrams: 32 }),
      // Only an anti-aircraft vehicle spawned; the tank stayed in the lineup.
      player('3', 2, 'ussr', { ussr_pantsyr_s1: 33, ussr_t_90m_2020: 35 }),
      player('4', 2, 'ussr', { ussr_t_80bvm: 35 }),
    ],
    sorties: {
      1: ['us_m1a2_sep2_abrams', 'us_m1a1_hc_abrams', 'ucav_recon_micro_flir'],
      2: ['us_m1a1_abrams'],
      3: ['ussr_pantsyr_s1'],
      4: ['ussr_t_80bvm'],
    },
  });
const tanks = new Set(['us_m1a2_sep2_abrams', 'us_m1a1_hc_abrams', 'us_m1a1_abrams', 'ussr_t_90m_2020', 'ussr_t_80bvm']);
const isTank = (vehicle: string) => tanks.has(vehicle);
const byKey = (totals: Total[]) =>
  Object.fromEntries(totals.map((t) => [`${t.kind} ${t.bracket} ${t.item}`, t.rank === undefined ? [t.wins, t.games] : [t.wins, t.games, t.rank]]));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const listed = (...ids: [string, string][]) => ({
  status: () => ({ configured: true, code: 'OK' }),
  fetch: (async () =>
    Response.json({
      items: ids.map(([sessionId, statisticGroup]) => ({
        sessionId,
        isCompleted: true,
        gameType: 'randomBattle',
        gameMode: 'realistic',
        statisticGroup,
      })),
    })) as typeof fetch,
});

test('a battle adds every known player for their nation to its month, by whole room BR', () => {
  const added = battleTotals(battle())!;
  assert.equal(added.month, '2026-10');
  assert.deepEqual(byKey(added.totals), {
    'battles 9 ': [0, 1],
    'nation 9 usa': [0, 2],
    'nation 9 sweden': [0, 1],
    'nation 9 ussr': [1, 1],
    'nation 9 germany': [1, 1],
  });
});

test('a double-zero ending is a defeat for both teams; other battles do not count', () => {
  assert.deepEqual(byKey(battleTotals(battle({ outcome: { 1: 'defeat', 2: 'defeat' } }))!.totals)['nation 9 ussr'], [0, 1]);
  assert.equal(battleTotals(battle({ outcome: { 1: 'unknown', 2: 'unknown' } })), null);
  assert.equal(battleTotals(battle({ gameMode: 'arcade' })), null);
  assert.equal(battleTotals(battle({ statisticGroup: 'aircraft' })), null);
  assert.equal(battleTotals(battle({ roomBattleRating: null })), null);
});

test('every main battle tank from 12.0 spawned in the battle counts once for their team', () => {
  const totals = byKey(battleTotals(topBattle(), isTank)!.totals);
  assert.deepEqual(totals['tank 0 us_m1a2_sep2_abrams'], [0, 1, 35]);
  assert.deepEqual(totals['tank 0 us_m1a1_hc_abrams'], [0, 1, 33]);
  assert.deepEqual(totals['tank 0 ussr_t_80bvm'], [1, 1, 35]);
  assert.deepEqual(totals['tank_battles 0 '], [0, 1]);
  assert.equal(Object.keys(totals).filter((key) => key.startsWith('tank ')).length, 3);
  // Without the sorties (below 12.0, or unreadable) only the nations count.
  assert.ok(!Object.keys(byKey(battleTotals(battle({ roomBattleRating: 13 }), isTank)!.totals)).some((key) => key.startsWith('tank')));
});

test('the air mode counts air RB battles only', () => {
  const air = battle({ statisticGroup: 'aircraft', roomBattleRating: 13.7 });
  assert.equal(battleTotals(air), null, 'not a ground battle');
  assert.deepEqual(byKey(battleTotals(air, isTank, 'air')!.totals)['battles 13 '], [0, 1]);
  assert.equal(battleTotals(battle(), isTank, 'air'), null, 'not an air battle');
});

test('a month sums per bracket, best win rate first, with the tank ranking', async () => {
  const store = memoryWinrates();
  const add = (teams: Teams) => {
    const { month, totals } = battleTotals(teams, isTank)!;
    return store.add('ground', totals.map((t) => ({ ...t, month })));
  };
  await add(battle());
  await add(battle({ roomBattleRating: 4.3, outcome: { 1: 'victory', 2: 'defeat' } }));
  await add(topBattle());
  // September: another month.
  await add(battle({ startTime: Date.UTC(2026, 8, 15) / 1000 }));
  const summary = summarize(await store.month('ground', '2026-10'), '2026-10', await store.months('ground'), now);
  assert.deepEqual([summary.month, summary.from, summary.to], ['2026-10', '2026-10-01', '2026-10-21']);
  assert.deepEqual(summary.months, ['2026-10', '2026-09']);
  const all = summary.brackets.find((b) => b.id === 'all')!;
  assert.equal(all.battles, 3);
  assert.deepEqual(all.nations.find((n) => n.nation === 'sweden'), { nation: 'sweden', wins: 1, games: 2, winRate: 0.5 });
  const top = summary.brackets.find((b) => b.id === '7-9')!;
  assert.equal(top.battles, 1);
  assert.deepEqual(top.nations.map((n) => n.nation), ['ussr', 'germany', 'usa', 'sweden']);
  assert.equal(summary.brackets.find((b) => b.id === '4-6')!.nations[0].winRate, 1);
  assert.equal(summary.tanks.battles, 1);
  assert.deepEqual(summary.tanks.vehicles[0], {
    id: 'ussr_t_80bvm',
    name: names.vehicles.ussr_t_80bvm,
    nation: 'ussr',
    br: 12.7,
    image: 'https://static.encyclopedia.warthunder.com/slots/ussr_t_80bvm.png',
    wins: 1,
    games: 1,
    winRate: 1,
  });
  assert.equal(summary.tanks.vehicles.find((v) => v.id === 'us_m1a1_hc_abrams')!.br, 12);
  // A past month runs to its last day.
  const september = summarize(await store.month('ground', '2026-09'), '2026-09', await store.months('ground'), now);
  assert.deepEqual([september.from, september.to, september.brackets[0].battles], ['2026-09-01', '2026-09-30', 1]);
  assert.equal(september.tanks.vehicles.length, 0);
  // The current month is offered even before its first battle.
  assert.deepEqual(summarize([], '2026-10', [], now).months, ['2026-10']);
});

test('a malformed or future month means the current one', () => {
  assert.equal(monthOf('2026-09', now), '2026-09');
  assert.equal(monthOf('2026-13', now), '2026-10');
  assert.equal(monthOf('2027-01', now), '2026-10');
  assert.equal(monthOf(null, now), '2026-10');
});

test('days and months follow CET, summer time included', () => {
  // 22:30 UTC on 30 June is 00:30 on 1 July in CEST (UTC+2): July.
  assert.equal(dateOf(Date.UTC(2026, 5, 30, 21, 59)), '2026-06-30');
  assert.equal(dateOf(Date.UTC(2026, 5, 30, 22, 30)), '2026-07-01');
  // After the clocks go back (25 October 2026), CET is UTC+1: 22:59 UTC on the 31st is still October.
  assert.equal(dateOf(Date.UTC(2026, 9, 31, 22, 59)), '2026-10-31');
  assert.equal(dateOf(Date.UTC(2026, 9, 31, 23, 0)), '2026-11-01');
});

test('a CET day starts at 00:00 CET, in winter and in summer', () => {
  assert.equal(cetDayStart('2026-11-07'), Date.UTC(2026, 10, 6, 23, 0));
  assert.equal(cetDayStart('2026-07-01'), Date.UTC(2026, 5, 30, 22, 0));
  // The days the clocks change (29 March / 25 October 2026) start before the change.
  assert.equal(cetDayStart('2026-03-29'), Date.UTC(2026, 2, 28, 23, 0));
  assert.equal(cetDayStart('2026-10-25'), Date.UTC(2026, 9, 24, 22, 0));
  assert.equal(cetDay(cetDayStart('2026-03-30') - 1), '2026-03-29');
  assert.equal(cetDaysBefore('2026-03-01', 1), '2026-02-28');
});

test('the monthly totals are added to MySQL in one statement and read back as numbers', async () => {
  const queries: { sql: string; values: unknown[] }[] = [];
  let rows: unknown[] = [];
  const pool = {
    async execute(sql: string, values: unknown[]): Promise<[unknown, unknown]> {
      queries.push({ sql, values });
      return [rows, []];
    },
  };
  const store = mysqlWinrates(pool);
  await store.add('ground', [
    { month: '2026-10', kind: 'battles', bracket: 9, item: '', wins: 0, games: 1 },
    { month: '2026-10', kind: 'tank', bracket: 0, item: 'ussr_t_80bvm', wins: 1, games: 1, rank: 35 },
  ]);
  assert.equal(queries.length, 1);
  assert.match(queries[0].sql, /^INSERT INTO winrate_monthly .*VALUES \(\?, \?, \?, \?, \?, \?, \?, \?\), \(\?, \?, \?, \?, \?, \?, \?, \?\)/s);
  assert.match(queries[0].sql, /ON DUPLICATE KEY UPDATE wins = wins \+ VALUES\(wins\), games = games \+ VALUES\(games\)/);
  assert.deepEqual(queries[0].values, [
    'ground', '2026-10', 'battles', 9, '', 0, 1, null,
    'ground', '2026-10', 'tank', 0, 'ussr_t_80bvm', 1, 1, 35,
  ]);
  await store.add('ground', []);
  assert.equal(queries.length, 1, 'nothing to add, no query');
  rows = [
    { kind: 'nation', bracket: '9', item: 'usa', wins: '3', games: '7', vehicle_rank: null },
    { kind: 'tank', bracket: 0, item: 'ussr_t_80bvm', wins: 1, games: 2, vehicle_rank: '35' },
  ];
  assert.deepEqual(await store.month('air', '2026-10'), [
    { kind: 'nation', bracket: 9, item: 'usa', wins: 3, games: 7 },
    { kind: 'tank', bracket: 0, item: 'ussr_t_80bvm', wins: 1, games: 2, rank: 35 },
  ]);
  assert.deepEqual(queries.at(-1)!.values, ['air', '2026-10']);
  rows = [{ month: '2026-10' }, { month: '2026-09' }];
  assert.deepEqual(await store.months('ground'), ['2026-10', '2026-09']);
  rows = [{ at: '1792630000' }];
  assert.equal(await store.updatedAt('ground'), new Date(1792630000 * 1000).toISOString());
  rows = [{ at: null }];
  assert.equal(await store.updatedAt('ground'), null);
});

test('the earlier JSON store moves to the database once; the file then keeps only recent battle ids', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'nation-winrates-'));
  try {
    const file = join(dir, 'rates.json');
    const seen = Array.from({ length: 400 }, (_, i) => String(i));
    const legacy = {
      updated_at: '2026-10-21T10:00:00.000Z',
      days: {
        '2026-10-20': { 9: { battles: 2, nations: { usa: [1, 3] } }, 13: { battles: 1, nations: { ussr: [1, 1] } } },
        '2026-10-21': { 9: { battles: 1, nations: { usa: [1, 2] } } },
        '2026-09-30': { 4: { battles: 1, nations: { germany: [0, 1] } } },
      },
      tanks: { '2026-10-21': { battles: 1, vehicles: { ussr_t_80bvm: [1, 2] } } },
      tankRanks: { ussr_t_80bvm: 35 },
      seen,
    };
    writeFileSync(file, JSON.stringify(legacy));
    // The database is down at first: nothing moves, nothing is counted, the file stays as it was.
    const logs: string[] = [];
    let down = true;
    const store = memoryWinrates();
    const flaky = {
      ...store,
      add: async (...args: Parameters<typeof store.add>) => {
        if (down) throw new Error('Table winrate_monthly does not exist');
        return store.add(...args);
      },
    };
    const options = {
      file,
      store: flaky,
      session: listed(['1000', 'tank']),
      intervalMs: 5,
      busy: () => false,
      readTeams: async () => battle({ startTime: Math.floor(Date.now() / 1000) }),
      log: (line: string) => logs.push(line),
    };
    const stopDown = createNationWinrates(options).start();
    await wait(40);
    stopDown();
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), legacy);
    assert.deepEqual(await store.months('ground'), []);
    assert.equal(logs.filter((line) => line.includes('database unavailable')).length, 1, 'logged once');
    down = false;
    const rates = createNationWinrates({ ...options, session: listed() });
    const stop = rates.start();
    await wait(20);
    stop();
    const october = await store.month('ground', '2026-10');
    assert.deepEqual(byKey(october), {
      'battles 9 ': [0, 3],
      'nation 9 usa': [2, 5],
      'battles 13 ': [0, 1],
      'nation 13 ussr': [1, 1],
      'tank_battles 0 ': [0, 1],
      'tank 0 ussr_t_80bvm': [1, 2, 35],
    });
    assert.deepEqual(byKey(await store.month('ground', '2026-09')), { 'battles 4 ': [0, 1], 'nation 4 germany': [0, 1] });
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { seen: seen.slice(-300) });
    // Started again, nothing is moved twice.
    const again = createNationWinrates({ ...options, session: listed() }).start();
    await wait(20);
    again();
    assert.deepEqual(byKey(await store.month('ground', '2026-10'))['nation 9 usa'], [2, 5]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the sampler reads one of the newest battles once, adds it to the database and pauses when refused', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'nation-winrates-'));
  try {
    const file = join(dir, 'rates.json');
    let listStatus = 200;
    const lists: string[] = [];
    const session = {
      status: () => ({ configured: true, code: 'OK' }),
      fetch: (async (_input: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        lists.push(`${body.gameMode[0]}/${body.techType}`);
        if (listStatus !== 200) return new Response('', { status: listStatus });
        return Response.json({
          items: [
            { sessionId: '1', isCompleted: true, gameType: 'randomBattle', gameMode: 'realistic', statisticGroup: 'tank' },
            { sessionId: '2', isCompleted: false, gameType: 'randomBattle', gameMode: 'realistic', statisticGroup: 'tank' },
          ],
        });
      }) as typeof fetch,
    };
    const read: string[] = [];
    const logs: string[] = [];
    // Main battle tanks come from the datamine vehicle index: medium and heavy tanks.
    const vehicleIndexFile = join(dir, 'index.json');
    writeFileSync(
      vehicleIndexFile,
      JSON.stringify({
        entries: [
          { id: 'us_m1a2_sep2_abrams', type: 'typeMediumTank' },
          { id: 'us_m1a1_hc_abrams', type: 'typeHeavyTank' },
          { id: 'ussr_t_80bvm', type: 'typeMediumTank' },
          { id: 'ussr_pantsyr_s1', type: 'typeSPAA' },
          { id: 'ucav_recon_micro_flir', type: 'typeFighter' },
        ],
      }),
    );
    const store = memoryWinrates();
    const rates = createNationWinrates({
      file,
      store,
      session,
      intervalMs: 5,
      busy: () => false,
      vehicleIndexFile,
      readTeams: async (id) => {
        read.push(id);
        return { ...topBattle(), startTime: Math.floor(Date.now() / 1000) };
      },
      log: (line) => logs.push(line),
    });
    const stop = rates.start();
    await wait(80);
    stop();
    assert.deepEqual(read, ['1'], 'only the finished battle, only once');
    assert.ok(lists.every((l) => l === 'realistic/tank'));
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { seen: ['1'] });
    const body = await (await rates.handler()).json();
    assert.equal(body.mode, 'ground_realistic');
    assert.equal(body.updated_at, await store.updatedAt('ground'));
    assert.equal(body.brackets.find((b: { id: string }) => b.id === 'all').battles, 1);
    assert.equal(body.tanks.battles, 1);
    assert.deepEqual(
      body.tanks.vehicles.map((v: { id: string }) => v.id).sort(),
      ['us_m1a1_hc_abrams', 'us_m1a2_sep2_abrams', 'ussr_t_80bvm'],
    );

    listStatus = 403;
    lists.length = 0;
    const refused = createNationWinrates({
      file: join(dir, 'other.json'),
      store: memoryWinrates(),
      session,
      intervalMs: 5,
      busy: () => false,
      readTeams: async () => battle(),
      log: (line) => logs.push(line),
    });
    const stopRefused = refused.start();
    await wait(60);
    stopRefused();
    assert.equal(lists.length, 1);
    assert.ok(logs.some((line) => line.includes('paused')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the air sampler lists air RB battles and answers without a tank ranking', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'nation-winrates-'));
  try {
    const bodies: { techType: string }[] = [];
    const session = listed(['7', 'aircraft'], ['8', 'tank']);
    const fetchList = session.fetch;
    session.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return fetchList(input, init);
    }) as typeof fetch;
    const read: string[] = [];
    const rates = createNationWinrates({
      file: join(dir, 'air.json'),
      store: memoryWinrates(),
      session,
      mode: 'air',
      intervalMs: 5,
      busy: () => false,
      readTeams: async (id) => {
        read.push(id);
        return battle({ statisticGroup: 'aircraft', startTime: Math.floor(Date.now() / 1000) });
      },
    });
    const stop = rates.start();
    await wait(60);
    stop();
    assert.deepEqual(read, ['7']);
    assert.ok(bodies.length && bodies.every((body) => body.techType === 'aircraft'));
    const body = await (await rates.handler()).json();
    assert.equal(body.mode, 'air_realistic');
    assert.equal(body.brackets.find((b: { id: string }) => b.id === 'all').battles, 1);
    assert.deepEqual(body.tanks, { battles: 0, vehicles: [] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the totals that cannot be read are an error to show, not an empty month', async () => {
  const store = memoryWinrates();
  const rates = createNationWinrates({
    file: join(tmpdir(), 'nation-winrates-unused.json'),
    store: { ...store, month: async () => Promise.reject(new Error('connection refused')) },
    session: listed(),
    log: () => {},
  });
  const response = await rates.handler();
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'DATA_UNAVAILABLE');
});

test('a busy server skips rounds, but never for longer than the longest gap', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'nation-winrates-'));
  try {
    let next = 0;
    const lists: number[] = [];
    const session = {
      status: () => ({ configured: true, code: 'OK' }),
      fetch: (async () => {
        lists.push(Date.now());
        // A new finished battle every time.
        return Response.json({
          items: [{ sessionId: String(++next), isCompleted: true, gameType: 'randomBattle', gameMode: 'realistic', statisticGroup: 'tank' }],
        });
      }) as typeof fetch,
    };
    const read: string[] = [];
    const sampler = (maxGapMs: number) =>
      createNationWinrates({
        file: join(dir, `${maxGapMs}.json`),
        store: memoryWinrates(),
        session,
        intervalMs: 5,
        maxGapMs,
        busy: () => true,
        readTeams: async (id) => {
          read.push(id);
          return battle({ startTime: Math.floor(Date.now() / 1000) });
        },
      });
    const waiting = sampler(10000).start();
    await wait(60);
    waiting();
    assert.equal(lists.length, 0, 'busy, and the longest gap has not passed');
    const due = sampler(40).start();
    await wait(130);
    due();
    assert.ok(read.length >= 1 && read.length <= 3, `about one round per 40 ms, got ${read.length}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});


test('sampler rejection diagnostics contain fixed reasons only', () => {
  assert.equal(battleRejection(battle()), null);
  assert.equal(battleRejection(battle({ gameMode: 'arcade' })), 'wrong_mode');
  assert.equal(battleRejection(battle({ outcome: { 1: 'unknown', 2: 'unknown' } })), 'unknown_outcome');
  assert.equal(battleRejection(battle({ roomBattleRating: null })), 'unknown_br');
  assert.equal(battleRejection(battle({ startTime: null })), 'unknown_start');
  assert.equal(battleRejection(battle({ players: [] })), 'unknown_nations');
  assert.equal(samplerError(new Error('INVALID_RESULTS')), 'INVALID_RESULTS');
  assert.equal(samplerError(new Error('cookie=private replay=123 player=secret')), 'UNEXPECTED');
  assert.equal(samplerError(new DOMException('sensitive URL', 'TimeoutError')), 'TIMEOUT');
});

test('Retry-After supports seconds and dates without shortening an upstream pause', () => {
  const at = Date.parse('2026-11-11T12:00:00Z');
  assert.equal(retryAfterDelay('7200', at), 7200000);
  assert.equal(retryAfterDelay('Wed, 11 Nov 2026 14:00:00 GMT', at), 7200000);
  assert.equal(retryAfterDelay('Wed, 11 Nov 2026 11:00:00 GMT', at), 0);
  assert.equal(retryAfterDelay('nonsense', at), 0);
  assert.equal(retryAfterDelay(null, at), 0);
  assert.ok(Number.isFinite(retryAfterDelay('9'.repeat(400), at)));
});

test('a failed sampler read reports an allowlisted code without exposing the error or changing totals', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sampler-health-'));
  try {
    const logs: string[] = [];
    const store = memoryWinrates();
    const rates = createNationWinrates({ file: join(dir, 'seen.json'), store, session: listed(['1', 'tank']),
      intervalMs: 5, busy: () => false, readTeams: async () => { throw Error('cookie=private replay=123 player=secret'); },
      log: line => logs.push(line) });
    const stop = rates.start();
    await wait(65); stop();
    assert.ok(logs.some(line => line.includes('read_UNEXPECTED')));
    assert.ok(logs.every(line => !/private|replay=|player=/.test(line)));
    assert.equal(rates.health().accepted, 0);
    assert.equal(await store.updatedAt('ground'), null);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('sampler successful rounds report aggregate counts, no player data', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sampler-health-'));
  try {
    const logs: string[] = [];
    const rates = createNationWinrates({ file: join(dir, 'seen.json'), store: memoryWinrates(),
      session: listed(['1', 'tank'], ['2', 'aircraft']), intervalMs: 5, busy: () => false,
      readTeams: async () => battle(), log: line => logs.push(line) });
    const stop = rates.start(); await wait(65); stop();
    const health = rates.health();
    assert.equal(health.accepted, 1); assert.equal(health.listed, 2); assert.equal(health.eligible, 1);
    assert.ok(health.lastSuccess); assert.ok(logs.some(line => line.includes('"result":"accepted"')));
    assert.ok(logs.every(line => !/sessionId|userId|players|cookie/.test(line)));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('database write failures replace prior health and never log raw SQL or values', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sampler-db-health-'));
  try {
    const logs: string[] = [];
    const store = memoryWinrates();
    const rates = createNationWinrates({ file: join(dir, 'seen.json'),
      store: { ...store, add: async () => { throw Error('SQL private player credentials'); } },
      session: listed(['1', 'tank']), intervalMs: 5, busy: () => false,
      readTeams: async () => battle(), log: line => logs.push(line) });
    const stop = rates.start(); await wait(65); stop();
    assert.ok(logs.some(line => line.includes('database_unavailable')));
    assert.ok(logs.every(line => !/SQL|private|credentials/.test(line)));
    assert.equal(rates.health().accepted, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
