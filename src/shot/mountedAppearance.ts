import * as THREE from 'three';
import catalogue from '../../Data/shot/exterior/loaded/index.json';
import previews from '../../Data/shot/exterior/loaded/previews.json';
import { loadExteriorModel } from './exteriorModel';

const vehicles: Readonly<Record<string, Record<string, number[][]>>> = catalogue;
const shapes: Readonly<Record<string, { min: number[], span: number[], vertices: string, faces: string }>> = previews;
type Display = { model: THREE.Object3D, dispose(): void };

function preview(file: string): Display {
  const { min, span, vertices, faces } = shapes[file];
  const bytes = atob(vertices), indices = atob(faces);
  const positions = [], colors = [], triangles = [];
  const color = new THREE.Color();
  for (let i = 0; i < bytes.length; i += 6) {
    for (let c = 0; c < 3; c++) positions.push(min[c] + span[c] * bytes.charCodeAt(i + c) / 255);
    color.setRGB(bytes.charCodeAt(i + 3) / 255, bytes.charCodeAt(i + 4) / 255, bytes.charCodeAt(i + 5) / 255, THREE.SRGBColorSpace);
    colors.push(color.r, color.g, color.b);
  }
  for (let i = 0; i < indices.length; i += 2) triangles.push(indices.charCodeAt(i) | indices.charCodeAt(i + 1) << 8);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
  return { model: new THREE.Mesh(geometry, material), dispose() { geometry.dispose(); material.dispose(); } };
}

function place(group: THREE.Group, template: THREE.Object3D, sockets: number[][]) {
  const copies = sockets.map(matrix => {
    const copy = template.clone();
    copy.matrixAutoUpdate = false;
    copy.matrix.fromArray(matrix);
    return copy;
  });
  group.clear().add(...copies);
}

export function mountedAppearance(id: string, signal: AbortSignal, light: (model: THREE.Object3D) => void, changed: () => void) {
  const model = new THREE.Group();
  const owners = new Map<string, Display>();
  let count = 0, detailed = 0;
  for (const [file, sockets] of Object.entries(vehicles[id] ?? {})) {
    const group = new THREE.Group();
    const initial = preview(file);
    owners.set(file, initial);
    place(group, initial.model, sockets);
    model.add(group);
    count += sockets.length;
    loadExteriorModel('/shot/exterior/loaded/' + file, signal).then(display => {
      if (signal.aborted) { display.dispose(); return; }
      try {
        light(display.model);
        place(group, display.model, sockets);
      } catch (error) { display.dispose(); throw error; }
      owners.set(file, display);
      initial.dispose();
      detailed += sockets.length;
      changed();
    }).catch(error => {
      if (!signal.aborted) console.warn('Detailed mounted display unavailable:', file, error);
    });
  }
  return {
    model, count, get detailed() { return detailed; },
    dispose() {
      model.removeFromParent();
      model.clear();
      for (const display of owners.values()) display.dispose();
    },
  };
}
