import * as THREE from 'three';
import { atlasRound } from './atlasRound';
import type { Track, TrackKind } from './effects';
import type { Vec3 } from './model';

export interface AmmoVisualSpec {
  bullet?: string;
  sheet?: string;
  ammo?: string;
  caliber?: number;
  shellType?: string;
}

const SEGMENT_COLORS: Record<TrackKind, number> = {
  shell: 0xffc22e, penetrator: 0xff3b30, spall: 0xff9f0a, jet: 0x40c8ff, fragment: 0xffd60a, ricochet: 0xaeb4c2, spark: 0xffd27a, aim: 0x8b95a7,
};

const toV = (v: Vec3) => new THREE.Vector3(...v);
const clamp = THREE.MathUtils.clamp;

/** Realistic-scale 3D shell / missile visual matched to the fired ammunition family, type and caliber. */
export function buildAmmoMesh(spec: AmmoVisualSpec): THREE.Group {
  const mapped = atlasRound(spec.bullet, spec.caliber, spec.sheet);
  if (mapped) return mapped;
  const fam = String(spec.ammo || 'ap').toLowerCase();
  const ty = String(spec.shellType || '');
  const cal = Number(spec.caliber) || 100;
  const u = Math.min(0.16, Math.max(0.06, cal / 1000));
  const G = new THREE.Group();
  const mat = (c: number, e?: number, ro?: number, me?: number) => new THREE.MeshStandardMaterial({
    color: c, roughness: ro ?? 0.42, metalness: me ?? 0.35, emissive: c, emissiveIntensity: e ?? 0.18,
    depthTest: false, depthWrite: false, transparent: true,
  });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, y = 0, x = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.renderOrder = 7;
    o.userData.ownMaterial = true;
    G.add(o);
    return o;
  };
  const seg = (rt: number, rb: number, yt: number, yb: number, m: THREE.Material, sg = 16) =>
    add(new THREE.CylinderGeometry(rt, rb, yt - yb, sg), m, (yt + yb) / 2);
  const ball = (r: number, y: number, m: THREE.Material, sy = 1, sx = 1, sz = 1) => {
    const o = add(new THREE.SphereGeometry(r, 16, 12), m, y);
    o.scale.set(sx, sy, sz);
    return o;
  };
  const fin = (span: number, h: number, t: number, y: number, m: THREE.Material) => [
    add(new THREE.BoxGeometry(span, h, t), m, y),
    add(new THREE.BoxGeometry(t, h, span), m, y),
  ];
  const ST = mat(0xc3ced9, 0.16), WN = mat(0x8e9baa, 0.15, 0.4, 0.5), AP = mat(0xc9d4df, 0.2, 0.38, 0.5),
    DS = mat(0x77838f, 0.12), OL = mat(0x7d8c50, 0.14), OL2 = mat(0x5e6c3b, 0.12),
    CU = mat(0xd28c40, 0.22), YL = mat(0xf2c63c, 0.3), SB = mat(0xd8d1be, 0.16), SB2 = mat(0xaaa38e, 0.1),
    TU = mat(0xe4eaf1, 0.22), BR = mat(0xca973f, 0.2), BK = mat(0x2c333c, 0.08), TR = mat(0xff7a2a, 0.85, 0.4, 0.1);
  if (fam === 'apfsds') {
    const s = Math.min(1.25, Math.max(0.75, cal / 125));
    add(new THREE.CylinderGeometry(0, 0.019, 0.18, 12), AP, -0.09);
    add(new THREE.CylinderGeometry(0.019, 0.019, 0.62, 12), WN, -0.49);
    add(new THREE.CylinderGeometry(0.019, 0.014, 0.07, 12), WN, -0.835);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2;
      add(new THREE.BoxGeometry(0.032, 0.11, 0.006), AP, -0.76, 0.026 * Math.cos(a), 0.026 * Math.sin(a), 0, -a, 0);
    }
    add(new THREE.SphereGeometry(0.0075, 10, 8), TR, -0.878);
    G.scale.setScalar(s);
    return G;
  }
  if (fam === 'apds') {
    seg(0, 0.2, 0, -0.75, ST, 16); seg(0.2, 0.4, -0.75, -1.45, DS, 16);
    seg(0.4, 0.46, -1.45, -1.85, SB, 20); seg(0.46, 0.46, -1.85, -4.55, SB, 20);
    seg(0.468, 0.468, -1.95, -2.05, YL, 20);
    seg(0.465, 0.465, -2.6, -2.66, SB2, 20); seg(0.465, 0.465, -3.6, -3.66, SB2, 20);
    seg(0.472, 0.472, -4.1, -4.28, CU, 20);
    seg(0.46, 0.32, -4.55, -4.95, SB2, 20); seg(0.32, 0.32, -4.95, -5.08, DS, 16);
  } else if (fam === 'apcr') {
    seg(0, 0.12, 0, -0.85, TU, 12); seg(0.12, 0.12, -0.85, -1.15, TU, 12);
    seg(0.12, 0.44, -1.15, -1.55, OL2, 16); seg(0.44, 0.44, -1.55, -4.05, OL, 20);
    seg(0.448, 0.448, -2.55, -2.67, YL, 20); seg(0.452, 0.452, -3.55, -3.73, CU, 20);
    seg(0.44, 0.3, -4.05, -4.5, OL2, 20); seg(0.3, 0.3, -4.5, -4.65, DS, 16);
  } else if (fam === 'aphe') {
    ball(0.46, -0.6, ST, 0.9); seg(0.46, 0.46, -0.85, -4.0, OL, 20);
    seg(0.468, 0.468, -2.4, -2.54, YL, 20); seg(0.47, 0.47, -3.5, -3.68, CU, 20);
    seg(0.46, 0.34, -4.0, -4.5, OL2, 20); seg(0.17, 0.17, -4.5, -4.78, BR, 12); seg(0.17, 0.17, -4.78, -4.86, DS, 12);
  } else if (fam === 'hesh') {
    ball(0.47, -0.45, ST, 0.6); seg(0.48, 0.48, -0.55, -0.72, DS, 20); seg(0.47, 0.47, -0.72, -3.4, OL, 20);
    seg(0.476, 0.476, -1.6, -1.72, YL, 20); seg(0.478, 0.478, -2.55, -2.73, CU, 20);
    seg(0.47, 0.33, -3.4, -3.85, OL2, 20); seg(0.33, 0.33, -3.85, -3.98, DS, 16);
  } else if (fam === 'heat') {
    if (/atgm|missile/i.test(ty)) {
      ball(0.4, -0.42, DS, 1.05); ball(0.14, -0.06, mat(0xff5533, 0.9, 0.3, 0.1), 1);
      seg(0.4, 0.4, -0.42, -5.0, OL2, 20); seg(0.44, 0.44, -1.1, -1.9, OL, 20); seg(0.448, 0.448, -1.55, -1.68, YL, 20);
      fin(1.0, 0.42, 0.05, -2.6, DS); seg(0.4, 0.4, -4.3, -5.0, DS, 20); fin(1.35, 0.78, 0.055, -5.18, ST);
      seg(0.3, 0.4, -5.0, -5.35, DS, 16); seg(0.18, 0.18, -5.35, -5.42, BK, 12);
    } else {
      seg(0.045, 0.045, 0, -1.35, ST, 10); ball(0.08, -0.05, ST); seg(0.09, 0.46, -1.35, -2.0, CU, 20);
      seg(0.46, 0.46, -2.0, -4.35, OL, 20); seg(0.468, 0.468, -2.5, -2.64, YL, 20); seg(0.47, 0.47, -3.9, -4.08, CU, 20);
      seg(0.46, 0.32, -4.35, -4.85, OL2, 20); seg(0.32, 0.32, -4.85, -4.98, DS, 16); fin(0.96, 0.72, 0.05, -5.25, ST);
    }
  } else if (fam === 'he') {
    seg(0.04, 0.24, 0, -0.8, OL, 16); seg(0.24, 0.4, -0.8, -1.6, OL, 16); seg(0.4, 0.46, -1.6, -2.1, OL, 16);
    seg(0.46, 0.46, -2.1, -4.5, OL, 20); seg(0.466, 0.466, -2.45, -2.6, YL, 20); seg(0.466, 0.466, -3.3, -3.45, YL, 20);
    seg(0.47, 0.47, -3.9, -4.07, CU, 20); seg(0.46, 0.33, -4.5, -5.0, OL2, 20); seg(0.33, 0.33, -5.0, -5.14, DS, 16);
    seg(0.05, 0.11, 0.18, 0, BR, 12);
  } else {
    seg(0.03, 0.24, 0, -0.75, ST, 16); seg(0.24, 0.38, -0.75, -1.5, ST, 16); seg(0.38, 0.46, -1.5, -2.0, ST, 16);
    seg(0.46, 0.46, -2.0, -4.55, OL, 20); seg(0.466, 0.466, -2.9, -3.03, YL, 20); seg(0.47, 0.47, -3.85, -4.02, CU, 20);
    seg(0.46, 0.33, -4.55, -5.05, OL2, 20); seg(0.33, 0.33, -5.05, -5.2, DS, 16);
  }
  G.scale.setScalar(u);
  return G;
}

/** The slow-motion path renderer; renders 3D projectiles and metal shards when an AmmoVisualSpec getter is supplied. */
export function createClassicTracks(getAmmo?: () => AmmoVisualSpec | undefined) {
  const group = new THREE.Group();
  const live: { track: Track; length: number; tube?: THREE.Mesh; sleeve?: THREE.Mesh; core?: THREE.Mesh; dashes?: THREE.Mesh[]; tip?: THREE.Mesh; dart?: THREE.Mesh; ammo?: THREE.Group; shard?: THREE.Mesh }[] = [];
  const TUBE_RADIUS: Record<TrackKind, number> = { shell: 0.022, ricochet: 0.02, penetrator: 0.034, jet: 0.03, spall: 0.009, fragment: 0.009, spark: 0.006, aim: 0 };
  const BODY: Partial<Record<TrackKind, { dart?: [number, number] }>> = {
    shell: { dart: [0.024, 0.45] }, ricochet: { dart: [0.022, 0.4] }, penetrator: { dart: [0.03, 0.4] }, jet: {},
  };
  const coreMaterial = new THREE.MeshBasicMaterial({ color: 0xfff4d6, transparent: true, depthTest: false, depthWrite: false });
  const dartGeometry = new THREE.CylinderGeometry(1, 0.55, 1, 12).translate(0, -0.5, 0);
  const dartMaterial = new THREE.MeshBasicMaterial({ color: 0xfffbe8, depthTest: false, depthWrite: false, transparent: true });
  const tubeGeometry = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0);
  const tubeMaterials = Object.fromEntries(Object.entries(SEGMENT_COLORS).map(([kind, color]) => [kind,
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: kind === 'spall' || kind === 'fragment' ? 0.9 : 1, depthTest: false, depthWrite: false })])) as Record<TrackKind, THREE.MeshBasicMaterial>;
  const sleeveMaterial = new THREE.MeshBasicMaterial({ color: 0x10141c, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false });
  const aimMaterial = new THREE.MeshBasicMaterial({ color: 0xe6ebf3, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false });
  const DASH = 0.14, GAP = 0.08, AIM_RADIUS = 0.014;
  const up = new THREE.Vector3(0, 1, 0);
  const tipGeometry = new THREE.SphereGeometry(1, 10, 8);
  const tipMaterials = Object.fromEntries(Object.entries(SEGMENT_COLORS).map(([kind, color]) => [kind,
    new THREE.MeshBasicMaterial({ color: kind === 'shell' ? 0xfff6d5 : color, depthTest: false, blending: THREE.AdditiveBlending, transparent: true })])) as Record<TrackKind, THREE.MeshBasicMaterial>;
  const shardGeometry = new THREE.SphereGeometry(1, 4, 2);
  const shardMaterials = Object.fromEntries((['spall', 'fragment', 'spark'] as const).map((kind) => [kind,
    new THREE.MeshBasicMaterial({ color: SEGMENT_COLORS[kind], transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })])) as Record<'spall' | 'fragment' | 'spark', THREE.MeshBasicMaterial>;

  function clear() {
    for (const child of [...group.children]) {
      group.remove(child);
      child.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.geometry && ![tipGeometry, tubeGeometry, dartGeometry, shardGeometry].includes(mesh.geometry as THREE.SphereGeometry)) mesh.geometry.dispose();
        if (mesh.userData.ownMaterial) (mesh.material as THREE.Material).dispose();
      });
    }
    live.length = 0;
  }
  function build(paths: Track[]) {
    clear();
    const ammoSpec = getAmmo?.();
    const useAmmo = !!ammoSpec;
    const shellCount = paths.filter((p) => p.kind === 'shell').length;
    let shellIndex = 0;
    const penTrack = paths.find((p) => p.kind === 'penetrator') ?? null;
    for (const track of paths) {
      const span = toV(track.to).sub(toV(track.from)), length = span.length();
      let tube: THREE.Mesh | undefined, sleeve: THREE.Mesh | undefined, core: THREE.Mesh | undefined, dart: THREE.Mesh | undefined, dashes: THREE.Mesh[] | undefined;
      let ammo: THREE.Group | undefined, shard: THREE.Mesh | undefined;
      const body = BODY[track.kind], lift = body ? 2 : 0;
      if (track.kind === 'aim') {
        const turn = new THREE.Quaternion().setFromUnitVectors(up, span.clone().normalize()), step = span.clone().normalize().multiplyScalar(DASH + GAP);
        dashes = [];
        for (let i = 0; i * (DASH + GAP) < length; i++) {
          for (const [material, r, order] of [[sleeveMaterial, AIM_RADIUS * 1.9, 3], [aimMaterial, AIM_RADIUS, 4]] as const) {
            const dash = new THREE.Mesh(tubeGeometry, material);
            dash.position.copy(toV(track.from)).addScaledVector(step, i);
            dash.quaternion.copy(turn);
            dash.renderOrder = order;
            dash.frustumCulled = false;
            dash.userData.r = r;
            dash.userData.i = i;
            group.add(dash);
            dashes.push(dash);
          }
        }
      } else if (useAmmo && track.kind === 'shell' && length > 1e-4) {
        ammo = buildAmmoMesh(ammoSpec);
        const turn = new THREE.Quaternion().setFromUnitVectors(up, span.clone().normalize());
        ammo.quaternion.copy(turn);
        ammo.position.copy(toV(track.from));
        ammo.visible = false;
        ammo.userData.keep = (++shellIndex) === shellCount;
        if (ammo.userData.keep) ammo.userData.cont = penTrack;
        group.add(ammo);
      } else if (useAmmo && length > 1e-4 && (track.kind === 'spall' || track.kind === 'fragment' || track.kind === 'spark')) {
        const turn = new THREE.Quaternion().setFromUnitVectors(up, span.clone().normalize());
        shard = new THREE.Mesh(shardGeometry, shardMaterials[track.kind]);
        shard.quaternion.copy(turn);
        shard.renderOrder = 6;
        shard.frustumCulled = false;
        const rv = 0.72 + 0.56 * Math.abs(Math.sin(track.from[0] * 12.9898 + track.from[1] * 78.233 + track.from[2] * 37.719));
        shard.userData.r = (track.kind === 'spark' ? 0.016 : track.kind === 'fragment' ? 0.03 : 0.034) * rv;
        shard.rotateY(rv * 6.283);
        shard.visible = false;
        group.add(shard);
      } else if (length > 1e-4 && (!useAmmo || track.kind !== 'penetrator')) {
        const turn = new THREE.Quaternion().setFromUnitVectors(up, span.clone().normalize()), r = TUBE_RADIUS[track.kind];
        tube = new THREE.Mesh(tubeGeometry, tubeMaterials[track.kind]);
        tube.renderOrder = 3 + lift;
        tube.userData.r = r;
        if (track.kind !== 'spark') {
          sleeve = new THREE.Mesh(tubeGeometry, sleeveMaterial);
          sleeve.renderOrder = 2 + lift;
          sleeve.userData.r = r * 1.9;
        }
        if (body) {
          core = new THREE.Mesh(tubeGeometry, coreMaterial);
          core.renderOrder = 4 + lift;
          core.userData.r = r * 0.42;
        }
        if (body?.dart) {
          dart = new THREE.Mesh(dartGeometry, dartMaterial);
          dart.renderOrder = 8;
          dart.scale.set(body.dart[0], body.dart[1], body.dart[0]);
          dart.quaternion.copy(turn);
          dart.frustumCulled = false;
          group.add(dart);
        }
        for (const mesh of [tube, sleeve, core]) {
          if (!mesh) continue;
          mesh.position.copy(toV(track.from));
          mesh.quaternion.copy(turn);
          mesh.frustumCulled = false;
          group.add(mesh);
        }
      }
      let tip: THREE.Mesh | undefined;
      const showTip = useAmmo ? (track.kind === 'jet' || track.kind === 'ricochet') : (track.kind !== 'spark' && track.kind !== 'aim');
      if (showTip) {
        tip = new THREE.Mesh(tipGeometry, tipMaterials[track.kind]);
        tip.scale.setScalar(!useAmmo && track.kind === 'shell' ? 0.075 : (!useAmmo && track.kind === 'penetrator') || track.kind === 'jet' ? 0.07 : 0.024);
        tip.renderOrder = 9;
        group.add(tip);
      }
      live.push({ track, length, tube, sleeve, core, dashes, tip, dart, ammo, shard });
    }
  }
  function show(t: number, hitAt: number) {
    for (const { track, length, tube, sleeve, core, dashes, tip, dart, ammo, shard } of live) {
      const p = clamp((t - track.start) / Math.max(track.end - track.start, 1e-3), 0, 1);
      const head = [0, 1, 2].map((k) => track.from[k] + (track.to[k] - track.from[k]) * p) as Vec3;
      if (ammo) {
        const cont = ammo.userData.cont as Track | null | undefined;
        if (cont && t >= cont.start) {
          const z = clamp((t - cont.start) / Math.max(cont.end - cont.start, 1e-3), 0, 1);
          const dv = toV(cont.to).sub(toV(cont.from)).normalize();
          ammo.visible = true;
          ammo.position.set(cont.from[0] + (cont.to[0] - cont.from[0]) * z, cont.from[1] + (cont.to[1] - cont.from[1]) * z, cont.from[2] + (cont.to[2] - cont.from[2]) * z);
          ammo.quaternion.setFromUnitVectors(up, dv);
        } else {
          ammo.visible = t >= track.start && p > 0 && (p < 1 || !!ammo.userData.keep);
          ammo.position.set(...head);
        }
      }
      if (shard) {
        shard.visible = t >= track.start && p > 0 && (p < 1 || track.kind === 'spall');
        shard.position.set(...head);
        shard.scale.set(shard.userData.r, shard.userData.r * 2.2, shard.userData.r);
      }
      if (dart) {
        dart.visible = p > 0 && (p < 1 || track.kind === 'penetrator');
        dart.position.set(...head);
      }
      for (const mesh of [tube, sleeve, core]) {
        if (!mesh) continue;
        mesh.visible = t >= track.start && p > 0;
        mesh.scale.set(mesh.userData.r, Math.max(length * p, 1e-4), mesh.userData.r);
      }
      for (const dash of dashes ?? []) {
        const shown = clamp(length * p - dash.userData.i * (DASH + GAP), 0, DASH);
        dash.visible = t >= track.start && shown > 0;
        dash.scale.set(dash.userData.r, Math.max(shown, 1e-4), dash.userData.r);
      }
      if (tip) {
        tip.visible = p > 0 && p < 1;
        tip.position.set(...head);
      }
    }
    tubeMaterials.spark.opacity = 1 - clamp((t - hitAt - 0.25) / 0.5, 0, 1);
  }
  function dispose() {
    clear();
    for (const geometry of [tubeGeometry, tipGeometry, dartGeometry, shardGeometry]) geometry.dispose();
    for (const material of [coreMaterial, dartMaterial, sleeveMaterial, aimMaterial, ...Object.values(tubeMaterials), ...Object.values(tipMaterials), ...Object.values(shardMaterials)]) material.dispose();
  }
  return { group, build, show, clear, dispose };
}
