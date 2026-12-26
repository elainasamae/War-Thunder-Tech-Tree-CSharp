import { Decompress } from 'fzstd';
import { AirGroundUnits, replayAirfield } from './air-ground-units';

import { Bits, wireFields } from './timeline-wire';
import { TimelineEntities } from './timeline-entities';
import { MissileModels } from './missile-models';
import { AirSync, MissileTracks, type AimTrack, TANK_SYNC_MESSAGES, TankSync, type VehicleTrack } from './timeline-tracks';
export { Bits, wireFields } from './timeline-wire';
// On Node (the self-hosted server) zstd is decompressed natively, several times faster than the
// JavaScript decoder that other runtimes use. getBuiltinModule keeps bundlers from pulling in node:zlib.
const nativeZlib = (
  globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } }
).process?.getBuiltinModule?.('node:zlib') as
  | { zstdDecompressSync?: (data: Uint8Array, options?: { maxOutputLength?: number }) => Uint8Array }
  | undefined;
export function inflateZstd(data: Uint8Array, max = 33554432) {
  if (nativeZlib?.zstdDecompressSync) {
    let output: Uint8Array;
    try {
      output = nativeZlib.zstdDecompressSync(data, { maxOutputLength: max });
    } catch (error) {
      if (error instanceof RangeError || (error as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE')
        throw Error('TIMELINE_TOO_LARGE');
      throw error;
    }
    return new Uint8Array(output.buffer, output.byteOffset, output.byteLength);
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  const decoder = new Decompress((chunk) => {
    size += chunk.length;
    if (size > max) throw Error('TIMELINE_TOO_LARGE');
    chunks.push(chunk.slice());
  });
  for (let i = 0; i < data.length; i += 65536)
    decoder.push(data.subarray(i, i + 65536), i + 65536 >= data.length);
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}
export async function inflateReplay(data: Uint8Array) {
  if (data[0] === 0x28 && data[1] === 0xb5 && data[2] === 0x2f && data[3] === 0xfd)
    return inflateZstd(data);
  const input = new ReadableStream<BufferSource>({
    start(c) {
      c.enqueue(data.slice());
      c.close();
    },
  });
  const stream = input.pipeThrough(new DecompressionStream('deflate')).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await stream.read();
      if (done) break;
      size += value.length;
      if (size > 33554432) throw Error('TIMELINE_TOO_LARGE');
      chunks.push(value);
    }
  } finally {
    await stream.cancel();
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}
export type WireEvent = {
  timeMs: number;
  kind: 'kill' | 'capture' | 'critical' | 'severe' | 'award' | 'death';
  slot: number;
  vehicle?: string;
  weapon?: string;
  targetVehicle?: string;
  targetSlot?: number;
  targetWeapon?: string;
  award?: string;
  attackerSlot?: number;
  attackerVehicle?: string;
  attackerWeapon?: string;
  actorIdentity?: { userId: string; name: string } | null;
  targetIdentity?: { userId: string; name: string } | null;
};
const number = (bytes?: Uint8Array) =>
  bytes && bytes.length === 4
    ? new DataView(bytes.buffer, bytes.byteOffset, 4).getInt32(0, true)
    : undefined;
const text = (bytes?: Uint8Array) => {
  if (!bytes) return undefined;
  const b = new Bits(bytes),
    size = b.leb();
  if (size > 256 || b.at / 8 + size > bytes.length) throw Error('INVALID_TIMELINE');
  return new TextDecoder('utf-8', { fatal: true }).decode(b.bytes(size * 8));
};
export class TimelinePackets {
  players = new Map<number, { userId: string; name: string }>();
  events: WireEvent[] = [];
  skipped = 0;
  durationMs = 0;
  // Actual model constructions and combat messages, never the queued lineup.
  sortieVehicles = new Map<number, Set<string>>();
  get skippedConstructions() {
    return this.entities.skipped;
  }
  /** Unread constructions that could have changed a unit association; see TimelineEntities.unresolved. */
  get unresolvedConstructions() {
    return this.entities.unresolved;
  }
  private recordSortie(slot: number | undefined, vehicle: string | undefined) {
    if (
      slot === undefined ||
      slot < 0 ||
      slot > 255 ||
      !vehicle ||
      !/^[a-z0-9_+-]{1,128}$/i.test(vehicle) ||
      vehicle === 'dummy_plane'
    )
      return;
    const used = this.sortieVehicles.get(slot) ?? new Set<string>();
    if (used.size >= 256) throw Error('TIMELINE_TOO_LARGE');
    used.add(vehicle);
    this.sortieVehicles.set(slot, used);
  }
  /**
   * Ground vehicle tracks per vehicle instance (ECS entity), only after enableTracks(). A destroyed
   * vehicle keeps reporting its wreck, so a player's lives are cut from these by playerLives().
   */
  tracks?: Map<number, VehicleTrack>;
  missiles?: MissileTracks;
  private missileModels?: MissileModels;
  resolveMissileModels() {
    this.missileModels?.resolve(this.events);
  }
  private entityTime = 0;
  groundUnits?: AirGroundUnits;
  enableGroundUnits() {
    const ground = this.groundUnits = new AirGroundUnits();
    this.entities.onGround = s => ground.spawn(s, this.entityTime);
    this.entities.onGroundRemoved = id => ground.remove(id, this.entityTime);
  }
  readonly teams = new Map<number, number>();
  private lastAircraft = new Map<number, { time: number; entity: number; slot: number; x: number; y: number; z: number }>();
  enableMissiles() {
    const missiles = (this.missiles = new MissileTracks());
    const models = this.missileModels = new MissileModels();
    this.entities.onMissile = data => {
      const { entity, slot, x, z } = data;
      const track = missiles.launch(entity, slot, this.entityTime, x, z, undefined, slot === undefined ? undefined : this.players.get(slot)?.name);
      if (track) models.launch(track, data);
    };
    missiles.onHit = (track, time, from, to) => models.hit(track, time, from, to);
    missiles.onSensor = (track, kind) => models.sensor(track, kind);
    this.entities.onDestroyed = (entity) => missiles.destroy(entity);
    missiles.identify = (time, x, y, z, owner) => {
      if (!Number.isFinite(x + y + z)) return;
      let nearest = Infinity, next = Infinity, selected: number | undefined;
      for (const plane of this.lastAircraft.values()) {
        if (plane.slot === owner || time < plane.time || time - plane.time > 450) continue;
        const distance = Math.hypot(plane.x - x, plane.y - y, plane.z - z);
        if (distance < nearest) { next = nearest; nearest = distance; selected = plane.entity; }
        else if (distance < next) next = distance;
      }
      if (selected === undefined || nearest > 200 || next - nearest < 300) return;
      const model = this.entities.byEntity(selected);
      if (model?.slot !== undefined) return { slot: model.slot, name: this.players.get(model.slot)?.name, vehicle: model.vehicle };
    };
  }
  private tankSync?: TankSync;
  enableTracks() {
    this.tankSync = new TankSync();
    this.tracks = new Map();
    this.airSync = new AirSync();
  }
  private airSync?: AirSync;
  /** Aircraft and helicopters join `tracks`, marked `air`. */
  private airPositions(timeMs: number, body: Uint8Array) {
    for (const { uid, x, y, z } of this.airSync!.read(body)) {
      const model = this.entities.get(uid);
      if (!model || model.slot === undefined || model.slot < 0 || model.slot > 255) continue;
      if (this.missiles) this.lastAircraft.set(uid, { time: timeMs, entity: model.entity, slot: model.slot, x, y, z });
      let track = this.tracks!.get(model.entity);
      if (!track) {
        if (this.tracks!.size >= 4096) throw Error('TIMELINE_TOO_LARGE');
        this.tracks!.set(model.entity, (track = { slot: model.slot, vehicle: model.vehicle, points: [], air: true }));
      }
      if (!track.air || track.points.length >= 20000) continue;
      const last = track.points.at(-1);
      if (last && timeMs - last.timeMs < 1000) continue;
      track.points.push({ timeMs, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 });
    }
  }
  /**
   * Gun bearings per vehicle instance (ECS entity), only after enableAim(): flat samples
   * [time ms, x, z, gun bearing (radians from east, counter-clockwise), main weapon rounds or -1].
   */
  aims?: Map<number, AimTrack>;
  enableAim() {
    this.tankSync = new TankSync(true);
    this.tracks ??= new Map();
    this.airSync ??= new AirSync();
    this.aims = new Map();
  }
  /** Unreadable tank sync messages (only counted with tracks enabled). */
  get trackFailures() {
    return this.tankSync?.failed ?? 0;
  }
  private aimSamples = 0;
  private recordAim(entity: number, model: { slot: number; vehicle: string }, timeMs: number, x: number, z: number, gun: number, ammo?: number) {
    let aim = this.aims!.get(entity);
    if (!aim) {
      if (this.aims!.size >= 4096) throw Error('TIMELINE_TOO_LARGE');
      this.aims!.set(entity, (aim = { slot: model.slot, vehicle: model.vehicle, samples: [], ammo: -1 }));
    }
    const rounds = ammo ?? aim.ammo;
    aim.ammo = rounds;
    const n = aim.samples.length;
    // Every shot, turns of the gun over 0.2° at most every 150 ms (states come every ~40 ms), else
    // one sample per half second.
    if (n) {
      const turn = Math.abs(Math.atan2(Math.sin(gun - aim.samples[n - 2]), Math.cos(gun - aim.samples[n - 2])));
      const since = timeMs - aim.samples[n - 5];
      if (rounds === aim.samples[n - 1] && (turn < 0.0035 || since < 150) && since < 500) return;
    }
    if (++this.aimSamples > 2_000_000) throw Error('TIMELINE_TOO_LARGE');
    aim.samples.push(timeMs, Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(gun * 10000) / 10000, rounds);
  }
  private trackPositions(timeMs: number, body: Uint8Array) {
    for (const { uid, x, z, gun, ammo } of this.tankSync!.read(body)) {
      const model = this.entities.get(uid);
      if (model?.slot === undefined) this.groundUnits?.position(uid, timeMs, x, z);
      if (!model || model.slot === undefined || model.slot < 0 || model.slot > 255) continue;
      if (this.aims && gun !== undefined && Number.isFinite(gun)) this.recordAim(model.entity, { slot: model.slot, vehicle: model.vehicle }, timeMs, x, z, gun, ammo);
      let track = this.tracks!.get(model.entity);
      if (!track) {
        if (this.tracks!.size >= 4096) throw Error('TIMELINE_TOO_LARGE');
        track = { slot: model.slot, vehicle: model.vehicle, points: [] };
        this.tracks!.set(model.entity, track);
      }
      const last = track.points.at(-1);
      // About one point a second, plus any jump of more than 50 m.
      if (last && timeMs - last.timeMs < 1000 && Math.hypot(x - last.x, z - last.z) < 50) continue;
      if (track.points.length >= 20000) throw Error('TIMELINE_TOO_LARGE');
      track.points.push({ timeMs, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 });
    }
  }
  private seenMessages = new Set<string>();
  private entities = new TimelineEntities(
    (uid) => {
      for (const ref of this.unitModels.keys())
        if ((ref & 2047) === uid) this.unitModels.delete(ref);
    },
    (model) => this.recordSortie(model.slot, model.vehicle),
  );
  // Earlier attacker records remain a fallback when construction data is absent.
  private unitModels = new Map<number, { vehicle: string; slot: number }>();
  private reflection(payload: Uint8Array) {
    let b = new Bits(payload.subarray(4));
    const compressed = b.uint(1);
    if (compressed === 1) {
      const size = b.leb(),
        expected = b.leb();
      if (expected > 33554432 || b.at / 8 + size > b.data.length) throw Error('INVALID_TIMELINE');
      const decoded = inflateZstd(b.bytes(size * 8));
      if (decoded.length !== expected) throw Error('INVALID_TIMELINE');
      b = new Bits(decoded);
    } else if (compressed !== 0) throw Error('INVALID_TIMELINE');
    const count = b.uint(2);
    if (count > 4096) throw Error('INVALID_TIMELINE');
    for (let i = 0; i < count; i++) {
      const length = b.uint(2),
        start = b.at,
        oid = b.uint(2);
      if ((oid & 2047) === 2047 && oid !== 65535) b.leb();
      const remaining = length * 8 - (b.at - start);
      const message = b.bytes(remaining);
      if (oid >>> 11 !== 14) continue;
      const slot = oid & 2047;
      if (slot > 255) continue;
      const fields = wireFields(message, true),
        identity = fields.get(2);
      if (identity && identity.length >= 16) {
        const userId = new DataView(identity.buffer, identity.byteOffset, identity.length)
          .getBigUint64(0, true)
          .toString();
        const nameBytes = identity.subarray(8, identity.length - 1),
          end = nameBytes.indexOf(0);
        const name = new TextDecoder('utf-8', { fatal: true }).decode(
          end < 0 ? nameBytes : nameBytes.subarray(0, end),
        );
        if (userId !== '0' && name.length <= 81) {
          const old = this.players.get(slot);
          if (old && old.userId !== userId) {
            this.sortieVehicles.delete(slot);
            this.teams.delete(slot);
          }
          this.players.set(slot, { userId, name });
        }
      }
      const team = fields.get(9);
      if (team?.length === 1 && (team[0] === 1 || team[0] === 2)) this.teams.set(slot, team[0]);
    }
  }
  private message(timeMs: number, payload: Uint8Array) {
    if (payload.length < 4) return;
    if (payload[0] !== 2 || payload[1] !== 0x58) {
      if (this.missiles && payload[1] < 16) this.missileHit(timeMs, payload);
      return;
    }
    const code = payload[2] | (payload[3] << 8);
    if (code === 0xd039 && this.groundUnits && this.groundUnits.fields.size < 256) {
      const field = replayAirfield(payload);
      if (field) this.groundUnits.fields.set(field.name,field);
      return;
    }
    if (this.missiles && code === 0xf11a) {
      try {
        this.missiles.read(timeMs, payload.subarray(4));
      } catch {
        this.missiles.partial = true;
      }
      return;
    }
    if (this.tankSync && TANK_SYNC_MESSAGES.has(code)) {
      this.trackPositions(timeMs, payload.subarray(4));
      return;
    }
    if ([0xf02d, 0xd136].includes(code)) {
      this.reflection(payload);
      return;
    }
    if (![0xf058, 0xf056, 0xf157, 0xf078].includes(code)) return;
    const key = `${timeMs}:${payload.join(',')}`;
    if (this.seenMessages.has(key)) return;
    this.seenMessages.add(key);
    if (this.seenMessages.size > 20000) throw Error('TIMELINE_TOO_LARGE');
    const fields = wireFields(payload.subarray(4));
    if (code === 0xf078) {
      const slot = number(fields.get(1)),
        award = text(fields.get(2));
      if (slot !== undefined && slot >= 0 && slot <= 255 && award)
        this.events.push({
          timeMs,
          slot,
          kind: award === 'hidden_base_capturer' ? 'capture' : 'award',
          award,
        });
      return;
    }
    const slot = number(fields.get(code === 0xf058 ? 1 : 2));
    const kind = code === 0xf058 ? 'kill' : code === 0xf056 ? 'critical' : 'severe';
    const vehicle = text(fields.get(code === 0xf058 ? 2 : 3));
    const uid = (field: number) => {
      const bytes = fields.get(field);
      return bytes?.length === 2
        ? new DataView(bytes.buffer, bytes.byteOffset, 2).getUint16(0, true)
        : undefined;
    };
    const attacker = uid(4),
      victim = uid(code === 0xf058 ? 3 : 1);
    if (
      attacker !== undefined &&
      (attacker & 2047) !== 2047 &&
      vehicle &&
      slot !== undefined &&
      slot >= 0 &&
      slot <= 255
    )
      this.unitModels.set(attacker, { vehicle, slot });
    const targetWeapon = code === 0xf058 ? text(fields.get(12)) || undefined : undefined;
    const target =
      victim === undefined || targetWeapon
        ? undefined
        : this.entities.get(victim) || this.unitModels.get(victim);
    // F058 field 5 is VictimPid, independent of the victim model construction.
    // -1 means no victim PID was sent; a verified live model can still identify it.
    // Never count an intercepted weapon as a death.
    const victimPid = code === 0xf058 ? number(fields.get(5)) : undefined;
    const validSlot = (value: number | undefined): value is number =>
      value !== undefined && value >= 0 && value <= 255;
    const targetSlot = targetWeapon
      ? undefined
      : victimPid === undefined || victimPid === -1
        ? target?.slot
        : validSlot(victimPid)
          ? victimPid
          : undefined;
    const targetVehicle = target?.slot === targetSlot ? target?.vehicle : undefined;
    const weapon = code === 0xf058 ? text(fields.get(10)) : undefined;
    this.recordSortie(slot, vehicle);
    if (validSlot(slot) && !(kind === 'kill' && !targetWeapon && slot === targetSlot))
      this.events.push({
        timeMs,
        slot,
        kind,
        vehicle,
        weapon,
        targetVehicle,
        targetSlot,
        actorIdentity: this.players.get(slot) || null,
        targetIdentity: targetSlot === undefined ? null : this.players.get(targetSlot) || null,
        targetWeapon,
      });
    if (kind === 'kill' && !targetWeapon && validSlot(targetSlot)) {
      this.recordSortie(targetSlot, targetVehicle);
      this.events.push({
        timeMs,
        slot: targetSlot,
        kind: 'death',
        vehicle: targetVehicle,
        attackerSlot: validSlot(slot) && slot !== targetSlot ? slot : undefined,
        attackerVehicle: validSlot(slot) && slot !== targetSlot ? vehicle : undefined,
        attackerWeapon: validSlot(slot) && slot !== targetSlot ? weapon : undefined,
      });
    }
    if (kind === 'kill' && victim !== undefined) {
      if (!targetWeapon) this.groundUnits?.killed(victim, timeMs);
      this.unitModels.delete(victim);
      // A kill is not an ECS destruction. Arcade respawns can reuse the same
      // model/UID without another constructor. ECS destruction/reconstruction
      // invalidates ownership; unverified attacker-only fallbacks are discarded.
    }
  }
  private missileHit(time: number, payload: Uint8Array) {
    const b = new Bits(payload);
    const object = b.uint(2);
    const extended = (object & 2047) === 2047 ? b.leb() : undefined;
    const code = b.uint(2);
    if (code !== 0xf117 && code !== 0xf133) return;
    const model = extended === undefined ? this.entities.get(object) :
      this.entities.byEntity((extended >>> 10) + (extended & 1023) * 4194304);
    if (!model) return;
    const key = wireFields(payload.subarray(b.at / 8)).get(1);
    if (key?.length !== 6) return;
    const fields = new Bits(key), attacker = fields.uint(2), ref = fields.uint(4);
    if (attacker >= 4096 || ref === 0xffffffff) return;
    this.missiles!.hit((ref >>> 10) + (ref & 1023) * 4194304, time, this.entities.get(attacker)?.slot,
      { slot: model.slot, vehicle: model.vehicle, name: model.slot === undefined ? undefined : this.players.get(model.slot)?.name });
  }
  async part(bytes: Uint8Array, sessionId: string) {
    if (bytes.length < 1234 || bytes.length > 16777216) throw Error('INVALID_TIMELINE');
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (v.getUint32(0, true) !== 0x1000ace5 || v.getBigUint64(732, true).toString() !== sessionId)
      throw Error('INVALID_TIMELINE');
    if (![0x18c0b, 0x18c1c, 0x18c2d, 0x18c37].includes(v.getUint32(4, true))) throw Error('UNSUPPORTED_TIMELINE');
    const start = 1234 + v.getUint16(748, true),
      end = v.getUint32(684, true) || bytes.length;
    if (start >= end || end > bytes.length) throw Error('INVALID_TIMELINE');
    const stream = await inflateReplay(bytes.subarray(start, end));
    const b = new Bits(stream);
    let time = 0,
      packets = 0;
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
        throw Error('INVALID_TIMELINE');
      const packet = new Bits(b.bytes(size * 8));
      let type = packet.uint(2);
      if (!(type & 16)) time = packet.uint(4);
      else type &= ~16;
      if (time > 86400000) throw Error('INVALID_TIMELINE');
      this.durationMs = Math.max(this.durationMs, time);
      if (type === 4)
        try {
          this.message(time, packet.bytes(size * 8 - packet.at));
        } catch {
          this.skipped++;
        }
      if (type === 2 && this.airSync)
        try {
          this.airPositions(time, packet.bytes(size * 8 - packet.at));
        } catch {
          this.skipped++;
        }
      if (type === 6) {
        try {
          this.entityTime = time;
          this.entities.packet(packet.bytes(size * 8 - packet.at));
        } catch {
          /* Unsupported construction does not invalidate independent MPI events. */
        }
      }
      if (this.events.length > 20000) throw Error('TIMELINE_TOO_LARGE');
    }
  }
}
