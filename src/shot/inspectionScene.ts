import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { frameInspection } from './frameInspection';
import { garageAppearance } from './garageAppearance';
import type { inspectionParts } from './inspectionParts';
import type { DamageMesh } from './model';

export type InspectionMode = 'armor' | 'interior';
export const inspectionViews = { oblique: '斜侧', front: '正面', side: '侧面', rear: '后方', top: '俯视' };
const directions = { oblique: [1, .45, 1], front: [1, .04, 0], side: [0, .04, 1], rear: [-1, .04, 0], top: [0, 1, .001] } as const;
interface Display {
  mode: InspectionMode;
  selected: number | null;
  hidden: ReadonlySet<number>;
  revealEra: boolean;
  details: ReturnType<typeof inspectionParts>;
}

export function inspectionScene(host: HTMLElement, id: string, data: DamageMesh, pick: (index: number | null) => void) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const canvas = renderer.domElement;
  host.append(canvas);
  const scene = new THREE.Scene();
  const fallback = new THREE.Group();
  const grid = new THREE.GridHelper(32, 32, 0x858984, 0x858984);
  grid.position.y = -.02;
  grid.material.transparent = true;
  grid.material.opacity = .16;
  scene.add(fallback, grid);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xaba598, 1.85));
  const light = new THREE.DirectionalLight(0xfff7e5, 2.1);
  light.position.set(4, 7, 3);
  scene.add(light);
  const camera = new THREE.PerspectiveCamera(35, 1, .02, 500);
  const orbit = new OrbitControls(camera, canvas);
  orbit.minDistance = .4;
  const finish = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: .8, side: THREE.DoubleSide, flatShading: true });
  const shell = finish(0x78877b), turret = finish(0x909c85), fittings = finish(0x626f72);
  const inside = finish(0x8296a2), era = finish(0xb37d4f), highlight = finish(0xfab64b);
  const ghost = new THREE.MeshBasicMaterial({ color: 0x96a29f, transparent: true, opacity: .075, depthWrite: false, side: THREE.FrontSide });
  const tint = new THREE.MeshBasicMaterial({ color: 0xffb436, transparent: true, opacity: .55, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide });
  const selection = new THREE.Mesh(new THREE.BufferGeometry(), tint);
  const emptySelection = selection.geometry;
  selection.renderOrder = 2;
  selection.visible = false;
  scene.add(selection);
  const meshes = data.parts.map((part, index) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(part.v, 3));
    geometry.scale(.001, .001, .001);
    geometry.setIndex(part.i);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geometry, shell);
    mesh.userData.index = index;
    fallback.add(mesh);
    return mesh;
  });
  let selected: number | null = null;
  let exteriorEnabled: boolean | undefined;
  let selectable: typeof meshes = [];
  const draw = () => renderer.render(scene, camera);
  const appearance = garageAppearance(scene, renderer, fallback, host, camera, orbit, () => {
    selection.visible = selected !== null && !!appearance.surface;
    draw();
  });
  function paint({ mode, hidden, revealEra, details }: Display) {
    selectable = [];
    meshes.forEach((mesh, i) => {
      const part = data.parts[i];
      const { directEra, hideableCover } = details[i];
      const internal = part.g === 'int';
      const active = !hidden.has(i) && (revealEra ? directEra : internal === (mode === 'interior'));
      // The faint hull keeps its orientation without intercepting ERA picks.
      const context = !hidden.has(i) && part.g === 'armor' && (mode === 'interior' || revealEra && !hideableCover);
      mesh.visible = active || context;
      mesh.material = !active ? ghost : i === selected ? highlight : revealEra ? era :
        internal ? inside : part.g === 'ext' ? fittings : part.t ? turret : shell;
      if (active) selectable.push(mesh);
    });
    selection.geometry = selected === null ? emptySelection : meshes[selected].geometry;
    selection.visible = selected !== null && !!appearance.surface;
    draw();
  }
  const ray = new THREE.Raycaster();
  const pointers = new Set<number>();
  let tap: { id: number; x: number; y: number } | undefined;
  const down = (e: PointerEvent) => {
    pointers.add(e.pointerId);
    tap = pointers.size === 1 && e.isPrimary && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : undefined;
  };
  const moved = (e: PointerEvent) => {
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 5) tap = undefined;
  };
  const up = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    moved(e);
    if (tap?.id !== e.pointerId || e.button !== 0) return;
    tap = undefined;
    const bounds = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (e.clientY - bounds.top) / bounds.height * 2), camera);
    const exterior = appearance.surface;
    const visualHit = exterior && ray.intersectObject(exterior, true)[0];
    const hits = ray.intersectObjects(selectable, false);
    // The textured surface is authoritative for what's visible. The simplified
    // fragments can overlap or sit slightly beneath it.
    const hit = exterior ? visualHit && hits.find(candidate => Math.abs(candidate.distance - visualHit.distance) <= .16) : hits[0];
    pick(hit ? hit.object.userData.index : null);
  };
  const cancel = (e: PointerEvent) => { pointers.delete(e.pointerId); tap = undefined; };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', moved);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  orbit.addEventListener('change', draw);
  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  }
  function view(key: keyof typeof inspectionViews) {
    camera.position.copy(orbit.target).add(new THREE.Vector3(...directions[key]));
    orbit.update();
    if (appearance.surface) appearance.frame();
    else frameInspection(camera, orbit, meshes);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  view('oblique');
  return {
    view,
    show(display: Display) {
      selected = display.selected;
      // The textured model is a single merged asset. Switch to the game's
      // separate meshes when a layer is hidden, keeping the current camera.
      const showExterior = display.mode === 'armor' && !display.revealEra && display.hidden.size === 0;
      if (exteriorEnabled !== showExterior) {
        exteriorEnabled = showExterior;
        appearance.update(id, showExterior);
      }
      paint(display);
    },
    dispose() {
      observer.disconnect();
      orbit.removeEventListener('change', draw);
      orbit.dispose();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', moved);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', cancel);
      appearance.dispose();
      meshes.forEach(mesh => mesh.geometry.dispose());
      emptySelection.dispose();
      grid.geometry.dispose();
      grid.material.dispose();
      [shell, turret, fittings, inside, era, highlight, ghost, tint].forEach(material => material.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
