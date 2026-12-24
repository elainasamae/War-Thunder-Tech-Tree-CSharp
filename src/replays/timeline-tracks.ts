// Ground vehicle positions from server replays: GeneralObject tank sync messages (0xf073 / 0xf074).
// Layout follows WrplReplayParser (BSD-3-Clause) PositionSync.cpp GMSync / ParseVehicleInfo, and the
// Dagor net delta compression it uses (DeltaComp{historyBits 5, indexBits 13}, rle0ki, xor diff).
// Only what is needed to reach each unit's position, and to step over the rest of its record, is read.

export const TANK_SYNC_MESSAGES = new Set([0xf073, 0xf074]);

/** Dagor BitStream reader: bits MSB first within a byte, multi-byte values little endian. */
class Stream {
  at = 0;
  constructor(
    readonly data: Uint8Array,
    readonly size = data.length * 8,
  ) {}
  private need(bits: number) {
    if (bits < 0 || this.at + bits > this.size) throw Error('INVALID_TRACK');
  }
  bit() {
    this.need(1);
    const value = (this.data[this.at >> 3] >> (7 - (this.at & 7))) & 1;
    this.at++;
    return value === 1;
  }
  /** ReadBits(n < 8): the value right aligned in one byte. */
  small(bits: number) {
    this.need(bits);
    let value = 0;
    for (let i = 0; i < bits; i++) value = value * 2 + (this.bit() ? 1 : 0);
    return value;
  }
  byte() {
    return this.small(8);
  }
  /** ReadBits(n) into a little-endian integer: whole bytes first, then the remainder right aligned. */
  bitsLE(bits: number) {
    let value = 0,
      shift = 0;
    for (; bits >= 8; bits -= 8, shift += 8) value += this.byte() * 2 ** shift;
    if (bits) value += this.small(bits) * 2 ** shift;
    return value;
  }
  u16() {
    return this.bitsLE(16);
  }
  u32() {
    return this.bitsLE(32);
  }
  i16() {
    const v = this.u16();
    return v >= 0x8000 ? v - 0x10000 : v;
  }
  f32() {
    const v = this.u32();
    const view = new DataView(new ArrayBuffer(4));
    view.setUint32(0, v, true);
    return view.getFloat32(0, true);
  }
  skip(bits: number) {
    this.need(bits);
    this.at += bits;
  }
  /** ReadCompressed: 7-bit groups, high bit set while more follow. */
  compressed(maxBytes = 5) {
    let value = 0;
    for (let i = 0; i < maxBytes; i++) {
      const b = this.byte();
      value += (b & 127) * 2 ** (7 * i);
      if (!(b & 128)) return value;
    }
    return value;
  }
  align() {
    if (this.at & 7) this.at += 8 - (this.at & 7);
  }
  /** Aligned byte slice from the read position. */
  slice(bytes: number) {
    this.align();
    this.need(bytes * 8);
    const out = this.data.subarray(this.at >> 3, (this.at >> 3) + bytes);
    this.at += bytes * 8;
    return out;
  }
  /** Read(BitStream&): compressed bit count, align, the bytes. */
  nested() {
    const bits = this.compressed();
    this.align();
    const bytes = Math.ceil(bits / 8);
    return new Stream(this.slice(bytes), bits);
  }
}

/** rle0ki: 2-bit units; codes compress runs of zero units (the xor diff of two states). */
export function rle0kiDecompress(src: Uint8Array) {
  if (!src.length) return new Uint8Array(0);
  const limit = src.length - 1,
    parity = src[limit];
  if (parity !== 111 && parity !== 222) return new Uint8Array(0);
  const out = new Uint8Array(src.length * 40 + 8);
  let dst = 0,
    offset = 0,
    code = -1,
    special = -1;
  for (let i = 0; i < limit; i++) {
    const kLimit = i !== limit - 1 || parity === 222 ? 2 : 1;
    for (let k = 0; k < kLimit; k++) {
      const val = [(src[i] >> (k * 4)) & 3, (src[i] >> (2 + k * 4)) & 3];
      let num = 0;
      if (code !== 4) code = val[0];
      switch (code) {
        case 0: // ZR0: 3–6 zero units
          num = val[1] + 3;
          val[0] = val[1] = 0;
          break;
        case 3: // ZR1: 7–10 zero units
          num = val[1] + 7;
          val[0] = val[1] = 0;
          break;
        case 1: // KI6: three literal units, the first in this nibble
          code = 4;
          special = val[1];
          num = 1;
          val[0] = val[1];
          break;
        case 2: // KI2: one literal unit
          num = 1;
          val[0] = val[1];
          break;
        case 4: // the KI6 continuation nibble
          code = -1;
          num = 2;
          if (special === 0 && val[0] === 0 && val[1] === 0) num = 39;
          break;
      }
      for (let n = 0; n < num; n++) {
        if (dst >= out.length) throw Error('INVALID_TRACK');
        out[dst] |= val[n & 1] << (offset * 2);
        if (++offset === 4) {
          offset = 0;
          dst++;
        }
      }
    }
  }
  return out.subarray(0, dst + (offset ? 1 : 0));
}

const HISTORY = 32,
  INDEX_BITS = 13;
type History = { base: (Uint8Array | undefined)[]; current: number };
const idxLess = (a: number, b: number) => ((b - a) & ((1 << INDEX_BITS) - 1)) < 1 << (INDEX_BITS - 1);

/** DeltaComp::readDelta; returns the unit's current state, or undefined when its base is missing. */
function readDelta(s: Stream, history: History) {
  const full = s.bit();
  const delta = s.bitsLE(5);
  const next = s.bitsLE(INDEX_BITS);
  const size = s.compressed(3);
  const payload = s.slice(size);
  // Packet numbers are 13-bit, but the engine compares them as unsigned 32-bit values.
  const baseNo = (next - delta) >>> 0;
  let state: Uint8Array;
  if (full) state = payload.slice();
  else {
    const base = history.base[baseNo & (HISTORY - 1)];
    const valid = (history.current - baseNo) >>> 0 < HISTORY && base?.length;
    if (!valid || !base) return undefined;
    const diff = rle0kiDecompress(payload);
    state = new Uint8Array(Math.max(base.length, diff.length));
    for (let i = 0; i < state.length; i++)
      state[i] = i < base.length && i < diff.length ? base[i] ^ diff[i] : i < diff.length ? diff[i] : base[i];
    state = state.subarray(0, diff.length);
  }
  let inOrder = idxLess(history.current, next);
  if (!inOrder && idxLess(next + HISTORY - 1, history.current)) {
    if (!full) return undefined;
    inOrder = true;
  }
  if (inOrder) {
    // Entries ejected from the ring between the old and the new packet number are cleared; the
    // counter runs unmasked, so a wrapped number clears the whole ring (as the engine does).
    let counter = history.current,
      iterations = 0;
    while (counter++ !== next && iterations++ < HISTORY) history.base[counter & (HISTORY - 1)] = undefined;
    history.current = next;
  }
  history.base[next & (HISTORY - 1)] = state;
  return state;
}

const ANGLE = Math.PI / 32767;
const signed16 = (v: number) => (v >= 0x8000 ? v - 0x10000 : v);

/**
 * ParseVehicleInfo: the unit position (x east, z north, metres) and, when `aim` is set and the
 * hull orientation is packed (the usual case), the hull heading and the main turret's gun bearing
 * (radians, counter-clockwise from east). Checked against replays: the heading matches the
 * velocity direction and, at hits, the gun bearing points at the victim.
 */
function vehicleState(data: Uint8Array, wide: boolean, turrets: number, aim: boolean) {
  const s = new Stream(data);
  s.byte();
  if (!s.bit()) return undefined;
  let yaw: number | undefined;
  if (wide) {
    s.skip(128);
    if (s.bit()) s.skip(21 * 32);
  } else {
    yaw = s.i16();
    s.skip(32);
  }
  s.bit();
  let x: number, z: number;
  const fullPosition = s.bit();
  if (fullPosition) {
    x = s.f32();
    s.f32();
    z = s.f32();
  } else {
    const a = s.u32(),
      b = s.u32();
    const clamp = (v: number) => Math.min(1, Math.max(-1, v));
    x = clamp((a >>> 10) * 4.7683727e-7 - 1) * 36000;
    z = clamp((b & 0x3fffff) * 4.7683727e-7 - 1) * 36000;
  }
  if (!aim || yaw === undefined || turrets < 1 || turrets > 16) return { x, z };
  const heading = -yaw * ANGLE;
  // Velocity, angular velocity, an optional 4-byte block and one byte. The current layout then has
  // a fixed 29-bit block before the main weapon's aim bearing (from the hull); the turret-state
  // layout older parsers describe no longer applies. Found and checked against 2026-12 replays
  // (versions 101421 and 101431): at hits the bearing points at the victim (median error 1–2°),
  // and it changes smoothly between the ~40 ms states. Only this layout (packed position, block
  // present), which every ground record of those replays had, is read.
  s.skip(48 + 24);
  const block = s.bit();
  if (fullPosition || !block) return { x, z, heading };
  s.skip(32 + 8 + 29);
  const turret = signed16(s.u16()) * ANGLE;
  return { x, z, heading, gun: heading - turret };
}

export type TankPosition = {
  uid: number;
  x: number;
  z: number;
  /** Only with aim: hull heading and gun bearing (radians from east, counter-clockwise). */
  heading?: number;
  gun?: number;
  /** Only with aim: rounds left for the main weapon, when the server sent them. */
  ammo?: number;
};

/** Tank sync stream state: delta histories per unit live for the whole replay. */
export class TankSync {
  private histories = new Map<number, History>();
  failed = 0;
  /** Also read the hull heading, gun bearing and main weapon ammunition. */
  constructor(readonly aim = false) {}
  /** A tank sync message body (the bytes after the 4-byte object/message header). */
  read(body: Uint8Array): TankPosition[] {
    const out: TankPosition[] = [];
    try {
      const s = new Stream(body).nested();
      let uid = s.u16();
      const upper = s.u16();
      s.f32();
      s.u16();
      if (upper - uid > 2048) throw Error('INVALID_TRACK');
      for (; uid < upper; uid++) {
        if (!s.bit()) continue;
        s.bit();
        if (s.bit()) s.small(4);
        const val2 = s.bit(),
          val3 = s.bit();
        if (val2 && val3) continue;
        s.bit();
        const wide = s.bit();
        const turrets = s.byte();
        const compressed = s.bit();
        if (!compressed) throw Error('INVALID_TRACK'); // uncompressed state is not expected in replays
        let history = this.histories.get(uid);
        if (!history) this.histories.set(uid, (history = { base: Array(HISTORY), current: 0 }));
        const state = readDelta(s, history);
        let found: TankPosition | undefined;
        if (state) {
          let position: ReturnType<typeof vehicleState>;
          try {
            position = vehicleState(state, wide, turrets, this.aim);
          } catch {
            // A state shorter than the aim fields still has its position.
            position = this.aim ? vehicleState(state, wide, turrets, false) : undefined;
          }
          if (position && Number.isFinite(position.x) && Number.isFinite(position.z))
            out.push((found = { uid, ...position }));
        }
        if (s.bit()) s.skip(128);
        // Weapon states: kind, last shot and ready times, then rounds left per ammunition type.
        if (s.bit() && turrets > 0)
          for (let t = 0; t < turrets; t++)
            if (s.bit()) {
              s.skip(8 + 64);
              const types = s.byte();
              let rounds = 0;
              for (let i = 0; i < types; i++) rounds += s.u16();
              if (t === 0 && found && this.aim) found.ammo = rounds;
            }
        if (s.bit() && s.bit()) s.skip(s.u32());
        s.align();
      }
    } catch {
      this.failed++;
    }
    return out;
  }
}

/** SensorsControlStates (radar and similar) in aircraft sync. */
function skipSensor(s: Stream) {
  const on = s.bit();
  const kind = s.byte() >> 4;
  if (kind === 1) {
    if (!s.bit()) return;
    const packed = s.i16();
    s.skip(32 + 48);
    if (packed < 0) s.skip(8);
    if (s.bit()) s.skip(8);
  } else if (kind === 2) {
    if (!on) return;
    s.skip(1 + 16 + 96 + 96 + 32);
  } else if (kind === 4) {
    if (s.bit()) s.skip(96);
  } else throw Error('AIR_SENSOR_KIND'); // layout unknown: stop reading this packet
  if (s.bit()) {
    s.skip(s.small(6) * 32);
    s.skip(6);
  }
}

/** TargetDesignationControlState in aircraft sync. */
function skipTarget(s: Stream) {
  s.skip(16);
  if (s.bit()) s.skip(96);
  if (s.bit()) s.skip(96 + 48);
  else s.skip(96 + 96);
  s.skip(32 + 2);
  if (s.bit()) s.skip(8);
  s.skip(1);
  const v14 = s.bit();
  s.skip(1);
  if (v14) s.skip(8);
  if (s.bit()) s.skip(32);
}

/**
 * Aircraft and helicopter positions: replay packets of type 2, read like WrplReplayParser's FMSync.
 * Each unit's record starts with its state and world position; the rest of the record (engines,
 * sensors, countermeasures, target designation) is stepped over where its layout is known. A
 * record that cannot be stepped over ends the packet, keeping the units read before it.
 */
export class AirSync {
  failed = 0;
  read(body: Uint8Array): (TankPosition & { y: number })[] {
    const out: (TankPosition & { y: number })[] = [];
    const s = new Stream(body);
    let uid = 0;
    try {
      for (let guard = 0; guard < 2048; guard++) {
        if (s.bit()) uid = s.compressed(3) & 0x7ff;
        else uid = (uid + 1) & 0xffff;
        if (uid === 0x7ff) break;
        if (s.bit()) continue; // nothing for this unit
        const a = s.bit(),
          b = s.bit();
        if (a && b) continue;
        s.bit();
        s.u32();
        s.bit();
        if (s.bit()) {
          s.skip(3);
          s.skip(s.small(4));
        }
        const zigzag = () => {
          const v = s.compressed();
          return v & 1 ? -((v + 1) / 2) : v / 2;
        };
        const weapons = zigzag();
        if (weapons < 0 || weapons > 64) throw Error('INVALID_TRACK');
        for (let i = 0; i < weapons; i++) {
          zigzag();
          const extra = zigzag();
          if (extra > 64) throw Error('INVALID_TRACK');
          for (let k = 0; k < extra; k++) zigzag();
        }
        const x = s.f32(),
          y = s.f32(),
          z = s.f32();
        if (Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) < 200000 && Math.abs(z) < 200000)
          out.push({ uid, x, z, y });
        s.u32();
        s.u32();
        s.align();
        s.skip(56);
        const engines = s.byte();
        if (engines > 15) throw Error('INVALID_TRACK');
        for (let i = 0; i < engines; i++) {
          const power = s.bit();
          s.byte();
          if (power) s.skip(16);
          if (s.bit()) s.skip(8);
          s.skip(16);
        }
        const sensors = s.byte();
        if (sensors > 16) throw Error('INVALID_TRACK');
        for (let i = 0; i < sensors; i++) skipSensor(s);
        if (sensors) s.skip(8);
        const counters = s.byte();
        if (counters > 16) throw Error('INVALID_TRACK');
        s.skip(counters * 16);
        if (counters) s.skip(8);
        const targets = s.small(4);
        if (targets > 8) throw Error('INVALID_TRACK');
        for (let i = 0; i < targets; i++) skipTarget(s);
        if (s.bit()) s.skip(32);
        if (s.bit()) s.skip(s.u32());
      }
    } catch (error) {
      if (!/^AIR_/.test((error as Error).message)) this.failed++;
    }
    return out;
  }
}

// ShellsDataServerReplay (0xf11a). Countermeasures and unguided rockets share the
// sync stream, so only a guided launcher construction can open a track.
export type MissileTarget = { slot?: number; name?: string; vehicle?: string };
export type MissileTrack = {
  slot?: number; points: number[]; model?: string; modelEstimated?: boolean; shooter?: string;
  hits?: MissileTarget[]; tracked?: MissileTarget[];
};
export class MissileTracks {
  readonly tracks: MissileTrack[] = [];
  private active = new Map<number, MissileTrack>();
  private byEntity = new Map<number, MissileTrack>();
  private observations = new WeakMap<MissileTrack, { slot: number; since: number; last: number }>();
  private samples = 0;
  onHit?: (track: MissileTrack, time: number, owner: number, target: number) => void;
  onSensor?: (track: MissileTrack, kind: 'radar' | 'optical') => void;
  partial = false;
  identify?: (time: number, x: number, y: number, z: number, owner?: number) => MissileTarget | undefined;

  launch(entity: number, slot: number | undefined, timeMs: number, x: number, z: number, model?: string, shooter?: string) {
    if (this.tracks.length >= 8192) { this.partial = true; return; }
    const track: MissileTrack = { slot, model, shooter, points: [Math.round(timeMs / 100), Math.round(x), Math.round(z)] };
    this.active.set(entity, track);
    this.byEntity.set(entity, track);
    this.tracks.push(track);
    return track;
  }
  destroy(entity: number) {
    this.active.delete(entity);
  }
  hit(entity: number, time: number, owner: number | undefined, target: MissileTarget) {
    const track = this.byEntity.get(entity);
    if (!track || owner === undefined || track.slot !== owner || time < track.points[0] * 100 - 50) return;
    if (!this.active.has(entity) && time - track.points.at(-3)! * 100 > 2000) return;
    const hits = track.hits ??= [];
    if (target.slot !== undefined) this.onHit?.(track, time, owner, target.slot);
    if (hits.length < 16 && !hits.some(t => t.slot === target.slot && t.vehicle === target.vehicle)) hits.push(target);
  }
  private seeker(s: Stream, length: number, time: number, track?: MissileTrack) {
    const end = s.at + length;
    if (end > s.size) throw Error('INVALID_TRACK');
    // These replay layouts carry a recorded target position while the radar is tracking.
    if (track && (length === 277 || length === 283)) this.onSensor?.(track, 'optical');
    const radar = [607, 609, 639, 641].includes(length);
    if (track && radar) this.onSensor?.(track, 'radar');
    if (track && this.identify && radar) {
      s.skip(8);
      const current = length === 609 || length === 641;
      const state = s.small(current ? 4 : 3);
      if ((length === 607 && state === 7) || (length === 609 && state === 15) ||
          (length === 639 && state === 4) || (length === 641 && state === 10)) {
        if (length >= 639) s.skip(32);
        const target = this.identify(time, s.f32(), s.f32(), s.f32(), track.slot);
        if (target?.slot !== undefined) {
          const last = this.observations.get(track);
          if (!last || last.slot !== target.slot || time - last.last > 1200)
            this.observations.set(track, { slot: target.slot, since: time, last: time });
          else {
            last.last = time;
            if (time - last.since >= 700) {
              const tracked = track.tracked ??= [];
              if (tracked.length < 16 && !tracked.some(t => t.slot === target.slot)) tracked.push(target);
            }
          }
        } else this.observations.delete(track);
      } else this.observations.delete(track);
    }
    s.at = end;
  }
  read(timeMs: number, body: Uint8Array) {
    const s = new Stream(body).nested();
    const count = s.byte();
    for (let i = 0; i < count; i++) {
      const manual = s.bit(), compact = s.bit();
      const ref = s.u32();
      const entity = (ref >>> 10) + (ref & 1023) * 4194304;
      let x: number, z: number;
      if (s.bit()) {
        x = s.f32();
        s.skip(32);
        z = s.f32();
      } else {
        const a = s.u32(), b = s.u32();
        x = ((a >>> 10) * 4.7683727e-7 - 1) * 15000;
        z = ((b & 0x3fffff) * 4.7683727e-7 - 1) * 15000;
      }
      const track = this.active.get(entity), points = track?.points;
      if (points && Math.abs(x) < 200000 && Math.abs(z) < 200000) {
        const tick = Math.round(timeMs / 100);
        if (tick > points[points.length - 3]) {
          if (this.samples >= 400000) { this.partial = true; return; }
          this.samples++;
          points.push(tick, Math.round(x), Math.round(z));
        }
      }
      if (!compact) {
        s.compressed();
        s.skip(96 + 48 + 48);
        if (s.bit()) s.skip(16);
        const flags = s.byte();
        for (let bit = 1; bit <= 8; bit <<= 1) if (flags & bit) s.compressed();
        if (!manual) {
          s.skip(33);
          this.seeker(s, s.u16(), timeMs, track);
        } else if (s.bit()) throw Error('UNSUPPORTED_WEAPON_GUIDANCE');
      }
    }
  }
}

export type TrackPoint = { timeMs: number; x: number; z: number };
/** `air`: the unit flies (aircraft sync); its positions come about once a second. */
export type VehicleTrack = { slot: number; vehicle: string; points: TrackPoint[]; air?: boolean };
/** Flat aim samples [time ms, x, z, gun bearing, main weapon rounds or -1, …]; `ammo` is the last known count. */
export type AimTrack = { slot: number; vehicle: string; samples: number[]; ammo: number };
export type Life = { vehicle: string; startMs: number; endMs: number; died: boolean; points: TrackPoint[]; air?: boolean };

/**
 * One player's lives: each vehicle instance from its first reported position until the next of
 * the player's deaths (its wreck keeps reporting afterwards) or the next vehicle, whichever is first.
 */
export function playerLives(tracks: Iterable<VehicleTrack>, slot: number, deathTimes: number[]): Life[] {
  const own = [...tracks].filter((t) => t.slot === slot && t.points.length).sort((a, b) => a.points[0].timeMs - b.points[0].timeMs);
  const deaths = [...deathTimes].sort((a, b) => a - b);
  const lives: Life[] = [];
  own.forEach((track, i) => {
    const startMs = track.points[0].timeMs;
    const nextStart = own[i + 1]?.points[0].timeMs ?? Infinity;
    const death = deaths.find((t) => t >= startMs && t <= nextStart);
    const endMs = Math.min(death ?? Infinity, nextStart, track.points.at(-1)!.timeMs);
    const points = track.points.filter((p) => p.timeMs <= endMs);
    if (points.length < 2) return;
    lives.push({ vehicle: track.vehicle, startMs, endMs: points.at(-1)!.timeMs, died: death !== undefined, points, ...(track.air ? { air: true } : {}) });
  });
  return lives;
}
