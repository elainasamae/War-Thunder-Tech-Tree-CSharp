import { Bits, wireFields } from './timeline-wire';
import { inflateZstd } from './timeline-packets';

export type BattleOutcome = 'victory' | 'defeat' | 'unknown';

// TeamData reflection type 15, field 3: uint16 tickets. See docs/REPLAYS.md.
export type OutcomeState = {
  tickets: Map<number, number>;
  finished: boolean;
  finishedAtMs?: number;
};
// A fragment contains changes, not necessarily both teams' current tickets.
export function outcomeState(stream: Uint8Array): OutcomeState {
  const tickets = new Map<number, number>();
  let finished = false;
  let timeMs = 0,
    finishedAtMs: number | undefined;
  const b = new Bits(stream);
  let packets = 0;
  while (b.at < stream.length * 8) {
    let size = b.uint(1);
    if (size & 128) size &= 127;
    else if (size & 64) size = size * 256 + b.uint(1) - 0x4000;
    else if (size & 32) size = size * 65536 + b.uint(1) * 256 + b.uint(1) - 0x200000;
    else if (size & 16)
      size = size * 16777216 + b.uint(1) * 65536 + b.uint(1) * 256 + b.uint(1) - 0x10000000;
    else size = b.uint(4);
    if (!size) continue;
    if (size < 2 || size > 1048576 || b.at + size * 8 > stream.length * 8 || ++packets > 200000)
      throw Error('INVALID_RESULTS');
    const packet = new Bits(b.bytes(size * 8));
    let type = packet.uint(2);
    if (!(type & 16)) {
      timeMs = packet.uint(4);
      if (timeMs > 86400000) throw Error('INVALID_RESULTS');
    } else type &= ~16;
    const payload = packet.bytes(size * 8 - packet.at);
    if (type !== 4 || payload.length < 4 || payload[0] !== 2 || payload[1] !== 88) continue;
    const code = payload[2] | (payload[3] << 8);
    if (code === 0xf05d && payload.length === 4) {
      finished = true;
      finishedAtMs = timeMs;
    }
    if (code !== 0xf02d && code !== 0xd136) continue;
    let q = new Bits(payload.subarray(4));
    const compressed = q.uint(1);
    if (compressed === 1) {
      const size = q.leb(),
        expected = q.leb();
      if (size > 8388608 || expected > 33554432) throw Error('INVALID_RESULTS');
      const bytes = inflateZstd(q.bytes(size * 8));
      if (bytes.length !== expected) throw Error('INVALID_RESULTS');
      q = new Bits(bytes);
    } else if (compressed !== 0) throw Error('INVALID_RESULTS');
    const count = q.uint(2);
    if (count > 4096) throw Error('INVALID_RESULTS');
    for (let i = 0; i < count; i++) {
      const length = q.uint(2),
        start = q.at,
        oid = q.uint(2);
      if ((oid & 2047) === 2047 && oid !== 65535) q.leb();
      const message = q.bytes(length * 8 - (q.at - start));
      const id = oid & 2047;
      if (oid >>> 11 !== 15 || (id !== 1 && id !== 2)) continue;
      const value = wireFields(message, true).get(3);
      if (!value) continue;
      if (value.length !== 2) throw Error('INVALID_RESULTS');
      tickets.set(id, new DataView(value.buffer, value.byteOffset, 2).getUint16(0, true));
    }
  }
  return { tickets, finished, finishedAtMs };
}

export function outcomeFromState(
  { tickets, finished, finishedAtMs }: OutcomeState,
  team: number | null,
  timeLimitMs?: number,
): BattleOutcome {
  if (team !== 1 && team !== 2) return 'unknown';
  const own = tickets.get(team),
    other = tickets.get(3 - team);
  if (!finished || own === undefined || other === undefined) return 'unknown';
  // Site display policy: a completed double-zero ending is a defeat for both teams.
  if (own === 0 && other === 0) return 'defeat';
  if (own === 0 && other > 0) return 'defeat';
  if (own > 0 && other === 0) return 'victory';
  // Only the caller's validated standard air-battle deadline permits this rule.
  // A debriefing before the deadline, equal tickets or an unknown rule stays neutral.
  if (
    own > 0 &&
    other > 0 &&
    own !== other &&
    Number.isSafeInteger(timeLimitMs) &&
    timeLimitMs! > 0 &&
    timeLimitMs! <= 86400000 &&
    finishedAtMs !== undefined &&
    finishedAtMs >= timeLimitMs!
  )
    return own > other ? 'victory' : 'defeat';
  return 'unknown';
}

export function battleOutcome(stream: Uint8Array, team: number | null): BattleOutcome {
  if (team !== 1 && team !== 2) return 'unknown';
  return outcomeFromState(outcomeState(stream), team);
}
