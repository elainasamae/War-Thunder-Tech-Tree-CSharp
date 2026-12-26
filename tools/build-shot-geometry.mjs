// Measures each vehicle's real damage model locally (game install required) and writes
// Data/shot/geometry/<id>.json: per-zone protection measured by ray casting the way the in-game
// protection analysis does, glacis angles, hull/turret extents and the boxes of crew and modules.
// It also exports the damage model's own mesh to Data/shot/mesh/<id>.json (the site owner chose to
// publish the game's models; they remain Gaijin Entertainment's property).
//
//   node tools/build-shot-geometry.mjs "E:/steam/steamapps/common/War Thunder" [--all]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCollision, readGrp } from './wt-collision.mjs';

// ---------- vector helpers ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const median = (v) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const quantile = (v, q) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length * q)] : 0; };
const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;

/** Part properties as the game merges them: group defaults, then the part's own keys. */
export function partProps(damageParts = {}) {
  const props = new Map();
  for (const value of Object.values(damageParts)) {
    if (!value || typeof value !== 'object') continue;
    const defaults = Object.fromEntries(Object.entries(value).filter(([key]) => !key.endsWith('_dm')));
    for (const [name, part] of Object.entries(value)) if (name.endsWith('_dm') && part && typeof part === 'object') props.set(name, { ...defaults, ...part });
  }
  return props;
}
// The game's armour classes (armor_classes.blk): material qualities and caps that parts inherit when they
// do not set their own (spall liners, rubber screens, textolite, glass…).
export function loadArmorClasses(dataDir = 'Data', commit, fallback = {}) {
  const dir = commit ? path.join(dataDir, 'datamine/era', commit) : '';
  if (dir && fs.existsSync(dir)) {
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.json')) continue;
      const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
      if (data.RHA_tank_modern) return data;
    }
  }
  return fallback;
}
const ARMOR = /^(?:body|superstructure|turret|gun_mask|gun_trunnion|composite_armor|ex_armor|spall_liner|firewall_armor|track|wheel|body_shield)/;
const NOT_ARMOR = /drive_turret|turret_hydraulics|_gunner|commander|optic|gun_barrel|^ex_decor|^ex_era/;
const MODULE = /^(?:driver|gunner|commander|loader|machine_gunner\d*|ammo_|fuel_tank(?!_exterior)|engine|transmission|cannon_breech|autoloader)/;

function worldTris(node) {
  const m = node.tm, out = new Float64Array(node.tris.length);
  for (let i = 0; i < node.tris.length; i += 3) {
    const x = node.tris[i], y = node.tris[i + 1], z = node.tris[i + 2];
    out[i] = m[0] * x + m[3] * y + m[6] * z + m[9];
    out[i + 1] = m[1] * x + m[4] * y + m[7] * z + m[10];
    // The game's -z is the vehicle's right; the page's right-handed scene (x forward, y up) puts +z on
    // the right, so mirror z once here and every published coordinate follows.
    out[i + 2] = -(m[2] * x + m[5] * y + m[8] * z + m[11]);
  }
  return out;
}
function boxOf(t) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], t[i + k]); max[k] = Math.max(max[k], t[i + k]); }
  return { min, max };
}
const merge = (a, b) => ({ min: a.min.map((v, k) => Math.min(v, b.min[k])), max: a.max.map((v, k) => Math.max(v, b.max[k])) });
function rayBox(o, d, box) {
  let lo = -Infinity, hi = Infinity;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-12) { if (o[k] < box.min[k] || o[k] > box.max[k]) return false; continue; }
    const a = (box.min[k] - o[k]) / d[k], b = (box.max[k] - o[k]) / d[k];
    lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
  }
  return hi >= Math.max(lo, 0);
}
/** All hits of a ray with a triangle soup: [{ t, cos }] (Möller–Trumbore). */
function rayHits(o, d, t, out, tag) {
  for (let i = 0; i < t.length; i += 9) {
    const a = [t[i], t[i + 1], t[i + 2]], e1 = [t[i + 3] - a[0], t[i + 4] - a[1], t[i + 5] - a[2]], e2 = [t[i + 6] - a[0], t[i + 7] - a[1], t[i + 8] - a[2]];
    const p = cross(d, e2), det = dot(e1, p);
    if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det, s = sub(o, a), u = dot(s, p) * inv;
    if (u < 0 || u > 1) continue;
    const q = cross(s, e1), v = dot(d, q) * inv;
    if (v < 0 || u + v > 1) continue;
    const dist = dot(e2, q) * inv;
    if (dist <= 1e-6) continue;
    const n = cross(e1, e2), len = Math.hypot(...n);
    out.push({ t: dist, cos: Math.abs(dot(n, d)) / len, ny: n[1] / len, tag });
  }
}

export function measureVehicleCollision(doc, pack, armorClasses = {}) {
  if (!pack) return undefined;
  const classOf = (prop) => armorClasses[prop?.armorClass] ?? {};
  /** Spall liners: fabric layers that make no fragments of their own and slow the ones that reach them. */
  const isLiner = (name, prop) => /spall_liner/.test(name) || (classOf(prop).createSecondaryShatters === false && /aramid|kevlar|liner/i.test(String(prop?.armorClass ?? '')));
  const collision = readCollision(pack, doc.model);
  const props = partProps(doc.DamageParts);
  const nodes = collision.nodes.filter((n) => n.tris.length).map((n) => ({ ...n, world: worldTris(n) })).map((n) => ({ ...n, box: boxOf(n.world) }));
  const armor = nodes.filter((n) => ARMOR.test(n.name) && !NOT_ARMOR.test(n.name)).map((n) => ({ ...n, prop: props.get(n.name) ?? {} }))
    .filter((n) => (n.prop.armorThickness ?? 0) > 0 && !/spaced_armor_air/.test(String(n.prop.armorClass ?? '')));
  const modules = nodes.filter((n) => MODULE.test(n.name));
  const hullParts = nodes.filter((n) => /^(?:body|superstructure)_(?:front|side|back|top|bottom)/.test(n.name));
  const turretParts = nodes.filter((n) => /^turret_(?:\d+_)?(?:front|side|back|top)_dm$/.test(n.name));
  const bodyShells = nodes.filter((n) => /^cls_body(?:_\d+)?$/.test(n.name));
  if (!hullParts.length && !bodyShells.length) return undefined;
  // cls_body / cls_turret are the hull and turret collision shells; many hull plates carry
  // turret_* names (especially on truck chassis with cls_body_01/02), so part names cannot delimit the turret.
  const shell = (pattern) => {
    const found = nodes.filter((n) => pattern.test(n.name));
    return found.length ? found.map((n) => n.box).reduce(merge) : undefined;
  };
  const hull = shell(/^cls_body(?:_\d+)?$/) ?? hullParts.map((n) => n.box).reduce(merge);
  const turret = shell(/^cls_turret$/) ?? (turretParts.length ? turretParts.map((n) => n.box).reduce(merge) : undefined);
  const center = (hull.min[0] + hull.max[0]) / 2;

  // One ray: armour crossed before the first internal module (or the vehicle's middle).
  function cast(o, d, stopAt) {
    const hits = [];
    for (const part of armor) if (rayBox(o, d, part.box)) rayHits(o, d, part.world, hits, part);
    let stop = stopAt;
    for (const m of modules) if (rayBox(o, d, m.box)) { const h = []; rayHits(o, d, m.world, h, m); for (const x of h) stop = Math.min(stop, x.t); }
    hits.sort((a, b) => a.t - b.t);
    const before = hits.filter((h) => h.t < stop);
    if (!before.length) return undefined;
    let k = 0, c = 0;
    const byPart = new Map();
    for (const h of before) (byPart.get(h.tag) ?? byPart.set(h.tag, []).get(h.tag)).push(h);
    for (const [part, list] of byPart) {
      const p = part.prop, cls = classOf(p);
      const kq = p.genericArmorQuality ?? cls.genericArmorQuality ?? cls.armorQuality ?? 1;
      const cq = p.cumulativeArmorQuality ?? cls.cumulativeArmorQuality ?? cls.armorQuality ?? 1;
      for (let i = 0; i < list.length; i += 2) {
        const enter = list[i], exit = list[i + 1];
        // Variable-thickness parts are measured through the mesh; plates use thickness / cos.
        // Composite (non-steel) parts and variable-thickness castings are measured through the mesh;
        // steel plates use their listed thickness / cos. Calibrated against the in-game protection
        // analysis (M1A2 SEPv2 cheek 696 / LFP 390, Leopard 2A7V LFP 333, Leclerc S2 turret 263).
        const solid = p.variableThickness || !/RHA|CHA|steel|^$/i.test(String(p.armorClass ?? ''));
        let mm = solid && exit ? (exit.t - enter.t) * 1000 : p.armorThickness / Math.max(enter.cos, 0.05);
        const cap = p.armorEffectiveThicknessMax ?? p.genericEffectiveThicknessMax ?? cls.genericEffectiveThicknessMax;
        if (cap) mm = Math.min(mm, cap);
        k += mm * kq; c += mm * cq;
      }
    }
    const at = [o[0] + d[0] * before[0].t, o[1] + d[1] * before[0].t, o[2] + d[2] * before[0].t];
    return { first: before[0], at, k, c };
  }
  // Protection maps, one per view: a 6 cm grid of the armour crossed before the first internal
  // module, like the in-game protection analysis. Cells store KE / CE in mm and the zone hit first.
  const ZONES = ['hullUpper', 'hullLower', 'hullSide', 'hullRear', 'hullRoof', 'hullFloor', 'turretFront', 'turretSide', 'turretRear', 'turretRoof', 'mantlet'];
  const step = 0.06, isMantlet = (name) => /^gun_(?:mask|trunnion)/.test(name);
  // A hit belongs to the turret when it lands on a turret part or within the turret's extent above
  // the hull roof (add-on screens and wedges carry hull-style names).
  // Some turret shells (M1A2) reach down to the floor: nothing below the hull roof counts as turret.
  const turretTop = turret ? Math.max(turret.min[1] + 0.04, hull.max[1] - 0.2) : Infinity;
  const isTurretHit = (h) => !!turret && !!h.at && h.at[1] >= turretTop
    && h.at[0] >= turret.min[0] - 0.3 && h.at[0] <= turret.max[0] + 0.3 && h.at[2] >= turret.min[2] - 0.3 && h.at[2] <= turret.max[2] + 0.3;
  const maxY = Math.max(hull.max[1], turret?.max[1] ?? 0);
  const zones = {};
  const views = {
    front: { dir: [-1, 0, 0], u: [hull.min[2], hull.max[2]], v: [0.1, maxY], ray: (u, v) => [hull.max[0] + 3, v, u], depth: hull.max[0] + 3 - center,
      zone: (h) => (isMantlet(h.tag.name) ? 'mantlet' : isTurretHit(h) ? 'turretFront' : h.ny >= 0 ? 'hullUpper' : 'hullLower') },
    rear: { dir: [1, 0, 0], u: [hull.min[2], hull.max[2]], v: [0.1, maxY], ray: (u, v) => [hull.min[0] - 3, v, u], depth: center - hull.min[0] + 3,
      zone: (h) => (isTurretHit(h) ? 'turretRear' : 'hullRear') },
    side: { dir: [0, 0, -1], u: [hull.min[0], hull.max[0]], v: [0.1, maxY], ray: (u, v) => [u, v, hull.max[2] + 3], depth: hull.max[2] + 3,
      zone: (h) => (isTurretHit(h) || isMantlet(h.tag.name) ? 'turretSide' : 'hullSide') },
    top: { dir: [0, -1, 0], u: [hull.min[0], hull.max[0]], v: [hull.min[2], hull.max[2]], ray: (u, v) => [u, maxY + 3, v], depth: maxY + 3 - (hull.min[1] + hull.max[1]) / 2,
      zone: (h) => (isTurretHit(h) || isMantlet(h.tag.name) ? 'turretRoof' : 'hullRoof') },
  };
  const maps = {};
  for (const [name, view] of Object.entries(views)) {
    const cols = Math.ceil((view.u[1] - view.u[0]) / step), rows = Math.ceil((view.v[1] - view.v[0]) / step);
    const k = new Array(cols * rows).fill(0), c = new Array(cols * rows).fill(0), zone = new Array(cols * rows).fill(-1), angle = new Array(cols * rows).fill(0);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const r = cast(view.ray(view.u[0] + (i + 0.5) * step, view.v[0] + (j + 0.5) * step), view.dir, view.depth);
      if (!r) continue;
      const z = view.zone({ ...r.first, at: r.at });
      k[j * cols + i] = Math.round(r.k); c[j * cols + i] = Math.round(r.c); zone[j * cols + i] = ZONES.indexOf(z);
      // Entry angle on the real outer plate, as the in-game analysis reports it.
      angle[j * cols + i] = Math.round((Math.acos(Math.min(1, r.first.cos)) * 180) / Math.PI);
      (zones[z] ??= { k: [], c: [], cos: [] });
      zones[z].k.push(r.k); zones[z].c.push(r.c); zones[z].cos.push(r.first.cos);
    }
    // u along x is shifted like every other published coordinate (hull centred on x = 0).
    const shift = name === 'side' || name === 'top' ? center : 0;
    maps[name] = { u0: round(view.u[0] - shift), v0: round(view.v[0]), step, cols, rows, k, c, zone, angle };
  }
  const measured = {};
  for (const [zone, z] of Object.entries(zones)) {
    if (z.k.length < 4) continue;
    // Typical (median), weak spot (20th percentile) and strong area (80th percentile) values.
    measured[zone] = { k: Math.round(median(z.k)), c: Math.round(median(z.c)), kWeak: Math.round(quantile(z.k, 0.2)), kStrong: Math.round(quantile(z.k, 0.8)),
      angle: round((Math.acos(Math.min(1, median(z.cos))) * 180) / Math.PI, 1), rays: z.k.length };
  }

  // Interior layout: crew by role (tank_crew dmPart), clustered racks and tanks, single modules.
  const box = (n) => ({ min: n.box.min.map((v, k) => round(k === 0 ? v - center : v)), max: n.box.max.map((v, k) => round(k === 0 ? v - center : v)) });
  const layout = [];
  for (const [role, info] of Object.entries(doc.tank_crew ?? {})) {
    const node = info && typeof info === 'object' && info.dmPart && nodes.find((n) => n.name === info.dmPart);
    if (node) layout.push({ kind: 'crew', role: role.replace(/\d+$/, ''), ...box(node), parts: [node.name] });
  }
  const fatal = new Map();
  for (const stowage of Object.values(doc.ammoStowages ?? {})) {
    if (!stowage || typeof stowage !== 'object') continue;
    for (const shells of [].concat(stowage.shells ?? [])) {
      if (!shells || typeof shells !== 'object') continue;
      const deadly = shells.fatalExplosion ?? stowage.fatalExplosion ?? true;
      for (const key of Object.keys(shells)) if (key.endsWith('_dm')) fatal.set(key, deadly);
    }
  }
  // Single-link clustering keeps a rack of many rounds as one box.
  const cluster = (list, gap) => {
    const groups = [];
    for (const n of list) {
      const near = groups.filter((g) => g.box.min.every((v, k) => v - gap <= n.box.max[k]) && g.box.max.every((v, k) => v + gap >= n.box.min[k]));
      const joined = { box: n.box, parts: [n] };
      for (const g of near) { joined.box = merge(joined.box, g.box); joined.parts.push(...g.parts); groups.splice(groups.indexOf(g), 1); }
      groups.push(joined);
    }
    return groups;
  };
  // Multi-piece parts (sights + computers, a turret ring) must not become one box spanning the
  // vehicle: rasterise their surface on a 12 cm grid and merge the cells into boxes.
  const voxelBoxes = (parts, cell = 0.12) => {
    const cells = new Set();
    for (const part of parts) {
      const t = part.world;
      for (let i = 0; i < t.length; i += 9) {
        const a = [t[i], t[i + 1], t[i + 2]], b = [t[i + 3], t[i + 4], t[i + 5]], c = [t[i + 6], t[i + 7], t[i + 8]];
        const n = Math.max(1, Math.ceil(Math.max(Math.hypot(...sub(b, a)), Math.hypot(...sub(c, a)), Math.hypot(...sub(c, b))) / (cell * 0.4)));
        for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
          const w = n - u - v;
          const p = [0, 1, 2].map((k) => (a[k] * u + b[k] * v + c[k] * w) / n);
          cells.add(p.map((x) => Math.floor(x / cell)).join(','));
        }
      }
    }
    // Merge runs along x, then stack identical runs along z.
    const runs = new Map();
    for (const key of [...cells].map((k) => k.split(',').map(Number)).sort((p, q) => p[1] - q[1] || p[2] - q[2] || p[0] - q[0])) {
      const row = `${key[1]},${key[2]}`, list = runs.get(row) ?? runs.set(row, []).get(row), last = list.at(-1);
      if (last && last[1] === key[0] - 1) last[1] = key[0]; else list.push([key[0], key[0]]);
    }
    const slabs = new Map();
    for (const [row, list] of runs) {
      const [y, z] = row.split(',').map(Number);
      for (const [x0, x1] of list) {
        const id = `${x0},${x1},${y}`, open = slabs.get(id);
        if (open && open.at(-1).z1 === z - 1) open.at(-1).z1 = z; else (open ?? slabs.set(id, []).get(id)).push({ x0, x1, y, z0: z, z1: z });
      }
    }
    return [...slabs.values()].flat().map(({ x0, x1, y, z0, z1 }) => box({ box: { min: [x0 * cell, y * cell, z0 * cell], max: [(x1 + 1) * cell, (y + 1) * cell, (z1 + 1) * cell] } }));
  };
  const withBoxes = (kind, parts, extra = {}) => {
    const all = parts.map((n) => n.box).reduce(merge);
    layout.push({ kind, ...extra, ...box({ box: all }), parts: parts.map((n) => n.name), boxes: parts.length && kind !== 'ammo' && kind !== 'fuel' ? voxelBoxes(parts) : parts.map((n) => box(n)) });
  };
  // A rack keeps one box per round, as the game models them.
  for (const g of cluster(nodes.filter((n) => /^ammo_/.test(n.name)), 0.12))
    withBoxes('ammo', g.parts, { blowout: g.parts.every((p) => fatal.get(p.name) === false) || undefined });
  for (const g of cluster(nodes.filter((n) => /^fuel_tank(?!_exterior)/.test(n.name)), 0.1)) withBoxes('fuel', g.parts);
  for (const [kind, pattern] of [['engine', /^engine_dm$/], ['transmission', /^transmission_dm$/], ['breech', /^cannon_breech_dm$/], ['fcs', /^fire_control_system_dm$/], ['radio', /^radio_station_dm$/], ['turretDrive', /^drive_turret_h_dm$/]]) {
    const node = nodes.find((n) => pattern.test(n.name));
    if (node) withBoxes(kind, [node]);
  }
  const barrel = nodes.find((n) => n.name === 'gun_barrel_dm');
  // Hull side silhouette: 2D convex hull (x, y) of the hull plates (body_* / superstructure_*). Where
  // those do not reach the nose (some models name their front plates otherwise), the coarser hull
  // collision shell is used instead. Collinear runs are merged so each edge is one plate.
  const hullProfile = (() => {
    const fromParts = (list) => list.flatMap((n) => { const out = []; for (let i = 0; i < n.world.length; i += 3) out.push([n.world[i] - center, n.world[i + 1]]); return out; });
    const plates = nodes.filter((n) => /^(?:body|superstructure)_(?:front|top|bottom|back|side)/.test(n.name));
    let pts = fromParts(plates);
    const hasFront = ['body_front_dm', 'superstructure_front_dm'].every((name) => plates.some((n) => n.name === name));
    if (bodyShells.length && (!pts.length || !hasFront)) pts = fromParts(bodyShells);
    if (pts.length < 6) return undefined;
    const q = pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [], upper = [];
    for (const p of q) { while (lower.length > 1 && turn(lower.at(-2), lower.at(-1), p) <= 1e-9) lower.pop(); lower.push(p); }
    for (const p of [...q].reverse()) { while (upper.length > 1 && turn(upper.at(-2), upper.at(-1), p) <= 1e-9) upper.pop(); upper.push(p); }
    let poly = [...lower.slice(0, -1), ...upper.slice(0, -1)];
    // Merge edges shorter than 8 cm or within 4 degrees of their neighbour.
    for (let changed = true; changed && poly.length > 3;) {
      changed = false;
      for (let i = 0; i < poly.length && poly.length > 3; i++) {
        const a = poly[(i - 1 + poly.length) % poly.length], b = poly[i], c = poly[(i + 1) % poly.length];
        const ang = (u, v) => Math.atan2(v[1] - u[1], v[0] - u[0]);
        const bend = Math.abs(((ang(b, c) - ang(a, b) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
        if (Math.hypot(c[0] - b[0], c[1] - b[1]) < 0.08 || bend < (4 * Math.PI) / 180) { poly.splice(i, 1); changed = true; }
      }
    }
    // The upper hull spans the tracks; the side plates only bound the lower hull between them.
    const halfWidth = ((hull.max[2] - hull.min[2]) / 2) * 0.95;
    return { points: poly.map((p) => [round(p[0]), round(p[1])]), halfWidth: round(halfWidth) };
  })();
  // Turret outline as stacked contours: armour points above the hull roof (gun and mantlet excluded),
  // per height band the 2D convex hull, sampled as the radius along 32 bearings from a common centre.
  // A coarse silhouette, not the mesh.
  const turretShape = (() => {
    if (!turret) return undefined;
    const roof = hull.max[1] - 0.06;
    // Parts mounted on the turret share cls_turret's rotation (only their offsets differ); hull plates
    // and add-ons carry the hull's. When both rotations coincide, fall back to the roof height.
    const rotation = (n) => n?.tm?.slice(0, 9);
    const same = (a, b) => !!a && !!b && a.every((v, i) => Math.abs(v - b[i]) < 0.003);
    const turretRot = rotation(nodes.find((n) => n.name === 'cls_turret')), hullRot = rotation(nodes.find((n) => n.name === 'cls_body'));
    const byRotation = turretRot && !same(turretRot, hullRot);
    const pts = [], turretTris = [];
    for (const part of armor) {
      if (/^gun_|^ex_decor/.test(part.name) || (byRotation && !same(rotation(part), turretRot))) continue;
      const t = part.world;
      turretTris.push(t);
      for (let i = 0; i < t.length; i += 3)
        if (t[i + 1] >= roof - (byRotation ? 0.25 : 0) && (byRotation || (t[i] >= turret.min[0] - 0.5 && t[i] <= turret.max[0] + 0.5))) pts.push([t[i] - center, Math.max(t[i + 1], roof), t[i + 2]]);
    }
    if (pts.length < 30) return undefined;
    // Sights, cupolas and mounts poke above the roof; the 97th height percentile is the roof line.
    const heights = pts.map((p) => p[1]).sort((a, b) => a - b);
    const top = heights[Math.floor(heights.length * 0.97)], bottom = heights[0];
    if (top - bottom < 0.2) return undefined;
    const levels = 6, band = (top - bottom) / (levels - 1);
    const hull2d = (list) => {
      const q = [...list].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lower = [], upper = [];
      for (const p of q) { while (lower.length > 1 && turn(lower.at(-2), lower.at(-1), p) <= 0) lower.pop(); lower.push(p); }
      for (const p of [...q].reverse()) { while (upper.length > 1 && turn(upper.at(-2), upper.at(-1), p) <= 0) upper.pop(); upper.push(p); }
      return [...lower.slice(0, -1), ...upper.slice(0, -1)];
    };
    const all = hull2d(pts.map((p) => [p[0], p[2]]));
    const cx = all.reduce((s, p) => s + p[0], 0) / all.length, cz = all.reduce((s, p) => s + p[1], 0) / all.length;
    const BEARINGS = 32;
    // Distance from the centre to the polygon boundary along a bearing (polygon contains the centre or it is clamped).
    const radius = (poly, angle) => {
      const d = [Math.cos(angle), Math.sin(angle)];
      let best = 0;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], e = [b[0] - a[0], b[1] - a[1]], w = [a[0] - cx, a[1] - cz];
        const den = d[0] * e[1] - d[1] * e[0];
        if (Math.abs(den) < 1e-9) continue;
        const t = (w[0] * e[1] - w[1] * e[0]) / den, u = (w[0] * d[1] - w[1] * d[0]) / den;
        if (t > 0 && u >= 0 && u <= 1) best = Math.max(best, t);
      }
      return best;
    };
    // Exact cross-section at height y: where each triangle crosses the plane (low-poly meshes have
    // no vertices at most heights, so nearby vertices alone leave notches in the outline).
    const mean = (r) => r.reduce((sum, v) => sum + v, 0) / r.length;
    const sectionAt = (y, first, below) => {
      const slice = [];
      for (const t of turretTris) for (let i = 0; i < t.length; i += 9) {
        const v = [0, 3, 6].map((o) => [t[i + o] - center, t[i + o + 1], t[i + o + 2]]);
        for (const [a, b] of [[v[0], v[1]], [v[1], v[2]], [v[2], v[0]]]) {
          if ((a[1] - y) * (b[1] - y) > 0 || a[1] === b[1]) continue;
          const f = (y - a[1]) / (b[1] - a[1]);
          slice.push([a[0] + (b[0] - a[0]) * f, a[2] + (b[2] - a[2]) * f]);
        }
      }
      // The lowest slice sits on the roof line, where the walls may end slightly above it.
      if (first) slice.push(...pts.filter((p) => p[1] <= y + band * 0.5).map((p) => [p[0], p[2]]));
      if (slice.length < 3) return undefined;
      const poly = hull2d(slice);
      if (poly.length < 3) return undefined;
      const r = Array.from({ length: BEARINGS }, (_, k) => round(radius(poly, (k / BEARINGS) * Math.PI * 2), 3));
      // A slice that no longer surrounds the centre, or that shrinks to a cupola / weapon station
      // (under 60 % of the slice below), is past the roof.
      return Math.min(...r) < 0.2 || (below && mean(r) < mean(below) * 0.6) ? undefined : r;
    };
    const out = [];
    for (let j = 0; j < levels; j++) {
      const y = bottom + j * band, r = sectionAt(y, j === 0, out.at(-1)?.r);
      if (r) { out.push({ y: round(y), r }); continue; }
      if (!out.length) continue;
      // The roof lies between the last full slice and this one: find it by bisection.
      let lo = out.at(-1).y, hi = y, best;
      for (let k = 0; k < 8; k++) { const mid = (lo + hi) / 2, rm = sectionAt(mid, false, out.at(-1).r); if (rm) { lo = mid; best = { y: round(mid), r: rm }; } else hi = mid; }
      if (best && best.y - out.at(-1).y > 0.02) out.push(best);
      break;
    }
    return out.length >= 2 ? { center: [round(cx), round(cz)], levels: out } : undefined;
  })();
  // The damage model itself, for display and for the shell's first hit: every collision part except the
  // coarse cls_* shells, welded and quantised to millimetres. Armour parts carry whether they turn
  // with the turret (zones are assigned per face on the page).
  const mesh = (() => {
    const rotation = (n) => n?.tm?.slice(0, 9);
    const same = (a, b) => !!a && !!b && a.every((v, i) => Math.abs(v - b[i]) < 0.003);
    const turretRot = rotation(nodes.find((n) => n.name === 'cls_turret')), hullRot = rotation(nodes.find((n) => n.name === 'cls_body'));
    const byRotation = turretRot && !same(turretRot, hullRot);
    const armorNames = new Set(armor.map((n) => n.name));
    // Nominal thickness (mm) of each armour part: what fragments and the penetrator spend crossing it.
    // Spall liners stop fragments only up to their effective thickness against secondary shatters.
    const thickness = new Map(armor.map((n) => {
      const cls = classOf(n.prop), raw = n.prop.armorThickness ?? 0;
      return [n.name, Math.round(isLiner(n.name, n.prop) ? Math.min(raw, cls.secondaryShatterEffectiveThicknessMax ?? cls.genericEffectiveThicknessMax ?? raw) : raw)];
    }));
    const liners = new Set(armor.filter((n) => isLiner(n.name, n.prop)).map((n) => n.name));
    const INTERNAL = /^(?:driver|gunner|commander(?!_panoramic)|loader|machine_gunner|radio_operator|ammo_|fuel_tank(?!_exterior)|engine|transmission|cannon_breech|autoloader|fire_control|power_system|radio_station|radiator|driver_controls|drive_turret|turret_hydraulics)/;
    const parts = [];
    for (const n of nodes) {
      if (/^cls_/.test(n.name)) continue;
      const index = new Map(), v = [], i = [];
      const id = (k) => {
        const p = [Math.round((n.world[k] - center) * 1000), Math.round(n.world[k + 1] * 1000), Math.round(n.world[k + 2] * 1000)], key = p.join();
        let at = index.get(key);
        if (at === undefined) { at = v.length / 3; index.set(key, at); v.push(...p); }
        return at;
      };
      for (let k = 0; k < n.world.length; k += 9) {
        const a = id(k), b = id(k + 3), c = id(k + 6);
        if (a !== b && b !== c && a !== c) i.push(a, b, c);
      }
      if (!i.length) continue;
      const g = armorNames.has(n.name) ? 'armor' : INTERNAL.test(n.name) ? 'int' : 'ext';
      const cy = n.box.min[1] / 2 + n.box.max[1] / 2;
      const onTurret = /^gun_/.test(n.name) || (byRotation ? same(rotation(n), turretRot) : /^turret/.test(n.name) && cy > hull.max[1] - 0.06);
      // Explosive reactive armour blocks: kinetic / chemical protection equivalents (mm) and their caps.
      const p = props.get(n.name) ?? {};
      const era = /^ERA_/i.test(String(p.armorClass ?? '')) && (p.kineticProtectionEquivalent || p.cumulativeProtectionEquivalent)
        ? { e: [p.kineticProtectionEquivalent ?? 0, p.cumulativeProtectionEquivalent ?? 0, p.genericEffectiveThicknessMax ?? 0, p.cumulativeEffectiveThicknessMax ?? 0], ec: p.armorClass } : {};
      parts.push({ n: n.name, g, ...(onTurret ? { t: 1 } : {}), ...(g === 'armor' ? { a: thickness.get(n.name) } : {}), ...(liners.has(n.name) ? { l: 1 } : {}), ...era, v, i });
    }
    return { parts };
  })();
  return {
    mesh,
    hull: box({ box: hull }), turret: turret && box({ box: turret }),
    gun: barrel && box(barrel), turretShape, hullProfile, zones: measured, zoneNames: ZONES, maps, layout,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const game = process.argv[2];
  if (!game) throw Error('usage: build-shot-geometry.mjs <War Thunder folder> [--all] [--shot-dir <dir>]');
  const shotDirArg = process.argv.indexOf('--shot-dir');
  const shotDir = shotDirArg >= 0 && process.argv[shotDirArg + 1] ? process.argv[shotDirArg + 1] : 'Data/shot';
  const all = process.argv.includes('--all');
  const index = JSON.parse(fs.readFileSync('Data/datamine/vehicles/index.json', 'utf8'));
  const only = process.env.ONLY?.split(',');
  const targets = JSON.parse(fs.readFileSync(`${shotDir}/targets.json`, 'utf8')).targets.filter((t) => (only ? only.includes(t.id) : all || (t.rank ?? 0) >= 7));
  const dmClasses = fs.existsSync(`${shotDir}/damage-model.json`) ? JSON.parse(fs.readFileSync(`${shotDir}/damage-model.json`, 'utf8')).classes ?? {} : {};
  const armorClasses = loadArmorClasses('Data', index.commit, dmClasses);

  // Collision resources are named after the vehicle's model, not its id (variants share models).
  // Scan patch packs first so incremental client updates override base packs.
  const models = {};
  for (const base of ['patch/content/base/res/', 'content/base/res/']) {
    const res = `${game}/${base}`;
    for (const dir of ['tanks', '']) {
      const folder = res + dir;
      if (!fs.existsSync(folder)) continue;
      for (const file of fs.readdirSync(folder).filter((f) => f.endsWith('.grp'))) {
        const fullPath = res + (dir ? `${dir}/` : '') + file;
        const fd = fs.openSync(fullPath, 'r'), head = Buffer.alloc(Math.min(65536, fs.statSync(fullPath).size));
        fs.readSync(fd, head, 0, head.length, 0);
        fs.closeSync(fd);
        try { for (const r of readGrp(head)) if (r.name.endsWith('_collision')) models[r.name.slice(0, -10)] ??= fullPath; } catch { /* not a pack */ }
      }
    }
  }

  function resolveVehicleDoc(target) {
    const candidates = [
      target.dm && `Data${target.dm}`,
      index.entries.find((e) => e.id === target.id)?.detailUrl && `Data${index.entries.find((e) => e.id === target.id).detailUrl}`,
      target.dm && `Data/shot/rollback-20261111/datamine/${path.basename(target.dm)}`,
    ].filter(Boolean);
    const found = candidates.find((file) => fs.existsSync(file));
    if (!found) throw Error(`missing vehicle datamine file for ${target.id}`);
    return JSON.parse(fs.readFileSync(found, 'utf8'));
  }

  // One file per vehicle (maps are large); the page loads the selected target's file only.
  fs.mkdirSync(`${shotDir}/geometry`, { recursive: true });
  fs.mkdirSync(`${shotDir}/mesh`, { recursive: true });
  const available = [];
  let done = 0;
  for (const target of targets) {
    try {
      const doc = resolveVehicleDoc(target);
      const measured = measureVehicleCollision(doc, models[doc.model], armorClasses);
      if (measured) {
        const { mesh, ...g } = measured;
        fs.writeFileSync(`${shotDir}/geometry/${target.id}.json`, JSON.stringify(g));
        fs.writeFileSync(`${shotDir}/mesh/${target.id}.json`, JSON.stringify(mesh));
        available.push(target.id);
      }
    } catch (error) { console.warn(target.id, error.message); }
    if (++done % 20 === 0) console.log(`${done}/${targets.length}`);
  }
  const listFile = `${shotDir}/geometry/index.json`;
  const previous = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')).vehicles : [];
  fs.writeFileSync(listFile, JSON.stringify({ generatedAt: new Date().toISOString(), source: `game damage models (measured values; meshes in ${shotDir}/mesh)`,
    vehicles: [...new Set([...previous, ...available])].sort() }));
  console.log(JSON.stringify({ vehicles: available.length, of: targets.length }));
}
