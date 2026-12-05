import { Bits, wireFields } from './timeline-wire';
import { missileLoadout } from './missile-loadout';

// A focused construction reader, not an ECS simulator. Protocol references and
// verified sample are recorded in docs/replay-timeline.md.
export function ecsHash(s: string) {
  let h = 2166136261;
  for (const b of new TextEncoder().encode(s)) h = Math.imul(h ^ b, 16777619) >>> 0;
  return h;
}
export function inflateLz4(s: Uint8Array) {
  const d = new Uint8Array(Math.min(s.length * 8, 33554432));
  let i = 0,
    o = 0;
  const extended = (n: number) => {
    if (n === 15) {
      let x;
      do {
        if (i >= s.length) throw Error('INVALID_TIMELINE');
        x = s[i++];
        n += x;
      } while (x === 255);
    }
    return n;
  };
  while (i < s.length) {
    const token = s[i++],
      n = extended(token >>> 4);
    if (i + n > s.length || o + n > d.length) throw Error('INVALID_TIMELINE');
    d.set(s.subarray(i, i + n), o);
    i += n;
    o += n;
    if (i === s.length) break;
    if (i + 2 > s.length) throw Error('INVALID_TIMELINE');
    const offset = s[i++] | (s[i++] << 8),
      count = extended(token & 15) + 4;
    if (!offset || offset > o || o + count > d.length) throw Error('INVALID_TIMELINE');
    for (let j = 0; j < count; j++) d[o + j] = d[o - offset + j];
    o += count;
  }
  return d.slice(0, o);
}
function entityId(b: Bits) {
  const n = b.uint(2);
  if (n & 1) return (n >>> 2) + (n & 2 ? 4194304 : 0);
  // The two short-form generations (0 and 1) are omitted from the extended byte.
  if (n & 2) return (n >>> 2) + (2 + b.uint(1)) * 4194304;
  const raw = (n | (b.uint(2) << 16)) >>> 0;
  return ((raw & 0xffffff) >>> 2) + (raw >>> 24) * 4194304;
}
function cstring(b: Bits) {
  const out: number[] = [];
  for (let i = 0; i < 1024; i++) {
    const c = b.uint(1);
    if (!c) return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(out));
    out.push(c);
  }
  throw Error('INVALID_TIMELINE');
}
const podSizes = new Map(
  Object.entries({
    uint8_t: 8,
    uint16_t: 16,
    uint32_t: 32,
    uint64_t: 64,
    int8_t: 8,
    int16_t: 16,
    int: 32,
    int64_t: 64,
    float: 32,
    E3DCOLOR: 32,
    Point2: 64,
    Point3: 96,
    Point4: 128,
    IPoint2: 64,
    IPoint3: 96,
    IPoint4: 128,
    DPoint3: 192,
    TMatrix: 384,
    vec4f: 128,
    bbox3f: 256,
    mat44f: 512,
    BBox3: 192,
    bool: 1,
  }).map(([name, size]) => [ecsHash(name), size]),
);
const listSizes = new Map(
  Object.entries({
    UInt8List: 8,
    UInt16List: 16,
    UInt32List: 32,
    UInt64List: 64,
    Int8List: 8,
    Int16List: 16,
    IntList: 32,
    Int64List: 64,
    FloatList: 32,
    Point2List: 64,
    Point3List: 96,
    Point4List: 128,
    IPoint2List: 64,
    IPoint3List: 96,
    IPoint4List: 128,
    TMatrixList: 384,
    ColorList: 32,
    BoolList: 1,
  }).map(([name, size]) => [ecsHash(`ecs::${name}`), size]),
);
type Definition = { name: number; type: number };
type Model = { entity: number; vehicle: string; slot?: number; launchers?: ReturnType<typeof missileLoadout> };
const uidName = ecsHash('uid'),
  transformName = ecsHash('transform');
const rocketName = ecsHash('rocket_component');
const rocketType = ecsHash('Rocket');
const teamName = ecsHash('team');
export type MissileLaunch = { entity: number; slot?: number; prop: number; weapon?: string; equipped?: string[]; x: number; z: number };
const storageTypes = new Set(
  [
    'HeavyVehicleModelStorageComponent',
    'FlightModelWrapStorageComponent',
    'WarShipModelStorageComponent',
  ].map(ecsHash),
);
const groundStorage = new Map([
  ['HeavyVehicleModelStorageComponent', 'armor'], ['LightVehicleModelStorageComponent', 'vehicle'],
  ['FortificationModelStorageComponent', 'fort'], ['ArtilleryModelStorageComponent', 'gun'],
].map(([type, kind]) => [ecsHash(type), kind] as const));
export interface GroundSpawn { entity: number; uid: number; vehicle: string; kind: string; team: number; x: number; z: number }
export class TimelineEntities {
  skipped = 0;
  // Constructions that were not read and could have bound a vehicle model: their template has a
  // storage component, or the template / packet itself is unknown. Only those can change unit
  // associations (victim vehicles, sorties); a skipped rocket, fortification or ammo box cannot.
  unresolved = 0;
  private definitions = new Map<number, Definition>();
  private templates: number[][] = [];
  private vehicleTemplates: boolean[] = [];
  private units = new Map<number, Model>();
  private entityUnits = new Map<number, number>();
  constructor(
    private changed: (uid: number) => void = () => {},
    private constructed: (model: Model) => void = () => {},
  ) {}
  onMissile?: (launch: MissileLaunch) => void;
  onGround?: (spawn: GroundSpawn) => void;
  onGroundRemoved?: (entity: number) => void;
  onDestroyed?: (entity: number) => void;
  get(reference: number) {
    return this.units.get(reference & 2047);
  }
  byEntity(entity: number) {
    const uid = this.entityUnits.get(entity);
    return uid === undefined ? undefined : this.units.get(uid);
  }
  forget(reference: number) {
    const uid = reference & 2047;
    const current = this.units.get(uid);
    if (current) this.entityUnits.delete(current.entity);
    this.units.delete(uid);
    this.changed(uid);
  }
  private value(b: Bits, info: Definition): unknown {
    if (info.type === ecsHash('ecs::string')) return cstring(b);
    if (info.type === ecsHash('ecs::Tag')) return undefined;
    if (info.type === ecsHash('ecs::EntityId')) return entityId(b);
    if (info.type === ecsHash('ecs::EidList')) {
      const n = b.leb();
      if (n > 4096) throw Error('INVALID_TIMELINE');
      for (let i = 0; i < n; i++) entityId(b);
      return;
    }
    if (info.type === ecsHash('props::PropsIdList')) {
      const n = b.leb();
      if (n > 4096) throw Error('INVALID_TIMELINE');
      for (let i = 0; i < n; i++) b.leb();
      return;
    }
    const size =
      listSizes.get(info.type) ||
      (info.type === ecsHash('dm::PartIdList')
        ? 48
        : info.type === ecsHash('BufferedHudData')
          ? 8
          : undefined);
    if (size) {
      b.bytes(b.leb() * size);
      return;
    }
    if (info.type === ecsHash('dm::PartId')) {
      b.bits(6);
      return;
    }
    if (info.name === transformName && info.type === ecsHash('TMatrix')) {
      if (b.bits(1)) {
        b.bytes(62);
        if (b.bits(1)) b.bytes(32);
      } else b.bytes(288);
      b.bytes(96);
      return;
    }
    if (storageTypes.has(info.type) || (this.onGround && groundStorage.has(info.type))) {
      const fields = wireFields(b.bytes(b.leb()), true),
        raw = fields.get(6),
        owner = fields.get(13);
      if (!raw) return;
      const text = new Bits(raw),
        n = text.leb();
      if (n > 256) throw Error('INVALID_TIMELINE');
      const name = new TextDecoder('utf-8', { fatal: true }).decode(text.bytes(n * 8));
      const vehicle = name.split('/').pop();
      const slot =
        owner?.length === 4
          ? new DataView(owner.buffer, owner.byteOffset, 4).getInt32(0, true)
          : undefined;
      if (!vehicle || !/^[a-z0-9_+-]{1,128}$/i.test(vehicle) || vehicle === 'dummy_plane') return;
      const matrix = fields.get(5), kind = this.onGround && groundStorage.get(info.type);
      let point: { kind: string; x: number; z: number } | undefined;
      if (kind && matrix?.length === 48) {
        const rawName = fields.get(7);
        const missionName = rawName && rawName.length < 256 ? new Bits(rawName) : undefined;
        const objectName = missionName ? new TextDecoder().decode(missionName.bytes(missionName.leb()*8)) : '';
        const base = /(?:bomb_zone_\d+_bomb_target|bombing_point(?:_\d+)?)$/i.test(objectName);
        const tm = new DataView(matrix.buffer, matrix.byteOffset, matrix.byteLength);
        const x = Math.round(tm.getFloat32(36,true)), z = Math.round(tm.getFloat32(44,true));
        if ((base || !/dummy|immortal|^fake_/i.test(vehicle)) && Math.abs(x) < 200000 && Math.abs(z) < 200000) {
          const family = name.split('/')[0].toLowerCase();
          point = { kind: base ? 'base' : /bridge|_br$/i.test(vehicle) ? 'bridge'
            : family === 'air_defence' ? 'aaa' : /radar/i.test(family+vehicle) ? 'radar' : kind, x, z };
        }
      }
      const launchers = this.onMissile && missileLoadout(vehicle, fields.get(8), fields.get(64));
      return { vehicle, launchers, point, slot: slot !== undefined && slot >= 0 && slot <= 255 ? slot : undefined };
    }
    if (info.type === ecsHash('int')) return b.uint(4);
    const bits = podSizes.get(info.type);
    if (bits) {
      b.bytes(bits);
      return;
    }
    // Unknown values have no generic length: never scan ahead for a plausible UID.
    throw Error('UNSUPPORTED_ENTITY');
  }
  private construction(entity: number, b: Bits) {
    const templateId = b.leb();
    if (templateId === this.templates.length) {
      const nameSize = b.leb();
      if (nameSize > 1024) throw Error('INVALID_TIMELINE');
      b.bytes(nameSize * 8);
      const count = b.uint(2),
        components: number[] = [];
      if (count > 4096 || this.templates.length >= 4096) throw Error('INVALID_TIMELINE');
      for (let i = 0; i < count; i++) {
        const id = b.leb();
        if (id > 65535) throw Error('INVALID_TIMELINE');
        if (!this.definitions.has(id))
          this.definitions.set(id, { name: b.uint(4), type: b.uint(4) });
        components.push(id);
      }
      this.templates.push(components);
      this.vehicleTemplates.push(
        components.some((id) => storageTypes.has(this.definitions.get(id)!.type)),
      );
    }
    const template = this.templates[templateId];
    if (!template) {
      // Its definition was never received (missing bootstrap or an unreadable earlier definition).
      this.unresolved++;
      return;
    }
    // Newer Dagor construction packets intern object keys before the values.
    for (let i = 0; ; i++) {
      if (i > 1024) throw Error('INVALID_TIMELINE');
      if (!cstring(b)) break;
      b.bytes(10);
    }
    const count = b.uint(template.length < 256 ? 1 : 2);
    if (count > template.length) throw Error('INVALID_TIMELINE');
    b.at = Math.ceil(b.at / 8) * 8;
    let index = 0,
      uid: number | undefined,
      model: Omit<Model, 'entity'> | undefined;
    let team = 0, ground: { vehicle: string; slot?: number; point?: { kind: string; x: number; z: number } } | undefined;
    for (let i = 0; i < count; i++) {
      const offset = template.length < 256 ? b.uint(1) : b.leb();
      index = i ? index + offset + 1 : offset;
      const info = this.definitions.get(template[index]);
      if (!info) throw Error('INVALID_TIMELINE');
      if (this.onMissile && info.name === rocketName && info.type === rocketType) {
        const prop = b.leb();
        const owner = entityId(b);
        entityId(b);
        b.uint(1);
        b.uint(4);
        const ref = b.uint(4), group = ref >>> 16;
        // Aircraft launcher groups 7 and 8 are guided missiles. Countermeasures use group 14.
        if (group === 7 || group === 8) {
          const pos = new DataView(b.bytes(96).buffer);
          const x = pos.getFloat32(0, true), z = pos.getFloat32(8, true);
          const plane = this.byEntity(owner);
          const equipped = plane?.launchers?.[group], weapon = equipped?.[ref & 65535];
          if (Math.abs(x) < 200000 && Math.abs(z) < 200000) this.onMissile({ entity, slot: plane?.slot, prop, weapon, equipped, x, z });
        }
        return;
      }
      const value = this.value(b, info);
      if (info.name === uidName && info.type === ecsHash('int')) uid = value as number;
      if (this.onGround && info.name === teamName && (value === 1 || value === 2)) team = value;
      if (this.onGround && groundStorage.has(info.type)) ground = value as typeof ground;
      if (storageTypes.has(info.type)) model = value as typeof model;
      if (uid !== undefined && uid < 2047 && ground?.point && ground.slot === undefined) {
        this.onGround?.({ entity, uid, team, vehicle: ground.vehicle, ...ground.point });
        ground = undefined;
      }
      if (uid !== undefined && model) {
        if (uid >= 2047 || this.entityUnits.size >= 20000) return;
        this.forget(uid);
        this.units.set(uid, { ...model, entity });
        this.entityUnits.set(entity, uid);
        this.constructed({ ...model, entity });
        return;
      }
    }
  }
  // Whether a construction that failed to read could have carried a vehicle model.
  private mayBindVehicle(block: Bits) {
    try {
      return this.vehicleTemplates[new Bits(block.data).leb()] ?? true;
    } catch {
      return true;
    }
  }
  packet(payload: Uint8Array) {
    const kind = payload[0];
    if (![36, 37, 38].includes(kind)) return;
    try {
      const b = new Bits(kind === 37 ? inflateLz4(payload.subarray(1)) : payload.subarray(1));
      const count = b.uint(1) + 1;
      for (let i = 0; i < count; i++) {
        const entity = entityId(b);
        if (kind === 38) {
          this.onGroundRemoved?.(entity);
          this.onDestroyed?.(entity);
          const uid = this.entityUnits.get(entity);
          if (uid !== undefined && this.units.get(uid)?.entity === entity) this.forget(uid);
          this.entityUnits.delete(entity);
        } else {
          const size = b.leb(),
            block = new Bits(b.bytes(size * 8));
          try {
            this.construction(entity, block);
          } catch {
            this.skipped++;
            if (this.mayBindVehicle(block)) this.unresolved++;
            /* This length-delimited entity cannot affect the next entity. */
          }
        }
      }
    } catch (error) {
      // The rest of the packet (constructions or destructions) is lost.
      this.unresolved++;
      throw error;
    }
  }
}
