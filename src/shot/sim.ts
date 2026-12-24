// Simplified shot model. Penetration values come from the game's shell tables and
// armor values from the vehicle files; post-penetration behaviour (spall cones,
// fragment counts, blast radii, ammo detonation odds) is an illustrative model.
import { normalize, ZONE_LABELS, type EraBlock, type MapView, type Module, type Plate, type Target, type TankModel, type Vec3, type Zone } from './model';

export type Family = 'apfsds' | 'apds' | 'apcr' | 'ap' | 'aphe' | 'heat' | 'hesh' | 'he';
export interface Shell {
  name: string; type: string; family: Family; belt?: boolean; caliber?: number; mass?: number; velocity?: number;
  tnt?: number; fuse?: number; cumulative: boolean; distances: number[]; angles: number[]; table: number[][];
  /** Key of the round's game parameters in attackers.json `bullets`. */
  bullet?: string;
}
export type ModuleState = 'ok' | 'damaged' | 'destroyed';
export interface ModuleResult { state: ModuleState; damage: number; detonated?: boolean; fire?: boolean }
/** `aim` is the line of fire the shell would have kept without the reactive armour's deflection (display only). */
export interface Segment { from: Vec3; to: Vec3; kind: 'shell' | 'penetrator' | 'spall' | 'jet' | 'fragment' | 'ricochet' | 'aim' }
export type Verdict = 'destroyed' | 'knockedOut' | 'damaged' | 'noEffect';
export interface ShotResult {
  outcome: 'miss' | 'ricochet' | 'noPen' | 'pen';
  hit?: { plate: string; zone: Zone; point: Vec3; angle: number; armor: number; pen: number; margin: number; measured?: boolean;
    /** Reactive armour on the way in: the block that went off, where, and how far it turned a long rod (degrees). */
    era?: { name: string; value: number; part?: string; point?: Vec3; deflection?: number } };
  segments: Segment[]; explosions: { center: Vec3; radius: number }[];
  /** Overpressure: where the shock wave harmed crew and its full-damage radius. */
  pressure?: { center: Vec3; radius: number }[];
  modules: Record<string, ModuleResult>; verdict: Verdict; summary: string; log: string[];
  crewKilled: number; crewTotal: number; ammoDetonated: boolean; fire: boolean;
  /** Simulated on the game's damage model with its tables (src/shot/engine.ts). */
  game?: boolean;
}

export const FAMILY_LABELS: Record<Family, string> = {
  apfsds: '尾翼稳定脱壳穿甲弹', apds: '脱壳穿甲弹', apcr: '硬芯穿甲弹', ap: '实心穿甲弹',
  aphe: '穿甲爆破弹', heat: '破甲弹', hesh: '碎甲弹', he: '高爆弹',
};
/** A missile is named as a missile: ATGMs share the heat (or he) family with shells for the simulation. */
export function shellKindLabel(shell: Pick<Shell, 'family' | 'type'>) {
  if (shell.type === 'ATGM-HE') return '高爆战斗部反坦克导弹';
  if (shell.type === 'ATGM-VT') return '近炸引信反坦克导弹';
  return /^ATGM/.test(shell.type) ? '反坦克导弹' : FAMILY_LABELS[shell.family];
}
const KINETIC: Family[] = ['apfsds', 'apds', 'apcr', 'ap', 'aphe'];

/** Deterministic PRNG so a shot can be replayed exactly. */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a: Vec3, b: Vec3, s = 1): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const distance = (a: Vec3, b: Vec3) => Math.hypot(...sub(a, b));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Penetration (mm of RHA, normal-thickness terms) at a range and impact angle from the vertical normal. */
export function penetration(shell: Shell, range: number, angleDeg: number) {
  const { distances, table, angles } = shell;
  let row = table[table.length - 1];
  if (range <= distances[0]) row = table[0];
  else for (let i = 1; i < distances.length; i++) {
    if (range <= distances[i]) {
      const t = (range - distances[i - 1]) / (distances[i] - distances[i - 1]);
      row = table[i].map((value, j) => lerp(table[i - 1][j], value, t));
      break;
    }
  }
  const last = angles.length - 1;
  if (angleDeg >= angles[last]) {
    // Beyond the last tabulated angle the line-of-sight path keeps growing.
    const cosLast = Math.cos((angles[last] * Math.PI) / 180), cos = Math.cos((Math.min(angleDeg, 89) * Math.PI) / 180);
    return row[last] * (cos / cosLast);
  }
  for (let i = 1; i <= last; i++) if (angleDeg <= angles[i]) return lerp(row[i - 1], row[i], (angleDeg - angles[i - 1]) / (angles[i] - angles[i - 1]));
  return row[0];
}

export function intersectPlate(origin: Vec3, dir: Vec3, plate: Plate): number | null {
  const denom = dot(dir, plate.normal);
  if (Math.abs(denom) < 1e-9) return null;
  const t = dot(sub(plate.points[0], origin), plate.normal) / denom;
  if (t <= 1e-6) return null;
  const p = add(origin, dir, t);
  // Inside test for convex polygons: the point is on the same side of every edge.
  let sign = 0;
  for (let i = 0; i < plate.points.length; i++) {
    const a = plate.points[i], b = plate.points[(i + 1) % plate.points.length];
    const s = dot(cross(sub(b, a), sub(p, a)), plate.normal);
    if (Math.abs(s) < 1e-9) continue;
    if (sign === 0) sign = Math.sign(s);
    else if (Math.sign(s) !== sign) return null;
  }
  return t;
}
export function intersectBox(origin: Vec3, dir: Vec3, min: Vec3, max: Vec3): [number, number] | null {
  let lo = -Infinity, hi = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dir[i]) < 1e-12) { if (origin[i] < min[i] || origin[i] > max[i]) return null; continue; }
    const a = (min[i] - origin[i]) / dir[i], b = (max[i] - origin[i]) / dir[i];
    lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
  }
  return hi >= Math.max(lo, 0) ? [Math.max(lo, 0), hi] : null;
}
/** Where a shell coming from outside first strikes: the game's armour surface when loaded, else the schematic shell. */
export function firstSurface(model: TankModel, origin: Vec3, dir: Vec3) {
  if (!model.surface) return firstPlate(model, origin, dir);
  let best: { plate: Plate; t: number } | undefined;
  for (const part of model.surface) {
    const span = intersectBox(origin, dir, part.min, part.max);
    if (!span || (best && span[0] > best.t)) continue;
    for (const plate of part.plates) {
      const t = intersectPlate(origin, dir, plate);
      if (t !== null && (!best || t < best.t)) best = { plate, t };
    }
  }
  return best;
}
/**
 * Every crossing of the game's armour surface along a ray within `limit` metres, nearest first, with what
 * passing that face costs in millimetres: half the part's thickness (a plate has two faces) along the path.
 */
function surfaceCrossings(model: TankModel, origin: Vec3, dir: Vec3, limit: number) {
  const out: { t: number; cost: number; liner: boolean }[] = [];
  for (const part of model.surface ?? []) {
    const span = intersectBox(origin, dir, part.min, part.max);
    if (!span || span[0] > limit) continue;
    for (const plate of part.plates) {
      const t = intersectPlate(origin, dir, plate);
      if (t !== null && t <= limit) out.push({ t, cost: (part.thickness / 2) / Math.max(Math.abs(dot(dir, plate.normal)), 0.33), liner: !!part.liner });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
export function firstPlate(model: TankModel, origin: Vec3, dir: Vec3, skip?: string) {
  let best: { plate: Plate; t: number } | undefined;
  for (const plate of model.plates) {
    if (plate.id === skip) continue;
    const t = intersectPlate(origin, dir, plate);
    if (t !== null && (!best || t < best.t)) best = { plate, t };
  }
  return best;
}
/** Random direction within a cone of half-angle `deg` around `axis`. */
function cone(axis: Vec3, deg: number, rnd: () => number): Vec3 {
  const helper: Vec3 = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = normalize(cross(axis, helper)), v = cross(axis, u);
  const cosMax = Math.cos((deg * Math.PI) / 180), c = lerp(1, cosMax, rnd()), s = Math.sqrt(1 - c * c), phi = rnd() * Math.PI * 2;
  return normalize(add(add([axis[0] * c, axis[1] * c, axis[2] * c], u, s * Math.cos(phi)), v, s * Math.sin(phi)));
}
function ricochetChance(family: Family, angle: number, overmatch: boolean) {
  if (overmatch) return 0;
  const ramp = (start: number, span: number) => clamp((angle - start) / span, 0, 1);
  switch (family) {
    case 'apfsds': return ramp(74, 8);
    case 'apds': case 'apcr': return ramp(62, 18);
    case 'ap': case 'aphe': return ramp(60, 22);
    case 'heat': return ramp(76, 10);
    case 'hesh': return ramp(70, 12);
    default: return 0;
  }
}

const VIEWS: Record<MapView, Vec3> = { front: [-1, 0, 0], rear: [1, 0, 0], side: [0, 0, -1], top: [0, -1, 0] };
/**
 * Line-of-sight protection at `point` from the measured map of the view closest to the shot, rescaled
 * from that view's axis to the actual direction through the plate (thickness along the normal is kept).
 */
export function measuredProtection(model: TankModel, point: Vec3, dir: Vec3, normal: Vec3) {
  const maps = model.protection;
  if (!maps) return undefined;
  const ax = Math.abs(dir[0]), ay = Math.abs(dir[1]), az = Math.abs(dir[2]);
  const view: MapView = ay > ax && ay > az && dir[1] < 0 ? 'top' : az > ax ? 'side' : dir[0] < 0 ? 'front' : 'rear';
  const map = maps[view];
  const [u, v] = view === 'side' ? [point[0], point[1]] : view === 'top' ? [point[0], point[2]] : [point[2], point[1]];
  const ci = Math.floor((u - map.u0) / map.step), cj = Math.floor((v - map.v0) / map.step);
  // The schematic surface is close to, not on, the real one: take the nearest measured cell.
  let best: number | undefined;
  for (let r = 0; r <= 3 && best === undefined; r++)
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const i = ci + di, j = cj + dj;
      if (i < 0 || j < 0 || i >= map.cols || j >= map.rows) continue;
      const cell = j * map.cols + i;
      if (map.k[cell] > 0 && (best === undefined || Math.abs(di) + Math.abs(dj) < 2)) best = cell;
    }
  if (best === undefined) return undefined;
  const axis = VIEWS[view];
  const cosAxis = Math.max(Math.abs(dot(axis, normal)), 0.05), cosShot = Math.max(Math.abs(dot(dir, normal)), 0.05);
  // Near the view axis the real plate's angle is known per cell: use it instead of the schematic plate's.
  const axial = Math.abs(dot(axis, dir)) > Math.cos((20 * Math.PI) / 180) && map.angle?.[best] !== undefined;
  const zone = model.protectionZones?.[map.zone[best]];
  return { k: map.k[best], c: map.c[best], scale: axial ? 1 : cosAxis / cosShot, view, angle: axial ? map.angle![best] : undefined, zone };
}

/** Entry / exit distances of a ray through a module, honouring measured multi-box shapes. */
export function moduleRange(origin: Vec3, dir: Vec3, module: Module): [number, number] | null {
  if (!module.boxes) return intersectBox(origin, dir, module.min, module.max);
  if (!intersectBox(origin, dir, module.min, module.max)) return null;
  let best: [number, number] | null = null;
  for (const b of module.boxes) {
    const r = intersectBox(origin, dir, b.min, b.max);
    if (r && (!best || r[0] < best[0])) best = r;
  }
  return best;
}
const nearestOnModule = (p: Vec3, module: Module) => {
  let best = Infinity;
  for (const b of module.boxes ?? [module]) best = Math.min(best, distance(p, [0, 1, 2].map((i) => clamp(p[i], b.min[i], b.max[i])) as Vec3));
  return best;
};

/** The reactive armour block a ray crosses first before `before` metres, if any. */
function eraAhead(model: TankModel, origin: Vec3, dir: Vec3, before: number) {
  let best: { block: EraBlock; t: number; normal: Vec3 } | undefined;
  for (const block of model.era ?? []) {
    const span = intersectBox(origin, dir, block.min, block.max);
    if (!span || span[0] > before || (best && span[0] > best.t)) continue;
    for (const plate of block.plates) {
      const t = intersectPlate(origin, dir, plate);
      if (t !== null && t < before && (!best || t < best.t)) best = { block, t, normal: plate.normal };
    }
  }
  return best;
}
const scale = (v: Vec3, s: number): Vec3 => [v[0] * s, v[1] * s, v[2] * s];
/** Kinetic equivalent (mm) from which a reactive armour block counts as heavy and turns long rods. */
const HEAVY_ERA_KINETIC = 100;

export function simulate(model: TankModel, target: Target, shell: Shell, range: number, origin: Vec3, rawDir: Vec3, seed = 1): ShotResult {
  const rnd = random(seed), log: string[] = [];
  let dir = normalize(rawDir);
  const modules: Record<string, ModuleResult> = Object.fromEntries(model.modules.map((m) => [m.id, { state: 'ok', damage: 0 } as ModuleResult]));
  const crewModules = model.modules.filter((m) => m.kind === 'crew');
  const result: ShotResult = { outcome: 'miss', segments: [], explosions: [], modules, verdict: 'noEffect', summary: '未命中车辆', log,
    crewKilled: 0, crewTotal: crewModules.length, ammoDetonated: false, fire: false };
  const kinetic = KINETIC.includes(shell.family);
  let first = firstSurface(model, origin, dir);
  // The game's reactive armour blocks: only a block the shell actually passes through goes off. Its plates
  // thrown apart turn a long rod off its line (the game rates this as the block's kinetic equivalent).
  let era: { name: string; value: number; part?: string; point?: Vec3; deflection?: number } | undefined;
  let from = origin;
  // Blocks sit in steel boxes on the armour: look a little past the first face for the charge inside.
  const block = model.era && !/tandem/i.test(shell.type) ? eraAhead(model, origin, dir, (first?.t ?? 12) + 0.4) : undefined;
  if (block) {
    const value = shell.family === 'apfsds' ? block.block.k : kinetic ? block.block.k * 0.5 : shell.family === 'heat' ? block.block.c : 0;
    const at = add(origin, dir, block.t);
    if (value > 0) {
      era = { name: block.block.name, value, part: block.block.part, point: at };
      result.segments.push({ from: add(at, dir, -Math.min(block.t, 6)), to: at, kind: 'shell' });
      from = at;
      if (shell.family === 'apfsds' && block.block.k >= HEAVY_ERA_KINETIC) {
        // Turned toward the plates' outward motion (the part of the block's normal across the rod), a few
        // degrees for heavy ERA; illustrative, the game rates the effect as the protection equivalent.
        const n = dot(block.normal, dir) < 0 ? block.normal : scale(block.normal, -1);
        let across = sub(n, scale(dir, dot(n, dir)));
        if (Math.hypot(...across) < 1e-3) across = sub([0, 1, 0], scale(dir, dir[1]));
        const deflection = clamp((block.block.k / 250) * 6, 2, 8);
        const turned = normalize(add(dir, normalize(across), Math.tan((deflection * Math.PI) / 180)));
        result.segments.push({ from: at, to: add(at, dir, 2.5), kind: 'aim' });
        dir = turned;
        era.deflection = deflection;
      }
      first = firstSurface(model, add(at, dir, 0.01), dir);
      if (first) first = { ...first, t: first.t + 0.01 };
    }
  } else if (!model.era) {
    // Without the game's model the block layout is unknown: zones covered by ERA trigger most of the time.
    const eraZone = first && target.era[measuredProtection(model, add(origin, dir, first.t), dir, first.plate.normal)?.zone ?? first.plate.zone];
    if (eraZone && rnd() < 0.8 && !/tandem/i.test(shell.type)) {
      const value = shell.family === 'apfsds' ? eraZone.k : kinetic ? eraZone.k * 0.5 : shell.family === 'heat' ? eraZone.c : 0;
      if (value > 0) era = { name: eraZone.name, value };
    }
  }
  if (!first) {
    if (era?.point) { result.outcome = 'miss'; result.summary = '仅击中爆炸反应装甲'; log.push(`命中爆炸反应装甲（${era.name}），其后未命中车体`); }
    return result;
  }
  const point = add(from, dir, first.t), plate = first.plate;
  result.segments.push({ from: era?.point ?? add(point, dir, -Math.min(first.t, 6)), to: point, kind: 'shell' });
  const measured = measuredProtection(model, point, dir, plate.normal);
  const angle = measured?.angle ?? (Math.acos(clamp(Math.abs(dot(dir, plate.normal)), 0, 1)) * 180) / Math.PI;
  // The measured cell knows whether this is the glacis, a cheek or the mantlet; real faces only know their normal.
  const hitZone: Zone = measured?.zone ?? plate.zone;
  const zone = target.armor[hitZone] ?? target.armor.hullSide!;
  const caliber = shell.caliber ?? 75;
  const overmatch = kinetic && caliber > zone.layers[0].t * 3;
  let pen = penetration(shell, range, angle);
  let armor = shell.family === 'hesh' ? (zone.layers.length > 1 ? zone.c * 1.5 : zone.k) : kinetic || shell.family === 'he' ? zone.k : zone.c;
  // Measured protection maps hold line-of-sight values along the view axis; compare in line-of-sight
  // terms: the shell's normal-thickness capability at this angle becomes pen / cos.
  if (measured) {
    const cos = Math.max(Math.cos((angle * Math.PI) / 180), 0.05);
    armor = (kinetic || shell.family === 'he' || shell.family === 'hesh' ? measured.k : measured.c) * measured.scale;
    pen /= cos;
  }
  if (era) {
    armor += era.value;
    log.push(`命中爆炸反应装甲（${era.name}），额外防护 ${Math.round(era.value)} 毫米`);
    if (era.deflection) log.push(`重型爆反的抛射板使弹芯偏离原弹道约 ${era.deflection.toFixed(0)}°`);
    else if (shell.family === 'apfsds' && era.point) log.push(`轻型爆反（动能等效仅 ${Math.round(era.value)} 毫米），对尾翼稳定脱壳穿甲弹几乎没有偏转作用`);
  }
  const margin = pen - armor;
  result.hit = { plate: plate.id, zone: hitZone, point, angle, armor, era, pen, margin, measured: !!measured };
  log.push(`命中${ZONE_LABELS[hitZone]}，入射角 ${angle.toFixed(1)}°，等效装甲 ${Math.round(armor)} 毫米，穿深 ${Math.round(pen)} 毫米`);
  if (measured) log.push('该点装甲取自游戏损伤模型实测（视线厚度）');
  else if (zone.volumetric) log.push('注意：该部位为体积装甲，游戏按实车三维外形计算厚度，此处数值可能偏低');

  if (rnd() < ricochetChance(shell.family, angle, overmatch)) {
    result.outcome = 'ricochet'; result.summary = '跳弹';
    const reflected = normalize(add(dir, plate.normal, -2 * dot(dir, plate.normal)));
    result.segments.push({ from: point, to: add(point, reflected, 4), kind: 'ricochet' });
    log.push('入射角过大，炮弹跳飞');
    return result;
  }
  if (margin < 0) {
    result.outcome = 'noPen'; result.summary = `未击穿（差 ${Math.round(-margin)} 毫米）`;
    log.push('未能击穿装甲');
    return result;
  }
  result.outcome = 'pen';
  log.push(`击穿装甲，余量 ${Math.round(margin)} 毫米`);
  let entry = add(point, dir, 0.03);
  // Where spall breaks off (the back of the last armour plate, in front of any spall liner) and whether a
  // liner lies behind it.
  let spallStart = entry,
    lined = false;
  // On the game's model the shell passes the whole armour array (skirt, outer plate, composite, liner)
  // before spalling, as the measured protection counts it: the interior starts behind the last armour
  // face before the first module. With no module ahead, it starts at the first wide air gap.
  if (model.surface) {
    const crossings = surfaceCrossings(model, point, dir, 2.5);
    const firstModule = Math.min(...model.modules.map((m) => moduleRange(point, dir, m)?.[0] ?? Infinity));
    let last = 0,
      lastPlate = 0;
    for (const { t, liner } of crossings) {
      if (Number.isFinite(firstModule) ? t > firstModule : t - last > 0.6) break;
      last = t;
      if (liner) lined = true;
      else lastPlate = t;
    }
    entry = add(point, dir, last + 0.03);
    spallStart = lined ? add(point, dir, lastPlate + 0.005) : entry;
  }
  // A spall liner cuts down the fragments the round throws into the vehicle; those that remain still have to
  // get through it (its effective thickness against fragments is from the game files, the reduction is an
  // estimate).
  const spallCount = (n: number) => (lined ? Math.max(2, Math.round(n * 0.5)) : n);
  if (lined) log.push('防崩落内衬减少了炮弹产生的破片（减少比例为估计值）');
  const residual = margin;
  const rand = (lo: number, hi: number) => lerp(lo, hi, rnd());

  const hitModule = (module: Module, energy: number, kind: Segment['kind']) => {
    const state = modules[module.id];
    const dmg = module.kind === 'crew' ? (kind === 'penetrator' || kind === 'jet' ? 150 : 15 + energy * 2.4) : energy * 2;
    state.damage += dmg;
    if (module.kind === 'ammo' && !state.detonated) {
      const chance = kind === 'jet' ? 0.8 : kind === 'penetrator' ? 0.6 : clamp(energy / 250, 0.03, 0.2);
      if (rnd() < chance) { state.detonated = true; log.push(`${module.label}被${kind === 'jet' ? '金属射流' : '破片'}引燃殉爆`); }
    }
    if ((module.kind === 'fuel' || module.kind === 'engine') && !state.fire && rnd() < (module.kind === 'fuel' ? 0.22 : 0.1)) {
      state.fire = true; log.push(`${module.label}起火`);
    }
  };
  // Follows one fragment until it stops or meets the hull wall from inside.
  // The round's own path is drawn from where it struck, through the armour array, not only from behind it.
  const drawFrom = (from: Vec3, kind: Segment['kind']) => ((kind === 'penetrator' || kind === 'jet') && from === entry ? point : from);
  const trace = (from: Vec3, direction: Vec3, energy: number, kind: Segment['kind'], maxDistance = Infinity) => {
    if (model.surface) return traceThrough(from, direction, energy, kind, maxDistance);
    // Fragments stop at the hull wall of the schematic shell.
    const wall = firstPlate(model, add(from, direction, 0.02), direction);
    const end = Math.min(wall ? wall.t + 0.02 : 3, maxDistance);
    const hits = model.modules
      .map((module) => ({ module, range: moduleRange(from, direction, module) }))
      .filter((item): item is { module: Module; range: [number, number] } => !!item.range && item.range[0] < end)
      .sort((a, b) => a.range[0] - b.range[0]);
    let stop = end;
    for (const { module, range: span } of hits) {
      hitModule(module, energy, kind);
      energy -= module.absorb * (kind === 'jet' ? 0.5 : 1);
      if (energy <= 0) { stop = span[0] + (span[1] - span[0]) * 0.5; break; }
    }
    result.segments.push({ from: drawFrom(from, kind), to: add(from, direction, stop), kind });
  };
  // On the game's model a fragment (or the penetrator) keeps going, spending its penetration (mm) on each
  // armour part it crosses and its energy on each module it hits, until either runs out or it leaves the
  // vehicle. Thin interior plates and liners slow it; the far hull side usually stops spall.
  const traceThrough = (from: Vec3, direction: Vec3, energy: number, kind: Segment['kind'], maxDistance: number) => {
    const limit = Math.min(maxDistance, 8);
    const start = add(from, direction, 0.02);
    const events: ({ t: number; cost: number; module?: undefined } | { t: number; module: Module; span: [number, number] })[] = surfaceCrossings(model, start, direction, limit);
    for (const module of model.modules) {
      const span = moduleRange(from, direction, module);
      if (span && span[0] < limit) events.push({ t: span[0], module, span });
    }
    events.sort((a, b) => a.t - b.t);
    let stop = Math.min(limit, 3), lastArmour = 0;
    for (const event of events) {
      if (event.module) {
        hitModule(event.module, energy, kind);
        energy -= event.module.absorb * (kind === 'jet' ? 0.5 : 1);
        if (energy <= 0) { stop = event.span[0] + (event.span[1] - event.span[0]) * 0.5; break; }
      } else {
        energy -= event.cost;
        lastArmour = event.t;
        if (energy <= 0) { stop = event.t + 0.02; break; }
      }
    }
    // A fragment that got through everything leaves the vehicle shortly after its last armour face.
    if (energy > 0) stop = Math.min(limit, lastArmour ? lastArmour + 0.4 : 3);
    result.segments.push({ from: drawFrom(from, kind), to: add(from, direction, stop), kind });
  };
  const explode = (center: Vec3, tnt: number) => {
    const radius = clamp(0.9 * Math.cbrt(tnt * 10), 0.5, 3.2);
    result.explosions.push({ center, radius });
    log.push(`炸药在车内爆炸（TNT 当量 ${tnt.toFixed(2)} 千克），杀伤半径约 ${radius.toFixed(1)} 米`);
    for (const module of model.modules) {
      const d = nearestOnModule(center, module);
      if (d > radius) continue;
      const strength = 1 - d / radius;
      const state = modules[module.id];
      state.damage += module.kind === 'crew' ? 30 + 150 * strength : 110 * strength;
      if (module.kind === 'ammo' && !state.detonated && rnd() < 0.15 + 0.35 * strength) { state.detonated = true; log.push(`${module.label}被爆炸引爆`); }
    }
    const count = Math.round(clamp(tnt * 700, 24, 90)), energy = clamp(12 + tnt * 25, 12, 45);
    for (let i = 0; i < count; i++) {
      const direction = i < count * 0.6 ? cone(dir, 75, rnd) : cone(normalize([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), 180, rnd);
      trace(center, direction, energy * rand(0.6, 1.3), 'fragment');
    }
  };

  switch (shell.family) {
    case 'apfsds': case 'apds': case 'apcr': case 'ap': {
      const spread = { apfsds: 16, apds: 20, apcr: 22, ap: 28 }[shell.family];
      const count = spallCount(Math.round(clamp(6 + residual / 12 + caliber / 25, 6, 40)));
      log.push(`弹芯穿入车内，并产生 ${count} 块装甲破片`);
      trace(entry, dir, residual + caliber * 0.5, 'penetrator');
      for (let i = 0; i < count; i++) trace(spallStart, cone(dir, spread, rnd), clamp(residual * 0.22 + 8, 8, 45) * rand(0.7, 1.3), 'spall');
      break;
    }
    case 'aphe': {
      const fuse = shell.fuse ?? 1.2;
      const wall = firstSurface(model, add(entry, dir, 0.02), dir);
      const travel = Math.min(fuse, wall ? wall.t - 0.05 : fuse);
      const center = add(entry, dir, Math.max(0.05, travel));
      log.push(`弹体穿入车内，引信延迟 ${fuse} 米后起爆`);
      trace(entry, dir, residual + caliber * 0.3, 'penetrator', distance(entry, center));
      for (let i = 0; i < spallCount(8); i++) trace(spallStart, cone(dir, 25, rnd), clamp(residual * 0.2 + 6, 6, 30) * rand(0.7, 1.3), 'spall');
      explode(center, shell.tnt ?? 0.05);
      break;
    }
    case 'heat': {
      const count = spallCount(Math.round(clamp(4 + residual / 40, 4, 14)));
      log.push(`金属射流穿入车内，伴随 ${count} 块破片`);
      trace(entry, dir, residual * 0.6 + 40, 'jet');
      for (let i = 0; i < count; i++) trace(spallStart, cone(dir, 12, rnd), clamp(residual * 0.08 + 10, 10, 30) * rand(0.7, 1.3), 'spall');
      break;
    }
    case 'hesh': {
      log.push('碎甲弹在装甲内表面崩落出大量碎片');
      for (let i = 0; i < spallCount(30); i++) trace(spallStart, cone(dir, 50, rnd), 18 * rand(0.6, 1.3), 'spall');
      break;
    }
    case 'he':
      explode(add(entry, dir, 0.15), shell.tnt ?? 0.5);
      break;
  }

  // The undeflected line of fire runs as far as the rod went, so the two ends show how far it was turned.
  const aim = result.segments.find((s) => s.kind === 'aim');
  const rod = result.segments.filter((s) => s.kind === 'penetrator' || s.kind === 'ricochet' || s.kind === 'shell').at(-1);
  if (aim && rod) {
    const reach = Math.max(1.2, distance(aim.from, rod.to));
    const d = normalize(sub(aim.to, aim.from));
    aim.to = add(aim.from, d, reach);
  }
  // Resolve states, detonations and the overall verdict.
  for (const module of model.modules) {
    const state = modules[module.id];
    const killAt = module.kind === 'crew' ? 100 : module.hp;
    state.state = state.damage >= killAt ? 'destroyed' : state.damage >= killAt * 0.3 ? 'damaged' : 'ok';
    if (state.detonated) state.state = 'destroyed';
  }
  const fatal = model.modules.find((m) => m.kind === 'ammo' && modules[m.id].detonated && !m.blowout);
  const vented = model.modules.find((m) => m.kind === 'ammo' && modules[m.id].detonated && m.blowout);
  result.fire = model.modules.some((m) => modules[m.id].fire);
  if (fatal) {
    result.ammoDetonated = true;
    for (const crew of crewModules) modules[crew.id].state = 'destroyed';
  }
  if (vented) log.push('尾舱弹药殉爆，泄压板向外泄压，乘员舱未受波及');
  result.crewKilled = crewModules.filter((m) => modules[m.id].state === 'destroyed').length;
  const alive = result.crewTotal - result.crewKilled;
  const anyDamage = model.modules.some((m) => modules[m.id].state !== 'ok');
  if (fatal) { result.verdict = 'destroyed'; result.summary = '弹药殉爆，车辆被摧毁'; }
  else if (alive === 0 || (result.crewTotal >= 2 && alive < 2)) { result.verdict = 'knockedOut'; result.summary = `乘员伤亡 ${result.crewKilled}/${result.crewTotal}，失去战斗力`; }
  else if (anyDamage) { result.verdict = 'damaged'; result.summary = result.crewKilled ? `击伤：乘员阵亡 ${result.crewKilled} 名` : '击伤：模块受损'; }
  else { result.verdict = 'noEffect'; result.summary = '击穿但未造成有效杀伤'; }
  if (result.fire && result.verdict !== 'destroyed') result.summary += '，车辆起火';
  return result;
}

export interface Statistics { runs: number; pen: number; ricochet: number; destroyed: number; knockedOut: number; ammo: number; fire: number; crewKilled: number; crew: Record<string, number> }
export function simulateMany(model: TankModel, target: Target, shell: Shell, range: number, origin: Vec3, dir: Vec3, runs = 100, seed = 1): Statistics {
  const stats: Statistics = { runs, pen: 0, ricochet: 0, destroyed: 0, knockedOut: 0, ammo: 0, fire: 0, crewKilled: 0, crew: {} };
  for (let i = 0; i < runs; i++) {
    const r = simulate(model, target, shell, range, origin, dir, seed + i * 7919);
    if (r.outcome === 'pen') stats.pen++;
    if (r.outcome === 'ricochet') stats.ricochet++;
    if (r.verdict === 'destroyed') stats.destroyed++;
    if (r.verdict === 'knockedOut') stats.knockedOut++;
    if (r.ammoDetonated) stats.ammo++;
    if (r.fire) stats.fire++;
    stats.crewKilled += r.crewKilled;
    for (const m of model.modules) if (m.kind === 'crew' && r.modules[m.id].state === 'destroyed') stats.crew[m.id] = (stats.crew[m.id] ?? 0) + 1;
  }
  return stats;
}
