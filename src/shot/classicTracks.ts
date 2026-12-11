import * as THREE from 'three';
import type { Track, TrackKind } from './effects';
import type { Vec3 } from './model';

const SEGMENT_COLORS: Record<TrackKind, number> = {
  shell: 0xffc22e, penetrator: 0xff3b30, spall: 0xff9f0a, jet: 0x40c8ff, fragment: 0xffd60a, ricochet: 0xaeb4c2, spark: 0xffd27a, aim: 0x8b95a7,
};

const toV = (v: Vec3) => new THREE.Vector3(...v);
const clamp = THREE.MathUtils.clamp;

/** The original slow-motion path renderer, shared by the vehicle views. */
export function createClassicTracks() {
  const group = new THREE.Group();
  const live: { track: Track; length: number; tube?: THREE.Mesh; sleeve?: THREE.Mesh; core?: THREE.Mesh; dashes?: THREE.Mesh[]; tip?: THREE.Mesh; dart?: THREE.Mesh }[] = [];
  // Paths are thin tubes (GL lines are always one pixel wide) with a dark sleeve so they read on light
  // and dark backgrounds alike; the undeflected line of fire stays a dashed line.
  const TUBE_RADIUS: Record<TrackKind, number> = { shell: 0.022, ricochet: 0.02, penetrator: 0.034, jet: 0.03, spall: 0.009, fragment: 0.009, spark: 0.006, aim: 0 };
  // The round itself (before and after the hit) stands out from the fragments: a white-hot core inside its
  // trail, drawn above them, and the rod-shaped body travelling at its head.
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
  // The undeflected line of fire: dashes of tube, thick enough to compare with the rod's real path.
  const aimMaterial = new THREE.MeshBasicMaterial({ color: 0xe6ebf3, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false });
  const DASH = 0.14, GAP = 0.08, AIM_RADIUS = 0.014;
  const up = new THREE.Vector3(0, 1, 0);
  const tipGeometry = new THREE.SphereGeometry(1, 10, 8);
  const tipMaterials = Object.fromEntries(Object.entries(SEGMENT_COLORS).map(([kind, color]) => [kind,
    new THREE.MeshBasicMaterial({ color: kind === 'shell' ? 0xfff6d5 : color, depthTest: false, blending: THREE.AdditiveBlending, transparent: true })])) as Record<TrackKind, THREE.MeshBasicMaterial>;

  function clear() { group.clear(); live.length = 0; }
  function build(paths: Track[]) {
    clear();
    for (const track of paths) {
      const span = toV(track.to).sub(toV(track.from)), length = span.length();
      let tube: THREE.Mesh | undefined, sleeve: THREE.Mesh | undefined, core: THREE.Mesh | undefined, dart: THREE.Mesh | undefined, dashes: THREE.Mesh[] | undefined;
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
      } else if (length > 1e-4) {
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
      if (track.kind !== 'spark' && track.kind !== 'aim') {
        tip = new THREE.Mesh(tipGeometry, tipMaterials[track.kind]);
        tip.scale.setScalar(track.kind === 'shell' ? 0.075 : track.kind === 'penetrator' || track.kind === 'jet' ? 0.07 : 0.024);
        tip.renderOrder = 9;
        group.add(tip);
      }
      live.push({ track, length, tube, sleeve, core, dashes, tip, dart });
    }
  }
  function show(t: number, hitAt: number) {
    for (const { track, length, tube, sleeve, core, dashes, tip, dart } of live) {
      const p = clamp((t - track.start) / Math.max(track.end - track.start, 1e-3), 0, 1);
      const head = [0, 1, 2].map((k) => track.from[k] + (track.to[k] - track.from[k]) * p) as Vec3;
      if (dart) {
        // The penetrator stays where it stopped; the shell's body hands over to it at the armour.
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
    for (const geometry of [tubeGeometry, tipGeometry, dartGeometry]) geometry.dispose();
    for (const material of [coreMaterial, dartMaterial, sleeveMaterial, aimMaterial, ...Object.values(tubeMaterials), ...Object.values(tipMaterials)]) material.dispose();
  }
  return { group, build, show, clear, dispose };
}
