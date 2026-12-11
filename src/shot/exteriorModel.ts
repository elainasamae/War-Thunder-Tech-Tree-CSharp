import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// The default camouflage repeats across the vehicle in model space. The colour
// map's alpha is the native paint mask; its RGB retains shading, fittings and decals.
async function applyExteriorPaint(asset: GLTF, textures: Set<THREE.Texture>) {
  const paint = asset.scene.userData.exteriorPaint;
  if (!paint) return;
  const materials = new Set<THREE.MeshStandardMaterial>();
  asset.scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
      if (mat instanceof THREE.MeshStandardMaterial && mat.userData.exteriorPaintMask) materials.add(mat);
    }
  });
  const neutral = new THREE.Color(paint.neutral);
  const tiles = new Map<number, THREE.Texture>();
  for (const mat of materials) {
    const index: number = mat.userData.exteriorPaintTexture ?? paint.texture;
    if (!tiles.has(index)) {
      const texture = await asset.parser.getDependency('texture', index);
      if (!texture) throw Error('Exterior camouflage unavailable');
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.needsUpdate = true;
      textures.add(texture);
      tiles.set(index, texture);
    }
    const tile = tiles.get(index);
    mat.customProgramCacheKey = () => 'exterior-camouflage-v1';
    mat.onBeforeCompile = shader => {
      shader.uniforms.exteriorTile = { value: tile };
      shader.uniforms.exteriorNeutral = { value: neutral };
      shader.uniforms.exteriorTiling = { value: paint.repeatsPerMeter };
      const varyings = 'varying vec3 vExteriorPosition;\nvarying vec3 vExteriorNormal;\n';
      shader.vertexShader = varyings + shader.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vExteriorPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vExteriorNormal = inverseTransformDirection(transformedNormal, viewMatrix);`);
      shader.fragmentShader = varyings + 'uniform sampler2D exteriorTile;\nuniform vec3 exteriorNeutral;\nuniform float exteriorTiling;\n' +
        shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          vec3 w = pow(abs(normalize(vExteriorNormal)), vec3(6.0));
          w /= max(dot(w, vec3(1.0)), 0.00001);
          vec3 p = vExteriorPosition * exteriorTiling;
          vec3 colour = texture2D(exteriorTile, p.zy).rgb * w.x
                      + texture2D(exteriorTile, p.xz).rgb * w.y
                      + texture2D(exteriorTile, p.xy).rgb * w.z;
          float coverage = clamp((diffuseColor.a * 255.0 - 128.0) / 127.0, 0.0, 1.0);
          diffuseColor.rgb *= mix(vec3(1.0), colour / exteriorNeutral, coverage);
          diffuseColor.a = 1.0;`);
    };
  }
}

function release(model: THREE.Object3D, textures: Set<THREE.Texture>) {
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  model.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    geometries.add(node.geometry);
    for (const m of Array.isArray(node.material) ? node.material : [node.material]) materials.add(m);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const m of materials) {
    for (const value of Object.values(m)) if (value instanceof THREE.Texture && !value.isRenderTargetTexture) textures.add(value);
    m.dispose();
  }
  for (const texture of textures) {
    texture.dispose();
    if (typeof ImageBitmap !== 'undefined' && texture.source.data instanceof ImageBitmap) texture.source.data.close();
  }
}

export async function loadExteriorModel(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error('Exterior unavailable');
  const data = await response.arrayBuffer();
  signal.throwIfAborted();
  const manager = new THREE.LoadingManager();
  const abort = () => manager.abort();
  signal.addEventListener('abort', abort, { once: true });
  let missingTexture = false;
  manager.onError = () => { missingTexture = true; };
  try {
    const asset = await new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(data, new URL('.', response.url).href);
    const textures = new Set<THREE.Texture>();
    const dispose = () => release(asset.scene, textures);
    try {
      signal.throwIfAborted();
      await applyExteriorPaint(asset, textures);
      signal.throwIfAborted();
      if (missingTexture) throw Error('Exterior texture unavailable');
      return { model: asset.scene, dispose };
    } catch (error) {
      dispose();
      throw error;
    }
  } finally {
    signal.removeEventListener('abort', abort);
  }
}
