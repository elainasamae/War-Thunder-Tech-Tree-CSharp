import * as T from 'three';
import { strToU8, zipSync, type Zippable } from 'fflate';
import type { Layer } from './brush';
import { fleet, type Skin } from './fleet';
import { inked, tga, type Part } from './skin';

/**
 * Aircraft have no camouflage that lies over all of them, unlike ground vehicles: each of their textures is a whole picture
 * of the metal and its paint, and a skin replaces it as a whole.
 */
const FOLDER = '/shot/aircraft/';

/** Takes away what hangs below the aircraft only with certain weapons. */
export function bare(model: T.Object3D) {
  const extra: T.Object3D[] = [];
  model.traverse((node) => {
    if (node.userData.aircraftMount && !node.userData.aircraftMountDefault) extra.push(node);
  });
  for (const node of extra) node.removeFromParent();
}

/** Shares of a texture, and times its usual fineness. */
const LARGE = 0.002,
  FINE = 25;
/**
 * A few models carry tiny faces with the whole texture on them, like some twelve on the tail of the J-10A. They would share
 * every place of it, and nothing could be painted by itself. They get a material of their own that takes no paint.
 */
export function setApart(model: T.Object3D, bindings: Record<string, Part>) {
  const parts = new Map<Part, { mesh: T.Mesh; faces: number[] }[]>();
  model.updateMatrixWorld(true);
  model.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh) || !mesh.geometry.index) return;
    const { map, name } = mesh.material as T.MeshStandardMaterial,
      part = bindings[name];
    if (!part || !map) return;
    map.updateMatrix();
    const { index, attributes } = mesh.geometry as T.BufferGeometry,
      place = [new T.Vector3(), new T.Vector3(), new T.Vector3()],
      at = [new T.Vector2(), new T.Vector2(), new T.Vector2()],
      // For each face: square metres, and its share of the texture.
      faces: number[] = [];
    for (let i = 0; i < index!.count; i += 3) {
      for (let k = 0; k < 3; k++) {
        const n = index!.getX(i + k);
        place[k].fromBufferAttribute(attributes.position, n).applyMatrix4(mesh.matrixWorld);
        at[k].set(attributes.uv.getX(n), attributes.uv.getY(n)).applyMatrix3(map.matrix);
      }
      place[1].sub(place[0]);
      place[2].sub(place[0]);
      at[1].sub(at[0]);
      at[2].sub(at[0]);
      faces.push(place[1].cross(place[2]).length() / 2, Math.abs(at[1].cross(at[2])) / 2);
    }
    if (!parts.has(part)) parts.set(part, []);
    parts.get(part)!.push({ mesh, faces });
  });
  for (const meshes of parts.values()) {
    let metres = 0,
      share = 0;
    for (const { faces } of meshes)
      for (let i = 0; i < faces.length; i += 2) {
        if (faces[i + 1] > LARGE) continue;
        metres += faces[i];
        share += faces[i + 1];
      }
    if (!share) continue;
    for (const { mesh, faces } of meshes) {
      const own: number[] = [],
        rest: number[] = [],
        order = mesh.geometry.index!;
      for (let i = 0; i < order.count; i++) {
        const [area, part] = [faces[Math.floor(i / 3) * 2], faces[Math.floor(i / 3) * 2 + 1]];
        (part > LARGE && part * metres > FINE * share * area ? rest : own).push(order.getX(i));
      }
      if (!rest.length) continue;
      const other = mesh.clone(),
        material = (mesh.material as T.Material).clone();
      material.name = '';
      other.geometry = mesh.geometry.clone();
      other.geometry.setIndex(rest);
      other.material = material;
      mesh.geometry.setIndex(own);
      mesh.parent!.add(other);
    }
  }
}

const pictures = new Map<string, Promise<ImageBitmap>>();
/** A texture in full size, or its alpha channel. */
export function picture(image: string) {
  let found = pictures.get(image);
  if (!found) {
    found = fetch(FOLDER + 'textures/' + image).then(async (answer) => {
      if (!answer.ok) throw Error('原始贴图加载失败，请重试');
      return createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none' });
    });
    // Another try may have more luck.
    found.catch(() => pictures.delete(image));
    pictures.set(image, found);
  }
  return found;
}

/** Shows the full textures instead of the small ones of the model. */
export async function sharpen(
  meshes: T.Mesh[],
  bindings: Record<string, Part>,
  skins: Record<Part, Skin>,
  render: () => void,
) {
  const materials = new Set(meshes.map((mesh) => mesh.material as T.MeshStandardMaterial));
  for (const [part, skin] of Object.entries(skins)) {
    // Materials can share a bitmap but use different KHR_texture_transform values.
    // Keep the original transform of each material in sync with the brush's UVs.
    let source: T.Source<ImageBitmap> | undefined;
    for (const material of materials) {
      const old = material.map;
      if (bindings[material.name] !== part || !old) continue;
      if (Math.max(skin.width, skin.height) <= (old.image as ImageBitmap).width) continue;
      source ??= new T.Source(await picture(skin.image));
      const texture = old.clone();
      texture.source = source;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
      material.map = texture;
    }
    render();
  }
}

/**
 * The side of the layer that a texture is painted on. The airframe gets all of its texels; what hangs below it less, or an
 * aircraft with eight textures would take a gigabyte.
 */
export function layerWidth(part: Part, skins: Record<Part, Skin>, small: boolean) {
  const at = Object.keys(skins).indexOf(part),
    { width, height } = skins[part],
    most = at < 2 ? 4096 : at < 4 ? 2048 : 1024;
  return Math.min(Math.max(width, height), small ? most / 2 : most);
}

/** What a texture of an aircraft belongs to. */
export function aircraftPart(part: Part, skins: Record<Part, Skin>) {
  if (part === Object.keys(skins)[0]) return '机身';
  if (/(fuel|drop)_?tank/.test(part)) return '副油箱';
  if (/pylon|rack|launcher|adapter|(^|_)lau_|_bru_/.test(part)) return '挂架';
  if (/_pod(_|$)/.test(part)) return '吊舱';
  if (/(^|_)(gun|cannon|mg|minigun|turret)(_|$)/.test(part)) return '机炮';
  if (/wheel|gear|chassis/.test(part)) return '起落架';
  if (/prop|rotor|blade/.test(part)) return '桨叶';
  if (/engine|nozzle/.test(part)) return '发动机';
  return '机体部件';
}

/** What takes no paint at all, by the name of its material: its texture is none of the aircraft's own. */
export function fixedPart(material: string) {
  if (/glass/.test(material)) return '玻璃';
  if (/alpha_blend/.test(material)) return '天线拉线';
  if (/rotor|propeller/.test(material)) return '桨叶';
  return material ? '格栅和座舱内饰' : '细小零件';
}

/** The skin: every painted texture as a whole, with the paint on it. `more` as in skin.ts. */
export async function aircraftZip(layers: Map<Part, Layer>, id: string, more: Zippable = {}) {
  const { folder, skins = {} } = fleet[id],
    files: Record<string, Uint8Array> = {};
  let config = 'name:t="user"\r\n',
    any = false;
  for (const [part, skin] of Object.entries(skins)) {
    const paint = layers.get(part),
      painted = !!paint && inked(paint);
    any ||= painted;
    // Under a skin of one's own the aircraft loses its standard one; so that belongs to it as well.
    if (!painted && !skin.standard) continue;
    const { width, height } = skin,
      canvas = new OffscreenCanvas(width, height),
      ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    let holes: Uint8ClampedArray | undefined;
    if (skin.alpha) {
      ctx.drawImage(await picture(skin.alpha), 0, 0, width, height);
      holes = ctx.getImageData(0, 0, width, height).data;
    }
    ctx.drawImage(await picture(skin.image), 0, 0, width, height);
    if (painted) {
      const ink = new OffscreenCanvas(paint.width, paint.height);
      ink
        .getContext('2d')!
        .putImageData(new ImageData(paint.data.slice(), paint.width, paint.height), 0, 0);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(ink, 0, 0, width, height);
    }
    const { data } = ctx.getImageData(0, 0, width, height);
    if (holes) for (let i = 0; i < data.length; i += 4) data[i + 3] = holes[i];
    files[part + '.tga'] = tga({ width, height, data });
    config += [
      '',
      'replace_tex{',
      '  from:t="' + part + '*"',
      '  to:t="' + part + '.tga"',
      '}',
      '',
    ].join('\r\n');
  }
  if (!any) throw Error('请先在可绘制区域添加图案。');
  files[id + '.blk'] = strToU8(config);
  return zipSync({ [folder]: { ...files, ...more } }, { level: 3 });
}
