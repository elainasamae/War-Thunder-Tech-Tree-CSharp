import * as T from 'three';
import { refitMask } from './armor';
import type { Layer } from './brush';
import type { Look, Paint } from './restore';
import { retire } from './retire';
import { SHADE } from './shade';
import { LAY } from './sheer';
import { STRANGE } from './whole';

/** Around the vehicle, from a little below its middle to well above, and from the top: turn (eighths) and rise. */
const VIEWS = [
  ...[-0.12, 0.12, 0.5, 1.1].flatMap((rise) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((turn) => [turn, rise]),
  ),
  [0, 40],
];
/** From between those sides, and from below. */
const BESIDE = [
  ...[-0.6, 0, 0.3, 0.8, 2].flatMap((rise) =>
    [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5].map((turn) => [turn, rise]),
  ),
  [0, -40],
];

/** Share of the views in which a face shows, below which it only peeps out. In the open it is a fifth or more. */
const PEEP = 0.03;

/** The meshes that hide what is behind them. One looks through nets and panes. */
function solidOnes(model: T.Object3D, also?: { has(mesh: T.Mesh): boolean }) {
  const found: T.Mesh[] = [];
  model.updateMatrixWorld(true);
  model.traverseVisible((mesh) => {
    if (!(mesh instanceof T.Mesh)) return;
    const { transparent, alphaTest } = mesh.material as T.Material;
    if (also?.has(mesh) || !(transparent || alphaTest > 0)) found.push(mesh);
  });
  return found;
}
/** Looks at the vehicle from outside, as large as it fits. */
function lookFrom(camera: T.OrthographicCamera, box: T.Box3, [turn, rise]: number[]) {
  const middle = box.getCenter(new T.Vector3()),
    reach = box.getSize(new T.Vector3()).length() / 2,
    angle = (turn * Math.PI) / 4;
  camera.position
    .set(Math.cos(angle), rise, Math.sin(angle))
    .setLength(reach * 2)
    .add(middle);
  camera.lookAt(middle);
}
/** The rows of a picture, from the first to the one behind the last, in which a box shows. */
function rowsOf(camera: T.OrthographicCamera, { min, max }: T.Box3, height: number) {
  let from = height,
    to = 0;
  camera.updateMatrixWorld();
  for (let k = 0; k < 8; k++) {
    const y = new T.Vector3(k & 1 ? min.x : max.x, k & 2 ? min.y : max.y, k & 4 ? min.z : max.z);
    const row = ((y.project(camera).y + 1) / 2) * height;
    from = Math.min(from, Math.floor(row) - 1);
    to = Math.max(to, Math.ceil(row) + 1);
  }
  return [Math.max(0, from), Math.min(height, to)];
}
function wideCamera(box: T.Box3, width: number, height: number) {
  const reach = box.getSize(new T.Vector3()).length() / 2,
    tall = (reach * height) / width;
  return new T.OrthographicCamera(-reach, reach, tall, -tall, 0, reach * 4);
}
/** Draws into a target of its own and leaves the renderer as it was. */
function aside(renderer: T.WebGLRenderer, target: T.WebGLRenderTarget, draw: () => void) {
  const old = renderer.getRenderTarget(),
    auto = renderer.autoClear,
    clear = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha();
  try {
    renderer.autoClear = true;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(target);
    draw();
  } finally {
    renderer.setRenderTarget(old);
    renderer.autoClear = auto;
    renderer.setClearColor(clear, alpha);
  }
}

/**
 * How well the faces of each mesh show from outside: 0 for what lies behind others or inside, 1 for what only peeps out
 * between them, 2 for the rest.
 */
export async function facesSeen(
  renderer: T.WebGLRenderer,
  model: T.Object3D,
  step: (share: number) => Promise<void>,
) {
  const width = 1000,
    height = 640,
    target = new T.WebGLRenderTarget(width, height, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    }),
    box = new T.Box3().setFromObject(model),
    camera = wideCamera(box, width, height),
    scene = new T.Scene(),
    trash: { dispose(): void }[] = [target],
    seen = new Map<T.Mesh, Uint8Array>(),
    firsts: number[] = [],
    /** Square metres of the faces, from the first one on. */
    sizes = [0];
  let count = 1;
  for (const mesh of solidOnes(model)) {
    const { index, attributes } = mesh.geometry as T.BufferGeometry,
      corners = index ? index.count : attributes.position.count,
      geometry = new T.BufferGeometry(),
      material = new T.ShaderMaterial({
        side: T.DoubleSide,
        blending: T.NoBlending,
        uniforms: { first: { value: count } },
        vertexShader: `
          uniform int first;
          flat varying vec3 name;
          void main() {
            int id = first + gl_VertexID / 3;
            name = vec3(id & 255, (id >> 8) & 255, id >> 16) / 255.;
            gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.);
          }`,
        fragmentShader: 'flat varying vec3 name; void main() { gl_FragColor = vec4(name, 1.); }',
      });
    const at = new Float32Array(corners * 3),
      v = new T.Vector3();
    for (let i = 0; i < corners; i++)
      v.fromBufferAttribute(attributes.position, index ? index.getX(i) : i).toArray(at, i * 3);
    geometry.setAttribute('position', new T.BufferAttribute(at, 3));
    trash.push(geometry, material);
    const copy = new T.Mesh(geometry, material);
    copy.matrixAutoUpdate = false;
    copy.matrix.copy(mesh.matrixWorld);
    copy.frustumCulled = false;
    scene.add(copy);
    const faces = new Uint8Array(corners / 3),
      edges = [new T.Vector3(), new T.Vector3()];
    for (let i = 0; i < corners; i += 3) {
      const corner = (k: number) => v.fromArray(at, (i + k) * 3).applyMatrix4(mesh.matrixWorld);
      edges[0].copy(corner(1)).sub(corner(0));
      edges[1].copy(corner(2)).sub(corner(0));
      sizes.push(edges[0].cross(edges[1]).length() / 2);
    }
    seen.set(mesh, faces);
    firsts.push(count);
    count += corners / 3;
  }
  const all = new Uint32Array(count),
    data = new Uint8Array(width * height * 4),
    ids = new Uint32Array(data.buffer);
  const views = [...VIEWS, ...BESIDE];
  for (const [n, view] of views.entries()) {
    await step(n / views.length);
    lookFrom(camera, box, view);
    const [from, to] = rowsOf(camera, box, height),
      rows = data.subarray(0, (to - from) * width * 4);
    aside(renderer, target, () => {
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, from, width, to - from, rows);
    });
    for (let i = 0; i < rows.length / 4; i++) {
      const face = ids[i] & 0xffffff;
      if (face) all[face]++;
    }
  }
  /** Pixels that one square metre has in all views together, were it seen from the front in each. */
  const most = views.length * (width / (2 * camera.right)) ** 2;
  [...seen.values()].forEach((faces, k) => {
    for (let i = 0; i < faces.length; i++) {
      const n = firsts[k] + i;
      faces[i] = !all[n] ? 0 : all[n] < sizes[n] * most * PEEP ? 1 : 2;
    }
  });
  for (const thing of trash) thing.dispose();
  return seen;
}

/** One painted mesh, with what the workshop shows on it. */
export type Compared = {
  mesh: T.Mesh;
  look?: Look;
  /** An interior: no skin replaces its camouflage. */
  inside?: boolean;
  /** If the part's texture shows through its paint: the shade that leaves it unchanged. */
  tint?: T.Color;
  /** Painted on the layer over the whole vehicle. */
  wide: boolean;
  part: number;
  /** The side of the part's layer in texels. */
  size: number;
  ink: T.Texture;
  decals: T.Texture | null;
};
/** Where the game will show something else, in all views together. */
export type Difference = {
  /** Square centimetres in the worst view, for each part. */
  area: Map<number, number>;
  /** Texels of the parts' textures, and of the layer over the whole vehicle. */
  spots: Map<number, Set<number>>;
  wide: Set<number>;
};
/** Meshes that a skin changes in the same way. */
type Kind = { part: number; size: number; neutral: number[]; cloth: boolean };
/** The pixels of one view that a skin may change, six numbers for each. */
type View = {
  /** Its place in the picture. */
  at: Uint32Array;
  /** Where it lies in the part's texture and in the camouflage, 16 bits for each way. */
  own: Uint32Array;
  wide: Uint32Array;
  /** What the workshop shows, and the kind. Colours here are square roots of the light, in 8 bits. */
  here: Uint32Array;
  /** The part's own texture, and how much camouflage it takes. */
  base: Uint32Array;
  /** The camouflage without paint. */
  usual: Uint32Array;
};
export type Views = {
  width: number;
  height: number;
  /** Square centimetres of a pixel. */
  pixel: number;
  wideSize: number;
  sheer: boolean;
  kinds: Kind[];
  list: View[];
};
/** So many numbers are drawn for each pixel, besides its place. */
const NUMBERS = 5;

/**
 * Looks at the vehicle from all around, as the workshop shows it, and notes for each pixel which texels the game will show
 * there. What a skin makes of it can then be worked out for any number of skins without drawing the vehicle again: the inner
 * sides of wheels share their place in the camouflage with much that is painted, but only what somebody can see from outside
 * is worth a warning. `zone`: the texels of the layer over the whole vehicle that may have paint in one of these skins.
 * `maybe`: the same for the parts' textures (restore.ts). `step` is told how far it is.
 */
export async function lookAround(
  renderer: T.WebGLRenderer,
  model: T.Object3D,
  painted: Compared[],
  { ink, inkOwner, decals, decalOwner, frame, sheer }: Omit<Paint, 'baked'>,
  zone: Uint8Array | undefined,
  /** The side of that layer in texels; without strokes `ink` is only a blank. */
  wideSize: number,
  maybe: Map<number, Uint8Array>,
  /** For computers without a graphics card, and phones: half as many pixels. */
  small: boolean,
  step: (view: number, total: number) => Promise<void>,
): Promise<Views> {
  const width = small ? 1000 : 1400,
    height = small ? 643 : 900,
    most = renderer.getContext().getParameter(0x8824 /* MAX_DRAW_BUFFERS */) as number,
    count = Math.min(NUMBERS, most),
    target = new T.WebGLRenderTarget(width, height, {
      count,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      generateMipmaps: false,
    }),
    first = { value: 0 },
    scene = new T.Scene(),
    box = new T.Box3().setFromObject(model),
    worn: T.ShaderMaterial[] = [],
    outs = Array.from({ length: count }, (_, k) => `layout(location = ${k}) out vec4 out${k};`);
  // Hides what is behind it and is itself no difference.
  const solid = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    side: T.DoubleSide,
    blending: T.NoBlending,
    vertexShader:
      'void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
    fragmentShader: `${outs.join('\n')}
      void main() { ${outs.map((_, k) => `out${k} = vec4(0.);`).join(' ')} }`,
  });
  worn.push(solid);
  const known = new Map(painted.map((p) => [p.mesh, p])),
    kinds: Kind[] = [],
    names = new Map<string, number>();
  for (const mesh of solidOnes(model, known)) {
    const own = known.get(mesh);
    let material = solid;
    if (own) {
      const map = (mesh.material as T.MeshStandardMaterial).map!,
        cloth = !!own.look && (own.inside || !!mesh.geometry.attributes.uv1),
        edit = !!mesh.geometry.attributes.editUV,
        neutral = own.look?.neutral ?? own.tint ?? new T.Color(1, 1, 1),
        name = [own.part, neutral.getHex(), cloth, own.inside].join();
      if (!names.has(name)) {
        names.set(name, kinds.length);
        kinds.push({
          part: own.part,
          size: own.size,
          neutral: neutral.toArray(),
          cloth: cloth && !own.inside,
        });
      }
      material = new T.ShaderMaterial({
        glslVersion: T.GLSL3,
        side: T.DoubleSide,
        blending: T.NoBlending,
        uniforms: {
          map: { value: map },
          place: { value: map.matrix },
          tile: { value: own.look?.tile ?? null },
          lie: { value: own.look?.lay ?? null },
          neutral: { value: neutral },
          ink: { value: own.ink },
          sticker: { value: own.decals },
          wholeInk: { value: ink },
          wholeSticker: { value: decals },
          inkOwner: { value: inkOwner },
          stickerOwner: { value: decalOwner },
          middle: { value: frame.middle },
          steps: { value: frame.steps },
          refits: { value: refitMask(mesh) },
          kind: { value: names.get(name)! + 1 },
          first,
          sheer: { value: sheer },
        },
        vertexShader: `
          ${cloth ? 'attribute vec2 uv1;' : ''}
          ${edit ? 'attribute vec2 editUV;' : ''}
          uniform mat3 place;
          varying vec2 a, b, work;
          varying vec3 at;
          void main() {
            a = (place * vec3(uv, 1.)).xy;
            b = ${cloth ? '(place * vec3(uv1, 1.)).xy' : 'a'};
            work = ${edit ? 'editUV' : 'b'};
            vec4 world = modelMatrix * vec4(position, 1.);
            at = world.xyz;
            gl_Position = projectionMatrix * viewMatrix * world;
          }`,
        fragmentShader: `
          ${outs.join('\n')}
          uniform sampler2D map, tile, ink, sticker, wholeInk, wholeSticker, inkOwner, stickerOwner;
          uniform vec2 lie;
          uniform vec3 neutral, middle, steps;
          uniform float refits, kind;
          uniform int first;
          varying vec2 a, b, work;
          varying vec3 at;
          ${STRANGE}
          ${SHADE}
          ${LAY}
          vec3 over(vec3 below, vec4 picture, vec3 shade) {
            return picture.a > 0. ? lay(below, min(sRGBTransferEOTF(vec4(picture.rgb / picture.a, 1.)).rgb * shade, 1.), picture.a) : below;
          }
          /** A place in a texture as four bytes, the low ones first. */
          vec4 spot(vec2 where) {
            vec2 n = floor(fract(where) * 65536.), high = floor(n / 256.);
            return vec4(n.x - high.x * 256., high.x, n.y - high.y * 256., high.y) / 255.;
          }
          vec3 root(vec3 light) { return sqrt(clamp(light, 0., 1.)); }
          void main() {
            vec4 own = texture2D(map, a);
            vec3 here = own.rgb, usual = vec3(0.);
            float takes = 0., some = 0.;
            ${
              cloth
                ? `
            takes = clamp((own.a * 255. - 128.) / 127., 0., 1.);
            usual = texture2D(tile, b * lie.x + lie.y).rgb;
            vec3 mine = usual;
            ${
              own.wide
                ? `
            vec4 stroke = texture2D(wholeInk, work), picture = texture2D(wholeSticker, work);
            if (stroke.a > 0. && !strange(inkOwner, work, at, middle, steps, refits)) { mine = lay(mine, stroke.rgb, stroke.a); some = 1.; }
            if (picture.a > 0. && !strange(stickerOwner, work, at, middle, steps, refits)) { mine = over(mine, picture, vec3(1.)); some = 1.; }`
                : ''
            }
            here *= mix(vec3(1.), mine / neutral, takes);`
                : ''
            }
            vec4 stroke2 = texture2D(ink, a), picture2 = texture2D(sticker, a);
            if (stroke2.a > 0. || picture2.a > 0.) some = 1.;
            vec3 shade = ${own.tint ? 'shadeOf(own, neutral)' : 'vec3(1.)'};
            here = over(lay(here, min(stroke2.rgb * shade, 1.), stroke2.a), picture2, shade);
            vec4 all[${NUMBERS}];
            all[0] = spot(a);
            all[1] = spot(b);
            all[2] = vec4(root(here), kind / 255.);
            all[3] = vec4(root(own.rgb), takes);
            all[4] = vec4(root(usual), some);
            ${outs.map((_, k) => `out${k} = all[min(first + ${k}, ${NUMBERS - 1})];`).join('\n')}
          }`,
      });
      worn.push(material);
    }
    const copy = new T.Mesh(mesh.geometry, material);
    copy.matrixAutoUpdate = false;
    copy.matrix.copy(mesh.matrixWorld);
    copy.frustumCulled = false;
    scene.add(copy);
  }
  const camera = wideCamera(box, width, height),
    drawn = Array.from({ length: NUMBERS }, () => new Uint8Array(width * height * 4)),
    [ownAt, wideAt, here, base, usual] = drawn.map(({ buffer }) => new Uint32Array(buffer)),
    kept = new Uint32Array(width * height),
    list: View[] = [];
  /** Whether one of the four texels around a place is marked. */
  function marked(marks: Uint8Array | undefined, size: number, spot: number) {
    if (!marks) return false;
    const x = Math.floor(((spot & 65535) * size) / 65536 - 0.5),
      y = Math.floor(((spot >>> 16) * size) / 65536 - 0.5),
      x0 = x & (size - 1),
      x1 = (x + 1) & (size - 1),
      low = (y & (size - 1)) * size,
      high = ((y + 1) & (size - 1)) * size;
    return marks[low + x0] || marks[low + x1] || marks[high + x0] || marks[high + x1];
  }
  try {
    for (const [n, view] of VIEWS.entries()) {
      await step(n + 1, VIEWS.length);
      lookFrom(camera, box, view);
      const [from, to] = rowsOf(camera, box, height),
        first4 = from * width * 4,
        last4 = to * width * 4;
      // What else is drawn meanwhile finds the renderer as it was.
      aside(renderer, target, () => {
        for (first.value = 0; first.value < NUMBERS; first.value += count) {
          renderer.render(scene, camera);
          for (let k = 0; k < count && first.value + k < NUMBERS; k++)
            renderer.readRenderTargetPixels(
              target,
              0,
              from,
              width,
              to - from,
              drawn[first.value + k].subarray(first4, last4),
              undefined,
              k,
            );
        }
      });
      let found = 0;
      for (let i = from * width; i < to * width; i++) {
        const kind = here[i] >>> 24;
        if (!kind) continue;
        const { part, size, cloth } = kinds[kind - 1];
        if (
          usual[i] >>> 24 ||
          (cloth && marked(zone, wideSize, wideAt[i])) ||
          marked(maybe.get(part), size, ownAt[i])
        )
          kept[found++] = i;
      }
      const at = kept.slice(0, found),
        pick = (from: Uint32Array) => {
          // Uint32Array.from iterates through a boxed list for every channel.
          const out = new Uint32Array(found);
          for (let i = 0; i < found; i++) out[i] = from[at[i]];
          return out;
        };
      list.push({
        at,
        own: pick(ownAt),
        wide: pick(wideAt),
        here: pick(here),
        base: pick(base),
        usual: pick(usual),
      });
    }
  } finally {
    target.dispose();
    worn.forEach(retire);
  }
  const pixel = ((camera.right * 200) / width) ** 2;
  return { width, height, pixel, wideSize, sheer, kinds, list };
}

/** The light of each of the 256 steps of the screen, and of its square root in 8 bits. */
const LIGHT = Float32Array.from({ length: 256 }, (_, i) =>
    i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4,
  ),
  SQUARED = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2);
const step = (light: number) =>
    light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055,
  light = (step: number) => (step <= 0.04045 ? step / 12.92 : ((step + 0.055) / 1.055) ** 2.4);

/**
 * Compares what the workshop shows with a skin, by the textures that this has for the parts and for the camouflage, as the
 * graphics card would mix their texels.
 */
export function compareSkin(
  { width, height, pixel, wideSize, sheer, kinds, list }: Views,
  skins: Map<number, Layer>,
  baked: Layer | undefined,
): Difference {
  const words = ({ data }: Layer) => new Uint32Array(data.buffer, data.byteOffset, data.length / 4),
    cloth = baked?.width === wideSize ? words(baked) : undefined,
    textures = new Map([...skins].map(([part, layer]) => [part, words(layer)])),
    found: Difference = { area: new Map(), spots: new Map(), wide: new Set() },
    wrong = new Uint8Array(width * height),
    limit = sheer ? 0.1 : 0.16,
    /** Red, green and blue as light, and alpha. */
    colour = new Float64Array(4),
    seen = new Float64Array(3);
  function sample(texture: Uint32Array, size: number, spot: number) {
    const u = ((spot & 65535) * size) / 65536 - 0.5,
      v = ((spot >>> 16) * size) / 65536 - 0.5,
      x = Math.floor(u),
      y = Math.floor(v),
      x0 = x & (size - 1),
      x1 = (x + 1) & (size - 1),
      low = (y & (size - 1)) * size,
      high = ((y + 1) & (size - 1)) * size,
      a = texture[low + x0],
      b = texture[low + x1],
      c = texture[high + x0],
      d = texture[high + x1];
    if (a === b && a === c && a === d) {
      colour[0] = LIGHT[a & 255];
      colour[1] = LIGHT[(a >>> 8) & 255];
      colour[2] = LIGHT[(a >>> 16) & 255];
      colour[3] = (a >>> 24) / 255;
      return;
    }
    const right = u - x,
      up = v - y,
      wa = (1 - right) * (1 - up),
      wb = right * (1 - up),
      wc = (1 - right) * up,
      wd = right * up;
    for (let k = 0, shift = 0; k < 3; k++, shift += 8)
      colour[k] =
        LIGHT[(a >>> shift) & 255] * wa +
        LIGHT[(b >>> shift) & 255] * wb +
        LIGHT[(c >>> shift) & 255] * wc +
        LIGHT[(d >>> shift) & 255] * wd;
    colour[3] = ((a >>> 24) * wa + (b >>> 24) * wb + (c >>> 24) * wc + (d >>> 24) * wd) / 255;
  }
  for (const { at, own, wide, here, base, usual } of list) {
    wrong.fill(0);
    let some = false;
    for (let n = 0; n < at.length; n++) {
      const kind = kinds[(here[n] >>> 24) - 1],
        takes = (base[n] >>> 24) / 255;
      let much = 0;
      if (cloth && kind.cloth && takes) {
        sample(cloth, wideSize, wide[n]);
        much = colour[3];
      }
      for (let k = 0, shift = 0; k < 3; k++, shift += 8) {
        let game = SQUARED[(usual[n] >>> shift) & 255];
        if (much)
          game = sheer
            ? light(step(game) * (1 - much) + step(colour[k]) * much)
            : game * (1 - much) + colour[k] * much;
        seen[k] =
          SQUARED[(base[n] >>> shift) & 255] * (1 - takes + (takes * game) / kind.neutral[k]);
      }
      const skin = textures.get(kind.part);
      if (skin) {
        sample(skin, kind.size, own[n]);
        // The game does this, and it mixes light.
        if (colour[3])
          for (let k = 0; k < 3; k++) seen[k] = seen[k] * (1 - colour[3]) + colour[k] * colour[3];
      }
      // About as the eye sees it. Sheer paint stands out less, and one would miss it all the same.
      for (let k = 0, shift = 0; k < 3; k++, shift += 8)
        if (
          Math.abs(((here[n] >>> shift) & 255) / 255 - Math.sqrt(Math.min(1, seen[k]))) >= limit
        ) {
          wrong[at[n]] = 1;
          some = true;
          break;
        }
    }
    if (!some) continue;
    const areas = new Map<number, number>();
    for (let n = 0; n < at.length; n++) {
      const i = at[n];
      // Alone it is only the edge of a stroke, which the two textures filter differently.
      if (!wrong[i] || !wrong[i - 1] || !wrong[i + 1] || !wrong[i - width] || !wrong[i + width])
        continue;
      const { part, size } = kinds[(here[n] >>> 24) - 1],
        texel = (spot: number, size: number) =>
          Math.floor(((spot >>> 16) * size) / 65536) * size +
          Math.floor(((spot & 65535) * size) / 65536);
      areas.set(part, (areas.get(part) ?? 0) + pixel);
      if (!found.spots.has(part)) found.spots.set(part, new Set());
      found.spots.get(part)!.add(texel(own[n], size));
      found.wide.add(texel(wide[n], wideSize));
    }
    for (const [part, area] of areas)
      found.area.set(part, Math.max(area, found.area.get(part) ?? 0));
  }
  return found;
}
