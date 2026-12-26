import * as T from 'three';
import { pickSurface } from './armor';
import type { Placement, Decal } from './decals';

export type Pair = { opposite: Placement; width: number; height: number; label: string };
// Landing areas measured on the revision-pinned models. Recheck the hit on both
// sides against the current kit and material before using an anchor.
const panels: Record<string, [string, number, number, number, number, number, number, string]> = {
  ussr_2s38: ['2s38_body', -2.43, 1.642, -2.43, 1.642, 1.03, 0.29, '车体后侧'],
  us_m1a2_sep2_abrams: ['m1a1_abrams_body', -3.423, 1.56, -3.423, 1.56, 0.62, 0.31, '车体后侧'],
  uk_challenger_2_tes: [
    'challenger_2_dorchester',
    0.191,
    2.16,
    0.122,
    2.177,
    0.32,
    0.24,
    '炮塔侧板',
  ],
  ussr_t_80bvm: ['t_80bvm_armor', 1.402, 1.08, 1.402, 1.08, 0.38, 0.26, '原车侧板'],
};
export function pairedPanel(
  id: string,
  model: T.Object3D,
  setup: number,
  bindings: Record<string, string>,
) {
  const panel = panels[id];
  if (!panel) return;
  const [part, x, y, x2, y2, width, height, label] = panel;
  function side(sign: number, x: number, y: number): Placement | undefined {
    const ray = new T.Raycaster(new T.Vector3(x, y, sign * 8), new T.Vector3(0, 0, -sign));
    const pick = pickSurface(ray.intersectObject(model, true), setup);
    if (
      !pick ||
      !(pick.hit.object instanceof T.Mesh) ||
      bindings[pick.hit.object.material.name] !== part
    )
      return;
    return {
      center: pick.hit.point,
      part,
      right: new T.Vector3(sign, 0, 0),
      normal: new T.Vector3(0, 0, sign),
      surface: pick.surface,
    };
  }
  const placement = side(1, x, y),
    opposite = side(-1, x2, y2);
  if (placement && opposite) return { placement, pair: { opposite, width, height, label } };
}
export function fitWidth(d: Decal) {
  if (!d.pair) return d.width;
  const h = d.image.image.height / d.image.image.width;
  const a = T.MathUtils.degToRad(d.angle),
    s = Math.abs(Math.sin(a)),
    c = Math.abs(Math.cos(a));
  return Math.min(d.width, d.pair.width / (c + s * h), d.pair.height / (s + c * h));
}
