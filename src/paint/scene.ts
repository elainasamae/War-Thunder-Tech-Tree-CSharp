import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Painter, type Layer, type DecalImage, type RGB } from './painter';
import { computeNormals, triangleSet, type Vec3 } from './raster';

export type Tool = 'view' | 'brush' | 'eraser' | 'fill' | 'decal' | 'picker';

export interface BrushSettings {
  tool: Tool;
  colour: RGB;
  /** Brush radius in metres. */
  radius: number;
  opacity: number;
  hardness: number;
  decal?: DecalImage & { canvas: HTMLCanvasElement };
  /** Decal width in metres. */
  decalSize: number;
  /** Decal rotation in degrees. */
  decalAngle: number;
}

/** Pixels of an image, read through a 2D canvas. */
export function imagePixels(image: CanvasImageSource, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw Error('Canvas unavailable');
  context.drawImage(image, 0, 0, width, height);
  return context.getImageData(0, 0, width, height).data;
}

function imageSize(image: unknown) {
  const source = image as { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number };
  return [source.naturalWidth || source.width || 0, source.naturalHeight || source.height || 0];
}

/** A colour texture of the model, its paint layer and what is needed to bake them together. */
export interface PaintLayer extends Layer {
  /** File name of the colour texture in the site's texture folder. */
  source: string;
  base: { width: number; height: number; data: Uint8ClampedArray };
  texture: THREE.DataTexture;
  /** Premultiplied copy of the paint, as uploaded to the GPU. */
  gpu: Uint8Array;
}

/** Camouflage applied in world space over the paintable hull, as in the game. */
export interface Camouflage {
  tile: THREE.Texture | null;
  neutral: THREE.Color;
  repeatsPerMeter: number;
  enabled: boolean;
}

const MASKED_FRAGMENT = `
  float paintCoverage = clamp((diffuseColor.a * 255.0 - 128.0) / 127.0, 0.0, 1.0);
  vec3 paintShade = diffuseColor.rgb / paintNeutral;
  vec3 paintW = pow(abs(normalize(vPaintNormal)), vec3(6.0));
  paintW /= max(dot(paintW, vec3(1.0)), 0.00001);
  vec3 paintP = vPaintPosition * paintTiling;
  vec3 paintCamo = texture2D(paintTile, paintP.zy).rgb * paintW.x
                 + texture2D(paintTile, paintP.xz).rgb * paintW.y
                 + texture2D(paintTile, paintP.xy).rgb * paintW.z;
  diffuseColor.rgb = mix(diffuseColor.rgb, paintCamo * paintShade, paintCoverage * paintCamoOn);
  vec4 paintLayer = texture2D(paintLayerMap, vMapUv);
  diffuseColor.rgb = diffuseColor.rgb * (1.0 - paintLayer.a) + paintLayer.rgb * mix(vec3(1.0), paintShade, paintCoverage);
  diffuseColor.a = 1.0;`;

const PLAIN_FRAGMENT = `
  vec4 paintLayer = texture2D(paintLayerMap, vMapUv);
  diffuseColor.rgb = diffuseColor.rgb * (1.0 - paintLayer.a) + paintLayer.rgb;`;

function injectPaint(material: THREE.MeshStandardMaterial, uniforms: Record<string, THREE.IUniform>, masked: boolean) {
  material.customProgramCacheKey = () => masked ? 'wtwiki-paint-masked-v1' : 'wtwiki-paint-plain-v1';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    let fragmentHead = 'uniform sampler2D paintLayerMap;\n';
    if (masked) {
      const varyings = 'varying vec3 vPaintPosition;\nvarying vec3 vPaintNormal;\n';
      shader.vertexShader = varyings + shader.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vPaintPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vPaintNormal = inverseTransformDirection(transformedNormal, viewMatrix);`);
      fragmentHead += varyings + 'uniform sampler2D paintTile;\nuniform vec3 paintNeutral;\nuniform float paintTiling;\nuniform float paintCamoOn;\n';
    }
    shader.fragmentShader = fragmentHead + shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n' + (masked ? MASKED_FRAGMENT : PLAIN_FRAGMENT));
  };
  material.needsUpdate = true;
}

function disposeTree(root: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    node.geometry.dispose();
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
      material.dispose();
    }
  });
  for (const texture of textures) {
    texture.dispose();
    if (typeof ImageBitmap !== 'undefined' && texture.source.data instanceof ImageBitmap) texture.source.data.close();
  }
}

/** A loaded model with its paint layers. */
export class PaintModel {
  readonly painter: Painter;
  private readonly starts = new Map<THREE.Mesh, number>();
  private readonly cameras: THREE.Texture[] = [];

  private constructor(
    readonly root: THREE.Object3D,
    readonly layers: PaintLayer[],
    readonly meshes: THREE.Mesh[],
    triangles: ReturnType<typeof triangleSet>,
    masked: Set<number>,
    starts: Map<THREE.Mesh, number>,
    readonly camouflage: Camouflage & { uniforms: THREE.IUniform[]; defaults: Map<THREE.IUniform, THREE.Texture>; parts: Map<number, THREE.IUniform> },
    extra: THREE.Texture[],
  ) {
    this.painter = new Painter(layers, triangles, masked);
    this.starts = starts;
    this.cameras = extra;
  }

  static async load(url: string, signal: AbortSignal) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw Error('Model unavailable');
    const data = await response.arrayBuffer();
    signal.throwIfAborted();
    const manager = new THREE.LoadingManager();
    let missing = false;
    manager.onError = () => { missing = true; };
    const abort = () => manager.abort();
    signal.addEventListener('abort', abort, { once: true });
    try {
      const asset = await new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).parseAsync(data, new URL('.', response.url).href);
      try {
        signal.throwIfAborted();
        if (missing) throw Error('Model texture unavailable');
        return await PaintModel.build(asset.scene, asset.parser, signal);
      } catch (error) {
        disposeTree(asset.scene);
        throw error;
      }
    } finally {
      signal.removeEventListener('abort', abort);
    }
  }

  private static async build(root: THREE.Object3D, parser: { getDependency: (type: string, index: number) => Promise<unknown>; json: { images?: { uri?: string }[]; textures?: { source?: number; extensions?: Record<string, { source?: number }> }[] }; associations: Map<unknown, { textures?: number }> }, signal: AbortSignal) {
    root.updateMatrixWorld(true);
    const paint = root.userData.exteriorPaint as { texture: number; neutral: number; repeatsPerMeter: number } | undefined;
    const meshes: THREE.Mesh[] = [];
    const materials = new Map<THREE.MeshStandardMaterial, number>();
    root.traverse(node => {
      if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
      const material = node.material;
      if (!(material instanceof THREE.MeshStandardMaterial) || !material.map || material.transparent) return;
      if (!node.geometry.getAttribute(material.map.channel === 1 ? 'uv1' : 'uv')) return;
      if (!materials.has(material)) materials.set(material, materials.size);
      meshes.push(node);
    });
    if (!meshes.length) throw Error('No paintable surface');

    // Texture file of each colour texture, to name the exported files after it.
    const sourceFile = (texture: THREE.Texture) => {
      const index = parser.associations.get(texture)?.textures;
      const entry = index === undefined ? undefined : parser.json.textures?.[index];
      const image = entry?.extensions?.EXT_texture_webp?.source ?? entry?.source;
      const uri = image === undefined ? undefined : parser.json.images?.[image]?.uri;
      return uri?.split('/').pop() ?? `texture-${texture.source.uuid.slice(0, 8)}`;
    };

    const layers: PaintLayer[] = [];
    const layerOf = new Map<string, number>();
    const masked = new Set<number>();
    for (const [material, part] of materials) {
      const map = material.map!;
      if (material.userData.exteriorPaintMask) masked.add(part);
      if (layerOf.has(map.source.uuid)) continue;
      const [width, height] = imageSize(map.image);
      if (!width || !height) throw Error('Unreadable texture');
      // Paint at up to twice the texture's detail, at most 2048 pixels on a side.
      const scale = Math.min(2048, Math.max(512, Math.max(width, height) * 2)) / Math.max(width, height);
      const lw = Math.max(1, Math.round(width * scale)), lh = Math.max(1, Math.round(height * scale));
      const base = { width, height, data: imagePixels(map.image as CanvasImageSource, width, height) };
      const gpu = new Uint8Array(lw * lh * 4);
      const texture = new THREE.DataTexture(gpu, lw, lh, THREE.RGBAFormat, THREE.UnsignedByteType);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = map.wrapS;
      texture.wrapT = map.wrapT;
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
      layerOf.set(map.source.uuid, layers.length);
      layers.push({ width: lw, height: lh, data: new Uint8Array(lw * lh * 4), gpu, texture, base, source: sourceFile(map) });
      signal.throwIfAborted();
    }
    // Paint masks at layer resolution, for layers that hulls use.
    for (const [material, part] of materials) {
      if (!masked.has(part)) continue;
      const layer = layers[layerOf.get(material.map!.source.uuid)!];
      if (layer.mask) continue;
      const mask = new Uint8Array(layer.width * layer.height), base = layer.base;
      for (let y = 0; y < layer.height; y++) {
        const by = Math.min(base.height - 1, Math.floor((y + 0.5) * base.height / layer.height));
        for (let x = 0; x < layer.width; x++) {
          const bx = Math.min(base.width - 1, Math.floor((x + 0.5) * base.width / layer.width));
          const alpha = base.data[(by * base.width + bx) * 4 + 3];
          mask[y * layer.width + x] = Math.round(Math.min(1, Math.max(0, (alpha - 128) / 127)) * 255);
        }
      }
      layer.mask = mask;
    }

    // Triangles in world space and in layer pixels.
    let count = 0;
    for (const mesh of meshes) {
      const geometry = mesh.geometry;
      count += Math.floor((geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3);
    }
    const set = triangleSet(count);
    const starts = new Map<THREE.Mesh, number>();
    const v = new THREE.Vector3(), uv = new THREE.Vector2();
    let t = 0;
    for (const mesh of meshes) {
      starts.set(mesh, t);
      const material = mesh.material as THREE.MeshStandardMaterial, map = material.map!;
      map.updateMatrix();
      const layerIndex = layerOf.get(map.source.uuid)!, layer = layers[layerIndex];
      const geometry = mesh.geometry, index = geometry.index;
      const position = geometry.getAttribute('position'), uvs = geometry.getAttribute(map.channel === 1 ? 'uv1' : 'uv');
      const faces = Math.floor((index ? index.count : position.count) / 3);
      // Mirrored meshes turn their faces inside out: swap two corners so normals point outwards.
      const order = mesh.matrixWorld.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
      for (let f = 0; f < faces; f++, t++) {
        set.layer[t] = layerIndex;
        set.part[t] = materials.get(material)!;
        for (let k = 0; k < 3; k++) {
          const i = index ? index.getX(f * 3 + order[k]) : f * 3 + order[k];
          v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
          set.positions.set([v.x, v.y, v.z], t * 9 + k * 3);
          uv.set(uvs.getX(i), uvs.getY(i)).applyMatrix3(map.matrix);
          set.pixels[t * 6 + k * 2] = uv.x * layer.width;
          set.pixels[t * 6 + k * 2 + 1] = uv.y * layer.height;
        }
      }
    }
    computeNormals(set);

    // Camouflage tiles the game lays over the hull, and the shader changes.
    const extra: THREE.Texture[] = [];
    const camoOn: THREE.IUniform = { value: 1 };
    const neutral = new THREE.Color(paint?.neutral ?? 0x61714e);
    const tiles = new Map<number, THREE.Texture>();
    const uniformsOf = new Map<THREE.Texture, THREE.IUniform>();
    const defaults = new Map<THREE.IUniform, THREE.Texture>();
    const parts = new Map<number, THREE.IUniform>();
    for (const [material, part] of materials) {
      const layer = layers[layerOf.get(material.map!.source.uuid)!];
      const uniforms: Record<string, THREE.IUniform> = { paintLayerMap: { value: layer.texture } };
      const isMasked = masked.has(part) && !!paint;
      if (isMasked) {
        const index: number = material.userData.exteriorPaintTexture ?? paint!.texture;
        if (!tiles.has(index)) {
          const tile = await parser.getDependency('texture', index) as THREE.Texture | undefined;
          if (!tile) throw Error('Camouflage unavailable');
          tile.colorSpace = THREE.SRGBColorSpace;
          tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
          tile.needsUpdate = true;
          tiles.set(index, tile);
          extra.push(tile);
        }
        const tile = tiles.get(index)!;
        let tileUniform = uniformsOf.get(tile);
        if (!tileUniform) {
          tileUniform = { value: tile };
          uniformsOf.set(tile, tileUniform);
          defaults.set(tileUniform, tile);
        }
        parts.set(part, tileUniform);
        Object.assign(uniforms, {
          paintTile: tileUniform, paintNeutral: { value: neutral }, paintTiling: { value: paint!.repeatsPerMeter }, paintCamoOn: camoOn,
        });
      }
      injectPaint(material, uniforms, isMasked);
      signal.throwIfAborted();
    }
    if (!paint) masked.clear();
    const camouflage = {
      tile: tiles.values().next().value ?? null, neutral, repeatsPerMeter: paint?.repeatsPerMeter ?? 0.36, enabled: !!paint,
      uniforms: [...uniformsOf.values(), camoOn], defaults, parts,
    };
    return new PaintModel(root, layers, meshes, set, masked, starts, camouflage, extra);
  }

  /** Whether the model has the game's paintable hull and camouflage (ground vehicles). */
  get hasCamouflage() { return this.camouflage.defaults.size > 0; }

  /** Shows a different camouflage tile (or the default one, with `undefined`), or none at all. */
  setCamouflage(tile: THREE.Texture | undefined | null) {
    const camoOn = this.camouflage.uniforms.at(-1)!;
    camoOn.value = tile === null ? 0 : 1;
    this.camouflage.enabled = tile !== null;
    for (const [uniform, fallback] of this.camouflage.defaults) uniform.value = tile ?? fallback;
    this.camouflage.tile = tile ?? this.camouflage.defaults.values().next().value ?? null;
  }

  /** The triangle a ray hit, in the painter's numbering. */
  triangle(hit: THREE.Intersection) {
    const start = this.starts.get(hit.object as THREE.Mesh);
    return start === undefined || hit.faceIndex == null ? undefined : start + hit.faceIndex;
  }

  /** Copies changed paint to the GPU. Returns whether anything changed. */
  upload() {
    let changed = false;
    for (const layer of this.layers) {
      const d = layer.dirty;
      if (!d) continue;
      layer.dirty = undefined;
      const [x0, y0, x1, y1] = [Math.max(0, d[0] - 1), Math.max(0, d[1] - 1), Math.min(layer.width - 1, d[2] + 1), Math.min(layer.height - 1, d[3] + 1)];
      for (let y = y0; y <= y1; y++) {
        for (let o = (y * layer.width + x0) * 4, end = (y * layer.width + x1) * 4; o <= end; o += 4) {
          const a = layer.data[o + 3];
          layer.gpu[o] = (layer.data[o] * a + 127) / 255;
          layer.gpu[o + 1] = (layer.data[o + 1] * a + 127) / 255;
          layer.gpu[o + 2] = (layer.data[o + 2] * a + 127) / 255;
          layer.gpu[o + 3] = a;
        }
      }
      layer.texture.needsUpdate = true;
      changed = true;
    }
    return changed;
  }

  dispose() {
    for (const layer of this.layers) layer.texture.dispose();
    for (const texture of this.cameras) texture.dispose();
    disposeTree(this.root);
  }
}

/** Interactive 3D view with painting tools. */
export class PaintScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(34, 1, 0.05, 400);
  readonly controls: OrbitControls;
  model?: PaintModel;
  settings: BrushSettings = { tool: 'brush', colour: [96, 108, 64], radius: 0.25, opacity: 1, hardness: 0.6, decalSize: 0.6, decalAngle: 0 };
  /** Called when a stroke ends, the colour picker picks a colour, or undo history changes. */
  onPaint: (event: { type: 'stroke' | 'pick'; colour?: RGB }) => void = () => {};
  private readonly raycaster = new THREE.Raycaster();
  private readonly cursor: THREE.Mesh;
  private readonly decalPreview: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly grid: THREE.GridHelper;
  private readonly observer: ResizeObserver;
  private readonly environment: THREE.WebGLRenderTarget;
  private frame = 0;
  private painting?: { pointer: number; last?: { x: number; y: number } };
  private readonly abort = new AbortController();
  private center = new THREE.Vector3();
  private size = new THREE.Vector3(1, 1, 1);

  constructor(readonly host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.domElement.className = 'paint-canvas';
    host.append(this.renderer.domElement);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = false;
    this.controls.addEventListener('change', () => this.request());
    const room = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(this.renderer);
    this.environment = pmrem.fromScene(room, 0.04);
    room.dispose();
    pmrem.dispose();
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = 0.45;
    this.scene.add(new THREE.HemisphereLight(0xfffaf1, 0xb9b9ad, 1.5));
    const sun = new THREE.DirectionalLight(0xfff7e5, 2.1);
    sun.position.set(3, 7, 4);
    this.scene.add(sun);
    this.grid = new THREE.GridHelper(40, 40, 0x858984, 0x858984);
    (this.grid.material as THREE.Material).transparent = true;
    (this.grid.material as THREE.Material).opacity = 0.16;
    this.scene.add(this.grid);
    this.cursor = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide,
    }));
    this.cursor.renderOrder = 10;
    this.cursor.visible = false;
    this.decalPreview = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide,
    }));
    this.decalPreview.renderOrder = 9;
    this.decalPreview.visible = false;
    this.scene.add(this.cursor, this.decalPreview);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.bindPointer();
    this.applyTool();
  }

  /** Replaces the shown model. The old one is disposed. */
  setModel(model: PaintModel | undefined) {
    if (this.model) { this.scene.remove(this.model.root); this.model.dispose(); }
    this.model = model;
    if (model) {
      this.scene.add(model.root);
      const bounds = new THREE.Box3().setFromObject(model.root);
      bounds.getSize(this.size);
      bounds.getCenter(this.center);
      this.center.y = bounds.min.y + this.size.y * 0.42;
      this.grid.position.y = bounds.min.y - 0.02;
      const extent = Math.max(this.size.x, this.size.y, this.size.z);
      this.controls.minDistance = extent * 0.2;
      this.controls.maxDistance = extent * 4;
      this.view('oblique');
    }
    this.request();
  }

  view(angle: 'oblique' | 'front' | 'rear' | 'side' | 'other' | 'top') {
    const directions: Record<string, [number, number, number]> = {
      front: [1, 0.14, 0], rear: [-1, 0.14, 0], side: [0, 0.17, 1], other: [0, 0.17, -1], oblique: [0.72, 0.45, 1], top: [0, 1, 0.001],
    };
    const extent = Math.max(this.size.x, this.size.y, this.size.z);
    const distance = extent * 0.62 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) / Math.min(1.4, Math.max(0.7, this.camera.aspect));
    this.controls.target.copy(this.center);
    this.camera.position.set(...directions[angle]).normalize().multiplyScalar(distance).add(this.center);
    this.controls.update();
    this.request();
  }

  /** Updates the controls for the current tool. */
  applyTool() {
    const painting = this.settings.tool !== 'view';
    this.controls.mouseButtons = {
      LEFT: painting ? null : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: painting ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
    };
    this.controls.touches = { ONE: painting ? null : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.renderer.domElement.style.cursor = painting ? 'crosshair' : 'grab';
    const decal = this.settings.decal;
    if (this.settings.tool === 'decal' && decal) {
      const old = this.decalPreview.material.map;
      if (old?.image !== decal.canvas) {
        old?.dispose();
        const texture = new THREE.CanvasTexture(decal.canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        this.decalPreview.material.map = texture;
        this.decalPreview.material.needsUpdate = true;
      }
    }
    if (!painting) { this.cursor.visible = false; this.decalPreview.visible = false; }
    this.request();
  }

  private resize() {
    const width = Math.max(1, this.host.clientWidth), height = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.request();
  }

  request() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.model?.upload();
      this.renderer.render(this.scene, this.camera);
    });
  }

  /** Renders now and returns the view as a PNG data URL. */
  snapshot() {
    const cursor = this.cursor.visible, preview = this.decalPreview.visible, grid = this.grid.visible;
    this.cursor.visible = this.decalPreview.visible = this.grid.visible = false;
    this.model?.upload();
    this.renderer.render(this.scene, this.camera);
    const url = this.renderer.domElement.toDataURL('image/png');
    this.cursor.visible = cursor; this.decalPreview.visible = preview; this.grid.visible = grid;
    this.request();
    return url;
  }

  private pick(clientX: number, clientY: number) {
    const model = this.model;
    if (!model) return undefined;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(pointer, this.camera);
    const hit = this.raycaster.intersectObjects(model.meshes, false)[0];
    if (!hit) return undefined;
    const t = model.triangle(hit);
    if (t === undefined) return undefined;
    const set = model.painter.triangles;
    let normal: Vec3 = [set.normals[t * 3], set.normals[t * 3 + 1], set.normals[t * 3 + 2]];
    // Faces seen from behind (double-sided parts) are painted on the side facing the camera.
    const toCamera = this.raycaster.ray.direction;
    if (normal[0] * toCamera.x + normal[1] * toCamera.y + normal[2] * toCamera.z > 0) normal = [-normal[0], -normal[1], -normal[2]];
    return { point: [hit.point.x, hit.point.y, hit.point.z] as Vec3, normal, triangle: t, clientX, clientY };
  }

  /** Unit vectors in the surface plane for a decal: right follows the screen, turned by the decal angle. */
  private decalAxes(normal: Vec3) {
    const n = new THREE.Vector3(...normal);
    const screenUp = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    let up = screenUp.clone().addScaledVector(n, -screenUp.dot(n));
    if (up.lengthSq() < 1e-6) up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).cross(n);
    up.normalize();
    let right = up.clone().cross(n).normalize();
    const angle = THREE.MathUtils.degToRad(this.settings.decalAngle);
    const r = right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, -Math.sin(angle));
    up = up.multiplyScalar(Math.cos(angle)).addScaledVector(right, Math.sin(angle));
    right = r;
    return { right, up, n };
  }

  private hover(hit: ReturnType<PaintScene['pick']>) {
    const tool = this.settings.tool;
    this.cursor.visible = !!hit && (tool === 'brush' || tool === 'eraser');
    this.decalPreview.visible = !!hit && tool === 'decal' && !!this.settings.decal;
    if (!hit) { this.request(); return; }
    const n = new THREE.Vector3(...hit.normal);
    if (this.cursor.visible) {
      this.cursor.position.set(...hit.point).addScaledVector(n, 0.004);
      this.cursor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      this.cursor.scale.setScalar(this.settings.radius);
      (this.cursor.material as THREE.MeshBasicMaterial).color.set(tool === 'eraser' ? 0xff6655 : 0xffffff);
    }
    const decal = this.settings.decal;
    if (this.decalPreview.visible && decal) {
      const { right, up } = this.decalAxes(hit.normal);
      this.decalPreview.position.set(...hit.point).addScaledVector(n, 0.003);
      this.decalPreview.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n));
      this.decalPreview.scale.set(this.settings.decalSize, this.settings.decalSize * decal.height / decal.width, 1);
    }
    this.request();
  }

  private stamp(hit: NonNullable<ReturnType<PaintScene['pick']>>) {
    const model = this.model!, s = this.settings, painter = model.painter;
    if (s.tool === 'brush') painter.brush(hit.point, hit.normal, s.radius, s.colour, s.opacity, s.hardness);
    else if (s.tool === 'eraser') painter.brush(hit.point, hit.normal, s.radius, undefined, s.opacity, s.hardness);
    this.request();
  }

  /** One-click tools: colour picker, fill and decal. */
  private tap(tool: Tool, hit: NonNullable<ReturnType<PaintScene['pick']>>, clientX: number, clientY: number) {
    const painter = this.model!.painter, s = this.settings;
    if (tool === 'picker') {
      const colour = this.colourAt(hit, clientX, clientY);
      if (colour) this.onPaint({ type: 'pick', colour });
      return;
    }
    if (tool === 'fill') painter.fillPiece(hit.triangle, s.colour, s.opacity);
    else if (tool === 'decal') {
      if (!s.decal) return;
      const { right, up } = this.decalAxes(hit.normal);
      painter.decal(hit.point, hit.normal, [right.x, right.y, right.z], [up.x, up.y, up.z], s.decalSize, s.decal, s.opacity);
    } else return;
    if (painter.commit()) this.onPaint({ type: 'stroke' });
    this.request();
  }

  private bindPointer() {
    const canvas = this.renderer.domElement, signal = this.abort.signal;
    // Fingers on the canvas. A second finger makes the gesture a camera move (pinch or rotate):
    // the stroke the first finger started is taken back, and a pending tap is dropped.
    const fingers = new Set<number>();
    let pendingTap: { pointer: number; x: number; y: number } | undefined;
    canvas.addEventListener('contextmenu', event => event.preventDefault(), { signal });
    canvas.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch') {
        fingers.add(event.pointerId);
        if (fingers.size > 1) {
          pendingTap = undefined;
          if (this.painting) {
            this.painting = undefined;
            this.model?.painter.cancel();
            this.hover(undefined);
            this.request();
          }
          return;
        }
      }
      const tool = this.settings.tool;
      if (tool === 'view' || event.button !== 0 || !event.isPrimary || !this.model) return;
      const hit = this.pick(event.clientX, event.clientY);
      if (!hit) return;
      event.preventDefault();
      if (tool === 'picker' || tool === 'fill' || tool === 'decal') {
        // On touch, wait for the finger to lift: it may still become a two-finger gesture.
        if (event.pointerType === 'touch') pendingTap = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
        else this.tap(tool, hit, event.clientX, event.clientY);
        return;
      }
      canvas.setPointerCapture(event.pointerId);
      this.painting = { pointer: event.pointerId, last: { x: event.clientX, y: event.clientY } };
      this.stamp(hit);
    }, { signal });
    canvas.addEventListener('pointermove', event => {
      if (this.settings.tool === 'view') return;
      const stroke = this.painting;
      if (stroke && stroke.pointer === event.pointerId && stroke.last) {
        // Fill the gap between pointer events with dabs about a third of a brush apart.
        const hit = this.pick(event.clientX, event.clientY);
        const from = stroke.last, dx = event.clientX - from.x, dy = event.clientY - from.y;
        const pixels = Math.hypot(dx, dy);
        const radiusPixels = this.screenRadius(hit?.point);
        const steps = Math.min(12, Math.max(1, Math.ceil(pixels / Math.max(2, radiusPixels * 0.35))));
        for (let i = 1; i < steps; i++) {
          const mid = this.pick(from.x + dx * i / steps, from.y + dy * i / steps);
          if (mid) this.stamp(mid);
        }
        if (hit) this.stamp(hit);
        stroke.last = { x: event.clientX, y: event.clientY };
        this.hover(hit);
        return;
      }
      if (event.pointerType === 'mouse') this.hover(this.pick(event.clientX, event.clientY));
    }, { signal });
    const end = (event: PointerEvent) => {
      fingers.delete(event.pointerId);
      const tap = pendingTap;
      if (tap?.pointer === event.pointerId) {
        pendingTap = undefined;
        const tool = this.settings.tool;
        if (event.type === 'pointerup' && this.model && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 12) {
          const hit = this.pick(event.clientX, event.clientY);
          if (hit) this.tap(tool, hit, event.clientX, event.clientY);
        }
      }
      if (!this.painting || this.painting.pointer !== event.pointerId) return;
      this.painting = undefined;
      if (this.model?.painter.commit()) this.onPaint({ type: 'stroke' });
      this.request();
    };
    canvas.addEventListener('pointerup', end, { signal });
    canvas.addEventListener('pointercancel', end, { signal });
    canvas.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse' && !this.painting) this.hover(undefined); }, { signal });
  }

  /** Approximate on-screen size of the brush radius at a point. */
  private screenRadius(point?: Vec3) {
    if (!point) return 20;
    const distance = this.camera.position.distanceTo(new THREE.Vector3(...point));
    const height = this.renderer.domElement.clientHeight;
    return this.settings.radius / (2 * distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) * height;
  }

  /** Painted colour under the pointer, or else the colour shown on screen. */
  private colourAt(hit: NonNullable<ReturnType<PaintScene['pick']>>, clientX: number, clientY: number): RGB | undefined {
    const model = this.model!, set = model.painter.triangles, t = hit.triangle;
    const layer = model.layers[set.layer[t]];
    // Barycentric position of the hit inside the triangle, to find its layer pixel.
    const p = set.positions, o = t * 9;
    const a = new THREE.Vector3(p[o], p[o + 1], p[o + 2]), b = new THREE.Vector3(p[o + 3], p[o + 4], p[o + 5]), c = new THREE.Vector3(p[o + 6], p[o + 7], p[o + 8]);
    const weights = THREE.Triangle.getBarycoord(new THREE.Vector3(...hit.point), a, b, c, new THREE.Vector3());
    if (weights) {
      const q = set.pixels, s = t * 6;
      const x = Math.floor(q[s] * weights.x + q[s + 2] * weights.y + q[s + 4] * weights.z);
      const y = Math.floor(q[s + 1] * weights.x + q[s + 3] * weights.y + q[s + 5] * weights.z);
      const pixel = (((y % layer.height) + layer.height) % layer.height) * layer.width + ((x % layer.width) + layer.width) % layer.width;
      const painted = model.painter.colourAt(set.layer[t], pixel);
      if (painted) return painted;
    }
    this.cursor.visible = this.decalPreview.visible = false;
    this.model?.upload();
    this.renderer.render(this.scene, this.camera);
    const gl = this.renderer.getContext(), canvas = this.renderer.domElement, rect = canvas.getBoundingClientRect();
    const px = Math.floor((clientX - rect.left) / rect.width * canvas.width), py = Math.floor((1 - (clientY - rect.top) / rect.height) * canvas.height);
    const out = new Uint8Array(4);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
    this.request();
    return out[3] ? [out[0], out[1], out[2]] : undefined;
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.abort.abort();
    this.observer.disconnect();
    this.controls.dispose();
    this.setModel(undefined);
    this.cursor.geometry.dispose();
    (this.cursor.material as THREE.Material).dispose();
    this.decalPreview.geometry.dispose();
    this.decalPreview.material.map?.dispose();
    this.decalPreview.material.dispose();
    this.environment.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
