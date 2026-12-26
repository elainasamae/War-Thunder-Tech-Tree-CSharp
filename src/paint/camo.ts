import * as T from 'three';
import { BARE } from './whole';

/**
 * Camouflage patterns for the whole vehicle. A pattern is worked out from the place on the vehicle and written into the
 * texture that the game lays over all of it (whole.ts), so it runs on over seams and corners, and the skin shows the very
 * picture that the workshop does.
 */

export const STYLES = {
  blotch: '斑块',
  stripe: '条纹',
  digital: '数码',
  splinter: '折线',
  spot: '斑点',
} as const;
export type Style = keyof typeof STYLES;
export type Camo = {
  style: Style;
  /** The ground first, then what lies upon it; two to four. */
  colours: string[];
  /** The size of a patch, in metres. */
  size: number;
  /** How much of the ground is covered, and how soft the edges are, 0 … 1. */
  share: number;
  soft: number;
  /** Both sides alike. */
  mirror: boolean;
  seed: number;
};
/** What lies below all paint: the vehicle's own camouflage if empty, one colour, or a pattern. */
export type Base = string | Camo;

export const MOST = 4,
  SEEDS = 1e6,
  SIZE = { least: 0.2, most: 4 };
const usual = { share: 0.5, soft: 0, mirror: false };
/** Known kinds of camouflage, to begin with. The colours are chosen by eye. */
export const PRESETS: (Omit<Camo, 'seed'> & { name: string })[] = [
  {
    ...usual,
    name: '北约三色',
    style: 'blotch',
    size: 1.5,
    share: 0.6,
    colours: ['#4a5a3c', '#6f4d35', '#23252a'],
  },
  {
    ...usual,
    name: '苏俄三色',
    style: 'blotch',
    size: 1.4,
    share: 0.56,
    colours: ['#4f5b36', '#b39b6a', '#2b2d27'],
  },
  { ...usual, name: '沙漠双色', style: 'stripe', size: 1.6, colours: ['#c4ab7c', '#8f6d49'] },
  {
    ...usual,
    name: '冬季',
    style: 'blotch',
    size: 1.3,
    colours: ['#e4e7e4', '#98a19f', '#4c5548'],
  },
  {
    ...usual,
    name: '暗黄三色',
    style: 'stripe',
    size: 0.9,
    soft: 0.35,
    colours: ['#b79c62', '#6d3f2c', '#586238'],
  },
  {
    ...usual,
    name: '伏击斑点',
    style: 'spot',
    size: 0.5,
    soft: 0.1,
    colours: ['#b79c62', '#6d3f2c', '#586238'],
  },
  {
    ...usual,
    name: '林地数码',
    style: 'digital',
    size: 1.1,
    colours: ['#8d9a6b', '#4f6239', '#6b5a3e', '#23282a'],
  },
  {
    ...usual,
    name: '沙地数码',
    style: 'digital',
    size: 1.1,
    colours: ['#c9b48a', '#a08560', '#6f5d45'],
  },
  {
    ...usual,
    name: '绿色折线',
    style: 'splinter',
    size: 1.2,
    colours: ['#4d5f3a', '#2f3b2c', '#8a9468', '#1f2322'],
  },
  {
    ...usual,
    name: '城市灰',
    style: 'splinter',
    size: 1.1,
    colours: ['#8b9094', '#565c62', '#2a2d31'],
  },
];

export const isCamo = (base: Base): base is Camo => typeof base !== 'string';
export const sameBase = (a: Base, b: Base) =>
  a === b || (isCamo(a) && isCamo(b) && keyOf(a) === keyOf(b));
/** The same text for the same pattern, whatever the order in which its fields were written. */
const keyOf = ({ style, colours, size, share, soft, mirror, seed }: Camo) =>
  [style, colours.join(), size, share, soft, +mirror, seed].join(' ');

/** Reads a pattern from a file, whoever wrote it; undefined if it is none. */
export function readCamo(x: unknown): Camo | undefined {
  if (typeof x !== 'object' || !x) return;
  const { style, colours, size, share, soft, mirror, seed } = x as Record<string, unknown>,
    within = (n: unknown, least: number, most: number): n is number =>
      typeof n === 'number' && n >= least && n <= most;
  if (
    typeof style !== 'string' ||
    !Object.hasOwn(STYLES, style) ||
    !Array.isArray(colours) ||
    colours.length < 2 ||
    colours.length > MOST ||
    !colours.every((c) => typeof c === 'string' && /^#[\da-f]{6}$/i.test(c)) ||
    !within(size, SIZE.least, SIZE.most) ||
    !within(share, 0, 1) ||
    !within(soft, 0, 1) ||
    !within(seed, 0, SEEDS) ||
    !Number.isInteger(seed)
  )
    return;
  return { style: style as Style, colours, size, share, soft, mirror: !!mirror, seed };
}

/** The pattern as a colour for each place, in metres. Whole numbers are scattered, so that every computer gives the same. */
const PATTERN = `
uniform vec3 inks[${MOST}];
uniform int count, style;
uniform float size, share, softness;
uniform bool mirrored;
uniform uint seed;
/** The size of a texel on the vehicle, as a share of a patch: no edge is sharper. */
float grain;
uint scatter(ivec3 c, uint k) {
  uvec3 v = uvec3(c);
  uint n = v.x * 374761393u ^ v.y * 668265263u ^ v.z * 1274126177u ^ (seed * 2246822519u + k * 3266489917u);
  n = (n ^ (n >> 13)) * 1103515245u;
  n = (n ^ (n >> 16)) * 2654435769u;
  return n ^ (n >> 15);
}
float chance(ivec3 c, uint k) { return float(scatter(c, k) >> 8) / 16777215.; }
vec3 anyway(ivec3 c, uint k) {
  uint n = scatter(c, k);
  return vec3(n & 1023u, (n >> 10) & 1023u, (n >> 20) & 1023u) / 511.5 - 1.;
}
/** Waves around zero that are no larger than the cells of a grid. */
float ripple(vec3 p, uint k) {
  vec3 low = floor(p), f = p - low, u = f * f * f * (f * (f * 6. - 15.) + 10.);
  ivec3 c = ivec3(low);
  float sum = 0.;
  for (int i = 0; i < 8; i++) {
    ivec3 o = ivec3(i & 1, (i >> 1) & 1, i >> 2);
    vec3 far = f - vec3(o), near = mix(1. - u, u, vec3(o));
    sum += dot(anyway(c + o, k), far) * near.x * near.y * near.z;
  }
  return sum;
}
float field(vec3 p, uint k) {
  return ripple(p, k) + .5 * ripple(p * 2.03 + 3.1, k + 101u) + .2 * ripple(p * 4.1 + 7.7, k + 211u);
}
/** Above this a field is covered by the k-th colour: later ones lie over the others and take less. */
float level(int k) { return mix(.62, -.3, share) + .07 * float(k - 1) + .05 * float(count - 3); }
vec3 blotches(vec3 q, float warp) {
  q += warp * vec3(field(q * .9, 31u), field(q * .9 + 5.2, 37u), field(q * .9 + 9.1, 41u));
  vec3 colour = inks[0];
  for (int k = 1; k < count; k++) {
    float n = field(q * (1. + .1 * float(k)) + 17.3 * float(k), 50u * uint(k)),
      wide = max(grain * 1.3, softness * .3);
    colour = mix(colour, inks[k], smoothstep(level(k) - wide, level(k) + wide, n));
  }
  return colour;
}
vec3 squares(vec3 p) {
  float side = clamp(size * .1, .04, .2);
  ivec3 c = ivec3(floor(p / side));
  vec3 q = (vec3(c) + .5) * side / size, colour = inks[0];
  q += .3 * vec3(ripple(q * .9, 31u), ripple(q * .9 + 5.2, 37u), 0.);
  for (int k = 1; k < count; k++) {
    float n = field(q * (1. + .1 * float(k)) + 17.3 * float(k), 50u * uint(k)) + (chance(c, uint(k)) - .5) * .3;
    if (n > level(k)) colour = inks[k];
  }
  return colour;
}
vec3 shards(vec3 p) {
  vec3 q = p / size * 1.5;
  q = vec3(q.x + q.y * .55, q.y * 1.25 - q.x * .4, q.z + q.x * .25);
  ivec3 c = ivec3(floor(q));
  vec2 nearest = vec2(1e9);
  ivec3 one = c, two = c;
  for (int i = 0; i < 27; i++) {
    ivec3 o = c + ivec3(i % 3, (i / 3) % 3, i / 9) - 1;
    float far = distance(q, vec3(o) + .5 + .5 * anyway(o, 3u));
    if (far < nearest.x) { nearest = vec2(far, nearest.x); two = one; one = o; }
    else if (far < nearest.y) { nearest.y = far; two = o; }
  }
  ivec2 pick;
  for (int i = 0; i < 2; i++) {
    float n = chance(i == 0 ? one : two, 9u), rest = mix(.15, .92, share);
    pick[i] = n > rest ? 0 : 1 + min(count - 2, int(n / rest * float(count - 1)));
  }
  float apart = nearest.y - nearest.x, wide = max(grain * 1.8, softness * .3);
  return mix(inks[pick.y], inks[pick.x], clamp(.5 + .5 * apart / wide, 0., 1.));
}
vec3 spots(vec3 p) {
  vec3 colour = inks[0];
  for (int k = 1; k < count; k++) {
    vec3 q = p / size * 1.25 + 13.7 * float(k);
    q += .22 * vec3(ripple(q * 2.1, 61u), ripple(q * 2.1 + 4.4, 67u), ripple(q * 2.1 + 8.3, 71u));
    ivec3 c = ivec3(floor(q));
    float inside = -1e9;
    for (int i = 0; i < 27; i++) {
      ivec3 o = c + ivec3(i % 3, (i / 3) % 3, i / 9) - 1;
      uint n = 20u * uint(k);
      if (chance(o, n) > mix(.35, 1., share)) continue;
      float wide = mix(.22, .62, share) * (.55 + .75 * chance(o, n + 1u));
      inside = max(inside, wide - distance(q, vec3(o) + .5 + .32 * anyway(o, n + 2u)));
    }
    float wide = max(grain * .9, softness * .2);
    if (inside > -1e8) colour = mix(colour, inks[k], smoothstep(-wide, wide, inside));
  }
  return colour;
}
vec3 pattern(vec3 p, float texel) {
  grain = texel / size;
  if (mirrored) p.z = abs(p.z);
  vec3 colour;
  if (style == 1) colour = blotches(vec3(p.x + p.y * .3, p.y * .3, p.z * .3) / size * 1.3, .25);
  else if (style == 2) colour = squares(p);
  else if (style == 3) colour = shards(p);
  else if (style == 4) colour = spots(p);
  else colour = blotches(p / size, .4);
  return colour;
}`;
/** The numbers of the styles in there. */
const NUMBERS: Style[] = ['blotch', 'stripe', 'digital', 'splinter', 'spot'];
/** The side of a piece of the picture, and how many milliseconds of it are drawn at once. */
const PIECE = 1024,
  MOMENT = 24,
  /** So many faces are looked at between two answers to the page. */
  AT_ONCE = 8000;
/** What the material of a sample draws: a flat piece of the pattern, so many metres wide. */
const SAMPLE = 3;
/**
 * So many times as much of the camouflage as usual for its size. Now and then a part was given other coordinates, like a
 * machine gun each of whose faces takes all of it; that would lie over everything else.
 */
const STRETCHED = 3;
/** From this share of the sides on both are said to be on one spot. */
const TWINS = 0.08,
  /** So many metres from the middle a side begins, and so fine are the spots. */
  AWAY = 0.3,
  SPOTS = 2048;

export type Picture = { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> };
/** Two texels around each face get its colour: filtering reads beyond the edges. */
export function widenEdges({ data, width }: Picture) {
  const texels = new Uint32Array(data.buffer, data.byteOffset, width * width);
  for (let round = 0; round < 2; round++) {
    const found: number[] = [];
    for (let i = 0; i < texels.length; i++) {
      if (texels[i]) continue;
      const x = i % width,
        // The texture goes on at its other side.
        beside =
          texels[x ? i - 1 : i + width - 1] ||
          texels[x < width - 1 ? i + 1 : i + 1 - width] ||
          texels[i < width ? i + texels.length - width : i - width] ||
          texels[i + width < texels.length ? i + width : x];
      if (beside) found.push(i, beside);
    }
    for (let k = 0; k < found.length; k += 2) texels[found[k]] = found[k + 1];
  }
}
/**
 * Gives all other texels without a face the colour of something near them: the small copies of the texture that the game makes
 * read far beyond the edges.
 */
export function fillGaps({ data, width }: Picture) {
  const levels = [new Uint32Array(data.buffer, data.byteOffset, width * width)];
  for (let side = width / 2; side >= 1; side /= 2) {
    const fine = levels.at(-1)!,
      coarse = new Uint32Array(side * side);
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        const i = y * 2 * side * 2 + x * 2;
        coarse[y * side + x] =
          fine[i] || fine[i + 1] || fine[i + side * 2] || fine[i + side * 2 + 1];
      }
    levels.push(coarse);
  }
  for (let k = levels.length - 2; k >= 0; k--) {
    const fine = levels[k],
      coarse = levels[k + 1],
      side = Math.sqrt(fine.length);
    for (let i = 0; i < fine.length; i++)
      if (!fine[i]) fine[i] = coarse[(Math.floor(i / side) >> 1) * (side / 2) + ((i % side) >> 1)];
  }
}

/**
 * `meshes`: all that takes the camouflage through its second texture coordinates. `middle`: whence those were laid. `seen`: how
 * well each face shows from outside (seen.ts). `step` waits for the page.
 */
export async function camoMaker(
  renderer: T.WebGLRenderer,
  meshes: T.Mesh[],
  middle: T.Vector3,
  seen: Map<T.Mesh, Uint8Array>,
  step: () => Promise<unknown>,
) {
  const scene = new T.Scene(),
    camera = new T.Camera(),
    box = new T.Box3(),
    uniforms = {
      inks: { value: Array.from({ length: MOST }, () => new T.Vector3()) },
      count: { value: 2 },
      style: { value: 0 },
      size: { value: 1 },
      share: { value: 0.5 },
      softness: { value: 0 },
      mirrored: { value: false },
      seed: { value: 0 },
      /** Where on the vehicle each texel of a piece lies, and its size there; or a flat piece so many metres wide. */
      places: { value: null as T.Texture | null },
      sample_: { value: 0 },
    },
    whence = {
      /** The piece that is drawn: its corner and the share of a side that it has. */
      field: { value: new T.Vector3(0, 0, 1) },
      middle: { value: middle },
      reach: { value: 1 },
    },
    materials = new Map<string, T.ShaderMaterial>(),
    at = new T.Vector2();
  /** For the faces with one texture that lie in a certain repeat of the camouflage. */
  function materialOf(map: T.Texture, x: number, y: number, rank: number) {
    const name = [map.uuid, x, y, rank].join();
    let ready = materials.get(name);
    if (!ready) {
      ready = new T.ShaderMaterial({
        side: T.DoubleSide,
        blending: T.NoBlending,
        uniforms: {
          ...whence,
          place: { value: map.matrix },
          mask: { value: map },
          turn: { value: new T.Vector2(x, y) },
          rank: { value: rank },
        },
        vertexShader: `
          attribute vec2 uv1;
          varying vec2 own;
          uniform mat3 place;
          uniform vec2 turn;
          uniform vec3 field;
          varying vec3 at;
          void main() {
            at = (modelMatrix * vec4(position, 1.)).xyz;
            own = (place * vec3(uv, 1.)).xy;
            vec2 b = (place * vec3(uv1, 1.)).xy - turn;
            gl_Position = vec4((b - field.xy) / field.z * 2. - 1., 0., 1.);
          }`,
        fragmentShader: `
          varying vec3 at;
          varying vec2 own;
          uniform sampler2D mask;
          uniform vec3 middle;
          uniform float rank, reach;
          void main() {
            // Tracks and rubber take none of it (exteriorModel.ts), and leave the spot to what does.
            if ((texture2D(mask, own).a * 255. - 128.) / 127. * 255. < ${BARE}.) discard;
            // Of what lies on one spot what shows best is first, then the outermost.
            gl_FragDepth = (rank + 1. - .98 * distance(at, middle) / reach) / 4.;
            gl_FragColor = vec4(at, max(length(dFdx(at)), length(dFdy(at))));
          }`,
      });
      materials.set(name, ready);
    }
    return ready;
  }
  const corner = [0, 1, 2].map(() => new T.Vector3()),
    low = new T.Vector2(),
    high = new T.Vector2(),
    laid = new Map<T.Mesh, { ratios: Float32Array; fields: Int16Array }>(),
    /** The square metres of all faces, by how much of the camouflage they take: in steps of a tenth. */
    usual = new Float64Array(200),
    /** The middles of the faces on each spot of the camouflage, away from the vehicle's own middle. */
    spots = new Map<number, T.Vector3[]>(),
    centre = new T.Vector3();
  /** The square metres of both sides, and those with a spot that the same place on the other side has, too. */
  let sides = 0,
    shared = 0;
  const cornersOf = ({ index }: T.BufferGeometry, i: number) =>
    [0, 1, 2].map((k) => (index ? index.getX(i * 3 + k) : i * 3 + k));
  for (const mesh of meshes) {
    const map = (mesh.material as T.MeshStandardMaterial).map!,
      { uv1, position } = mesh.geometry.attributes,
      count = Math.floor((mesh.geometry.index?.count ?? uv1.count) / 3),
      /** The share of the camouflage that a face takes for each metre. */
      ratios = new Float32Array(count),
      /** The repeats of the camouflage that each face lies in: some lie far beyond the first one. */
      fields = new Int16Array(count * 4);
    box.expandByObject(mesh);
    map.updateMatrix();
    for (let i = 0; i < count; i++) {
      if (i % AT_ONCE === 0) await step();
      low.set(Infinity, Infinity);
      high.set(-Infinity, -Infinity);
      cornersOf(mesh.geometry, i).forEach((n, k) => {
        at.fromBufferAttribute(uv1 as T.BufferAttribute, n).applyMatrix3(map.matrix);
        low.min(at);
        high.max(at);
        corner[k].fromBufferAttribute(position, n).applyMatrix4(mesh.matrixWorld);
      });
      const metres = Math.max(...corner.map((place, k) => place.distanceTo(corner[(k + 1) % 3]))),
        first = [low.x, low.y].map((n) => Math.floor(n + 1e-4));
      ratios[i] = high.distanceTo(low) / Math.max(metres, 0.01);
      const slot = Math.round(100 + 10 * Math.log(ratios[i] || 1e-4));
      usual[T.MathUtils.clamp(slot, 0, usual.length - 1)] += metres * metres;
      centre.copy(corner[0]).add(corner[1]).add(corner[2]).divideScalar(3);
      if (Math.abs(centre.z) > AWAY) {
        const [u, v] = [low.x + high.x, low.y + high.y].map((n) =>
            Math.floor((n / 2 - Math.floor(n / 2)) * SPOTS),
          ),
          own = spots.get(v * SPOTS + u) ?? [],
          area = new T.Triangle(...(corner as [T.Vector3, T.Vector3, T.Vector3])).getArea();
        sides += area;
        centre.z *= -1;
        if (own.some((one) => one.distanceTo(centre) < 0.1)) shared += 2 * area;
        centre.z *= -1;
        if (own.length < 12) own.push(centre.clone());
        spots.set(v * SPOTS + u, own);
      }
      fields.set(first, i * 4);
      fields.set(
        [high.x, high.y].map((n, k) =>
          T.MathUtils.clamp(Math.ceil(n - 1e-4) - 1, first[k], first[k] + 2),
        ),
        i * 4 + 2,
      );
    }
    laid.set(mesh, { ratios, fields });
  }
  spots.clear();
  /** Some vehicles have both sides on one spot: only a pattern that is the same on both fits them. */
  const twins = shared > sides * TWINS;
  let half = usual.reduce((sum, area) => sum + area, 0) / 2;
  const most = STRETCHED * Math.exp((usual.findIndex((area) => (half -= area) <= 0) - 100) / 10);
  for (const [mesh, { ratios, fields }] of laid) {
    const map = (mesh.material as T.MeshStandardMaterial).map!,
      { uv, uv1, position } = mesh.geometry.attributes,
      shows = seen.get(mesh),
      // The rest of such a part does not lie well either.
      careless = ratios.reduce((sum, ratio) => sum + +(ratio > most), 0) > ratios.length / 5,
      repeats = new Map<string, { x: number; y: number; rank: number; faces: number[] }>();
    for (let i = 0; i < ratios.length; i++) {
      if (i % AT_ONCE === 0) await step();
      const rank = careless || ratios[i] > most ? 3 : 2 - (shows?.[i] ?? 0),
        [left, lower, right, upper] = fields.subarray(i * 4, i * 4 + 4);
      for (let x = left; x <= right; x++)
        for (let y = lower; y <= upper; y++) {
          const name = [x, y, rank].join();
          let own = repeats.get(name);
          if (!own) repeats.set(name, (own = { x, y, rank, faces: [] }));
          own.faces.push(...cornersOf(mesh.geometry, i));
        }
    }
    for (const { x, y, rank, faces } of repeats.values()) {
      // Its corners stay on the graphics card once.
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', position);
      geometry.setAttribute('uv', uv);
      geometry.setAttribute('uv1', uv1);
      geometry.setIndex(faces);
      const copy = new T.Mesh(geometry, materialOf(map, x, y, rank));
      copy.matrixAutoUpdate = false;
      copy.matrix.copy(mesh.matrixWorld);
      copy.frustumCulled = false;
      scene.add(copy);
    }
  }
  whence.reach.value = box.getSize(new T.Vector3()).length() + box.distanceToPoint(middle);
  const sheet = new T.Scene(),
    plane = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        blending: T.NoBlending,
        depthTest: false,
        depthWrite: false,
        uniforms,
        vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `
          uniform sampler2D places;
          uniform float sample_;
          ${PATTERN}
          void main() {
            vec4 at = sample_ > 0.
              ? vec4((gl_FragCoord.xy * sample_ - .5) * ${SAMPLE}., 0., ${SAMPLE}. * sample_)
              : texelFetch(places, ivec2(gl_FragCoord.xy), 0);
            gl_FragColor = at.w > 0. ? vec4(pattern(at.xyz, at.w), 1.) : vec4(0.);
          }`,
      }),
    );
  plane.frustumCulled = false;
  sheet.add(plane);
  const near = { minFilter: T.NearestFilter, magFilter: T.NearestFilter } as const,
    targets = new Map<number, { places: T.WebGLRenderTarget; colours: T.WebGLRenderTarget }>();
  function targetsOf(side: number) {
    let own = targets.get(side);
    if (!own)
      targets.set(
        side,
        (own = {
          places: new T.WebGLRenderTarget(side, side, {
            ...near,
            type: renderer.extensions.has('EXT_color_buffer_float') ? T.FloatType : T.HalfFloatType,
          }),
          colours: new T.WebGLRenderTarget(side, side, { ...near, depthBuffer: false }),
        }),
      );
    return own;
  }
  /** Leaves the renderer as it was. */
  function aside(target: T.WebGLRenderTarget, draw: () => void) {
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
  /** The piece of the picture whose places are there, if any. */
  let located = -1;
  /** Finds out where the texels of a piece lie. */
  function locate(side: number, x = 0, y = 0, share = 1) {
    located = -1;
    whence.field.value.set(x, y, share);
    aside(targetsOf(side).places, () => renderer.render(scene, camera));
  }
  /** The colours of some rows of that piece, or of a sample. */
  function colour(camo: Camo, side: number, from = 0, rows = side, sample = false) {
    const { places, colours } = targetsOf(side),
      bytes = new Uint8Array(side * rows * 4);
    camo.colours.forEach((hex, k) =>
      uniforms.inks.value[k].fromArray(
        [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255),
      ),
    );
    uniforms.count.value = camo.colours.length;
    uniforms.style.value = NUMBERS.indexOf(camo.style);
    uniforms.size.value = camo.size;
    uniforms.share.value = camo.share;
    uniforms.softness.value = camo.soft;
    uniforms.mirrored.value = camo.mirror || twins;
    uniforms.seed.value = camo.seed;
    uniforms.places.value = sample ? null : places.texture;
    uniforms.sample_.value = sample ? 1 / side : 0;
    colours.scissorTest = true;
    colours.scissor.set(0, from, side, rows);
    aside(colours, () => {
      renderer.render(sheet, camera);
      renderer.readRenderTargetPixels(colours, 0, from, side, rows, bytes);
    });
    return bytes;
  }
  return {
    twins,
    /** Has everything ready for the first picture, without holding up the page where the browser can. */
    warm: () => Promise.all([sheet, scene].map((own) => renderer.compileAsync(own, camera))),
    /** What the pattern looks like, `side` pixels wide. */
    sample: (camo: Camo, side: number) =>
      new Uint8ClampedArray(colour(camo, side, 0, side, true).buffer),
    /** A coarse picture at once, for something that still moves. */
    sketch(camo: Camo, width: number): Picture {
      locate(width);
      const data = new Uint8ClampedArray(colour(camo, width).buffer),
        picture = { width, height: width, data };
      widenEdges(picture);
      fillGaps(picture);
      return picture;
    },
    /**
     * The picture itself, a few rows at a time. `step` waits for the page between them, and says whether the picture is still
     * wanted.
     */
    async make(
      camo: Camo,
      width: number,
      step: () => Promise<boolean>,
    ): Promise<Picture | undefined> {
      const side = Math.min(PIECE, width),
        count = width / side,
        texels = new Uint32Array(width * width);
      let rows = 32;
      for (let n = 0; n < count * count; n++) {
        const x = n % count,
          y = Math.floor(n / count);
        for (let from = 0; from < side;) {
          if (!(await step())) return;
          const start = performance.now(),
            some = Math.min(rows, side - from);
          // Something else may have been drawn there meanwhile.
          if (!from || located !== n) locate(side, x / count, y / count, 1 / count);
          located = n;
          const drawn = new Uint32Array(colour(camo, side, from, some).buffer);
          for (let row = 0; row < some; row++)
            texels.set(
              drawn.subarray(row * side, (row + 1) * side),
              (y * side + from + row) * width + x * side,
            );
          from += some;
          const time = performance.now() - start;
          rows = T.MathUtils.clamp(
            Math.round((rows * MOMENT) / Math.max(time, 1)),
            Math.ceil(rows / 2),
            Math.min(side, rows * 2),
          );
        }
      }
      const picture = { width, height: width, data: new Uint8ClampedArray(texels.buffer) };
      if (!(await step())) return;
      widenEdges(picture);
      if (!(await step())) return;
      fillGaps(picture);
      return picture;
    },
  };
}
export type CamoMaker = Awaited<ReturnType<typeof camoMaker>>;
