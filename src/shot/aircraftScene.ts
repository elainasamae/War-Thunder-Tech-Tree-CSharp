import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadExteriorModel } from './exteriorModel';
import type { AircraftLoadout, MountedVisual } from './AircraftLoadoutPicker';

const directions = {
  oblique: [1, 0.55, 0.9], front: [1, 0.06, 0], side: [0, 0.08, 1],
  rear: [-1, 0.06, 0], top: [0, 1, 0.001],
} as const;
export type AircraftView = keyof typeof directions;

export function aircraftScene(host: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const light = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = light.texture;
  scene.environmentIntensity = 0.65;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x89877e, 1.6));
  const sun = new THREE.DirectionalLight(0xfff7e6, 2);
  sun.position.set(4, 8, 5);
  scene.add(sun);
  const grid = new THREE.GridHelper(1, 32, 0x858984, 0x858984);
  grid.material.transparent = true;
  grid.material.opacity = 0.23;
  scene.add(grid);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 1000);
  const controls = new OrbitControls(camera, renderer.domElement);
  const draw = () => renderer.render(scene, camera);
  controls.addEventListener('change', draw);
  host.append(renderer.domElement);
  let asset: Awaited<ReturnType<typeof loadExteriorModel>> | undefined;
  const mounted = new THREE.Group();
  mounted.name = 'aircraft-loadout';
  scene.add(mounted);
  const copies = new Map<MountedVisual, THREE.Object3D>();
  const fittings = new Map<string, THREE.Object3D[]>();
  type Display = Awaited<ReturnType<typeof loadExteriorModel>>;
  const files = new Map<string, { abort: AbortController; ready: Promise<Display>; owner?: Display }>();
  function releaseUnused(keep: Set<string>) {
    for (const [file, item] of files) {
      if (keep.has(file)) continue;
      item.abort.abort();
      item.owner?.dispose();
      files.delete(file);
    }
  }
  function acquire(file: string) {
    const existing = files.get(file);
    if (existing) return existing.ready;
    if (!/^[\w-]+-[0-9a-f]{12}\.glb$/.test(file)) throw Error('Invalid store asset');
    const abort = new AbortController();
    const ready = loadExteriorModel('/shot/aircraft/loadouts/' + file, abort.signal).then(owner => {
      if (abort.signal.aborted) { owner.dispose(); abort.signal.throwIfAborted(); }
      entry.owner = owner;
      return owner;
    }).catch(error => {
      if (files.get(file) === entry) files.delete(file);
      throw error;
    });
    const entry: { abort: AbortController; ready: Promise<Display>; owner?: Display } = { abort, ready };
    files.set(file, entry);
    return ready;
  }
  const bounds = new THREE.Box3();
  const center = new THREE.Vector3();
  let angle: AircraftView = 'oblique';
  function view(next: AircraftView) {
    angle = next;
    if (bounds.isEmpty()) return;
    const back = new THREE.Vector3(...directions[next]).normalize();
    const right = new THREE.Vector3().crossVectors(camera.up, back).normalize();
    const up = new THREE.Vector3().crossVectors(back, right);
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    let distance = controls.minDistance;
    // Fit the silhouette. The empty corners around wings and rotors otherwise take up much of a phone viewport.
    const p = new THREE.Vector3();
    asset?.model.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const vertices = node.geometry.getAttribute('position');
      for (let i = 0; i < vertices.count; i++) {
        p.fromBufferAttribute(vertices, i).applyMatrix4(node.matrixWorld).sub(center);
        distance = Math.max(distance, p.dot(back) + 1.14 * Math.max(Math.abs(p.dot(right)) / camera.aspect, Math.abs(p.dot(up))) / tangent);
      }
    });
    controls.maxDistance = distance * 4;
    camera.far = controls.maxDistance * 3;
    camera.updateProjectionMatrix();
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(back, distance);
    controls.update();
    draw();
  }
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return;
    const oldAspect = camera.aspect;
    camera.aspect = host.clientWidth / host.clientHeight;
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    camera.updateProjectionMatrix();
    if (asset && oldAspect !== camera.aspect) {
      camera.position.sub(controls.target).multiplyScalar(Math.max(1, 1 / camera.aspect) / Math.max(1, 1 / oldAspect)).add(controls.target);
      controls.update();
    }
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  function clear() {
    mounted.clear();
    copies.clear();
    fittings.clear();
    releaseUnused(new Set());
    delete host.dataset.loadout;
    if (asset) {
      asset.model.removeFromParent();
      asset.dispose();
      asset = undefined;
    }
    bounds.makeEmpty();
    delete host.dataset.aircraft;
  }
  return {
    view,
    async showLoadout(choice: AircraftLoadout, signal: AbortSignal) {
      if (host.dataset.aircraft !== choice.aircraft) return;
      const wanted = new Set(choice.visuals);
      for (const [visual, copy] of copies) {
        if (wanted.has(visual)) continue;
        copy.removeFromParent();
        copies.delete(visual);
      }
      const nodes = new Set(choice.nodes);
      const hidden = new Set(choice.hiddenNodes);
      for (const [name, objects] of fittings) {
        for (const obj of objects) {
          obj.visible = !hidden.has(name) && (nodes.has(name) || obj.userData.aircraftMountDefault === true);
        }
      }
      const required = new Set(choice.visuals.map(([file]) => file));
      releaseUnused(required);
      draw();
      await Promise.all([...required].map(acquire));
      signal.throwIfAborted();
      for (const visual of wanted) {
        if (copies.has(visual)) continue;
        const [file, matrix] = visual;
        const copy = files.get(file)!.owner!.model.clone();
        copy.matrixAutoUpdate = false;
        copy.matrix.fromArray(matrix);
        mounted.add(copy);
        copies.set(visual, copy);
      }
      host.dataset.loadout = choice.preset;
      draw();
    },
    async load(id: string, file: string, signal: AbortSignal) {
      clear();
      draw();
      const loaded = await loadExteriorModel('/shot/aircraft/' + file, signal);
      if (signal.aborted) { loaded.dispose(); return; }
      asset = loaded;
      scene.add(asset.model);
      bounds.setFromObject(asset.model);
      asset.model.traverse(obj => {
        const name = obj.userData.aircraftMount;
        if (typeof name !== 'string') return;
        const objects = fittings.get(name) ?? [];
        objects.push(obj);
        fittings.set(name, objects);
        obj.visible = obj.userData.aircraftMountDefault === true;
      });
      bounds.getCenter(center);
      const size = bounds.getSize(new THREE.Vector3()).length();
      controls.minDistance = size * 0.12;
      grid.scale.setScalar(size * 2);
      grid.position.y = bounds.min.y - size * 0.001;
      view(angle);
      host.dataset.aircraft = id;
    },
    dispose() {
      observer.disconnect();
      controls.dispose();
      clear();
      grid.geometry.dispose();
      grid.material.dispose();
      light.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
