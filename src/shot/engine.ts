// Shot simulation on the game's own damage model: the round is traced through the real collision mesh
// part by part, and every step uses the game's data — the round's armour power (Lanz-Odermatt / de Marre /
// shaped-charge values), slope-effect and ricochet presets, armour classes, reactive-armour equivalents,
// secondary-shatter presets, fuses and fillers, explosive tables, each part's hit points and damage
// multipliers, and what the vehicle file says a part does when hit or destroyed (fire, ammunition
// explosion). The game's code is not public: how these tables are combined is this site's reading.
import { normalize, ROLE_LABELS, ZONE_LABELS, meshZone, type Module, type TankModel, type Vec3, type Zone } from './model';
import { random, type Segment, type Shell, type ShotResult } from './sim';
import {
  armorPower, clamp, interp, kindOf, kineticDamage, ramp, ricochetChance, slopeEffect, speedAt, tntOf,
  type ArmorClass, type DamageModel, type GameBullet, type Points,
} from './game';

export type DamageType = 'generic' | 'genericLongRod' | 'cumulative' | 'explosion' | 'shatter' | 'secondaryShatter' | 'pressure';
type Kind = 'armor' | 'era' | 'crew' | 'ammo' | 'fuel' | 'module';
/** What a hit (of a damage type, from `dmg` damage) or a part's destruction sets off; `none`: the chance of nothing. */
interface HitEffect { types?: string[]; not?: string[]; dmg: number; fire: number; expl: number; none?: number }
interface PartEffects { hit: HitEffect[]; kill: HitEffect[]; chain: string[] }
export interface GamePart {
  name: string; kind: Kind;
  /** Armour thickness (mm) and hit points. */
  t: number; hp: number;
  /** Measured along the path through its mesh (composites, castings) instead of thickness / angle. */
  solid: boolean;
  /** What crossing the part costs a projectile (mm, before quality), and how much damage it holds back. */
  through: number; restrain: number;
  shatters: boolean; ricochet: boolean; fireHp: number;
  props: Record<string, unknown>; cls: ArmorClass;
  /** Reactive armour: kinetic and shaped-charge equivalents (mm) and the tandem precharge factor. */
  era?: { k: number; c: number; tandem: number };
  effects?: PartEffects;
  /** Ammunition: whether its explosion destroys the vehicle (blow-out stowage does not). */
  fatal?: boolean;
  role?: string;
  /** Layout module (page) the part belongs to. */
  module?: string;
  box: { min: Vec3; max: Vec3 };
  /** Its triangles in the target's list: [first, end). */
  tri: [number, number];
  /** The compartment it sits in (crew and modules inside the armour), 0 outside. */
  room: number;
}
export interface TankDoc { DamageParts?: Record<string, unknown>; DamageEffects?: { part?: unknown }; ammoStowages?: Record<string, unknown>; tank_crew?: Record<string, unknown> }
export interface GameTarget { parts: GamePart[]; bvh: Bvh; tris: Float64Array; triPart: Int32Array; triMesh: Int32Array; triFace: Int32Array; normals: Float64Array; crewParts: number[]; interior: Interior }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a: Vec3, b: Vec3, s = 1): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (v: Vec3, s: number): Vec3 => [v[0] * s, v[1] * s, v[2] * s];
const deg = (rad: number) => (rad * 180) / Math.PI;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- the vehicle file ----------
/** DamageParts with every group's defaults merged into its *_dm parts (groups can nest). */
export function partProperties(damageParts: Record<string, unknown> = {}, groups?: Map<string, string>) {
  const out = new Map<string, Record<string, unknown>>();
  const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  const walk = (node: Record<string, unknown>, inherited: Record<string, unknown>, group: string) => {
    const own = Object.fromEntries(Object.entries(node).filter(([, v]) => !isObject(v)));
    const props = { ...inherited, ...own };
    for (const [key, value] of Object.entries(node)) {
      if (!isObject(value)) continue;
      if (key.endsWith('_dm')) {
        out.set(key, { ...props, ...Object.fromEntries(Object.entries(value).filter(([, v]) => !isObject(v))) });
        groups?.set(key, group);
      } else walk(value, props, key);
    }
  };
  walk(damageParts, {}, '');
  return out;
}
function effectsOf(doc: TankDoc) {
  const out = new Map<string, PartEffects>();
  const entry = (h: Record<string, unknown>): HitEffect => ({
    types: h.damageType === undefined ? undefined : ([] as unknown[]).concat(h.damageType).map(String),
    not: h.notDamageType === undefined ? undefined : ([] as unknown[]).concat(h.notDamageType).map(String),
    dmg: num(h.damage) ?? 0, fire: num(h.fire) ?? 0, expl: (num(h.expl) ?? 0) + (num(h.full_expl) ?? 0),
  });
  for (const raw of ([] as unknown[]).concat(doc.DamageEffects?.part ?? [])) {
    if (!raw || typeof raw !== 'object') continue;
    const p = raw as Record<string, unknown>;
    const kills = ([] as unknown[]).concat(p.onKill ?? []).filter((k): k is Record<string, unknown> => !!k && typeof k === 'object');
    const effects: PartEffects = {
      hit: ([] as unknown[]).concat(p.onHit ?? []).filter((h): h is Record<string, unknown> => !!h && typeof h === 'object').map(entry),
      kill: kills.map((k) => ({ ...entry(k), none: num(k.nothing) ?? 0 })),
      // Reactive armour blocks set off their neighbours: { ex_era_turret_09_dm: 1 }.
      chain: kills.flatMap((k) => Object.entries(k).filter(([key, v]) => key.endsWith('_dm') && v === 1).map(([key]) => key)),
    };
    for (const name of ([] as unknown[]).concat(p.name ?? [])) out.set(String(name), effects);
  }
  return out;
}
/** Ammunition parts and whether their explosion is fatal (ammoStowages … shells: fatalExplosion). */
function stowageOf(doc: TankDoc) {
  const fatal = new Map<string, boolean>();
  for (const stowage of Object.values(doc.ammoStowages ?? {})) {
    if (!stowage || typeof stowage !== 'object') continue;
    const s = stowage as Record<string, unknown>;
    for (const shells of ([] as unknown[]).concat(s.shells ?? [])) {
      if (!shells || typeof shells !== 'object') continue;
      const group = shells as Record<string, unknown>;
      const deadly = (group.fatalExplosion ?? s.fatalExplosion ?? true) !== false;
      for (const key of Object.keys(group)) if (key.endsWith('_dm')) fatal.set(key, deadly);
    }
  }
  return fatal;
}
/** Modules that close the ports they sit in (the gun, the sights): walls of the compartments, inside none of them. */
const PLUG = /^(?:gun_barrel|cannon_breech|optic|commander_panoramic)/;
const MODULE = /^(?:engine|transmission|cannon_breech|autoloader|drive_turret|fire_control|power_system|radio_station|radiator|driver_controls|turret_hydraulics|electronic_equipment|auxiliary_power|gun_barrel|optic|commander_panoramic|mg_|main_caliber|slip_ring|aps_|smoke_grenade|elevation|gun_trunnion_drive)/;
// Steel, aluminium and titanium plates count their listed thickness; other materials (composites, ceramics,
// screens, air) are measured through their mesh, as the in-game protection analysis shows them.
const PLATE = /RHA|CHA|steel|alumin|titan|^armor\d|_tanks$|^abt|^pas_|^$/i;

export function prepareTarget(model: TankModel, doc: TankDoc, damage: DamageModel): GameTarget | null {
  if (!model.mesh?.length) return null;
  const props = partProperties(doc.DamageParts ?? {});
  const effects = effectsOf(doc), fatal = stowageOf(doc);
  const crewRoles = new Map<string, string>();
  for (const [role, info] of Object.entries(doc.tank_crew ?? {}))
    if (info && typeof info === 'object' && typeof (info as Record<string, unknown>).dmPart === 'string') crewRoles.set((info as Record<string, string>).dmPart, role.replace(/\d+$/, ''));
  const owner = new Map<string, string>();
  for (const module of model.modules) for (const name of module.parts ?? []) owner.set(name, module.id);
  const parts: GamePart[] = [];
  const partOfMesh: number[] = [];
  let triangles = 0;
  for (const { part } of model.mesh) {
    const p = props.get(part.n);
    if (!p) { partOfMesh.push(-1); continue; }
    const clsName = String(p.armorClass ?? '');
    const cls = damage.classes[clsName] ?? {};
    const crew = crewRoles.has(part.n) || /^(?:driver|gunner|commander|loader|machine_gunner|radio_operator)(?:_\d+)?_dm$/.test(part.n);
    const era = /^ERA_/i.test(clsName) || p.kineticProtectionEquivalent !== undefined || p.cumulativeProtectionEquivalent !== undefined;
    const kind: Kind = crew ? 'crew' : era ? 'era' : /^ammo_/.test(part.n) ? 'ammo' : /^fuel_tank/.test(part.n) ? 'fuel' : MODULE.test(part.n) ? 'module' : 'armor';
    const t = num(p.armorThickness) ?? 0;
    if (kind === 'armor' && t <= 0) { partOfMesh.push(-1); continue; }
    const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < part.v.length; k += 3) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], part.v[k + a] / 1000); max[a] = Math.max(max[a], part.v[k + a] / 1000); }
    const flag = (key: string) => (p[key] ?? cls[key]) as unknown;
    const cumQ = num(p.cumulativeArmorQuality) ?? num(cls.cumulativeArmorQuality), tandemQ = num(p.tandemPrechargeArmorQuality) ?? num(cls.tandemPrechargeArmorQuality);
    parts.push({
      name: part.n, kind, t, hp: num(p.hp) ?? 100,
      solid: kind !== 'crew' && !p.ignoreSolidDimension && (!!p.variableThickness || !!p.solidArmorTestDepth || ((kind === 'armor' || kind === 'era') && !PLATE.test(clsName))),
      through: num(p.armorThrough) ?? num(cls.armorThrough) ?? t, restrain: clamp(num(p.restrainDamage) ?? num(cls.restrainDamage) ?? 0, 0, 1),
      shatters: flag('createSecondaryShatters') !== false && kind === 'armor', ricochet: flag('allowRicochet') !== false && kind === 'armor',
      fireHp: num(p.fireProtectionHp) ?? 0, props: p, cls,
      era: era ? {
        k: Math.min(num(p.kineticProtectionEquivalent) ?? 0, num(p.genericEffectiveThicknessMax) ?? Infinity),
        c: Math.min(num(p.cumulativeProtectionEquivalent) ?? 0, num(p.cumulativeEffectiveThicknessMax) ?? Infinity),
        tandem: tandemQ !== undefined && cumQ ? tandemQ / cumQ : 1,
      } : undefined,
      effects: effects.get(part.n), fatal: kind === 'ammo' ? fatal.get(part.n) ?? true : undefined,
      role: crew ? crewRoles.get(part.n) ?? part.n.replace(/(?:_\d+)?_dm$/, '') : undefined,
      module: owner.get(part.n), box: { min, max }, tri: [0, 0], room: 0,
    });
    partOfMesh.push(parts.length - 1);
    triangles += part.i.length / 3;
  }
  // Triangles of the parts the simulation knows, with outward normals (each part's winding is checked by its volume).
  const tris = new Float64Array(triangles * 9), triPart = new Int32Array(triangles), triMesh = new Int32Array(triangles), triFace = new Int32Array(triangles);
  const normals = new Float64Array(triangles * 3);
  let n = 0;
  model.mesh.forEach(({ part }, meshIndex) => {
    const pi = partOfMesh[meshIndex];
    if (pi < 0) return;
    let volume = 0;
    for (let f = 0; f < part.i.length; f += 3) {
      const a = part.i[f] * 3, b = part.i[f + 1] * 3, c = part.i[f + 2] * 3, v = part.v;
      volume += v[a] * (v[b + 1] * v[c + 2] - v[b + 2] * v[c + 1]) - v[a + 1] * (v[b] * v[c + 2] - v[b + 2] * v[c]) + v[a + 2] * (v[b] * v[c + 1] - v[b + 1] * v[c]);
    }
    const sign = volume < 0 ? -1 : 1;
    parts[pi].tri = [n, n + part.i.length / 3];
    for (let f = 0; f < part.i.length; f += 3) {
      for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) tris[n * 9 + k * 3 + a] = part.v[part.i[f + k] * 3 + a] / 1000;
      const p0: Vec3 = [tris[n * 9], tris[n * 9 + 1], tris[n * 9 + 2]];
      const nrm = cross(sub([tris[n * 9 + 3], tris[n * 9 + 4], tris[n * 9 + 5]], p0), sub([tris[n * 9 + 6], tris[n * 9 + 7], tris[n * 9 + 8]], p0));
      const len = Math.hypot(...nrm) || 1;
      normals[n * 3] = (sign * nrm[0]) / len; normals[n * 3 + 1] = (sign * nrm[1]) / len; normals[n * 3 + 2] = (sign * nrm[2]) / len;
      triPart[n] = pi; triMesh[n] = meshIndex; triFace[n] = f / 3;
      n++;
    }
  });
  const interior = interiorOf(tris, triPart, parts);
  for (const part of parts) {
    if (part.kind === 'armor' || part.kind === 'era' || /exterior/.test(part.name)) continue;
    const middle = [0, 1, 2].map((a) => (part.box.min[a] + part.box.max[a]) / 2) as Vec3;
    if (!PLUG.test(part.name)) { part.room = roomNear(interior, middle); continue; }
    // The breech, gun and sights: the compartment round them, just off the faces of their box.
    for (let a = 0; a < 3 && !part.room; a++)
      for (const side of [part.box.min[a] - 0.06, part.box.max[a] + 0.06]) {
        const probe = [...middle] as Vec3;
        probe[a] = side;
        part.room ||= roomNear(interior, probe, 1);
      }
  }
  return { parts, bvh: new Bvh(tris), tris, triPart, triMesh, triFace, normals, crewParts: parts.flatMap((p, i) => (p.kind === 'crew' ? [i] : [])), interior };
}

/**
 * The vehicle's inside: the armour rasterised on a 5 cm grid, the space outside flooded from the grid's border
 * and what the flood cannot reach and the crew and modules sit in marked inside. The gun and sights close their
 * ports; small gaps between plates (a turret ring) would still let the flood in: it runs on the armour grown by
 * two cells, then takes the grown band back where it borders the outside.
 */
function interiorOf(tris: Float64Array, triPart: Int32Array, parts: GamePart[]): Interior {
  const cell = 0.05, grow = 2, min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
  // The gun and the sights plug the openings they sit in.
  const isWall = (tri: number) => { const p = parts[triPart[tri]]; return p.kind === 'armor' || p.kind === 'era' || PLUG.test(p.name); };
  const total = tris.length / 9;
  for (let i = 0; i < total; i++) if (isWall(i)) for (let k = 0; k < 9; k++) { const a = k % 3; min[a] = Math.min(min[a], tris[i * 9 + k]); max[a] = Math.max(max[a], tris[i * 9 + k]); }
  for (let a = 0; a < 3; a++) { min[a] -= cell * (grow + 2); max[a] += cell * (grow + 2); }
  const dims = [0, 1, 2].map((a) => Math.max(1, Math.ceil((max[a] - min[a]) / cell))) as [number, number, number];
  const size = dims[0] * dims[1] * dims[2], plane = dims[0] * dims[1];
  const index = (x: number, y: number, z: number) => (z * dims[1] + y) * dims[0] + x;
  // Walls: points on every armour triangle at half-cell spacing.
  const wall = new Uint8Array(size);
  for (let i = 0; i < total; i++) {
    if (!isWall(i)) continue;
    const t = i * 9, edge = (p: number, q: number) => Math.hypot(tris[t + q] - tris[t + p], tris[t + q + 1] - tris[t + p + 1], tris[t + q + 2] - tris[t + p + 2]);
    const steps = Math.max(1, Math.ceil(Math.max(edge(0, 3), edge(3, 6), edge(0, 6)) / (cell * 0.5)));
    for (let u = 0; u <= steps; u++)
      for (let v = 0; v <= steps - u; v++) {
        const w = steps - u - v;
        const x = Math.floor(((tris[t] * w + tris[t + 3] * u + tris[t + 6] * v) / steps - min[0]) / cell);
        const y = Math.floor(((tris[t + 1] * w + tris[t + 4] * u + tris[t + 7] * v) / steps - min[1]) / cell);
        const z = Math.floor(((tris[t + 2] * w + tris[t + 5] * u + tris[t + 8] * v) / steps - min[2]) / cell);
        if (x >= 0 && y >= 0 && z >= 0 && x < dims[0] && y < dims[1] && z < dims[2]) wall[index(x, y, z)] = 1;
      }
  }
  const neighbours = (k: number, visit: (n: number) => void) => {
    const x = k % dims[0], y = Math.floor(k / dims[0]) % dims[1], z = Math.floor(k / plane);
    if (x > 0) visit(k - 1); if (x + 1 < dims[0]) visit(k + 1);
    if (y > 0) visit(k - dims[0]); if (y + 1 < dims[1]) visit(k + dims[0]);
    if (z > 0) visit(k - plane); if (z + 1 < dims[2]) visit(k + plane);
  };
  // Armour grown by `grow` cells.
  let thick = wall.slice();
  for (let r = 0; r < grow; r++) {
    const next = thick.slice();
    for (let k = 0; k < size; k++) if (thick[k]) neighbours(k, (n) => { next[n] = 1; });
    thick = next;
  }
  const cells = new Uint8Array(size);
  for (let k = 0; k < size; k++) if (wall[k]) cells[k] = 1;
  const queue = new Int32Array(size), depth = new Uint8Array(size);
  let head = 0, tail = 0;
  // Outside (2): from the border, around the grown armour…
  for (let z = 0; z < dims[2]; z++) for (let y = 0; y < dims[1]; y++) for (let x = 0; x < dims[0]; x++) {
    if (x > 0 && y > 0 && z > 0 && x < dims[0] - 1 && y < dims[1] - 1 && z < dims[2] - 1) continue;
    const k = index(x, y, z);
    if (!thick[k] && cells[k] === 0) { cells[k] = 2; queue[tail++] = k; }
  }
  while (head < tail) neighbours(queue[head++], (n) => { if (!thick[n] && cells[n] === 0) { cells[n] = 2; queue[tail++] = n; } });
  // …then the grown band next to it, back up to the real armour.
  head = 0;
  while (head < tail) {
    const k = queue[head++];
    if (depth[k] >= grow) continue;
    neighbours(k, (n) => { if (thick[n] && !wall[n] && cells[n] === 0) { cells[n] = 2; depth[n] = depth[k] + 1; queue[tail++] = n; } });
  }
  // Inside (3): the space the crew and modules are in, one compartment per space the armour closes off. Firewalls
  // rarely close to the last centimetre, so compartments are told apart on the grown armour; crew stations that the
  // real armour leaves connected (a driver beside the turret basket) stay one fighting compartment.
  const seeds = parts.flatMap((part) => (part.kind === 'armor' || part.kind === 'era' || PLUG.test(part.name) || /exterior/.test(part.name) ? []
    // Exterior fuel tanks and stowage sit in pockets of the add-on armour, not in a compartment.
    : [{ crew: part.kind === 'crew', at: [0, 1, 2].map((a) => Math.floor(((part.box.min[a] + part.box.max[a]) / 2 - min[a]) / cell)) }]));
  /** Compartments as spaces the given armour closes off: a label per cell. */
  const label = (shut: Uint8Array) => {
    const marks = new Int32Array(size);
    let count = 0;
    for (const seed of seeds) {
      // The seat may lie in the grown band: start from the nearest cell clear of it.
      let start = -1;
      for (let r = 0; r <= grow + 1 && start < 0; r++)
        for (let dz = -r; dz <= r && start < 0; dz++) for (let dy = -r; dy <= r && start < 0; dy++) for (let dx = -r; dx <= r && start < 0; dx++) {
          const x = seed.at[0] + dx, y = seed.at[1] + dy, z = seed.at[2] + dz;
          if (x < 0 || y < 0 || z < 0 || x >= dims[0] || y >= dims[1] || z >= dims[2]) continue;
          const k = index(x, y, z);
          if (marks[k]) start = -2;
          else if (cells[k] === 0 && !shut[k]) start = k;
        }
      if (start < 0) continue;
      count++;
      head = tail = 0;
      marks[start] = count; queue[tail++] = start;
      while (head < tail) neighbours(queue[head++], (n) => { if (!marks[n] && cells[n] === 0 && !shut[n]) { marks[n] = count; queue[tail++] = n; } });
    }
    return marks;
  };
  const near = (marks: Int32Array, at: number[]) => {
    for (let r = 0; r <= grow + 1; r++)
      for (let dz = -r; dz <= r; dz++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const x = at[0] + dx, y = at[1] + dy, z = at[2] + dz;
        if (x < 0 || y < 0 || z < 0 || x >= dims[0] || y >= dims[1] || z >= dims[2]) continue;
        const k = index(x, y, z);
        if (marks[k]) return marks[k];
      }
    return 0;
  };
  const rooms = label(thick), loose = label(wall);
  // Crew compartments joined by the real armour become one.
  const joined = new Map<number, number>(), merge = new Map<number, number>();
  for (const seed of seeds) {
    if (!seed.crew) continue;
    const tight = near(rooms, seed.at), open = near(loose, seed.at);
    if (!tight || !open) continue;
    const first = joined.get(open);
    if (first === undefined) joined.set(open, tight);
    else if (first !== tight) merge.set(tight, first);
  }
  if (merge.size) for (let k = 0; k < size; k++) if (merge.has(rooms[k])) rooms[k] = merge.get(rooms[k])!;
  // The band next to the armour joins the compartment it borders.
  head = tail = 0;
  depth.fill(0);
  for (let k = 0; k < size; k++) if (rooms[k]) { cells[k] = 3; queue[tail++] = k; }
  while (head < tail) {
    const k = queue[head++];
    if (depth[k] >= grow) continue;
    neighbours(k, (n) => { if (cells[n] === 0 && !wall[n]) { cells[n] = 3; rooms[n] = rooms[k]; depth[n] = depth[k] + 1; queue[tail++] = n; } });
  }
  return { min, cell, dims, cells, rooms };
}
interface Interior { min: Vec3; cell: number; dims: [number, number, number]; cells: Uint8Array; rooms: Int32Array }
/** The compartment at a point (0: none), looking a few cells round it (a part's middle can sit in its own shell). */
function roomNear(interior: Interior, p: Vec3, reach = 2) {
  const { min, cell, dims, rooms } = interior;
  const c = [0, 1, 2].map((a) => Math.floor((p[a] - min[a]) / cell));
  for (let r = 0; r <= reach; r++)
    for (let dz = -r; dz <= r; dz++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = c[0] + dx, y = c[1] + dy, z = c[2] + dz;
      if (x < 0 || y < 0 || z < 0 || x >= dims[0] || y >= dims[1] || z >= dims[2]) continue;
      const k = (z * dims[1] + y) * dims[0] + x;
      if (rooms[k]) return rooms[k];
    }
  return 0;
}
/** Whether a point is in the vehicle (cells: 1 armour, 2 outside, 3 inside, 0 inside a closed armour block). */
function insideAt(interior: Interior, p: Vec3) {
  const { min, cell, dims, cells } = interior;
  const x = Math.floor((p[0] - min[0]) / cell), y = Math.floor((p[1] - min[1]) / cell), z = Math.floor((p[2] - min[2]) / cell);
  if (x < 0 || y < 0 || z < 0 || x >= dims[0] || y >= dims[1] || z >= dims[2]) return false;
  return cells[(z * dims[1] + y) * dims[0] + x] === 3;
}

/** The grid cell's state at a point (1 armour, 2 outside, 3 inside, 0 inside a closed armour block). */
function cellAt(interior: Interior, p: Vec3) {
  const { min, cell, dims, cells } = interior;
  const x = Math.floor((p[0] - min[0]) / cell), y = Math.floor((p[1] - min[1]) / cell), z = Math.floor((p[2] - min[2]) / cell);
  if (x < 0 || y < 0 || z < 0 || x >= dims[0] || y >= dims[1] || z >= dims[2]) return 2;
  return cells[(z * dims[1] + y) * dims[0] + x];
}
/** The point of a triangle nearest to `p` (Ericson, Real-Time Collision Detection 5.1.5). */
function closestOnTriangle(p: Vec3, a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, ab, d1 / (d1 - d3));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, sub(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6)));
  const denom = 1 / (va + vb + vc);
  return add(add(a, ab, vb * denom), ac, vc * denom);
}

// ---------- ray queries ----------
/** Bounding-volume hierarchy over the mesh triangles; returns every hit along a ray. */
export class Bvh {
  private bounds: Float64Array;
  private left: Int32Array;
  private right: Int32Array;
  private first: Int32Array;
  private count: Int32Array;
  private order: Int32Array;
  private nodes = 0;
  constructor(private tris: Float64Array) {
    const total = tris.length / 9, centre = new Float64Array(total * 3);
    for (let i = 0; i < total; i++) for (let a = 0; a < 3; a++) centre[i * 3 + a] = (tris[i * 9 + a] + tris[i * 9 + 3 + a] + tris[i * 9 + 6 + a]) / 3;
    const capacity = Math.max(1, total * 2);
    this.bounds = new Float64Array(capacity * 6);
    this.left = new Int32Array(capacity).fill(-1); this.right = new Int32Array(capacity).fill(-1);
    this.first = new Int32Array(capacity); this.count = new Int32Array(capacity);
    this.order = Int32Array.from({ length: total }, (_, i) => i);
    const build = (start: number, end: number): number => {
      const node = this.nodes++, b = this.bounds, o = node * 6;
      b[o] = b[o + 1] = b[o + 2] = Infinity; b[o + 3] = b[o + 4] = b[o + 5] = -Infinity;
      for (let i = start; i < end; i++) {
        const t = this.order[i] * 9;
        for (let k = 0; k < 9; k += 3) for (let a = 0; a < 3; a++) { b[o + a] = Math.min(b[o + a], tris[t + k + a]); b[o + 3 + a] = Math.max(b[o + 3 + a], tris[t + k + a]); }
      }
      if (end - start <= 6) { this.first[node] = start; this.count[node] = end - start; return node; }
      const axis = [0, 1, 2].reduce((best, a) => (b[o + 3 + a] - b[o + a] > b[o + 3 + best] - b[o + best] ? a : best), 0);
      const slice = Array.from(this.order.subarray(start, end)).sort((x, y) => centre[x * 3 + axis] - centre[y * 3 + axis]);
      this.order.set(slice, start);
      const mid = (start + end) >> 1;
      this.left[node] = build(start, mid);
      this.right[node] = build(mid, end);
      return node;
    };
    if (total) build(0, total);
  }
  /** Every triangle hit with 0 < t ≤ tmax: [t, triangle]. */
  hits(o: Vec3, d: Vec3, tmax: number, out: [number, number][] = []) {
    if (!this.nodes) return out;
    const inv = [1 / d[0], 1 / d[1], 1 / d[2]], b = this.bounds, tris = this.tris;
    const stack = [0];
    while (stack.length) {
      const node = stack.pop()!, k = node * 6;
      let lo = 0, hi = tmax, miss = false;
      for (let a = 0; a < 3 && !miss; a++) {
        if (!Number.isFinite(inv[a])) { if (o[a] < b[k + a] || o[a] > b[k + 3 + a]) miss = true; continue; }
        let t0 = (b[k + a] - o[a]) * inv[a], t1 = (b[k + 3 + a] - o[a]) * inv[a];
        if (t0 > t1) [t0, t1] = [t1, t0];
        lo = Math.max(lo, t0); hi = Math.min(hi, t1);
        if (lo > hi + 1e-9) miss = true;
      }
      if (miss) continue;
      if (this.left[node] >= 0) { stack.push(this.left[node], this.right[node]); continue; }
      for (let i = this.first[node], end = i + this.count[node]; i < end; i++) {
        const tri = this.order[i], t = tri * 9;
        const e1x = tris[t + 3] - tris[t], e1y = tris[t + 4] - tris[t + 1], e1z = tris[t + 5] - tris[t + 2];
        const e2x = tris[t + 6] - tris[t], e2y = tris[t + 7] - tris[t + 1], e2z = tris[t + 8] - tris[t + 2];
        const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-14) continue;
        const f = 1 / det, sx = o[0] - tris[t], sy = o[1] - tris[t + 1], sz = o[2] - tris[t + 2];
        const u = (sx * px + sy * py + sz * pz) * f;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
        const v = (d[0] * qx + d[1] * qy + d[2] * qz) * f;
        if (v < 0 || u + v > 1) continue;
        const dist = (e2x * qx + e2y * qy + e2z * qz) * f;
        if (dist > 1e-6 && dist <= tmax) out.push([dist, tri]);
      }
    }
    return out;
  }
  /**
   * The triangle nearest a point within `reach`, of those `rank` gives a rank (≥ 0) to; equally near ones go to the
   * lower rank, then the lower triangle.
   */
  nearest(p: Vec3, reach: number, rank: (tri: number) => number) {
    let best: { dist: number; tri: number; rank: number; point: Vec3 } | undefined;
    if (!this.nodes) return best;
    const b = this.bounds, tris = this.tris, stack = [0];
    while (stack.length) {
      const node = stack.pop()!, k = node * 6;
      let gap = 0;
      for (let a = 0; a < 3; a++) { const d = Math.max(b[k + a] - p[a], 0, p[a] - b[k + 3 + a]); gap += d * d; }
      // (A hair of slack keeps faces exactly as near as the best in play for the tie-break.)
      if (Math.sqrt(gap) > (best ? best.dist : reach) + 1e-9) continue;
      if (this.left[node] >= 0) { stack.push(this.left[node], this.right[node]); continue; }
      for (let i = this.first[node], end = i + this.count[node]; i < end; i++) {
        const tri = this.order[i], r = rank(tri);
        if (r < 0) continue;
        const t = tri * 9;
        const point = closestOnTriangle(p, [tris[t], tris[t + 1], tris[t + 2]], [tris[t + 3], tris[t + 4], tris[t + 5]], [tris[t + 6], tris[t + 7], tris[t + 8]]);
        const dist = Math.hypot(...sub(point, p));
        if (dist > reach) continue;
        if (!best || dist < best.dist || (dist === best.dist && (r < best.rank || (r === best.rank && tri < best.tri)))) best = { dist, tri, rank: r, point };
      }
    }
    return best;
  }
}

/** Entry into one part along a ray: where, the cosine with its face, its outward normal and where the ray leaves it. */
export interface Crossing { t: number; part: number; cos: number; n: Vec3; exit?: number; tri: number }
export function crossings(target: GameTarget, o: Vec3, d: Vec3, tmax: number): Crossing[] {
  const raw = target.bvh.hits(o, d, tmax).sort((a, b) => a[0] - b[0]);
  const out: Crossing[] = [], open = new Map<number, Crossing>();
  let last: [number, number, boolean] | undefined;
  for (const [t, tri] of raw) {
    const part = target.triPart[tri], N = target.normals;
    const n: Vec3 = [N[tri * 3], N[tri * 3 + 1], N[tri * 3 + 2]], dn = dot(d, n), entering = dn < 0;
    // A ray through an edge meets both of its triangles.
    if (last && last[1] === part && last[2] === entering && Math.abs(last[0] - t) < 1e-5) continue;
    last = [t, part, entering];
    if (entering) {
      if (open.has(part)) continue;
      const c: Crossing = { t, part, cos: Math.abs(dn), n, tri };
      open.set(part, c);
      out.push(c);
    } else {
      const c = open.get(part);
      if (c) { c.exit = t; open.delete(part); }
    }
  }
  return out;
}

// ---------- a part's protection and damage for one damage type ----------
const QUALITY: Record<DamageType, string[]> = {
  generic: ['genericArmorQuality'], genericLongRod: ['genericLongRodArmorQuality', 'genericArmorQuality'], cumulative: ['cumulativeArmorQuality'],
  explosion: ['explosionArmorQuality'], shatter: ['shatterArmorQuality'], secondaryShatter: ['secondaryShatterArmorQuality', 'shatterArmorQuality'], pressure: [],
};
const CAP: Record<DamageType, string[]> = {
  generic: ['genericEffectiveThicknessMax'], genericLongRod: ['genericLongRodEffectiveThicknessMax', 'genericEffectiveThicknessMax'], cumulative: ['cumulativeEffectiveThicknessMax'],
  explosion: ['explosionEffectiveThicknessMax'], shatter: ['shatterEffectiveThicknessMax'], secondaryShatter: ['secondaryShatterEffectiveThicknessMax', 'shatterEffectiveThicknessMax'], pressure: [],
};
const MULT: Record<DamageType, string[]> = {
  generic: ['genericDamageMult'], genericLongRod: ['genericLongRodDamageMult', 'genericDamageMult'], cumulative: ['cumulativeDamageMult'],
  explosion: ['explosionDamageMult'], shatter: ['shatterDamageMult'], secondaryShatter: ['secondaryShatterDamageMult'], pressure: ['pressureDamageMult'],
};
type MaterialProperties = Pick<GamePart, 'props' | 'cls'>;
function lookup(part: MaterialProperties, keys: string[]) {
  for (const key of keys) { const v = num(part.props[key]) ?? num(part.cls[key]); if (v !== undefined) return v; }
  return undefined;
}
const quality = (part: MaterialProperties, type: DamageType) => lookup(part, QUALITY[type]) ?? num(part.props.armorQuality) ?? num(part.cls.armorQuality) ?? 1;
const cap = (part: MaterialProperties, type: DamageType) => lookup(part, CAP[type]) ?? num(part.props.armorEffectiveThicknessMax);

function materialEquivalent(thickness: number, part: MaterialProperties, type: DamageType) {
  return Math.min(thickness * quality(part, type), cap(part, type) ?? Infinity);
}

/** Nominal values for the model viewer, using the game's material fields. */
export function nominalArmorProtection(thickness: number, props: MaterialProperties['props'], cls: ArmorClass) {
  const part = { props, cls };
  return {
    kinetic: materialEquivalent(thickness, part, 'generic'),
    cumulative: materialEquivalent(thickness, part, 'cumulative'),
  };
}
// Overpressure harms only the parts that take it (the crew: pressureDamageMult, 0 by default).
const damageMult = (part: GamePart, type: DamageType) => lookup(part, MULT[type]) ?? (type === 'pressure' ? 0 : 1);
export interface Against { type: DamageType; caliber?: number; slope?: string | null; byNormal?: boolean; model: DamageModel }
/** Effective thickness (mm) a part puts up along a crossing. */
export function effective(part: GamePart, c: Crossing, against: Against) {
  const angle = deg(Math.acos(clamp(c.cos, 0, 1)));
  let mm: number;
  if (part.solid && c.exit !== undefined) mm = (c.exit - c.t) * 1000 * (against.byNormal ? c.cos : 1);
  else if (against.byNormal) mm = part.t;
  else if ((against.type === 'generic' || against.type === 'genericLongRod') && against.slope && (against.caliber ?? 0) >= against.model.k.minSlopeCaliber)
    mm = part.t * slopeEffect(against.model, against.slope, angle, (against.caliber ?? 0) / Math.max(part.t, 0.5));
  else mm = part.t / Math.max(c.cos, 0.05);
  return materialEquivalent(mm, part, against.type);
}
/** What crossing a module costs a projectile. */
function passCost(part: GamePart, type: DamageType) {
  const mm = part.through * quality(part, type), limit = cap(part, type);
  return limit !== undefined ? Math.min(mm, limit) : mm;
}

// ---------- labels ----------
const MODULE_LABELS: [RegExp, string][] = [
  [/^ammo_/, '弹药'], [/^fuel_tank/, '油箱'], [/^engine/, '发动机'], [/^transmission/, '传动装置'], [/^cannon_breech/, '炮闩'], [/^autoloader/, '自动装弹机'],
  [/^gun_barrel/, '炮管'], [/^drive_turret_h/, '炮塔水平驱动'], [/^drive_turret_v/, '火炮俯仰驱动'], [/^turret_hydraulics/, '炮塔液压系统'], [/^fire_control/, '火控系统'],
  [/^power_system|^auxiliary_power/, '电源'], [/^radio_station/, '电台'], [/^radiator/, '散热器'], [/^driver_controls/, '驾驶操纵装置'], [/^optic|^commander_panoramic/, '光学设备'],
  [/^track/, '履带'], [/^wheel/, '负重轮'], [/^ex_era|era/, '爆炸反应装甲'], [/spall_liner/, '防崩落内衬'], [/^gun_mask/, '防盾'], [/^composite/, '复合装甲'], [/screen|ex_armor/, '附加装甲'],
];
function partLabel(part: GamePart) {
  if (part.kind === 'crew') return ROLE_LABELS[part.role ?? ''] ?? '乘员';
  return MODULE_LABELS.find(([pattern]) => pattern.test(part.name))?.[1] ?? '装甲';
}
const TYPE_LABELS: Record<DamageType, string> = { generic: '弹体', genericLongRod: '弹芯', cumulative: '金属射流', explosion: '爆炸冲击', shatter: '弹体破片', secondaryShatter: '二次破片', pressure: '超压' };

// ---------- compartments and plates near a burst ----------
/** A compartment of the hull proper: one the crew or the engine sits in (not a pocket round a single module). */
function hullRoom(target: GameTarget, room: number) {
  return room > 0 && target.parts.some((p) => p.room === room && (p.kind === 'crew' || /^(?:engine|transmission)/.test(p.name)));
}
/** A hole the blast broke in a plate (the part, where, and the way into the vehicle): fragments pass it there. */
type Breach = { part: number; point: Vec3; into: Vec3 };
/** The armour face nearest a point, within `reach`: the plate "normal to the epicentre". */
function nearestArmourTo(target: GameTarget, p: Vec3, reach: number) {
  const { parts, triPart, normals: N } = target;
  // Equally near faces go to the first part, then its first face.
  const hit = target.bvh.nearest(p, reach, (tri) => { const pi = triPart[tri], kind = parts[pi].kind; return kind === 'armor' || kind === 'era' ? pi : -1; });
  if (!hit) return undefined;
  const { tri } = hit;
  return { part: triPart[tri], point: hit.point, normal: [N[tri * 3], N[tri * 3 + 1], N[tri * 3 + 2]] as Vec3, dist: hit.dist };
}
/** The compartment just behind a breached plate (0 when an air gap or a further plate comes first). */
function roomBehindPlate(target: GameTarget, point: Vec3, into: Vec3) {
  let past = false;
  for (let step = 0.005; step <= 0.6; step += 0.01) {
    const q = add(point, into, step), cell = cellAt(target.interior, q);
    if (cell === 3) return roomNear(target.interior, q, 0);
    if (cell === 2) { if (step > 0.03) return 0; continue; }
    if (cell === 1 && past) return 0;
    if (cell !== 1) past = true;
  }
  return 0;
}

// ---------- the shot ----------
export interface GameShot { target: GameTarget; model: TankModel; damage: DamageModel; shell: Shell; bullet: GameBullet }
interface PartState { damage: number; dead: boolean; fire: boolean; expl: boolean }

export function simulateGame(shot: GameShot, range: number, origin: Vec3, rawDir: Vec3, seed = 1): ShotResult {
  const { target, model, damage: dm, shell, bullet } = shot;
  const rnd = random(seed), log: string[] = [];
  const parts = target.parts;
  const states = new Map<number, PartState>();
  const state = (pi: number) => states.get(pi) ?? states.set(pi, { damage: 0, dead: false, fire: false, expl: false }).get(pi)!;
  const segments: Segment[] = [], explosions: ShotResult['explosions'] = [], pressures: NonNullable<ShotResult['pressure']> = [];
  /** Parts an explosion (its blast or fragments) damaged, while one is being worked out. */
  let blastHits: Set<number> | null = null;
  const kind = kindOf(bullet);
  const caliber = bullet.c;
  let fatal = false, vented = false;
  const dir = normalize(rawDir);
  const rays = { count: 0, limit: 2500 };

  // Damage to one part, and what the vehicle file says follows (fire, explosion, destroyed neighbours).
  const hitPart = (pi: number, type: DamageType, raw: number, chance: { fire?: number; expl?: number } = {}) => {
    const part = parts[pi], st = state(pi);
    const amount = raw * damageMult(part, type);
    if (!(amount > 0) || st.dead && part.kind !== 'crew') return;
    st.damage += amount;
    blastHits?.add(pi);
    const fx = part.effects;
    const matches = (e: HitEffect) => (!e.types || e.types.includes(type)) && !e.not?.includes(type);
    if (fx && !st.dead) {
      const entry = fx.hit.filter((e) => matches(e) && e.dmg <= amount).sort((a, b) => b.dmg - a.dmg)[0];
      if (entry) {
        if (entry.expl > 0 && rnd() < Math.min(1, entry.expl * (part.kind === 'fuel' ? chance.expl ?? 1 : 1))) explodePart(pi, type);
        if (entry.fire > 0 && amount >= part.fireHp && rnd() < Math.min(1, entry.fire * (chance.fire ?? 1))) setFire(pi);
      }
    }
    if (!st.dead && st.damage >= part.hp) {
      st.dead = true;
      if (fx) {
        const kill = fx.kill.filter(matches);
        for (const k of kill.length ? [kill[0]] : []) {
          const total = k.fire + k.expl + (k.none ?? 0);
          if (total <= 0) continue;
          const pick = rnd() * Math.max(total, 1);
          if (pick < k.expl) explodePart(pi, type);
          else if (pick < k.expl + k.fire) setFire(pi);
        }
        for (const name of fx.chain) { const other = parts.findIndex((p) => p.name === name); if (other >= 0) state(other).dead = true; }
      }
    }
  };
  const setFire = (pi: number) => {
    const st = state(pi);
    if (st.fire) return;
    st.fire = true;
    log.push(`${partLabel(parts[pi])}起火`);
  };
  const explodePart = (pi: number, type: DamageType) => {
    const part = parts[pi], st = state(pi);
    if (st.expl) return;
    st.expl = true; st.dead = true;
    if (part.kind === 'ammo') {
      if (part.fatal) { fatal = true; log.push(`弹药被${TYPE_LABELS[type]}引爆殉爆`); }
      else { vented = true; log.push(`弹药被${TYPE_LABELS[type]}引爆，该弹药架带泄压设计，向外泄压`); }
    } else if (part.kind === 'fuel') { st.fire = true; log.push('油箱爆燃'); }
    else st.fire = true;
  };

  // A fragment (secondary shatter or shell fragment): its penetration and damage fade from the first to the second
  // value over its reach; it spends penetration on armour and modules and damages what it meets.
  const shard = (from: Vec3, d: Vec3, reach: number, pen: number[], hurt: number[], type: DamageType, fireMult: number, kindOfPath: Segment['kind'], breach?: Breach) => {
    if (rays.count++ > rays.limit) return;
    const list = crossings(target, add(from, d, 0.002), d, reach);
    let used = 0, restrain = 1, stop = reach;
    for (const c of list) {
      const f = clamp(c.t / reach, 0, 1), left = lerp(pen[0], pen[1] ?? pen[0], f) - used;
      if (left <= 0) { stop = c.t; break; }
      const part = parts[c.part];
      if (part.kind === 'armor' || part.kind === 'era') {
        // The hole a blast broke lets its fragments through.
        if (breach && c.part === breach.part && Math.hypot(...sub(add(from, d, c.t), breach.point)) < 0.25) continue;
        const eff = effective(part, c, { type, model: dm });
        if (left < eff) { stop = c.t; break; }
        used += eff;
      } else {
        hitPart(c.part, type, lerp(hurt[0], hurt[1] ?? hurt[0], f) * restrain, { fire: fireMult });
        used += passCost(part, type);
        restrain *= 1 - part.restrain;
      }
    }
    segments.push({ from, to: add(from, d, stop + 0.002), kind: kindOfPath });
  };
  /** A random direction between `a0` and `a1` degrees off `axis`. */
  const coneBand = (axis: Vec3, a0: number, a1: number): Vec3 => {
    const helper: Vec3 = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = normalize(cross(axis, helper)), v = cross(axis, u);
    const c0 = Math.cos((a0 * Math.PI) / 180), c1 = Math.cos((a1 * Math.PI) / 180), c = lerp(c0, c1, rnd()), s = Math.sqrt(Math.max(0, 1 - c * c)), phi = rnd() * Math.PI * 2;
    return normalize(add(add(scale(axis, c), u, s * Math.cos(phi)), v, s * Math.sin(phi)));
  };
  const round = (x: number) => Math.floor(x) + (rnd() < x - Math.floor(x) ? 1 : 0);
  /** Secondary shatters thrown off the back of a penetrated part (the round's preset). */
  const spall = (presetName: string | null | undefined, at: Vec3, axis: Vec3, plateNormal: Vec3, residual: number, ratio: number, fireMult = 1) => {
    const preset = presetName ? dm.shatters[presetName] : undefined;
    if (!preset) return 0;
    const count = ramp(preset.count, residual) * ramp(preset.ratio, ratio), penMult = ramp(preset.pen, residual), hurtMult = ramp(preset.dmg, residual);
    const centre = preset.normal ? scale(plateNormal, -1) : axis;
    const minSin = Math.sin((dm.k.minShatterAngle * Math.PI) / 180);
    let thrown = 0;
    for (const section of preset.sections) {
      const n = round(section.n * count);
      for (let i = 0; i < n; i++) {
        let d = coneBand(centre, section.a[0], section.a[1]);
        // Into the vehicle and not along the armour's own face.
        for (let k = 0; k < 4 && dot(d, plateNormal) > -minSin; k++) d = coneBand(centre, section.a[0], section.a[1]);
        if (dot(d, plateNormal) > -minSin) continue;
        shard(at, d, section.d, section.p.map((p) => p * penMult), section.h.map((h) => h * hurtMult), 'secondaryShatter', section.f * fireMult, 'spall');
        thrown++;
      }
    }
    return thrown;
  };
  const isHull = (room: number) => hullRoom(target, room);
  const nearestArmour = (p: Vec3, reach: number) => nearestArmourTo(target, p, reach);
  const roomBehind = (point: Vec3, into: Vec3) => roomBehindPlate(target, point, into);
  /**
   * The filler going off — the game's high-explosive effect. The blast breaks the armour it goes off against,
   * or the plate nearest it (within the explosion's core radius), when that plate is no thicker than its
   * penetration: a breach. Its shock damages the parts in range (full within the inner radius, nothing at the
   * outer one) that no armour but the breach shields; inside the vehicle only within the inner radius of the
   * compartment it went off in or broke into (beyond, the fragments and the overpressure act). Its fragments
   * fly; those that reach the breach pass it. Overpressure (rounds that have it):
   * when the blast or its fragments damage a module inside a compartment (not just the gun), the crew of that
   * compartment take the shock wave's damage by their distance; crew outside the armour (open vehicles) take it
   * directly. Returns whether the blast got in, whether it or its fragments harmed a module inside, and the
   * armour it had to beat.
   */
  const explode = (centre: Vec3, travel: Vec3, contact?: { part: number; crossing: Crossing; point: Vec3 }) => {
    const tnt = tntOf(dm, bullet);
    const reached = { inside: false, struck: false, shield: Infinity, pen: 0 };
    if (!(tnt > 0)) return reached;
    const s = dm.explosive.splash;
    const inner = interp(s.inner, tnt, 0.2), outer = interp(s.outer, tnt, 1), blastPen = interp(s.pen, tnt, 5), blast = interp(s.dmg, tnt, 50);
    const core = interp(s.core, tnt, inner);
    reached.pen = blastPen;
    explosions.push({ center: centre, radius: clamp(inner * 2, 0.3, 2.5) });
    log.push(`装药爆炸（TNT 当量 ${tnt.toFixed(2)} 千克）：高爆穿深 ${Math.round(blastPen)} 毫米，冲击杀伤半径 ${inner.toFixed(2)}–${outer.toFixed(2)} 米`);
    const thickness = (pi: number, c: Crossing) => effective(parts[pi], c, { type: 'explosion', byNormal: true, model: dm });
    // Where the blast gets in.
    let room = cellAt(target.interior, centre) === 3 ? roomNear(target.interior, centre, 0) : 0;
    let breach: Breach | undefined;
    if (room) { reached.inside = true; reached.shield = 0; }
    else {
      const tries: (Breach & { eff: number })[] = [];
      if (contact && (parts[contact.part].kind === 'armor' || parts[contact.part].kind === 'era'))
        tries.push({ part: contact.part, point: contact.point, into: travel, eff: thickness(contact.part, contact.crossing) });
      const near = nearestArmour(centre, core);
      if (near && near.part !== contact?.part)
        tries.push({ part: near.part, point: near.point, into: scale(near.normal, -1), eff: thickness(near.part, { t: 0, part: near.part, cos: 1, n: near.normal, tri: -1 }) });
      // Of the plates it breaks, the one that opens into a compartment.
      for (const plate of tries) {
        reached.shield = Math.min(reached.shield, plate.eff);
        if (plate.eff > blastPen) continue;
        const behind = roomBehind(plate.point, plate.into);
        if (!breach || (behind && !room)) { breach = { part: plate.part, point: plate.point, into: plate.into }; room = behind; }
        if (room) break;
      }
      if (breach) {
        const plate = parts[breach.part];
        log.push(`高爆效果击穿${partLabel(plate)}（${plate.name.replace(/_dm$/, '')}，${Math.round(tries.find((t) => t.part === breach!.part)!.eff)} 毫米），形成破口${room ? '，冲击波进入车内' : '，其后仍有间隙或装甲'}`);
        if (room) reached.inside = true;
      }
      if (!breach && Number.isFinite(reached.shield)) log.push(`装甲 ${Math.round(reached.shield)} 毫米厚于高爆穿深，未形成破口`);
    }
    const shieldOn = (from: Vec3, d: Vec3, span: number) => {
      let shield = 0;
      for (const c of crossings(target, from, d, span)) {
        const p = parts[c.part];
        if ((p.kind === 'armor' || p.kind === 'era') && !(breach && c.part === breach.part)) shield += thickness(c.part, c);
      }
      return shield;
    };
    blastHits = new Set();
    parts.forEach((part, pi) => {
      if (part.kind === 'armor' || part.kind === 'era') return;
      const point: Vec3 = [0, 1, 2].map((a) => clamp(centre[a], part.box.min[a], part.box.max[a])) as Vec3;
      const gap = Math.hypot(...sub(point, centre));
      if (gap > outer) return;
      if (part.room && (!reached.inside || part.room !== room || gap > inner)) return;
      // Nothing but the breach between (to the part's middle: a box corner can stick out of the armour).
      const middle: Vec3 = [0, 1, 2].map((a) => (part.box.min[a] + part.box.max[a]) / 2) as Vec3;
      const span = Math.hypot(...sub(middle, centre));
      if (span > 0.02 && shieldOn(centre, normalize(sub(middle, centre)), span) > 0) return;
      hitPart(pi, 'explosion', blast * (gap <= inner ? 1 : 1 - (gap - inner) / Math.max(outer - inner, 1e-3)));
    });
    // Shell fragments: the filler type's table by filling ratio, spread over the bullet's angle segments.
    const fill = bullet.ex ? bullet.ex[1] / bullet.m : 0;
    const params = [...dm.explosive.frag].reverse().find((f) => f.fill <= fill) ?? dm.explosive.frag[0];
    if (params) {
      const body = Math.max(bullet.m - (bullet.ex?.[1] ?? 0), 0.01);
      const base = interp(params.count, body, 20), reach = interp(params.radius, tnt, 2), pen = interp(params.pen, tnt, 4), hurt = interp(params.dmg, tnt, 8);
      const segmentsOf = bullet.fr?.[1].length ? bullet.fr[1] : [[0, 180, 1, 1, 1, 1] as [number, number, number, number, number, number]];
      const portion = bullet.fr?.[0] ?? 1;
      const wanted = segmentsOf.map((seg) => base * portion * seg[2]);
      const total = wanted.reduce((a, b) => a + b, 0);
      // Traced fragments are capped; each stands for several when there are more.
      const traced = Math.min(total, 160);
      segmentsOf.forEach((seg, k) => {
        const n = round((wanted[k] / Math.max(total, 1)) * traced);
        for (let i = 0; i < n; i++) {
          const d = coneBand(travel, seg[0], Math.min(seg[1], 180));
          shard(centre, d, Math.min(reach * seg[3], 8), [pen * seg[4], pen * seg[4] * 0.5], [hurt * seg[5], hurt * seg[5] * 0.5], 'shatter', 1, 'fragment', breach);
        }
      });
    }
    const hit = blastHits;
    blastHits = null;
    // Overpressure.
    const P = dm.explosive.pressure;
    if (!P) return reached;
    if (!bullet.pd) {
      reached.struck = [...hit].some((pi) => !PLUG.test(parts[pi].name) && isHull(parts[pi].room));
      if (reached.inside) log.push('该弹种没有超压效果（APHE 类需装药不少于 170 克 TNT 当量）');
      return reached;
    }
    const struck = new Set<number>();
    for (const pi of hit) {
      const p = parts[pi];
      if (p.room && !PLUG.test(p.name)) struck.add(p.room);
    }
    reached.struck = [...struck].some(isHull);
    const open = dm.explosive.pressureOpen ?? P;
    const inP = interp(P.inner, tnt, 1), outP = interp(P.outer, tnt, 2), hurtP = interp(P.dmg, tnt, 40);
    const inO = interp(open.inner, tnt, 1), outO = interp(open.outer, tnt, 2), hurtO = interp(open.dmg, tnt, 40);
    let felt = 0;
    for (const pi of target.crewParts) {
      const part = parts[pi];
      const point: Vec3 = [0, 1, 2].map((a) => clamp(centre[a], part.box.min[a], part.box.max[a])) as Vec3;
      const gap = Math.hypot(...sub(point, centre));
      const [a, b, h] = part.room ? [inP, outP, hurtP] : [inO, outO, hurtO];
      if (gap > b || (part.room && !struck.has(part.room))) continue;
      hitPart(pi, 'pressure', h * (gap <= a ? 1 : 1 - (gap - a) / Math.max(b - a, 1e-3)));
      felt++;
    }
    if (felt) {
      pressures.push({ center: centre, radius: inP });
      log.push(struck.size
        ? `超压：高爆效果损伤了舱室内的模块，该舱室 ${inP.toFixed(1)} 米内的乘员受 ${Math.round(hurtP)} 点伤害（乘员耐久一般为 40），${outP.toFixed(1)} 米处衰减为零；${felt} 名乘员在范围内`
        : `超压：冲击波直接作用于装甲外的乘员（${felt} 名在范围内）`);
    } else if (struck.size) log.push('高爆效果损伤了舱室内的模块，但该舱室没有乘员在冲击波范围内');
    else if (reached.inside) log.push('冲击波进入车内，但未损伤舱室内的模块，没有触发超压');
    return reached;
  };

  // ---- the round's path ----
  const result: ShotResult = { outcome: 'miss', segments, explosions, pressure: pressures, modules: {}, verdict: 'noEffect', summary: '未命中车辆', log, crewKilled: 0, crewTotal: 0, ammoDetonated: false, fire: false, game: true };
  const path = crossings(target, origin, dir, 80);
  const firstIndex = path.findIndex((c) => parts[c.part].kind !== 'crew');
  if (firstIndex < 0) return finish(result);
  const first = path[firstIndex];
  const hitPoint = add(origin, dir, first.t);
  segments.push({ from: add(hitPoint, dir, -Math.min(first.t, 6)), to: hitPoint, kind: 'shell' });
  const firstPart = parts[first.part];
  const angle = deg(Math.acos(clamp(first.cos, 0, 1)));
  const mesh = model.mesh?.[target.triMesh[first.tri]];
  const zone: Zone = mesh?.zones?.[target.triFace[first.tri]] ?? meshZone(firstPart.name, mesh?.part.t === 1, first.n, hitPoint);
  // Penetration varies shot to shot by the game's spread (pierceDispersion: ±5 %).
  const spread = kind === 'cumulative' || kind === 'hesh' ? dm.k.cumulativePierce ?? 0.05 : dm.k.pierce ?? 0.05;
  const power0 = armorPower(bullet, range, dm, shell.distances.map((d, i) => [d, shell.table[i]?.[0] ?? 0]) as Points) * (1 + spread * (2 * rnd() - 1));
  const speed0 = speedAt(bullet, range);
  log.push(`命中${ZONE_LABELS[zone]}（${partLabel(firstPart)} ${firstPart.name}），入射角 ${angle.toFixed(1)}°；${kind === 'cumulative' ? '射流穿深' : kind === 'hesh' ? '碎甲穿深' : kind === 'he' ? '装药' : '该距离穿深'}${kind === 'he' ? ` TNT 当量 ${tntOf(dm, bullet).toFixed(2)} 千克` : ` ${Math.round(power0)} 毫米`}`);
  const hit: NonNullable<ShotResult['hit']> = { plate: firstPart.name, zone, point: hitPoint, angle, armor: 0, pen: power0, margin: 0, measured: true };
  result.hit = hit;

  if (kind === 'he') {
    // High explosive goes off on the armour; its blast gets inside only through armour it can penetrate.
    const blast = explode(add(hitPoint, dir, -0.05), dir, { part: first.part, crossing: first, point: hitPoint });
    hit.pen = blast.pen;
    hit.armor = Number.isFinite(blast.shield) ? blast.shield : effective(firstPart, first, { type: 'explosion', byNormal: true, model: dm });
    hit.margin = hit.pen - hit.armor;
    result.outcome = blast.inside || blast.struck ? 'pen' : 'noPen';
    return finish(result);
  }

  const type: DamageType = kind === 'longRod' ? 'genericLongRod' : kind === 'cumulative' || kind === 'hesh' ? 'cumulative' : 'generic';
  const against: Against = { type, caliber, slope: kind === 'kinetic' || kind === 'longRod' ? bullet.pr[1] : null, model: dm };
  /** Inside the vehicle (enclosed by its armour), just past a point along the path. */
  const enclosed = (p: Vec3) => [0.01, 0.04, 0.08].some((step) => insideAt(target.interior, add(p, dir, step)));
  let power = power0, outside = true, arrayArmor = 0, ricocheted = false;
  let lastEnd = first.t, armed = false, armedAt = 0, exploded = false;
  const layers: string[] = [];
  const jetLength = kind === 'cumulative' ? bullet.cu?.[1] ?? 0 : Infinity;
  if (kind === 'cumulative') {
    log.push(`引信触发，金属射流长度 ${jetLength.toFixed(1)} 米${bullet.tandem ? '，串联战斗部' : ''}`);
    // The warhead's filler goes off on the armour as well (its high-explosive effect, apart from the jet).
    explode(add(hitPoint, dir, -0.05), dir, { part: first.part, crossing: first, point: hitPoint });
  }
  let penetrator: Vec3 = hitPoint;
  for (let i = firstIndex; i < path.length; i++) {
    const c = path[i], part = parts[c.part], at = add(origin, dir, c.t);
    if (kind === 'cumulative') {
      // A jet spreads in air (the game's air equivalent per metre) and ends after its length.
      const air = Math.max(0, c.t - lastEnd) * dm.k.airArmor;
      power -= air;
      if (outside && air >= 1) { arrayArmor += air; layers.push(`空隙 ${Math.round(air)}`); }
      if (c.t - first.t > jetLength) { power = 0; penetrator = add(origin, dir, first.t + jetLength); log.push('射流超出有效长度后消散'); break; }
    }
    if (power <= 0) { penetrator = at; break; }
    if (part.kind === 'era') {
      if (state(c.part).dead) continue;
      const era = part.era!;
      const value = kind === 'cumulative' || kind === 'hesh' ? era.c * (bullet.tandem ? era.tandem : 1) : era.k;
      state(c.part).dead = true;
      for (const name of part.effects?.chain ?? []) { const other = parts.findIndex((p) => p.name === name); if (other >= 0) state(other).dead = true; }
      hit.era ??= { name: String(part.props.armorClass ?? '爆炸反应装甲'), value, part: part.name, point: at };
      if (outside) arrayArmor += value;
      layers.push(`爆炸反应装甲（${part.name.replace(/_dm$/, '')}）${Math.round(value)}`);
      log.push(`爆炸反应装甲（${String(part.props.armorClass ?? '')}）被引爆，${kind === 'cumulative' && bullet.tandem ? '串联前置装药先行引爆，' : ''}等效 ${Math.round(value)} 毫米`);
      lastEnd = c.exit ?? c.t;
      if (power < value) { power = 0; penetrator = at; break; }
      power -= value;
      continue;
    }
    if (part.kind === 'armor') {
      const a = deg(Math.acos(clamp(c.cos, 0, 1)));
      const ratio = caliber / Math.max(part.t, 0.5);
      // Ricochet off the outer armour: the round's preset at this angle and caliber-to-armour ratio.
      if (outside && part.ricochet && kind !== 'hesh') {
        const p = ricochetChance(dm, bullet.pr[0], a, ratio);
        if (p > 0 && rnd() < p) {
          ricocheted = true;
          const reflected = normalize(add(dir, c.n, -2 * dot(dir, c.n)));
          segments.push({ from: at, to: add(at, reflected, 4), kind: 'ricochet' });
          log.push(`入射角 ${a.toFixed(1)}°，跳弹概率 ${Math.round(p * 100)}%，炮弹跳飞`);
          penetrator = at;
          break;
        }
      }
      if (kind === 'hesh') {
        // HESH spalls the inside of the first plate it meets (measured along its normal).
        const eff = effective(part, c, { type: 'cumulative', byNormal: true, model: dm });
        arrayArmor = eff;
        if (power >= eff) {
          const back = add(origin, dir, c.exit ?? c.t + part.t / 1000);
          const thrown = spall(bullet.pr[4], back, dir, c.n, power - eff, ratio);
          log.push(`碎甲弹在装甲内表面崩落出 ${thrown} 块碎片（装甲 ${Math.round(eff)} 毫米，碎甲穿深 ${Math.round(power)} 毫米）`);
          outside = !enclosed(add(back, dir, 0.01));
        } else log.push(`装甲 ${Math.round(eff)} 毫米超过碎甲穿深，未产生内部碎片`);
        explode(add(at, dir, -0.05), dir, { part: c.part, crossing: c, point: at });
        power = 0;
        penetrator = at;
        break;
      }
      const eff = effective(part, c, against);
      if (outside) arrayArmor += eff;
      layers.push(`${partLabel(part)}（${part.name.replace(/_dm$/, '')}）${Math.round(eff)}`);
      if (power < eff) {
        penetrator = add(at, dir, ((c.exit ?? c.t) - c.t) * clamp(power / Math.max(eff, 1), 0, 1));
        power = 0;
        break;
      }
      power -= eff;
      const leave = c.exit ?? c.t + part.t / 1000 / Math.max(c.cos, 0.2);
      const exit = add(origin, dir, leave);
      if (outside && enclosed(add(exit, dir, 0.01))) outside = false;
      // Secondary shatters off the back of a plate the round gets through into the vehicle.
      if (part.shatters && !outside) spall(kind === 'cumulative' ? bullet.pr[4] : bullet.pr[3], exit, dir, c.n, power, ratio, kind === 'cumulative' ? bullet.cu?.[3] ?? 1 : 1);
      // The fuse arms on armour at least as thick as its threshold.
      if (bullet.fu && bullet.ex && !armed && kind === 'kinetic' && eff >= bullet.fu[1]) { armed = true; armedAt = leave; log.push(`引信在 ${Math.round(eff)} 毫米装甲上触发，延迟 ${bullet.fu[0]} 米`); }
      lastEnd = leave;
    } else {
      // A module or crew member: damage from the penetrator's energy, or the jet. Crew and stowed ammunition or
      // fuel are inside even where the armour does not close round them (open cabs).
      if (outside && (part.kind === 'crew' || ((part.kind === 'ammo' || part.kind === 'fuel') && !/exterior/.test(part.name)) || enclosed(at))) outside = false;
      const speed = speed0 * Math.pow(Math.max(power, 0) / Math.max(power0, 1), 1 / 1.43);
      const amount = kind === 'cumulative' ? bullet.cu?.[2] ?? 0 : kineticDamage(dm, bullet, speed);
      hitPart(c.part, type, amount, { fire: kind === 'cumulative' ? bullet.cu?.[3] : bullet.hf, expl: bullet.he });
      power -= passCost(part, type);
      lastEnd = c.exit ?? c.t;
    }
    if (armed && !exploded && lastEnd >= armedAt + (bullet.fu?.[0] ?? 0)) {
      const centre = add(origin, dir, armedAt + (bullet.fu?.[0] ?? 0));
      penetrator = centre; exploded = true; power = 0;
      explode(centre, dir);
      break;
    }
    penetrator = add(origin, dir, lastEnd);
  }
  // A penetrator still going leaves the vehicle (drawn a little past its last part); an armed shell that stopped
  // goes off where it is.
  if (power > 0 && !ricocheted) penetrator = add(origin, dir, lastEnd + 0.4);
  if (armed && !exploded) {
    const centre = add(origin, dir, Math.min(armedAt + (bullet.fu?.[0] ?? 0), Math.hypot(...sub(penetrator, origin))));
    explode(centre, dir);
    penetrator = centre;
  }
  if (!ricocheted && kind !== 'hesh' && Math.hypot(...sub(penetrator, hitPoint)) > 0.01) segments.push({ from: hitPoint, to: penetrator, kind: kind === 'cumulative' ? 'jet' : 'penetrator' });
  hit.armor = arrayArmor;
  hit.margin = power0 - arrayArmor;
  if (layers.length > 1) log.push(`弹道上的装甲（等效毫米）：${layers.join(' → ')}`);
  result.outcome = ricocheted ? 'ricochet' : !outside || power > 0 ? 'pen' : 'noPen';
  if (kind !== 'hesh') {
    if (result.outcome === 'noPen') log.push(`未能击穿：外层等效装甲 ${Math.round(arrayArmor)} 毫米，穿深 ${Math.round(power0)} 毫米`);
    if (result.outcome === 'pen') log.push(`击穿装甲${power > 0 ? `，剩余穿深 ${Math.round(power)} 毫米` : ''}`);
  }
  return finish(result);

  function finish(r: ShotResult): ShotResult {
    // Parts → the page's modules (a crew seat, a rack, the engine…).
    const crewModules = model.modules.filter((m) => m.kind === 'crew');
    r.crewTotal = crewModules.length;
    const byModule = new Map<string, number[]>();
    parts.forEach((p, pi) => { if (p.module) (byModule.get(p.module) ?? byModule.set(p.module, []).get(p.module)!).push(pi); });
    for (const module of model.modules) {
      const list = byModule.get(module.id) ?? [];
      let worst: 'ok' | 'damaged' | 'destroyed' = 'ok', total = 0, detonated = false, burning = false;
      for (const pi of list) {
        const st = states.get(pi);
        if (!st) continue;
        total += st.damage;
        if (st.dead) worst = 'destroyed';
        else if (st.damage >= parts[pi].hp * 0.1 && worst === 'ok') worst = 'damaged';
        detonated ||= st.expl && parts[pi].kind === 'ammo';
        burning ||= st.fire;
      }
      r.modules[module.id] = { state: worst, damage: total, ...(detonated ? { detonated } : {}), ...(burning ? { fire: burning } : {}) };
    }
    // Crew seats without a layout module still count through their part.
    if (fatal) for (const m of crewModules) r.modules[m.id].state = 'destroyed';
    r.ammoDetonated = fatal;
    r.fire = [...states.values()].some((s) => s.fire);
    if (vented) log.push('弹药殉爆经泄压板向外排出，乘员舱未受波及');
    r.crewKilled = crewModules.filter((m) => r.modules[m.id].state === 'destroyed').length;
    const alive = r.crewTotal - r.crewKilled;
    const anyDamage = model.modules.some((m) => r.modules[m.id].state !== 'ok');
    if (fatal) { r.verdict = 'destroyed'; r.summary = '弹药殉爆，车辆被摧毁'; }
    else if (r.crewTotal > 0 && (alive === 0 || (r.crewTotal >= 2 && alive < 2))) { r.verdict = 'knockedOut'; r.summary = `乘员伤亡 ${r.crewKilled}/${r.crewTotal}，失去战斗力`; }
    else if (anyDamage) { r.verdict = 'damaged'; r.summary = r.crewKilled ? `击伤：乘员阵亡 ${r.crewKilled} 名` : '击伤：模块受损'; }
    else { r.verdict = 'noEffect'; r.summary = r.outcome === 'pen' ? '击穿但未造成有效杀伤' : r.summary; }
    if (r.outcome === 'ricochet') r.summary = '跳弹';
    else if (r.outcome === 'noPen' && r.verdict === 'noEffect') r.summary = (r.hit?.margin ?? 0) < 0 ? `未击穿（差 ${Math.round(-(r.hit?.margin ?? 0))} 毫米）` : '未击穿';
    if (r.fire && r.verdict !== 'destroyed') r.summary += '，车辆起火';
    // Hits on modules, in order of damage, for the log.
    const hurt = [...states.entries()].filter(([pi, s]) => parts[pi].kind !== 'armor' && parts[pi].kind !== 'era' && s.damage > 0)
      .sort((a, b) => b[1].damage - a[1].damage).slice(0, 8)
      .map(([pi, s]) => `${partLabel(parts[pi])}${s.dead ? (parts[pi].kind === 'crew' ? '阵亡' : '被摧毁') : '受损'}（伤害 ${Math.round(s.damage)} / 耐久 ${Math.round(parts[pi].hp)}）`);
    if (hurt.length) log.push(hurt.join('；'));
    const seen = new Set<string>();
    r.log = log.filter((line) => !seen.has(line) && !!seen.add(line));
    return r;
  }
}

/**
 * Whether a shell's fragments, thrown from the burst as the simulation throws them (the bullet's angle bands round
 * its flight, the filler's fragment table), get through a breach and on to a module inside a compartment: a fan of
 * fixed directions instead of random ones.
 */
function heFragmentsGetIn(target: GameTarget, dm: DamageModel, bullet: GameBullet, tnt: number, centre: Vec3, travel: Vec3, breach: { part: number; at: Vec3; into: Vec3 }) {
  const fill = bullet.ex ? bullet.ex[1] / bullet.m : 0;
  const params = [...dm.explosive.frag].reverse().find((f) => f.fill <= fill) ?? dm.explosive.frag[0];
  if (!params) return false;
  const reach = interp(params.radius, tnt, 2), pen = interp(params.pen, tnt, 4);
  const bands = bullet.fr?.[1].length ? bullet.fr[1] : [[0, 180, 1, 1, 1, 1] as [number, number, number, number, number, number]];
  const helper: Vec3 = Math.abs(travel[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = normalize(cross(travel, helper)), v = cross(travel, u);
  const parts = target.parts;
  const getsIn = (d: Vec3, span: number, p0: number) => {
    let used = 0;
    for (const c of crossings(target, add(centre, d, 0.002), d, span)) {
      const left = lerp(p0, p0 * 0.5, clamp(c.t / span, 0, 1)) - used;
      if (left <= 0) return false;
      const part = parts[c.part];
      if (part.kind === 'armor' || part.kind === 'era') {
        if (c.part === breach.part && Math.hypot(...sub(add(centre, d, c.t), breach.at)) < 0.25) continue;
        const eff = effective(part, c, { type: 'shatter', model: dm });
        if (left < eff) return false;
        used += eff;
      } else {
        if (part.room && !PLUG.test(part.name)) return true;
        used += passCost(part, 'shatter');
      }
    }
    return false;
  };
  // Only fragments heading through the hole (the burst is 5 cm off the plate) and the first metres behind it count.
  for (const [a0, a1, , radius, penScale] of bands)
    for (const angle of [0.25, 0.75].map((f) => lerp(a0, Math.min(a1, 180), f))) {
      const c = Math.cos((angle * Math.PI) / 180), s = Math.sin((angle * Math.PI) / 180);
      for (let k = 0; k < 6; k++) {
        const phi = (k / 6) * Math.PI * 2;
        const d = normalize(add(add(scale(travel, c), u, s * Math.cos(phi)), v, s * Math.sin(phi)));
        if (dot(d, breach.into) <= 0.2) continue;
        if (getsIn(d, Math.min(reach * radius, 4), pen * penScale)) return true;
      }
    }
  return false;
}

const fanCache = new WeakMap<GameShot, Map<string, boolean>>();

/** The protection analysis' verdict for a point: green, yellow, red in the game. */
export type Penetrability = 'effective' | 'chance' | 'ineffective';
export interface ShotAnalysis {
  verdict: Penetrability;
  /** Where the round first meets the vehicle, the angle there, the zone and part. */
  point: Vec3; angle: number; zone: Zone; part: string;
  /** Armour to beat before the inside (outer array, reactive armour and, for a jet, air), the round's penetration and its spread. */
  armor: number; pen: number; low: number; high: number;
  /** Chance of a ricochet off the outer armour. */
  ricochet: number;
  /** Why, in a few words. */
  reason: string;
}
/**
 * The game's protection analysis for one line of fire (the same test drives the sight's penetration indicator):
 * effective (green) when the round gets inside even with its lower penetration and no real ricochet chance;
 * chance (yellow) when only its upper penetration does, or the ricochet chance lies between the thresholds the game
 * tests (10–60 %); ineffective (red) otherwise. No randomness, no fragments: one pass along the line, fast enough for
 * a grid over the screen.
 */
export function analyzeShot(shot: GameShot, range: number, origin: Vec3, rawDir: Vec3): ShotAnalysis | null {
  const { target, model, damage: dm, shell, bullet } = shot;
  const parts = target.parts, dir = normalize(rawDir), kind = kindOf(bullet);
  const path = crossings(target, origin, dir, 80);
  const firstIndex = path.findIndex((c) => parts[c.part].kind !== 'crew');
  if (firstIndex < 0) return null;
  const first = path[firstIndex], firstPart = parts[first.part], point = add(origin, dir, first.t);
  const angle = deg(Math.acos(clamp(first.cos, 0, 1)));
  const mesh = model.mesh?.[target.triMesh[first.tri]];
  const zone: Zone = mesh?.zones?.[target.triFace[first.tri]] ?? meshZone(firstPart.name, mesh?.part.t === 1, first.n, point);
  const [minRic, maxRic] = dm.k.ricochetTest ?? [0.1, 0.6];
  // Kinetic and shaped-charge penetration vary by the game's dispersion; the blast's does not.
  const spread = kind === 'he' ? 0 : kind === 'cumulative' || kind === 'hesh' ? dm.k.cumulativePierce ?? 0.05 : dm.k.pierce ?? 0.05;
  const base = { point, angle, zone, part: firstPart.name };
  const judge = (armor: number, pen: number, inside: boolean, ricochet: number, why?: string): ShotAnalysis => {
    const low = pen * (1 - spread), high = pen * (1 + spread);
    const result = { ...base, armor, pen, low, high, ricochet };
    if (ricochet >= maxRic) return { ...result, verdict: 'ineffective', reason: `跳弹概率 ${Math.round(ricochet * 100)}%` };
    if (!inside) return { ...result, verdict: why ? 'chance' : 'ineffective', reason: why ?? (high >= armor ? '穿过外部部件，未进入车内' : '无法击穿') };
    if (low >= armor && ricochet <= minRic) return { ...result, verdict: 'effective', reason: '可击穿' };
    if (high >= armor) return { ...result, verdict: 'chance', reason: ricochet > minRic ? `跳弹概率 ${Math.round(ricochet * 100)}%` : '穿深浮动内可能击穿' };
    return { ...result, verdict: 'ineffective', reason: '无法击穿' };
  };
  const enclosed = (p: Vec3) => [0.01, 0.04, 0.08].some((step) => insideAt(target.interior, add(p, dir, step)));
  const crossed = (c: Crossing) => add(origin, dir, c.exit ?? c.t);

  if (kind === 'he') {
    // The blast against the plate it hits, or the plate nearest the burst within the explosion's core.
    const tnt = tntOf(dm, bullet), s = dm.explosive.splash;
    const pen = interp(s.pen, tnt, 0), core = interp(s.core, tnt, interp(s.inner, tnt, 0.2));
    const centre = add(point, dir, -0.05);
    const tries: { part: number; at: Vec3; into: Vec3; eff: number }[] = [];
    if (firstPart.kind === 'armor' || firstPart.kind === 'era')
      tries.push({ part: first.part, at: point, into: dir, eff: effective(firstPart, first, { type: 'explosion', byNormal: true, model: dm }) });
    const near = nearestArmourTo(target, centre, core);
    if (near && near.part !== first.part)
      tries.push({ part: near.part, at: near.point, into: scale(near.normal, -1), eff: effective(parts[near.part], { t: 0, part: near.part, cos: 1, n: near.normal, tri: -1 }, { type: 'explosion', byNormal: true, model: dm }) });
    if (!tries.length) return judge(Infinity, pen, false, 0);
    // As the simulation: the first plate the blast breaks, or the one of them that opens into a compartment.
    const broken = tries.filter((t) => t.eff <= pen);
    if (!broken.length) return judge(Math.min(...tries.map((t) => t.eff)), pen, false, 0);
    const opening = broken.find((t) => roomBehindPlate(target, t.at, t.into));
    if (opening) return judge(opening.eff, pen, true, 0);
    // A breach with a gap or a liner behind: only the shell's fragments go on. Those through the hole that reach a
    // module inside a compartment (and set off the overpressure, if the round has it) make it a possible kill.
    const plate = broken[0];
    // Neighbouring lines of fire break the same plate centimetres apart (within 10 cm, 3°): their fragments fare alike.
    let fans = fanCache.get(shot);
    if (!fans) fanCache.set(shot, (fans = new Map()));
    const key = `${plate.part}|${plate.at.map((x) => Math.round(x * 10)).join(',')}|${dir.map((x) => Math.round(x * 20)).join(',')}`;
    let getsIn = fans.get(key);
    if (getsIn === undefined) fans.set(key, (getsIn = heFragmentsGetIn(target, dm, bullet, tnt, centre, dir, plate)));
    if (getsIn) return judge(plate.eff, pen, false, 0, '破口后方有间隙，弹片可能进入车内');
    return { ...judge(plate.eff, pen, false, 0), reason: '炸开外层，但破口后方不是车内' };
  }

  const power = armorPower(bullet, range, dm, shell.distances.map((d, i) => [d, shell.table[i]?.[0] ?? 0]) as Points);
  const type: DamageType = kind === 'longRod' ? 'genericLongRod' : kind === 'cumulative' || kind === 'hesh' ? 'cumulative' : 'generic';
  const against: Against = { type, caliber: bullet.c, slope: kind === 'kinetic' || kind === 'longRod' ? bullet.pr[1] : null, model: dm };
  const jetLength = kind === 'cumulative' ? bullet.cu?.[1] ?? 0 : Infinity;
  let armor = 0, ricochet = 0, lastEnd = first.t;
  for (let i = firstIndex; i < path.length; i++) {
    const c = path[i], part = parts[c.part];
    if (kind === 'cumulative') {
      armor += Math.max(0, c.t - lastEnd) * dm.k.airArmor;
      if (c.t - first.t > jetLength) return judge(armor, power, false, ricochet, undefined);
    }
    if (part.kind === 'era') {
      armor += kind === 'cumulative' || kind === 'hesh' ? part.era!.c * (bullet.tandem ? part.era!.tandem : 1) : part.era!.k;
      lastEnd = c.exit ?? c.t;
      continue;
    }
    if (part.kind === 'armor') {
      const a = deg(Math.acos(clamp(c.cos, 0, 1)));
      if (part.ricochet && kind !== 'hesh') ricochet = 1 - (1 - ricochet) * (1 - ricochetChance(dm, bullet.pr[0], a, bullet.c / Math.max(part.t, 0.5)));
      if (kind === 'hesh') {
        // HESH: the first plate along its normal; the scab flies off its back.
        return judge(effective(part, c, { type: 'cumulative', byNormal: true, model: dm }), power, enclosed(crossed(c)), 0);
      }
      armor += effective(part, c, against);
      lastEnd = c.exit ?? c.t + part.t / 1000 / Math.max(c.cos, 0.2);
      if (enclosed(add(origin, dir, lastEnd))) return judge(armor, power, true, ricochet);
      continue;
    }
    // A module: inside when it is the crew or stowed ammunition / fuel, or sits inside the armour.
    const at = add(origin, dir, c.t);
    if (part.kind === 'crew' || ((part.kind === 'ammo' || part.kind === 'fuel') && !/exterior/.test(part.name)) || enclosed(at)) return judge(armor, power, true, ricochet);
    armor += passCost(part, type);
    lastEnd = c.exit ?? c.t;
  }
  return judge(armor, power, false, ricochet);
}

export interface GameStatistics { runs: number; pen: number; ricochet: number; destroyed: number; knockedOut: number; ammo: number; fire: number; crewKilled: number; crew: Record<string, number> }
export function simulateGameMany(shot: GameShot, range: number, origin: Vec3, dir: Vec3, runs = 100, seed = 1): GameStatistics {
  const stats: GameStatistics = { runs, pen: 0, ricochet: 0, destroyed: 0, knockedOut: 0, ammo: 0, fire: 0, crewKilled: 0, crew: {} };
  for (let i = 0; i < runs; i++) {
    const r = simulateGame(shot, range, origin, dir, seed + i * 7919);
    if (r.outcome === 'pen') stats.pen++;
    if (r.outcome === 'ricochet') stats.ricochet++;
    if (r.verdict === 'destroyed') stats.destroyed++;
    if (r.verdict === 'knockedOut') stats.knockedOut++;
    if (r.ammoDetonated) stats.ammo++;
    if (r.fire) stats.fire++;
    stats.crewKilled += r.crewKilled;
    for (const m of shot.model.modules as Module[]) if (m.kind === 'crew' && r.modules[m.id]?.state === 'destroyed') stats.crew[m.id] = (stats.crew[m.id] ?? 0) + 1;
  }
  return stats;
}
