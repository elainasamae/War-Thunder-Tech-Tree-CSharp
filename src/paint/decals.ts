import * as T from 'three';
import type { Part } from './skin';
import type { Layer, Surface } from './brush';
import type { Lettering } from './lettering';
import type { SurfaceState } from './armor';
import { fitWidth, type Pair } from './pairing';
import { coverageTexture } from './coverage';
import { cutOff, dotsOf, even, roomsFor, type Dot, type Ground } from './fit';
import { isSheer } from './sheer';
import { STRANGE, WHOLE, type Frame } from './whole';
import { layOut, Patch, reachOf, sideGround, type Finding, type Rule } from './region';
import { SQUARE } from './brush';
import { cut } from './sight';
import { joined } from './sheets';
import { overlayIntent } from './preflight';

export type Placement = {
  part: Part;
  center: T.Vector3;
  normal: T.Vector3;
  right: T.Vector3;
  surface: SurfaceState;
  group?: number;
};
export type Decal = {
  id: number;
  name: string;
  image: T.CanvasTexture;
  angle: number;
  width: number;
  /** How much of it covers what lies below, 0 … 1; all if left out. */
  opacity?: number;
  placement?: Placement;
  pair?: Pair;
  protected?: boolean;
  /** Drawn into the parts' own textures, so that it shows on all fittings of the same kind. */
  linked?: boolean;
  /** Lies on this part (parts.ts) alone. */
  only?: number;
  /** On the other side as in a mirror, so that a picture with a direction points the same way along the vehicle. */
  mirror?: boolean;
  /** Lies over small repeated fittings as well, although the same ones elsewhere then take colour too. */
  cover?: boolean;
  lettering?: Lettering;
};

/** Where a decal lies: nowhere yet, on one place, or on both sides. */
const places = (d: Decal) =>
  !d.placement ? [] : d.pair ? [d.placement, d.pair.opposite] : [d.placement];

/** A decal at one of its places: the surface it lies on, ready to be drawn into the textures there. */
type Print = {
  placement: Placement;
  region: T.DataTexture;
  patches: Map<Part, T.Mesh>;
  /** Along the picture's sides, divided by their lengths. */
  axisX: T.Vector3;
  axisY: T.Vector3;
  size: number;
  /** From the least to the greatest height that it reaches, in metres before its place. */
  heights: [number, number];
  /** The squares of each texture that it may colour, once somebody asked for them. */
  squares: Map<Part, Set<number>>;
  finding: Finding;
  /** The cells of the picture that take colour. */
  ground: Ground;
  /** The picture lies there with its left and right exchanged. */
  flipped: boolean;
  /** Coverage is constant over the lifetime of this projection. */
  missing?: number;
};

/**
 * The average of a layer around a point of the screen. Far away one point covers many texels, and fine lines would turn
 * into moiré. Smaller copies of the layer would mix the pieces that lie beside each other in it.
 */
export const SPREAD = `
vec4 spread(sampler2D layer, vec2 at) {
  float size = float(textureSize(layer, 0).x);
  if (size < 2.) return vec4(0.);
  vec2 right = dFdx(at), up = dFdy(at);
  // Three quarters of the way to the next points: less gives moiré, more a blur.
  vec2 count = clamp(ceil(vec2(length(right), length(up)) * size), 1., 5.);
  vec4 sum = vec4(0.);
  float all = 0.;
  for (float y = .5; y < count.y; y++)
    for (float x = .5; x < count.x; x++) {
      vec2 by = vec2(x, y) / count * 2. - 1.;
      float share = (1. - abs(by.x)) * (1. - abs(by.y));
      sum += textureLod(layer, at + (right * by.x + up * by.y) * .75, 0.) * share;
      all += share;
    }
  return sum / all;
}`;

export function decalProjector(
  renderer: T.WebGLRenderer,
  surfaceOf: (d: Decal) => Surface,
  layers: Map<Part, Layer>,
  masks: Map<Part, T.DataTexture>,
  /** The marks of a texture in a certain setup, unless the vehicle's fittings, and with them the marks, never change. */
  marksIn: ((setup: number, part: Part) => Uint8Array<ArrayBuffer>) | undefined,
  /** Where the layer over the whole vehicle is measured from (whole.ts). */
  frame: Frame,
  wheelAt: (place: Placement, size: number) => { id: number; depth: number } | undefined,
) {
  const targets = new Map<Part, T.WebGLRenderTarget>();
  /** Whom the pictures on the layer over the whole vehicle are meant for. */
  let owners: T.WebGLRenderTarget | undefined;
  const camera = new T.Camera();
  const uniforms = {
    photo: { value: null as T.Texture | null },
    coverage: { value: null as T.Texture | null },
    region: { value: null as T.Texture | null },
    protect: { value: false },
    paired: { value: false },
    second: { value: false },
    flipped: { value: false },
    origin: { value: new T.Vector3() },
    axisX: { value: new T.Vector3() },
    axisY: { value: new T.Vector3() },
    facing: { value: new T.Vector3() },
    size: { value: 1 },
    middle: { value: frame.middle },
    steps: { value: frame.steps },
    owning: { value: false },
    opacity: { value: 1 },
    /** The first of the two times: only the depth counts. */
    blind: { value: false },
    unlinked: { value: -1 },
    /** Only a single look at the picture for each texel, while it is moved on a slow computer. */
    hasty: { value: false },
    /** The squares that are drawn anew. */
    fresh: { value: null as T.Texture | null },
  };
  // Drawn twice: first the depth alone, then the colour where the depth is the same. A texel that several places below
  // one picture share so takes the piece next to its middle, whatever the order of the triangles.
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    premultipliedAlpha: true,
    forceSinglePass: true,
    stencilFunc: T.NotEqualStencilFunc,
    stencilRef: 1,
    vertexShader: `
   attribute vec4 rim;
   varying vec3 world;
   varying vec4 beyond;
   void main(){world=position;beyond=rim;gl_Position=vec4(uv*2.0-1.0,0.,1.);}`,
    fragmentShader: `
   varying vec3 world;
   varying vec4 beyond;
   uniform sampler2D photo,coverage,region,fresh;
   uniform bool protect,paired,second,blind,hasty,flipped;
   uniform vec3 origin,axisX,axisY,facing;
   uniform float size;
   uniform vec3 middle,steps;
   uniform bool owning;
   uniform float opacity,unlinked;
   ${STRANGE}
   /** All that lies below a texel and halfway to the next ones. Finer lines than the texels then fade instead of beating with them. */
   vec4 shrunk(vec2 p,vec2 right,vec2 up){
     if(hasty){
       vec2 size=vec2(textureSize(photo,0));
       return textureLod(photo,p,.5*log2(max(1.,length(right*size)*length(up*size))));
     }
     vec4 sum=vec4(0.);
     for(int k=0;k<16;k++){
       vec2 by=(vec2(float(k&3),float(k>>2))-1.5)*.5;
       sum+=textureGrad(photo,p+right*by.x+up*by.y,right*.5,up*.5)*(1.-abs(by.x))*(1.-abs(by.y));
     }
     return sum*.25;
   }
   void main(){
     // The greatest and the least of all places below the picture.
     vec4 own=owning?ownersOf(world,middle,steps,floor((beyond.w+.5)/4.)):vec4(0.);
     vec3 delta=world-origin;
     vec2 p=vec2(dot(delta,axisX),dot(delta,axisY))+0.5,right=dFdx(p),up=dFdy(p);
     // The other squares stay as they are.
     if(texelFetch(fresh,ivec2(gl_FragCoord.xy)/${SQUARE},0).r<.5)discard;
     // The marks of coverage.ts.
     int m=int(texelFetch(coverage,ivec2(gl_FragCoord.xy),0).r*255.+.5);
     if(beyond.y>.5){
       if((m&16)!=0||(paired&&(m&32)!=0))discard;
       if((m&1)!=0){if(beyond.y<1.5||beyond.x>.75)discard;}
       else if((m&8)!=0&&beyond.x>1.)discard;
     }
     else if((m&16)!=0&&mod(beyond.w+.5,4.)>2.)discard;
     if(any(lessThan(p,vec2(0.)))||any(greaterThanEqual(p,vec2(1.))))discard;
     vec4 cell=texelFetch(region,ivec2(p*vec2(textureSize(region,0))),0);
     float height=dot(delta,facing);
     if(cell.a<.5||height>cell.r||height<cell.g)discard;
     // The walls of a hatch or a small box take the picture's edge; a floor that leads far out would only show stripes.
     if(mod(beyond.w+.5,2.)>1.&&cell.r-cell.g>.3)discard;
     bool covered=beyond.z>.5;
     // Even an interior texel can be sampled by a remote fitting's UV
     // border. Keep that border clean when repeated fittings are protected.
     if(protect&&!covered&&(m&16)!=0)discard;
     if(protect&&(m&4)!=0&&((m&64)!=0||!covered))discard;
     if(paired&&(m&2)!=0&&!covered)discard;
     bool otherHalf=(world.z>=0.)!=(origin.z>=0.);
     gl_FragDepth=(second?.5:0.)+(otherHalf?.25:0.)+.24*clamp(length(delta)/size,0.,1.);
     gl_FragColor=vec4(0.);
     // By far the slowest part.
     if(blind)return;
     if(flipped){p.x=1.-p.x;right.x=-right.x;up.x=-up.x;}
     vec4 picture=shrunk(p,right,up);
     gl_FragColor=picture*opacity;
     if(unlinked>=0.)gl_FragColor.rgb=vec3(unlinked*gl_FragColor.a);
     if(owning){
       if(picture.a<.004)discard;
       gl_FragColor=own;
     }
   }`,
  });
  /** Empties the squares that are drawn anew, as clearing would do with all of a texture. */
  const wiper = new T.Mesh(
    new T.BufferGeometry(),
    new T.ShaderMaterial({
      blending: T.NoBlending,
      depthFunc: T.AlwaysDepth,
      stencilWrite: true,
      stencilZPass: T.ReplaceStencilOp,
      vertexShader: 'void main(){gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
    }),
  );
  wiper.frustumCulled = false;
  function wipe(colour: boolean) {
    wiper.material.colorWrite = colour;
    scene.add(wiper);
    renderer.render(scene, camera);
    scene.remove(wiper);
  }
  /** Sets the squares that are drawn anew. */
  function open(squares: Set<number>, across: number) {
    const marks = new Uint8Array(across * across);
    for (const square of squares) marks[square] = 255;
    uniforms.fresh.value?.dispose();
    uniforms.fresh.value = new T.DataTexture(marks, across, across, T.RedFormat);
    uniforms.fresh.value.unpackAlignment = 1;
    uniforms.fresh.value.needsUpdate = true;
    const at = (n: number) => (n / across) * 2 - 1,
      places = joined(squares, across).flatMap(([x, y, w, h]) => {
        const [left, low, right, top] = [at(x), at(y), at(x + w), at(y + h)];
        // Two triangles.
        return [
          [left, low],
          [right, low],
          [right, top],
          [left, low],
          [right, top],
          [left, top],
        ].flatMap(([u, v]) => [u, v, 0]);
      });
    wiper.geometry.dispose();
    wiper.geometry = new T.BufferGeometry();
    wiper.geometry.setAttribute('position', new T.Float32BufferAttribute(places, 3));
  }
  /** The squares of a texture that a decal may colour at one of its places. */
  function squaresOf({ placement, patches, axisX, axisY, heights, squares }: Print, part: Part) {
    let found = squares.get(part);
    if (found) return found;
    squares.set(part, (found = new Set()));
    const mesh = patches.get(part);
    if (!mesh) return found;
    const { array } = (mesh.geometry.attributes.position as T.InterleavedBufferAttribute).data,
      { width } = layers.get(part)!,
      across = Math.ceil(width / SQUARE),
      { center: o, normal: n } = placement,
      // A little more, for rounding.
      more = 1e-3,
      ends = [-more, 1 + more, -more, 1 + more, heights[0] - more, heights[1] + more];
    for (let i = 0; i < array.length; i += 3 * Patch.STRIDE) {
      let shape: number[] = [];
      for (let k = i; k < i + 3 * Patch.STRIDE; k += Patch.STRIDE) {
        const x = array[k] - o.x,
          y = array[k + 1] - o.y,
          z = array[k + 2] - o.z;
        shape.push(
          x * axisX.x + y * axisX.y + z * axisX.z + 0.5,
          x * axisY.x + y * axisY.y + z * axisY.z + 0.5,
          x * n.x + y * n.y + z * n.z,
          array[k + 3] * width,
          array[k + 4] * width,
        );
      }
      for (let side = 0; side < 6 && shape.length; side++) {
        const axis = side >> 1,
          upper = side & 1;
        let beyond = false;
        for (let k = axis; k < shape.length; k += 5)
          beyond ||= upper ? shape[k] > ends[side] : shape[k] < ends[side];
        if (!beyond) continue;
        const plane = [0, 0, 0, upper ? ends[side] : -ends[side]];
        plane[axis] = upper ? -1 : 1;
        shape = cut(shape, 5, plane);
      }
      if (!shape.length) continue;
      let left = Infinity,
        right = -Infinity,
        low = Infinity,
        top = -Infinity;
      for (let k = 3; k < shape.length; k += 5) {
        left = Math.min(left, shape[k]);
        right = Math.max(right, shape[k]);
        low = Math.min(low, shape[k + 1]);
        top = Math.max(top, shape[k + 1]);
      }
      const last = (value: number) => Math.min(across - 1, Math.floor((value + more) / SQUARE)),
        first = (value: number) => Math.max(0, Math.floor((value - more) / SQUARE));
      for (let y = first(low); y <= last(top); y++)
        for (let x = first(left); x <= last(right); x++) found.add(y * across + x);
    }
    return found;
  }
  const scene = new T.Scene();
  const prints = new Map<Decal, Print[]>();
  const savedMasks = new Map<string, T.DataTexture>();
  /** The marks of the configuration that a decal was placed on, for undo and editing below another one. */
  function savedMask(setup: number, part: Part) {
    if (!marksIn) return masks.get(part)!;
    const key = setup + ':' + part;
    let saved = savedMasks.get(key);
    if (!saved) {
      saved = coverageTexture(marksIn(setup, part), masks.get(part)!.image.width);
      savedMasks.set(key, saved);
    }
    return saved;
  }
  const box = new T.Box3();
  const dots = new WeakMap<T.CanvasTexture, ReturnType<typeof dotsOf>>();
  function dotted({ image }: Decal) {
    let found = dots.get(image);
    if (!found) dots.set(image, (found = dotsOf(image.image as HTMLCanvasElement)));
    return found;
  }
  function layoutOf(d: Decal, placement: Placement, width: number, height: number) {
    const rule: Rule = {
      protect: !!d.protected || !!d.pair,
      cover: !!d.cover,
      // Nor may the picture show reversed on the other side.
      paired: !!d.pair || !!d.protected,
      only: placement !== d.placement && d.only !== undefined && d.only >= 0 ? placement.group : d.only,
    };
    const reach = reachOf(width, height),
      wheel = wheelAt(placement, Math.max(width, height));
    // The step from the hub to the disc does not shrink with the picture.
    // Cross it only on this wheel, keeping material and shared UV exclusions.
    if (wheel && (rule.only === undefined || rule.only === wheel.id)) {
      rule.only = wheel.id;
      reach.step = Math.max(reach.step, wheel.depth);
      reach.slope = Math.max(reach.slope, wheel.depth);
    }
    return { rule, reach };
  }
  function print(d: Decal) {
    let ready = prints.get(d);
    if (ready) return ready;
    const width = fitWidth(d),
      height = (width * d.image.image.height) / d.image.image.width;
    // A texel is often much longer than wide on the vehicle, and transparent corners have no colour to mix in.
    d.image.anisotropy = renderer.capabilities.getMaxAnisotropy();
    d.image.premultiplyAlpha = true;
    ready = places(d).map((placement, i) => {
      const turned = (at: Placement) => {
          const right = at.right.clone().applyAxisAngle(at.normal, -T.MathUtils.degToRad(d.angle));
          return { right, up: new T.Vector3().crossVectors(at.normal, right) };
        },
        { right, up } = turned(placement);
      let flipped = false;
      if (i && d.mirror) {
        const first = turned(d.placement!),
          n = placement.normal;
        for (const way of [first.right, first.up]) way.z *= -1;
        right.copy(first.right).addScaledVector(n, -first.right.dot(n)).normalize();
        up.crossVectors(n, right);
        // The field below it is laid as always, and the picture reversed in it.
        flipped = up.dot(first.up) < 0;
        if (flipped) up.crossVectors(n, right.negate());
      }
      // Laid on the configuration at placement, including when the preview changes.
      const { rule, reach } = layoutOf(d, placement, width, height);
      const { region, patches } = layOut(
        surfaceOf(d),
        { origin: placement.center, right, up, normal: placement.normal, width, height },
        placement.surface.setup,
        rule,
        box,
        (part) => savedMask(placement.surface.setup, part).image.data as Uint8Array,
        reach,
      );
      const texture = new T.DataTexture(
        region.cells,
        region.cols,
        region.rows,
        T.RGBAFormat,
        T.FloatType,
      );
      texture.needsUpdate = true;
      const heights: Print['heights'] = [0, 0];
      for (let k = 0; k < region.cells.length; k += 4) {
        if (!region.cells[k + 3]) continue;
        heights[0] = Math.min(heights[0], region.cells[k + 1]);
        heights[1] = Math.max(heights[1], region.cells[k]);
      }
      return {
        placement,
        heights,
        squares: new Map(),
        region: texture,
        patches: new Map(
          [...patches].map(([part, { data, length }]) => {
            const geometry = new T.BufferGeometry(),
              vertices = new T.InterleavedBuffer(data.slice(0, length), Patch.STRIDE);
            for (const [name, size, from] of [
              ['position', 3, 0],
              ['uv', 2, 3],
              ['rim', 4, 5],
            ] as const)
              geometry.setAttribute(name, new T.InterleavedBufferAttribute(vertices, size, from));
            const mesh = new T.Mesh(geometry, material);
            mesh.frustumCulled = false;
            return [part, mesh] as const;
          }),
        ),
        axisX: right.divideScalar(width),
        axisY: up.divideScalar(height),
        size: Math.hypot(width, height),
        finding: region.finding,
        flipped,
        ground: { cols: region.cols, rows: region.rows, width, height, good: region.good },
      };
    });
    prints.set(d, ready);
    return ready;
  }
  function forget(d: Decal) {
    for (const { region, patches } of prints.get(d) ?? []) {
      region.dispose();
      for (const mesh of patches.values()) mesh.geometry.dispose();
    }
    prints.delete(d);
  }
  let visible: Decal[] = [];
  const on = (d: Decal, part: Part) => print(d).some(({ patches }) => patches.has(part));
  function draw(d: Decal, part: Part) {
    uniforms.photo.value = d.image;
    uniforms.protect.value = !!d.protected || !!d.pair;
    uniforms.paired.value = !!d.pair || !!d.protected;
    uniforms.opacity.value = d.opacity ?? 1;
    // Two faces may lie on one texel at the same place. Sheer paint would count twice there.
    material.stencilWrite = isSheer(d);
    wipe(false);
    // Whom the picture is meant for: everything below it, not only what is in front.
    const owning = uniforms.owning.value;
    for (const colour of owning ? [true] : [false, true]) {
      material.colorWrite = colour;
      material.depthWrite = !colour;
      uniforms.blind.value = !colour;
      material.depthFunc = owning ? T.AlwaysDepth : colour ? T.EqualDepth : T.LessDepth;
      material.stencilZPass = colour && !owning ? T.ReplaceStencilOp : T.KeepStencilOp;
      print(d).forEach(({ placement, region, patches, axisX, axisY, size, flipped }, i) => {
        const mesh = patches.get(part);
        if (!mesh) return;
        uniforms.coverage.value = savedMask(placement.surface.setup, part);
        uniforms.region.value = region;
        uniforms.second.value = i > 0;
        uniforms.flipped.value = flipped;
        uniforms.origin.value.copy(placement.center);
        uniforms.facing.value.copy(placement.normal);
        uniforms.axisX.value.copy(axisX);
        uniforms.axisY.value.copy(axisY);
        uniforms.size.value = size;
        material.uniformsNeedUpdate = true;
        scene.add(mesh);
        renderer.render(scene, camera);
        scene.remove(mesh);
      });
    }
  }
  /**
   * Draws the textures below the given decals. Only squares that a changed decal colours or did colour are drawn anew, with
   * all that lies in them, so that the others cost nothing while one is moved. Gives the part of the space in which something
   * may look different now, or nothing if that can be anywhere. `hasty`: coarsely, until `settle`.
   */
  function sync(items: Decal[], hasty = false): T.Box3 | undefined {
    const old = visible;
    visible = items;
    const kept = items.filter((d) => old.includes(d)),
      // Decals that change places lie differently on each other.
      same = old.filter((d) => items.includes(d)).every((d, i) => d === kept[i]),
      changed = [...old, ...items].filter((d) => !same || !kept.includes(d));
    const parts = new Map<Part, Set<number>>(),
      area = new T.Box3();
    for (const d of changed)
      for (const one of print(d)) {
        surround(area, one);
        for (const part of one.patches.keys()) {
          const squares = parts.get(part) ?? new Set();
          for (const square of squaresOf(one, part)) squares.add(square);
          parts.set(part, squares);
        }
      }
    drawAnew(parts, hasty);
    // History retains the canvas for undo, but inactive decals need no GPU copy.
    for (const d of old) {
      if (!items.includes(d)) forget(d);
      if (!items.some((item) => item.image === d.image)) d.image.dispose();
    }
    // Their texture shows elsewhere as well.
    return changed.some((d) => d.linked || d.cover) ? undefined : area;
  }
  /** The squares that were drawn hastily. */
  const coarse = new Map<Part, Set<number>>();
  function drawAnew(parts: Map<Part, Set<number>>, hasty: boolean) {
    for (const [part, squares] of parts) {
      const current = visible.filter((d) => on(d, part));
      if (!current.length) {
        targets.get(part)?.dispose();
        targets.delete(part);
        coarse.delete(part);
        if (part === WHOLE) {
          owners?.dispose();
          owners = undefined;
        }
        continue;
      }
      const size = layers.get(part)!.width,
        auto = renderer.autoClear,
        before = renderer.getRenderTarget();
      try {
        renderer.autoClear = false;
        if (!targets.has(part)) {
          targets.set(part, new T.WebGLRenderTarget(size, size, { stencilBuffer: true }));
          renderer.setRenderTarget(targets.get(part)!);
          renderer.clear();
        }
        const sheets = [targets.get(part)!];
        if (part === WHOLE) {
          if (!owners) {
            owners = new T.WebGLRenderTarget(size, size, {
              minFilter: T.NearestFilter,
              magFilter: T.NearestFilter,
              depthBuffer: false,
            });
            renderer.setRenderTarget(owners);
            renderer.clear();
          }
          sheets.push(owners);
        }
        open(squares, Math.ceil(size / SQUARE));
        uniforms.hasty.value = hasty;
        const left = coarse.get(part) ?? new Set();
        for (const square of squares)
          if (hasty) left.add(square);
          else left.delete(square);
        coarse.set(part, left);
        const there = current.filter((d) =>
          print(d).some((one) => [...squaresOf(one, part)].some((square) => squares.has(square))),
        );
        sheets.forEach((sheet, owning) => {
          uniforms.owning.value = !!owning;
          material.blending = owning ? T.CustomBlending : T.NormalBlending;
          material.blendEquation = T.MaxEquation;
          material.blendSrc = material.blendDst = T.OneFactor;
          renderer.setRenderTarget(sheet);
          wipe(true);
          for (const d of there) draw(d, part);
        });
      } finally {
        renderer.setRenderTarget(before);
        renderer.autoClear = auto;
      }
    }
  }
  /** Draws again, as it should be, what was drawn hastily. */
  function settle() {
    const left = [...coarse].filter(([, squares]) => squares.size);
    if (left.length)
      drawAnew(new Map(left.map(([part, squares]) => [part, new Set(squares)])), false);
  }
  const corner = new T.Vector3();
  /** Widens a box by the space that a decal takes at one of its places. */
  function surround(area: T.Box3, { placement, axisX, axisY, heights }: Print) {
    for (const x of [-0.5, 0.5])
      for (const y of [-0.5, 0.5])
        for (const z of heights)
          area.expandByPoint(
            corner
              .copy(placement.center)
              .addScaledVector(axisX, x / axisX.lengthSq())
              .addScaledVector(axisY, y / axisY.lengthSq())
              .addScaledVector(placement.normal, z),
          );
  }
  // Only a mixture of linked and ordinary decals needs another pass. Use the
  // same depth, stencil and alpha rules, without touching the painted target.
  function mixedIntent(part: Part, items: Decal[], size: number) {
    const before = renderer.getRenderTarget(),
      auto = renderer.autoClear;
    const target = new T.WebGLRenderTarget(size, size, { stencilBuffer: true });
    try {
      const squares = new Set<number>();
      for (const d of items)
        for (const one of print(d))
          if (one.patches.has(part)) for (const square of squaresOf(one, part)) squares.add(square);
      open(squares, Math.ceil(size / SQUARE));
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      uniforms.owning.value = uniforms.hasty.value = false;
      material.blending = T.NormalBlending;
      for (const d of items) {
        uniforms.unlinked.value = d.linked ? 0 : 1;
        draw(d, part);
      }
      const result = new Uint8Array(size * size);
      const rows = Math.min(128, size),
        buf = new Uint8Array(size * rows * 4);
      for (let y = 0; y < size; y += rows) {
        const h = Math.min(rows, size - y);
        renderer.readRenderTargetPixels(target, 0, y, size, h, buf);
        for (let i = 0; i < size * h; i++) result[y * size + i] = buf[i * 4];
      }
      return result;
    } finally {
      uniforms.unlinked.value = -1;
      renderer.setRenderTarget(before);
      renderer.autoClear = auto;
      target.dispose();
    }
  }
  // Render targets store premultiplied sRGB. Row zero corresponds to game V=0.
  function flatten(intent: Map<Part, Uint8Array>) {
    settle();
    const result = new Map(layers);
    for (const [part, target] of targets) {
      const { width: w, height: h } = target;
      const data = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, data);
      const items = part === WHOLE ? [] : visible.filter((d) => on(d, part));
      const linked = items.some((d) => d.linked);
      const mixed =
        linked && items.some((d) => !d.linked) ? mixedIntent(part, items, w) : undefined;
      if (linked && !intent.has(part)) intent.set(part, new Uint8Array(w * h));
      const state = intent.get(part);
      const dst = new Uint8ClampedArray(layers.get(part)!.data);
      for (let i = 0; i < data.length; i += 4) {
        if (!data[i + 3]) continue;
        if (state)
          state[i / 4] = overlayIntent(
            state[i / 4],
            dst[i + 3],
            data[i + 3],
            mixed?.[i / 4] ?? +!linked,
          );
        const a = data[i + 3] / 255,
          b = (dst[i + 3] / 255) * (1 - a);
        for (let j = i; j < i + 3; j++) dst[j] = (data[j] + dst[j] * b) / (a + b);
        dst[i + 3] = (a + b) * 255;
      }
      result.set(part, { width: w, height: h, data: dst });
    }
    return result;
  }
  function lost(d: Decal) {
    const tried = !visible.includes(d) && !prints.has(d),
      { detail } = dotted(d),
      found = print(d).map((projection) => {
        const { ground, flipped } = projection;
        return (projection.missing ??= cutOff(
          ground,
          flipped ? detail.map(([x, y]): Dot => [-x, y]) : detail,
          [ground.width, ground.height],
        ));
      });
    // Only looked at, not laid on.
    if (tried) forget(d);
    return found;
  }
  return {
    sync,
    settle,
    isCoarse: () => [...coarse.values()].some(({ size }) => size > 0),
    flatten,
    texture: (part: Part) => targets.get(part)?.texture ?? null,
    owner: () => owners?.texture,
    /** The shares of a decal that do not show: where it was placed and, if it lies there too, on the other side. */
    lost,
    /** The same, where it lies worse. */
    cut: (d: Decal) => Math.max(0, ...lost(d)),
    /** Places near a decal where all of it may show, the best first. Each is still to be tried. */
    rooms(d: Decal): { center: T.Vector3; width: number; cost: number }[] {
      if (!d.placement) return [];
      const { placement } = d,
        width = fitWidth(d),
        height = (width * d.image.image.height) / d.image.image.width,
        right = placement.right
          .clone()
          .applyAxisAngle(placement.normal, -T.MathUtils.degToRad(d.angle)),
        up = new T.Vector3().crossVectors(placement.normal, right),
        // As far around as the picture is long, but not over half the vehicle.
        around = Math.min(1.6, Math.max(width, height)) * 1.4,
        field = {
          origin: placement.center,
          right,
          up,
          normal: placement.normal,
          width: width + around,
          height: height + around,
        };
      const { rule, reach } = layoutOf(d, placement, width, height);
      const { region, heights } = layOut(
          surfaceOf(d),
          field,
          placement.surface.setup,
          rule,
          box,
          (part) => savedMask(placement.surface.setup, part).image.data as Uint8Array,
          reach,
        ),
        { cols, rows, good } = region;
      const ground = { cols, rows, good, width: field.width, height: field.height },
        size: [number, number] = [width, height];
      // On one plate if possible, over a step rather than not at all.
      return [
        ...roomsFor(even(ground, heights), dotted(d).quick, size),
        ...roomsFor(ground, dotted(d).quick, size).map((room) => ({
          ...room,
          cost: room.cost + 1.5,
        })),
      ].map(({ x, y, scale, cost }) => {
        const col = Math.min(cols - 1, Math.floor((x / field.width + 0.5) * cols)),
          row = Math.min(rows - 1, Math.floor((y / field.height + 0.5) * rows)),
          deep = heights[row * cols + col];
        return {
          cost,
          width: width * scale,
          center: placement.center
            .clone()
            .addScaledVector(right, x)
            .addScaledVector(up, y)
            .addScaledVector(placement.normal, Number.isFinite(deep) ? deep : 0),
        };
      });
    },
    /**
     * Places where a decal may stand upright on both sides of the vehicle, just across from each other, the best first: near
     * to one of them, rather than small. Each is still to be tried. `at`: on the side towards positive z.
     */
    sideRooms(d: Decal, setup: number, body: T.Box3, near: T.Vector3) {
      const middle = body.getCenter(new T.Vector3()),
        size = body.getSize(new T.Vector3()),
        rule = { protect: true, cover: false, paired: true },
        surface = surfaceOf({ ...d, linked: false }),
        half = size.z / 2 + 0.05;
      const [one, other] = [1, -1].map((side) =>
        sideGround(
          surface,
          {
            origin: new T.Vector3(middle.x, middle.y, side * half),
            right: new T.Vector3(side, 0, 0),
            up: new T.Vector3(0, 1, 0),
            normal: new T.Vector3(0, 0, side),
            width: size.x,
            height: size.y,
          },
          half,
          setup,
          rule,
          box,
        ),
      );
      const { cols, rows, width, height } = one,
        [mine, its] = [one, other].map((ground) => even(ground, ground.heights).good),
        // Seen from its own side the other one runs the other way.
        good = mine.map((yes, i) => {
          const x = i % cols;
          return yes && its[i - x + cols - 1 - x];
        });
      const wide = fitWidth(d);
      return roomsFor(
        { cols, rows, width, height, good },
        dotted(d).quick,
        [wide, (wide * d.image.image.height) / d.image.image.width],
        { from: [near.x - middle.x, near.y - middle.y], reach: size.x / 2 },
      ).map(({ x, y, scale }) => {
        const row = Math.min(rows - 1, Math.floor((y / height + 0.5) * rows)),
          col = Math.min(cols - 1, Math.floor((x / width + 0.5) * cols)),
          deep = (ground: typeof one, col: number) => ground.heights[row * cols + col];
        return {
          width: wide * scale,
          at: new T.Vector3(middle.x + x, middle.y + y, half + deep(one, col)),
          across: new T.Vector3(middle.x + x, middle.y + y, -half - deep(other, cols - 1 - col)),
        };
      });
    },
    /** What lies below a decal, the worse of its two places. */
    finding(d: Decal) {
      const found = print(d).map((p) => p.finding);
      const most = (key: keyof Finding) => Math.max(0, ...found.map((f) => f[key]));
      return {
        covered: most('covered'),
        left: most('left'),
        unpaintable: most('unpaintable'),
        beyond: most('beyond'),
      };
    },
  };
}
