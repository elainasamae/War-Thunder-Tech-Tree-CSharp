import type { Camera, MeshStandardMaterial, Scene, WebGLRenderer } from 'three';
import type { MeshPart, Module } from './model';

export const replayDamageLegend = [
  { color: 0xffcd26, label: '黄色 · 轻度受损', crew: '轻伤' },
  { color: 0xf03528, label: '红色 · 重度受损', crew: '重伤' },
  { color: 0x080808, label: '黑色 · 部件损毁 / 乘员阵亡', crew: '阵亡' },
] as const;

const order = [0, 1, 2, -1, -1, 0, -1, 1, -1, 2, -1];
export function replayPartGroups(model: { modules: Pick<Module, 'id' | 'parts'>[]; mesh?: { part: Pick<MeshPart, 'g' | 'n' | 'v'> }[] }) {
  const groups = new Map<string, number>();
  const owner = new Map<string, string>();
  for (const module of model.modules) for (const name of module.parts ?? []) owner.set(name, module.id);
  for (const { part } of model.mesh ?? []) {
    if (part.g !== 'int' || !part.v.length) continue;
    const id = owner.get(part.n) ?? part.n;
    if (!groups.has(id)) groups.set(id, order[groups.size % order.length]);
  }
  return groups;
}

function blend(progress: number, group: number, reduced: boolean) {
  const start = .14 + group * .245;
  return reduced ? Number(progress >= start) : Math.max(0, Math.min(1, (progress - start) / .18));
}

export function visibleReplayGroups(progress: number, reduced: boolean) {
  return replayDamageLegend.filter((_, i) => blend(progress, i, reduced) > 0).length;
}

export function replayCrewCondition(group: number | undefined, visible: number) {
  if (group === undefined) return { crew: '暂无状态', color: undefined };
  return group >= 0 && group < visible ? replayDamageLegend[group] : { crew: '未受伤', color: 0x839098 };
}

/** Cosmetic replay on the vehicle's own meshes, with a fixed order independent of the shot. */
export function createHitInspectionStyle(base: MeshStandardMaterial) {
  function finish(color: number) {
    const material = base.clone();
    material.color.setHex(color);
    material.roughness = 0.74;
    material.metalness = 0.13;
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
        float edgeLight = smoothstep(0.0005, 0.012, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
        outgoingLight += vec3(0.082, 0.104, 0.12) * rim * mix(0.06, 1.0, edgeLight);
        #include <opaque_fragment>
      `);
    };
    return material;
  }

  const shell = finish(0x18222c);
  const fittings = finish(0x35414a);
  const inside = finish(0x839098);
  inside.flatShading = false;
  const layer = 1;
  const groups = replayDamageLegend.map(({ color }) => ({
    material: inside.clone(),
    color: inside.color.clone().setHex(color),
  }));
  for (const { material } of groups) material.onBeforeCompile = inside.onBeforeCompile;
  function interiorMaterial(group: number | undefined) {
    return group === undefined ? inside : groups[group]?.material ?? inside;
  }

  function reveal(amount: number, progress: number, reduceMotion: boolean) {
    inside.opacity = amount;
    inside.transparent = amount < 1;
    groups.forEach(({ material, color }, i) => {
      material.transparent = inside.transparent;
      material.opacity = amount;
      const mix = blend(progress, i, reduceMotion);
      material.color.copy(inside.color).lerp(color, mix);
      material.emissive.copy(color).multiplyScalar(.16 * mix);
    });
  }

  function render(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
    renderer.render(scene, camera);
    if (inside.opacity <= 0) return;
    const previousMask = camera.layers.mask;
    const previousClear = renderer.autoClear;
    try {
      camera.layers.set(layer);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
    } finally {
      renderer.autoClear = previousClear;
      camera.layers.mask = previousMask;
    }
  }

  function dispose() {
    shell.dispose();
    fittings.dispose();
    inside.dispose();
    for (const { material } of groups) material.dispose();
  }
  return { shell, fittings, interiorMaterial, layer, reveal, render, dispose };
}
