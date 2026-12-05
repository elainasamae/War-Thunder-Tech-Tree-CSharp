import type { Box3, Mesh, PerspectiveCamera } from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** Frame the display mesh, including fittings that extend beyond the vehicle body. */
export function frameInspection(camera: PerspectiveCamera, orbit: OrbitControls, surfaces: Mesh[]) {
  let bounds: Box3 | undefined;
  for (const { geometry } of surfaces) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (!box || box.isEmpty()) continue;
    if (bounds) bounds.union(box);
    else bounds = box.clone();
  }
  if (!bounds) return;

  const direction = camera.position.clone().sub(orbit.target).normalize();
  const center = bounds.getCenter(camera.position.clone());
  const toCamera = camera.quaternion.clone().invert();
  const halfHeight = Math.tan(camera.fov * Math.PI / 360);
  const halfWidth = halfHeight * camera.aspect;
  let distance = orbit.minDistance;
  const point = center.clone();
  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        point.set(x, y, z).sub(center).applyQuaternion(toCamera);
        const projected = Math.max(Math.abs(point.x) / halfWidth, Math.abs(point.y) / halfHeight);
        distance = Math.max(distance, point.z + projected * 1.08);
      }
    }
  }
  orbit.maxDistance = Math.max(orbit.maxDistance, distance * 1.5);
  orbit.target.copy(center);
  camera.position.copy(center).addScaledVector(direction, distance);
  orbit.update();
}
