import type { GroundSpawn } from './timeline-entities';
import { Bits } from './timeline-wire';

export interface ReplayAirfield { name: string; x: number; z: number; team: number; model?: string; tm?: number[] }
/** Mission object-group creation, with two length-prefixed names followed by the world matrix. */
export function replayAirfield(packet: Uint8Array): ReplayAirfield | undefined {
  if (packet.length < 66 || packet[7] !== 14 || packet[10] !== 6 || packet[11] !== 64) return;
  const b = new Bits(packet); b.at = 14 * 8;
  const name = (n:number) => n > 0 && n <= 128 ? new TextDecoder().decode(b.bytes(n*8)) : '';
  const instance = name(b.leb()), model = name(b.leb());
  if (!/^[\w-]+$/.test(instance) || !/^dynaf_[\w-]+$/i.test(model)) return;
  const matrix = new DataView(b.bytes(384).buffer);
  const x = Math.round(matrix.getFloat32(36,true)), z = Math.round(matrix.getFloat32(44,true));
  if (!(Math.abs(x) < 200000 && Math.abs(z) < 200000)) return;
  const tm = Array.from({length:12}, (_,i)=>matrix.getFloat32(i*4,true));
  if (!tm.every(Number.isFinite)) return;
  return { name:instance, x, z, team:Number(/(?:^|_)t([12])_/i.exec(instance)?.[1] ?? 0), model:model.toLowerCase(), tm };
}

export interface AirGroundUnit {
  id: number; kind: string; vehicle: string; team: number;
  /** Time in tenths of a second, x and z in game metres. */
  points: number[];
  until?: number;
}

export class AirGroundUnits {
  readonly fields = new Map<string,ReplayAirfield>();
  readonly units = new Map<number, AirGroundUnit>();
  private byUid = new Map<number, number>();
  private updates = 0;
  spawn(s: GroundSpawn, ms: number) {
    if (this.units.has(s.entity) || this.units.size >= 4096) return;
    const previous = this.byUid.get(s.uid);
    if (previous !== undefined) this.remove(previous, ms);
    this.byUid.set(s.uid, s.entity);
    this.units.set(s.entity, { id: s.entity, team: s.team, kind: s.kind, vehicle: s.vehicle, points: [Math.round(ms / 100), s.x, s.z] });
  }
  position(uid: number, ms: number, x: number, z: number) {
    const id = this.byUid.get(uid), unit = id === undefined ? undefined : this.units.get(id);
    if (!unit || unit.until !== undefined || this.updates >= 75000 || !(Math.abs(x) < 200000 && Math.abs(z) < 200000)) return;
    const p = unit.points, t = Math.round(ms / 100);
    if (t - p.at(-3)! < 10 || Math.hypot(p.at(-2)! - x, p.at(-1)! - z) < 8) return;
    p.push(t, Math.round(x), Math.round(z));
    this.updates++;
  }
  remove(id: number, ms: number) {
    const unit = this.units.get(id);
    if (unit && unit.until === undefined) unit.until = Math.max(unit.points[0], Math.round(ms / 100));
  }
  killed(uid: number, ms: number) {
    const id = this.byUid.get(uid & 2047);
    if (id !== undefined) this.remove(id, ms);
  }
}
