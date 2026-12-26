import * as T from 'three';

/** How many pictures are taken from all around. */
const VIEWS = 42;
/** A face that shows less of itself than this share, all directions together, is no place that anybody looks at. */
const HIDDEN = 0.04;
/** With fewer pixels to expect a face is judged together with its neighbours: that far around, in metres. */
const FEW = 6,
  NEAR = 0.25;

/**
 * Which faces nobody sees from outside: the inner walls of a cockpit, of an intake or of a wheel well, and what lies in
 * another part. Their texture is often a place of the fuselage as well. One looks through panes, but hardly at a wall.
 */
export function hiddenFaces(
  renderer: T.WebGLRenderer,
  model: T.Object3D,
  /** The side of a picture in pixels. */
  side: number,
) {
  const hidden = new Map<T.Mesh, Uint8Array>(),
    starts = new Map<T.Mesh, number>(),
    place: number[] = [],
    /** Panes and the like are only in the way; what is seen from both sides counts from both. */
    pane: number[] = [],
    corner = new T.Vector3();
  model.updateMatrixWorld(true);
  model.traverseVisible((mesh) => {
    if (!(mesh instanceof T.Mesh)) return;
    const mat = mesh.material as T.Material,
      glass = /glass/.test(mat.name);
    if (mat.transparent && !glass) return;
    const { index, attributes } = mesh.geometry as T.BufferGeometry,
      count = Math.floor((index?.count ?? attributes.position.count) / 3) * 3,
      order = mesh.matrixWorld.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
    starts.set(mesh, pane.length);
    for (let i = 0; i < count; i += 3) {
      for (const k of order) {
        corner
          .fromBufferAttribute(attributes.position, index ? index.getX(i + k) : i + k)
          .applyMatrix4(mesh.matrixWorld);
        place.push(corner.x, corner.y, corner.z);
      }
      pane.push(+glass);
    }
  });
  const total = pane.length;
  if (!total) return hidden;
  const P = Float32Array.from(place),
    seen = new Uint32Array(total),
    due = new Float32Array(total),
    /** Outwards, as long as the face is large. */
    normals = new Float32Array(total * 3),
    geometry = new T.BufferGeometry(),
    a = new T.Vector3(),
    b = new T.Vector3();
  for (let i = 0; i < total; i++) {
    const p = i * 9;
    corner.set(P[p], P[p + 1], P[p + 2]);
    a.set(P[p + 3], P[p + 4], P[p + 5]).sub(corner);
    b.set(P[p + 6], P[p + 7], P[p + 8]).sub(corner);
    a.cross(b)
      .multiplyScalar(0.5)
      .toArray(normals, i * 3);
  }
  geometry.setAttribute('position', new T.BufferAttribute(P, 3));
  geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere!,
    target = new T.WebGLRenderTarget(side, side, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    }),
    material = new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      blending: T.NoBlending,
      vertexShader: `
        flat out int face;
        void main() {
          face = gl_VertexID / 3 + 1;
          gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        flat in int face;
        out vec4 colour;
        void main() { colour = vec4(face & 255, (face >> 8) & 255, (face >> 16) & 255, 255) / 255.; }`,
    }),
    scene = new T.Scene(),
    camera = new T.OrthographicCamera(-radius, radius, radius, -radius, 0, radius * 4),
    pixels = new Uint8Array(side * side * 4),
    dot = ((2 * radius) / side) ** 2,
    old = renderer.getRenderTarget(),
    clear = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha(),
    auto = renderer.autoClear;
  const all = new T.Mesh(geometry, material);
  all.frustumCulled = false;
  scene.add(all);
  try {
    renderer.autoClear = true;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(target);
    for (let k = 0; k < VIEWS; k++) {
      // Evenly over a sphere.
      const rise = 1 - (2 * k + 1) / VIEWS,
        turn = k * Math.PI * (3 - Math.sqrt(5)),
        flat = Math.sqrt(1 - rise * rise);
      corner.set(Math.cos(turn) * flat, rise, Math.sin(turn) * flat);
      camera.position.copy(center).addScaledVector(corner, radius * 2);
      camera.lookAt(center);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, side, side, pixels);
      for (let i = 0; i < pixels.length; i += 4) {
        const face = pixels[i] + pixels[i + 1] * 256 + pixels[i + 2] * 65536;
        if (face) seen[face - 1]++;
      }
      for (let i = 0; i < total; i++) {
        const n = i * 3,
          faces = normals[n] * corner.x + normals[n + 1] * corner.y + normals[n + 2] * corner.z;
        if (faces > 0) due[i] += faces / dot;
      }
    }
  } finally {
    renderer.setRenderTarget(old);
    renderer.autoClear = auto;
    renderer.setClearColor(clear, alpha);
    target.dispose();
    geometry.dispose();
    material.dispose();
  }
  // Small faces: what those around them show that look the same way.
  const around = new Map<string, [seen: number, due: number]>(),
    keyOf = (i: number) => {
      const n = i * 3,
        size = Math.max(Math.abs(normals[n]), Math.abs(normals[n + 1]), Math.abs(normals[n + 2])),
        p = i * 9;
      return [0, 1, 2]
        .map((k) => Math.floor(P[p + k] / NEAR) + ':' + (Math.round(normals[n + k] / size) || 0))
        .join();
    };
  const keys = new Map<number, string>();
  for (let i = 0; i < total; i++) {
    if (due[i] >= FEW || pane[i]) continue;
    const key = keyOf(i),
      sum = around.get(key);
    keys.set(i, key);
    if (sum) {
      sum[0] += seen[i];
      sum[1] += due[i];
    } else around.set(key, [seen[i], due[i]]);
  }
  for (const [mesh, start] of starts) {
    const { index, attributes } = mesh.geometry as T.BufferGeometry,
      count = Math.floor((index?.count ?? attributes.position.count) / 3);
    hidden.set(
      mesh,
      Uint8Array.from({ length: count }, (_, n) => {
        const i = start + n,
          key = keys.get(i),
          [shows, whole] = key ? around.get(key)! : [seen[i], due[i]];
        return +(shows < HIDDEN * whole);
      }),
    );
  }
  return hidden;
}
