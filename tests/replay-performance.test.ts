import { test } from 'node:test';
import { deflateSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { decodeResultsBlk } from '../src/replays/results-blk';
import { readBattlePerformance, readBattleTeamsFromDetail, scoreboardPlayer } from '../src/replays/performance';
import { createReplayHandler, parseOfficialJson } from '../src/replays/server';
import type { BattlePerformance, Replay } from '../src/replays/core';
import { queryFromParams } from '../src/replays/core';
import { readReplayStream } from '../src/replays/client-response';
import { confirmedDetails, type ConfirmedDetailStore } from '../src/replays/confirmed-details';
import { parseStoredBattle, type BattleHistoryStore, type StoredBattle } from '../src/replays/battle-history';
import { mysqlBattleHistory } from '../src/self-host/mysql-battle-history';

// Synthetic FAT fixture, encoded independently from the documented binary layout.
function resultsFixture(overrides: Record<string, string | number> = {}, omit: string[] = []) {
  const fields: Record<string, string | number> = {
    userId: '206671514',
    kills: 0,
    groundKills: 2,
    navalKills: 0,
    assists: 1,
    score: 1116,
    deaths: 4,
    captureZone: 0,
    aiKills: 0,
    aiGroundKills: 0,
    aiNavalKills: 0,
    team: 1,
    ...overrides,
  };
  for (const key of omit) delete fields[key];
  const leb = (value: number) => {
    const bytes = [];
    do {
      const next = value % 128;
      value = Math.floor(value / 128);
      bytes.push(next | (value ? 128 : 0));
    } while (value);
    return Buffer.from(bytes);
  };
  const names = ['player', ...Object.keys(fields)];
  const nameBytes = Buffer.from(`${names.join('\0')}\0`);
  const long = Buffer.alloc(8);
  long.writeBigInt64LE(BigInt(fields.userId));
  const definitions = Object.entries(fields).map(([key, value]) => {
    const result = Buffer.alloc(8);
    result.writeUIntLE(names.indexOf(key), 0, 3);
    result[3] = key === 'userId' ? 12 : 2;
    result.writeInt32LE(key === 'userId' ? 0 : Number(value), 4);
    return result;
  });
  return Buffer.concat([
    Buffer.from([1]),
    leb(names.length),
    leb(nameBytes.length),
    nameBytes,
    leb(2),
    leb(definitions.length),
    leb(long.length),
    long,
    ...definitions,
    Buffer.from([0, 0, 1, 1]),
    Buffer.from([1, definitions.length, 0]),
  ]);
}
const replay: Replay = {
  id: '8278619900505222289',
  mission: 'Normandy',
  startTime: 1791038071,
  duration: 439,
  mode: 'realistic',
  vehicleType: 'tank',
  url: 'https://warthunder.com/en/tournament/replay/8278619900505222289',
};
const file = 'https://wt-game-replays.warthunder.com/72e390f00017ec91/0009.wrpl';
function upstream(
  options: {
    file?: string;
    version?: number;
    offset?: number;
    badSession?: boolean;
    redirect?: boolean;
    truncated?: boolean;
    cdn?: boolean;
    missingFirst?: boolean;
    outcome?: 'victory' | 'defeat' | 'corrupt' | 'both-zero';
    fragmented?: boolean;
    assault?: { mission?: string; gameType?: string };
    timed?: {
      atMs?: number;
      minutes?: number;
      duration?: number;
      mission?: string;
      mode?: string;
      gameType?: string;
      vehicleType?: string;
      equalTickets?: boolean;
    };
  } = {},
) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fixture = resultsFixture(
    options.assault
      ? { kills: 5, groundKills: 0, humanKills: 0, aiKills: 13, score: 656, deaths: 2 }
      : {},
  );
  const frame = (payload: number[]) => {
    const at = options.timed?.atMs ?? 0;
    const body = [
      4,
      0,
      at & 255,
      (at >>> 8) & 255,
      (at >>> 16) & 255,
      (at >>> 24) & 255,
      ...payload,
    ];
    return Buffer.from([body.length | 128, ...body]);
  };
  const teamTickets = (team: number, count: number) =>
    frame([
      2,
      88,
      45,
      240,
      0,
      1,
      0,
      10,
      0,
      team,
      120,
      7,
      0,
      1,
      32,
      count & 255,
      count >> 8,
      192,
      96,
    ]);
  const ending =
    options.outcome === 'corrupt'
      ? Buffer.from([255, 255])
      : deflateSync(
          Buffer.concat([
            ...(options.fragmented
              ? []
              : [teamTickets(1, options.timed ? 5988 : options.outcome === 'victory' ? 100 : 0)]),
            teamTickets(
              2,
              options.timed
                ? options.timed.equalTickets
                  ? 5988
                  : 2404
                : options.outcome === 'victory' || options.outcome === 'both-zero'
                  ? 0
                  : 100,
            ),
            frame([2, 88, 93, 240]),
          ]),
        );
  const offset = options.outcome || options.timed ? 1234 + ending.length : 2000;
  const header = Buffer.alloc(1024);
  header.writeUInt32LE(options.version ?? 0x18c1c, 4);
  header.writeUInt32LE(0x1000ace5);
  header.writeUInt32LE(options.offset ?? offset, 684);
  header.writeBigUInt64LE(BigInt(options.badSession ? '8278619900505222290' : replay.id), 732);
  if (options.assault)
    header.write(
      options.assault.mission ??
        'gamedata/missions/pve_missions/tank_pve/sector_montmedy_battle_for_survival_8_players_pve.blk',
      136,
    );
  if (options.timed) {
    header.writeUInt32LE(options.timed.minutes ?? 25, 912);
    header.write(
      options.timed.mission ??
        'gamedata/missions/cta/planes/historical/bfd/egypt_sinai_bfd_norespawn.blk',
      136,
    );
  }
  const total = offset + fixture.length;
  const fetcher = (async (input, init) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith(`/api/replay/${replay.id}`))
      return Response.json({
        replay: {
          sessionId: replay.id,
          sessionIdHex: '72e390f00017ec91',
          gameVersion: '2.59.0.44',
          isCompleted: !!(options.outcome || options.timed),
          ...(options.assault ? { gameType: options.assault.gameType ?? 'randomBattle' } : {}),
          ...(options.timed
            ? {
                gameType: options.timed.gameType ?? 'randomBattle',
                gameMode: options.timed.mode ?? 'realistic',
                statisticGroup: options.timed.vehicleType ?? 'aircraft',
                startTime: replay.startTime,
                endTime: replay.startTime + (options.timed.duration ?? 1509),
              }
            : {}),
          players: { team_1: [{ name: 'popPower', userId: '206671514' }] },
        },
        replay_parts: options.fragmented
          ? [file.replace('0009', '0007'), file]
          : [options.file || file],
      });
    if (
      options.fragmented &&
      (url === file.replace('0009', '0007') ||
        (options.cdn &&
          url ===
            file
              .replace('0009', '0007')
              .replace('wt-game-replays.warthunder.com', 'wt-replays-cdnnow.cdn.gaijin.net')))
    ) {
      // Earlier part has no debriefing and an old positive value for the loser.
      const prior = deflateSync(Buffer.concat([teamTickets(1, 100), teamTickets(2, 50)]));
      const h = Buffer.from(header);
      h.writeUInt32LE(0, 684);
      const first = new Headers(init?.headers).get('Range') === 'bytes=0-1023';
      return new Response(first ? h : prior, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${first ? '0-1023' : `1234-${1233 + prior.length}`}/${1234 + prior.length}`,
        },
      });
    }
    if (options.cdn && url === file)
      return new Response(null, {
        status: 302,
        headers: {
          Location: file.replace(
            'wt-game-replays.warthunder.com',
            'wt-replays-cdnnow.cdn.gaijin.net',
          ),
        },
      });
    if (
      url === file ||
      (options.cdn &&
        url === file.replace('wt-game-replays.warthunder.com', 'wt-replays-cdnnow.cdn.gaijin.net'))
    ) {
      if (options.redirect)
        return new Response(null, { status: 302, headers: { Location: 'https://evil.test/' } });
      const range = new Headers(init?.headers).get('Range');
      const first = range === 'bytes=0-1023';
      const stream = range === `bytes=1234-${offset - 1}`;
      const bytes = first ? header : stream ? ending : fixture;
      return new Response(options.truncated ? bytes.subarray(0, bytes.length - 1) : bytes, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${first ? '0-1023' : stream ? `1234-${offset - 1}` : `${offset}-${total - 1}`}/${total}`,
        },
      });
    }
    if (url.endsWith('/api/replay'))
      return Response.json({
        limit: 5,
        items: [
          ...(options.missingFirst
            ? [
                {
                  sessionId: '99',
                  missionName: 'Unavailable battle',
                  startTime: replay.startTime + 500,
                  endTime: replay.startTime + 600,
                  gameMode: 'realistic',
                  statisticGroup: 'tank',
                },
              ]
            : []),
          {
            sessionId: replay.id,
            missionName: replay.mission,
            startTime: replay.startTime,
            endTime: replay.startTime + 439,
            gameMode: 'realistic',
            statisticGroup: 'tank',
          },
        ],
      });
    return new Response('authenticated');
  }) as typeof fetch;
  return { fetcher, calls };
}
test('streamed query reuses small downloads across phases and confirmed results across counts', async () => {
  const { fetcher, calls } = upstream({ outcome: 'victory' });
  let clock = 1000;
  const handler = createReplayHandler(fetcher, () => clock);
  const request = (limit: number) =>
    new Request(
      `https://site.test/api/replays?nickname=popPower&limit=${limit}&performance=all&stream=1`,
    );
  const env = { WARTHUNDER_LOGIN_COOKIE: 'private' };
  const response = await handler(request(1), env);
  assert.match(response.headers.get('Content-Type')!, /x-ndjson/);
  const result = await readReplayStream(response, () => {});
  assert.equal(result.battlePerformances?.[0].status, 'available');
  assert.equal(calls.filter((c) => c.url.endsWith(`/api/replay/${replay.id}`)).length, 1);
  assert.equal(
    calls.filter((c) => new Headers(c.init?.headers).get('Range') === 'bytes=0-1023').length,
    1,
  );
  const count = calls.length;
  await readReplayStream(await handler(request(20), env), () => {});
  assert.equal(calls.length, count + 2, 'changing count reuses the cached battle');
  const second = calls.length;
  clock += 600000;
  let basicCalls = 0;
  await readReplayStream(await handler(request(20), env), (update) => {
    if (update.phase === 'stats' && update.loaded === 1) basicCalls = calls.length;
  });
  assert.equal(
    basicCalls,
    second + 2,
    'after ten minutes, cached basic score displays before optional metadata retry',
  );
});
test('standard BfD Air RB reads the recorded deadline and final tickets; other endings remain neutral', async () => {
  const read = async (timed: NonNullable<Parameters<typeof upstream>[0]>['timed']) =>
    readBattlePerformance(
      replay,
      'popPower',
      upstream({ timed }).fetcher,
      {},
      new AbortController().signal,
      parseOfficialJson,
    );
  const valid = await read({ atMs: 1511854 });
  assert.equal(valid.status, 'available');
  if (valid.status === 'available') {
    assert.equal(valid.outcome, 'victory');
    assert.match(valid.outcomeReason!, /25 分钟.*5988.*2404/);
    assert.equal(valid.score, 1116);
  }
  for (const invalid of [
    { atMs: 1499999 },
    { duration: 1499 },
    { minutes: 0 },
    { minutes: 181 },
    { mode: 'simulation' },
    { vehicleType: 'tank' },
    { gameType: 'customBattle' },
    { mission: 'gamedata/missions/cta/planes/custom_mission.blk' },
    { equalTickets: true },
  ]) {
    const stats = await read({ atMs: 1511854, ...invalid });
    assert.equal(stats.status, 'available');
    if (stats.status === 'available') {
      assert.equal(stats.outcome, 'unknown');
      assert.equal(stats.outcomeReason, undefined);
    }
  }
});

test('split final ticket deltas use the preceding part without overwriting the loser or sending cookies', async () => {
  const { fetcher, calls } = upstream({ outcome: 'victory', fragmented: true });
  const stats = await readBattlePerformance(
    replay,
    'POPPOWER',
    fetcher,
    { Cookie: 'private' },
    new AbortController().signal,
    parseOfficialJson,
  );
  assert.equal(stats.status, 'available');
  if (stats.status === 'available') assert.equal(stats.outcome, 'victory');
  // The nickname comes back as the official site spells it.
  if (stats.status === 'available') assert.equal(stats.playerName, 'popPower');
  assert.equal(calls.filter((c) => c.url.endsWith('/0007.wrpl')).length, 2);
  for (const c of calls.filter((c) => c.url.endsWith('.wrpl')))
    assert.equal(new Headers(c.init?.headers).get('Cookie'), null);
});

test('newer sessions that the detail endpoint knows only by hex id are read through the hex path', async () => {
  const { fetcher: inner, calls } = upstream({ outcome: 'victory' });
  const hex = '72e390f00017ec91';
  // As the official site answers since late October 2026: an empty replay for the decimal id.
  const fetcher = (async (input, init) => {
    const url = String(input);
    if (url.endsWith(`/api/replay/${replay.id}`)) {
      calls.push({ url, init });
      return Response.json({ replay: { sessionId: null, sessionIdHex: '0' }, replay_parts: [], is_member: false });
    }
    if (url.endsWith(`/api/replay/${hex}`)) return inner(url.replace(hex, replay.id), init);
    return inner(input, init);
  }) as typeof fetch;
  const stats = await readBattlePerformance(replay, 'popPower', fetcher, { Cookie: 'private' }, new AbortController().signal, parseOfficialJson);
  assert.equal(stats.status, 'available');
  if (stats.status === 'available') assert.equal(stats.outcome, 'victory');
  assert.equal(calls.filter((c) => c.url.includes('/api/replay/')).length, 2);
});

test('ticket backfill reuses the validated CDN path without repeating redirects or sending cookies', async () => {
  const { fetcher, calls } = upstream({ outcome: 'victory', fragmented: true, cdn: true });
  const stats = await readBattlePerformance(
    replay,
    'popPower',
    fetcher,
    { Cookie: 'private' },
    new AbortController().signal,
    parseOfficialJson,
  );
  assert.equal(stats.status, 'available');
  if (stats.status === 'available') assert.equal(stats.outcome, 'victory');
  const prior = calls.filter((c) => c.url.endsWith('0007.wrpl'));
  assert.equal(prior.length, 2);
  for (const c of prior) {
    assert.equal(new URL(c.url).hostname, 'wt-replays-cdnnow.cdn.gaijin.net');
    assert.equal(new Headers(c.init?.headers).get('Cookie'), null);
  }
});

test('transient public download failures retry once; invalid ranges and missing footers stay unavailable', async () => {
  const upstreamFetch = upstream().fetcher;
  let failed = false;
  const fetcher = (async (...args: Parameters<typeof fetch>) => {
    if (!failed && String(args[0]).endsWith('.wrpl')) {
      failed = true;
      return new Response(null, { status: 503 });
    }
    return upstreamFetch(...args);
  }) as typeof fetch;
  assert.equal(
    (
      await readBattlePerformance(
        replay,
        'popPower',
        fetcher,
        {},
        new AbortController().signal,
        parseOfficialJson,
      )
    ).status,
    'available',
  );
  const missing = await readBattlePerformance(
    replay,
    'popPower',
    upstream({ offset: 0 }).fetcher,
    {},
    new AbortController().signal,
    parseOfficialJson,
  );
  assert.equal(missing.status, 'unavailable');
  if (missing.status === 'unavailable') assert.match(missing.reason, /完整的结算尾部/);
});

test('scoreboard separates human vehicle kills and AI kills, and preserves exact player UID', () => {
  const stats = scoreboardPlayer(
    decodeResultsBlk(
      resultsFixture({
        userId: '1844674407370955161',
        kills: 3,
        navalKills: 1,
        aiGroundKills: 8,
      }),
    ),
    '1844674407370955161',
  );
  assert.equal(stats.kills, 6);
  assert.equal(stats.aiKills, 8);
  assert.equal(stats.assists, 1);
  assert.equal(stats.score, 1116);
  assert.equal(stats.deaths, 4);
  assert.equal(stats.captures, 0);
  assert.equal(stats.teamRank, 1);
});

test('verified Assault moves ordinary aircraft counters into AI kills in summary and detailed results; PvP and custom missions retain player kills', async () => {
  for (const summary of [true, false]) {
    for (const options of [
      { assault: {}, pve: true },
      {
        assault: { mission: 'gamedata/missions/pve_missions/air_pve/air_battle_for_survival.blk' },
        pve: true,
      },
      { assault: { gameType: 'customBattle' }, pve: false },
      { assault: { mission: 'gamedata/missions/cta/tanks/normandy/normandy_dom.blk' }, pve: false },
    ]) {
      const result = await readBattlePerformance(
        replay,
        'popPower',
        upstream({ assault: options.assault }).fetcher,
        {},
        new AbortController().signal,
        parseOfficialJson,
        summary,
      );
      assert.equal(result.status, 'available');
      if (result.status !== 'available') continue;
      assert.equal(result.kills, options.pve ? 0 : 5);
      assert.equal(result.airKills, options.pve ? 0 : 5);
      assert.equal(result.aiKills, options.pve ? 18 : 13);
      assert.equal(result.aiAirKills, options.pve ? 18 : 13);
      assert.equal(result.score, 656);
      assert.equal(result.deaths, 2);
    }
  }
});

test('PvP humanKills zero does not erase aircraft kills; incomplete AI counters do not become plausible totals', () => {
  const root = decodeResultsBlk(
    resultsFixture({ kills: 2, groundKills: 0, humanKills: 0, aiKills: 0 }),
  );
  assert.equal(scoreboardPlayer(root, '206671514').kills, 2);
  assert.equal(scoreboardPlayer(root, '206671514').clanTag, null);
  const tagged = { name: '', fields: new Map(), children: [{ name: 'player', fields: new Map<string, unknown>([['userId', '1'], ['clanTag', ' ^WRTMD^ '], ['team', 1]]), children: [] }] };
  assert.equal(scoreboardPlayer(tagged as never, '1').clanTag, '^WRTMD^');
  assert.equal(scoreboardPlayer(root, '206671514').aiKills, 0);
  const incomplete = decodeResultsBlk(resultsFixture({ kills: 5, aiKills: 13 }, ['aiGroundKills']));
  const stats = scoreboardPlayer(incomplete, '206671514', true);
  assert.equal(stats.kills, 0);
  assert.equal(stats.aiKills, null);
});

test('a completed both-zero ending displays defeat, explains the policy and preserves scores', async () => {
  const stats = await readBattlePerformance(
    replay,
    'popPower',
    upstream({ outcome: 'both-zero' }).fetcher,
    {},
    new AbortController().signal,
    parseOfficialJson,
  );
  assert.equal(stats.status, 'available');
  if (stats.status === 'available') {
    assert.equal(stats.score, 1116);
    assert.equal(stats.outcome, 'defeat');
    assert.match(stats.outcomeReason!, /双方票数均为 0/);
  }
});

test('scoreboard counts human teammates and retains large source death counts', () => {
  const root = decodeResultsBlk(resultsFixture({ deaths: 60, score: 3024 }));
  const row = (userId: string, name: string, score: number) => ({
    name: 'player',
    fields: new Map<string, string | number>(Object.entries({ userId, name, score, team: 1 })),
    children: [],
  });
  root.children.push(row('200', 'another player', 4000), row('-10', 'coop/Bot317', 5000));
  const stats = scoreboardPlayer(root, '206671514');
  assert.equal(stats.deaths, 60);
  assert.equal(stats.teamRank, 2);
  assert.equal(stats.teamPlayers, 2);
  root.children.push(row('300', 'coop/Bot999', 1000));
  assert.equal(scoreboardPlayer(root, '206671514').teamPlayers, 3);
});

test('checkbox filter skips an unavailable latest battle, isolates cache and reports shortfalls', async () => {
  const { fetcher, calls } = upstream({ missingFirst: true });
  const handler = createReplayHandler(fetcher);
  const env = { WARTHUNDER_LOGIN_COOKIE: 'official-secret' };
  const filtered = await handler(
    new Request('https://site.test/api/replays?nickname=popPower&limit=1&onlyWithPerformance=1'),
    env,
  );
  const data = await filtered.json();
  assert.equal(filtered.status, 200);
  assert.deepEqual(
    data.items.map((i: Replay) => i.id),
    [replay.id],
  );
  assert.ok(data.battlePerformances.every((s: BattlePerformance) => s.status === 'available'));
  assert.deepEqual(data.performanceFilter, { requested: 1, scanned: 2, stopped: 'enough' });
  const body = JSON.parse(String(calls.find((c) => c.url.endsWith('/api/replay'))!.init!.body));
  assert.equal(body.limit, 20);
  const short = await handler(
    new Request('https://site.test/api/replays?nickname=popPower&limit=5&onlyWithPerformance=1'),
    env,
  );
  assert.deepEqual((await short.json()).performanceFilter, {
    requested: 5,
    scanned: 2,
    stopped: 'end',
  });
  const normal = await handler(
    new Request('https://site.test/api/replays?nickname=popPower&limit=1'),
    env,
  );
  assert.equal((await normal.json()).items[0].id, '99');
});
test('unprovided, negative and invalid metrics stay unavailable rather than becoming zero', () => {
  const stats = scoreboardPlayer(
    decodeResultsBlk(resultsFixture({ assists: -1 }, ['score', 'groundKills'])),
    '206671514',
  );
  assert.equal(stats.score, null);
  assert.equal(stats.kills, null);
  assert.equal(stats.assists, null);
  assert.equal(stats.airKills, 0);
  assert.equal(stats.teamRank, null);
  assert.throws(() => scoreboardPlayer(decodeResultsBlk(resultsFixture()), 'wrong-player'));
});
test('corrupt, cyclic and unsupported binary files are rejected without partial scoreboard output', () => {
  const fixture = resultsFixture();
  for (const invalid of [
    fixture.subarray(0, 8),
    fixture.subarray(0, fixture.length - 1),
    Buffer.from([2, 0, 0, 0]),
    Buffer.alloc(524289),
    Buffer.concat([fixture, Buffer.from([0])]),
  ])
    assert.throws(() => decodeResultsBlk(invalid));
  const cycle = Buffer.from(fixture);
  cycle[cycle.length - 4] = 0;
  assert.throws(() => decodeResultsBlk(cycle));
});
test('performance accepts omitted leading zeroes while retaining binary and download session checks', async () => {
  const shortId = '954253106521070643';
  const paddedHex = '0d3e302500005c33';
  for (const wrong of [false, true]) {
    const { fetcher: original, calls } = upstream();
    const fetcher = (async (input, init) => {
      const url = String(input).replace(shortId, replay.id).replace(paddedHex, '72e390f00017ec91');
      const response = await original(url, init);
      if (url.includes('/api/replay/')) {
        const data = await response.json();
        data.replay.sessionId = shortId;
        data.replay.sessionIdHex = wrong ? 'd3e302500005c34' : 'd3e302500005c33';
        data.replay_parts = data.replay_parts.map((part: string) =>
          part.replace('72e390f00017ec91', paddedHex),
        );
        return Response.json(data);
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (new Headers(init?.headers).get('Range') === 'bytes=0-1023')
        new DataView(bytes.buffer).setBigUint64(732, BigInt(shortId), true);
      return new Response(bytes, { status: response.status, headers: response.headers });
    }) as typeof fetch;
    const result = await readBattlePerformance(
      { ...replay, id: shortId },
      'popPower',
      fetcher,
      {},
      new AbortController().signal,
      parseOfficialJson,
    );
    assert.equal(result.status, wrong ? 'unavailable' : 'available');
    if (result.status === 'available') assert.equal(result.score, 1116);
    if (wrong) assert.equal(calls.filter((call) => call.url.endsWith('.wrpl')).length, 0);
  }
});

test('performance reads only matching replay header and small final results range, without credentials on downloads', async () => {
  const { fetcher, calls } = upstream();
  const result = await readBattlePerformance(
    replay,
    'poppower',
    fetcher,
    { Cookie: 'official-secret' },
    new AbortController().signal,
    parseOfficialJson,
  );
  assert.equal(result.status, 'available');
  if (result.status !== 'available') return;
  assert.equal(result.score, 1116);
  assert.equal(result.kills, 2);
  assert.equal(result.roomBattleRating, null);
  assert.deepEqual(result.playerCountries, []);
  assert.equal(calls.length, 3);
  assert.equal(new Headers(calls[0].init?.headers).get('Cookie'), 'official-secret');
  for (const call of calls.slice(1)) {
    assert.equal(new Headers(call.init?.headers).get('Cookie'), null);
    assert.equal(call.init?.redirect, 'manual');
    assert.equal(call.init?.credentials, 'omit');
  }
});

test('replay-only detail queries enrich cards without adding scoreboards and reuse battle cache', async () => {
  const { fetcher, calls } = upstream();
  const handler = createReplayHandler(fetcher);
  const env = { WARTHUNDER_LOGIN_COOKIE: 'official-secret' };
  const response = await handler(
    new Request('https://site.test/api/replays?nickname=popPower&limit=1&mode=all&details=1'),
    env,
  );
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.items[0].roomBattleRating, null);
  assert.deepEqual(data.items[0].playerCountries, []);
  assert.equal(data.latestBattle, undefined);
  assert.equal(data.battlePerformances, undefined);
  const count = calls.filter((call) => call.url.endsWith(`/api/replay/${replay.id}`)).length;
  await handler(
    new Request(
      'https://site.test/api/replays?nickname=popPower&limit=1&mode=all&performance=all&details=1',
    ),
    env,
  );
  assert.equal(calls.filter((call) => call.url.endsWith(`/api/replay/${replay.id}`)).length, count);
});
test('untrusted URLs, mismatched sessions, missing results and redirects cannot trigger a scoreboard', async () => {
  for (const config of [
    { file: 'https://evil.test/file.wrpl' },
    { file: file.replace('72e390f00017ec91', '72e390f00017ec92') },
    { file: `${file}?token=x` },
    { file: file.replace('https:', 'http:') },
    { offset: 0 },
    { offset: 20000000 },
    { badSession: true },
    { redirect: true },
    { truncated: true },
  ]) {
    const { fetcher, calls } = upstream(config);
    const result = await readBattlePerformance(
      replay,
      'popPower',
      fetcher,
      { Cookie: 'official-secret' },
      new AbortController().signal,
      parseOfficialJson,
    );
    assert.equal(result.status, 'unavailable');
    assert.ok(calls.every((c) => c.url.startsWith('https://warthunder.com/') || c.url === file));
  }
});
test('latest performance is optional, cached separately and never prevents the replay list on missing results', async () => {
  const { fetcher, calls } = upstream();
  const handler = createReplayHandler(fetcher);
  const query = 'https://site.test/api/replays?nickname=popPower&limit=5&mode=all';
  const env = { WARTHUNDER_LOGIN_COOKIE: 'official-secret' };
  const list = await (await handler(new Request(query), env)).json();
  assert.equal(list.latestBattle, undefined);
  assert.equal(calls.length, 2);
  const stats = await (await handler(new Request(`${query}&performance=latest`), env)).json();
  assert.equal(stats.latestBattle.score, 1116);
  assert.equal(calls.length, 7);
  await handler(new Request(`${query}&performance=latest`), env);
  assert.equal(calls.length, 7);
  const unavailable = await (
    await createReplayHandler(upstream({ offset: 0 }).fetcher)(
      new Request(`${query}&performance=latest`),
      env,
    )
  ).json();
  assert.equal(unavailable.items.length, 1);
  assert.equal(unavailable.latestBattle.status, 'unavailable');
  assert.equal(unavailable.latestBattle.score, undefined);
});

test('re-query after cache expiry retains confirmed outcome when optional packets fail, including cookie refresh', async () => {
  const good = upstream({ outcome: 'victory' });
  const failed = upstream({ outcome: 'corrupt' });
  let fail = false,
    clock = 100000;
  const handler = createReplayHandler(
    ((input, init) => (fail ? failed : good).fetcher(input, init)) as typeof fetch,
    () => clock,
  );
  const request = () =>
    new Request('https://site.test/api/replays?nickname=popPower&limit=1&performance=all');
  const first = await (await handler(request(), { WARTHUNDER_LOGIN_COOKIE: 'cookie-one' })).json();
  assert.equal(first.latestBattle.outcome, 'victory');
  fail = true;
  clock += 31000;
  const second = await (await handler(request(), { WARTHUNDER_LOGIN_COOKIE: 'cookie-two' })).json();
  assert.equal(second.latestBattle.outcome, 'victory');
  assert.equal(second.latestBattle.score, 1116);
  assert.ok(failed.calls.some((c) => c.url.endsWith('.wrpl')));
});

test('a fresh handler restores persisted outcome and vehicle in both streamed phases without hiding invalid scores', async () => {
  const value = scoreboardPlayer(decodeResultsBlk(resultsFixture()), '206671514');
  const prior = confirmedDetails({
    ...value,
    status: 'available',
    replayId: replay.id,
    gameVersion: '2.59.0.44',
    outcome: 'victory',
    sortieVehicles: [{ id: 'confirmed_unit', name: 'Confirmed vehicle' }],
    sortieVehiclesComplete: false,
  })!;
  const records = new Map([[`poppower:${replay.id}`, prior]]);
  const store: ConfirmedDetailStore = {
    get: (key) => records.get(key),
    set: (key, value) => {
      records.set(key, value);
    },
  };
  const handler = createReplayHandler(upstream({ outcome: 'corrupt' }).fetcher, Date.now, store);
  const response = await handler(
    new Request('https://site.test/api/replays?nickname=popPower&limit=1&performance=all&stream=1'),
    { WARTHUNDER_LOGIN_COOKIE: 'authorized' },
  );
  let updates = 0;
  const result = await readReplayStream(response, (update) => {
    for (const stats of update.value.battlePerformances || [])
      if (stats.status === 'available') {
        assert.equal(stats.outcome, 'victory');
        assert.equal(stats.sortieVehicles?.[0].id, 'confirmed_unit');
        updates++;
      }
  });
  assert.ok(updates >= 2);
  assert.equal(result.battlePerformances?.[0].status, 'available');
  const invalidHandler = createReplayHandler(
    upstream({ badSession: true }).fetcher,
    Date.now,
    store,
  );
  const invalid = await (
    await invalidHandler(
      new Request('https://site.test/api/replays?nickname=popPower&limit=1&performance=all'),
      { WARTHUNDER_LOGIN_COOKIE: 'authorized' },
    )
  ).json();
  assert.equal(invalid.latestBattle.status, 'unavailable');
});

test('partial metadata and unknown outcomes are fetched again after short cache expiry', async () => {
  const { fetcher, calls } = upstream();
  let clock = 100000;
  const handler = createReplayHandler(fetcher, () => clock);
  const request = new Request(
    'https://site.test/api/replays?nickname=popPower&limit=1&performance=all',
  );
  const env = { WARTHUNDER_LOGIN_COOKIE: 'authorized' };
  await handler(request, env);
  const count = () => calls.filter((c) => c.url.endsWith(`/api/replay/${replay.id}`)).length;
  assert.equal(count(), 1);
  clock += 31000;
  await handler(request, env);
  assert.equal(count(), 2);
});

test('official CDN redirection preserves the exact replay path and never sends login credentials', async () => {
  const { fetcher, calls } = upstream({ cdn: true });
  const result = await readBattlePerformance(
    replay,
    'popPower',
    fetcher,
    { Cookie: 'official-secret' },
    new AbortController().signal,
    parseOfficialJson,
  );
  assert.equal(result.status, 'available');
  assert.equal(calls.length, 4);
  for (const call of calls.slice(1)) {
    assert.equal(new Headers(call.init?.headers).get('Cookie'), null);
    assert.equal(call.init?.redirect, 'manual');
  }
});

test('multi-battle queries honor all selectable counts, keep order and retain results alongside one failed match', async () => {
  const records = Array.from({ length: 20 }, (_, index) => ({
    sessionId: String(index + 1),
    missionName: `Battle ${index + 1}`,
    startTime: 1000 + index,
    endTime: 1050 + index,
    gameMode: 'realistic',
    statisticGroup: 'tank',
  }));
  let details = 0,
    active = 0,
    maxActive = 0;
  const fixture = resultsFixture();
  const fetcher = (async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/en/api/replay') return Response.json({ limit: 20, items: records });
    if (url.pathname.startsWith('/en/api/replay/')) {
      details++;
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active--;
      const id = url.pathname.split('/').at(-1)!;
      return Response.json({
        replay: {
          sessionId: id,
          sessionIdHex: BigInt(id).toString(16).padStart(16, '0'),
          players: { team_1: [{ name: 'popPower', userId: '206671514' }] },
        },
        replay_parts: [
          `https://wt-game-replays.warthunder.com/${BigInt(id).toString(16).padStart(16, '0')}/0000.wrpl`,
        ],
      });
    }
    if (url.hostname === 'wt-game-replays.warthunder.com') {
      const id = BigInt(`0x${url.pathname.split('/')[1]}`);
      if (id === 19n) return new Response(null, { status: 404 });
      const range = new Headers(init?.headers).get('Range');
      const first = range === 'bytes=0-1023';
      const header = Buffer.alloc(1024);
      header.writeUInt32LE(0x1000ace5);
      header.writeUInt32LE(2000, 684);
      header.writeBigUInt64LE(id, 732);
      const total = 2000 + fixture.length;
      return new Response(first ? header : fixture, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${first ? '0-1023' : `2000-${total - 1}`}/${total}`,
        },
      });
    }
    return new Response('authenticated');
  }) as typeof fetch;
  const handler = createReplayHandler(fetcher);
  const env = { WARTHUNDER_LOGIN_COOKIE: 'official-secret' };
  for (const count of [20, 10, 5, 1]) {
    assert.equal(
      queryFromParams(new URLSearchParams(`nickname=popPower&limit=${count}`)).limit,
      count,
    );
    const response = await handler(
      new Request(`https://site.test/api/replays?nickname=popPower&limit=${count}&performance=all`),
      env,
    );
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.items.length, count);
    assert.equal(result.battlePerformances.length, count);
    assert.deepEqual(
      result.battlePerformances.map((s: { replayId: string }) => s.replayId),
      result.items.map((item: Replay) => item.id),
    );
    assert.equal(result.battlePerformances[0].score, 1116);
    if (count > 1) assert.equal(result.battlePerformances[1].status, 'unavailable');
  }
  assert.equal(details, 20, 'changing the count reuses per-battle cache');
  assert.ok(maxActive > 1 && maxActive <= 3, 'batch detail concurrency is bounded');
});

test('completed replay outcome is read from the final stream without losing validated stats on failure', async () => {
  for (const outcome of ['victory', 'defeat', 'corrupt'] as const) {
    const { fetcher, calls } = upstream({ outcome });
    const stats = await readBattlePerformance(
      replay,
      'popPower',
      fetcher,
      { Cookie: 'official-secret' },
      new AbortController().signal,
      parseOfficialJson,
    );
    assert.equal(stats.status, 'available');
    if (stats.status !== 'available') continue;
    assert.equal(stats.outcome, outcome === 'corrupt' ? 'unknown' : outcome);
    assert.equal(stats.score, 1116);
    assert.equal(stats.kills, 2);
    for (const call of calls.filter((c) => !c.url.includes('/api/replay/'))) {
      assert.equal(new Headers(call.init?.headers).get('Cookie'), null);
    }
  }
});

test('completed battle discovers the final scoreboard omitted after the player exits', async () => {
  const { fetcher: base } = upstream({ outcome: 'defeat' });
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetcher = (async (input, init) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith(`/api/replay/${replay.id}`)) {
      const data = await (await base(input, init)).json();
      data.replay_parts = [file.replace('0009', '0003')];
      return Response.json(data);
    }
    if (url.startsWith('https://wt-game-replays.warthunder.com/72e390f00017ec91/')) {
      const response = await base(file, init);
      if (
        new Headers(init?.headers).get('Range') === 'bytes=0-1023' &&
        !url.endsWith('/0009.wrpl')
      ) {
        const bytes = Buffer.from(await response.arrayBuffer());
        bytes.writeUInt32LE(0, 684);
        return new Response(bytes, { status: 206, headers: response.headers });
      }
      return response;
    }
    return new Response(null, { status: 404 });
  }) as typeof fetch;
  const result = await readBattlePerformance(
    replay,
    'popPower',
    fetcher,
    { Cookie: 'private' },
    new AbortController().signal,
    parseOfficialJson,
  );
  assert.equal(result.status, 'available');
  if (result.status === 'available') {
    assert.equal(result.score, 1116);
    assert.equal(result.outcome, 'defeat');
  }
  const downloads = calls.filter((c) => c.url.endsWith('.wrpl'));
  assert.deepEqual(
    downloads.slice(0, 4).map((c) => c.url.slice(-9)),
    ['0003.wrpl', '0005.wrpl', '0007.wrpl', '0009.wrpl'],
  );
  assert.ok(downloads.every((c) => !new Headers(c.init?.headers).has('Cookie')));
});

test('final part probing stops at 404, rejects spoofed session/redirect/version and never scans without bounds', async () => {
  for (const problem of ['missing', 'session', 'version', 'redirect', 'limit'] as const) {
    const { fetcher: base } = upstream({ outcome: 'victory' });
    let headers = 0;
    const fetcher = (async (input, init) => {
      const url = String(input);
      if (url.endsWith(`/api/replay/${replay.id}`)) return base(input, init);
      assert.match(
        url,
        /^https:\/\/(wt-game-replays\.warthunder\.com|wt-replays-cdnnow\.cdn\.gaijin\.net)\/72e390f00017ec91\/\d{4}\.wrpl$/,
      );
      assert.equal(new Headers(init?.headers).get('Range'), 'bytes=0-1023');
      headers++;
      if (!url.endsWith('/0009.wrpl')) {
        if (problem === 'missing') return new Response(null, { status: 404 });
        if (problem === 'redirect')
          return new Response(null, {
            status: 302,
            headers: { Location: 'https://evil.test/' + url.slice(url.indexOf('72e390')) },
          });
      }
      const response = await base(file, init);
      const bytes = Buffer.from(await response.arrayBuffer());
      bytes.writeUInt32LE(0, 684);
      if (!url.endsWith('/0009.wrpl') && problem === 'session') bytes.writeBigUInt64LE(123n, 732);
      if (!url.endsWith('/0009.wrpl') && problem === 'version') bytes.writeUInt32LE(0x999, 4);
      return new Response(bytes, { status: 206, headers: response.headers });
    }) as typeof fetch;
    const result = await readBattlePerformance(
      replay,
      'popPower',
      fetcher,
      { Cookie: 'secret' },
      new AbortController().signal,
      parseOfficialJson,
    );
    assert.equal(result.status, 'unavailable', problem);
    assert.equal(headers, problem === 'limit' ? 33 : problem === 'missing' ? 3 : 2, problem);
    if (result.status === 'unavailable' && ['missing', 'limit'].includes(problem))
      assert.match(result.reason, /完整的结算尾部/);
  }
});

test('origin 404 reads the exact fragment from the official CDN and keeps validation', async () => {
  for (const problem of ['none', 'session', 'redirect', 'missing', 'busy'] as const) {
    const { fetcher: base } = upstream({ outcome: 'victory', badSession: problem === 'session' });
    const downloads: string[] = [];
    const fetcher = (async (input, init) => {
      const url = new URL(String(input));
      if (url.hostname === 'warthunder.com') return base(input, init);
      downloads.push(url.href);
      assert.equal(new Headers(init?.headers).has('Cookie'), false);
      assert.equal(init?.credentials, 'omit');
      assert.equal(init?.redirect, 'manual');
      assert.equal(url.pathname, new URL(file).pathname);
      if (url.hostname === 'wt-game-replays.warthunder.com')
        return new Response(null, { status: 404 });
      assert.equal(url.hostname, 'wt-replays-cdnnow.cdn.gaijin.net');
      if (problem === 'redirect')
        return new Response(null, { status: 302, headers: { Location: 'https://evil.test/' } });
      if (problem === 'missing' || problem === 'busy')
        return new Response(null, { status: problem === 'missing' ? 404 : 429 });
      return base(file, init);
    }) as typeof fetch;
    const result = await readBattlePerformance(
      replay,
      'popPower',
      fetcher,
      { Cookie: 'private' },
      new AbortController().signal,
      parseOfficialJson,
    );
    assert.equal(result.status, problem === 'none' ? 'available' : 'unavailable');
    if (result.status === 'available') {
      assert.equal(result.score, 1116);
      assert.equal(result.outcome, 'victory');
    } else {
      assert.match(
        result.reason,
        problem === 'missing'
          ? /分段暂无法下载/
          : problem === 'busy'
            ? /下载服务暂时繁忙/
            : /无法验证/,
      );
    }
    assert.ok(downloads.length <= 4, problem);
    assert.ok(
      downloads.slice(1).every((u) => new URL(u).hostname === 'wt-replays-cdnnow.cdn.gaijin.net'),
    );
  }
});

test('battle history keeps every read battle, serves the long-term list and reuses complete battles', async () => {
  const rows = new Map<string, StoredBattle & { complete: boolean }>();
  const saved: string[] = [];
  const store: BattleHistoryStore = {
    async find(_nickname, id) {
      const row = rows.get(id);
      return row?.complete ? row : undefined;
    },
    async save(_nickname, item, performance, complete) {
      if (performance.status !== 'available') return;
      saved.push(item.id);
      rows.set(item.id, { item, performance, complete: complete || !!rows.get(item.id)?.complete });
    },
    async saveVehicleStats() {},
    async history(nickname) {
      const battles = [...rows.values()].map(({ item, performance }) => ({ ...performance, startTime: item.startTime, mission: item.mission, mode: item.mode, vehicleType: item.vehicleType }));
      return { nickname, total: battles.length, since: battles[0]?.startTime ?? null, battles };
    },
  };
  const env = { WARTHUNDER_LOGIN_COOKIE: 'authorized' };
  const request = (extra = '') => new Request(`https://site.test/api/replays?nickname=popPower&limit=1&performance=all${extra}`);
  const first = upstream({ outcome: 'victory' });
  const result = await (await createReplayHandler(first.fetcher, Date.now, undefined, store)(request(), env)).json();
  assert.equal(result.latestBattle.status, 'available');
  assert.ok(saved.includes(replay.id), 'the read battle is stored');
  // The PR is worked out by the server for each send and never stored with the battle.
  assert.equal(typeof result.latestBattle.pr.value, 'number');
  assert.equal(rows.get(replay.id)!.performance.pr, undefined);
  const history = await (await createReplayHandler(first.fetcher, Date.now, undefined, store)(request('&history=1'), env)).json();
  assert.equal(history.total, 1);
  assert.equal(history.battles[0].replayId, replay.id);
  assert.equal(history.battles[0].startTime, replay.startTime);
  assert.equal(history.battles[0].pr.value, result.latestBattle.pr.value);
  // Once complete in storage, a new handler (e.g. after a restart) never downloads the battle again.
  rows.get(replay.id)!.complete = true;
  const second = upstream({ outcome: 'corrupt' });
  const reused = await (await createReplayHandler(second.fetcher, Date.now, undefined, store)(request(), env)).json();
  assert.equal(reused.latestBattle.outcome, 'victory');
  assert.equal(reused.latestBattle.score, result.latestBattle.score);
  assert.ok(!second.calls.some((c) => c.url.endsWith('.wrpl') || c.url.endsWith(`/api/replay/${replay.id}`)));
});

test('stored battles are validated on the way back and a missing table only disables history', async () => {
  const item = { id: replay.id, mission: 'm', startTime: 1, duration: 1, mode: 'realistic', vehicleType: 'aircraft', url: '' };
  const good = { status: 'available', replayId: replay.id, userId: '206671514', gameVersion: '1', kills: 2, airKills: 2, groundKills: 0, navalKills: 0, aiKills: 0, assists: 0, deaths: 1, score: 10, captures: 0, team: 1, teamRank: 1, teamPlayers: 16 };
  assert.ok(parseStoredBattle(item, good, null));
  assert.equal(parseStoredBattle(item, { ...good, pr: { value: 1, byVehicle: {} } }, null)!.performance.pr, undefined);
  assert.equal(parseStoredBattle(item, { ...good, kills: -1 }, null), undefined);
  assert.equal(parseStoredBattle(item, { ...good, replayId: '1' }, null), undefined);
  assert.equal(parseStoredBattle(item, good, { complete: 'yes' })?.performance.vehicleStats, undefined);
  const broken = mysqlBattleHistory({ execute: async () => { throw new Error("Table 'replay_battles' doesn't exist"); } });
  assert.deepEqual(await broken.history('popPower'), { nickname: 'popPower', total: 0, since: null, battles: [] });
  assert.equal(await broken.find('popPower', replay.id), undefined);
  await broken.save('popPower', item, good as never, true);
});

test('a squad is the players who queued together, not the auto squads the game pairs solo players into', async () => {
  const { playerSquad } = await import('../src/replays/performance');
  const p = (name: string, userId: string, team: number, squadId: number, autoSquad: boolean) => ({
    name: 'player',
    fields: new Map<string, string | number | boolean>([['name', name], ['userId', userId], ['team', team], ['squadId', squadId], ['autoSquad', autoSquad]]),
    children: [],
  });
  const players = [
    p('Doly1817@live', '100715178', 2, 4098, false),
    p('Panzer38f', '100000001', 2, 4098, false),
    p('dre_7td@psn', '100000002', 2, 4097, false),
    p('TaxingKestrel90@live', '100000003', 1, 1002, true),
    p('popPower', '100000004', 1, 1002, true),
    p('Other', '100000005', 1, 4098, false), // the same squadId on the other team is another squad
  ];
  assert.deepEqual(playerSquad(players, players[0]), { size: 2, members: [{ userId: '100000001', name: 'Panzer38f' }] });
  assert.equal(playerSquad(players, players[2]), null, 'a squad of one is playing alone');
  assert.equal(playerSquad(players, players[4]), null, 'auto squads are not squads');
  const old = { name: 'player', fields: new Map<string, string | number | boolean>([['userId', '1'], ['team', 1]]), children: [] };
  assert.equal(playerSquad([old], old), undefined, 'no squad data in the scoreboard');
});

test('only explicitly verified replay versions decode final outcomes', async () => {
  for (const version of [0x18c0b, 0x18c1c, 0x18c2d, 0x18c3e]) {
    const { fetcher } = upstream({ version, outcome: 'victory' });
    const detail = await (await fetcher(`https://warthunder.com/en/api/replay/${replay.id}`)).json();
    const teams = await readBattleTeamsFromDetail(replay.id, detail, fetcher, new AbortController().signal);
    assert.equal(teams.outcome[1], version === 0x18c3e ? 'unknown' : 'victory');
    assert.equal(teams.outcome[2], version === 0x18c3e ? 'unknown' : 'defeat');
  }
});

// Last in this file: the official host stays skipped for a while afterwards.
test('a silent official host is left for its CDN at once, also for the next battles', async () => {
  const { fetcher: base } = upstream({ outcome: 'victory' });
  const downloads: string[] = [];
  const fetcher = (async (input, init) => {
    const url = new URL(String(input));
    if (url.hostname === 'warthunder.com') return base(input, init);
    downloads.push(url.hostname);
    assert.equal(init?.credentials, 'omit');
    if (url.hostname === 'wt-game-replays.warthunder.com') throw new TypeError('fetch failed');
    return base(file, init);
  }) as typeof fetch;
  const read = () =>
    readBattlePerformance(replay, 'popPower', fetcher, { Cookie: 'private' }, new AbortController().signal, parseOfficialJson);
  const first = await read();
  assert.equal(first.status, 'available');
  // One try on the official host, then every range from the CDN.
  assert.equal(downloads.filter((h) => h === 'wt-game-replays.warthunder.com').length, 1);
  downloads.length = 0;
  assert.equal((await read()).status, 'available');
  assert.ok(downloads.length && downloads.every((h) => h === 'wt-replays-cdnnow.cdn.gaijin.net'));
});
