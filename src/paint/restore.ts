import * as T from 'three';
import { retire } from './retire';
import { USED } from './coverage';
import { refitMask } from './armor';
import { ALIKE, LAY, type Below } from './sheer';
import { STRANGE, type Frame } from './whole';

/** The side of the squares, in texels, by which faces are left out that no paint comes near to. */
const CELL = 8;
/** The standard camouflage below the paint, and the shade at which a part's own texture leaves it unchanged. */
export type Look = {
  tile: T.Texture;
  neutral: T.Color;
  /** How the tile lies on the second coordinates: twice each way about their middle, or once (camo.ts). */
  lay: T.Vector2;
};
/** The paint on the layer over the whole vehicle, by hand and in pictures, and whom it is meant for (whole.ts). */
export type Paint = {
  /** The layer as the skin has it, where places that share a spot of it show the same. */
  baked: T.Texture;
  ink: T.Texture;
  inkOwner: T.Texture;
  decals: T.Texture | null;
  decalOwner: T.Texture;
  frame: Frame;
  /** Some of the paint is sheer (sheer.ts). */
  sheer: boolean;
};

/**
 * The layer over the whole vehicle has one spot for things that stand behind each other, such as the side of the hull and
 * the foot of the turret. Where a place would show paint that is meant for another one, or miss its own, what it should
 * look like is written into its part's texture, which the game lays over the layer. This is made once for a part, and tells
 * for one baked layer after the other what to write.
 */
export function partLooks(
  renderer: T.WebGLRenderer,
  /**
   * `wide`: painted on the layer over the whole vehicle. None of its paint is meant for the others. `seen`: how well
   * its faces show (seen.ts); the better ones decide where they share a texel.
   * `inside`: an interior, whose camouflage no skin replaces; it only counts for what lies below.
   */
  meshes: { mesh: T.Mesh; look: Look; wide: boolean; inside?: boolean; seen?: Uint8Array }[],
  size: number,
  marks: Uint8Array,
  /** `most`: a baked layer with all the paint that any later one has. */
  paint: Omit<Paint, 'baked'> & { most: T.Texture },
  // The maximum over all faces (ask 4, AlwaysDepth) ignores their depth ranking.
  // Only reuse it within the same bake, before adding any direct part paint.
  possible?: Uint8Array,
) {
  const target = new T.WebGLRenderTarget(size, size),
    camera = new T.Camera(),
    scene = new T.Scene(),
    baked: { value: T.Texture } = { value: paint.most },
    /** Marks the texels that may ever need something; nothing else is worked out once that is known. */
    needy: { value: T.DataTexture | null } = { value: null },
    limited = { value: false },
    /**
     * 0: the look of the places in need, 1: whether paint is wanted, 2: the look of all places, 3: with bare ones too, 4:
     * whether there may be need, 5: nothing, only where faces lie.
     */
    ask = { value: 0 };
  const trash: { dispose(): void }[] = [target],
    worn: T.ShaderMaterial[] = [];
  const pieces = meshes.map(({ mesh, look, wide, inside, seen }) => {
    const map = (mesh.material as T.MeshStandardMaterial).map!;
    const edit = !!mesh.geometry.attributes.editUV;
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      blending: T.NoBlending,
      uniforms: {
        map: { value: map },
        place: { value: map.matrix },
        world: { value: mesh.matrixWorld },
        tile: { value: look.tile },
        lie: { value: look.lay },
        neutral: { value: look.neutral },
        ink: { value: paint.ink },
        baked,
        needy,
        limited,
        inkOwner: { value: paint.inkOwner },
        decals: { value: paint.decals },
        decalOwner: { value: paint.decalOwner },
        middle: { value: paint.frame.middle },
        steps: { value: paint.frame.steps },
        refits: { value: refitMask(mesh) },
        ask,
        sheer: { value: paint.sheer },
      },
      vertexShader: `
        ${edit ? 'attribute vec2 editUV;' : ''}
        attribute vec2 uv1;
        uniform mat3 place;
        uniform mat4 world;
        attribute vec3 shift;
        varying vec2 a, b, work;
        varying vec3 at;
        void main() {
          a = (place * vec3(uv, 1.)).xy;
          b = (place * vec3(uv1, 1.)).xy;
          work = ${edit ? 'editUV' : 'b'};
          at = (world * vec4(position, 1.)).xyz;
          gl_Position = vec4((a - shift.xy) * 2. - 1., shift.z, 1.);
        }`,
      fragmentShader: `
        uniform sampler2D map, tile, ink, inkOwner, decals, decalOwner, baked, needy;
        uniform vec2 lie;
        uniform bool limited;
        uniform vec3 neutral, middle, steps;
        uniform float refits;
        uniform int ask;
        varying vec2 a, b, work;
        varying vec3 at;
        ${STRANGE}
        ${LAY}
        vec3 usual;
        /** The camouflage with the paint that is meant for this place; the alpha tells how much paint. */
        vec4 wanted(vec2 spot) {
          vec4 mine = vec4(usual, 0.);
          ${
            wide
              ? `
          vec4 stroke = texture2D(ink, spot), picture = texture2D(decals, spot);
          if (stroke.a > .004 && !strange(inkOwner, spot, at, middle, steps, refits))
            mine = vec4(lay(mine.rgb, stroke.rgb, stroke.a), stroke.a);
          if (picture.a > .004 && !strange(decalOwner, spot, at, middle, steps, refits))
            mine = vec4(
              lay(mine.rgb, sRGBTransferEOTF(vec4(picture.rgb / picture.a, 1.)).rgb, picture.a),
              max(mine.a, picture.a));`
              : ''
          }
          return mine;
        }
        void main() {
          if (limited && texelFetch(needy, ivec2(gl_FragCoord.xy), 0).r < .5) discard;
          vec4 own = texture2D(map, a);
          float takes = clamp((own.a * 255. - 128.) / 127., 0., 1.);
          if (takes < .02 && ask != 3) discard;
          if (ask == 5) {
            gl_FragColor = vec4(0.);
            return;
          }
          usual = texture2D(tile, b * lie.x + lie.y).rgb;
          vec4 here = wanted(work);
          if (ask == 1) {
            gl_FragColor = vec4(float(here.a > .01), 0., 0., 1.);
            return;
          }
          if (ask == 4) {
            vec2 right = dFdx(b), up = dFdy(b);
            float some = here.a;
            for (int k = 0; k < 9; k++)
              some = max(some, texture2D(baked, b + right * (float(k % 3) - 1.) + up * (float(k / 3) - 1.)).a);
            gl_FragColor = vec4(float(some > .002));
            return;
          }
          if (ask == 0) {
            // One texel of this texture around the place, too: filtering would let the edge of the paint through.
            vec2 right = dFdx(b), up = dFdy(b), editRight = dFdx(work), editUp = dFdy(work);
            bool need = false;
            for (int k = 0; k < 9; k++) {
              vec2 by = vec2(float(k % 3) - 1., float(k / 3) - 1.);
              vec4 mine = wanted(work + editRight * by.x + editUp * by.y),
                game = texture2D(baked, b + right * by.x + up * by.y);
              vec3 apart = abs(sqrt(mine.rgb) - sqrt(lay(usual, game.rgb, game.a)));
              need = need || (mine.a == 0. && game.a > .004) ||
                max(apart.r, max(apart.g, apart.b)) * takes > (k == 4 ? .1 : .3) * (sheer ? .6 : 1.);
            }
            if (!need) discard;
          }
          vec3 colour = clamp(own.rgb * mix(vec3(1.), here.rgb / neutral, takes), 0., 1.);
          gl_FragColor = vec4(mix(colour * 12.92, 1.055 * pow(colour, vec3(1. / 2.4)) - .055, step(.0031308, colour)), 1.);
        }`,
    });
    worn.push(material);
    const piece = new T.Mesh(spreadOut(mesh.geometry, map.matrix, seen), material);
    trash.push(piece.geometry);
    piece.frustumCulled = false;
    return { piece, inside };
  });
  /** All faces on the texture, those that show best nearest to the eye. */
  function lay(bare: boolean, set: (material: T.ShaderMaterial) => void) {
    const some = pieces.filter(({ inside }) => bare || !inside);
    for (const { piece } of some) {
      set(piece.material);
      scene.add(piece);
    }
    // One after the other, as they come: the last one of those that show alike has a texel.
    renderer.render(scene, camera);
    scene.clear();
  }
  /** Clearing obeys what the last material was not allowed to write. */
  function open() {
    renderer.state.buffers.color.setMask(true);
    renderer.state.buffers.depth.setMask(true);
  }
  /** Notes for each texel how well the best of its faces shows: only faces like that have a say in it. */
  function cover(bare: boolean) {
    ask.value = bare ? 3 : 5;
    open();
    renderer.clear();
    lay(bare, (material) => {
      material.blending = T.NoBlending;
      material.depthFunc = T.LessDepth;
      material.depthWrite = true;
      material.colorWrite = false;
    });
  }
  /** Everything that shows a texel, one over the other or the least or most of all. */
  function draw(what: number, equation?: T.BlendingEquation) {
    ask.value = what;
    const data = new Uint8Array(size * size * 4),
      least = equation === T.MinEquation;
    renderer.setClearColor(least ? 0xffffff : 0, +least);
    open();
    renderer.clear(true, false, false);
    lay(what === 3, (material) => {
      material.blending = equation === undefined ? T.NoBlending : T.CustomBlending;
      if (equation !== undefined) material.blendEquation = equation;
      material.blendSrc = material.blendDst = T.OneFactor;
      // Whether there may be need is asked of all faces.
      material.depthFunc = what === 4 ? T.AlwaysDepth : T.EqualDepth;
      material.depthWrite = false;
      material.colorWrite = true;
    });
    renderer.setClearColor(0, 0);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, data);
    return data;
  }
  const some = (data: Uint8Array) => new Uint32Array(data.buffer).some(Boolean);
  let needs: Uint8Array | undefined;
  /** The texels that may ever need a look of their own, whichever of their faces asks for it. */
  function maybe() {
    if (needs) return needs;
    if (possible) needs = possible;
    else {
      baked.value = paint.most;
      const found = draw(4, T.MaxEquation);
      needs = new Uint8Array(size * size);
      for (let i = 0; i < needs.length; i++) needs[i] = found[i * 4 + 3];
    }
    needy.value = new T.DataTexture(needs, size, size, T.RedFormat);
    needy.value.needsUpdate = true;
    trash.push(needy.value);
    // From now on only the faces with such texels are drawn. Without a graphics card each of the others costs as much.
    const across = Math.ceil(size / CELL),
      cells = new Uint8Array(across * across);
    for (let i = 0; i < needs.length; i++)
      if (needs[i]) cells[Math.floor(i / size / CELL) * across + Math.floor((i % size) / CELL)] = 1;
    for (const { piece } of pieces) {
      const { uv, shift } = piece.geometry.attributes,
        { matrix } = piece.material.uniforms.map.value as T.Texture,
        corners: number[] = [],
        v = new T.Vector2();
      for (let i = 0; i < uv.count; i += 3) {
        let left = 1,
          right = 0,
          low = 1,
          top = 0;
        for (let k = i; k < i + 3; k++) {
          v.set(uv.getX(k), uv.getY(k)).applyMatrix3(matrix);
          left = Math.min(left, v.x - shift.getX(k));
          right = Math.max(right, v.x - shift.getX(k));
          low = Math.min(low, v.y - shift.getY(k));
          top = Math.max(top, v.y - shift.getY(k));
        }
        const cell = (x: number) =>
          Math.min(across - 1, Math.max(0, Math.floor((x * size) / CELL)));
        let meets = false;
        for (let y = cell(low); !meets && y <= cell(top); y++)
          for (let x = cell(left); !meets && x <= cell(right); x++)
            meets = cells[y * across + x] !== 0;
        if (meets) corners.push(i, i + 1, i + 2);
      }
      few.set(piece, new T.BufferAttribute(Uint32Array.from(corners), 1));
    }
    return needs;
  }
  /** All faces, or only those with texels that may need something. */
  function choose(all: boolean) {
    for (const { piece } of pieces) piece.geometry.index = all ? null : few.get(piece)!;
    limited.value = !all;
  }
  const few = new Map<T.Mesh, T.BufferAttribute>();
  /** Draws here and leaves the renderer as it was. */
  function aside<V>(work: () => V) {
    const old = renderer.getRenderTarget(),
      auto = renderer.autoClear,
      clear = renderer.getClearColor(new T.Color()),
      alpha = renderer.getClearAlpha();
    try {
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0, 0);
      return work();
    } finally {
      renderer.setRenderTarget(old);
      renderer.autoClear = auto;
      renderer.setClearColor(clear, alpha);
      open();
    }
  }
  /** Whether the target knows which faces have a say, and what does not change with the baked layer. */
  let covered = false,
    receivers: Uint8Array | undefined,
    range: [low: Uint8Array, high: Uint8Array] | undefined;
  return {
    maybe: () => aside(maybe),
    /** The look of all places below the paint of this part (sheer.ts). */
    below: () =>
      aside((): Below => {
        covered = false;
        choose(true);
        cover(true);
        const low = draw(3, T.MinEquation),
          high = draw(3, T.MaxEquation);
        // The clear colour has full alpha in the first, none in the second.
        for (let i = 3; i < high.length; i += 4) if (!high[i]) low.fill(0, i - 3, i + 1);
        return { low, high };
      }),
    /**
     * What to write for a baked layer, as straight sRGB with full or no alpha: none where the same texture shows at a place
     * that wants another look.
     */
    look(layer: T.Texture): Uint8Array | undefined {
      const look = aside(() => {
        if (!covered) {
          maybe();
          choose(false);
          cover(false);
          covered = true;
        }
        baked.value = layer;
        const found = draw(0);
        if (!some(found)) return;
        receivers ??= draw(1, T.MaxEquation);
        let wanted = !!range;
        for (let i = 0; !wanted && i < found.length; i += 4)
          wanted = receivers[i] !== 0 && found[i + 3] !== 0;
        // Whether they differ matters only where one of them wants paint.
        if (wanted) range ??= [draw(2, T.MinEquation), draw(2, T.MaxEquation)];
        resolveConflicts(found, receivers, range);
        return some(found) ? found : undefined;
      });
      if (!look) return;
      // Into the unused texels beside it, for filtering.
      const edge: number[] = [],
        texels = new Uint32Array(look.buffer),
        all = size * size;
      for (let i = 0; i < all; i++) {
        if (!texels[i]) continue;
        const x = i % size,
          left = x ? i - 1 : i + size - 1,
          right = x === size - 1 ? i - size + 1 : i + 1,
          low = i < size ? i + all - size : i - size,
          high = i >= all - size ? i - all + size : i + size;
        if (!texels[left] && !(marks[left] & USED)) edge.push(left, i);
        if (!texels[right] && !(marks[right] & USED)) edge.push(right, i);
        if (!texels[low] && !(marks[low] & USED)) edge.push(low, i);
        if (!texels[high] && !(marks[high] & USED)) edge.push(high, i);
      }
      for (let k = 0; k < edge.length; k += 2) texels[edge[k]] = texels[edge[k + 1]];
      return look;
    },
    dispose() {
      for (const thing of trash) thing.dispose();
      worn.forEach(retire);
    },
  };
}

/**
 * Gives up what would paint over a place that wants paint, unless all places with this texel want the same.
 * `receivers`: red where paint is wanted. `range`: the darkest and the brightest look.
 */
export function resolveConflicts(
  look: Uint8Array,
  receivers: Uint8Array,
  range?: [low: Uint8Array, high: Uint8Array],
) {
  for (let i = 0; i < look.length; i += 4) {
    if (!look[i + 3] || !receivers[i]) continue;
    if (
      range &&
      range[1][i] - range[0][i] <= ALIKE &&
      range[1][i + 1] - range[0][i + 1] <= ALIKE &&
      range[1][i + 2] - range[0][i + 2] <= ALIKE
    )
      continue;
    look.fill(0, i, i + 4);
  }
}

/**
 * The faces of a mesh, each in every repeat of the texture that it reaches into: "shift" takes it from there into the first
 * one. Its third number is the depth, nearest for the faces that show best (`seen`).
 */
function spreadOut(geometry: T.BufferGeometry, matrix: T.Matrix3, seen?: Uint8Array) {
  const { index, attributes } = geometry,
    count = (index?.count ?? attributes.position.count) / 3,
    corners: number[] = [],
    shifts: number[] = [],
    at = [new T.Vector2(), new T.Vector2(), new T.Vector2()];
  for (let i = 0; i < count; i++) {
    const own = [0, 1, 2].map((k) => (index ? index.getX(i * 3 + k) : i * 3 + k));
    at.forEach((v, k) =>
      v.set(attributes.uv.getX(own[k]), attributes.uv.getY(own[k])).applyMatrix3(matrix),
    );
    const left = Math.floor(Math.min(at[0].x, at[1].x, at[2].x)),
      low = Math.floor(Math.min(at[0].y, at[1].y, at[2].y)),
      right = Math.min(left + 2, Math.floor(Math.max(at[0].x, at[1].x, at[2].x))),
      top = Math.min(low + 2, Math.floor(Math.max(at[0].y, at[1].y, at[2].y))),
      depth = [0.9, 0.5, 0][seen ? seen[i] : 2];
    for (let x = left; x <= right; x++)
      for (let y = low; y <= top; y++) {
        corners.push(...own);
        for (let k = 0; k < 3; k++) shifts.push(x, y, depth);
      }
  }
  const all = new T.BufferGeometry();
  for (const [name, size] of [
    ['position', 3],
    ['uv', 2],
    ['uv1', 2],
    ['editUV', 2],
  ] as const) {
    const from = attributes[name];
    if (!from) continue;
    const values = new Float32Array(corners.length * size);
    corners.forEach((corner, n) => {
      for (let k = 0; k < size; k++) values[n * size + k] = from.getComponent(corner, k);
    });
    all.setAttribute(name, new T.BufferAttribute(values, size));
  }
  all.setAttribute('shift', new T.BufferAttribute(Float32Array.from(shifts), 3));
  return all;
}
