import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { Bits, TimelinePackets, wireFields } from '../src/replays/timeline-packets';
import { readBattleTimeline } from '../src/replays/timeline';
import { createReplayHandler, parseOfficialJson } from '../src/replays/server';
import { ecsHash, inflateLz4, TimelineEntities } from '../src/replays/timeline-entities';
import { readAllSorties, readBattleSorties } from '../src/replays/sorties';
import { MissileTracks } from '../src/replays/timeline-tracks';

const id = '8278619900505222289',
  hex = BigInt(id).toString(16),
  uid = '206671514';
class Writer {
  bits: number[] = [];
  n(value: number, count: number) {
    for (let i = count - 1; i >= 0; i--) this.bits.push(Math.floor(value / 2 ** i) & 1);
    return this;
  }
  raw(bytes: Uint8Array) {
    for (const byte of bytes) this.n(byte, 8);
    return this;
  }
  bytes() {
    const out = Buffer.alloc(Math.ceil(this.bits.length / 8));
    this.bits.forEach((bit, i) => (out[i >> 3] |= bit << (7 - (i & 7))));
    return out;
  }
}
function leb(n: number) {
  const out: number[] = [];
  do {
    const byte = n & 127;
    n = Math.floor(n / 128);
    out.push(byte | (n ? 128 : 0));
  } while (n);
  return Buffer.from(out);
}
function u16(n: number) {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(n);
  return b;
}
function i32(n: number) {
  const b = Buffer.alloc(4);
  b.writeInt32LE(n);
  return b;
}
function str(s: string) {
  const b = Buffer.from(s);
  return Buffer.concat([leb(b.length), b]);
}
function fields(entries: [number, Buffer][], wide = false) {
  if (!wide) entries.sort((a, b) => a[0] - b[0]);
  const body = Buffer.concat(entries.map((e) => e[1]));
  const mask = entries.reduce((n, e) => n + 2 ** e[0], 0);
  const ids = new Writer();
  if (wide) for (const e of entries) ids.n(e[0], 6);
  const idBytes = wide ? ids.bytes() : Buffer.alloc(0);
  const flags = wide ? u16(entries.length | (6 << 12)) : leb(mask);
  const sizes = new Writer();
  for (const [, b] of entries) {
    const bits = b.length * 8,
      code = [0, 1, 8, 16, 32, 64, 96, 128].indexOf(bits);
    if (code > 0) sizes.n(code, 3);
    else sizes.n(0, 3).raw(leb(bits));
  }
  return Buffer.concat([
    u16(2 + flags.length + body.length + idBytes.length),
    flags,
    body,
    idBytes,
    sizes.bytes(),
  ]);
}
function identity(slot: number, userId = uid) {
  const identity = Buffer.alloc(90);
  identity.writeBigUInt64LE(BigInt(userId));
  identity.write('popPower', 8);
  // UID comes second, proving fields are read by declared index rather than array order.
  const message = fields(
    [
      [9, Buffer.from([1])],
      [2, identity],
    ],
    true,
  );
  const item = Buffer.concat([u16((14 << 11) | slot), message]);
  return Buffer.concat([Buffer.from([2, 88, 45, 240, 0]), u16(1), u16(item.length), item]);
}
function kill(
  slot: number,
  victim: number,
  attacker?: number,
  destroyedWeapon?: string,
  victimPid?: number,
) {
  return Buffer.concat([
    Buffer.from([2, 88, 88, 240]),
    fields([
      [1, i32(slot)],
      [2, str('jp_type_10')],
      [3, u16(victim)],
      ...(attacker === undefined ? [] : [[4, u16(attacker)] as [number, Buffer]]),
      ...(victimPid === undefined ? [] : [[5, i32(victimPid)] as [number, Buffer]]),
      [10, str('120mm_type_10')],
      ...(destroyedWeapon === undefined ? [] : [[12, str(destroyedWeapon)] as [number, Buffer]]),
    ]),
  ]);
}
function damage(slot: number, attacker: number, model: string) {
  return Buffer.concat([
    Buffer.from([2, 88, 86, 240]),
    fields([
      [1, u16(99)],
      [2, i32(slot)],
      [3, str(model)],
      [4, u16(attacker)],
    ]),
  ]);
}
function capture(slot: number) {
  return Buffer.concat([
    Buffer.from([2, 88, 120, 240]),
    fields([
      [1, i32(slot)],
      [2, str('hidden_base_capturer')],
    ]),
  ]);
}
function packet(payload: Buffer, time?: number, type = 4) {
  const body = Buffer.concat([
    u16(type | (time === undefined ? 16 : 0)),
    ...(time === undefined ? [] : [i32(time)]),
    payload,
  ]);
  const size =
    body.length < 128
      ? Buffer.from([body.length | 128])
      : Buffer.from([(body.length >>> 8) | 64, body.length & 255]);
  return Buffer.concat([size, body]);
}
function replay(stream: Buffer, session = id, version = 0x18c0b) {
  const header = Buffer.alloc(1234);
  header.writeUInt32LE(0x1000ace5);
  header.writeUInt32LE(version, 4);
  header.writeBigUInt64LE(BigInt(session), 732);
  return Buffer.concat([header, deflateSync(stream)]);
}
function fixture(
  options: { missing?: boolean; badHost?: boolean; gap?: boolean; cdn?: boolean } = {},
) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const files = [
    replay(
      Buffer.concat([
        packet(identity(15), 0),
        packet(capture(15), 60000),
        packet(kill(15, 10), 120000),
        packet(kill(15, 11)),
        packet(kill(15, 10), 120000),
        packet(kill(16, 12), 200000),
      ]),
    ),
  ];
  const fetcher = (async (input, init) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith('/api/replay/' + id))
      return Response.json({
        replay: {
          sessionId: id,
          sessionIdHex: hex,
          players: { a: [{ userId: uid, name: 'popPower' }] },
        },
        replay_parts: options.badHost
          ? [`https://evil.test/${hex}/0001.wrpl`]
          : [`https://wt-game-replays.warthunder.com/${hex}/${options.gap ? '0003' : '0001'}.wrpl`],
      });
    if (url.startsWith('https://wt-game-replays.warthunder.com') && options.cdn)
      return new Response(null, {
        status: 302,
        headers: {
          Location: url.replace(
            'wt-game-replays.warthunder.com',
            'wt-replays-cdnnow.cdn.gaijin.net',
          ),
        },
      });
    if (url.endsWith('.wrpl'))
      return options.missing ? new Response('missing', { status: 404 }) : new Response(files[0]);
    return new Response('authorized');
  }) as typeof fetch;
  return { fetcher, calls, files };
}
test('timeline accepts omitted leading zeroes but refuses a different hex session before downloading', async () => {
  const shortId = '954253106521070643',
    padded = '0d3e302500005c33';
  for (const wrong of [false, true]) {
    const { fetcher: original, calls } = fixture();
    const fetcher = (async (input, init) => {
      const url = String(input).replace(shortId, id).replace(padded, hex);
      const response = await original(url, init);
      if (url.includes('/api/replay/')) {
        const data = await response.json();
        data.replay.sessionId = shortId;
        data.replay.sessionIdHex = wrong ? 'd3e302500005c34' : 'd3e302500005c33';
        data.replay_parts = data.replay_parts.map((part: string) => part.replace(hex, padded));
        return Response.json(data);
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      new DataView(bytes.buffer).setBigUint64(732, BigInt(shortId), true);
      return new Response(bytes, { status: response.status, headers: response.headers });
    }) as typeof fetch;
    const result = await readBattleTimeline(
      shortId,
      'popPower',
      fetcher,
      {},
      new AbortController().signal,
      parseOfficialJson,
    );
    assert.equal(result.status, wrong ? 'unavailable' : 'available');
    if (!wrong) assert.equal(result.events.length, 3);
    if (wrong) assert.equal(calls.filter((call) => call.url.endsWith('.wrpl')).length, 0);
  }
});

test('timeline decodes identity and timestamps, preserves simultaneous distinct kills, skips other players and deduplicates exact packets', async () => {
  const { fetcher, calls } = fixture({ cdn: true });
  const timeline = await readBattleTimeline(
    id,
    'popPower',
    fetcher,
    { Cookie: 'private=secret' },
    new AbortController().signal,
    parseOfficialJson,
  );
  assert.equal(timeline.status, 'available');
  assert.deepEqual(
    timeline.events.map((e) => [e.kind, e.timeMs]),
    [
      ['capture', 60000],
      ['kill', 120000],
      ['kill', 120000],
    ],
  );
  assert.equal(timeline.scannedParts, 1);
  assert(
    calls
      .filter((c) => c.url.endsWith('.wrpl'))
      .every((c) => !new Headers(c.init?.headers).has('Cookie') && c.init?.redirect === 'manual'),
  );
});
test('timeline refuses unapproved hosts and missing continuous segments without downloads', async () => {
  for (const options of [{ badHost: true }, { gap: true }]) {
    const { fetcher, calls } = fixture(options);
    const result = await readBattleTimeline(
      id,
      'popPower',
      fetcher,
      {},
      new AbortController().signal,
      parseOfficialJson,
    );
    assert.equal(result.status, 'unavailable');
    assert.equal(result.events.length, 0);
    assert.equal(calls.length, 1);
  }
});
test('timeline reports missing files, absent player identity and unknown formats instead of claiming no activity', async () => {
  const { fetcher } = fixture({ missing: true });
  const result = await readBattleTimeline(
    id,
    'popPower',
    fetcher,
    {},
    new AbortController().signal,
    parseOfficialJson,
  );
  assert.equal(result.status, 'unavailable');
  assert.match(result.reason!, /不可用/);
  const parser = new TimelinePackets();
  await assert.rejects(parser.part(replay(packet(identity(15), 0), id, 0x999), id), /UNSUPPORTED/);
  await assert.rejects(parser.part(replay(packet(identity(15), 0), '123'), id), /INVALID/);
});
test('timeline field bounds reject duplicate field IDs and truncated bit reads', () => {
  assert.throws(
    () =>
      wireFields(
        fields(
          [
            [2, i32(1)],
            [2, i32(2)],
          ],
          true,
        ),
        true,
      ),
    /INVALID/,
  );
  assert.throws(() => new Bits(Buffer.alloc(1)).bits(9), /INVALID/);
});
test('current Zstandard replay version decodes independently encoded raw frames and enforces session identity', async () => {
  const stream = Buffer.concat([packet(identity(15), 0), packet(kill(15, 10), 182169)]);
  const header = replay(Buffer.alloc(0), id, 0x18c1c).subarray(0, 1234);
  const frameSize = Buffer.alloc(4);
  frameSize.writeUInt32LE(stream.length);
  const blockSize = Buffer.alloc(3);
  blockSize.writeUIntLE((stream.length << 3) | 1, 0, 3);
  const frame = Buffer.concat([
    Buffer.from([0x28, 0xb5, 0x2f, 0xfd, 0xa0]),
    frameSize,
    blockSize,
    stream,
  ]);
  const parser = new TimelinePackets();
  await parser.part(Buffer.concat([header, frame]), id);
  assert.equal(parser.players.get(15)?.userId, uid);
  assert.deepEqual(
    parser.events.map((e) => [e.kind, e.timeMs]),
    [['kill', 182169]],
  );
});
test('later missing segment returns confirmed partial events rather than fabricated complete results', async () => {
  const { fetcher: base } = fixture();
  const fetcher = (async (input, init) => {
    const url = String(input);
    if (url.endsWith('/api/replay/' + id))
      return Response.json({
        replay: {
          sessionId: id,
          sessionIdHex: hex,
          players: { a: [{ userId: uid, name: 'popPower' }] },
        },
        replay_parts: [
          `https://wt-game-replays.warthunder.com/${hex}/0001.wrpl`,
          `https://wt-game-replays.warthunder.com/${hex}/0003.wrpl`,
        ],
      });
    if (url.endsWith('/0003.wrpl')) return new Response('missing', { status: 404 });
    return base(input, init);
  }) as typeof fetch;
  const result = await readBattleTimeline(
    id,
    'popPower',
    fetcher,
    {},
    new AbortController().signal,
    parseOfficialJson,
  );
  assert.equal(result.status, 'partial');
  assert.equal(result.events.length, 3);
  assert.equal(result.scannedParts, 1);
  assert.equal(result.totalParts, 2);
});
test('timeline endpoint validates queries, keeps normal cache separate, and caches repeated detail clicks', async () => {
  const { fetcher, calls } = fixture();
  const handle = createReplayHandler(fetcher);
  const env = { WARTHUNDER_LOGIN_COOKIE: 'private=secret' };
  assert.equal(
    (await handle(new Request('https://site.test/api/replays?nickname=popPower&timeline=x'), env))
      .status,
    400,
  );
  const request = new Request(
    `https://site.test/api/replays?nickname=popPower&timeline=${id}&limit=1`,
  );
  const result = await (await handle(request, env)).json();
  assert.equal(result.events.length, 3);
  const count = calls.length;
  await handle(request, env);
  assert.equal(calls.length, count);
});

test('equipment retains exact ammunition and associates targets with previously recorded full unit UID only', async () => {
  const parser = new TimelinePackets();
  await parser.part(
    replay(
      Buffer.concat([
        packet(identity(15), 0),
        packet(damage(25, 2120, 'ussr_t_90m_2020'), 10000),
        packet(kill(15, 2120, 2193), 20000),
        // A destroyed UID is discarded. A later respawn must not inherit its model.
        packet(kill(15, 2120, 2193), 21000),
        packet(damage(26, 72, 'ussr_t_80b'), 22000),
        // Same low 11 bits, different full reference: never confuse the two vehicles.
        packet(kill(15, 2120, 2193), 23000),
        packet(kill(15, 72, 2193, 'us_aim_120a'), 24000),
      ]),
    ),
    id,
  );
  const kills = parser.events.filter((e) => e.kind === 'kill');
  assert.equal(kills[0].vehicle, 'jp_type_10');
  assert.equal(kills[0].weapon, '120mm_type_10');
  assert.equal(kills[0].targetVehicle, 'ussr_t_90m_2020');
  assert.equal(kills[0].targetSlot, 25);
  assert.equal(kills[1].targetVehicle, undefined);
  assert.equal(kills[2].targetVehicle, undefined);
  assert.equal(kills[3].targetWeapon, 'us_aim_120a');
});

test('timeline returns Chinese equipment labels and preserves unknown targets instead of guessing from the attacker', async () => {
  const { fetcher } = fixture();
  const result = await readBattleTimeline(
    id,
    'popPower',
    fetcher,
    {},
    new AbortController().signal,
    parseOfficialJson,
  );
  const kill = result.events.find((e) => e.kind === 'kill')!;
  assert.deepEqual(kill.vehicle, { id: 'jp_type_10', name: '10 式战车' });
  assert.deepEqual(kill.weapon, { id: '120mm_type_10', name: '10 式' });
  assert.equal(kill.targetVehicle, undefined);
  assert.equal(kill.targetPlayer, undefined);
});
function encodedEntity(index: number, generation = 0) {
  return generation < 2
    ? u16((index << 2) | 1 | (generation << 1))
    : Buffer.concat([u16((index << 2) | 2), Buffer.from([generation - 2])]);
}
function construction(options: {
  uid: number;
  entity?: number;
  generation?: number;
  model?: string;
  slot?: number;
  template?: boolean;
  compressed?: boolean;
  unknown?: boolean;
  air?: boolean;
  // A template without a vehicle storage component whose value type is not decodable (like the
  // rocket template of current game versions).
  rocket?: boolean;
  templateId?: number;
}) {
  const storage = fields(
    [
      [6, str(`tankModels/${options.model || 'ussr_t_80bvm'}`)],
      [13, i32(options.slot ?? 29)],
    ],
    true,
  );
  const definitions = [
    options.rocket
      ? [ecsHash('rocket__props'), 0x2c8f7a75]
      : [
          ecsHash('unit_storage__tank'),
          ecsHash(
            options.air ? 'FlightModelWrapStorageComponent' : 'HeavyVehicleModelStorageComponent',
          ),
        ],
    [ecsHash('unknown'), options.unknown ? 0xdeadbeef : ecsHash('bool')],
    [ecsHash('uid'), ecsHash('int')],
  ];
  const templateId = options.templateId ?? 0;
  const w = new Writer().raw(leb(templateId));
  if (options.template !== false) {
    w.raw(str(options.rocket ? 'rocket' : 'test_unit')).raw(u16(3));
    definitions.forEach(([name, type], i) =>
      w
        .raw(leb(templateId * 3 + i))
        .raw(i32(name | 0))
        .raw(i32(type | 0)),
    );
  }
  // Object key definitions deliberately leave the component count unaligned.
  w.raw(Buffer.from('unused\0'))
    .n(0, 10)
    .raw(Buffer.from([0, 3]));
  while (w.bits.length % 8) w.n(0, 1);
  w.raw(Buffer.from([0]))
    .raw(leb(storage.length * 8))
    .raw(storage)
    .raw(Buffer.from([0]))
    .n(1, 1)
    .raw(Buffer.from([0]))
    .raw(i32(options.uid));
  const block = w.bytes(),
    body = Buffer.concat([
      Buffer.from([0]),
      encodedEntity(options.entity ?? 100, options.generation),
      leb(block.length),
      block,
    ]);
  if (!options.compressed) return Buffer.concat([Buffer.from([36]), body]);
  const tail: number[] = [];
  for (let n = body.length - 15; ; n -= 255) {
    tail.push(Math.min(n, 255));
    if (n < 255) break;
  }
  return Buffer.concat([Buffer.from([37, 0xf0, ...tail]), body]);
}
function destroyed(entity: number, generation = 0) {
  return Buffer.concat([Buffer.from([38, 0]), encodedEntity(entity, generation)]);
}
test('construction resolves a victim that never fired, including compressed data and unaligned bools', async () => {
  const parser = new TimelinePackets();
  await parser.part(
    replay(
      Buffer.concat([
        packet(identity(15), 0),
        packet(construction({ uid: 158, compressed: true }), 1000, 6),
        packet(kill(15, 2206, 2212), 182169),
        packet(kill(15, 2206, 2212), 182170),
      ]),
    ),
    id,
  );
  assert.equal(parser.events[0].targetVehicle, 'ussr_t_80bvm');
  assert.equal(parser.events[0].targetSlot, 29);
  assert.equal(parser.events.filter((e) => e.kind === 'kill')[1].targetVehicle, 'ussr_t_80bvm');
});

test('victim PID records deaths without construction, deduplicates messages and excludes weapon interception', async () => {
  const parser = new TimelinePackets();
  await parser.part(
    replay(
      Buffer.concat([
        packet(identity(15), 0),
        packet(kill(16, 100, 101, undefined, 15), 60000),
        packet(kill(16, 100, 101, undefined, 15), 60000),
        packet(kill(16, 100, 101, 'us_aim_120a', 15), 70000),
        packet(kill(-1, 102, undefined, undefined, 15), 80000),
        packet(kill(16, 103, 104, undefined, -1), 90000),
      ]),
    ),
    id,
  );
  const deaths = parser.events.filter((e) => e.kind === 'death');
  assert.deepEqual(
    deaths.map((e) => [e.slot, e.timeMs]),
    [
      [15, 60000],
      [15, 80000],
    ],
  );
  assert.equal(deaths[0].attackerSlot, 16);
  assert.equal(deaths[0].attackerVehicle, 'jp_type_10');
  assert.equal(deaths[0].vehicle, undefined);
  assert.equal(deaths[1].attackerSlot, undefined);
});

test('explicit victim PID cannot inherit a model belonging to a different player', async () => {
  const parser = new TimelinePackets();
  await parser.part(
    replay(
      Buffer.concat([
        packet(construction({ uid: 158 }), 1000, 6),
        packet(kill(15, 2206, 2212, undefined, 30), 2000),
      ]),
    ),
    id,
  );
  assert.equal(parser.events[0].targetSlot, 30);
  assert.equal(parser.events[0].targetVehicle, undefined);
  assert.equal(parser.events[1].kind, 'death');
  assert.equal(parser.events[1].slot, 30);
  assert.equal(parser.events[1].vehicle, undefined);
});
test('construction tracks generations and UID reuse without relabeling earlier events', () => {
  const entities = new TimelineEntities();
  entities.packet(construction({ uid: 72, entity: 100 }));
  const earlier = entities.get(2120);
  entities.packet(
    construction({
      uid: 72,
      entity: 100,
      generation: 2,
      template: false,
      model: 'ussr_t_90m_2020',
      slot: 25,
    }),
  );
  entities.packet(destroyed(100));
  assert.equal(earlier?.vehicle, 'ussr_t_80bvm');
  assert.equal(entities.get(2120)?.vehicle, 'ussr_t_90m_2020');
  assert.equal(entities.get(2120)?.entity, 2 * 4194304 + 100);
  entities.packet(destroyed(100, 2));
  assert.equal(entities.get(2120), undefined);
});
test('missile sync joins by entity generation and ignores rockets without a guided launch', () => {
  const flights = new MissileTracks();
  flights.launch(2 * 4194304 + 100, 0, 0, 0, 0);
  flights.launch(4194304 + 105, 7, 0, 10, 0);
  const sync = new Writer().raw(Buffer.from([4]));
  for (const [index, generation, x] of [[100, 1, 99], [100, 2, 34], [105, 1, 50], [112, 1, 77]]) {
    const pos = Buffer.alloc(12);
    pos.writeFloatLE(x);
    pos.writeFloatLE(-100, 8);
    sync.n(0, 1).n(1, 1).raw(i32(index * 1024 + generation)).n(1, 1).raw(pos);
  }
  const body = Buffer.concat([leb(sync.bits.length), sync.bytes()]);
  flights.read(1000, body);
  flights.destroy(2 * 4194304 + 100);
  flights.read(2000, body);
  assert.deepEqual(flights.tracks.map(m => [m.slot, m.points]), [
    [0, [0, 0, 0, 10, 34, -100]],
    [7, [0, 10, 0, 10, 50, -100, 20, 50, -100]],
  ]);
});
test('unsupported construction values never scan ahead and invent target associations', () => {
  const entities = new TimelineEntities();
  entities.packet(construction({ uid: 158, unknown: true }));
  assert.equal(entities.get(2206), undefined);
  entities.packet(construction({ uid: 159, template: false }));
  assert.equal(entities.get(2207), undefined);
});
test('only unread constructions that could bind a vehicle are unresolved', () => {
  const entities = new TimelineEntities();
  // Rocket-like template: no storage component, so it can never bind a unit to a vehicle.
  entities.packet(construction({ uid: 157, rocket: true }));
  entities.packet(construction({ uid: 157, rocket: true, template: false }));
  assert.equal(entities.skipped, 2);
  assert.equal(entities.unresolved, 0);
  entities.packet(construction({ uid: 158, templateId: 1 }));
  assert.equal(entities.get(2206)?.vehicle, 'ussr_t_80bvm');
  assert.equal(entities.unresolved, 0);
  // A vehicle template with an unreadable value may have carried a model.
  entities.packet(construction({ uid: 159, templateId: 2, unknown: true }));
  assert.equal(entities.skipped, 3);
  assert.equal(entities.unresolved, 1);
  // So may a construction whose template definition never arrived, or a truncated packet.
  entities.packet(construction({ uid: 160, templateId: 7, template: false }));
  assert.equal(entities.skipped, 3);
  assert.equal(entities.unresolved, 2);
  assert.throws(() => entities.packet(construction({ uid: 161, templateId: 1 }).subarray(0, 6)));
  assert.equal(entities.unresolved, 3);
});
test('skipped non-vehicle constructions keep the vehicle statistics complete', async () => {
  for (const unreadableVehicle of [false, true]) {
    const base = `https://wt-game-replays.warthunder.com/${hex}/`;
    const body = replay(
      Buffer.concat([
        packet(identity(15), 0),
        packet(construction({ uid: 157, rocket: true }), 900, 6),
        packet(construction({ uid: 158, templateId: 1, unknown: unreadableVehicle }), 1000, 6),
        packet(kill(15, 2206, 2212), 182169),
      ]),
    );
    const fetcher = (async (input) =>
      String(input).endsWith('.wrpl')
        ? new Response(body)
        : Response.json({
            replay: {
              sessionId: id,
              sessionIdHex: hex,
              players: { a: [{ userId: uid, name: 'popPower' }] },
            },
            replay_parts: [base + '0001.wrpl'],
          })) as typeof fetch;
    const result = await readBattleTimeline(
      id,
      'popPower',
      fetcher,
      {},
      new AbortController().signal,
      parseOfficialJson,
    );
    assert.equal(result.status, 'available');
    assert.equal(
      result.events[0].targetVehicle?.id,
      unreadableVehicle ? undefined : 'ussr_t_80bvm',
    );
    assert.equal(result.vehicleStats?.complete, !unreadableVehicle);
    const sorties = await readBattleSorties(
      id,
      uid,
      [new URL(base + '0001.wrpl')],
      fetcher,
      new AbortController().signal,
    );
    assert.equal(sorties.sortieVehiclesComplete, !unreadableVehicle);
    assert.equal(sorties.vehicleStats?.complete, !unreadableVehicle);
  }
});
test('aircraft storage resolves models; LZ4 overlap is valid and malformed offsets and overflow fail', () => {
  const entities = new TimelineEntities();
  entities.packet(construction({ uid: 158, model: 'us_f_16c_block_50', air: true }));
  assert.equal(entities.get(2206)?.vehicle, 'us_f_16c_block_50');
  assert.equal(
    Buffer.from(inflateLz4(Buffer.from([0x32, 97, 98, 99, 3, 0]))).toString(),
    'abcabcabc',
  );
  for (const bytes of [[0, 0, 0], [0xf0], [0x10], [0x1f, 97, 1, 0, 255, 255, 255, 0]])
    assert.throws(() => inflateLz4(Buffer.from(bytes)));
});
test('initial metadata is downloaded before event streams without cookies; missing bootstrap remains optional', async () => {
  for (const missing of [false, true]) {
    const calls: { url: string; init?: RequestInit }[] = [];
    const base = `https://wt-game-replays.warthunder.com/${hex}/`;
    const fetcher = (async (input, init) => {
      const url = String(input);
      calls.push({ url, init });
      if (!url.endsWith('.wrpl'))
        return Response.json({
          replay: {
            sessionId: id,
            sessionIdHex: hex,
            players: { a: [{ userId: uid, name: 'popPower' }] },
          },
          replay_parts: [base + '0001.wrpl', base + '0000.wrpl'],
        });
      if (url.endsWith('0000.wrpl'))
        return missing
          ? new Response(null, { status: 404 })
          : new Response(replay(packet(construction({ uid: 158 }), 1000, 6)));
      return new Response(
        replay(Buffer.concat([packet(identity(15), 0), packet(kill(15, 2206), 182169)])),
      );
    }) as typeof fetch;
    const result = await readBattleTimeline(
      id,
      'popPower',
      fetcher,
      { Cookie: 'private=secret' },
      new AbortController().signal,
      parseOfficialJson,
    );
    assert.equal(result.status, 'available');
    assert.equal(result.scannedParts, 1);
    assert.equal(result.totalParts, 1);
    assert.equal(result.events[0].targetVehicle?.id, missing ? undefined : 'ussr_t_80bvm');
    // Parts come from the CDN first (the origin only redirects there); a missing bootstrap is
    // asked of the origin too before being skipped.
    const cdn = `https://wt-replays-cdnnow.cdn.gaijin.net/${hex}/`;
    assert.equal(calls[1].url, cdn + '0000.wrpl');
    assert.deepEqual(
      calls.slice(1).map((c) => c.url).sort(),
      (missing ? [cdn + '0000.wrpl', base + '0000.wrpl', cdn + '0001.wrpl'] : [cdn + '0000.wrpl', cdn + '0001.wrpl']).sort(),
    );
    assert(calls.slice(1).every((c) => !new Headers(c.init?.headers).has('Cookie')));
  }
});
test('intercepted weapons cannot erase a live vehicle with the same low reference bits', async () => {
  const parser = new TimelinePackets();
  await parser.part(
    replay(
      Buffer.concat([
        packet(identity(15), 0),
        packet(construction({ uid: 158 }), 1000, 6),
        packet(kill(15, 2206, 2212, 'us_aim_120a'), 2000),
        packet(kill(15, 2206, 2212), 3000),
      ]),
    ),
    id,
  );
  assert.equal(parser.events[0].targetVehicle, undefined);
  assert.equal(parser.events[0].targetWeapon, 'us_aim_120a');
  assert.equal(parser.events[1].targetVehicle, 'ussr_t_80bvm');
});

test('sorties retain actual constructions without kills, deduplicate vehicles and exclude other owners', async () => {
  const base = `https://wt-game-replays.warthunder.com/${hex}/`;
  const parts = [new URL(base + '0001.wrpl'), new URL(base + '0003.wrpl')];
  const bodies = [
    replay(
      Buffer.concat([
        packet(identity(15), 0),
        packet(construction({ uid: 158, slot: 15, model: 'av_8a', air: true }), 1000, 6),
        packet(construction({ uid: 159, slot: 29, model: 'f-5c', template: false }), 1100, 6),
      ]),
    ),
    replay(
      Buffer.concat([
        packet(construction({ uid: 160, slot: 15, model: 'av_8a', template: false }), 10000, 6),
        packet(construction({ uid: 161, slot: 15, model: 'f-5c', template: false }), 20000, 6),
      ]),
    ),
  ];
  const calls: RequestInit[] = [];
  const fetcher = (async (input, init) => {
    calls.push(init!);
    return new Response(bodies[String(input).endsWith('/0001.wrpl') ? 0 : 1]);
  }) as typeof fetch;
  const result = await readBattleSorties(id, uid, parts, fetcher, new AbortController().signal);
  assert.deepEqual(
    result.sortieVehicles.map((v) => v.id),
    ['av_8a', 'f-5c'],
  );
  assert.equal(result.sortieVehicles[0].name, 'AV-8A');
  assert.equal(result.sortieVehiclesComplete, true);
  assert.ok(
    calls.every((init) => !new Headers(init.headers).has('Cookie') && init.credentials === 'omit'),
  );
  assert.deepEqual(
    (await readBattleSorties(id, '999', parts, fetcher, new AbortController().signal))
      .sortieVehicles,
    [],
  );
});

test('all sorties name every vehicle each player spawned in any packet part', async () => {
  const base = `https://wt-game-replays.warthunder.com/${hex}/`;
  const parts = [new URL(base + '0001.wrpl'), new URL(base + '0003.wrpl')];
  const first = replay(
    Buffer.concat([
      packet(identity(15), 0),
      packet(identity(16, '206671515'), 0),
      packet(construction({ uid: 158, slot: 15, model: 'av_8a', air: true }), 1000, 6),
      packet(construction({ uid: 159, slot: 16, model: 'f-5c', template: false }), 1100, 6),
      packet(construction({ uid: 160, slot: 15, model: 'f-5c', template: false }), 1200, 6),
    ]),
  );
  const later = replay(packet(construction({ uid: 161, slot: 16, model: 'av_8a', template: false }), 20000, 6));
  const requested: string[] = [];
  const fetcher = (async (input) => {
    requested.push(String(input).slice(-9));
    return new Response(String(input).endsWith('/0001.wrpl') ? first : later);
  }) as typeof fetch;
  assert.deepEqual(await readAllSorties(id, parts, fetcher, new AbortController().signal), {
    [uid]: ['av_8a', 'f-5c'],
    // Spawned again later in the battle: counted from the later part too.
    '206671515': ['f-5c', 'av_8a'],
  });
  assert.deepEqual(requested, ['0001.wrpl', '0003.wrpl']);
  const missing = (async () => new Response('', { status: 404 })) as typeof fetch;
  assert.equal(await readAllSorties(id, parts, missing, new AbortController().signal), null);
});

test('sorties preserve partial confirmed vehicles on missing parts and stop early only after confirmed single sortie', async () => {
  const base = `https://wt-game-replays.warthunder.com/${hex}/`;
  const parts = [new URL(base + '0001.wrpl'), new URL(base + '0003.wrpl')];
  const bytes = replay(
    Buffer.concat([
      packet(identity(15), 0),
      packet(construction({ uid: 158, slot: 15, model: 'av_8a', air: true }), 1000, 6),
    ]),
  );
  let calls = 0;
  const fetcher = (async (input) => {
    calls++;
    return String(input).endsWith('/0001.wrpl')
      ? new Response(bytes)
      : new Response(null, { status: 404 });
  }) as typeof fetch;
  const partial = await readBattleSorties(id, uid, parts, fetcher, new AbortController().signal);
  assert.equal(partial.sortieVehiclesComplete, false);
  assert.deepEqual(
    partial.sortieVehicles.map((v) => v.id),
    ['av_8a'],
  );
  calls = 0;
  const single = await readBattleSorties(
    id,
    uid,
    parts,
    fetcher,
    new AbortController().signal,
    'av_8a',
  );
  assert.equal(single.sortieVehiclesComplete, true);
  assert.equal(calls, 1);
  calls = 0;
  const unmatched = await readBattleSorties(
    id,
    uid,
    parts,
    fetcher,
    new AbortController().signal,
    'f-5c',
  );
  assert.equal(unmatched.sortieVehiclesComplete, false);
  assert.equal(calls, 2);
});

test('sorties reject foreign redirects, nonsequential parts and mismatched replay identities', async () => {
  const base = `https://wt-game-replays.warthunder.com/${hex}/`;
  const part = new URL(base + '0001.wrpl');
  let calls = 0;
  const redirected = (async () => {
    calls++;
    return new Response(null, {
      status: 302,
      headers: { Location: 'https://evil.test/' + hex + '/0001.wrpl' },
    });
  }) as typeof fetch;
  assert.deepEqual(
    (await readBattleSorties(id, uid, [part], redirected, new AbortController().signal))
      .sortieVehicles,
    [],
  );
  assert.equal(calls, 1);
  calls = 0;
  await readBattleSorties(
    id,
    uid,
    [new URL(base + '0003.wrpl')],
    redirected,
    new AbortController().signal,
  );
  assert.equal(calls, 0);
  const wrong = (async () => new Response(replay(packet(identity(15), 0), '123'))) as typeof fetch;
  const result = await readBattleSorties(id, uid, [part], wrong, new AbortController().signal);
  assert.deepEqual(result.sortieVehicles, []);
  assert.equal(result.sortieVehiclesComplete, false);
});

test('arcade losses reuse a live model, while actual ECS destruction clears its owner', async () => {
  const parser = new TimelinePackets();
  await parser.part(
    replay(
      Buffer.concat([
        packet(construction({ uid: 158 }), 1000, 6),
        packet(kill(15, 2206, 2212, undefined, -1), 2000),
        packet(kill(15, 2206, 2212, undefined, -1), 3000),
        packet(destroyed(100), 3500, 6),
        packet(kill(15, 2206, 2212, undefined, -1), 4000),
      ]),
    ),
    id,
  );
  const deaths = parser.events.filter((e) => e.kind === 'death');
  assert.deepEqual(
    deaths.map((e) => [e.slot, e.timeMs]),
    [
      [29, 2000],
      [29, 3000],
    ],
  );
  assert.equal(deaths[1].vehicle, 'ussr_t_80bvm');
  assert.equal(parser.events.filter((e) => e.kind === 'kill')[2].targetVehicle, undefined);
});

test('replay parts download several at a time and are still parsed in order', async () => {
  const { files } = fixture();
  let inFlight = 0,
    most = 0;
  const parts = ['0001', '0003', '0005', '0007', '0009'];
  const fetcher = (async (input) => {
    const url = String(input);
    if (url.endsWith('/api/replay/' + id))
      return Response.json({
        replay: { sessionId: id, sessionIdHex: hex, players: { a: [{ userId: uid, name: 'popPower' }] } },
        replay_parts: parts.map((p) => `https://wt-game-replays.warthunder.com/${hex}/${p}.wrpl`),
      });
    if (url.endsWith('.wrpl')) {
      inFlight++;
      most = Math.max(most, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 20));
      inFlight--;
      return new Response(files[0]);
    }
    return new Response('authorized');
  }) as typeof fetch;
  const timeline = await readBattleTimeline(id, 'popPower', fetcher, {}, new AbortController().signal, parseOfficialJson);
  assert.equal(timeline.scannedParts, parts.length);
  assert.equal(timeline.totalParts, parts.length);
  assert.ok(most > 1, `at most ${most} download at a time`);
  assert.ok(most <= 4);
});


test('verified new WRPL version preserves identities/events and unknown versions remain closed', async () => {
  const stream = Buffer.concat([packet(identity(15), 0), packet(kill(15, 10), 182169)]);
  for (const version of [0x18c0b, 0x18c1c, 0x18c2d]) {
    const parser = new TimelinePackets();
    await parser.part(replay(stream, id, version), id);
    assert.equal(parser.players.get(15)?.userId, uid);
    assert.deepEqual(parser.events.map(e => [e.kind, e.timeMs]), [['kill', 182169]]);
    assert.equal(parser.skipped, 0); assert.equal(parser.unresolvedConstructions, 0);
  }
  await assert.rejects(new TimelinePackets().part(replay(stream, id, 0x18c3e), id), /UNSUPPORTED/);
});

test('new WRPL all-sorties rejects partial vehicle mappings but permits unrelated skipped templates', async () => {
  const part = new URL(`https://wt-game-replays.warthunder.com/${hex}/0001.wrpl`);
  for (const version of [0x18c1c, 0x18c2d]) {
    for (const unreadableVehicle of [false, true]) {
      const body = replay(Buffer.concat([
        packet(identity(15), 0),
        packet(construction({ uid: 158, slot: 15, model: 'av_8a', air: true }), 1000, 6),
        packet(construction({ uid: 157, templateId: 1, rocket: true }), 1100, 6),
        ...(unreadableVehicle ? [packet(construction({ uid: 159, templateId: 2, unknown: true }), 1200, 6)] : []),
      ]), id, version);
      const parser = new TimelinePackets();
      await parser.part(body, id);
      assert.ok(parser.sortieVehicles.get(15)?.has('av_8a'), 'a confirmed partial mapping exists');
      assert.equal(parser.skipped, 0);
      assert.equal(parser.unresolvedConstructions > 0, unreadableVehicle);
      const fetcher = (async (input) => {
        assert.equal(String(input), part.href, 'fixture-only fetch');
        return new Response(body);
      }) as typeof fetch;
      const result = await readAllSorties(id, [part], fetcher, new AbortController().signal);
      if (version === 0x18c2d && unreadableVehicle) assert.equal(result, null);
      else assert.deepEqual(result, { [uid]: ['av_8a'] });
    }
  }
});
