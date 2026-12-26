import type * as T from 'three';

const kept = new Map<string, T.ShaderMaterial>();
/**
 * Puts a material away that was only needed for a moment. The last one of each kind stays, as its shader goes with it: the
 * next check would have to compile that again, which takes longer than the check.
 */
export function retire(material: T.ShaderMaterial) {
  const kind = material.vertexShader + material.fragmentShader;
  // The kept one must not hold large textures.
  for (const uniform of Object.values(material.uniforms)) uniform.value = null;
  kept.get(kind)?.dispose();
  kept.set(kind, material);
}
