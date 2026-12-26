import * as T from 'three';

/** One texture covers most of an aircraft; the shape tells what of it is below the pointer. */
export type Zones = (point: T.Vector3, normal: T.Vector3, material: string) => string;

/** Slices along an aircraft in which the reach of its wings is known. */
const SLICES = 24;

/**
 * Names the parts of an aircraft. A wing, a tailplane and a fin are thin where a fuselage is thick; what reaches far to the
 * side at the rear end is a delta wing and no tailplane. `isThin`: whether the other face is no further inwards than that.
 */
export function zonesOf(
  meshes: T.Mesh[],
  rotor: boolean,
  isThin: (point: T.Vector3, normal: T.Vector3, most: number) => boolean,
): Zones {
  const turning = /rotor|propeller/,
    box = new T.Box3(),
    corner = new T.Vector3(),
    places: number[] = [];
  for (const mesh of meshes) {
    if (turning.test((mesh.material as T.Material).name)) continue;
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      corner.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      box.expandByPoint(corner);
      places.push(corner.x, corner.z);
    }
  }
  const { min, max } = box,
    length = max.x - min.x || 1,
    half = Math.max(max.z, -min.z),
    reach = new Float32Array(SLICES),
    slice = (x: number) =>
      Math.min(SLICES - 1, Math.max(0, Math.floor(((x - min.x) / length) * SLICES)));
  for (let i = 0; i < places.length; i += 2) {
    const k = slice(places[i]);
    reach[k] = Math.max(reach[k], Math.abs(places[i + 1]));
  }
  const thin = Math.min(1.3, Math.max(0.25, half * 0.075));
  return (point, normal, material) => {
    if (turning.test(material)) return rotor ? '旋翼' : '螺旋桨';
    const along = (point.x - min.x) / length;
    const aside = Math.abs(point.z);
    const height = (point.y - min.y) / (max.y - min.y || 1);
    if (Math.abs(normal.y) > 0.6 && aside > half * 0.17 && isThin(point, normal, thin)) {
      // Skids lie below.
      if (rotor) return along < 0.4 ? '尾翼' : height > 0.2 ? '短翼' : '起落架';
      return along < 0.3 && reach[slice(point.x)] < half * 0.75 ? '平尾' : '机翼';
    }
    // The rear end of a fuselage is slender, but not that much.
    if (
      Math.abs(normal.z) > 0.6 &&
      along < 0.38 &&
      height > 0.5 &&
      isThin(point, normal, thin * 0.6)
    )
      return rotor ? '尾翼' : '垂尾';
    return rotor && along < 0.42 ? '尾梁' : '机身';
  };
}
