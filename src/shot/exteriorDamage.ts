import * as THREE from 'three';
import { createClassicTracks } from './classicTracks';
import type { Track } from './effects';
import type { Vec3 } from './model';
import type { ExteriorView } from './exteriorView';

export interface ExteriorDamageHistory {
  hit?: { point: THREE.Vector3; origin: THREE.Vector3; orientation: THREE.Quaternion };
}

// Local artwork, with the surface mark at the origin. Orient the entire
// illustration together so its incoming stroke lies on the clicked camera ray.
const paths: Track[] = [
  { from: [-1.55, -.38, .55], to: [0, 0, 0], kind: 'shell', start: 0, end: .6 },
  { from: [0, 0, 0], to: [.77, .19, -.27], kind: 'penetrator', start: .6, end: 1.03 },
  ...[[.52, .27, -.23], [.44, .09, -.31], [.74, .38, -.15], [.64, -.01, -.21],
    [.56, .17, -.44], [.49, -.07, -.17], [.84, .29, -.35]].map((to, i) => ({
    from: [.12, .03, -.04] as Vec3, to: to as Vec3, kind: 'spall' as const, start: .71 + i * .024, end: 1.18 + i * .055,
  })),
];
const duration = Math.max(...paths.map(path => path.end));
const entry = new THREE.Vector3(...paths[0].from);
const entryAxis = entry.clone().normalize();

export function placeExteriorReplay(root: THREE.Group, hit: NonNullable<ExteriorDamageHistory['hit']>, scale: number) {
  const back = hit.origin.clone().sub(hit.point);
  const distance = back.length();
  // Preserve camera roll even in top view and account for off-centre clicks.
  const localBack = back.normalize().applyQuaternion(hit.orientation.clone().invert());
  root.position.copy(hit.point);
  root.quaternion.copy(hit.orientation).multiply(new THREE.Quaternion().setFromUnitVectors(entryAxis, localBack));
  // Keep the visible stroke in front of the near plane at close zoom.
  const size = Math.min(scale, distance / (2 * entry.length()));
  root.scale.setScalar(size);
  return size > 0 ? distance / size : 0;
}

export function positionExteriorArtwork(group: THREE.Group, distance: number, seconds: number) {
  const progress = THREE.MathUtils.clamp(seconds / paths[0].end, 0, 1);
  // Move a short trail with the animation. Taper it near the lens so the
  // first frame doesn't fill the screen. At arrival the artwork stays fixed.
  const size = Math.min(1, progress * 3);
  group.scale.setScalar(size);
  group.position.copy(entryAxis).multiplyScalar((1 - progress) * (distance - size * entry.length()));
}

export function exteriorDamage(host: ExteriorView, scene: THREE.Scene, render: () => void, scale: number, signal: AbortSignal) {
  const root = new THREE.Group();
  const tracks = createClassicTracks();
  tracks.build(paths);
  root.add(tracks.group);
  const marker = new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff3b30, depthTest: false }));
  marker.renderOrder = 7;
  root.add(marker);
  root.visible = false;
  scene.add(root);
  let frame = 0, lastTier = -1, distance = 0;
  function draw(seconds: number) {
    positionExteriorArtwork(tracks.group, distance, seconds);
    tracks.show(seconds, paths[0].end);
    marker.visible = seconds >= paths[0].end;
    const tier = Number(seconds >= .8) + Number(seconds >= 1.09) + Number(seconds >= 1.36);
    if (tier !== lastTier) {
      lastTier = tier;
      host.dispatchEvent(new CustomEvent('replaytier', { detail: tier }));
    }
    host.dataset.effect = seconds >= duration ? 'done' : 'playing';
    render();
  }
  function show(animate: boolean) {
    cancelAnimationFrame(frame);
    const hit = host.damageHistory.hit;
    root.visible = !!hit;
    lastTier = -1;
    if (!hit) { delete host.dataset.effect; render(); return; }
    distance = placeExteriorReplay(root, hit, scale);
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(duration); return; }
    const start = performance.now();
    function tick(now: number) {
      const seconds = (now - start) / 1000;
      draw(seconds);
      if (seconds < duration) frame = requestAnimationFrame(tick);
    }
    tick(start);
  }
  host.addEventListener('damagehistorychange', () => show(false), { signal });
  host.addEventListener('replayeffect', () => show(true), { signal });
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    scene.remove(root);
    tracks.dispose(); marker.geometry.dispose(); marker.material.dispose();
  }, { once: true });
  show(false);
  return () => show(true);
}
