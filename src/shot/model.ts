// Schematic tank. When a vehicle has measured geometry (tools/build-shot-geometry.mjs, derived from
// the game's damage model) the hull and turret take its real extents, the interior uses the real
// crew / module boxes and shots read the measured protection maps; otherwise the outer shape and
// layout come from templates and armour from the vehicle files (tools/build-shot-data.mjs).
export type Vec3 = [number, number, number];
export type Zone =
  | 'hullUpper' | 'hullLower' | 'hullSide' | 'hullRear' | 'hullRoof' | 'hullFloor'
  | 'turretFront' | 'turretSide' | 'turretRear' | 'turretRoof' | 'mantlet';
export interface ZoneArmor { t: number; k: number; c: number; est?: boolean; volumetric?: boolean; layers: { part: string; t: number; kq: number; cq: number }[] }
export interface Target {
  paint?: { model: string; replace: Record<string, string> };
  id: string; name: string; type: string; mass: number; rank?: number; crew: string[]; loader: boolean;
  autoloader: boolean; bustle: boolean; blowout: boolean;
  estimated?: boolean; armor: Partial<Record<Zone, ZoneArmor>>; era: Partial<Record<Zone, { k: number; c: number; name: string }>>;
}
export interface Plate { id: string; zone: Zone; points: Vec3[]; normal: Vec3; part: 'hull' | 'turret'; lofted?: boolean }
export type ModuleKind = 'crew' | 'ammo' | 'fuel' | 'engine' | 'transmission' | 'breech' | 'turretDrive' | 'fcs' | 'radio';
export interface Module {
  id: string; kind: ModuleKind; label: string; role?: string; min: Vec3; max: Vec3;
  hp: number; absorb: number; blowout?: boolean;
  /** Damage-model parts this module stands for (to colour the real mesh). */
  parts?: string[];
  /** Measured shape as several boxes (rounds of a rack, a sight plus a computer, a turret ring); min/max bound them. */
  boxes?: { min: Vec3; max: Vec3 }[];
}
export interface ProtectionMap { u0: number; v0: number; step: number; cols: number; rows: number; k: number[]; c: number[]; zone: number[]; /** Entry angle (degrees from the normal) of the first plate along the view axis. */ angle?: number[] }
export type MapView = 'front' | 'rear' | 'side' | 'top';
export interface MeasuredZone { k: number; c: number; kWeak: number; kStrong: number; angle: number; rays: number }
export interface LayoutBox { kind: ModuleKind; role?: string; blowout?: boolean; min: Vec3; max: Vec3; boxes?: { min: Vec3; max: Vec3 }[]; parts?: string[] }
/** One part of the game's damage model: millimetre vertices and triangle indices; g = armour, exterior or interior; t = turns with the turret. */
export interface MeshPart {
  n: string; g: 'armor' | 'ext' | 'int'; t?: 1; /** Armour thickness, mm (for spall liners: what fragments see). */ a?: number;
  /** Spall liner (aramid / kevlar fabric). */ l?: 1;
  /** ERA block: kinetic and chemical protection equivalents and their caps (mm), and its armour class. */
  e?: [number, number, number, number]; ec?: string;
  v: number[]; i: number[];
}
export interface EraBlock { part: string; name: string; k: number; c: number; min: Vec3; max: Vec3; plates: Plate[] }
export interface DamageMesh { parts: MeshPart[] }
/** Values measured from the game's damage model (the mesh itself ships separately as DamageMesh). */
export interface Geometry {
  hull: { min: Vec3; max: Vec3 }; turret?: { min: Vec3; max: Vec3 }; gun?: { min: Vec3; max: Vec3 };
  /** Hull side silhouette (x, y), convex, and the hull half width. */
  hullProfile?: { points: [number, number][]; halfWidth: number };
  /** Turret silhouette: per height, the outline radius along 32 bearings (x = cos, z = sin) from `center` [x, z]. */
  turretShape?: { center: [number, number]; levels: { y: number; r: number[] }[] };
  zones: Partial<Record<Zone, MeasuredZone>>; zoneNames: Zone[]; maps: Record<MapView, ProtectionMap>; layout: LayoutBox[];
}
export interface TankModel {
  plates: Plate[]; modules: Module[]; length: number; width: number; height: number; turretCenter: Vec3;
  gun: { from: Vec3; to: Vec3; radius: number }; protection?: Geometry['maps']; protectionZones?: Zone[];
  /** The game's armour surface, per part with its bounds: where a shell first strikes. */
  surface?: { min: Vec3; max: Vec3; plates: Plate[]; thickness: number; liner?: boolean }[];
  /** The game's reactive armour blocks, each with its own protection. */
  era?: EraBlock[];
  /** The game's damage model for display; armour parts carry a zone per triangle. */
  mesh?: { part: MeshPart; zones?: Zone[] }[];
}

/** Zone of one damage-model face from its outward normal and where it sits. */
export function meshZone(name: string, turret: boolean, n: Vec3, centroid: Vec3): Zone {
  if (/^gun_(?:mask|trunnion)/.test(name)) return 'mantlet';
  if (turret) return n[0] > 0.25 ? 'turretFront' : n[1] > 0.7 ? 'turretRoof' : n[0] < -0.5 ? 'turretRear' : 'turretSide';
  if (n[0] > 0.1 && centroid[0] > 0) return n[1] >= 0 ? 'hullUpper' : 'hullLower';
  if (n[0] < -0.3 && centroid[0] < 0) return 'hullRear';
  return n[1] > 0.7 ? 'hullRoof' : n[1] < -0.7 ? 'hullFloor' : 'hullSide';
}
function meshSurface(mesh: DamageMesh) {
  const surface: NonNullable<TankModel['surface']> = [], display: NonNullable<TankModel['mesh']> = [], era: EraBlock[] = [];
  for (const part of mesh.parts) {
    const at = (k: number): Vec3 => [part.v[k * 3] / 1000, part.v[k * 3 + 1] / 1000, part.v[k * 3 + 2] / 1000];
    if (part.e) {
      const count = part.v.length / 3, mid: Vec3 = [0, 0, 0];
      for (let k = 0; k < count; k++) { const p = at(k); mid[0] += p[0] / count; mid[1] += p[1] / count; mid[2] += p[2] / count; }
      const plates: Plate[] = [], min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
      for (let f = 0; f < part.i.length; f += 3) {
        const pts = [at(part.i[f]), at(part.i[f + 1]), at(part.i[f + 2])];
        for (const p of pts) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
        const p = plate(`${part.n}#${f / 3}`, 'hullSide', part.t ? 'turret' : 'hull', pts, mid);
        if (Number.isFinite(p.normal[0])) plates.push(p);
      }
      const [k, c, kMax, cMax] = part.e;
      era.push({ part: part.n, name: part.ec ?? 'ERA', k: kMax ? Math.min(k, kMax) : k, c: cMax ? Math.min(c, cMax) : c, min, max, plates });
    }
    if (part.g !== 'armor') { display.push({ part }); continue; }
    const count = part.v.length / 3;
    const mid: Vec3 = [0, 0, 0];
    for (let k = 0; k < count; k++) { const p = at(k); mid[0] += p[0] / count; mid[1] += p[1] / count; mid[2] += p[2] / count; }
    const plates: Plate[] = [], zones: Zone[] = [];
    const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (let f = 0; f < part.i.length; f += 3) {
      const pts = [at(part.i[f]), at(part.i[f + 1]), at(part.i[f + 2])];
      for (const p of pts) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
      // Faces point away from their part's middle (both faces of a thin plate stay correct for their side).
      const p = plate(`${part.n}#${f / 3}`, 'hullSide', part.t ? 'turret' : 'hull', pts, mid);
      const zone = Number.isFinite(p.normal[0]) ? meshZone(part.n, !!part.t, p.normal, [(pts[0][0] + pts[1][0] + pts[2][0]) / 3, 0, 0]) : 'hullSide';
      zones.push(zone);
      if (Number.isFinite(p.normal[0])) plates.push({ ...p, zone });
    }
    surface.push({ min, max, plates, thickness: part.a ?? 10, liner: !!part.l });
    display.push({ part, zones });
  }
  return { surface, display, era };
}

export const ZONE_LABELS: Record<Zone, string> = {
  hullUpper: '车体上首', hullLower: '车体下首', hullSide: '车体侧面', hullRear: '车体后部', hullRoof: '车体顶部', hullFloor: '车体底部',
  turretFront: '炮塔正面', turretSide: '炮塔侧面', turretRear: '炮塔后部', turretRoof: '炮塔顶部', mantlet: '防盾',
};
export const ROLE_LABELS: Record<string, string> = {
  driver: '驾驶员', gunner: '炮手', commander: '车长', loader: '装填手', machine_gunner: '机枪手', radio_operator: '无线电员',
};

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const normalize = (v: Vec3): Vec3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Plate whose normal points away from `inside`; points are given in any winding. */
function plate(id: string, zone: Zone, part: Plate['part'], points: Vec3[], inside: Vec3): Plate {
  // Newell's method stays valid when consecutive vertices are collinear (vertical noses).
  let normal: Vec3 = [0, 0, 0];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    normal = [normal[0] + (a[1] - b[1]) * (a[2] + b[2]), normal[1] + (a[2] - b[2]) * (a[0] + b[0]), normal[2] + (a[0] - b[0]) * (a[1] + b[1])];
  });
  normal = normalize(normal);
  const toInside = sub(inside, points[0]);
  if (normal[0] * toInside[0] + normal[1] * toInside[1] + normal[2] * toInside[2] > 0) normal = [-normal[0], -normal[1], -normal[2]];
  return { id, zone, part, points, normal };
}
function box(id: string, kind: ModuleKind, label: string, center: Vec3, size: Vec3, hp: number, absorb: number, extra: Partial<Module> = {}): Module {
  const half = size.map((s) => s / 2) as Vec3;
  return { id, kind, label, min: sub(center, half), max: [center[0] + half[0], center[1] + half[1], center[2] + half[2]], hp, absorb, ...extra };
}

// Published glacis angles (from the vertical) for the families players compare most.
// Ids are matched in order, so specific variants come before their base chassis.
const REFERENCE_SLOPES: [RegExp, number, number][] = [
  [/tiger_ii|tiger_2|kingtiger|vk_4502|pzkpfw_vi_ausf_b/, 50, 50],
  [/pzkpfw_vi_ausf_[eh]|_tiger_e|tiger_h1|tiger_ausf/, 10, 25],
  [/panther/, 55, 55],
  [/jgdpz_iv|jagdpanzer_iv/, 50, 45],
  [/pzkpfw_iv_|panzer_iv|pz_iv|flakpanzer_iv/, 10, 15],
  [/pzkpfw_iii_|pz_iii/, 10, 20],
  [/_t_34/, 60, 53],
  [/_kv_1/, 25, 30],
  [/_is_2/, 60, 30],
  [/m4a\d|m4_sherman|sherman/, 56, 45],
  [/m26_|m46_|pershing/, 46, 53],
  [/m47_|m48|m60/, 60, 53],
  [/_t_54|_t_55|_t_62|type_59|type_69/, 60, 55],
  [/_t_64|_t_72|_t_80|_t_90|cn_.*type_9[69]|ztz9[69]/, 68, 60],
  [/leopard_1|leopard_a1|leopard_c2|leopard_as1/, 60, 55],
  [/leopard_2|strv_12[12]|pz87/, 82, 50],
  [/m1_abrams|m1a1|m1a2|m1ip|m1_kvt|_m1_/, 82, 50],
  [/centurion|olifant|sho_t|strv_10[1-5]/, 57, 45],
  [/churchill/, 20, 20],
];

/**
 * Glacis angles from the vertical. The game files hold no plate angles: known families use
 * published values, others are estimated from the tech-tree rank (WWI boxes to steep
 * post-war glacis), with composite armour, ERA or an autoloader marking a modern MBT.
 * The page lets users override them.
 */
export function defaultSlopes(target: Target, geometry?: Geometry): { upper: number; lower: number; source: 'measured' | 'reference' | 'rank' } {
  const profile = geometry?.hullProfile?.points;
  if (profile && profile.length >= 3) {
    // Longest forward-up and forward-down edges of the silhouette are the glacis plates.
    let upper = { len: 0, deg: 0 }, lower = { len: 0, deg: 0 };
    profile.forEach((a, i) => {
      const b = profile[(i + 1) % profile.length], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      const nx = dy / len, ny = -dx / len, deg = (Math.acos(Math.min(1, Math.abs(nx))) * 180) / Math.PI;
      if (nx > 0.1 && ny >= 0 && len > upper.len) upper = { len, deg };
      if (nx > 0.1 && ny < 0 && deg < 75 && len > lower.len) lower = { len, deg };
    });
    if (upper.len) return { upper: Math.round(upper.deg), lower: Math.round(lower.len ? lower.deg : upper.deg), source: 'measured' };
  }
  const up = geometry?.zones.hullUpper?.angle, low = geometry?.zones.hullLower?.angle;
  if (up !== undefined) return { upper: Math.round(up), lower: Math.round(low ?? up), source: 'measured' };
  const known = REFERENCE_SLOPES.find(([pattern]) => pattern.test(target.id));
  if (known) return { upper: known[1], lower: known[2], source: 'reference' };
  const modern = (target.armor.turretFront?.layers.length ?? 0) > 1 || (target.armor.hullUpper?.layers.length ?? 0) > 1 || target.autoloader || Object.keys(target.era).length > 0;
  if (modern) return { upper: 66, lower: 55, source: 'rank' };
  const rank = target.rank ?? 3;
  const upper = [10, 10, 30, 45, 50, 55, 60, 62, 64][Math.min(rank, 8)];
  const lower = [10, 10, 25, 40, 45, 50, 50, 50, 50][Math.min(rank, 8)];
  return { upper, lower, source: 'rank' };
}

export function buildModel(target: Target, slopes: { upper: number; lower: number } = defaultSlopes(target), geometry?: Geometry, damageMesh?: DamageMesh): TankModel {
  const m = target.mass || 30;
  // x forward, y up, z to the vehicle's right (right-handed, as the scene renders it). Measured extents
  // when available, else scaled by weight.
  const g = geometry?.hull;
  let L = g ? g.max[0] - g.min[0] : clamp(3.8 + m * 0.065, 4.2, 8), W = g ? g.max[2] - g.min[2] : clamp(2.3 + m * 0.02, 2.4, 3.7);
  const H = g ? g.max[1] - g.min[1] : clamp(0.95 + m * 0.009, 1.0, 1.6);
  let y0 = g ? g.min[1] : 0.45, y1 = y0 + H, x0 = -L / 2, x1 = L / 2, z = W / 2;
  const ufp = rad(clamp(slopes.upper, 0, 85)), lfp = rad(clamp(slopes.lower, 0, 70));
  const tanUp = Math.tan(ufp), tanLow = Math.tan(lfp);
  // A steep plate is short in height (Leopard 2 / Abrams glacis ≈ 82°): each plate's horizontal
  // run is kept within the hull front. If both are steep, a vertical nose plate fills the gap.
  const lowestTop = y1 - (L * 0.25) / Math.max(tanUp, 1e-6), highestBottom = y0 + (L * 0.2) / Math.max(tanLow, 1e-6);
  const preferred = clamp(y0 + H * 0.42, y0 + 0.1, y1 - 0.05);
  const [noseLow, noseHigh] = lowestTop <= highestBottom
    ? [clamp(preferred, lowestTop, highestBottom), clamp(preferred, lowestTop, highestBottom)]
    : [clamp(highestBottom, y0 + 0.1, y1 - 0.1), clamp(lowestTop, y0 + 0.1, y1 - 0.05)];
  const noseY = noseHigh;
  let ufpTop = x1 - (y1 - noseHigh) * tanUp;
  const lfpBottom = x1 - (noseLow - y0) * tanLow;
  /** Inner face of the front armour at height y. */
  const frontAt = (y: number) => (y >= noseHigh ? x1 - (y - noseHigh) * tanUp : y <= noseLow ? x1 - (noseLow - y) * tanLow : x1);
  const rearTop = x0 + 0.12, inside: Vec3 = [0, (y0 + y1) / 2, 0];
  const nosePoints = (side: number): Vec3[] => noseHigh - noseLow > 0.01 ? [[x1, noseLow, side], [x1, noseHigh, side]] : [[x1, noseY, side]];
  const profile = (side: number): Vec3[] => [[lfpBottom, y0, side], ...nosePoints(side), [ufpTop, y1, side], [rearTop, y1, side], [x0, y0 + 0.25, side], [x0 + 0.25, y0, side]];
  const plates: Plate[] = [
    plate('ufp', 'hullUpper', 'hull', [[x1, noseY, z], [x1, noseY, -z], [ufpTop, y1, -z], [ufpTop, y1, z]], inside),
    plate('lfp', 'hullLower', 'hull', [[x1, noseLow, z], [lfpBottom, y0, z], [lfpBottom, y0, -z], [x1, noseLow, -z]], inside),
    plate('side-l', 'hullSide', 'hull', profile(z), inside),
    plate('side-r', 'hullSide', 'hull', profile(-z), inside),
    plate('roof', 'hullRoof', 'hull', [[ufpTop, y1, z], [ufpTop, y1, -z], [rearTop, y1, -z], [rearTop, y1, z]], inside),
    plate('rear', 'hullRear', 'hull', [[rearTop, y1, z], [rearTop, y1, -z], [x0, y0 + 0.25, -z], [x0, y0 + 0.25, z]], inside),
    plate('rear-low', 'hullRear', 'hull', [[x0, y0 + 0.25, z], [x0, y0 + 0.25, -z], [x0 + 0.25, y0, -z], [x0 + 0.25, y0, z]], inside),
    plate('floor', 'hullFloor', 'hull', [[lfpBottom, y0, z], [x0 + 0.25, y0, z], [x0 + 0.25, y0, -z], [lfpBottom, y0, -z]], inside),
  ];
  if (noseHigh - noseLow > 0.01) plates.push(plate('nose', 'hullLower', 'hull', [[x1, noseLow, z], [x1, noseLow, -z], [x1, noseHigh, -z], [x1, noseHigh, z]], inside));

  // Measured hull: the real side silhouette extruded across the hull width, one plate per edge, so
  // glacis areas and angles (and with them ricochets) follow the vehicle.
  const hp = geometry?.hullProfile;
  if (hp && hp.points.length >= 3) {
    plates.length = 0;
    const pts = hp.points;
    z = hp.halfWidth; W = 2 * z;
    x0 = Math.min(...pts.map((p) => p[0])); x1 = Math.max(...pts.map((p) => p[0])); L = x1 - x0;
    y0 = Math.min(...pts.map((p) => p[1]));
    const mid: Vec3 = [pts.reduce((sum, p) => sum + p[0], 0) / pts.length, pts.reduce((sum, p) => sum + p[1], 0) / pts.length, 0];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      const p = plate(`hull-${i}`, 'hullSide', 'hull', [[a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], -z], [a[0], a[1], -z]], mid);
      const n = p.normal;
      const zone: Zone = n[0] > 0.1 ? (n[1] >= 0 ? 'hullUpper' : 'hullLower') : n[0] < -0.1 ? 'hullRear' : n[1] > 0 ? 'hullRoof' : 'hullFloor';
      plates.push({ ...p, zone });
    });
    // Side walls as triangle fans: the silhouette has near-collinear vertices that defeat the
    // point-in-polygon sign test.
    for (const [name, side] of [['l', z], ['r', -z]] as [string, number][]) {
      const apex: Vec3 = [mid[0], mid[1], side];
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length];
        plates.push({ ...plate(`side-${name}-${i}`, 'hullSide', 'hull', [apex, [a[0], a[1], side], [b[0], b[1], side]], mid), lofted: true });
      });
    }
    // Roof height under the turret: the top of the silhouette at the turret's x.
    const tx = geometry?.turretShape?.center[0] ?? 0;
    let roof = -Infinity;
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      if ((a[0] - tx) * (b[0] - tx) > 0 || a[0] === b[0]) return;
      roof = Math.max(roof, a[1] + ((b[1] - a[1]) * (tx - a[0])) / (b[0] - a[0]));
    });
    y1 = Number.isFinite(roof) ? roof : Math.max(...pts.map((p) => p[1]));
    ufpTop = Math.max(...pts.filter((p) => p[1] >= y1 - 0.08).map((p) => p[0]));
  }

  // Turret: hexagonal prism slightly forward of centre, optional rear bustle.
  const gt = geometry?.turret;
  const measuredTurret = gt && gt.max[1] > y1 + 0.2 && gt.max[0] - gt.min[0] > 0.8;
  const tw = measuredTurret ? Math.min(gt.max[2] - gt.min[2], W) * 0.92 : W * 0.78, tl = measuredTurret ? gt.max[0] - gt.min[0] : clamp(L * 0.42, 1.9, 3.2);
  const th = measuredTurret ? gt.max[1] - y1 : clamp(0.62 + m * 0.005, 0.6, 0.95);
  // The turret sits on the roof, behind the top edge of the glacis.
  const tcx = measuredTurret ? Math.min((gt.min[0] + gt.max[0]) / 2, ufpTop - 0.05 - tl * 0.45) : Math.min(L * 0.06, ufpTop - 0.05 - tl * 0.45);
  const tt = y1 + th, cheek = tw * 0.22;
  const tf = tcx + tl * 0.45, tr = tcx - tl * (measuredTurret ? 0.55 : target.bustle ? 0.75 : 0.5);
  // Hexagon [front-l, cheek-l, rear-l, rear-r, cheek-r, front-r]. The roof is the base scaled about
  // its centre (a frustum), which keeps every sloped wall exactly planar.
  // The turret base sits 12 cm into the hull so a sloped roof leaves no gap under it.
  const turretBase = y1 - 0.12;
  const b: Vec3[] = [[tf, turretBase, tw * 0.24], [tf - cheek, turretBase, tw / 2], [tr, turretBase, tw / 2], [tr, turretBase, -tw / 2], [tf - cheek, turretBase, -tw / 2], [tf, turretBase, -tw * 0.24]];
  const cx = b.reduce((sum, p) => sum + p[0], 0) / b.length;
  const t = b.map(([x, , zz]) => [cx + (x - cx) * 0.9, tt, zz * 0.9] as Vec3);
  const tin: Vec3 = [tcx, (y1 + tt) / 2, 0];
  const wall = (i: number, j: number, zone: Zone, id: string) => plate(id, zone, 'turret', [b[i], b[j], t[j], t[i]], tin);
  // Measured silhouette: stacked outlines lofted into triangles; zones follow each face's outward normal.
  const shape = geometry?.turretShape?.levels.filter((l) => l.r.length >= 8 && Math.min(...l.r) >= 0.2) ?? [];
  const lofted = shape.length >= 2 ? (() => {
    const [scx, scz] = geometry!.turretShape!.center, N = shape[0].r.length;
    const levels = shape.map((l, j) => ({ y: j === 0 ? turretBase : Math.max(l.y, y1 + 0.05 * j), r: l.r }));
    const at = (j: number, k: number): Vec3 => {
      const a = ((k % N) / N) * Math.PI * 2, r = levels[j].r[k % N];
      return [scx + r * Math.cos(a), levels[j].y, scz + r * Math.sin(a)];
    };
    const zoneOf = (n: Vec3): Zone => (n[1] > 0.7 ? 'turretRoof' : n[0] > 0.6 ? 'turretFront' : n[0] < -0.6 ? 'turretRear' : 'turretSide');
    const centre: Vec3 = [scx, (levels[0].y + levels.at(-1)!.y) / 2, scz];
    for (let j = 0; j + 1 < levels.length; j++) for (let k = 0; k < N; k++) {
      for (const [id, pts] of [[`t-${j}-${k}-a`, [at(j, k), at(j, k + 1), at(j + 1, k + 1)]], [`t-${j}-${k}-b`, [at(j, k), at(j + 1, k + 1), at(j + 1, k)]]] as [string, Vec3[]][]) {
        const p = plate(id, 'turretSide', 'turret', pts, centre);
        if (!Number.isFinite(p.normal[0])) continue;
        plates.push({ ...p, zone: zoneOf(p.normal), lofted: true });
      }
    }
    const top = levels.length - 1;
    // The roof is a fan of triangles: a 32-gon has near-collinear vertices that defeat the
    // point-in-polygon sign test.
    const apex: Vec3 = [scx, levels[top].y, scz];
    for (let k = 0; k < N; k++) {
      const p = plate(`t-roof-${k}`, 'turretRoof', 'turret', [apex, at(top, k), at(top, k + 1)], centre);
      if (Number.isFinite(p.normal[0])) plates.push({ ...p, lofted: true });
    }
    // Inside the lofted solid when the segment from the turret axis to the point crosses none of its
    // faces (with a margin past the point), so the test matches the drawn triangles exactly.
    const faces = plates.filter((p) => p.lofted);
    const contains = (p: Vec3, margin: number) => {
      if (p[1] < levels[0].y || p[1] > levels[top].y - margin) return false;
      const o: Vec3 = [scx, p[1], scz], d = sub(p, o), len = Math.hypot(...d);
      if (len < 1e-6) return true;
      const dir: Vec3 = [d[0] / len, d[1] / len, d[2] / len];
      for (const f of faces) {
        const den = dir[0] * f.normal[0] + dir[1] * f.normal[1] + dir[2] * f.normal[2];
        if (Math.abs(den) < 1e-9) continue;
        const w = sub(f.points[0], o), t = (w[0] * f.normal[0] + w[1] * f.normal[1] + w[2] * f.normal[2]) / den;
        if (t <= 0 || t > len + margin) continue;
        const q: Vec3 = [o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t];
        let sign = 0, inside = true;
        for (let i = 0; i < f.points.length && inside; i++) {
          const e = sub(f.points[(i + 1) % f.points.length], f.points[i]), r = sub(q, f.points[i]);
          const c: Vec3 = [e[1] * r[2] - e[2] * r[1], e[2] * r[0] - e[0] * r[2], e[0] * r[1] - e[1] * r[0]];
          const sgn = Math.sign(c[0] * f.normal[0] + c[1] * f.normal[1] + c[2] * f.normal[2]);
          if (sgn === 0) continue;
          if (sign === 0) sign = sgn; else if (sgn !== sign) inside = false;
        }
        if (inside) return false;
      }
      return true;
    };
    const radiusAt = (y: number, bearing: number) => {
      let j = 0;
      while (j + 1 < top && y > levels[j + 1].y) j++;
      return levels[Math.min(j, top)].r[bearing % N];
    };
    return { scx, scz, top: levels[top].y, contains, radiusAt };
  })() : undefined;
  if (!lofted) plates.push(
    wall(5, 0, 'turretFront', 't-front'), wall(0, 1, 'turretFront', 't-cheek-l'), wall(4, 5, 'turretFront', 't-cheek-r'),
    wall(1, 2, 'turretSide', 't-side-l'), wall(3, 4, 'turretSide', 't-side-r'), wall(2, 3, 'turretRear', 't-rear'),
    plate('t-roof', 'turretRoof', 'turret', t, tin),
  );
  // Mantlet: a box on the turret face around the gun (at the measured gun height when known).
  const gunY = geometry?.gun ? (geometry.gun.min[1] + geometry.gun.max[1]) / 2 : undefined;
  const my = lofted && gunY !== undefined ? clamp(gunY, y1 + 0.1, lofted.top - 0.1) : y1 + th * 0.5;
  const mx = lofted ? lofted.scx + lofted.radiusAt(my, 0) - 0.12 : b[0][0] + 0.12, mw = lofted ? 0.5 : tw * 0.2, mh = lofted ? Math.min(0.45, (lofted.top - y1) * 0.6) : th * 0.55;
  const mz = mw / 2, mFront = mx + 0.18;
  const mIn: Vec3 = [mx, my, 0];
  plates.push(
    plate('mantlet', 'mantlet', 'turret', [[mFront, my - mh / 2, mz], [mFront, my - mh / 2, -mz], [mFront, my + mh / 2, -mz], [mFront, my + mh / 2, mz]], mIn),
    plate('mantlet-top', 'mantlet', 'turret', [[mFront, my + mh / 2, mz], [mFront, my + mh / 2, -mz], [mx, my + mh / 2, -mz], [mx, my + mh / 2, mz]], mIn),
    plate('mantlet-l', 'mantlet', 'turret', [[mFront, my - mh / 2, mz], [mFront, my + mh / 2, mz], [mx, my + mh / 2, mz], [mx, my - mh / 2, mz]], mIn),
    plate('mantlet-r', 'mantlet', 'turret', [[mFront, my - mh / 2, -mz], [mFront, my + mh / 2, -mz], [mx, my + mh / 2, -mz], [mx, my - mh / 2, -mz]], mIn),
  );

  // Interior. Positions follow common layouts; they are illustrative only.
  const modules: Module[] = [];
  const crew = [...target.crew];
  const has = (role: string) => crew.includes(role);
  const seat: Vec3 = [0.55, 0.85, 0.55];
  const fy = y0 + 0.5, ty = y1 + 0.05;
  const driverZ = target.autoloader || !has('machine_gunner') && !has('radio_operator') ? (target.autoloader ? 0 : z * 0.35) : z * 0.45;
  // The driver sits right behind the front armour at seat height.
  const driverX = Math.min(frontAt(fy + seat[1] / 2), frontAt(fy - seat[1] / 2)) - seat[0] / 2 - 0.12;
  const addCrew = (role: string, center: Vec3, i: number) => modules.push(box(`crew-${role}-${i}`, 'crew', ROLE_LABELS[role] ?? role, center, seat, 100, 8, { role }));
  // Roles beyond one driver / gunner / commander / loader (bow gunners, second gunners…) sit in the hull.
  const seen = new Set<string>();
  const extraRoles = crew.filter((role) => {
    const main = ['driver', 'gunner', 'commander', 'loader'].includes(role) && !seen.has(role);
    seen.add(role);
    return !main;
  });
  if (has('driver')) addCrew('driver', [driverX, fy, driverZ], 0);
  extraRoles.forEach((role, i) => addCrew(role, [driverX - Math.ceil(i / 2) * 0.75, fy, i % 2 ? z * 0.45 : -z * 0.45], i));
  // Western layouts seat gunner and commander on the right, Soviet autoloader tanks put the gunner on the left.
  if (has('gunner')) addCrew('gunner', [tcx + 0.25, ty + 0.1, target.autoloader ? -tw * 0.22 : tw * 0.22], 0);
  if (has('commander')) addCrew('commander', [tcx - 0.45, ty + 0.25, target.autoloader ? tw * 0.22 : tw * 0.24], 0);
  if (has('loader')) addCrew('loader', [tcx - 0.05, ty + 0.05, -tw * 0.24], 0);

  const engineLen = L * 0.27;
  modules.push(
    box('engine', 'engine', '发动机', [x0 + engineLen / 2 + 0.55, y0 + H * 0.42, 0], [engineLen, H * 0.6, W * 0.55], 120, 40),
    box('transmission', 'transmission', '传动装置', [x0 + 0.32, y0 + H * 0.3, 0], [0.4, H * 0.45, W * 0.7], 120, 40),
    // The breech sits on the gun axis directly behind the mantlet.
    box('breech', 'breech', '炮闩', [mx - 0.5, my, 0], [0.9, 0.3, 0.3], 150, 60),
    box('turret-drive', 'turretDrive', '炮塔驱动装置', [tcx + 0.1, ty - 0.05, tw * 0.33], [0.3, 0.25, 0.25], 60, 10),
    box('fcs', 'fcs', '火控系统', [tcx + 0.55, ty + 0.35, tw * 0.3], [0.25, 0.25, 0.25], 50, 5),
    box('radio', 'radio', '电台', [tcx - 0.7, ty + 0.1, tw * 0.33], [0.3, 0.3, 0.25], 40, 5),
    box('fuel-front', 'fuel', '前部油箱', [driverX + 0.05, y0 + H * 0.45, target.autoloader ? -z * 0.55 : -z * 0.55], [0.6, H * 0.6, W * 0.25], 150, 20),
    box('fuel-l', 'fuel', '左侧油箱', [x0 + engineLen + 0.9, y0 + H * 0.6, z * 0.82], [0.9, H * 0.45, 0.3], 150, 20),
    box('fuel-r', 'fuel', '右侧油箱', [x0 + engineLen + 0.9, y0 + H * 0.6, -z * 0.82], [0.9, H * 0.45, 0.3], 150, 20),
  );
  if (target.autoloader) {
    modules.push(box('ammo-carousel', 'ammo', '自动装弹机弹药', [tcx, y0 + 0.17, 0], [1.7, 0.24, 1.7], 60, 5));
    modules.push(box('ammo-hull', 'ammo', '车体前部弹药', [driverX - 0.05, y0 + H * 0.5, z * 0.55], [0.5, H * 0.55, W * 0.22], 60, 5));
  } else {
    if (target.bustle) modules.push(box('ammo-bustle', 'ammo', target.blowout ? '炮塔尾舱弹药（带泄压板）' : '炮塔尾舱弹药', [tr + 0.4, ty + 0.25, 0], [0.55, 0.45, tw * 0.75], 60, 5, { blowout: target.blowout }));
    modules.push(box('ammo-hull', 'ammo', '车体弹药架', [driverX - 0.05, y0 + H * 0.5, target.loader && !extraRoles.length ? -z * 0.5 : z * 0.1], [0.5, H * 0.55, W * 0.22], 60, 5));
    if (!target.bustle) {
      modules.push(box('ammo-side-l', 'ammo', '左侧弹药架', [tcx - 0.2, y0 + H * 0.55, z * 0.78], [1.1, H * 0.5, 0.3], 60, 5));
      modules.push(box('ammo-floor', 'ammo', '底部弹药架', [tcx + 0.1, y0 + 0.15, -z * 0.15], [1.0, 0.2, 0.9], 60, 5));
    }
  }
  // Measured layout replaces the template interior entirely.
  if (geometry?.layout.length) {
    modules.length = 0;
    const STATS: Record<ModuleKind, [string, number, number]> = {
      crew: ['', 100, 8], ammo: ['弹药架', 60, 5], fuel: ['油箱', 150, 20], engine: ['发动机', 120, 40], transmission: ['传动装置', 120, 40],
      breech: ['炮闩', 150, 60], turretDrive: ['炮塔驱动装置', 60, 10], fcs: ['火控系统', 50, 5], radio: ['电台', 40, 5],
    };
    const count: Record<string, number> = {};
    for (const item of geometry.layout) {
      const key = item.role ?? item.kind, i = (count[key] = (count[key] ?? 0) + 1) - 1;
      const [label, hp, absorb] = STATS[item.kind];
      const name = item.kind === 'crew' ? ROLE_LABELS[item.role ?? ''] ?? item.role ?? '乘员'
        : item.kind === 'ammo' ? (item.blowout ? '弹药架（带泄压板）' : '弹药架') : label;
      const id = item.kind === 'crew' ? `crew-${item.role}-${i}` : `${item.kind}-${i}`;
      modules.push({ id, kind: item.kind, label: name, role: item.role, min: [...item.min] as Vec3, max: [...item.max] as Vec3, hp, absorb, blowout: item.blowout,
        boxes: item.boxes?.length ? item.boxes.map((b) => ({ min: [...b.min] as Vec3, max: [...b.max] as Vec3 })) : undefined, parts: item.parts });
    }
  }
  // Template positions suit a mid-size tank; shrink anything that would poke through the
  // armour of a small vehicle so no module can be hit without passing a plate first.
  const hullPlates = plates.filter((p) => p.part === 'hull'), turretPlates = plates.filter((p) => p.id.startsWith('t-'));
  const within = (point: Vec3, shell: Plate[], margin: number) =>
    shell.every((p) => (point[0] - p.points[0][0]) * p.normal[0] + (point[1] - p.points[0][1]) * p.normal[1] + (point[2] - p.points[0][2]) * p.normal[2] < -margin);
  // The turret shell has no floor: it only encloses points above the hull roof (the hull covers the rest).
  const enclosed = (point: Vec3) => within(point, hullPlates, 0.04) || (point[1] >= y1 - 0.02 && (lofted ? lofted.contains(point, 0.04) : within(point, turretPlates, 0.04)));
  // The lofted turret is not convex, so corners alone can miss a box poking out mid-face: sample the
  // box surface every ~10 cm.
  const fits = (module: { min: Vec3; max: Vec3 }) => {
    const steps = [0, 1, 2].map((k) => Math.max(1, Math.ceil((module.max[k] - module.min[k]) / 0.1)));
    for (let i = 0; i <= steps[0]; i++) for (let j = 0; j <= steps[1]; j++) for (let k = 0; k <= steps[2]; k++) {
      if (i > 0 && i < steps[0] && j > 0 && j < steps[1] && k > 0 && k < steps[2]) continue;
      const point: Vec3 = [0, 1, 2].map((a) => module.min[a] + ((module.max[a] - module.min[a]) * [i, j, k][a]) / steps[a]) as Vec3;
      if (!enclosed(point)) return false;
    }
    return true;
  };
  // With the game's damage model loaded the measured modules already sit inside the real armour, which is
  // what is drawn and what fragments meet: they keep their true place and size.
  const real = !!damageMesh?.parts.length;
  // Measured multi-box modules keep their true shape: cells outside the schematic shell are dropped
  // rather than the whole module being squeezed.
  if (!real) for (const module of modules) {
    if (!module.boxes) continue;
    module.boxes = module.boxes.filter(fits);
    if (!module.boxes.length) { module.min = [0, -100, 0]; module.max = [0, -100, 0]; continue; }
    module.min = [0, 1, 2].map((k) => Math.min(...module.boxes!.map((b) => b.min[k]))) as Vec3;
    module.max = [0, 1, 2].map((k) => Math.max(...module.boxes!.map((b) => b.max[k]))) as Vec3;
  }
  if (!real) for (const module of modules) {
    if (module.boxes) continue;
    for (let step = 0; step < 30; step++) {
      if (fits(module)) break;
      const center = module.min.map((v, i) => (v + module.max[i]) / 2) as Vec3;
      // Pull toward the hull centre line and shrink a little each round.
      const goal: Vec3 = [center[0] * 0.92, center[1] > y1 ? y1 + (center[1] - y1) * 0.85 : center[1] < y0 + 0.15 ? center[1] + (y0 + 0.15 - center[1]) * 0.5 + 0.02 : center[1], center[2] * 0.9];
      const half = module.max.map((v, i) => ((v - module.min[i]) / 2) * 0.88) as Vec3;
      module.min = [goal[0] - half[0], goal[1] - half[1], goal[2] - half[2]];
      module.max = [goal[0] + half[0], goal[1] + half[1], goal[2] + half[2]];
    }
  }
  // Missile canisters on air-defence vehicles and drivetrains slung under truck chassis sit outside the
  // armour; they cannot be reached through it, so they are not part of the interior. Crew always stay.
  if (!real) for (let i = modules.length - 1; i >= 0; i--) if (modules[i].kind !== 'crew' && (modules[i].boxes ? !modules[i].boxes!.length : !fits(modules[i]))) modules.splice(i, 1);
  const gunFrom: Vec3 = [mFront, my, 0];
  const gunTo: Vec3 = [geometry?.gun ? Math.max(geometry.gun.max[0], mFront + 1) : mFront + clamp(L * 0.55, 2.4, 5.2), my, 0];
  const built = real ? meshSurface(damageMesh!) : undefined;
  const surface = built ? { surface: built.surface, mesh: built.display, era: built.era } : {};
  return { plates, modules, length: L, width: W, height: lofted ? lofted.top : tt, turretCenter: lofted ? [lofted.scx, y1, lofted.scz] : [tcx, y1, 0], gun: { from: gunFrom, to: gunTo, radius: 0.07 }, protection: geometry?.maps, protectionZones: geometry?.zoneNames, ...surface };
}

/**
 * Where to aim at a zone of the game's damage model: on the faces of that zone that turn towards the shot, the
 * one nearest their area-weighted middle (turret front: the right cheek beside the gun; centre lines of hull
 * plates often carry a seam or the driver's hatch, so a little right of it). Running gear is not a zone's armour,
 * from the front, rear or above only the middle of the vehicle counts, and only the outermost half metre of the
 * zone towards the shot.
 */
export function meshAim(model: TankModel, zone: Zone, dir: Vec3): Vec3 | undefined {
  const faces = (model.surface ?? []).flatMap((part) => part.plates)
    .filter((p) => !/^(?:track|wheel)/.test(p.id) && p.zone === zone && p.normal[0] * dir[0] + p.normal[1] * dir[1] + p.normal[2] * dir[2] < (dir[1] < 0 ? -0.5 : -0.7))
    .map((p) => {
      const [a, b, c] = p.points, u: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
      return { centre: [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3) as Vec3, area };
    })
    .filter((f) => f.area > 1e-4 && (dir[2] !== 0 || Math.abs(f.centre[2]) < 1)
      && (zone === 'turretFront' ? f.centre[2] > 0.25 : zone === 'mantlet' || dir[2] !== 0 ? true : f.centre[2] > 0.05));
  // The outermost layer towards the shot (not the sights, cupolas and the turret behind a glacis).
  const reach = (f: { centre: Vec3 }) => -(f.centre[0] * dir[0] + f.centre[1] * dir[1] + f.centre[2] * dir[2]);
  const front = Math.max(...faces.map(reach));
  const outer = faces.filter((f) => reach(f) >= front - 0.5);
  const total = outer.reduce((sum, f) => sum + f.area, 0);
  if (!total) return undefined;
  const middle = [0, 1, 2].map((k) => outer.reduce((sum, f) => sum + f.centre[k] * f.area, 0) / total) as Vec3;
  return outer.reduce((best, f) => (Math.hypot(f.centre[0] - middle[0], f.centre[1] - middle[1], f.centre[2] - middle[2]) < Math.hypot(best.centre[0] - middle[0], best.centre[1] - middle[1], best.centre[2] - middle[2]) ? f : best)).centre;
}
