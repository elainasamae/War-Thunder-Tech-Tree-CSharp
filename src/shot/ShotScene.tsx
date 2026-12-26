import { uiText } from '../shared/site-language';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createVehiclePaint } from './vehiclePaint';
import { createClassicTracks } from './classicTracks';
import projectileSheet from './projectile-sprites.webp';
import { frameInspection } from './frameInspection';
import { createHitInspectionStyle } from './hitInspectionStyle';
import type { InspectionFrame } from './hitPlayback';
import type { XrayColors } from './game';
import './vehiclePaint.css';
import type { Module, TankModel, Target, Vec3, Zone } from './model';
import type { ShotResult } from './sim';
import type { Penetrability, ShotAnalysis } from './engine';
import { buildTimeline, type Burst, type Timeline } from './effects';
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export type CameraView = 'front' | 'side' | 'rear' | 'oblique' | 'top';
export interface ShotSceneHandle { view: (view: CameraView) => void; replay: () => void; inspect: (frame: InspectionFrame) => void }
interface Props {
  vehicleId: string;
  skin?: Target['paint'];
  colors: XrayColors;
  model: TankModel;
  result: ShotResult | null;
  xray: boolean;
  gameMeshOnly?: boolean;
  replayGroups?: ReadonlyMap<string, number>;
  onShoot?: (origin: Vec3, direction: Vec3) => void;
  onHover: (zone: Zone | null) => void;
  /** The game's protection analysis of a line of fire (colours the sight and the vehicle); none on the schematic model. */
  analyze?: (origin: Vec3, direction: Vec3) => ShotAnalysis | null;
  /** Colour the vehicle by it, as the game's protection analysis does (hidden while a shot is shown). */
  overlay?: boolean;
  ammo?: string;
  caliber?: number;
  shellType?: string;
  bullet?: string;
}
// The game's protection analysis: a grid of 128 columns across the view, filled coarse to fine (protectionmap.blk).
const ANALYSIS_GRID = 128, ANALYSIS_PASSES = [8, 4, 2, 1], ANALYSIS_ALPHA = 0.5;
const VERDICT_RGB: Record<Penetrability, [number, number, number]> = { effective: [40, 205, 70], chance: [255, 200, 0], ineffective: [235, 40, 40] };
export const VERDICT_LABELS: Record<Penetrability, string> = { effective: '可击穿', chance: '可能击穿', ineffective: '无法击穿' };
/** What the sight's indicator says beside the reticle: the verdict, the numbers behind it and why, if not plain. */
function reticleText(a: ShotAnalysis): [string, string] {
  const label = VERDICT_LABELS[a.verdict], lines: string[] = [];
  const numbers = Number.isFinite(a.armor) ? [`装甲 ${Math.round(a.armor)} 毫米`, `穿深 ${Math.round(a.pen)} 毫米`] : [];
  if (a.ricochet >= 0.01 && !a.reason.includes('跳弹')) numbers.push(`跳弹 ${Math.round(a.ricochet * 100)}%`);
  if (numbers.length) lines.push(numbers.join(' · '));
  if (a.reason !== label && a.reason !== '可击穿') lines.push(a.reason);
  return [label, lines.join('\n')];
}

const STATE_COLORS = { damaged: 0xf2c94c, destroyed: 0xe5484d };
const BURST_COLORS: Record<Burst['kind'], number> = { flash: 0xfff1c1, era: 0xffb347, explosion: 0xff6a00, fireball: 0xff7a1a, pressure: 0xff2d3a };
const toV = (v: Vec3) => new THREE.Vector3(...v);

function plateGeometry(points: Vec3[]) {
  const geometry = new THREE.BufferGeometry();
  const positions: number[] = [];
  for (let i = 1; i < points.length - 1; i++) positions.push(...points[0], ...points[i], ...points[i + 1]);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}
function moduleMesh(module: Module, colors: XrayColors): THREE.Object3D {
  // Measured shapes render as their boxes, sharing one material so state colours apply to all.
  if (module.boxes) {
    const group = new THREE.Group(), material = new THREE.MeshStandardMaterial({ color: colors[module.kind], roughness: 0.6 });
    for (const b of module.boxes) {
      const size = toV(b.max).sub(toV(b.min)), center = toV(b.min).add(toV(b.max)).multiplyScalar(0.5);
      // Rounds of a rack keep a small gap so they read as individual shells.
      const shrink = module.kind === 'ammo' ? 0.85 : 1;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x * shrink, size.y * shrink, size.z * shrink), material);
      mesh.position.copy(center);
      group.add(mesh);
    }
    group.userData.material = material;
    return group;
  }
  const size = toV(module.max).sub(toV(module.min));
  const center = toV(module.min).add(toV(module.max)).multiplyScalar(0.5);
  const geometry = module.kind === 'crew'
    ? new THREE.CapsuleGeometry(Math.min(size.x, size.z) * 0.38, size.y * 0.45, 4, 10)
    : module.id === 'ammo-carousel' ? new THREE.CylinderGeometry(size.x / 2, size.x / 2, size.y, 24)
    : new THREE.BoxGeometry(size.x, size.y, size.z);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: colors[module.kind], roughness: 0.6 }));
  mesh.position.copy(center);
  mesh.userData.module = module.id;
  mesh.userData.material = mesh.material;
  return mesh;
}

export const ShotScene = forwardRef<ShotSceneHandle, Props>(function ShotScene(props, ref) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const paint = useRef<ReturnType<typeof createVehiclePaint> | null>(null);
  latest.current = props;
  const api = useRef<(ShotSceneHandle & { update: () => void; rebuild: () => void; analysis: () => void }) | null>(null);
  const [error, setError] = useState('');
  useImperativeHandle(ref, () => ({ view: (v) => api.current?.view(v), replay: () => api.current?.replay(), inspect: (frame) => api.current?.inspect(frame) }), []);

  useEffect(() => {
    const element = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setError('当前浏览器无法启用 WebGL，无法显示三维模型。');
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.maxPolarAngle = Math.PI * 0.49;
    orbit.minDistance = 4;
    orbit.maxDistance = 40;
    const sky = new THREE.HemisphereLight(0xffffff, 0xc7c5bc, 3.1);
    scene.add(sky);
    const sun = new THREE.DirectionalLight(0xffffff, 4.5);
    sun.position.set(6, 10, 4);
    scene.add(sun);
    const ground = new THREE.GridHelper(30, 30, 0x8899aa, 0x8899aa);
    (ground.material as THREE.Material).transparent = true;
    (ground.material as THREE.Material).opacity = 0.25;
    scene.add(ground);

    const tank = new THREE.Group();
    const effects = new THREE.Group();
    scene.add(tank, effects);
    let armorMeshes: THREE.Mesh[] = [];
    let moduleMeshes = new Map<string, THREE.Object3D>();
    const armorMaterial = new THREE.MeshStandardMaterial({ color: 0x6b7a4f, roughness: 0.85, metalness: 0.1, side: THREE.DoubleSide, flatShading: true });
    const inspection = createHitInspectionStyle(armorMaterial);
    sky.layers.enable(inspection.layer);
    sun.layers.enable(inspection.layer);
    const turretMaterial = armorMaterial.clone();
    turretMaterial.color.set(0x76875a);
    // Running gear, barrel, sights and stowage of the game's model.
    const extMaterial = armorMaterial.clone();
    extMaterial.color.set(0x4b5442);
    // Spall liners (aramid fabric inside the armour): their own colour, half see-through in x-ray.
    const linerMaterial = armorMaterial.clone();
    linerMaterial.color.set(latest.current.colors.liner);
    // Interior parts the simulation does not model (sights' electronics, radiators…), shown faintly in x-ray.
    const extraMaterial = new THREE.MeshStandardMaterial({ color: latest.current.colors.other, roughness: 0.8, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
    let extras: THREE.Object3D[] = [];
    // Meshes (and outlines) of each damage-model part, to hide a reactive armour block once it has gone off.
    let partObjects = new Map<string, THREE.Object3D[]>();
    let hiddenPart: string | null = null;
    const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x353833, transparent: true, opacity: 0.18 });

    function rebuild() {
      const { model, colors } = latest.current;
      for (const child of [...tank.children]) {
        tank.remove(child);
        child.traverse((node) => { if ((node as THREE.Mesh).geometry) (node as THREE.Mesh).geometry.dispose(); });
      }
      armorMeshes = [];
      moduleMeshes = new Map();
      extras = [];
      partObjects = new Map();
      hiddenPart = null;
      // The rebuilt scene must also apply an empty result to remove the old effects.
      shown = undefined;
      if (model.mesh) {
        // The game's damage model: armour and exterior parts are the visible (and clickable) body; interior
        // parts are grouped under the module they belong to so damage states colour them.
        const owner = new Map<string, Module>();
        for (const module of model.modules) for (const name of module.parts ?? []) owner.set(name, module);
        for (const { part, zones } of model.mesh) {
          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute('position', new THREE.Float32BufferAttribute(part.v.map((v) => v / 1000), 3));
          geometry.setIndex(part.i);
          geometry.computeVertexNormals();
          if (latest.current.gameMeshOnly) {
            const internal = part.g === 'int';
            const group = latest.current.replayGroups?.get(owner.get(part.n)?.id ?? part.n);
            const material = internal ? inspection.interiorMaterial(group) : part.g === 'ext' ? inspection.fittings : inspection.shell;
            const mesh = new THREE.Mesh(geometry, material);
            if (internal) mesh.layers.set(inspection.layer);
            else armorMeshes.push(mesh);
            tank.add(mesh);
            continue;
          }
          if (part.g === 'int') {
            const module = owner.get(part.n);
            if (!module) {
              const mesh = new THREE.Mesh(geometry, extraMaterial);
              extras.push(mesh);
              tank.add(mesh);
              continue;
            }
            let group = moduleMeshes.get(module.id);
            if (!group) {
              group = new THREE.Group();
              group.userData.material = new THREE.MeshStandardMaterial({ color: colors[module.kind], roughness: 0.6, side: THREE.DoubleSide });
              moduleMeshes.set(module.id, group);
              tank.add(group);
            }
            group.add(new THREE.Mesh(geometry, group.userData.material));
            continue;
          }
          // These exterior fittings share the body finish. Keep glass, tracks and rubber separate.
          const paintedMetal = /^(?:gun_barrel|ex_armor|side_skirt|composite_armor)(?:_|$)/.test(part.n);
          const surface = part.g === 'ext' && !paintedMetal ? extMaterial : part.t ? turretMaterial : armorMaterial;
          const mesh = new THREE.Mesh(geometry, part.l ? linerMaterial : surface);
          mesh.userData.zones = zones;
          armorMeshes.push(mesh);
          const outline = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 35), edgeMaterial);
          tank.add(mesh, outline);
          partObjects.set(part.n, [mesh, outline]);
        }
        if (!latest.current.gameMeshOnly) {
          for (const module of model.modules) {
            if (moduleMeshes.has(module.id)) continue;
            const mesh = moduleMesh(module, colors);
            moduleMeshes.set(module.id, mesh);
            tank.add(mesh);
          }
        }
        update();
        return;
      }
      for (const plate of model.plates) {
        const mesh = new THREE.Mesh(plateGeometry(plate.points), plate.part === 'turret' ? turretMaterial : armorMaterial);
        mesh.userData.zone = plate.zone;
        armorMeshes.push(mesh);
        tank.add(mesh);
        // Lofted silhouettes are many small triangles; their diagonals would clutter the outline.
        if (!plate.lofted) tank.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), edgeMaterial));
      }
      // Cosmetic running gear and gun; the simulation does not use them.
      const trackMaterial = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.95 });
      const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x4a5340, roughness: 0.8 });
      // Sized from the hull: road wheels fill the ground clearance, the track loop wraps them, an idler and a
      // sprocket lift its ends, and the hull sides (skirts) hide its upper run as on the real vehicle.
      const hullPoints = model.plates.filter((p) => p.part === 'hull').flatMap((p) => p.points);
      const floor = Math.min(...hullPoints.map((p) => p[1])), front = Math.max(...hullPoints.map((p) => p[0])), back = Math.min(...hullPoints.map((p) => p[0]));
      const R = clamp(floor * 0.68, 0.24, 0.36), pad = 0.08, cy = R + pad, endR = R * 0.82, endY = cy + R * 0.55;
      const xf = front - 0.3 - endR, xb = back + 0.15 + endR;
      const n = clamp(Math.round((xf - xb - endR * 2) / (R * 2.15)) + 1, 5, 7);
      const wheelX = Array.from({ length: n }, (_, i) => xf - endR - R * 0.6 - (i * (xf - xb - endR * 2 - R * 1.2)) / (n - 1));
      const outline = (grow: number) => {
        // Convex hull of the wheel circles, grown by `grow`.
        const pts: [number, number][] = [];
        for (const [x, y, r] of [...wheelX.map((x) => [x, cy, R]), [xf, endY, endR], [xb, endY, endR]])
          for (let k = 0; k < 24; k++) pts.push([x + (r + grow) * Math.cos((k / 24) * Math.PI * 2), y + (r + grow) * Math.sin((k / 24) * Math.PI * 2)]);
        pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
        const half = (list: [number, number][]) => list.reduce<[number, number][]>((h, p) => { while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); return h; }, []);
        const lower = half(pts), upper = half([...pts].reverse());
        return [...lower.slice(0, -1), ...upper.slice(0, -1)].map(([x, y]) => new THREE.Vector2(x, y));
      };
      const shape = new THREE.Shape(outline(pad));
      shape.holes.push(new THREE.Path(outline(0.005).reverse()));
      const trackWidth = clamp(model.width * 0.17, 0.4, 0.64), trackZ = model.width / 2 - trackWidth / 2 - 0.08;
      const trackGeometry = new THREE.ExtrudeGeometry(shape, { depth: trackWidth, bevelEnabled: false, curveSegments: 4 });
      trackGeometry.translate(0, 0, -trackWidth / 2);
      const wheelGeometry = new THREE.CylinderGeometry(R, R, trackWidth * 0.8, 24), hubGeometry = new THREE.CylinderGeometry(R * 0.35, R * 0.35, trackWidth * 0.86, 12);
      const endGeometry = new THREE.CylinderGeometry(endR, endR, trackWidth * 0.8, 20);
      for (const side of [1, -1]) {
        const track = new THREE.Mesh(trackGeometry, trackMaterial);
        track.position.z = side * trackZ;
        tank.add(track);
        for (const [x, y, geometry] of [...wheelX.map((x) => [x, cy, wheelGeometry] as const), [xf, endY, endGeometry] as const, [xb, endY, endGeometry] as const]) {
          for (const [g, material] of [[geometry, wheelMaterial], [hubGeometry, trackMaterial]] as const) {
            const wheel = new THREE.Mesh(g, material);
            wheel.rotation.x = Math.PI / 2;
            wheel.position.set(x, y, side * trackZ);
            tank.add(wheel);
          }
        }
      }
      const gunLength = toV(model.gun.to).sub(toV(model.gun.from)).length();
      const gun = new THREE.Mesh(new THREE.CylinderGeometry(model.gun.radius, model.gun.radius * 1.15, gunLength, 16), turretMaterial);
      gun.rotation.z = Math.PI / 2;
      gun.position.copy(toV(model.gun.from).add(toV(model.gun.to)).multiplyScalar(0.5));
      tank.add(gun);
      for (const module of model.modules) {
        const mesh = moduleMesh(module, colors);
        moduleMeshes.set(module.id, mesh);
        tank.add(mesh);
      }
      update();
    }

    // ---- Slow-motion replay of the shot: paths grow from their start, bursts swell and fade, modules
    // take their damage colour when the first fragment reaches them, fires keep flickering.
    const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tracks = createClassicTracks(() => ({
      ammo: latest.current.ammo,
      caliber: latest.current.caliber,
      shellType: latest.current.shellType,
      bullet: latest.current.bullet,
      sheet: projectileSheet,
    }));
    const flameGeometry = new THREE.ConeGeometry(0.12, 0.5, 8);
    const flameMaterials = [0xff5a1f, 0xffa23a, 0xffd36b].map((color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    const white = new THREE.Color(0xffffff);
    let shown: ShotResult | null | undefined;
    let timeline: Timeline | null = null;
    let playStart = 0;
    let live: { bursts: { burst: Burst; mesh: THREE.Mesh }[]; fires: { at: number; group: THREE.Group }[]; marker?: THREE.Mesh } = { bursts: [], fires: [] };

    function clearEffects() {
      effects.remove(tracks.group);
      tracks.clear();
      for (const child of [...effects.children]) {
        effects.remove(child);
        child.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (mesh.geometry && mesh.geometry !== flameGeometry) mesh.geometry.dispose();
          // Per-effect materials (bursts, marker) are disposed; the shared ones are kept.
          if (mesh.userData.ownMaterial) (mesh.material as THREE.Material).dispose();
        });
      }
      live = { bursts: [], fires: [] };
      timeline = null;
    }
    function buildEffects(result: ShotResult) {
      clearEffects();
      const { model } = latest.current;
      timeline = buildTimeline(result, model);
      playStart = performance.now() - (reduceMotion ? (timeline.end + 1) * 1000 : 0);
      tracks.build(timeline.tracks);
      effects.add(tracks.group);
      for (const burst of timeline.bursts) {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({
          color: BURST_COLORS[burst.kind], transparent: true, depthWrite: false, blending: burst.kind === 'explosion' || burst.kind === 'pressure' ? THREE.NormalBlending : THREE.AdditiveBlending,
        }));
        mesh.userData.ownMaterial = true;
        mesh.position.copy(toV(burst.center));
        effects.add(mesh);
        live.bursts.push({ burst, mesh });
      }
      for (const fire of timeline.fires) {
        const group = new THREE.Group();
        group.position.copy(toV(fire.center));
        flameMaterials.forEach((material, i) => {
          const flame = new THREE.Mesh(flameGeometry, material);
          flame.position.set((i - 1) * 0.12, 0.2, (((i * 7) % 3) - 1) * 0.08);
          group.add(flame);
        });
        effects.add(group);
        live.fires.push({ at: fire.at, group });
      }
      if (result.hit) {
        const marker = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: result.outcome === 'pen' ? 0xff3b30 : 0x40c8ff, depthTest: false }));
        marker.userData.ownMaterial = true;
        marker.position.copy(toV(result.hit.point));
        effects.add(marker);
        live.marker = marker;
      }
    }
    function animate(now: number) {
      const { model, result } = latest.current;
      const t = timeline ? (now - playStart) / 1000 : Infinity;
      if (timeline) tracks.show(t, timeline.hitAt);
      for (const { burst, mesh } of live.bursts) {
        const q = (t - burst.start) / burst.duration, material = mesh.material as THREE.MeshBasicMaterial;
        if (burst.kind === 'flash' || burst.kind === 'era') {
          mesh.visible = q >= 0 && q < 1;
          mesh.scale.setScalar(burst.radius * (0.3 + 0.7 * clamp(q, 0, 1)));
          material.opacity = 1 - clamp(q, 0, 1);
        } else if (burst.kind === 'explosion' || burst.kind === 'pressure') {
          // Swells to the blast radius and stays as a faint sphere (the overpressure sphere fainter: it is large).
          mesh.visible = q >= 0;
          mesh.scale.setScalar(burst.radius * (0.15 + 0.85 * clamp(q, 0, 1)));
          const [from, to, rest] = burst.kind === 'pressure' ? [0.32, 0.22, 0.1] : [0.6, 0.42, 0.18];
          material.opacity = q < 1 ? from - to * clamp(q, 0, 1) : rest;
        } else {
          mesh.visible = q >= 0 && q < 1.8;
          mesh.scale.setScalar(burst.radius * (0.25 + 0.95 * clamp(q, 0, 1)));
          material.opacity = q < 1 ? 0.9 - 0.5 * q : 0.4 * (1 - (q - 1) / 0.8);
        }
      }
      live.fires.forEach(({ at, group }, i) => {
        group.visible = t >= at;
        group.children.forEach((flame, k) => flame.scale.set(1, 0.75 + 0.35 * Math.abs(Math.sin(now * 0.011 + i * 1.7 + k * 2.3)), 1));
      });
      if (live.marker) live.marker.visible = !timeline || t >= timeline.hitAt;
      // The reactive armour block that went off is gone from then on.
      const hide = timeline?.era && t >= timeline.era.at ? timeline.era.part : null;
      if (hide !== hiddenPart) {
        for (const object of partObjects.get(hiddenPart ?? '') ?? []) object.visible = true;
        for (const object of partObjects.get(hide ?? '') ?? []) object.visible = false;
        hiddenPart = hide;
      }
      // Ammunition cooking off shakes the vehicle for a moment.
      const since = timeline?.shakeAt !== undefined ? t - timeline.shakeAt : -1;
      const shake = since >= 0 && since < 0.6 ? (1 - since / 0.6) * 0.05 * Math.sin(since * 90) : 0;
      tank.position.set(shake, Math.abs(shake) * 0.5, shake * 0.6);
      effects.position.copy(tank.position);
      for (const [id, mesh] of moduleMeshes) {
        const module = model.modules.find((m) => m.id === id);
        if (!module) continue;
        const state = result?.modules[id]?.state ?? 'ok', at = timeline?.arrivals[id] ?? Infinity;
        const material = mesh.userData.material as THREE.MeshStandardMaterial;
        const reached = state !== 'ok' && t >= at;
        if (reached && t - at < 0.12) material.color.copy(white);
        else material.color.set(reached ? STATE_COLORS[state as 'damaged' | 'destroyed'] : latest.current.colors[module.kind]);
        material.emissive.set(reached && state === 'destroyed' ? 0x5a0d0f : 0x000000);
      }
    }
    function replay() {
      if (timeline) playStart = performance.now() - (reduceMotion ? (timeline.end + 1) * 1000 : 0);
    }
    function update() {
      const { result, xray, colors } = latest.current;
      const see = xray;
      // Exterior albedo needs daylight. Use softer illumination for the viewer's display colours.
      sky.intensity = latest.current.gameMeshOnly ? 1.4 : see ? 2.6 : 3.1;
      sun.intensity = latest.current.gameMeshOnly ? 2.45 : see ? 1.15 : 4.5;
      linerMaterial.color.set(colors.liner);
      extraMaterial.color.set(colors.other);
      for (const material of [armorMaterial, turretMaterial, extMaterial, linerMaterial]) {
        material.transparent = see;
        material.opacity = see ? (material === linerMaterial ? 0.8 : 0.16) : 1;
        material.depthWrite = !see;
      }
      for (const extra of extras) extra.visible = see;
      edgeMaterial.opacity = see ? 0.35 : 0.18;
      for (const mesh of moduleMeshes.values()) mesh.visible = see;
      if (result !== shown) {
        shown = result;
        if (result) buildEffects(result);
        else clearEffects();
      }
      animate(performance.now());
    }
    function view(v: CameraView) {
      const { model } = latest.current;
      // Narrow (portrait) views need more distance to keep the whole vehicle in frame.
      // Roughly a person's eye level a few vehicle lengths away, as the vehicle is seen on the battlefield.
      const r = Math.max(model.length, 5) * 1.55 * Math.max(1, 1.1 / camera.aspect), y = model.height * 0.45;
      const positions: Record<CameraView, [number, number, number]> = {
        front: [r, y + 0.4, 0.001], side: [0.001, y + 0.4, r], rear: [-r, y + 0.4, 0.001], oblique: [r * 0.78, y + 1.1, r * 0.62], top: [r * 0.3, r, r * 0.2],
      };
      camera.position.set(...positions[v]);
      if (latest.current.gameMeshOnly && v === 'oblique') camera.position.y = y + r * 0.36;
      orbit.target.set(0, y, 0);
      orbit.update();
      if (latest.current.gameMeshOnly) frameInspection(camera, orbit, armorMeshes);
    }
    function inspect({ reveal, damage, reduced, direction }: InspectionFrame) {
      if (!latest.current.gameMeshOnly) return;
      if (direction) {
        camera.position.copy(orbit.target).addScaledVector(toV(direction), 10);
        orbit.update();
        frameInspection(camera, orbit, armorMeshes);
      }
      inspection.reveal(reveal, damage, reduced);
    }
    api.current = { view, update, rebuild, replay, inspect, analysis: () => scheduleAnalysis() };

    // ---- Protection analysis: the game's green / yellow / red over the vehicle. A screen-space grid
    // (protectionmap.blk: 128 columns, passes from 8× coarser down to full) is blended onto the armour in its
    // shader, so the colours keep to the model's outline; the sight's indicator runs the same test.
    const analysisUniforms = {
      analysisMap: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) },
      // The grid's size on the drawing buffer and the buffer's height (device pixels); whether it is shown.
      analysisSize: { value: new THREE.Vector2(1, 1) }, analysisTop: { value: 1 }, analysisOn: { value: 0 },
    };
    for (const material of [armorMaterial, turretMaterial, extMaterial, linerMaterial]) {
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, analysisUniforms);
        shader.fragmentShader = 'uniform sampler2D analysisMap;\nuniform vec2 analysisSize;\nuniform float analysisTop;\nuniform float analysisOn;\n'
          + shader.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
          if (analysisOn > 0.5) {
            vec4 verdict = texture2D(analysisMap, vec2(gl_FragCoord.x / analysisSize.x, 1.0 - (analysisTop - gl_FragCoord.y) / analysisSize.y));
            gl_FragColor = vec4(gl_FragColor.rgb * (1.0 - verdict.a) + verdict.rgb, max(gl_FragColor.a, verdict.a * 0.7));
          }`);
      };
      material.customProgramCacheKey = () => 'protection-analysis';
    }
    paint.current = createVehiclePaint(element, [armorMaterial, turretMaterial], (pixels, width, height) => {
      const texture = new THREE.DataTexture(pixels, width, height);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = true;
      texture.needsUpdate = true;
      return texture;
    });
    let grid = { cols: 1, rows: 1, cell: 1, data: new Uint8Array(4) };
    const sizeAnalysis = () => {
      const w = element.clientWidth, h = element.clientHeight, cell = w / ANALYSIS_GRID, rows = Math.max(1, Math.ceil(h / cell));
      grid = { cols: ANALYSIS_GRID, rows, cell, data: new Uint8Array(ANALYSIS_GRID * rows * 4) };
      analysisUniforms.analysisMap.value.dispose();
      // Premultiplied colours, filtered so the cells blend into one another as in the game.
      const texture = new THREE.DataTexture(grid.data, grid.cols, grid.rows);
      texture.magFilter = texture.minFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      analysisUniforms.analysisMap.value = texture;
      const ratio = renderer.getPixelRatio();
      analysisUniforms.analysisSize.value.set(w * ratio, rows * cell * ratio);
      analysisUniforms.analysisTop.value = renderer.domElement.height;
    };
    const sight = new THREE.Raycaster(), ndc = new THREE.Vector2();
    /** The line of fire through a point of the view (CSS pixels from its top left). */
    const lineAt = (x: number, y: number, w: number, h: number) => {
      ndc.set((x / w) * 2 - 1, -(y / h) * 2 + 1);
      sight.setFromCamera(ndc, camera);
      return { origin: camera.position.toArray() as Vec3, direction: sight.ray.direction.toArray() as Vec3 };
    };
    /** Paints a block of grid cells (row 0 at the top) with a verdict, or clears it. */
    const fillCells = (gx: number, gy: number, size: number, verdict: Penetrability | undefined) => {
      const { cols, rows, data } = grid, [r, g, b] = verdict ? VERDICT_RGB[verdict] : [0, 0, 0], a = verdict ? ANALYSIS_ALPHA : 0;
      for (let y = gy; y < Math.min(gy + size, rows); y++)
        for (let x = gx; x < Math.min(gx + size, cols); x++) {
          const i = ((rows - 1 - y) * cols + x) * 4;
          data[i] = r * a; data[i + 1] = g * a; data[i + 2] = b * a; data[i + 3] = a * 255;
        }
    };
    let analysisRun = 0, settle: ReturnType<typeof setTimeout> | undefined;
    /** Fills the grid pass by pass, coarse first, a slice of each frame so the page stays responsive. */
    const runAnalysis = () => {
      const run = ++analysisRun;
      grid.data.fill(0);
      analysisUniforms.analysisOn.value = 0;
      const { analyze, overlay, result } = latest.current;
      const w = element.clientWidth, h = element.clientHeight;
      if (!analyze || !overlay || result || !w || !h) return;
      let pass = 0, index = 0;
      const slice = () => {
        if (run !== analysisRun) return;
        const until = performance.now() + 10;
        let size = ANALYSIS_PASSES[pass], cols = Math.ceil(grid.cols / size), rows = Math.ceil(grid.rows / size);
        while (performance.now() < until) {
          if (index >= cols * rows) {
            if (++pass >= ANALYSIS_PASSES.length) break;
            size = ANALYSIS_PASSES[pass]; cols = Math.ceil(grid.cols / size); rows = Math.ceil(grid.rows / size); index = 0;
            continue;
          }
          const gx = (index % cols) * size, gy = Math.floor(index / cols) * size;
          index++;
          const { origin, direction } = lineAt((gx + size / 2) * grid.cell, (gy + size / 2) * grid.cell, w, h);
          fillCells(gx, gy, size, analyze(origin, direction)?.verdict);
        }
        analysisUniforms.analysisMap.value.needsUpdate = true;
        analysisUniforms.analysisOn.value = 1;
        element.dataset.analysis = pass < ANALYSIS_PASSES.length ? 'running' : 'done';
        if (pass < ANALYSIS_PASSES.length) requestAnimationFrame(slice);
      };
      element.dataset.analysis = 'running';
      requestAnimationFrame(slice);
    };
    // The sight's indicator: a reticle in the verdict's colour that follows the mouse over the vehicle.
    const reticle = document.createElement('div');
    reticle.className = 'shot-reticle';
    reticle.setAttribute('aria-hidden', 'true');
    reticle.innerHTML = '<svg viewBox="-20 -20 40 40"><circle r="9"/><path d="M-18 0H-12M12 0H18M0 -18V-12M0 12V18"/><circle class="dot" r="1.6"/></svg><span><b></b><small></small></span>';
    element.appendChild(reticle);
    const reticleVerdict = reticle.querySelector('b')!, reticleDetail = reticle.querySelector('small')!;
    let aim: { x: number; y: number } | null = null, aiming = false;
    const showReticle = () => {
      aiming = false;
      const { analyze } = latest.current, rect = renderer.domElement.getBoundingClientRect();
      const line = aim && lineAt(aim.x, aim.y, rect.width, rect.height);
      const analysis = line && analyze ? analyze(line.origin, line.direction) : null;
      if (!aim || !analysis) {
        reticle.style.display = 'none';
        if (renderer.domElement.style.cursor === 'none') renderer.domElement.style.cursor = 'grab';
        return;
      }
      const [label, detail] = reticleText(analysis);
      reticle.style.display = 'block';
      reticle.style.transform = `translate(${aim.x}px, ${aim.y}px)`;
      reticle.dataset.verdict = analysis.verdict;
      reticle.classList.toggle('flip', aim.x > rect.width - 230);
      reticleVerdict.textContent = label;
      reticleDetail.textContent = detail;
    };
    const aimAt = (point: { x: number; y: number } | null) => {
      aim = point;
      if (!aiming) { aiming = true; requestAnimationFrame(showReticle); }
    };
    /** The view moved or the matchup changed: hide the colours now, analyse again once the camera has come to rest. */
    const scheduleAnalysis = () => {
      analysisRun++;
      analysisUniforms.analysisOn.value = 0;
      delete element.dataset.analysis;
      clearTimeout(settle);
      settle = setTimeout(runAnalysis, 180);
      if (aim) aimAt(aim);
    };
    orbit.addEventListener('change', scheduleAnalysis);

    // Fire on a click that is not a camera drag; the shot follows the view ray.
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let down: { x: number; y: number } | null = null;
    const pick = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObjects(armorMeshes, false)[0];
    };
    const onDown = (event: PointerEvent) => {
      down = event.isPrimary && event.button === 0 && latest.current.onShoot ? { x: event.clientX, y: event.clientY } : null;
    };
    const onUp = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || !latest.current.onShoot || !down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6) { down = null; return; }
      down = null;
      const hit = pick(event);
      if (!hit) return;
      const origin = camera.position.clone();
      const direction = hit.point.clone().sub(origin).normalize();
      latest.current.onShoot(origin.toArray() as Vec3, direction.toArray() as Vec3);
    };
    let hovered: Zone | null = null;
    const onMove = (event: PointerEvent) => {
      if (!latest.current.onShoot) {
        renderer.domElement.style.cursor = event.buttons ? 'grabbing' : 'grab';
        return;
      }
      if (event.buttons) { aimAt(null); return; }
      const hit = pick(event);
      const zone = ((hit?.object.userData.zone ?? hit?.object.userData.zones?.[hit.faceIndex ?? -1]) as Zone | undefined) ?? null;
      // Over the vehicle the sight's indicator takes the place of the mouse cursor.
      const sighted = !!hit && !!latest.current.analyze && event.pointerType === 'mouse';
      renderer.domElement.style.cursor = hit ? (sighted ? 'none' : 'crosshair') : 'grab';
      const rect = renderer.domElement.getBoundingClientRect();
      aimAt(sighted ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null);
      if (zone !== hovered) { hovered = zone; latest.current.onHover(zone); }
    };
    const onLeave = () => {
      aimAt(null);
      if (hovered) { hovered = null; latest.current.onHover(null); }
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerleave', onLeave);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = element;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      sizeAnalysis();
      scheduleAnalysis();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    rebuild();
    view('oblique');
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      orbit.update();
      animate(performance.now());
      if (latest.current.gameMeshOnly) inspection.render(renderer, scene, camera);
      else renderer.render(scene, camera);
    };
    loop();
    return () => {
      cancelAnimationFrame(frame);
      analysisRun++;
      clearTimeout(settle);
      observer.disconnect();
      orbit.removeEventListener('change', scheduleAnalysis);
      orbit.dispose();
      analysisUniforms.analysisMap.value.dispose();
      reticle.remove();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerleave', onLeave);
      effects.remove(tracks.group);
      tracks.dispose();
      scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(material) ? material : material ? [material] : []).forEach((m) => m.dispose());
      });
      inspection.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      paint.current?.dispose();
      paint.current = null;
      renderer.domElement.remove();
      api.current = null;
    };
  }, []);

  useEffect(() => { api.current?.rebuild(); }, [props.model, props.gameMeshOnly, props.replayGroups]);
  useEffect(() => {
    if (!props.gameMeshOnly) void paint.current?.select(props.vehicleId, props.skin);
  }, [props.vehicleId, props.skin, props.gameMeshOnly]);
  useEffect(() => { api.current?.update(); }, [props.result, props.xray, props.colors, props.ammo, props.caliber, props.shellType, props.bullet]);
  useEffect(() => { api.current?.analysis(); }, [props.analyze, props.overlay, props.result, props.model]);

  return (
    <div className="shot-scene" data-hit-inspection={props.gameMeshOnly ? '' : undefined} ref={host}>
      {uiText(error && <p className="shot-scene-error" role="alert">{uiText(error)}</p>)}
    </div>
  );
});
