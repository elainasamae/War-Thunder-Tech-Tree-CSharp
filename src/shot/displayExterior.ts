import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadExteriorModel } from './exteriorModel';
import type { CameraView } from './ShotScene';
import type { ExteriorView } from './exteriorView';
import { exteriorDamage } from './exteriorDamage';

export async function displayExterior(host: ExteriorView, url: string, signal: AbortSignal) {
  const { model, dispose } = await loadExteriorModel(url, signal);
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch (error) { dispose(); throw error; }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 160);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.append(renderer.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = Math.PI * 0.495;
  const room = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.45;
  room.dispose();
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xfffaf1, 0xb9b9ad, 1.5));
  const sun = new THREE.DirectionalLight(0xfff7e5, 2.1);
  sun.position.set(3, 7, 4);
  scene.add(sun, model);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  center.y = bounds.min.y + size.y * 0.42;
  controls.target.copy(center);
  const grid = new THREE.GridHelper(32, 32, 0x858984, 0x858984);
  grid.position.y = bounds.min.y - 0.02;
  grid.material.transparent = true;
  grid.material.opacity = 0.16;
  scene.add(grid);
  const directions: Record<CameraView, [number, number, number]> = {
    front: [1, 0.14, 0], rear: [-1, 0.14, 0], side: [0, 0.17, 1],
    oblique: [0.72, 0.45, 1], top: [0, 1, 0.001],
  };
  const render = () => renderer.render(scene, camera);
  const playEffect = exteriorDamage(host, scene, render, Math.max(size.x, size.y, size.z) * .22, signal);
  const fit = () => Math.max(size.y * 0.64, Math.max(size.x, size.z) * 0.63 / Math.min(1.55, camera.aspect))
    / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  function view(angle: CameraView) {
    controls.target.copy(center);
    camera.position.set(...directions[angle]).normalize().multiplyScalar(fit()).add(center);
    controls.update();
    render();
  }
  const resize = () => {
    if (!host.clientWidth || !host.clientHeight) return;
    const old = fit();
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    camera.position.sub(controls.target).multiplyScalar(fit() / old).add(controls.target);
    controls.minDistance = size.z * 0.8;
    controls.maxDistance = fit() * 3;
    render();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  controls.addEventListener('change', render);
  const canvas = renderer.domElement;
  const tapOptions = { capture: true, signal };
  let press: { id: number; x: number; y: number } | undefined;
  const picker = new THREE.Raycaster();
  canvas.addEventListener('pointerdown', event => {
    press = event.isPrimary && event.button === 0
      ? { id: event.pointerId, x: event.clientX, y: event.clientY } : undefined;
  }, tapOptions);
  canvas.addEventListener('pointermove', event => {
    if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) press = undefined;
  }, tapOptions);
  canvas.addEventListener('pointercancel', () => { press = undefined; }, tapOptions);
  canvas.addEventListener('pointerup', event => {
    const start = press;
    press = undefined;
    if (event.button !== 0 || start?.id !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) return;
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
    picker.setFromCamera(new THREE.Vector2(2 * x / bounds.width - 1, 1 - 2 * y / bounds.height), camera);
    const hit = picker.intersectObject(model, true)[0];
    // Freeze the camera position at click time. The next pick reuses the ray
    // and OrbitControls can move the camera while the replay is playing.
    host.damageHistory.hit = hit ? {
      point: hit.point.clone(), origin: picker.ray.origin.clone(), orientation: camera.quaternion.clone(),
    } : undefined;
    host.dispatchEvent(new CustomEvent('exteriorshot', { detail: !!hit }));
    playEffect();
  }, tapOptions);
  signal.addEventListener('abort', () => {
    observer.disconnect();
    controls.dispose();
    environment.dispose();
    grid.geometry.dispose();
    grid.material.dispose();
    dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  }, { once: true });
  return view;
}
