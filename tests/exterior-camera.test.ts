import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { placeExteriorReplay, positionExteriorArtwork } from '../src/shot/exteriorDamage';

test('an exterior replay starts at the recorded eye and stays on the clicked pixel', () => {
  const camera = new THREE.PerspectiveCamera(34, 1.6, .1, 160);
  const root = new THREE.Group(), artwork = new THREE.Group();
  root.add(artwork);
  for (const [x, y, z] of [[10, 1, 0], [0, 1, 10], [0, 12, .01], [4, 3, -8]]) {
    camera.position.set(x, y, z);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    for (const pointer of [new THREE.Vector2(), new THREE.Vector2(.35, -.24)]) {
      const picker = new THREE.Raycaster();
      picker.setFromCamera(pointer, camera);
      const hit = { origin: picker.ray.origin.clone(), orientation: camera.quaternion.clone(),
        point: picker.ray.at(pointer.x ? 1.25 : 10, new THREE.Vector3()) };
      const distance = placeExteriorReplay(root, hit, 2);
      positionExteriorArtwork(artwork, distance, 0);
      assert.ok(artwork.getWorldPosition(new THREE.Vector3()).distanceTo(hit.origin) < 1e-8);
      for (const t of [.08, .25, .55, .6, 1.6]) {
        positionExteriorArtwork(artwork, distance, t);
        const projected = artwork.getWorldPosition(new THREE.Vector3()).project(camera);
        assert.ok(Math.hypot(projected.x - pointer.x, projected.y - pointer.y) < 1e-8);
      }
      assert.ok(artwork.getWorldPosition(new THREE.Vector3()).distanceTo(hit.point) < 1e-8);
      assert.equal(artwork.scale.x, 1);
      const pose = root.quaternion.clone();
      camera.position.negate();
      camera.lookAt(0, 0, 0);
      placeExteriorReplay(root, hit, 2);
      assert.ok(root.quaternion.equals(pose));
      camera.position.copy(hit.origin);
      camera.quaternion.copy(hit.orientation);
      camera.updateMatrixWorld();
    }
  }
});
