import * as T from 'three';
import type { Zippable } from 'fflate';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadExteriorModel } from '../shot/exteriorModel';
import { camouflage, fleet as vehicles, setupPicker } from './fleet';
import pinned from './vehicles.json';
import armorModels from './armor.json';
import {
  pickSurface,
  REFIT_LOCK,
  refitMask,
  setupMask,
  setupOf,
  toggled,
  type Refit,
  type SurfaceState,
} from './armor';
import { inked, isWhole, skinZip, type Part } from './skin';
import { partLooks, type Look } from './restore';
import { unwrap, bake, type Atlas } from './atlas';
let atlas: Atlas | undefined;
import {
  BARE,
  chooseHomes,
  clothAt,
  crowdedPlaces,
  markWhole,
  readCloth,
  sightMaps,
  frameOf,
  splitMesh,
  STRANGE,
  WHOLE,
  type Cloth,
  type Homes,
} from './whole';
import { findAgain, findParts, nameOf, otherOnes } from './parts';
import { coverageTexture, coverScratch, coverSurfaces } from './coverage';
import { decalProjector, SPREAD, type Decal, type Placement } from './decals';
import { FLAT, plateNormal, wallsBeside } from './region';
import { SQUARE, surfaceBrush, type Dab, type Ink, type Layer } from './brush';
import { EDGEWAYS } from './sight';
import { extent, isSide, middles, otherSide, turned } from './sides';
import { letteringTexture, type Lettering } from './lettering';
import { fitWidth, pairedPanel, type Pair } from './pairing';
import { kinOf } from './kin';
import { inspectPart, linkedInk } from './preflight';
import { pixelsOf, SHADE, shaded } from './shade';
import { border, isSheer, LAY, isPartlySheer, settle, together, type Below } from './sheer';
import { allot, handOver } from './sheets';
import { makeRenderer, stagePainter, type Move } from './pace';
import { pictureFault, readPicture, wrong } from './pictures';
import { draftStore } from './drafts';
import { coverFiles, fontFiles, keeper, pictureFiles, type Keeper } from './keep';
import {
  adapted,
  ENDING,
  isWritten,
  lazy,
  openProject,
  pack,
  projectFile,
  projectIn,
  shownOnly,
  snapped,
  unpack,
  unpackCovers,
  withCovers,
  type Action,
  type Lock,
  type Saved,
  type SavedDecal,
  type Stroke,
} from './project';
import { compareSkin, facesSeen, lookAround, type Difference, type Views } from './seen';
import { hiddenFaces } from './outside';
import { zonesOf, type Zones } from './zones';
import { readColour, setupInk } from './ink';
import {
  camoMaker,
  isCamo,
  sameBase,
  type Base,
  type Camo,
  type CamoMaker,
  type Picture,
} from './camo';
import { setupCamo } from './camoPanel';
import {
  aircraftPart,
  aircraftZip,
  bare,
  fixedPart,
  layerWidth,
  setApart,
  sharpen,
} from './aircraft';

const get = <E extends HTMLElement = HTMLButtonElement>(id: string) =>
  document.getElementById(id) as E;
const status = get('status'),
  stage = get('stage'),
  color = get<HTMLInputElement>('color'),
  size = get<HTMLInputElement>('size'),
  opacity = get<HTMLInputElement>('opacity'),
  softness = get<HTMLInputElement>('soft'),
  rough = get<HTMLInputElement>('rough'),
  /** The rubber has its own: what was painted thin is mostly meant to go at once. */
  rub = get<HTMLInputElement>('rub');
const requested = new URLSearchParams(location.search).get('vehicle') ?? '';
const id = Object.hasOwn(vehicles, requested) ? (requested as keyof typeof vehicles) : 'ussr_2s38';
// A link to a vehicle that is not there opens the usual one, and the address says so.
const unknown = !!requested && requested !== id;
if (unknown) window.history.replaceState(null, '', location.pathname);
const vehicle = vehicles[id],
  { skins } = vehicle,
  /** Where one can paint, for the messages. */
  surfaces = skins ? '机身' : '车体、炮塔或主炮',
  aboard = skins ? '机上' : '车上',
  /** Phones have little memory for textures. */
  small =
    matchMedia('(pointer: coarse)').matches ||
    ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) < 8;
// Bindings from geometry/<model>/materials.json are specific to each GLB revision.
const bindings: Record<string, Part> = vehicle.bindings;
// A painting is kept as a draft in this browser. Only where that fails, leaving the page loses the work since the last export.
const store = draftStore(id);
let leaving = false,
  exported: Action | undefined,
  keep: Keeper | undefined,
  /** Downloads the painting as a project file. Whether that worked. */
  projectToFile: ((recovery?: boolean) => Promise<boolean>) | undefined;
const unsaved = () => history.length > 0 && history.at(-1) !== exported;
const draftNotice = document.createElement('p'),
  rescue = document.createElement('button');
rescue.type = 'button';
rescue.textContent = '下载工程文件';
draftNotice.className = 'paint-warning';
draftNotice.setAttribute('role', 'status');
draftNotice.hidden = true;
document.querySelector('.paint-panel')!.prepend(draftNotice);
function draftStatus(message: string, failed = false) {
  draftNotice.textContent = message;
  draftNotice.hidden = !message;
  if (failed) {
    draftNotice.append(rescue, ' 含撤销和清空前的记录');
    draftNotice.scrollIntoView({ block: 'nearest' });
  }
}
/** The brush and the switches stay as they are when the page is loaded anew, as for another vehicle. */
const KEPT = 'paint-tools',
  /** The vehicle that was left, if its painting waits there. */
  LEFT = 'paint-left',
  kept = [
    'color',
    'size',
    'opacity',
    'soft',
    'rough',
    'rub',
    'both',
    'way',
    'linked',
    'preview',
  ].map((name) => get<HTMLInputElement>(name));
function keepTools() {
  try {
    sessionStorage.setItem(
      KEPT,
      JSON.stringify(
        Object.fromEntries(
          kept.map((input) => [input.id, input.type === 'checkbox' ? input.checked : input.value]),
        ),
      ),
    );
  } catch {
    /* no storage: they start anew next time */
  }
}
try {
  const last = JSON.parse(sessionStorage.getItem(KEPT) ?? '{}') as Record<string, string | boolean>;
  for (const input of kept) {
    const value = last[input.id];
    if (typeof value === 'boolean') input.checked = value;
    else if (value) input.value = value;
  }
} catch {
  /* no storage: they start anew */
}
// The model takes a while to load; what stands beside the slider must not wait for it.
get('value').textContent = size.value + ' cm';
get<HTMLInputElement>('hex').value = color.value.toUpperCase();
setupPicker(id, change);
/** Opens another vehicle. The painting of this one stays as its draft; where that is impossible, the user is asked. */
async function change(next: string) {
  const page = document.querySelector<HTMLElement>('.paint-app')!;
  if (page.inert || leaving) return;
  page.inert = true;
  try {
    await switchTo(next);
  } finally {
    if (!leaving) page.inert = false;
  }
}
async function switchTo(next: string) {
  const saved = keep?.save(),
    until = (ms: number) =>
      Promise.race([saved, new Promise<undefined>((late) => setTimeout(late, ms))]);
  let stays = await until(1000);
  if (keep && stays === undefined) {
    // A slow computer may take a while for large pictures; that is no reason to lose anything.
    status.textContent = '正在保存草稿，稍等…';
    stays = (await until(30000)) ?? false;
  }
  if (!stays && unsaved()) {
    const answer = await ask('leave');
    if (answer === 'stay') return;
    // A file on the disk keeps it where the browser does not.
    if (answer === 'file' && !(await projectToFile?.())) return;
  }
  leaving = true;
  try {
    if (stays && !get('save').disabled) sessionStorage.setItem(LEFT, vehicle.name);
  } catch {
    /* no storage: nothing is said about it there */
  }
  location.search = '?vehicle=' + encodeURIComponent(next);
}
window.addEventListener('beforeunload', (e) => {
  if (!keep?.flush() && !leaving && unsaved()) e.preventDefault();
});
window.addEventListener('pagehide', () => {
  keepTools();
  keep?.flush();
});
// Phones close a page without asking it once it is out of sight; and in the meantime another tab may have gone on with it.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) keep?.flush();
  else if (!leaving && (await keep?.outdated())) location.reload();
});
function ask(question: 'leave' | 'empty' | 'bring') {
  const dialog = get<HTMLDialogElement>(question);
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise<'stay' | 'go' | 'file'>((done) => {
    dialog.onclose = () => {
      const { returnValue } = dialog;
      done(returnValue === 'go' || returnValue === 'file' ? returnValue : 'stay');
    };
  });
}
for (const dialog of document.querySelectorAll<HTMLDialogElement>('.paint-dialog'))
  dialog.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest('button');
    // A click beside the dialog hits its backdrop, which belongs to the dialog itself.
    const box = dialog.getBoundingClientRect();
    const beside =
      e.clientX < box.left ||
      e.clientX > box.right ||
      e.clientY < box.top ||
      e.clientY > box.bottom;
    if (button?.classList.contains('paint-close') || (e.target === dialog && beside))
      dialog.close();
    else if (button && ['stay', 'go', 'file'].includes(button.value)) dialog.close(button.value);
  });
// Whether the panel goes on below its edge.
{
  const panel = document.querySelector<HTMLElement>('.paint-panel')!,
    more = () =>
      panel.classList.toggle(
        'paint-more',
        panel.scrollTop + panel.clientHeight < panel.scrollHeight - 12,
      );
  panel.addEventListener('scroll', more, { passive: true });
  const watch = new ResizeObserver(more);
  for (const box of [panel, ...panel.children]) watch.observe(box);
}
get('guide').onclick = () => get<HTMLDialogElement>('help').showModal();
document.title = vehicle.name + ' 涂装工坊 | WTWIKI';
get('notice').textContent = '正在加载 ' + vehicle.name;
status.textContent = '正在加载 ' + vehicle.name + ' 外观模型…';
document.querySelectorAll('#help code').forEach((el) => {
  if (el.textContent === 'WTWIKI_2S38') el.textContent = vehicle.folder;
});
if (skins) {
  get('linked').closest('label')!.title = '画一处，用同一块贴图的其他部件也会带上同样的图案';
  get('helpParts').textContent =
    '机身、机翼的每一侧大多可以单独画。旋翼、挂架等几处共用一块贴图的部件，打开“同款部件一起涂”可以画。玻璃不能上色。';
}
get<HTMLAnchorElement>('live').href =
  'https://live.warthunder.com/feed/camouflages/?lang=en&vehicle=' + id;
function partLabel(part: string) {
  if (skins) return aircraftPart(part, skins);
  if (part.endsWith('_body')) return '车体';
  if (part.endsWith('_turret')) return '炮塔';
  if (part.endsWith('_gun')) return '主炮';
  if (part.includes('mount')) return '武器支架';
  if (part.endsWith('_armor_mod')) return '附加装甲包';
  if (part.endsWith('_armor')) return '装甲组件';
  if (/_body_add(armou?r)?$/.test(part)) return '车体附加装甲';
  if (/_turret_add(armou?r)?$/.test(part)) return '炮塔附加装甲';
  if (part.endsWith('_dorchester')) return '多切斯特装甲';
  if (part.endsWith('_net')) return '装甲网';
  return part.replaceAll('_', ' ').toUpperCase();
}
const layers = new Map<Part, Layer>();
function inkTexture({ data, width }: Layer) {
  const texture = new T.DataTexture(data, width, width);
  texture.needsUpdate = true;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  return texture;
}
const textures = new Map<Part, T.DataTexture>();
const masks = new Map<Part, T.DataTexture>();
const highlight = { value: false };
const overlays = new Map<Part, { value: T.Texture | null }>([[WHOLE, { value: null }]]);
/** The paint of the layer over the whole vehicle; nothing until something is painted there. */
const blank = new T.DataTexture(new Uint8Array(4), 1, 1);
blank.needsUpdate = true;
const reviewing = { value: false };
/** Some of the paint lets through what lies below (sheer.ts). */
const sheer = { value: false };
const signals = new Map<string, { value: T.DataTexture }>();
const wholeInk: { value: T.Texture } = { value: blank };
/** What is not dimmed: a piece of the vehicle, from -2 downwards all of one part, or -1 for everything. */
const lit = { value: -1 },
  /** Its counterpart on the other side, if that takes the same colours. */
  litToo = { value: -1 };
/** The standard camouflage below the paint, by the name of its texture in the game. */
const looks = new Map<string, Look>();
/** Where the shaders take that camouflage from, and what they had there first. */
const tiles = new Map<{ value: T.Texture }, T.Texture>(),
  ownTiles = new Map<string, T.Texture>();
/** One colour in its place, if the user wants that. */
let baseTile: T.Texture | undefined;
/** How the tile lies on the vehicle: the game's own twice each way, a pattern for all of it once. */
const TWICE = new T.Vector2(2, -0.5),
  ONCE = new T.Vector2(1, 0),
  baseLay = { value: TWICE };
/** What takes its camouflage from its place in space has no spot on a pattern, only the pattern's ground. */
let groundTile: T.Texture | undefined;
const spotless = new Set<{ value: T.Texture }>();
/** The plain colours of interiors, which no skin replaces, by the name of the material. */
const insides = new Map<string, Look>();
/** Whom that paint and the pictures there are meant for, seen from the middle (whole.ts). */
const inkOwner: { value: T.Texture } = { value: blank },
  decalOwner: { value: T.Texture } = { value: blank },
  /** Where they are measured from, and in which steps. */
  clothMiddle = { value: new T.Vector3() },
  clothSteps = { value: new T.Vector3() };
function openPart(part: Part) {
  if (!textures.has(part)) {
    const width = skins
      ? layerWidth(part, skins, small)
      : part.endsWith('_gun') || part.includes('mount')
        ? 1024
        : 2048;
    const layer: Layer = { width, height: width, data: new Uint8ClampedArray(width * width * 4) };
    layers.set(part, layer);
    masks.set(part, coverageTexture(new Uint8Array(width * width), width));
    textures.set(part, inkTexture(layer));
    overlays.set(part, { value: null });
    signals.set(part, { value: blank });
  }
}
/**
 * Shows the paint on a material. `home` says where its faces are painted, on the layer over the whole vehicle or on their
 * part's texture, and is left out where the vehicle has no coordinates for that layer. `shade`: the part's own texture shows
 * through its paint (shade.ts).
 */
function dress(mat: T.MeshStandardMaterial, part: Part, shade: boolean, home?: 'whole' | 'part') {
  const prior = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => ['skin', part, mat.name, home, shade].join();
  mat.onBeforeCompile = function (shader, renderer) {
    prior.call(this, shader, renderer);
    shader.uniforms.ink = { value: textures.get(part) };
    shader.uniforms.decalLayer = overlays.get(part)!;
    shader.uniforms.uvMask = { value: masks.get(part) };
    shader.uniforms.showMask = highlight;
    shader.uniforms.reviewing = reviewing;
    shader.uniforms.spill = signals.get(part)!;
    shader.uniforms.lit = lit;
    shader.uniforms.litToo = litToo;
    shader.uniforms.sheer = sheer;
    const tint = shade && !!shader.uniforms.exteriorNeutral;
    if (tint) shader.fragmentShader = SHADE + '\n' + shader.fragmentShader;
    const { exteriorTile: tile, exteriorNeutral: neutral } = shader.uniforms;
    if (tile && camouflage(vehicle, mat.name)) {
      if (!tiles.has(tile)) tiles.set(tile, tile.value);
      if (!home) spotless.add(tile);
      tile.value = (home ? baseTile : groundTile) ?? tiles.get(tile)!;
    }
    if (tile && !camouflage(vehicle, mat.name))
      insides.set(mat.name, { tile: tile.value, neutral: neutral.value, lay: TWICE });
    if (home) {
      // The camouflage lies twice over the vehicle (exteriorModel.ts), our paint once.
      const place = 'float coverage = clamp(';
      const twice = 'vExteriorCloth * 2.0 - 0.5';
      if (![place, twice].every((text) => shader.fragmentShader.includes(text)))
        throw Error('模型着色器已更新');
      shader.uniforms.baseLay = baseLay;
      shader.fragmentShader =
        'uniform vec2 baseLay;\n' +
        shader.fragmentShader.replace(twice, 'vExteriorCloth * baseLay.x + baseLay.y');
      ownTiles.set(camouflage(vehicle, mat.name)!, tiles.get(tile)!);
      looks.set(camouflage(vehicle, mat.name)!, {
        tile: tile.value,
        neutral: shader.uniforms.exteriorNeutral.value,
        lay: baseLay.value,
      });
      // Nothing there is ever meant for a face that is painted on its part's texture.
      if (home === 'whole') {
        if (atlas) {
          shader.vertexShader =
            'attribute vec2 editUV; varying vec2 vEdit;\n' +
            shader.vertexShader.replace(
              '#include <uv_vertex>',
              '#include <uv_vertex>\nvEdit=editUV;',
            );
          shader.fragmentShader = 'varying vec2 vEdit;\n' + shader.fragmentShader;
        }
        Object.assign(shader.uniforms, {
          wholeInk,
          wholeDecals: overlays.get(WHOLE),
          inkOwner,
          decalOwner,
          clothMiddle,
          clothSteps,
        });
        shader.fragmentShader =
          'uniform sampler2D wholeInk, wholeDecals, inkOwner, decalOwner;\nuniform vec3 clothMiddle, clothSteps;\n' +
          STRANGE +
          '\n' +
          shader.fragmentShader.replace(
            place,
            `
      // Not on what merely stands before or behind the painted place; the skin puts that right (restore.ts).
      vec2 work=${atlas ? 'vEdit' : 'vExteriorCloth'};
      vec4 wide = texture2D(wholeInk,work);
      if(wide.a>0.&&!strange(inkOwner,work,vExteriorPosition,clothMiddle,clothSteps,vGroup.y)) colour = lay(colour,wide.rgb,wide.a);
      vec4 wideDecal = spread(wholeDecals,work);
      if(wideDecal.a>0.&&!strange(decalOwner,work,vExteriorPosition,clothMiddle,clothSteps,vGroup.y)) colour=lay(colour,sRGBTransferEOTF(vec4(wideDecal.rgb/wideDecal.a,1.)).rgb,wideDecal.a);
      ` + place,
          );
      }
    }
    shader.vertexShader =
      'attribute vec2 paintGroup;\nvarying vec2 vGroup;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\nvGroup=paintGroup;',
      );
    shader.fragmentShader =
      SPREAD +
      LAY +
      '\nuniform sampler2D ink, uvMask, decalLayer, spill; uniform bool showMask, reviewing; uniform float lit, litToo; varying vec2 vGroup;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec4 paint = texture2D(ink, vMapUv);
      if(showMask){
        int m = int(texture2D(uvMask,vMapUv).r*255.0+0.5) & 7;
        ${home === 'whole' ? `if(m>1&&coverage*255.>=${BARE}.) m = 1;` : ''}
        vec3 tint = m>=4 ? vec3(.58,.16,1.) : (m>=2 ? vec3(1.,.16,.035) : vec3(.035,.89,.57));
        if(m>0) diffuseColor.rgb = mix(diffuseColor.rgb,tint,.67);
      }
      vec3 shade = ${tint ? 'shadeOf(sampledDiffuseColor,exteriorNeutral)' : 'vec3(1.)'};
      diffuseColor.rgb = lay(diffuseColor.rgb,min(paint.rgb*shade,1.),paint.a);
      vec4 sticker=spread(decalLayer,vMapUv);
      if(sticker.a>0.) diffuseColor.rgb=lay(diffuseColor.rgb,min(sRGBTransferEOTF(vec4(sticker.rgb/sticker.a,1.)).rgb*shade,1.),sticker.a);
      bool dim = lit>=0. ? abs(vGroup.x-lit)>.5 && abs(vGroup.x-litToo)>.5
        : lit<${REFIT_LOCK}. ? mod(floor((vGroup.y+.5)/exp2(${REFIT_LOCK - 1}.-lit)),2.)<.5
        : lit<-1.5 && abs(lit+2.+${[...layers.keys()].indexOf(part)}.)>.5;
      if(dim) diffuseColor.rgb=mix(diffuseColor.rgb*.35,vec3(.42,.45,.5),.35);
      if(reviewing){
        float risk=texture2D(spill,vMapUv).r;
        if(risk>.1) diffuseColor.rgb=risk>.85?vec3(1.,.01,.38):risk>.5?vec3(.55,.12,1.):vec3(1.,.58,.01);
      }`,
      );
  };
}

/** A picture narrower than this, in metres, is less than two or three texels of the vehicle. */
const THIN = 0.012;
/** To less than this share of its width no picture is shrunk to show all of it. */
const TINY = 0.35;
/** Share of a picture from which on somebody misses it. */
const CUT = 0.015;
/** So many pictures are read at a time. */
const AT_ONCE = 20;
/** Milliseconds for which a stroke is drawn before the next picture. */
const TURN = 12;
/** What lies so much nearer or further away than the stroke, in metres, is not beside it. */
const JUMP = 0.25,
  BESIDE = 0.12;

const history: Action[] = [],
  future: Action[] = [];
/** Frees the memory of an array at once, where the browser can. */
const free = (bytes?: { buffer: ArrayBufferLike }) =>
  (bytes?.buffer as { transfer?(length: number): unknown } | undefined)?.transfer?.(0);
async function start() {
  const { renderer, soft } = makeRenderer();
  let dispose: (() => void) | undefined,
    gone = false;
  // A vehicle takes some hundred megabytes. The browser keeps those of a page that was left until it tidies up, and with a
  // few vehicles in a row that came to several gigabytes.
  window.addEventListener('pagehide', ({ persisted }) => {
    // What the browser keeps for “back” still has the painting, unless one went on to another vehicle.
    if (gone || (persisted && !leaving)) return;
    gone = true;
    renderer.forceContextLoss();
    dispose?.();
    for (const { data, owner } of layers.values()) {
      free(data);
      free(owner);
    }
    for (const mask of masks.values()) free(mask.image.data!);
  });
  window.addEventListener('pageshow', ({ persisted }) => {
    if (persisted && gone) location.reload();
  });
  // Asked for while the model loads. Without an answer there are no drafts, and leaving the page asks first.
  const stored = Promise.all([
    store.load().catch(() => {
      draftStatus('浏览器无法读取草稿 · 请在离开前下载工程文件或导出涂装');
      return undefined;
    }),
    store.receive().catch(() => undefined),
  ]);
  const special = Object.hasOwn(pinned, id);
  const armor = Object.hasOwn(armorModels, id)
    ? (armorModels as Record<string, { source: string; file: string; refits: Refit[] }>)[id]
    : undefined;
  if (armor && armor.source !== vehicle.file) throw Error('防护改装模型版本不匹配');
  const loaded = await loadExteriorModel(
    (skins
      ? '/shot/aircraft/'
      : special
        ? (import.meta.env?.VITE_PAINT_MODELS ?? '/shot/exterior/')
        : '/shot/exterior/') + (armor?.file ?? vehicle.file),
    new AbortController().signal,
  );
  const { model } = loaded;
  ({ dispose } = loaded);
  if (skins) {
    bare(model);
    setApart(model, bindings);
  }
  const materials = new Set<T.MeshStandardMaterial>(),
    /** What no skin can paint: tracks, lenses and the like. */
    plain = new Map<T.MeshStandardMaterial, T.Color>(),
    meshes: T.Mesh[] = [];
  model.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    if (bindings[obj.material.name]) {
      materials.add(obj.material);
      meshes.push(obj);
    } else if (obj.material.color) plain.set(obj.material, obj.material.color.clone());
  });
  for (const mat of materials) openPart(bindings[mat.name]);
  for (const sheet of textures.values()) allot(renderer, sheet);
  if (layers.size !== new Set(Object.values(bindings)).size)
    throw Error('模型材质已更新，请检查贴图映射');
  model.updateMatrixWorld(true);
  // Every modification can be fitted, removed and painted by itself.
  const refits = (armor?.refits ?? []).map(({ id, name }, i) => {
    const row = get('refits').appendChild(
        get<HTMLTemplateElement>('refit').content.firstElementChild!.cloneNode(true) as HTMLElement,
      ),
      fitted = row.querySelector('input')!,
      only = row.querySelector('button')!;
    row.dataset.refit = id;
    row.querySelector('span')!.textContent = name;
    // A net would only cover what is to be painted.
    fitted.checked = id !== 'camouflage_net';
    only.title = '只画' + name;
    only.setAttribute('aria-label', only.title);
    return { id, name, fitted, only, bit: 1 << i };
  });
  const setup = () => setupOf(refits.map(({ fitted }) => fitted.checked));
  get('armor').hidden = !armor;
  // For the shaders: the part (once it is known, for the lock) and the modifications that brought it along.
  for (const mesh of armor ? meshes : []) {
    const count = mesh.geometry.attributes.position.count,
      groups = new Float32Array(count * 2).fill(refitMask(mesh));
    mesh.geometry.setAttribute('paintGroup', new T.BufferAttribute(groups, 2));
  }
  /** What a piece came with. */
  const cameWith = (mesh: T.Object3D) => refits.find(({ bit }) => refitMask(mesh) & bit);
  const labelOf = (mesh: T.Object3D, part: Part) => cameWith(mesh)?.name ?? partLabel(part);
  let zones: Zones | undefined;
  /** The same for a place: an aircraft's wings, tail and rotor share one texture with its fuselage. */
  function placeOf(mesh: T.Mesh, part: Part, point: T.Vector3, normal: T.Vector3) {
    const label = labelOf(mesh, part);
    if (!skins || label !== surfaces) return label;
    zones ??= zonesOf(
      meshes.filter(({ material }) => bindings[(material as T.Material).name] === part),
      vehicle.kind === 'heli',
      // From beyond the other face, as that one shows only from outside.
      (at, out, most) =>
        single
          .cast(new T.Ray(at.clone().addScaledVector(out, -most), out), setup())
          .some(({ distance }) => distance < most - 0.01),
    );
    return zones(point, normal, (mesh.material as T.Material).name);
  }
  /** The materials with a spot for each of their faces on the layer over the whole vehicle. */
  const layered = new Set<string>(),
    /** The parts of them: their own texture shows through the paint. */
    tinted = new Set<Part>();
  const frame = frameOf(model);
  clothMiddle.value.copy(frame.middle);
  clothSteps.value.copy(frame.steps);
  const homes: Homes = new Map(),
    marksOf = (part: Part) => masks.get(part)!.image as { data: Uint8Array; width: number };
  const fittedIn = (state: number) => (mesh: T.Object3D) => !!(setupMask(mesh) & state);
  /** Inner walls that share their texture with the fuselage would take away much of it. */
  const hidden = skins && hiddenFaces(renderer, model, small ? 512 : 1024);
  function mark(which: (mesh: T.Mesh) => boolean) {
    const scratch = coverScratch(Math.max(...[...layers.values()].map(({ width }) => width)));
    for (const [part, mask] of masks) {
      if (part === WHOLE) continue;
      const { data, width } = marksOf(part);
      coverSurfaces(
        data,
        width,
        meshes.filter(
          (mesh) => bindings[(mesh.material as T.Material).name] === part && which(mesh),
        ),
        scratch,
        hidden,
      );
      mask.needsUpdate = true;
    }
  }
  function applySetup() {
    model.traverse((obj) => {
      if (obj.userData.paintGroup) obj.visible = fittedIn(setup())(obj);
    });
    marked = 0;
    markAs(setup());
  }
  /** The setup that the marks stand for: once in a while a stroke is worked out again that was drawn with another one. */
  let marked = setup();
  function markAs(state: number) {
    if (state === marked) return;
    marked = state;
    mark(fittedIn(state));
    if (!homes.size) return;
    const { data, width } = marksOf(WHOLE);
    markWhole(data, width, homes, fittedIn(state));
    masks.get(WHOLE)!.needsUpdate = true;
  }
  /** The marks of one texture in a certain setup. */
  function marksIn(state: number, part: Part) {
    const { data, width } = marksOf(part);
    if (state === marked) return data.slice();
    const found = new Uint8Array(data.length);
    if (part === WHOLE) markWhole(found, width, homes, fittedIn(state));
    else
      coverSurfaces(
        found,
        width,
        meshes.filter((mesh) => bindings[material(mesh).name] === part && fittedIn(state)(mesh)),
        undefined,
        hidden,
      );
    return found;
  }
  const material = (mesh: T.Mesh) => mesh.material as T.MeshStandardMaterial,
    cloths = new Map<T.Texture, Cloth>();
  function clothOf(mesh: T.Mesh) {
    const map = material(mesh).map!;
    if (!cloths.has(map)) cloths.set(map, readCloth(map.image as ImageBitmap));
    return cloths.get(map)!;
  }
  /** Rubber and bare metal: the layer over the whole vehicle does not show there, and their texture shows elsewhere too. */
  function isBare(mesh: T.Mesh, uv?: T.Vector2) {
    if (!uv || !layered.has(material(mesh).name)) return false;
    const { x, y } = uv.clone().applyMatrix3(material(mesh).map!.matrix);
    return clothAt(clothOf(mesh), x, y) < BARE;
  }
  // What shares its texture goes to the layer over the whole vehicle, with any of the vehicle's fittings.
  mark(() => true);
  {
    // All faces of a material have the coordinates of the layer, or none of them is painted there.
    const wide = new Set(
      [...materials].filter(
        (mat) =>
          camouflage(vehicle, mat.name) &&
          meshes.every((mesh) => mesh.material !== mat || mesh.geometry.attributes.uv1),
      ),
    );
    const able = new Map(
      meshes
        .filter((mesh) => wide.has(material(mesh)))
        .map((mesh) => [mesh, masks.get(bindings[material(mesh).name])!]),
    );
    for (const mat of wide) {
      mat.map!.updateMatrix();
      layered.add(mat.name);
      tinted.add(bindings[mat.name]);
    }
    const crowded = crowdedPlaces(renderer, model, able),
      twins = new Map<T.Material, T.MeshStandardMaterial>();
    for (const mesh of able.keys()) {
      const { data, width } = marksOf(bindings[material(mesh).name]),
        own = chooseHomes(mesh, data, width, clothOf(mesh), crowded);
      if (!own) continue;
      // Both halves look alike but for the layer.
      const far = splitMesh(mesh, own),
        mat = material(mesh);
      if (!twins.has(mat)) {
        const twin = mat.clone();
        twin.onBeforeCompile = mat.onBeforeCompile;
        twins.set(mat, twin);
      }
      far.material = twins.get(mat)!;
      if (far !== mesh) meshes.push(far);
      homes.set(far, new Uint8Array(far.geometry.index!.count / 3).fill(1));
    }
    const shows = (mat: T.Material) => tinted.has(bindings[mat.name]);
    for (const mat of materials)
      dress(mat, bindings[mat.name], shows(mat), wide.has(mat) ? 'part' : undefined);
    for (const mat of twins.values()) dress(mat, bindings[mat.name], shows(mat), 'whole');
    for (const mat of twins.values()) materials.add(mat);
  }
  if (homes.size) {
    const width = Math.min(renderer.capabilities.maxTextureSize, small ? 2048 : 4096);
    atlas = unwrap(homes, width);
    get('atlasInfo').textContent = atlas
      ? '独立 UV · ' +
        atlas.patches.length +
        ' 个绘制区域 · 编辑密度 ' +
        Math.round(atlas.scale * 100) +
        '%'
      : '独立 UV 空间不足 · 使用原始迷彩坐标';
    get('trimRow').hidden = !atlas;
    get<HTMLInputElement>('trimSpill').onchange = () => {
      clearReview();
      exported = undefined;
      keep?.touch();
    };
    layers.set(WHOLE, {
      width,
      height: width,
      data: new Uint8ClampedArray(width * width * 4),
      owner: new Uint8Array(width * width * 4),
    });
    masks.set(WHOLE, coverageTexture(new Uint8Array(width * width), width));
  }
  if (armor) applySetup();
  else if (homes.size) markWhole(marksOf(WHOLE).data, marksOf(WHOLE).width, homes, () => true);
  for (const [i, refit] of refits.entries()) {
    // Spare tracks and the like take no colour.
    refit.only.hidden = !meshes.some((mesh) => refitMask(mesh) & refit.bit);
    refit.fitted.onchange = () => {
      applySetup();
      // Nothing of the locked part is left to paint on.
      const { mounted, within } = single.surface;
      if (locked !== undefined && !mounted.some((on, id) => on & setup() && within(id, locked!))) {
        chosen = undefined;
        setLock();
      }
      status.textContent = (refit.fitted.checked ? '已装上' : '已卸下') + refit.name;
      showZone();
      zone.title = '';
      update();
    };
    refit.only.onclick = () => {
      if (!refit.fitted.checked) refit.fitted.click();
      findGroups();
      chosen = { name: refit.name, refit: i };
      setLock(true);
      reveal(refit.bit);
    };
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, skins ? 0.06 : 0.03, skins ? 500 : 150);
  const canvas = renderer.domElement;
  const marks = new Map([...masks.keys()].map((part) => [part, marksOf(part).data])),
    /** Every place for itself, as far as the game allows. */
    single = surfaceBrush(model, bindings, layers, marks, homes);
  let every = homes.size ? undefined : single;
  /** The parts' own textures alone: what is painted on one wheel shows on all of them. */
  function repeating() {
    if (!every) {
      every = surfaceBrush(model, bindings, layers, marks);
      every.surface.group = single.surface.group;
    }
    return every;
  }
  const linked = get<HTMLInputElement>('linked'),
    brush = () => (linked.checked ? repeating() : single);
  const projector = decalProjector(
    renderer,
    (d) => (d.linked ? repeating() : single).surface,
    layers,
    masks,
    armor && marksIn,
    frame,
    wheelAt,
  );
  stage.append(canvas);
  const controls = new OrbitControls(camera, canvas);
  controls.mouseButtons.RIGHT = T.MOUSE.ROTATE;
  controls.mouseButtons.MIDDLE = T.MOUSE.PAN;
  controls.minDistance = 0.5;
  controls.maxDistance = skins ? 160 : 48;
  controls.zoomToCursor = true;
  const light = new T.DirectionalLight(0xfff6ed, 2.4);
  // It stands behind whoever looks, so that a colour is as bright on one side of the vehicle as on the other.
  scene.onBeforeRender = (_, __, eye) => {
    const { x, z } = eye.getWorldDirection(new T.Vector3()).negate(),
      level = Math.hypot(x, z) || 1;
    light.position.set((x / level) * 5, 6, (z / level) * 5);
    light.updateMatrixWorld();
  };
  scene.add(model, light, new T.HemisphereLight(0xffffff, 0xc3c9da, 2.1));
  if (skins) {
    // Wings are looked at from below as well.
    const glow = new T.DirectionalLight(0xffffff, 1.7);
    glow.position.set(-2, -6, -2);
    scene.add(glow);
  }
  const box = new T.Box3().setFromObject(model),
    center = box.getCenter(new T.Vector3()),
    span = box.getSize(new T.Vector3());
  const grid = new T.GridHelper(32, 32, 0x899bad, 0x899bad);
  grid.material.transparent = true;
  grid.material.opacity = 0.13;
  grid.position.y = box.min.y - 0.02;
  scene.add(grid);
  const opposite = get<HTMLElement>('opposite'),
    preview = get<HTMLInputElement>('preview');
  const second = camera.clone();
  const descriptions = {
    mirror: '两侧共用 · 不能单独画',
    shared: '多处共用 · 不能单独画',
    single: '独立区域 · 适合文字',
    unknown: '边缘 · 无法判断',
  };
  const zone = get('zone');
  function showZone(text = '移到模型上查看落笔位置', kind: keyof typeof descriptions = 'unknown') {
    if (zone.textContent !== text) zone.textContent = text;
    zone.dataset.kind = kind;
  }
  showZone();
  get<HTMLInputElement>('highlight').onchange = () => {
    highlight.value = get<HTMLInputElement>('highlight').checked;
    get('key').hidden = !highlight.value;
    render();
  };
  function showOpposite() {
    for (const frame of stage.querySelectorAll<HTMLElement>('.paint-opposite'))
      frame.hidden = !preview.checked;
  }
  showOpposite();
  preview.onchange = () => {
    showOpposite();
    render();
  };
  function theme() {
    grid.material.opacity = document.documentElement.dataset.theme === 'dark' ? 0.13 : 0.26;
    render();
  }
  new MutationObserver(theme).observe(document.documentElement, {
    attributeFilter: ['data-theme'],
  });
  const painter = stagePainter(renderer, scene, soft, {
    prepare(whole) {
      refresh();
      if (whole) projector.settle();
      return projector.isCoarse();
    },
    main() {
      camera.updateMatrixWorld();
      return { camera, x: 0, y: 0, width: stage.clientWidth, height: stage.clientHeight };
    },
    other() {
      const { offsetLeft: x, offsetTop: y, offsetWidth: width, offsetHeight: height } = opposite;
      if (!preview.checked || !width || !height) return;
      second.aspect = width / height;
      second.updateProjectionMatrix();
      // Reflect the viewpoint across the vehicle, keeping text in game orientation.
      second.position.copy(camera.position);
      second.position.z *= -1;
      const target = controls.target.clone();
      target.z *= -1;
      second.lookAt(target);
      second.updateMatrixWorld();
      return { camera: second, x, y: stage.clientHeight - y - height, width, height };
    },
    aside(draw) {
      const show = highlight.value;
      highlight.value = false;
      draw();
      highlight.value = show;
    },
  });
  /** Draws the stage anew; `move`: only what moves just now, the rest of it follows (pace.ts). */
  function render(move?: Move) {
    painter.render(move);
  }
  controls.addEventListener('change', () => render('view'));
  get('cover').disabled = false;
  get('cover').onclick = async () => {
    await baseReady();
    const width = 1920,
      height = 1080;
    const shot = camera.clone();
    shot.aspect = width / height;
    shot.updateProjectionMatrix();
    // Fit the actual silhouette in camera space, including the gun and antennas.
    const rotation = shot.quaternion.clone().invert();
    const bounds = new T.Box3(),
      point = new T.Vector3();
    const tan = Math.tan(T.MathUtils.degToRad(shot.fov / 2)) * 0.9;
    let distance = -Infinity;
    const pivot = new T.Vector3();
    for (const fit of [false, true]) {
      model.traverseVisible((obj) => {
        if (!(obj instanceof T.Mesh)) return;
        const position = obj.geometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
          point
            .fromBufferAttribute(position, i)
            .applyMatrix4(obj.matrixWorld)
            .applyQuaternion(rotation);
          if (!fit) bounds.expandByPoint(point);
          else
            distance = Math.max(
              distance,
              point.z +
                Math.max(Math.abs(point.y - pivot.y), Math.abs(point.x - pivot.x) / shot.aspect) /
                  tan,
            );
        }
      });
      if (!fit) bounds.getCenter(pivot);
    }
    shot.position.set(pivot.x, pivot.y, distance).applyQuaternion(shot.quaternion);
    const oldSize = renderer.getSize(new T.Vector2()),
      ratio = renderer.getPixelRatio(),
      show = highlight.value,
      dimmed = lit.value;
    try {
      lit.value = -1;
      grid.visible = false;
      highlight.value = false;
      finishSheets();
      renderer.setPixelRatio(soft ? 2 : 1);
      renderer.setSize(width, height, false);
      renderer.render(scene, shot);
      const output = document.createElement('canvas');
      output.width = width;
      output.height = height;
      const ctx = output.getContext('2d')!;
      const bg = ctx.createRadialGradient(960, 470, 0, 960, 470, 1150);
      bg.addColorStop(0, '#657786');
      bg.addColorStop(1, '#17212b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(canvas, 0, 0, width, height);
      output.toBlob((blob) => {
        if (!blob) {
          status.textContent = '封面生成失败';
          return;
        }
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = vehicle.folder + '_cover.png';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        status.textContent = '已生成封面 · 1920 × 1080';
      });
    } finally {
      grid.visible = true;
      highlight.value = show;
      lit.value = dimmed;
      renderer.setSize(oldSize.x, oldSize.y, false);
      renderer.setPixelRatio(ratio);
      render();
    }
  };
  const angles = [
    [0.72, 0.42, 1],
    [0, 0.08, -1],
    [0, 0.08, 1],
    [1, 0.12, 0],
    [0, 1, 0.001],
    [0, -1, 0.001],
  ];
  let angle = 0;
  const views = get('views').querySelectorAll('button');
  // Wings are painted from below as well.
  views[5].hidden = !skins;
  function view(i: number) {
    angle = i;
    views.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    controls.target.copy(center);
    const width = i === 3 ? span.z : skins && !i ? Math.max(span.x, span.z) : span.x;
    const distance = Math.max(width / camera.aspect, i > 3 ? span.z : span.y * 1.25) * 2 + 0.7;
    camera.position.fromArray(angles[i]).normalize().multiplyScalar(distance).add(center);
    controls.update();
    render();
  }
  views.forEach((b, i) => b.addEventListener('click', () => view(i)));
  /** Turns the vehicle if what a modification brings along is out of sight, like a mine plate below the hull. */
  function reveal(bit: number) {
    const spots: T.Vector3[] = [],
      own = new T.Box3();
    for (const mesh of meshes) {
      if (!(refitMask(mesh) & bit)) continue;
      own.expandByObject(mesh);
      const { position } = mesh.geometry.attributes;
      for (let k = 0; k < 12; k++)
        spots.push(
          new T.Vector3()
            .fromBufferAttribute(position, Math.floor(((k + 0.5) / 12) * position.count))
            .applyMatrix4(mesh.matrixWorld),
        );
    }
    const step = Math.max(1, Math.floor(spots.length / 40)),
      some = spots.filter((_, i) => i % step === 0);
    const inSight = some.filter((spot) => {
      const point = spot.clone().project(camera);
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return false;
      ray.setFromCamera(new T.Vector2(point.x, point.y), camera);
      const hit = pickSurface(ray.intersectObject(model, true), setup())?.hit;
      return hit && refitMask(hit.object) & bit;
    });
    if (inSight.length > some.length * 0.1) return;
    // From the middle of the vehicle outwards through it, a little from the side.
    const way = own.getCenter(new T.Vector3()).sub(center).divide(span);
    if (way.length() < 0.08) way.set(0.3, -0.5, 0);
    way.z += 0.25;
    angle = -1;
    views.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    controls.target.copy(own.getCenter(new T.Vector3()));
    const distance = Math.max(2.5, own.getSize(new T.Vector3()).length() * 1.7);
    camera.position.copy(controls.target).addScaledVector(way.normalize(), distance);
    controls.update();
    render();
  }
  // Turned by hand: no fixed view any more, and a new window size keeps the angle.
  controls.addEventListener('start', () => {
    angle = -1;
    views.forEach((b) => b.setAttribute('aria-pressed', 'false'));
  });
  function resize() {
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    if (angle < 0) render();
    else view(angle);
  }
  resize();
  theme();
  new ResizeObserver(resize).observe(stage);
  let mode = 0;
  const tools = document.querySelectorAll('#tools button');
  tools.forEach((b, i) =>
    b.addEventListener('click', () => {
      mode = i;
      get('brushBox').hidden = mode > 1;
      get('brushTitle').textContent = mode ? '橡皮擦' : '画笔';
      for (const row of ['inkRow', 'opacityRow', 'softRow', 'roughRow'])
        get(row).hidden = mode === 1;
      get('baseRow').hidden = mode === 1 || !homes.size;
      get('camoBox').hidden = mode !== 0 || !homes.size;
      get('rubRow').hidden = mode !== 1;
      get('turnBox').hidden = mode !== 2;
      if (mode === 3 && !decals.length) status.textContent = '请先添加文字或图片';
      tools.forEach((el) => el.setAttribute('aria-pressed', String(b === el)));
      syncDecals(false);
      showTool();
    }),
  );
  function showTool() {
    canvas.style.cursor =
      choosing && mode > 1 ? 'pointer' : ['crosshair', 'crosshair', 'grab', 'move'][mode];
    if (!choosing) return;
    get('lockName').textContent = mode > 1 ? '点选部件' : '在部件上直接画';
    status.textContent =
      (mode > 1 ? '点一下' + aboard + '的部件' : '在部件上直接落笔') + '，之后只会画在它上面';
  }
  const swatches = get('swatches');
  const code = get<HTMLInputElement>('hex');
  color.oninput = () => {
    const now = color.value.toUpperCase();
    if (document.activeElement !== code) code.value = now;
    for (const b of swatches.children)
      b.setAttribute('aria-pressed', String((b as HTMLElement).title === now));
  };
  code.oninput = () => {
    const value = readColour(code.value);
    if (!value) return;
    color.value = value;
    color.oninput!(new Event('input'));
  };
  code.onfocus = () => code.select();
  code.onblur = () => (code.value = color.value.toUpperCase());
  code.onkeydown = (e) => {
    if (e.key === 'Enter') code.blur();
  };
  // Signal colours, then usual colours of camouflage.
  const usual = [
    '#ff5043',
    '#ff8b2c',
    '#ffbf42',
    '#4fb36a',
    '#488df6',
    '#f9f8ed',
    '#202127',
    '#647953',
    '#3f4a35',
    '#8b8455',
    '#c5b283',
    '#7a5a3c',
    '#53422f',
    '#7d868c',
  ];
  setupInk(
    [
      color,
      get<HTMLInputElement>('fill'),
      get<HTMLInputElement>('outline'),
      ...document.querySelectorAll<HTMLInputElement>('#camoInks input'),
    ],
    // Red as on stars and crosses, and pure black and white, which markings have.
    ['#c8102e', '#ffffff', '#000000', '#0b4ea2', ...usual.slice(0, 5), ...usual.slice(7)],
  );
  for (const hex of usual) {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.background = hex;
    b.title = hex.toUpperCase();
    b.onclick = () => {
      color.value = hex;
      color.oninput!(new Event('input'));
    };
    swatches.append(b);
  }
  color.oninput(new Event('input'));
  // Wings are large.
  if (skins) size.max = '200';
  size.oninput = () => {
    get('value').textContent = size.value + ' cm';
  };
  size.oninput(new Event('input'));
  for (const input of [opacity, softness, rough, rub]) {
    input.oninput = () => {
      get(input.id + 'Text').textContent = input.value + '%';
    };
    input.oninput(new Event('input'));
  }
  function warnings() {
    if (!armor) return;
    const active = setup();
    const notices = new Set<string>();
    const change = ({ name, fitted }: (typeof refits)[number]) =>
      (fitted.checked ? '卸下' : '装上') + name;
    function note(surface: SurfaceState | undefined, name: string) {
      if (!surface) return;
      if (!(surface.mountedIn & active)) notices.add(name + '所在部件已拆下或替换');
      else if (!(surface.visibleIn & active)) notices.add(name + '在落笔视角被遮挡');
      else
        for (const [i, refit] of refits.entries()) {
          const other = toggled(active, i);
          // What belongs to a modification naturally goes with it.
          if (surface.visibleIn & other || (refit.fitted.checked && !(surface.mountedIn & other)))
            continue;
          notices.add(name + change(refit) + '后可能不可见');
        }
    }
    for (const d of decals) note(d.placement?.surface, '贴花 ' + d.id + ' ');
    for (let i = history.length - 1; i >= 0 && !history[i].clear; i--) {
      const a = history[i];
      if ('cover' in a && !a.erase) note(a.surface, '部分笔迹');
    }
    get('warnings').textContent = [...notices].join('。');
  }
  function lookForSheer() {
    sheer.value =
      decals.some((d) => d.placement && isSheer(d)) ||
      sinceClear().some((action) => 'cover' in action && isSheer(action));
  }
  let checkedStatus = '';
  /** `move`: where on the stage something changed, if that is known. */
  function update(move?: Move) {
    clearReview();
    const before = sheer.value;
    lookForSheer();
    // All paint is mixed in another way from now on.
    if (sheer.value !== before) render();
    warnings();
    get('undo').disabled = !history.length;
    get('redo').disabled = !future.length;
    get('clear').disabled = !history.length || !!history.at(-1)?.clear;
    get('save').disabled =
      !base &&
      !decals.some((d) => d.placement) &&
      !history
        .slice(history.map((s) => !!s.clear).lastIndexOf(true) + 1)
        .some((s) => 'cover' in s && !s.erase);
    get('inspect').disabled = get('save').disabled;
    keep?.touch();
    render(move);
  }
  let ownerTexture: T.DataTexture | undefined;
  /** Hands the painted squares to the graphics card, once for all dabs before the next picture. */
  function refresh() {
    for (const [part, squares] of [...single.changes(), ...(every?.changes() ?? [])]) {
      const layer = layers.get(part)!;
      if (!textures.has(part)) {
        const texture = inkTexture(layer);
        textures.set(part, texture);
        wholeInk.value = texture;
        ownerTexture = new T.DataTexture(layer.owner!, layer.width, layer.height);
        inkOwner.value = ownerTexture;
        allot(renderer, texture);
        allot(renderer, ownerTexture);
      }
      handOver(renderer, textures.get(part)!, squares);
      if (part === WHOLE) handOver(renderer, ownerTexture!, squares);
    }
  }
  /** Before the graphics card is asked for anything but the stage: it has all of the paint and the decals, exactly. */
  function finishSheets() {
    refresh();
    if (laying !== undefined) projectDecals();
    projector.settle();
    lookForSheer();
  }
  const sides = otherSide(single.find, single.look),
    both = get<HTMLInputElement>('both'),
    way = get<HTMLSelectElement>('way');
  /** Broad strokes are camouflage and have their place; thin ones may be writing. In centimetres. */
  const BROAD = 20,
    showWay = () => (get('wayRow').hidden = !both.checked);
  showWay();
  /** How many pieces of a stroke end on something that takes colour of its own. */
  const own = (path: Dab[]) => path.filter(({ loose }) => !loose).length;
  /** Works out the other side of every stroke drawn with both sides on. Whether anything changed. */
  function mirrorStrokes(strokes: Stroke[]) {
    const drawn = strokes.filter((stroke) => stroke.path),
      turning = drawn.filter(({ mirror }) => !mirror);
    let changed = false;
    const extents = turning.map(({ path, erase }) => {
      const { only = -1 } = path![0];
      return {
        ...extent(path!, erase),
        lock: only < 0 ? undefined : Math.min(only, counterpart(only) ?? only),
      };
    });
    const middleOf = new Map(middles(extents).map((middle, i) => [turning[i], middle]));
    for (const stroke of drawn) {
      const middle = middleOf.get(stroke) ?? 0;
      if (stroke.copy && Math.abs(stroke.copy.middle - middle) < 0.001) continue;
      stroke.copy = copyAt(stroke, middle);
      changed = true;
    }
    markAs(setup());
    return changed;
  }
  /**
   * What a stroke gives on the other side, on the vehicle as it was fitted out then: turned about a middle, or reflected if it
   * is meant so, or if it would miss the vehicle otherwise, as one along a barrel or a swept wing does.
   */
  function copyAt(stroke: Stroke, middle: number): NonNullable<Stroke['copy']> {
    markAs(stroke.surface!.setup);
    function lay(mirror: boolean) {
      const path = sides.across(stroke.path!, middle, counterpart, mirror);
      return { mirror, path, share: own(path) / own(stroke.path!) };
    }
    let found = lay(!!stroke.mirror);
    if (!found.mirror && found.share < 0.9) {
      const straight = lay(true);
      if (straight.share > found.share + 0.1) found = straight;
    }
    const { mirror, path, share } = found;
    return { middle, mirror, cover: single.trace(path), share };
  }
  /** The rubber goes to the other side the way that what it rubs out went there. */
  function wayBelow({ path, mirror }: Stroke, strokes: Stroke[]) {
    const here = extent(path!, true);
    const below = [...strokes].reverse().find((stroke) => {
      if (stroke.erase || !stroke.path || !stroke.copy) return;
      const there = extent(stroke.path, false),
        { middle, mirror } = stroke.copy,
        turned = there.side !== here.side && !mirror,
        left = turned ? 2 * middle - there.right : there.left,
        right = turned ? 2 * middle - there.left : there.right;
      return (
        there.top === here.top &&
        left < here.right &&
        right > here.left &&
        there.low < here.high &&
        there.high > here.low
      );
    });
    return below ? below.copy!.mirror : mirror;
  }
  const withCopies = (strokes: Stroke[]): Ink[] =>
    strokes.flatMap((stroke) => {
      const { cover, copy } = stroke;
      if (!copy) return [stroke];
      return isSheer(stroke)
        ? [{ ...stroke, cover: together(cover, copy.cover) }]
        : [stroke, { ...stroke, cover: copy.cover }];
    });
  const sinceClear = () => history.slice(history.map((s) => !!s.clear).lastIndexOf(true) + 1);
  /** Shows a finished stroke on the other side as well; its drawing may move there to stay centred. */
  function finishStroke({ ink: stroke, missed }: Drawing) {
    if (!stroke.path || !stroke.surface) return;
    const strokes = sinceClear().filter((action): action is Stroke => 'cover' in action),
      before = strokes.map(({ copy }) => copy);
    if (stroke.erase) stroke.mirror = wayBelow(stroke, strokes);
    if (mirrorStrokes(strokes)) {
      const inks = withCopies([stroke]);
      // Mostly only the copy of this last stroke is new, and lies over all the others.
      if (
        inks.length === 2 &&
        !stroke.erase &&
        strokes.every((one, i) => one === stroke || one.copy === before[i])
      )
        single.lay(inks[1]);
      else single.replay(withCopies(strokes));
    }
    update();
    const reached = [...stroke.copy!.cover.values()].some(({ texels }) => texels.length);
    status.textContent =
      (stroke.erase ? '已擦除' : '已绘制') +
      (!reached
        ? ' · 另一侧这里不能单独上色，未同步'
        : stroke.copy!.share < 1
          ? ' · 另一侧部分同步，部分位置没有对应漆面'
          : missed?.size
            ? ' · 另一侧已同步可绘部分'
            : ' · 另一侧已同步');
  }
  /** Why nothing is painted at a place whose texture shows elsewhere too, and what to do. */
  function refusal(kind: string, point: T.Vector3, normal: T.Vector3, name = '这里') {
    const free = '打开“同款部件一起涂”可以画';
    if (kind !== 'mirror') return name + '的贴图多处共用 · ' + free;
    const found = isSide(normal) && sides.nearest(point, normal, setup());
    return (
      name +
      '两侧共用贴图，画了会反着出现在另一侧 · ' +
      (found
        ? `向${skins ? '机' : '车'}${found.toward > 0 ? '头' : '尾'}约 ${found.metres.toFixed(1)} 米可以单独画，或`
        : '') +
      free
    );
  }
  /** What lies below all paint, if it is not the vehicle's own camouflage. */
  let base: Base = '';
  const baseOf = (actions: Action[]) =>
    actions.reduce<Base>((now, action) => ('decals' in action ? (action.base ?? now) : now), '');
  /** One colour to lay under everything. */
  function plainTile(colour: string) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 8;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, 8, 8);
    const tile = new T.CanvasTexture(canvas);
    tile.colorSpace = T.SRGBColorSpace;
    tile.wrapS = tile.wrapT = T.RepeatWrapping;
    return tile;
  }
  function pictureTile(picture: Picture) {
    const tile = inkTexture(picture);
    tile.generateMipmaps = true;
    tile.minFilter = T.LinearMipmapLinearFilter;
    tile.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return tile;
  }
  /** Gives everything that takes camouflage this one, or its own again. */
  function layBase(tile?: T.Texture, ground = tile) {
    const last = new Set([baseTile, groundTile]);
    baseTile = tile;
    groundTile = ground;
    baseLay.value = isCamo(base) ? ONCE : TWICE;
    for (const [uniform, own] of tiles)
      uniform.value = (spotless.has(uniform) ? groundTile : baseTile) ?? own;
    for (const [name, look] of looks) {
      look.tile = baseTile ?? ownTiles.get(name)!;
      look.lay = baseLay.value;
    }
    for (const old of last) if (old !== tile && old !== ground) old?.dispose();
    render();
  }
  let made: CamoMaker | undefined, making: Promise<CamoMaker> | undefined;
  // The camouflage preview and the export check both inspect the same
  // 74 views when all fittings are mounted. Share only that configuration.
  let previewSight:
    | {
        setup: number;
        faces: ReturnType<typeof facesSeen>;
        progress?: (share: number) => Promise<void>;
      }
    | undefined;
  /** When somebody last did something on the stage. */
  let stirred = -Infinity;
  for (const kind of ['pointermove', 'pointerdown', 'pointerup', 'wheel'])
    stage.addEventListener(kind, () => (stirred = performance.now()), { passive: true });
  /** Between two pieces of what can wait: nothing of it while somebody paints, unless a pattern is asked for. */
  const calm = async () => {
    while (!gone && !urgent && !isCamo(base) && (busy() || performance.now() - stirred < 700))
      await new Promise((done) => setTimeout(done, 100));
    await breathe();
  };
  /** What draws the patterns. It takes a moment to learn which faces show. */
  const maker = () => {
    making ??= (async () => {
      await calm();
      const off: T.Object3D[] = [];
      // With all of the vehicle's modifications: the pattern stays the same when one of them is taken off.
      model.traverse((obj) => {
        if (!obj.visible && obj.userData.paintGroup) off.push(obj);
      });
      for (const obj of off) obj.visible = true;
      const state = setup();
      const looking =
        !off.length && lastSight?.setup === state
          ? Promise.resolve(lastSight.faces)
          : facesSeen(renderer, model, async (share) => {
              // Background preview work must not compete with a stroke or drag.
              while (!gone && !urgent && (active || drag !== undefined))
                await new Promise((done) => setTimeout(done, 80));
              if (previewSight?.progress) await previewSight.progress(share);
              else await breathe();
            });
      if (!off.length) {
        previewSight = { setup: state, faces: looking };
        looking.catch(() => {
          if (previewSight?.faces === looking) previewSight = undefined;
        });
      }
      // By now it has a copy of everything.
      for (const obj of off) obj.visible = false;
      const own = await camoMaker(
        renderer,
        meshes.filter((mesh) => layered.has(material(mesh).name)),
        frame.middle,
        await looking,
        calm,
      );
      await calm();
      await own.warm();
      return (made = own);
    })();
    // Whatever went wrong: the next one tries again.
    making.catch(() => (making = undefined));
    return making;
  };
  /** The side of the coarse picture. */
  const SKETCH = soft ? 512 : 1024;
  /** The finished picture of the pattern, or what it still takes; a coarse one shows until then. */
  let finishing: Promise<void> | undefined,
    finished = false,
    /** Somebody waits for it. */
    urgent = false,
    turn = 0;
  async function finishBase(camo: Camo, mine: number) {
    const wanted = () => mine === turn && !gone,
      /** Not while something moves on the stage. */
      free = async () => {
        while (wanted() && !urgent && busy()) await new Promise((done) => setTimeout(done, 120));
        await breathe();
        return wanted();
      };
    if (!made) {
      const own = await maker();
      if (!wanted()) return;
      layBase(pictureTile(own.sketch(camo, SKETCH)), groundTile);
    } else if (!urgent) await new Promise((done) => setTimeout(done, 200));
    const picture = await made!.make(camo, layers.get(WHOLE)!.width, free);
    if (!picture || !wanted()) return;
    layBase(pictureTile(picture), groundTile);
    finished = true;
    stage.dataset.camo = 'done';
  }
  /** Whatever is checked or exported takes the finished picture. */
  async function baseReady() {
    urgent = true;
    try {
      while (isCamo(base) && !finished) await (finishing ??= finishBase(base, turn));
    } finally {
      urgent = false;
    }
  }
  function showBase(next: Base) {
    get('baseBack').hidden = !next || isCamo(next);
    if (!sameBase(next, base)) {
      base = next;
      turn++;
      finished = false;
      delete stage.dataset.camo;
      finishing = undefined;
      if (isCamo(next)) {
        const ground = plainTile(next.colours[0]);
        layBase(made ? pictureTile(made.sketch(next, SKETCH)) : ground, ground);
      } else layBase(next ? plainTile(next) : undefined);
    }
    camoPanel?.show(isCamo(base) ? base : undefined);
    if (!isCamo(base) || finishing) return;
    finishing = finishBase(base, turn);
    // It is tried again as soon as somebody waits for it.
    finishing.catch(() => (finishing = undefined));
  }
  /** One step that can be taken back: another ground for everything that takes camouflage. */
  function changeBase(next: Base, says: string) {
    showBase(next);
    history.push({ decals, base: next });
    future.length = 0;
    update();
    status.textContent = says;
  }
  get('baseFill').onclick = () => {
    if (busy() || base === color.value) return;
    changeBase(color.value, '整车底色已换成 ' + color.value.toUpperCase() + ' · 再往上画斑块');
  };
  get('baseBack').onclick = () => {
    if (busy() || !base) return;
    changeBase('', '已恢复原来的迷彩底色');
  };
  get('baseRow').hidden = get('camoBox').hidden = !homes.size;
  const camoPanel = homes.size
    ? setupCamo({
        maker,
        calm,
        moving: (camo) => !busy() && showBase(camo),
        /** What the last step left there. */
        settled: () => baseOf(sinceClear()),
        change(next, says) {
          if (busy()) return showBase(baseOf(sinceClear()));
          changeBase(next, says);
        },
      })
    : undefined;
  function replay() {
    const strokes: Stroke[] = [],
      since = sinceClear();
    decals = [];
    for (const action of since) {
      if ('decals' in action) decals = action.decals;
      else strokes.push(action);
    }
    showBase(baseOf(since));
    mirrorStrokes(strokes);
    single.replay(withCopies(strokes));
    markAs(setup());
    syncDecals();
    render();
    status.textContent = '已更新涂装';
  }
  /** Shows the painting after a step back or forward. One that only concerned decals leaves all strokes as they are. */
  function stepped(action: Action) {
    if (!('decals' in action) || action.clear) return replay();
    decals =
      sinceClear()
        .filter((one) => 'decals' in one)
        .at(-1)?.decals ?? [];
    showBase(baseOf(sinceClear()));
    // Quickly first where there is no graphics card, exactly as soon as nobody goes on.
    syncDecals(true, true);
    status.textContent = '已更新涂装';
  }
  /** A kept painting is being opened. */
  let opening = false,
    /** The painting is being checked or exported. */
    occupied = false;
  /** Nothing is taken back below a brush or a picture that is still moving. */
  const busy = () => !!active || drag !== undefined || opening || occupied;
  get('undo').onclick = () => {
    if (history.length && !busy()) {
      const action = history.pop()!;
      future.push(action);
      stepped(action);
    }
  };
  get('redo').onclick = () => {
    if (future.length && !busy()) {
      const action = future.pop()!;
      history.push(action);
      stepped(action);
    }
  };
  get('clear').onclick = async () => {
    // Pictures that were only made ready are no loss.
    if (busy() || (!get('save').disabled && (await ask('empty')) !== 'go')) return;
    history.push({ decals: [], clear: true });
    future.length = 0;
    replay();
  };
  window.addEventListener('keydown', (e) => {
    const field = (e.target as HTMLElement).closest?.(
      'input, select, textarea',
    ) as HTMLInputElement | null;
    if (e.isComposing || (field && !['range', 'checkbox', 'color'].includes(field.type))) return;
    if (document.querySelector('dialog[open]')) return;
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (key !== 'z' && key !== 'y') return;
      e.preventDefault();
      get(e.shiftKey || key === 'y' ? 'redo' : 'undo').click();
      return;
    }
    if (e.altKey) return;
    if (key === 'l' && !busy()) lock.click();
    if (key === 'escape' && lock.checked && !busy()) get('lockOff').click();
    const tool = ['b', 'e', 'r', 't'].indexOf(key);
    if (tool >= 0) (tools[tool] as HTMLButtonElement).click();
    else if (key === '[' || key === ']') {
      size.value = String(+size.value + Math.ceil(+size.value / 12) * (key === ']' ? 1 : -1));
      size.oninput!(e);
    }
  });
  const ray = new T.Raycaster();
  type Drawing = {
    ink: Stroke;
    brush: ReturnType<typeof brush>;
    /** The last touch, and whence it was drawn. */
    last?: { point: T.Vector3; normal: T.Vector3; eye: T.Vector3 };
    hint?: string;
    /** What of an aircraft it went over that took no colour, and at how many places. */
    skipped?: Map<string, { places: number; together: boolean }>;
    /** The wheels of one kind that it has met, and whether they took colour. */
    wheels?: Map<number, boolean>;
    /** It was begun right on a face that is seen edgeways, so that is what is meant. */
    along?: boolean;
    moved?: boolean;
    /** Distinct reasons why a stroke skipped part of its path. */
    missed?: Set<string>;
    /** A gap counts only when the stroke reaches the vehicle again. */
    outside?: boolean;
  };
  /** `ways`: where the pointer has been and nothing is drawn yet. */
  type Active = {
    id: number;
    stroke: Drawing;
    point: T.Vector2;
    ways: Generator<void>[];
    /** Since the brush was set down last: that place, those on the way from there, and what they met on the vehicle. */
    drawn: T.Vector2;
    since: T.Vector2[];
    met: T.Vector3[];
  };
  let active: Active | undefined;
  function touch(point: T.Vector2) {
    const bounds = canvas.getBoundingClientRect();
    // The view may have turned since the last picture, which a slow computer still works on.
    camera.updateMatrixWorld();
    ray.setFromCamera(
      new T.Vector2(
        ((point.x - bounds.left) / bounds.width) * 2 - 1,
        1 - ((point.y - bounds.top) / bounds.height) * 2,
      ),
      camera,
    );
    const pick = pickSurface(single.cast(ray.ray, setup()), setup());
    if (!(pick?.hit.object instanceof T.Mesh)) return;
    const mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> = pick.hit.object;
    return { ...pick, mesh, part: bindings[mesh.material.name] as Part | undefined };
  }

  // The lock: only one part of the vehicle takes colour.
  const lock = get<HTMLInputElement>('lock'),
    chip = get('lockChip');
  let parts: ReturnType<typeof findParts> | undefined,
    twins: ReturnType<typeof otherOnes> | undefined,
    wheels: ReturnType<typeof kinOf> | undefined,
    locked: number | undefined,
    choosing = false,
    /** The chosen piece and the part that it belongs to. */
    chosen: { piece?: number; name: string; part?: Part; refit?: number } | undefined;
  /** Finds the vehicle's parts when they are first asked for. */
  function findGroups() {
    if (parts) return parts;
    parts = findParts(single.surface, vehicle.kind === 'air');
    single.surface.group = repeatingGroup(parts.group);
    for (const [mesh, start] of single.starts) {
      const { index, attributes } = mesh.geometry,
        numbers = new Float32Array(attributes.position.count * 2).fill(refitMask(mesh));
      for (let i = 0; i < (index?.count ?? attributes.position.count); i++)
        numbers[(index ? index.getX(i) : i) * 2] = parts.group[start + Math.floor(i / 3)];
      mesh.geometry.setAttribute('paintGroup', new T.BufferAttribute(numbers, 2));
    }
    return parts;
  }
  function repeatingGroup(group: Int32Array) {
    if (every) every.surface.group = group;
    return group;
  }
  /** Small decals on one wheel. Look up the face again for moves, mirrored copies and restored drafts. */
  function wheelAt({ center, normal, surface }: Placement, size = 0) {
    // A disc in findParts has a centre below 1.2 m and a diameter below 1.5 m.
    if (skins || !isSide(normal) || center.y > 1.2 + 1.5 / 2 || size > 1.5) return;
    const { block, core } = findGroups(),
      id = single.find(center, normal, 0.02, surface.setup)?.group;
    if (id === undefined || !block(id).disc) return;
    const diameter = core(id).max[0] - core(id).min[0];
    if (diameter > 0.25 && size <= diameter)
      return { id, depth: block(id).max[2] - block(id).min[2] };
  }
  /** The same part on the other side. */
  function counterpart(part: number) {
    twins ??= otherOnes(findGroups());
    return twins(part);
  }
  /** Repeats a dab on the wheels like those that took it: their textures are often only partly the same. */
  function turnAll(stroke: Drawing, dab: Dab, touched: number) {
    wheels ??= kinOf(repeating().surface, findGroups());
    for (const wheel of wheels.near(dab.from, dab.to, dab.normal, dab.radius)) {
      const kin = wheels.of(wheel);
      if (!kin.length || (dab.only !== undefined && dab.only !== wheel && dab.only >= 0)) continue;
      // The brush reaches it from beside, or it is hidden there.
      if (wheel !== touched && !repeating().trace([{ ...dab, only: wheel }]).size) continue;
      const met = (stroke.wheels ??= new Map());
      met.set(wheel, true);
      for (const { id, way, shares } of kin) {
        const at = (p: T.Vector3) => p.clone().applyMatrix4(way);
        const { painted } =
          shares > 0.98
            ? { painted: 1 }
            : stroke.brush.paint(
                snapped({
                  ...dab,
                  from: at(dab.from),
                  to: at(dab.to),
                  met: dab.met?.map(at),
                  eye: dab.eye && at(dab.eye),
                  normal: dab.normal.clone().transformDirection(way),
                  only: id,
                  alone: true,
                }),
              );
        met.set(id, met.get(id) || painted > 0);
      }
    }
  }
  /** Lights a part and dims the rest, or nothing. */
  function spot(group?: number) {
    const value = group === undefined ? -1 : group < 0 ? group - 1 : group,
      too = value >= 0 && both.checked && !linked.checked ? (counterpart(value) ?? -1) : -1;
    if (lit.value === value && litToo.value === too) return;
    lit.value = value;
    litToo.value = too;
    for (const [mat, own] of plain) {
      mat.color.copy(own);
      if (group !== undefined) mat.color.multiplyScalar(0.35);
    }
    render();
  }
  /** Locks the chosen piece, all of its part or of the modification that it came with, or nothing. */
  function setLock(all = false) {
    locked =
      chosen &&
      (!all
        ? chosen.piece
        : chosen.refit === undefined
          ? single.lockOf(chosen.part!)
          : REFIT_LOCK - chosen.refit);
    choosing = get('lockOther').hidden = false;
    chip.hidden = !chosen;
    lock.checked = !!chosen;
    if (chosen) {
      const label =
        chosen.refit === undefined ? partLabel(chosen.part!) : refits[chosen.refit].name;
      const whole = skins && label === surfaces ? '整张主贴图' : '整个' + label;
      get('lockName').textContent = all ? whole : chosen.name;
      get('lockWide').textContent = all ? '只这一块' : whole;
      get('lockWide').hidden = chosen.piece === undefined;
      status.textContent = '已锁定' + (all ? whole : chosen.name) + ' · 只会画在亮着的部件上';
    }
    spot(locked);
    showTool();
  }
  get('lockWide').onclick = () => {
    const before = locked,
      item = current();
    setLock(locked! >= 0);
    // The chosen picture lies as wide as the lock that it was placed with.
    if (mode !== 3 || !item?.placement || item.only !== before) return;
    edit({ only: locked });
    commit();
  };
  /** The next press on a part locks it, and paints there at once if the tool does so. */
  function chooseLock() {
    findGroups();
    chosen = locked = undefined;
    choosing = true;
    lock.checked = true;
    get('lockWide').hidden = get('lockOther').hidden = true;
    spot();
    chip.hidden = false;
    showTool();
    // The numbers of the parts go to the graphics card now, not with the first stroke.
    render();
  }
  lock.onchange = () => {
    if (lock.checked) chooseLock();
    else {
      chosen = undefined;
      setLock();
      status.textContent = '已解除部件锁定';
    }
  };
  get('lockOther').onclick = chooseLock;
  get('lockOff').onclick = () => {
    lock.checked = false;
    lock.onchange!(new Event('change'));
  };
  /** What the lock takes at a face of the vehicle. */
  function partAt(mesh: T.Mesh, part: Part, face: number) {
    const { group, block } = findGroups(),
      piece = group[face],
      refit = refits.indexOf(cameWith(mesh)!);
    return {
      piece,
      name: (skins ? block(piece).wing : nameOf(block(piece))) ?? labelOf(mesh, part),
      part,
      refit: refit < 0 ? undefined : refit,
    };
  }
  /** Locks the part at a clicked place without painting there. */
  function choose(point: T.Vector2) {
    const hit = touch(point);
    if (!hit?.part) {
      status.textContent = hit ? fixed(hit.mesh) : '请点在' + aboard + '的部件';
      return;
    }
    chosen = partAt(
      hit.mesh,
      hit.part,
      single.touched(hit.mesh, hit.hit.faceIndex!, hit.hit.point).id,
    );
    setLock();
  }

  /** Paints on to a place in the picture, joined with the last one, and says how many texels took colour. */
  function reach(
    stroke: Drawing,
    point: T.Vector3,
    normal: T.Vector3,
    {
      met,
      only = locked,
      onSide,
      loose,
      face,
      along,
    }: {
      /** What the pointer met on the way there. */
      met: T.Vector3[];
      only?: number;
      /** The other side takes it as well. */
      onSide?: boolean;
      loose?: boolean;
      /** The touched one, unless the pointer is beside all that takes paint. */
      face?: number;
      /** The touched face is seen edgeways and is meant all the same. */
      along?: boolean;
    },
  ) {
    const { last } = stroke,
      free = linked.checked,
      eye = last?.eye.equals(camera.position) ? last.eye : camera.position.clone();
    const dab = snapped({
      from: last?.eye === eye ? last.point : point,
      to: point,
      met,
      loose,
      along,
      normal,
      eye,
      radius: +size.value / 200,
      soft: stroke.ink.soft,
      rough: stroke.ink.rough,
      setup: setup(),
      // Nothing spills over onto texture that shows elsewhere.
      avoid: free ? 0 : 6,
      only,
    });
    const found = stroke.brush.paint(dab),
      // The same texture shows elsewhere too with the other brush.
      area = free
        ? undefined
        : new T.Box3()
            .setFromPoints([dab.from, dab.to, ...met])
            .expandByScalar(dab.radius * 1.5 + 0.02);
    if (free && !skins && found.touched)
      turnAll(stroke, dab, face === undefined ? -1 : findGroups().group[face]);
    if (onSide && found.painted) (stroke.ink.path ??= []).push(dab);
    stroke.last = { point, normal, eye };
    return { ...found, area };
  }
  function allWheels(met: Map<number, boolean>) {
    const reached = [...met.values()].filter(Boolean).length;
    return reached === met.size
      ? met.size + ' 个同款车轮一起上色'
      : '同款车轮 ' + met.size + ' 个，' + reached + ' 个带上了颜色';
  }
  /**
   * The pointer is over a track, a gap or a part that takes no colour. The brush is wider than that place, so a stroke that
   * has begun goes on beside it, on what lies as deep as the last painted place or as the touched thing.
   */
  function pass(stroke: Drawing, met: T.Vector3[], touched?: T.Vector3, keepDepth = false) {
    if (!stroke.last || !stroke.ink.surface) return;
    const { last } = stroke,
      { origin, direction } = ray.ray,
      ahead = camera.getWorldDirection(new T.Vector3()),
      depth = last.point.clone().sub(origin).dot(ahead) / direction.dot(ahead),
      behind = origin.clone().addScaledVector(direction, depth);
    const { painted, beside, area } = reach(stroke, touched?.clone() ?? behind, last.normal, {
      met,
      loose: true,
      onSide: !!stroke.ink.path,
    });
    stroke.last!.point = keepDepth || touched || !painted ? behind : beside;
    if (painted) render(area);
  }

  const fixed = (mesh: T.Mesh) =>
    skins ? fixedPart((mesh.material as T.Material).name) + '不可绘制' : '该零件不可绘制';
  /** `together`: it could be painted, but only with all others that show the same texture. */
  function skip({ skipped }: Drawing, what: string, together = false) {
    if (!skins || !skipped) return;
    const left = skipped.get(what) ?? { places: 0, together };
    left.places++;
    skipped.set(what, left);
  }
  /** Says at the end of a stroke what it left out. */
  function tellSkipped({ ink, skipped }: Drawing) {
    // One place alone may be a handle that the brush is wider than.
    const left = [...(skipped ?? [])].filter(([, { places }]) => places > 1),
      names = (together: boolean) =>
        left
          .filter(([, about]) => about.together === together)
          .map(([what]) => what)
          .join('、');
    if (!ink.surface || !left.length) return;
    status.textContent +=
      (ink.erase ? ' · 跳过：' : ' · 没有上色：') +
      [names(false), names(true) && '共用贴图的' + names(true) + '（打开“同款部件一起涂”可以画）']
        .filter(Boolean)
        .join('，');
  }
  const miss = (stroke: Drawing, why: string) => {
    (stroke.missed ??= new Set()).add(why);
  };
  /** Test the intermediate samples too. A wide brush can cross a whole track
   * between dabs; which exclusions are reported shouldn't depend on speed. */
  function checkGap(stroke: Drawing, pick: ReturnType<typeof touch>) {
    if (!pick) {
      if (!skins && stroke.ink.surface) stroke.outside = true;
      return;
    }
    if (stroke.outside) {
      miss(stroke, '模型空隙');
      stroke.outside = false;
    }
    const { mesh, hit } = pick;
    if (!pick.part || !mesh.material.map) {
      if (skins) skip(stroke, fixedPart(mesh.material.name));
      else
        miss(stroke, /track/.test(mesh.material.name) ? '履带不可绘制' : '履带、玻璃等不可涂零件');
      return;
    }
    if (linked.checked) return;
    const sample = stroke.brush.touched(mesh, hit.faceIndex!, hit.point);
    const { id, kind } = sample;
    if (locked !== undefined && !single.surface.within(id, locked)) return sample;
    if (skins) {
      if (kind === 'shared' || kind === 'mirror') {
        const name = placeOf(mesh, pick.part, hit.point, outside(hit));
        skip(stroke, name === surfaces ? '零件' : name, true);
      }
    } else if ((homes.has(mesh) || kind !== 'single') && isBare(mesh, hit.uv))
      miss(stroke, '橡胶和裸金属不能单独上色');
    else if (!homes.has(mesh) && (kind === 'shared' || kind === 'mirror'))
      miss(stroke, '贴图多处共用');
    return sample;
  }
  /** Says after a stroke why a stretch of it has no colour. */
  function explain({ missed, ink: { surface, erase, path } }: Drawing) {
    if (!surface || !missed?.size) return;
    const reasons = [...missed].join('，');
    // The copy and the skipped parts describe different aspects of the same stroke.
    const action = erase ? '已擦除' : '已绘制';
    status.textContent = (path ? status.textContent : action) + ' · 跳过：' + reasons;
  }
  const outside = ({ face, object }: T.Intersection) =>
    face!.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(object.matrixWorld));
  /** Whether the painter sees less than a share of a touched face's size. */
  const edgeways = (hit: T.Intersection, share = EDGEWAYS) =>
    outside(hit).dot(camera.position.clone().sub(hit.point)) < share * hit.distance;
  /** Whether so far away from a stroke's last place that it is not beside it. */
  const apart = (distance: number, { last }: Drawing) =>
    !last || Math.abs(camera.position.distanceTo(last.point) - distance) > JUMP;
  /**
   * A roof seen from the side is a line in the picture, and what the pointer meets there may lie at the far end of it. Whoever
   * draws along that line means the wall below. `flat`: the touched place is seen edgeways and yet fills the brush, like a deck
   * from the front, so that it is meant. `way`: only a line; how far away the nearest face under the brush is that one looks at
   * properly, Infinity if there is none.
   */
  function foothold(point: T.Vector2, hit: T.Intersection, stroke: Drawing) {
    // In a side view a few pixels of tailplane can take the next dab metres
    // out along the span. Keep the fuselage depth until the side resumes.
    // Starting a stroke on the wing itself still paints that wing.
    if (
      vehicle.kind === 'air' &&
      !stroke.along &&
      stroke.last &&
      Math.abs(stroke.last.normal.z) > 0.6 &&
      Math.abs(hit.point.z - camera.position.z) > 0.9 * hit.distance &&
      Math.abs(hit.point.y - camera.position.y) < 0.15 * hit.distance &&
      Math.abs(outside(hit).z) < 0.5
    )
      return { way: Infinity, keepDepth: true };
    if (!edgeways(hit)) return {};
    const { distance } = hit,
      wide =
        (+size.value * canvas.clientHeight) /
        (400 * distance * Math.tan((camera.fov * Math.PI) / 360));
    let way = Infinity,
      flat = 0,
      beside = false;
    for (let k = 0; k < 8; k++) {
      const turn = (k * Math.PI) / 4,
        pick = touch(
          new T.Vector2(
            point.x + Math.cos(turn) * wide * 0.7,
            point.y + Math.sin(turn) * wide * 0.7,
          ),
        );
      if (!pick?.part) continue;
      if (edgeways(pick.hit, 0.3)) flat += +edgeways(pick.hit);
      // The edge of something before a wall, not the end of a roof.
      else if (pick.hit.distance > distance - BESIDE) beside = true;
      else way = Math.min(way, pick.hit.distance);
    }
    // To the left and to the right a line goes on as well.
    if (flat > 3 || stroke.along) return { flat: true };
    return beside || !apart(distance, stroke) ? {} : { way };
  }

  /** What the pointer is over; with a stroke, that place is painted as well. `met`: what lay on the way there. */
  function draw(point: T.Vector2, stroke?: Drawing, met: T.Vector3[] = []) {
    const pick = touch(point);
    const sample = stroke && checkGap(stroke, pick);
    if (!pick?.part || !pick.mesh.material.map) {
      showZone(pick && fixed(pick.mesh));
      if (choosing) spot();
      if (stroke?.ink.surface) pass(stroke, met, pick?.hit.point);
      else if (stroke) status.textContent = pick ? fixed(pick.mesh) : '请画在' + surfaces + '表面';
      return;
    }
    const { hit, mesh, part, surface } = pick;
    const tool = stroke?.brush ?? brush(),
      { id: face, kind } = sample ?? tool.touched(mesh, hit.faceIndex!, hit.point);
    if (locked !== undefined && !single.surface.within(face, locked)) {
      showZone('不在锁定的部件上');
      if (stroke?.ink.surface) pass(stroke, met, hit.point);
      else if (stroke) status.textContent = '不在锁定的部件上，这里不会上色';
      return;
    }
    // Locked as soon as something is painted or placed there.
    const target = choosing ? partAt(mesh, part, face) : undefined;
    if (target) spot(target.piece);
    // What is about to disappear below a modification that is not fitted.
    const covering = refits.find(
        ({ fitted }, i) => !fitted.checked && !(surface.visibleIn & toggled(setup(), i)),
      ),
      hint = covering ? ' · 装上' + covering.name + '后看不到' : '';
    zone.title = skins ? part : part + '_c';
    const together = { mirror: '两侧共用 · 对侧会反着出现', shared: '多处共用 · 同款一起变' };
    const wide = layered.has(mesh.material.name),
      // What is painted on its own texture takes colour there, bare or not.
      bare = !linked.checked && (homes.has(mesh) || kind !== 'single') && isBare(mesh, hit.uv);
    const normal = outside(hit),
      name =
        (skins && parts?.block(parts.group[face]).wing) ?? placeOf(mesh, part, hit.point, normal);
    showZone(
      name +
        ' · ' +
        (bare
          ? '橡胶或裸金属 · 不能单独画'
          : (linked.checked && together[kind as 'mirror' | 'shared']) || descriptions[kind]) +
        hint,
      bare ? 'shared' : kind,
    );
    if (!stroke) return { hit, part, surface, kind, wide, bare, target };
    const free = linked.checked;
    // Nothing is painted that would show elsewhere, not even around the touched place; a wheel's rubber is no such place.
    if (!free && (kind === 'shared' || kind === 'mirror') && (!wide || stroke.ink.surface)) {
      if (!wide)
        status.textContent = stroke.hint ??= refusal(
          kind,
          hit.point,
          normal,
          skins && name !== surfaces ? name : undefined,
        );
      pass(stroke, met, hit.point);
      return;
    }
    let place = hit.point.clone();
    const { origin, direction } = ray.ray.clone(),
      { flat, way, keepDepth } = foothold(point, hit, stroke);
    if (way !== undefined) {
      if (way < Infinity && (!stroke.last || !apart(way, stroke)))
        place = origin.addScaledVector(direction, way);
      else if (!stroke.moved) stroke.along = true;
      else {
        touch(point);
        pass(stroke, met, undefined, keepDepth);
        status.textContent = '这里几乎只看得到边缘 · 转动视角后再画';
        return;
      }
    }
    // In the middle of a roof a word and its copy would lie on each other.
    const onSide =
      both.checked &&
      !free &&
      kind === 'single' &&
      (isSide(normal) || !!stroke.ink.mirror || Math.abs(hit.point.z) > +size.value / 200);
    const { painted, kept, touched, area } = reach(stroke, place, normal, {
      along: flat || stroke.along,
      met,
      only: target ? target.piece : locked,
      onSide,
      face,
    });
    if (target && touched) {
      chosen = target;
      setLock();
    }
    if (!painted) {
      if (touched) {
        if (!stroke.ink.surface)
          status.textContent =
            '这里没有笔迹可擦' +
            (decals.some((d) => d.placement) ? ' · 去掉贴花请在贴花里点“删除”' : '');
      } else if (kept)
        status.textContent =
          (bare ? '橡胶和裸金属不能单独上色' : '这里和别的部件共用位置，不能单独上色') +
          ' · 打开“同款部件一起涂”可以画';
      return;
    }
    if (!stroke.ink.surface) {
      stroke.ink.surface = { ...surface };
      history.push(stroke.ink);
      future.length = 0;
    }
    stroke.ink.surface.visibleIn &= surface.visibleIn;
    stroke.ink.surface.mountedIn &= surface.mountedIn;
    status.textContent =
      bare && !stroke.ink.erase
        ? '橡胶和裸金属不能单独上色 · 只有旁边的漆面会带上颜色'
        : (stroke.ink.erase ? '已擦除 · ' : '已绘制 · ') +
          (stroke.wheels && free
            ? allWheels(stroke.wheels)
            : kind === 'mirror' && free
              ? '另一侧同步镜像'
              : kind === 'shared' && free
                ? '同款部件一起上色'
                : both.checked && !onSide && !isSide(normal)
                  ? '中线附近不同步，“另一侧笔迹”选“镜像”可以同步'
                  : name);
    update(area);
    return;
  }
  let decals: Decal[] = [],
    selected = 0,
    serial = 0,
    drag: number | undefined;
  const list = get('layers'),
    scale = get<HTMLInputElement>('scale'),
    rotation = get<HTMLInputElement>('rotation'),
    clarity = get<HTMLInputElement>('clarity'),
    file = get<HTMLInputElement>('file');
  const current = () => decals.find((d) => d.id === selected);
  const cover = get<HTMLInputElement>('cover-small'),
    flip = get<HTMLInputElement>('flip');
  const words = get<HTMLInputElement>('words'),
    family = get<HTMLSelectElement>('family'),
    fill = get<HTMLInputElement>('fill'),
    outline = get<HTMLInputElement>('outline'),
    thickness = get<HTMLInputElement>('thickness'),
    bold = get<HTMLInputElement>('bold'),
    fontFile = get<HTMLInputElement>('fontFile');
  function textStyle(): Lettering {
    return {
      content: words.value.trim(),
      family: family.value,
      bold: bold.checked,
      fill: fill.value,
      outline: outline.value,
      thickness: +thickness.value,
    };
  }
  function showText(style?: Lettering) {
    get('textBox').hidden = !style;
    if (!style) return;
    if (document.activeElement !== words) words.value = style.content;
    family.value = style.family;
    bold.checked = style.bold;
    fill.value = style.fill;
    outline.value = style.outline;
    thickness.value = String(style.thickness);
    get('strokeText').textContent = style.thickness ? style.thickness + '%' : '关闭';
  }
  /** The row that the list was moved to. */
  let shownRow = 0;
  // One row per decal, the uppermost first. Rows stay in place while a decal changes, so that focus and scroll do too.
  function showLayers() {
    const rows = [...decals].reverse().map((d) => {
      let row = list.querySelector<HTMLButtonElement>('[value="' + d.id + '"]');
      if (!row) {
        row = document.createElement('button');
        row.type = 'button';
        row.value = String(d.id);
        row.setAttribute('role', 'option');
        const thumb = document.createElement('canvas');
        thumb.width = 92;
        thumb.height = 72;
        row.append(thumb, document.createElement('span'), document.createElement('small'));
      }
      const thumb = row.querySelector('canvas')!;
      if (thumb.dataset.image !== d.image.uuid) {
        const img = d.image.image,
          fit = Math.min(84 / img.width, 64 / img.height),
          ctx = thumb.getContext('2d')!;
        ctx.clearRect(0, 0, 92, 72);
        ctx.drawImage(
          img,
          (92 - img.width * fit) / 2,
          (72 - img.height * fit) / 2,
          img.width * fit,
          img.height * fit,
        );
        thumb.dataset.image = d.image.uuid;
      }
      row.querySelector('span')!.textContent = row.title = d.name;
      row.querySelector('small')!.textContent = d.placement ? '' : '未放置';
      row.setAttribute('aria-selected', String(mode === 3 && d.id === selected));
      return row;
    });
    if (rows.length !== list.childElementCount || rows.some((row, i) => row !== list.children[i]))
      list.replaceChildren(...rows);
    const waiting = decals.filter((d) => !d.placement).length;
    get('tidy').hidden = waiting < 2;
    get('tidy').textContent = '移除 ' + waiting + ' 个未放置的';
    // A long list shows the chosen one; the panel around it stays where it is.
    const row = rows.find((row) => row.value === String(selected));
    if (!row || shownRow === selected) return;
    shownRow = selected;
    const top = row.offsetTop - list.offsetTop,
      over = top + row.offsetHeight - list.clientHeight;
    if (list.scrollTop > top) list.scrollTop = top;
    else if (list.scrollTop < over) list.scrollTop = over;
  }
  /** Decals whose width the user has chosen; the others take one that suits the place where they are first put. */
  const sized = new Set<number>(),
    SMALLER = [0.65, 0.5, 0.4, 0.3];
  /** Decals that are laid anew before the next picture. */
  let laying: number | undefined;
  /** `moving`: more of the same is about to follow. */
  function syncDecals(project = true, moving = drag !== undefined) {
    if (!current()) selected = decals.at(-1)?.id ?? 0;
    get('decalBox').hidden = mode !== 3 || !decals.length;
    showLayers();
    const item = current();
    showText(item?.lettering);
    if (item) {
      scale.value = String(Math.round(item.width * 100));
      rotation.value = String(item.angle);
      showFigure('widthText', Math.round(fitWidth(item) * 100) + ' cm');
      showFigure('angleText', rotation.value + '°');
      clarity.value = String(Math.round((item.opacity ?? 1) * 100));
      get('clarityText').textContent = clarity.value + '%';
      cover.checked = !!item.cover;
      flip.checked = !!item.mirror;
    }
    // A text is only meant to be read.
    get('flipRow').hidden = !item?.pair || !!item.lettering;
    if (!project) return;
    const area = projectDecals(moving);
    // Only where a picture meets fittings that have no place of their own.
    const below = item?.placement && !item.linked ? projector.finding(item) : undefined;
    get('coverRow').hidden = !below || (below.covered < 0.002 && below.left < 0.01);
    get('fit').hidden = !item?.placement || projector.cut(item) < CUT;
    update(area);
  }
  /** Draws the decals into the textures and gives the part of the space that looks different now, if it is known. */
  function projectDecals(moving = false) {
    if (laying !== undefined) cancelAnimationFrame(laying);
    laying = undefined;
    // Without a graphics card a picture alone may take longer than all of the stage.
    const area = projector.sync(decals, moving && (soft || painter.isSlow()));
    overlays.forEach((uniform, part) => (uniform.value = projector.texture(part)));
    decalOwner.value = projector.owner() ?? blank;
    return area;
  }
  function commit() {
    const last = [...history].reverse().find((action) => 'decals' in action);
    if (last ? last.decals === decals : !decals.length) return;
    history.push({ decals });
    future.length = 0;
    // Nothing looks different.
    update(new T.Box3());
  }
  /** `soon`: once for all changes before the next picture, as they come from a slider or a wheel. */
  function edit(change: Partial<Decal>, soon = false) {
    decals = decals.map((d) => (d.id === selected ? { ...d, ...change } : d));
    syncDecals(!soon);
    if (soon) laying ??= requestAnimationFrame(layAnew);
  }
  /** A slider was let go: what it gave shows at once, exactly. */
  function letGo() {
    if (laying !== undefined) syncDecals();
    commit();
  }
  function layAnew() {
    if (painter.isBehind()) laying = requestAnimationFrame(layAnew);
    else syncDecals(true, true);
  }
  function updateText() {
    const item = current();
    if (!item?.lettering) return;
    const lettering = textStyle();
    if (!lettering.content) return;
    if (JSON.stringify(item.lettering) === JSON.stringify(lettering)) return;
    edit({ lettering, name: lettering.content, image: letteringTexture(lettering) });
  }
  get('addText').disabled = false;
  get('addText').onclick = () => {
    // One that was not placed yet is still at hand.
    const waiting = [...decals].reverse().find((d) => d.lettering && !d.placement);
    if (waiting) {
      selected = waiting.id;
      get('decalMode').click();
      syncDecals();
      words.focus({ preventScroll: true });
      words.select();
      status.textContent = '这个文字还没放置 · 点击' + surfaces + '放置后再加新的';
      return;
    }
    selected = ++serial;
    const lettering = { ...textStyle(), content: '123' };
    decals = [
      ...decals,
      {
        id: selected,
        name: lettering.content,
        lettering,
        image: letteringTexture(lettering),
        width: 0.8,
        angle: 0,
        cover: false,
      },
    ];
    get('decalMode').click();
    syncDecals();
    commit();
    words.focus({ preventScroll: true });
    words.select();
    status.textContent = '输入文字后，点击' + surfaces + '放置';
  };
  /** What became of a text without anything to read, for the message after placing it. */
  let refilled = '';
  words.oninput = (e) => {
    if ((e as InputEvent).isComposing) return;
    updateText();
    if (!words.value.trim()) status.textContent = '文字不能为空';
  };
  // The field cuts off what is too long and joins lines without a word.
  words.addEventListener('beforeinput', ({ data }) => {
    if (!data) return;
    const left = words.maxLength - words.value.length + words.selectionEnd! - words.selectionStart!;
    if (data.length > left)
      status.textContent = '最多 ' + words.maxLength + ' 个字，超出的部分没有放入';
    else if (/[\r\n]/.test(data)) status.textContent = '文字只有一行，换行已去掉';
  });
  words.addEventListener('compositionend', updateText);
  words.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) words.blur();
  };
  words.onblur = () => {
    updateText();
    const { content = '' } = current()?.lettering ?? {};
    if (content && !words.value.trim())
      status.textContent = refilled = '文字不能为空，已恢复为“' + content + '”';
    words.value = content;
    commit();
  };
  for (const control of [family, bold, fill, outline, thickness]) {
    control.oninput = updateText;
    control.onchange = () => {
      updateText();
      commit();
    };
  }
  const fonts = fontFiles(family);
  get('loadFont').onclick = () => fontFile.click();
  fontFile.onchange = async () => {
    const source = fontFile.files?.[0];
    fontFile.value = '';
    if (!source) return;
    const id = selected;
    try {
      const key = await fonts.add(source.name, new Uint8Array(await source.arrayBuffer()));
      if (id === selected && current()?.lettering) {
        family.value = key;
        updateText();
        commit();
      }
      status.textContent = '字体已载入 · 仅本次编辑可用';
    } catch {
      status.textContent = '字体读取失败，请使用 TTF、OTF、WOFF 或 WOFF2 文件';
    }
  };
  list.onclick = (e) => {
    const row = (e.target as HTMLElement).closest('button');
    if (!row) return;
    selected = Number(row.value);
    get('decalMode').click();
  };
  /** A number beside a slider, unless somebody is typing it. */
  function showFigure(name: string, text: string) {
    const field = get<HTMLInputElement>(name);
    if (document.activeElement !== field) field.value = text;
  }
  for (const [name, slider] of [
    ['widthText', scale],
    ['angleText', rotation],
  ] as const) {
    const field = get<HTMLInputElement>(name);
    field.onfocus = () => field.select();
    field.onkeydown = (e) => {
      if (e.key === 'Enter') field.blur();
    };
    field.onblur = () => {
      const value = parseFloat(field.value.replace(/^\s*[－−]/, '-')),
        now = slider.value;
      if (Number.isFinite(value)) slider.value = String(value);
      if (slider.value !== now) {
        slider.oninput!(new Event('input'));
        slider.onchange!(new Event('change'));
      }
      syncDecals(false);
    };
  }
  for (const input of [scale, rotation]) {
    input.oninput = () => {
      if (input === scale) sized.add(selected);
      edit({ width: +scale.value / 100, angle: +rotation.value }, true);
    };
    input.onchange = () => {
      letGo();
      const item = current();
      if (!item?.placement) return;
      if (projector.cut(item) >= CUT) status.textContent = '有一部分被切掉 · 可点“完整显示”';
      else
        status.textContent =
          '宽 ' +
          Math.round(fitWidth(item) * 100) +
          ' cm · 高 ' +
          Math.round((fitWidth(item) * field(item)[1] * 100) / item.width) +
          ' cm · 旋转 ' +
          item.angle +
          '°' +
          fittings();
    };
  }
  clarity.oninput = () => edit({ opacity: +clarity.value / 100 }, true);
  clarity.onchange = letGo;
  get('resetImage').onclick = () => {
    edit({ angle: 0, width: 0.8, opacity: 1 });
    commit();
  };
  get('removeImage').onclick = () => {
    decals = decals.filter((d) => d.id !== selected);
    commit();
    syncDecals();
    status.textContent = '已删除贴花';
  };
  get('upload').disabled = false;
  get('upload').onclick = () => file.click();
  file.onchange = () => {
    const sources = [...(file.files ?? [])];
    file.value = '';
    addPictures(sources);
  };
  /** Reads picture files, one after the other because of the memory, and makes them ready to be placed. */
  async function addPictures(sources: File[]) {
    if (!sources.length || get('upload').disabled) return;
    get('upload').disabled = true;
    const added: Decal[] = [],
      faults: string[] = [];
    try {
      for (const [i, source] of sources.slice(0, AT_ONCE).entries()) {
        if (sources.length > 1)
          status.textContent = '正在读取图片 ' + (i + 1) + ' / ' + sources.length + '…';
        try {
          const image = new T.CanvasTexture(await readPicture(source));
          added.push({
            id: ++serial,
            name: source.name,
            image,
            // A directional emblem should point to the same end of a tank
            // on both sides. Text and existing projects keep their own rule.
            mirror: !skins,
            angle: 0,
            width: 0.8,
            cover: false,
          });
        } catch (error) {
          faults.push((sources.length > 1 ? source.name + '：' : '') + pictureFault(error));
        }
      }
    } finally {
      get('upload').disabled = false;
    }
    if (sources.length > AT_ONCE) faults.push('一次最多 ' + AT_ONCE + ' 张，其余没有加入');
    if (added.length) {
      decals = [...decals, ...added];
      selected = added[0].id;
      get('decalMode').click();
      syncDecals();
      commit();
      // The draft waits for their files, so they are written while the hand looks for a place.
      pictures.write(added.map((d) => d.image)).catch(() => {});
    }
    status.textContent = [
      added.length === 1
        ? '图片已就绪 · 在' + surfaces + '上点击放置'
        : added.length > 1
          ? '已加入 ' + added.length + ' 张图片 · 点击' + surfaces + '放置第一张，其余在列表里选'
          : '',
      ...faults,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  get('tidy').onclick = () => {
    const waiting = decals.filter((d) => !d.placement).length;
    decals = decals.filter((d) => d.placement);
    commit();
    syncDecals();
    status.textContent = '已移除 ' + waiting + ' 个未放置的贴花';
  };
  const panelCache = new Map<number, ReturnType<typeof pairedPanel>>();
  function panel() {
    const state = setup();
    if (!panelCache.has(state)) panelCache.set(state, pairedPanel(id, model, state, bindings));
    return panelCache.get(state);
  }
  /** Whether a picture stands upright and wide enough for somebody who looks at this side of the vehicle. */
  function reads({ normal, right }: Placement, angle: number) {
    const along = right.clone().applyAxisAngle(normal, -T.MathUtils.degToRad(angle)),
      up = new T.Vector3().crossVectors(normal, along);
    return Math.abs(normal.z) > 0.4 && along.x * Math.sign(normal.z) > 0.6 && up.y > 0.25;
  }
  /** What to say of a picture that lies on both sides, from how it really lies there. */
  function pairText({ placement, pair, angle, mirror }: Decal, [here, there]: number[]) {
    if (there > 0.5 && there > here + 0.2) return '另一侧同步，但那边大部分被切掉';
    if (mirror) return '另一侧镜像同步 · 两侧朝向同一端，含文字的图片可关闭“另一侧镜像”';
    if (!isSide(placement!.normal)) return '另一侧同步，方向一致';
    if (reads(placement!, angle) && reads(pair!.opposite, angle)) return '另一侧同步，两侧都是正的';
    return Math.abs(placement!.normal.z) > 0.4
      ? '另一侧同步，两侧转向一致'
      : '另一侧同步 · 这一面太斜，从侧面看很扁';
  }
  /** How a decal stands upright at a place of one side, if all of it shows there in this width. */
  function uprightAt(start: Decal, base: Placement, at: T.Vector3, side: number, width: number) {
    const outwards = new T.Vector3(0, 0, side),
      { setup: state } = base.surface;
    // What somebody sees there who stands beside the vehicle.
    const seen = (at: T.Vector3) =>
      single.look(new T.Ray(new T.Vector3(at.x, at.y, side * 9), outwards.clone().negate()), state);
    const middle = seen(at);
    if (!middle || middle.point.distanceTo(at) > 0.12) return;
    const normal = plateNormal(single.surface, at, outwards, outwards, width, state),
      right = new T.Vector3(side, 0, 0),
      placement: Placement = {
        ...base,
        part: middle.part,
        center: at,
        normal,
        right: right.addScaledVector(normal, -right.dot(normal)).normalize(),
        group: undefined,
      };
    if (!reads(placement, 0)) return;
    // Not behind a gun, a launcher or the like.
    const up = new T.Vector3().crossVectors(normal, placement.right),
      height = (width * start.image.image.height) / start.image.image.width;
    for (let u = -2; u <= 2; u++)
      for (let v = -1; v <= 1; v++) {
        const spot = at
            .clone()
            .addScaledVector(placement.right, (u / 4.4) * width)
            .addScaledVector(up, (v / 2.6) * height),
          first = seen(spot);
        if (!first || (first.point.z - spot.z) * side > 0.1) return;
      }
    if (projector.cut({ ...start, width, placement }) < CUT) return placement;
  }
  /** A decal without what it had from where it lay, to be stood upright somewhere else. */
  const upright = (item: Decal): Decal => ({
    ...item,
    angle: Math.abs(item.angle) > 45 ? 0 : item.angle,
    pair: undefined,
    protected: true,
    linked: false,
    only: undefined,
  });
  /** The box around all that can be painted. */
  const bodyBox = () =>
    new T.Box3().setFromPoints(
      meshes.flatMap((mesh) => {
        mesh.geometry.computeBoundingBox();
        const { min, max } = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
        return [min, max];
      }),
    );
  /** Looks for such a pair of places all along the vehicle. */
  function standAnywhere(item: Decal): Decal | undefined {
    const start = upright(item),
      body = bodyBox(),
      { x, y } = item.placement?.center ?? body.getCenter(new T.Vector3()),
      side =
        (item.placement ? Math.sign(item.placement.center.z) : camera.position.z < 0 ? -1 : 1) || 1,
      state = item.placement?.surface.setup ?? setup(),
      until = performance.now() + 3000;
    for (const { at, across, width } of projector.sideRooms(
      start,
      state,
      body,
      new T.Vector3(x, y, 0),
    )) {
      if (performance.now() > until) return;
      const [here, there] = side > 0 ? [at, across] : [across, at],
        from = new T.Vector3(here.x, here.y, side * 9),
        surface =
          item.placement?.surface ??
          pickSurface(single.cast(new T.Ray(from, new T.Vector3(0, 0, -side)), state), state)
            ?.surface;
      if (!surface) continue;
      const base = { surface } as Placement,
        placement = uprightAt(start, base, here, side, width),
        opposite = placement && uprightAt(start, base, there, -side, width);
      if (opposite)
        return {
          ...start,
          width,
          placement,
          pair: { opposite, width: Infinity, height: Infinity, label: '' },
        };
    }
  }
  /** Places close to a decal where it stands upright and whole on both sides, not always at the same spot of each. */
  function standBeside(item: Decal): Decal | undefined {
    const { placement } = item;
    if (!placement) return;
    const { setup: state } = placement.surface,
      start = upright(item);
    /** `lies`: how it lies there in a certain width, if all of it shows. */
    type Spot = { far: number; width: number; lies: (width: number) => Placement | undefined };
    function spots(center: T.Vector3, side: number, shifts: number[]): Spot[] {
      const outwards = new T.Vector3(0, 0, side),
        right = new T.Vector3(side, 0, 0),
        size = Math.max(...field(item)),
        lay = (center: T.Vector3, normal: T.Vector3): Placement => ({
          ...placement!,
          center,
          normal,
          right: right.clone().addScaledVector(normal, -right.dot(normal)).normalize(),
          group: undefined,
        });
      const from = shifts.flatMap((shift) => {
        const start = center.clone();
        start.x += shift;
        const beside = wallsBeside(single.surface, start, outwards, size, state);
        return [...(shift ? [] : [start]), ...beside.map((wall) => wall.middle)];
      });
      return from.flatMap((middle) =>
        projector.rooms({ ...start, placement: lay(middle, outwards) }).flatMap((room) => {
          if (room.width < item.width * 0.6) return [];
          const known = new Map<number, Placement | undefined>();
          const look = (width: number) => uprightAt(start, placement!, room.center, side, width);
          return {
            width: room.width,
            far: room.center.distanceTo(center) / item.width,
            lies(width) {
              if (!known.has(width)) known.set(width, look(width));
              return known.get(width);
            },
          };
        }),
      );
    }
    const { center, normal } = placement,
      side = Math.sign(isSide(normal) ? normal.z : center.z) || 1,
      across = new T.Vector3(center.x, center.y, -center.z);
    const until = performance.now() + 1500;
    // Right here, or else a little towards the front or the rear.
    for (const shifts of [[0], [0.7, -0.7], [1.4, -1.4]]) {
      const there = spots(across, -side, shifts);
      const pairs = spots(center, side, shifts)
        .flatMap((a) =>
          there.map((b) => {
            const width = Math.min(a.width, b.width);
            return { a, b, width, cost: 2 * (1 - width / item.width) + a.far + b.far };
          }),
        )
        .sort((a, b) => a.cost - b.cost);
      for (const { a, b, width } of pairs) {
        if (performance.now() > until) return;
        const here = a.lies(width),
          opposite = here && b.lies(width);
        if (!opposite) continue;
        const pair = { opposite, width: Infinity, height: Infinity, label: '' };
        return { ...start, width, placement: here, pair };
      }
    }
  }
  /** The same for one that was not placed yet: on the side that one looks at, from the middle outwards. */
  function standSomewhere(item: Decal): Decal | undefined {
    const { min, max } = bodyBox(),
      side = camera.position.z < 0 ? -1 : 1,
      until = performance.now() + 2500;
    for (const height of [0.55, 0.42, 0.68])
      for (const along of [0.5, 0.36, 0.64, 0.25, 0.75]) {
        if (performance.now() > until) return;
        const from = new T.Vector3(
            T.MathUtils.lerp(min.x, max.x, along),
            T.MathUtils.lerp(min.y, max.y, height),
            side * (Math.max(max.z, -min.z) + 1),
          ),
          pick = pickSurface(
            single.cast(new T.Ray(from, new T.Vector3(0, 0, -side)), setup()),
            setup(),
          );
        if (!(pick?.hit.object instanceof T.Mesh)) continue;
        const part = bindings[(pick.hit.object.material as T.Material).name] as Part | undefined;
        if (!part) continue;
        const found = standBeside({
          ...item,
          placement: {
            part,
            normal: new T.Vector3(0, 0, side),
            right: new T.Vector3(side, 0, 0),
            center: pick.hit.point,
            surface: pick.surface,
          },
        });
        if (found) return found;
      }
  }
  function pairCurrent() {
    const item = current()!,
      close = item.placement ? standBeside(item) : standSomewhere(item),
      /** Rather far away than too small to be read. */
      near = close && close.width >= item.width * 0.75 ? close : (standAnywhere(item) ?? close);
    if (near && !item.placement) {
      edit(near);
      status.textContent =
        '已放置 · 双侧正向' +
        (near.width < item.width * 0.99
          ? ' · 宽度改为 ' + Math.round(near.width * 100) + ' cm'
          : '');
      return;
    }
    if (near) {
      const far = near.placement!.center.distanceTo(item.placement!.center);
      edit(near);
      status.textContent =
        '双侧正向' +
        (far > 0.02 ? ' · 移动了 ' + Math.max(1, Math.round(far * 100)) + ' cm' : '') +
        (near.width < item.width * 0.99
          ? ' · 宽度改为 ' + Math.round(near.width * 100) + ' cm'
          : '');
      return;
    }
    const target = panel();
    if (!target) {
      status.textContent = '两侧都没有放得下的地方 · 请缩小后再试';
      return;
    }
    edit({ ...target, protected: true, linked: false, only: undefined });
    status.textContent = '双侧正向 · 已移到' + target.pair.label + '，尺寸自动适配';
  }
  get('pair').onclick = () => {
    if (current()) {
      pairCurrent();
      commit();
    }
  };
  get('fit').onclick = () => {
    const item = current();
    if (!item?.placement) return;
    const { placement } = item,
      barrel = placement.part.endsWith('_gun'),
      // Identify the original wheel even when the picture is wider than its disc.
      wheel = barrel ? undefined : wheelAt(placement),
      size = Math.max(...field(item)),
      narrow = projector.cut(item) > 0.5,
      toViewer = camera.position.clone().sub(placement.center).normalize(),
      /** The plates beside it that look at the viewer: below the edge of a deck there may be far more room. */
      walls =
        !barrel && !wheel && item.only === undefined && !item.linked
          ? wallsBeside(single.surface, placement.center, toViewer, size, placement.surface.setup)
              .filter(({ normal }) => normal.dot(placement.normal) < 0.95)
              .flatMap(({ normal, middle }) => {
                const right = placement.right
                  .clone()
                  .addScaledVector(normal, -placement.right.dot(normal));
                if (right.length() < 0.7) return [];
                const there = { ...placement, center: middle, normal, right: right.normalize() },
                  far = 0.3 + middle.distanceTo(placement.center) / item.width;
                return projector
                  .rooms({ ...item, pair: undefined, placement: there })
                  .map((room) => ({ ...room, cost: room.cost + far, on: there }));
              })
          : [];
    // Adjacent armour blocks can have quite different normals. Also try
    // projecting the lettering as a single plane facing the reader.
    const front =
      item.lettering &&
      !barrel &&
      !wheel &&
      !skins &&
      !item.linked &&
      item.only === undefined &&
      toViewer.dot(placement.normal) < 0.98 &&
      toViewer.dot(placement.normal) > 0.25
        ? {
            ...placement,
            normal: toViewer,
            right: placement.right
              .clone()
              .addScaledVector(toViewer, -placement.right.dot(toViewer))
              .normalize(),
          }
        : undefined;
    const facing = front
      ? projector.rooms({ ...item, placement: front }).map((room) => ({ ...room, on: front }))
      : [];
    let best: Decal | undefined,
      price = Infinity;
    for (const { center, width, cost, on } of [
      ...projector
        .rooms(wheel && item.only === undefined ? { ...item, only: wheel.id } : item)
        .map((room) => ({ ...room, on: placement })),
      ...facing,
      ...walls,
    ].sort((a, b) => a.cost - b.cost)) {
      if (cost >= price) break;
      const far = center.distanceTo(placement.center);
      // A barrel is often narrower than the room search grid. Do not jump
      // to the turret behind it, even if the text would fit there.
      if (width < fitWidth(item) * (barrel ? 0.8 : TINY)) continue;
      if (barrel && far > Math.min(0.12, item.width / 4)) continue;
      const viewer = camera.position.clone().sub(center).normalize();
      // With most of the picture missing the search can find a clear patch
      // behind a small fitting. Keep its centre in reach and in view.
      if (narrow && far > size / 2) continue;
      if (barrel || narrow) {
        const hit = single.look(
          new T.Ray(camera.position, viewer.clone().negate()),
          placement.surface.setup,
        );
        if (hit?.part !== placement.part || hit.point.distanceTo(center) > 0.06) continue;
      }
      // It keeps its direction, or takes that of the plate over there.
      const slope = plateNormal(
        single.surface,
        center,
        on.normal,
        viewer.dot(on.normal) > 0.2 ? viewer : on.normal,
        width,
        placement.surface.setup,
      );
      for (const normal of slope.dot(on.normal) > 0.998 ? [on.normal] : [on.normal, slope]) {
        const right = on.right.clone().addScaledVector(normal, -on.right.dot(normal)),
          next: Decal = {
            ...item,
            width,
            pair: undefined,
            placement: { ...on, center, normal, right: right.normalize() },
          };
        if (right.lengthSq() < 0.99) continue;
        if (wheel && wheelAt(next.placement!, Math.max(...field(next)))?.id !== wheel.id) continue;
        if (item.pair) next.pair = otherPlacement(next.placement!, next);
        if (item.pair && !next.pair) continue;
        // Best where one sees it now, not on a face that looks elsewhere.
        const own = cost + 2 * Math.max(0, 0.8 - normal.dot(viewer));
        if (own >= price || projector.cut(next) >= CUT) continue;
        best = next;
        price = own;
      }
    }
    if (!best) {
      status.textContent = barrel
        ? '炮管太窄，已保留原位置和尺寸 · 请手动缩小或换用更细的图案'
        : '附近放不下完整的图案，已保留原样 · 可以缩小，或点“放到双侧正向位置”';
      return;
    }
    edit(best);
    commit();
    const far = best.placement!.center.distanceTo(placement.center);
    status.textContent =
      '已完整显示' +
      (far > 0.02 ? ' · 移动了 ' + Math.max(1, Math.round(far * 100)) + ' cm' : '') +
      ' · 宽度' +
      (best.width < item.width * 0.99 ? '改为 ' : ' ') +
      Math.round(fitWidth(best) * 100) +
      ' cm';
  };
  /** What the picture does with the small parts below it. */
  function fittings() {
    const item = current();
    if (!item?.placement) return '';
    const { covered, left } = projector.finding(item);
    const cut = projector.cut(item);
    if (cut > 0.5)
      return ' · 只露出约 ' + Math.max(1, Math.round((1 - cut) * 100)) + '%，这里太窄或被挡住';
    if (cut >= CUT) return ' · 有一部分被切掉，可点“完整显示”';
    if (Math.min(...field(item)) < THIN) return ' · 图案太细，放大后才看得见';
    if (left > 0.01) return item.pair ? ' · 两侧共用贴图的部分未盖住' : ' · 重复零件保持原样';
    if (covered > 0.002) return ' · 盖住的小零件，' + aboard + '同款也会带上颜色';
    return '';
  }
  cover.onchange = () => {
    edit({ cover: cover.checked });
    commit();
    status.textContent = cover.checked
      ? '已盖住重复小零件 · ' + aboard + '别处的同款也会带上颜色'
      : '重复小零件保持原样';
  };
  flip.onchange = () => {
    edit({ mirror: flip.checked });
    commit();
    status.textContent = flip.checked
      ? '另一侧已镜像 · 图案的朝向和这一侧一致'
      : '另一侧不镜像 · 两侧看过去方向一样';
  };
  /** The size of a decal on the vehicle, in metres. */
  const field = ({ width, image }: Decal) => [
    width,
    (width * image.image.height) / image.image.width,
  ];
  /** Barrels are only a few pixels wide from beside: a click right next to one means it. */
  function snap(point: T.Vector2) {
    if (touch(point)) return point;
    for (const far of [4, 8, 12])
      for (let k = 0; k < 8; k++) {
        const turn = (k * Math.PI) / 4,
          near = new T.Vector2(point.x + Math.cos(turn) * far, point.y + Math.sin(turn) * far);
        if (touch(near)?.part) return near;
      }
    return point;
  }
  function place(e: PointerEvent) {
    const point = snap(pointOf(e)),
      pick = draw(point);
    if (!pick?.hit.face) {
      const below = skins && touch(point);
      status.textContent =
        locked === undefined
          ? (below && !below.part ? fixed(below.mesh) + ' · ' : '') +
            '请将贴花移到' +
            surfaces +
            '上'
          : '贴花只能放在锁定的部件上';
      return;
    }
    const { hit, part, target } = pick,
      item = current()!,
      free = linked.checked,
      toViewer = ray.ray.direction.clone().negate(),
      size = Math.max(...field(item)),
      state = pick.surface.setup;
    const touched = hit
      .face!.normal.clone()
      .applyNormalMatrix(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld));
    if (touched.dot(toViewer) < 0) touched.negate();
    const lay = (normal: T.Vector3, center: T.Vector3): Placement => {
      const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).cross(normal);
      if (right.lengthSq() < 1e-6) right.setFromMatrixColumn(camera.matrixWorld, 0);
      return { part, normal, right: right.normalize(), center, surface: pick.surface };
    };
    let placement = lay(
      plateNormal(single.surface, hit.point, touched, toViewer, size, state),
      hit.point,
    );
    // From beside the vehicle a roof or its bevel is a thin line, and nobody could read a picture there.
    const flat = placement.normal.dot(toViewer) < FLAT && Math.abs(toViewer.y) < 0.25,
      walls =
        flat && !target && !part.endsWith('_gun')
          ? wallsBeside(single.surface, hit.point, toViewer, size, state)
          : [];
    let beside: Placement | undefined;
    for (const wall of walls) beside ??= onWall(item, lay(wall.normal, wall.middle), hit.point);
    if (beside) placement = beside;
    const { normal, center } = placement,
      kind = (free ? otherSide(repeating().find) : sides).mostly(
        { point: center, normal },
        placement.right,
        field(item),
        state,
      );
    if (!free && (kind === 'shared' || kind === 'mirror') && !pick.wide && !beside) {
      status.textContent = refusal(kind, center, normal);
      return;
    }
    const pair =
      both.checked && !free ? otherPlacement(placement, item, kind === 'single') : undefined;
    const before = decals;
    edit({
      pair,
      protected: !free,
      linked: free,
      only: target ? target.piece : locked,
      placement,
    });
    const { left, unpaintable } = projector.finding(current()!);
    if (left + unpaintable > 0.8) {
      // Bits of it would show behind a wheel. It stays where it was, or is still to be placed.
      decals = before;
      syncDecals();
      status.textContent = free
        ? '这里不能上色，图案显示不出来 · 请换个位置'
        : '这里不能单独上色，图案显示不出来 · 换个位置，或打开“同款部件一起涂”';
      return;
    }
    if (target) {
      chosen = target;
      setLock();
    }
    let suited = '';
    if (
      !item.placement &&
      !part.endsWith('_gun') &&
      !sized.has(item.id) &&
      projector.cut(current()!) >= CUT
    ) {
      const width = SMALLER.find(
        (width) => width < item.width && projector.cut({ ...current()!, width }) < CUT,
      );
      if (width) {
        edit({ width });
        suited = ' · 宽度按这里调到 ' + Math.round(width * 100) + ' cm';
      }
    }
    status.textContent =
      '已放置 · ' +
      (pair
        ? pairText(current()!, projector.lost(current()!))
        : kind === 'mirror' && free
          ? current()?.lettering
            ? '另一侧文字会反向'
            : '另一侧同步镜像'
          : both.checked
            ? !isSide(normal) && Math.abs(center.z) < widthAcross(normal, placement.right, item) / 2
              ? '压在中线上，不用同步'
              : '另一侧这里不能单独上色，未同步'
            : partLabel(placement.part)) +
      (beside
        ? ' · 点到的面太斜，放在了旁边的立面'
        : pick.bare
          ? ' · 橡胶和裸金属上不显示'
          : flat
            ? Math.abs(normal.y) > 0.6
              ? ' · 从这里看很扁，从上方看才正常'
              : ' · 从这里看很窄，转到正对它的方向再看'
            : fittings()) +
      suited;
    if (refilled) status.textContent += ' · ' + refilled;
    refilled = '';
  }
  /** Lays a picture on a plate next to the touched place, as near to it as all of the picture shows. */
  function onWall(item: Decal, placement: Placement, from: T.Vector3): Placement | undefined {
    const { normal, surface } = placement,
      [width, height] = field(item),
      laid: Decal = {
        ...item,
        pair: undefined,
        protected: !linked.checked,
        linked: linked.checked,
        only: locked,
        placement,
      };
    for (const room of projector.rooms(laid)) {
      const { center } = room;
      if (room.width < width * 0.99 || center.distanceTo(from) > height * 1.5 + 0.35) continue;
      const seen = pickSurface(
        single.cast(
          new T.Ray(camera.position, center.clone().sub(camera.position).normalize()),
          surface.setup,
        ),
        surface.setup,
      );
      if (!(seen?.hit.object instanceof T.Mesh) || seen.hit.point.distanceTo(center) > 0.1)
        continue;
      const part = bindings[(seen.hit.object.material as T.Material).name] as Part | undefined;
      if (!part) continue;
      const found: Placement = { ...placement, part, center, normal, surface: seen.surface };
      if (projector.cut({ ...laid, placement: found }) < CUT) return found;
    }
  }
  /** How far a decal reaches across the vehicle, in metres. */
  function widthAcross(normal: T.Vector3, right: T.Vector3, item: Decal) {
    const along = right.clone().applyAxisAngle(normal, -T.MathUtils.degToRad(item.angle)),
      [width, height] = field(item);
    return (
      Math.abs(along.z) * width + Math.abs(new T.Vector3().crossVectors(normal, along).z) * height
    );
  }
  /** The same decal on the other side, reading the same way, where both sides have a texture of their own. */
  function otherPlacement(
    { center, normal, right, surface }: Placement,
    item: Decal,
    singleHere?: boolean,
  ): Pair | undefined {
    const { setup } = surface;
    // On a roof both would lie on each other in the middle.
    if (!isSide(normal) && Math.abs(center.z) < widthAcross(normal, right, item) / 2) return;
    const place = sides.beyond(center, normal, setup);
    if (!place) return;
    // The slope of this side, not that of a small face which happens to lie at the middle over there.
    const facing = new T.Vector3(normal.x, normal.y, -normal.z),
      // Who looks down on both wings reads them the same way round.
      along = isSide(normal)
        ? turned(right, normal, facing)
        : right.clone().addScaledVector(facing, -right.dot(facing)).normalize();
    if (
      !(
        singleHere ??
        sides.mostly({ point: center, normal }, right, field(item), setup) === 'single'
      ) ||
      sides.mostly({ point: place.point, normal: facing }, along, field(item), setup) !== 'single'
    )
      return;
    return {
      opposite: {
        part: place.part,
        center: place.point,
        normal: facing,
        right: along,
        surface,
        group: place.group,
      },
      width: Infinity,
      height: Infinity,
      label: '',
    };
  }
  linked.onchange = () => {
    spot(locked);
    status.textContent = linked.checked
      ? '同款部件一起上色 · 画一个车轮，其他同款车轮也会有'
      : '每个部件单独上色';
    const item = current();
    if (mode !== 3 || !item?.placement || item.pair?.label) return;
    edit({
      linked: linked.checked,
      protected: !linked.checked,
      pair: linked.checked || !both.checked ? undefined : otherPlacement(item.placement, item),
    });
    commit();
  };
  both.onchange = () => {
    spot(locked);
    showWay();
    const item = current();
    if (mode !== 3 || !item?.placement) return;
    // The chosen decal follows the switch at once, except one standing at a fixed pair of places.
    if (item.pair?.label) return;
    const pair = both.checked && !item.linked ? otherPlacement(item.placement, item) : undefined;
    if (!pair && !item.pair) return;
    edit({ pair });
    commit();
    status.textContent = pair ? pairText(current()!, projector.lost(current()!)) : '已取消另一侧';
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      // The way so far belongs to the view as it is now.
      if (active) work(active, Infinity);
      const item = current();
      if (mode !== 3 || !item || e.ctrlKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const step = Math.sign(e.deltaY || e.deltaX);
      if (!e.shiftKey) sized.add(selected);
      if (e.shiftKey) edit({ angle: ((item.angle + 540 + step * 5) % 360) - 180 }, true);
      else
        edit(
          {
            width:
              T.MathUtils.clamp(
                Math.round(item.width * 100) - step * Math.max(1, Math.round(item.width * 10)),
                2,
                500,
              ) / 100,
          },
          true,
        );
      commit();
    },
    { capture: true, passive: false },
  );
  /** The button or finger that is down, and what there was before it. */
  let press:
      | {
          event: PointerEvent;
          /** Moved too far for a click. */
          far: boolean;
          choosing: boolean;
          decals: Decal[];
          future: Action[];
          status: string;
        }
      | undefined,
    handing = false;
  const pointOf = (e: PointerEvent) => new T.Vector2(e.clientX, e.clientY);
  /** Two fingers turn and zoom the view with every tool: what the first of them began was no stroke. */
  function takeBack() {
    const { event, choosing: asked, decals: pictures, future: later, status: said } = press!;
    press = undefined;
    if (active) {
      const { ink, brush } = active.stroke;
      active = undefined;
      brush.finish();
      if (history.at(-1) === ink) {
        history.pop();
        future.push(...later);
        replay();
      }
    }
    if (moved !== undefined) cancelAnimationFrame(moved);
    drag = moved = waiting = undefined;
    if (decals !== pictures) {
      decals = pictures;
      syncDecals();
    }
    if (asked) chooseLock();
    status.textContent = said;
    // The view has not heard of the first finger yet.
    handing = true;
    canvas.dispatchEvent(new PointerEvent('pointerdown', event));
    handing = false;
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (handing) return;
      if (press) {
        const { event, far } = press,
          fingers = e.pointerType === 'touch' && event.pointerType === 'touch';
        // Later on, a finger that merely rests on the screen costs no stroke.
        if (fingers && (!far || e.timeStamp - event.timeStamp < 400)) takeBack();
        else if (active || drag !== undefined) e.stopImmediatePropagation();
        return;
      }
      if (e.button !== 0 || !e.isPrimary || (mode === 2 && !choosing)) return;
      const item = current();
      if (mode === 3 && !item && !choosing) {
        e.stopImmediatePropagation();
        get('upload').click();
        return;
      }
      press = {
        event: e,
        far: false,
        choosing,
        decals,
        future: [...future],
        status: status.textContent!,
      };
      // A click locks, a drag turns the view.
      if (mode === 2) return;
      e.stopImmediatePropagation();
      canvas.setPointerCapture(e.pointerId);
      if (mode === 3) {
        // Without a picture that waits for its place, the click only locks.
        if (choosing && (!item || item.placement)) return;
        drag = e.pointerId;
        place(e);
        return;
      }
      active = {
        id: e.pointerId,
        stroke: {
          ink: {
            color: color.value,
            erase: mode === 1,
            opacity: +(mode === 1 ? rub : opacity).value / 100,
            // The rubber has a clean edge.
            soft: mode === 1 ? undefined : +softness.value / 100 || undefined,
            rough: mode === 1 ? undefined : +rough.value / 100 || undefined,
            cover: new Map(),
            linked: linked.checked,
            mirror:
              both.checked &&
              (way.value === 'mirror' || (way.value === 'auto' && +size.value >= BROAD)),
          },
          brush: brush(),
          skipped: new Map(),
        },
        point: pointOf(e),
        ways: [],
        drawn: pointOf(e),
        since: [],
        met: [],
      };
      active.stroke.brush.begin(active.stroke.ink);
      draw(active.point, active.stroke);
    },
    true,
  );
  canvas.addEventListener('pointerup', (e) => {
    if (press?.event.pointerId !== e.pointerId) return;
    const { event, far } = press;
    press = undefined;
    // Nothing was painted or placed, and the view was not turned either.
    if (choosing && !active && drag === undefined && !(far && mode === 2)) choose(pointOf(event));
  });
  /** Pixels by which the way may leave the straight line between two places where the brush is set down. */
  const BEND = 1.5;
  /** Whether the way since the last place is a straight line to this one. */
  function isStraight({ drawn, since, point }: Active) {
    const way = point.clone().sub(drawn),
      length = way.length();
    if (!length) return true;
    return since.every((p) => {
      const x = p.x - drawn.x,
        y = p.y - drawn.y,
        along = (x * way.x + y * way.y) / length;
      return (
        Math.abs(x * way.y - y * way.x) / length < BEND && along > -BEND && along < length + BEND
      );
    });
  }
  /** Sets the brush down where the pointer is by now. */
  function dab(active: Active) {
    const { stroke, point, met } = active;
    active.met = [];
    active.since = [];
    active.drawn.copy(point);
    // A few to each brush tell as much as all of them, and a step in depth is always one.
    const apart = +size.value / 800;
    let last: T.Vector3 | undefined;
    draw(
      point,
      stroke,
      met.filter((p) => {
        if (last && last.distanceTo(p) < apart) return false;
        last = p;
        return true;
      }),
    );
  }
  /**
   * Draws along the pointer's way, one place after the other. The brush joins the places where it is set down, so they may
   * lie almost a brush apart; what else the way meets between them is told to it. While more of the way is waiting already,
   * a wide brush takes longer straight steps, and none at the end of each piece.
   */
  function* track(places: { clientX: number; clientY: number }[], active: Active) {
    const { stroke, point } = active;
    stroke.moved = true;
    const { last } = stroke,
      width = last
        ? (+size.value * canvas.clientHeight) /
          (400 * camera.position.distanceTo(last.point) * Math.tan((camera.fov * Math.PI) / 360))
        : 0,
      apart = T.MathUtils.clamp(width * 0.8, 3, 24),
      behind = T.MathUtils.clamp(width * 0.8, 3, 70),
      /** Less than this makes no difference that is worth a dab of its own; it follows when the hand rests. */
      least = width * 0.2;
    for (const [n, { clientX, clientY }] of places.entries()) {
      const from = point.clone(),
        to = new T.Vector2(clientX, clientY),
        distance = from.distanceTo(to),
        steps = Math.ceil(distance / 2);
      for (let i = 1; i <= steps; i++) {
        // A gap in a side skirt may be only one pixel wide. Check the midpoint
        // for exclusions without changing dab spacing or the path to be copied.
        if (!skins && distance > steps)
          checkGap(stroke, touch(point.lerpVectors(from, to, (i - 0.5) / steps)));
        point.lerpVectors(from, to, i / steps);
        const more = active.ways.length > 1,
          far = point.distanceTo(active.drawn),
          end = !more && n === places.length - 1 && i === steps && far >= least,
          due = far >= apart && (far >= behind || !more || !isStraight(active));
        if (!end && !due) {
          const pick = touch(point);
          checkGap(stroke, pick);
          active.since.push(point.clone());
          // Not the far end of a roof along whose line the stroke goes.
          if (pick?.part && foothold(point, pick.hit, stroke).way === undefined)
            active.met.push(pick.hit.point);
          continue;
        }
        dab(active);
        yield;
      }
    }
  }
  let working: number | undefined, resting: ReturnType<typeof setTimeout> | undefined;
  /** The hand rests: the paint comes up to the pointer. */
  function rest() {
    if (active && !active.ways.length && active.since.length) dab(active);
  }
  /**
   * Draws where the pointer has been. What takes longer than a picture may is left to the next ones: the longer the page
   * stood still, the longer would be the way that comes next, and with a wide brush it stood still for seconds.
   */
  function work(active: Active, until = performance.now() + TURN) {
    const { ways } = active;
    while (ways.length && performance.now() < until) if (ways[0].next().done) ways.shift();
    // The end of the way, if more was expected when it was looked at.
    clearTimeout(resting);
    if (!ways.length && active.since.length) {
      if (until === Infinity) dab(active);
      else resting = setTimeout(rest, 50);
    }
    if (working !== undefined) cancelAnimationFrame(working);
    working = ways.length
      ? requestAnimationFrame(() => {
          working = undefined;
          if (active) work(active);
        })
      : undefined;
  }
  let hover = 0,
    moved: number | undefined,
    waiting: PointerEvent | undefined;
  /** Puts the dragged decal where the pointer is by now. `now`: before a picture, if the last places are on the screen. */
  function follow(now?: number) {
    if (moved !== undefined) cancelAnimationFrame(moved);
    if (now !== undefined && painter.isBehind()) {
      moved = requestAnimationFrame(follow);
      return;
    }
    const e = waiting;
    moved = waiting = undefined;
    if (e) place(e);
  }
  canvas.addEventListener('pointerleave', () => {
    cancelAnimationFrame(hover);
    showZone();
    if (choosing) spot();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (press?.event.pointerId === e.pointerId)
      press.far ||=
        pointOf(e).distanceTo(pointOf(press.event)) > (e.pointerType === 'mouse' ? 4 : 10);
    if (drag === e.pointerId) {
      // Once per picture on the screen; a mouse reports more often than that.
      moved ??= requestAnimationFrame(follow);
      waiting = e;
      return;
    }
    if (!active && !e.buttons && (mode !== 2 || choosing)) {
      cancelAnimationFrame(hover);
      hover = requestAnimationFrame(() => {
        if (!active) draw(new T.Vector2(e.clientX, e.clientY));
      });
    }
    if (!active || active.id !== e.pointerId) return;
    // A fast hand gives one event with several places on its way.
    const way = e.getCoalescedEvents?.() ?? [];
    active.ways.push(track(way.length ? way : [e], active));
    if (working === undefined) work(active);
  });
  canvas.addEventListener('lostpointercapture', (e) => {
    if (press?.event.pointerId === e.pointerId) press = undefined;
    if (drag === e.pointerId) {
      follow();
      drag = undefined;
      commit();
    }
    if (active?.id === e.pointerId) {
      const { stroke } = active;
      work(active, Infinity);
      active = undefined;
      stroke.brush.finish();
      finishStroke(stroke);
      tellSkipped(stroke);
      explain(stroke);
    }
  });
  /** The shade at which a part's texture leaves the paint unchanged; the whole model has one. */
  function neutral() {
    const [look] = looks.values();
    if (!look) throw Error('未加载迷彩材质，请等模型显示后重试');
    return look.neutral;
  }
  const ownPixels = new Map<Part, Uint8ClampedArray>();
  /** The paint and the pictures of each texture as the skin has them. */
  function flatten(review: boolean) {
    finishSheets();
    const strokes = sinceClear().filter((action): action is Stroke => 'cover' in action);
    const intent = linkedInk(
      strokes.some((s) => s.linked && !s.erase) ? withCopies(strokes) : [],
      (part) => marksOf(part).data,
    );
    const flat = projector.flatten(intent);
    const rows: string[] = [],
      previews = new Map<Part, Uint8Array>();
    let linkedCount = 0,
      shared = 0;
    for (const [part, layer] of flat) {
      // The fixed paint is the same in every trial of the camouflage bake.
      if (part !== WHOLE) {
        const check = inspectPart(layer.data, marksOf(part).data, undefined, intent.get(part));
        linkedCount += check.linked;
        shared += check.shared;
        if (review && check.pixels) {
          previews.set(part, check.pixels);
          rows.push(partLabel(part) + ' · 共用贴图需确认 ' + check.shared + ' 像素');
        }
      }
      if (!tinted.has(part) || !inked(layer)) continue;
      if (!ownPixels.has(part)) {
        const { map } = [...materials].find(
          ({ name }) => bindings[name] === part && layered.has(name),
        )!;
        ownPixels.set(part, pixelsOf(map!.image as ImageBitmap, layer.width));
      }
      flat.set(part, shaded(layer, ownPixels.get(part)!, neutral()));
    }
    return { flat, rows, previews, shared, linkedCount };
  }
  /** Texels of the layer over the whole vehicle that a pixel of the comparison reaches to each side. */
  const REACH = 3;
  /** With no more square centimetres than this it is not worth another look. */
  const ENOUGH = 40;
  /** Differences below this many square centimetres are only the edges of strokes. */
  const SLIGHT = 6;
  /** Lets the page draw and answer while something long goes on. */
  const breathe = () =>
    new Promise<void>((done) => {
      // Nothing is drawn in a hidden page, and its timers only go off once a second.
      if (!document.hidden) return void setTimeout(done);
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => done();
      port2.postMessage(0);
    });
  /** Says what is about to begin, and waits for a stroke that is still being drawn. Whether nothing else is going on. */
  async function atRest(says: string) {
    if (opening || occupied) return false;
    status.textContent = says;
    // It takes a few seconds: the words come first.
    do await new Promise((done) => setTimeout(done, 30));
    while (active || drag !== undefined);
    return !opening && !occupied;
  }
  type Progress = (share: number, detail?: string) => Promise<void>;
  /**
   * Does something long on the painting, which nobody can change meanwhile. How far it is shows on the stage as soon as
   * somebody would wonder. `step` takes the share of the work that is done.
   */
  async function takeTime<V>(
    doing: string,
    work: (step: Progress) => Promise<V>,
  ) {
    const page = document.querySelector<HTMLElement>('.paint-app')!,
      state = stage.dataset.state,
      notice = get('notice');
    let last = 0,
      percent = 0;
    occupied = page.inert = true;
    stage.dataset.state = 'opening';
    const show = (detail?: string) => {
      const phase =
        percent < 5
          ? '整理图层'
          : percent < 17
            ? '分析可见面'
            : percent < 22
              ? '合成贴图'
              : percent < 63
                ? '对比各视角'
                : '核对差异';
      notice.textContent = '正在' + doing + ' ' + percent + '% · ' + (detail ?? phase);
      status.textContent = notice.textContent;
    };
    try {
      show();
      await breathe();
      return await work(async (share, detail) => {
        const now = performance.now();
        if (share < 0.98 && now - last < 60) return;
        percent = Math.max(percent, Math.min(99, Math.round(share * 100)));
        show(detail);
        await breathe();
        last = performance.now();
      });
    } finally {
      occupied = page.inert = false;
      stage.dataset.state = state;
    }
  }
  /** What shows of the vehicle with its present modifications. */
  let lastSight:
    | {
        setup: number;
        faces: Awaited<ReturnType<typeof facesSeen>>;
        maps: ReturnType<typeof sightMaps>;
      }
    | undefined;
  async function takeSight(step: (share: number) => Promise<void>) {
    const now = setup();
    if (lastSight?.setup !== now) {
      const preview = previewSight?.setup === now ? previewSight : undefined;
      if (preview) preview.progress = step;
      try {
        const faces = preview
          ? await preview.faces.catch(() => facesSeen(renderer, model, step))
          : await facesSeen(renderer, model, step);
        lastSight = { setup: now, faces, maps: sightMaps(homes, faces, layers.get(WHOLE)!.width) };
      } finally {
        if (preview) preview.progress = undefined;
      }
    }
    return lastSight;
  }
  /** A finished layer on the graphics card, which only gets the squares with paint: an empty one is 64 megabytes, too. */
  function sheetOf(layer: Layer) {
    const sheet = inkTexture(layer),
      { data, width } = layer,
      texels = new Uint32Array(data.buffer, data.byteOffset, data.length / 4),
      across = Math.ceil(width / SQUARE),
      squares = new Set<number>();
    for (let i = 0; i < texels.length; i++) {
      if (!texels[i]) continue;
      squares.add(Math.floor(i / width / SQUARE) * across + Math.floor((i % width) / SQUARE));
      // On to the next square.
      i |= SQUARE - 1;
    }
    allot(renderer, sheet);
    handOver(renderer, sheet, squares);
    return sheet;
  }
  /** Keeps the layer over the whole vehicle off what merely stands before or behind the painted places. */
  async function prepare(review: boolean, step: Progress) {
    await step(0);
    await baseReady();
    const report = flatten(review);
    await step(0.05);
    const { flat } = report,
      wide = isWhole(flat) || !!base;
    const painted = flat.get(WHOLE)!,
      sight =
        atlas && (wide || sheer.value) ? await takeSight((x) => step(0.05 + x * 0.1)) : undefined,
      result = wide && sight ? bake(atlas!, painted, marksOf(WHOLE).data, sight.maps) : undefined;
    if (result) flat.set(WHOLE, result.layer);
    // Sheer paint needs what lies below it, whatever is painted on that layer.
    const cloth = wide
      ? sheetOf(flat.get(WHOLE)!)
      : sheer.value && looks.size
        ? inkTexture({ width: 1, height: 1, data: new Uint8ClampedArray(4) })
        : undefined;
    let most: T.DataTexture | undefined;
    const rankedLooks = new Map<Part, Looks | undefined>(),
      unrankedLooks = new Map<Part, Looks | undefined>();
    try {
      const original = new Map(flat),
        lower = new Map<Part, Below>();
      await step(0.17);
      const names = [...layers.keys()],
        own = (from: Map<Part, Layer>) =>
          new Map(
            [...from].flatMap(([part, layer]) =>
              part === WHOLE ? [] : [[names.indexOf(part), layer] as const],
            ),
          );
      /** The layer with all its paint, whoever shows best: what shows in any of the skins below is in here. */
      const all = result
        ? bake(atlas!, painted, marksOf(WHOLE).data).layer
        : wide
          ? painted
          : undefined;
      if (cloth && all) most = sheetOf(all);
      const looksFor = (ranked: boolean) => (part: Part) => {
        const made = ranked ? rankedLooks : unrankedLooks;
        if (!made.has(part)) {
          const possible = ranked ? undefined : rankedLooks.get(part)?.maybe();
          made.set(part, looksOf(part, most ?? cloth!, ranked, possible));
        }
        return made.get(part);
      };
      let views: Views | undefined;
      if (cloth) {
        await restore(flat, cloth, lower, looksFor(true), (share, part) =>
          step(0.17 + share * 0.03, '合成贴图 ' + part),
        );
        await step(0.2);
        const zone = all && new Uint8Array(all.width * all.width),
          maybe = new Map<number, Uint8Array>();
        if (zone) for (let i = 0; i < zone.length; i++) zone[i] = all!.data[i * 4 + 3];
        for (const part of original.keys()) {
          await step(0.2);
          const marks = part === WHOLE ? undefined : looksFor(true)(part)?.maybe().slice();
          if (!marks) continue;
          // What is painted on the texture itself shows as well.
          const { data } = original.get(part)!;
          for (let i = 0; i < marks.length; i++) marks[i] |= data[i * 4 + 3];
          maybe.set(names.indexOf(part), marks);
        }
        views = await lookAround(
          renderer,
          model,
          meshes.map((mesh) => {
            const { name } = material(mesh),
              part = bindings[name],
              inside = sheer.value ? insides.get(name) : undefined;
            return {
              mesh,
              look: layered.has(name) ? looks.get(camouflage(vehicle, name) ?? '') : inside,
              inside: !!inside,
              tint: tinted.has(part) ? neutral() : undefined,
              wide: homes.has(mesh),
              part: names.indexOf(part),
              size: layers.get(part)!.width,
              ink: textures.get(part)!,
              decals: overlays.get(part)!.value,
            };
          }),
          {
            ink: wholeInk.value,
            inkOwner: inkOwner.value,
            decals: overlays.get(WHOLE)!.value,
            decalOwner: decalOwner.value,
            frame,
            sheer: sheer.value,
          },
          zone,
          layers.get(WHOLE)?.width ?? 1,
          maybe,
          soft || small,
          (view, total) => step(0.22 + ((view - 1) / total) * 0.4, `对比各视角 ${view}/${total}`),
        );
      }
      /** What the game will show differently from the workshop, seen from all around the vehicle. */
      function differences(flat: Map<Part, Layer>, baked?: Layer) {
        const found = compareSkin(views!, own(flat), baked);
        for (const [part, area] of found.area) if (area < SLIGHT) found.area.delete(part);
        return { ...found, total: [...found.area.values()].reduce((sum, area) => sum + area, 0) };
      }
      await step(0.63);
      let apart = views && differences(flat, flat.get(WHOLE));
      const before = apart?.total ?? 0;
      if (before > SLIGHT && result && cloth && get<HTMLInputElement>('trimSpill').checked) {
        const { width, data } = result.layer,
          /** The spots of the layer that show at the differences, with those that a pixel of that view passes over. */
          around = ({ wide }: Difference) => {
            const spots = new Set<number>();
            for (const i of wide)
              for (let v = -REACH; v <= REACH; v++)
                for (let u = -REACH; u <= REACH; u++)
                  spots.add(
                    ((Math.floor(i / width) + v) & (width - 1)) * width + ((i + u) & (width - 1)),
                  );
            return spots;
          },
          texels = new Uint32Array(data.buffer, data.byteOffset, width * width);
        /** Whether the faces that show best decide about a texel. */
        let ranked = true,
          tries = 0;
        /** What the colours were before the last change. */
        const old = new Map<number, number>(),
          /** Only what changed goes to the graphics card: all of it are 64 megabytes. */
          renew = (spots: Iterable<number>) => {
            const across = Math.ceil(width / SQUARE),
              squares = new Set<number>();
            for (const i of spots)
              squares.add(
                Math.floor(i / width / SQUARE) * across + Math.floor((i % width) / SQUARE),
              );
            handOver(renderer, cloth, squares);
          },
          takeBack = () => {
            for (const [i, colour] of old) texels[i] = colour;
            renew(old.keys());
          };
        /** Changes the layer, looks again and keeps the change if less differs. */
        async function attempt(
          places: Iterable<number>,
          to: (i: number) => number,
          order = ranked,
        ) {
          old.clear();
          for (const i of places) {
            const now = to(i);
            if (now === texels[i]) continue;
            old.set(i, texels[i]);
            texels[i] = now;
          }
          if (!old.size) return;
          const start = 0.65 + tries++ * 0.09;
          renew(old.keys());
          const next = new Map(original);
          await restore(next, cloth!, lower, looksFor(order), (share, part) =>
            step(start + share * 0.08, `核对差异 · 避让第 ${tries} 轮 · ${part}`),
          );
          const left = differences(next, result!.layer);
          const better = left.total < apart!.total;
          if (better) {
            apart = left;
            ranked = order;
            for (const [part, layer] of next) flat.set(part, layer);
          }
          return { left, better };
        }
        // What shows best took places from other paint. That may have a texture for itself, and then there is room for both:
        // at the differences, or else everywhere, if nobody has a right of way.
        const full = new Uint32Array(all!.data.buffer, all!.data.byteOffset, width * width),
          other: number[] = [];
        for (let i = 0; i < full.length; i++) if (full[i] !== texels[i]) other.push(i);
        if ((await attempt(other, (i) => full[i], false))?.better !== true) {
          takeBack();
          if (
            (await attempt(around(apart!), (i) => (data[i * 4 + 3] ? texels[i] : full[i])))
              ?.better !== true
          )
            takeBack();
        }
        // Take the paint off the layer there. Where the painted place has a texture for itself it goes into that instead.
        if (apart!.total > ENOUGH) {
          const tried = await attempt(around(apart!), (i) => (data[i * 4 + 3] ? 0 : texels[i]));
          if (tried) {
            const { left, better } = tried,
              removed = new Map(old);
            // Where something is missing now it has none, and the drawing goes first.
            const again = await attempt(around(left), (i) => removed.get(i) ?? texels[i]);
            if (again && !again.better) takeBack();
            if (!better && !again?.better) {
              for (const [i, colour] of removed) texels[i] = colour;
              renew(removed.keys());
            }
          }
        }
      }
      await step(0.98);
      if (review) {
        for (const [at, area] of apart?.area ?? []) {
          const part = names[at],
            { width } = layers.get(part)!,
            pixels = report.previews.get(part) ?? new Uint8Array(width * width);
          for (const i of apart!.spots.get(at)!)
            for (const k of [i, i + 1, i - 1, i + width, i - width])
              pixels[(k + pixels.length) % pixels.length] = 255;
          report.previews.set(part, pixels);
          report.rows.push(partLabel(part) + ' · 预计差异约 ' + Math.round(area) + ' cm²');
        }
        for (const [part, pixels] of report.previews) {
          signals.get(part)!.value = coverageTexture(pixels, marksOf(part).width);
        }
      }
      return {
        ...report,
        wide,
        direct: Math.round(apart?.total ?? 0),
        before: Math.round(before),
      };
    } finally {
      cloth?.dispose();
      most?.dispose();
      for (const made of [rankedLooks, unrankedLooks])
        for (const looks of made.values()) looks?.dispose();
    }
  }
  type Looks = ReturnType<typeof partLooks>;
  /** What the places of a part need as a look of their own (restore.ts), if it has any that take camouflage. */
  function looksOf(part: Part, most: T.Texture, ranked: boolean, possible?: Uint8Array): Looks | undefined {
    if (!looks.size) throw Error('未加载迷彩材质，请等模型显示后重试');
    const near = meshes.flatMap((mesh) => {
      const { name } = mesh.material as T.Material,
        inside = sheer.value ? insides.get(name) : undefined,
        look = layered.has(name) ? looks.get(camouflage(vehicle, name)!) : inside;
      return bindings[name] === part && look
        ? [
            {
              mesh,
              look,
              wide: homes.has(mesh),
              inside: !!inside,
              seen: ranked ? lastSight?.faces.get(mesh) : undefined,
            },
          ]
        : [];
    });
    if (!near.length) return;
    return partLooks(renderer, near, layers.get(part)!.width, marksOf(part).data, {
      most,
      ink: wholeInk.value,
      inkOwner: inkOwner.value,
      decals: overlays.get(WHOLE)!.value,
      decalOwner: decalOwner.value,
      frame,
      sheer: sheer.value,
    }, possible);
  }
  /** Writes what the places need into the textures of their parts. */
  async function restore(
    flat: Map<Part, Layer>,
    cloth: T.DataTexture,
    /** What lies below the sheer paint of each part, once it is known. */
    lower: Map<Part, Below>,
    of: (part: Part) => Looks | undefined,
    progress: Progress,
  ) {
    const parts = [...flat].filter(([part]) => part !== WHOLE);
    for (const [i, [part, layer]] of parts.entries()) {
      const label = `部件 ${i + 1}/${parts.length}`;
      await progress(i / parts.length, label);
      const own = of(part);
      if (!own) continue;
      const { width } = layer;
      if (sheer.value && !lower.has(part) && isPartlySheer(layer.data)) {
        const below = own.below();
        border(layer.data, below, width);
        lower.set(part, below);
      }
      // Yield between the all-face mask and the more expensive colour readbacks.
      own.maybe();
      await progress((i + 0.5) / parts.length, label + ' · 合成颜色');
      const look = own.look(cloth),
        below = lower.get(part);
      if (!look && !below) continue;
      const data = layer.data.slice();
      if (look) {
        const from = new Uint32Array(look.buffer),
          to = new Uint32Array(data.buffer);
        for (let k = 0; k < from.length; k++) {
          if (!from[k]) continue;
          const i = k * 4,
            a = data[i + 3] / 255;
          if (!a) to[k] = from[k];
          else {
            for (let c = i; c < i + 3; c++) data[c] = data[c] * a + look[c] * (1 - a);
            data[i + 3] = 255;
          }
        }
      }
      if (below) settle(data, below);
      flat.set(part, { width, height: width, data });
    }
  }
  // Closing the overlay only hides it. Editing the paint, changing fittings
  // or changing spill correction invalidates the report and frees its masks.
  function clearReview(hideOnly = false) {
    if (!reviewing.value && !checkedStatus) return;
    reviewing.value = false;
    if (!hideOnly) {
      checkedStatus = '';
      for (const signal of signals.values()) {
        if (signal.value !== blank) signal.value.dispose();
        signal.value = blank;
      }
    }
    get('inspect').setAttribute('aria-pressed', 'false');
    get('inspect').textContent = '检查导出冲突';
    get('riskReport').hidden = true;
    render();
  }
  /** What of the painting itself is not whole, whatever the skin does with it. */
  function unfinished() {
    const cut = decals.filter((d) => d.placement && projector.cut(d) >= CUT),
      reversed = decals.filter(
        ({ linked, placement, image, width, ...d }) =>
          linked &&
          placement &&
          otherSide(repeating().find).mostly(
            { point: placement.center, normal: placement.normal },
            placement.right,
            field({ ...d, image, width }),
            placement.surface.setup,
          ) === 'mirror',
      ),
      short = sinceClear().filter(
        (action) => 'cover' in action && !action.erase && action.copy && action.copy.share < 0.9,
      ).length;
    return {
      cut,
      notes: [
        ...cut.map(
          (d) =>
            '贴花“' +
            d.name +
            '” · 有 ' +
            Math.max(2, Math.round(projector.cut(d) * 100)) +
            '% 被切掉，选中后可点“完整显示”',
        ),
        ...reversed.map((d) => '贴花“' + d.name + '” · 两侧共用贴图，另一侧是反的'),
        short && '两侧同步 · 有 ' + short + ' 笔在另一侧不完整',
      ].filter((note) => typeof note === 'string'),
    };
  }
  function showReview() {
    reviewing.value = true;
    const report = get('riskReport');
    report.hidden = false;
    report.scrollIntoView({ block: 'nearest' });
    get('inspect').textContent = '关闭冲突标记';
    get('inspect').setAttribute('aria-pressed', 'true');
    status.textContent = checkedStatus;
    render();
  }
  get('inspect').onclick = async () => {
    if (reviewing.value) {
      clearReview(true);
      status.textContent = '已关闭冲突标记';
      return;
    }
    if (!(await atRest('正在检查…')) || reviewing.value || get('inspect').disabled) return;
    if (checkedStatus) return showReview();
    try {
      const { wide, rows, previews, direct, shared, linkedCount, before } = await takeTime(
          '检查',
          (step) => prepare(true, step),
        ),
        { notes } = unfinished();
      get('riskReport').textContent = [
        wide ? '整车迷彩 · 200% / 旋转 0°' : '仅使用部件贴图',
        before > direct && '自动避让后，看得见的差异 ' + before + ' → ' + direct + ' cm²',
        linkedCount && '主动联动 · 共用 ' + linkedCount + ' 像素，已按设置同步',
        direct && '粉红 · 导出后可能与预览不同，可移开这里的图案',
        shared && '紫色 · 共用贴图可能导致其他部件也上色',
        ...notes,
        !rows.length && !notes.length && '当前配置未检出导出冲突',
        ...rows,
        '检测结果仅供参考，请在游戏内确认效果。',
        refits.length && '切换改装件后请重新检查。',
      ]
        .filter(Boolean)
        .join('\n');
      checkedStatus = previews.size
        ? '检查完成 · ' + previews.size + ' 张贴图需复查'
        : '检查完成 · ' +
          (notes.length ? '有 ' + notes.length + ' 处不完整' : '未检出冲突') +
          (linkedCount ? ' · 已识别主动联动' : '');
      showReview();
    } catch (error) {
      reviewing.value = true;
      clearReview();
      status.textContent = '检查失败 · ' + String(error);
    }
  };
  const pictures = pictureFiles(),
    trim = get<HTMLInputElement>('trimSpill'),
    source = armor?.file ?? vehicle.file;
  const imagesOf = (actions: Action[]) =>
    actions.flatMap((action) => ('decals' in action ? action.decals.map((d) => d.image) : []));
  /** What a lock is set on, and its number on the model that is open now. */
  function aboutLock(only: number): Lock {
    if (only <= REFIT_LOCK) return { refit: refits[REFIT_LOCK - only].id };
    if (only < 0) return { part: [...layers.keys()][-1 - only] };
    const { min, max } = findGroups().block(only);
    return { block: { min, max } };
  }
  function lockFor(only: number, { block, part, refit }: Lock) {
    const at = refits.findIndex(({ id }) => id === refit);
    if (refit !== undefined) return at < 0 ? undefined : REFIT_LOCK - at;
    if (part !== undefined) return layers.has(part) ? single.lockOf(part) : undefined;
    return block && findAgain(findGroups(), only, block);
  }
  /** The painting as it is kept, in the draft with the fonts that the user loaded. */
  const written = (actions: Action[], undone: number, withFonts: boolean) =>
    pack(actions, undone, {
      vehicle: id,
      model: source,
      refits: refits.map(({ id, fitted }) => [id, fitted.checked]),
      trim: trim.checked,
      lock: aboutLock,
      picture: pictures.of,
      font(key) {
        const font = fonts.get(key);
        return font && (withFonts ? font : { ...font, bytes: undefined });
      },
    });
  /** What the covers in a draft hold for: this model, textures of this size, and this version of the page. */
  const stamp = [
      source,
      import.meta.url,
      ...[...layers].map(([part, { width }]) => part + width),
    ].join(),
    /** The strokes' covers from a draft. */
    coversIn = (bytes: Uint8Array | undefined) => {
      try {
        return bytes ? unpackCovers(bytes, [...layers.keys()]) : [];
      } catch {
        return [];
      }
    };
  /** Opens a kept painting. What there is already lies below it in the history. Says what is not as it was. */
  async function adopt(saved: Saved, doing: string) {
    const page = document.querySelector<HTMLElement>('.paint-app')!,
      before = {
        history: [...history],
        future: [...future],
        fitted: refits.map(({ fitted }) => fitted.checked),
        trim: trim.checked,
      },
      state = stage.dataset.state;
    const tell = (text: string) => (get('notice').textContent = text);
    function fit(fitted: (boolean | undefined)[]) {
      fitted.forEach((on, i) => (refits[i].fitted.checked = on ?? refits[i].fitted.checked));
      if (armor) applySetup();
    }
    opening = page.inert = true;
    stage.dataset.state = 'opening';
    tell('正在' + doing + '…');
    // The words before the work.
    await new Promise((done) => setTimeout(done, 30));
    try {
      const images = await pictures.read(saved.pictures),
        familyOf = await fonts.adopt(saved.fonts),
        { actions, same, lost } = adapted(
          saved,
          refits.map(({ id }) => id),
          (only) => lockFor(only, saved.locks.get(only)!),
        ),
        first = serial,
        decalOf = new Map<SavedDecal, Decal | undefined>();
      /** Decals whose picture is damaged. */
      const missing = new Set<number>();
      function open(d: SavedDecal) {
        if (!decalOf.has(d)) {
          const image = images[d.image];
          if (!image) missing.add(d.id);
          serial = Math.max(serial, first + d.id);
          decalOf.set(
            d,
            image && {
              ...d,
              id: first + d.id,
              image,
              lettering: d.lettering && {
                ...d.lettering,
                family: familyOf(d.lettering.family),
              },
            },
          );
        }
        return decalOf.get(d) ?? [];
      }
      const opened = actions.map((action): Action => {
        if ('decals' in action)
          return { decals: action.decals.flatMap(open), clear: action.clear, base: action.base };
        const { bytes, middle, covers, ...rest } = action,
          stroke = rest as Stroke,
          known = same && saved.stamp === stamp ? covers : undefined;
        let found: Ink['cover'][] | undefined;
        const coverAt = (side: number) => (found ??= coversIn(known))[side];
        lazy(stroke, 'cover', () => {
          const cover = coverAt(0);
          if (cover) return cover;
          markAs(stroke.surface!.setup);
          return (stroke.linked ? repeating() : single).trace(stroke.dabs!);
        });
        if (stroke.path && middle !== undefined) {
          const copy = (stroke.copy = { middle, mirror: !!stroke.mirror } as NonNullable<
            Stroke['copy']
          >);
          let made: typeof copy | undefined;
          lazy(copy, 'cover', () => coverAt(1) ?? (made ??= copyAt(stroke, middle)).cover);
          lazy(copy, 'share', () => (made ??= copyAt(stroke, middle)).share);
        }
        if (same) isWritten(stroke, bytes, known);
        return stroke;
      });
      if (lock.checked) get('lockOff').click();
      fit(refits.map(({ id }) => saved.refits.find(([name]) => name === id)?.[1]));
      trim.checked = saved.trim;
      const shown = opened.length - saved.undone;
      if (history.length && !history.at(-1)!.clear) history.push({ decals: [], clear: true });
      history.push(...opened.slice(0, shown));
      future.splice(0, Infinity, ...opened.slice(shown).reverse());
      selected = 0;
      // The same modifications in a row: marking the textures for others takes a while.
      const strokes = sinceClear()
        .filter((action): action is Stroke => 'cover' in action)
        .sort((a, b) => a.surface!.setup - b.surface!.setup);
      let until = performance.now() + 60;
      for (const [i, stroke] of strokes.entries()) {
        void stroke.cover;
        void stroke.copy?.cover;
        if (performance.now() < until) continue;
        tell('正在' + doing + ' ' + Math.round(((i + 1) / strokes.length) * 100) + '%');
        await new Promise((done) => setTimeout(done));
        until = performance.now() + 60;
      }
      replay();
      return (
        (missing.size ? ' · 有 ' + missing.size + ' 个贴花的图片已损坏，没有恢复' : '') +
        (saved.late ? ' · 有贴花没来得及保存，请检查一遍' : '') +
        (saved.model !== source || lost ? ' · 模型已更新，笔迹按位置重新画过，请检查一遍' : '')
      );
    } catch (error) {
      history.splice(0, Infinity, ...before.history);
      future.splice(0, Infinity, ...before.future);
      fit(before.fitted);
      trim.checked = before.trim;
      replay();
      throw error;
    } finally {
      opening = page.inert = false;
      stage.dataset.state = state;
    }
  }
  const faultOf = (error: unknown) =>
    error instanceof Error && 'said' in error ? error.message : '无法打开这个文件';
  const visible = () => !get('save').disabled || decals.length > 0;
  /** Asks before a file changes what is on the screen. */
  function askToBring(title: string, go: string) {
    get('bringTitle').textContent = title;
    get('bringGo').textContent = go;
    return ask('bring').then((answer) => answer === 'go');
  }
  /** Opens a painting from an exported ZIP, for another vehicle on that one's page. */
  async function bring(file: File) {
    if (busy() || document.querySelector('dialog[open]')) return;
    status.textContent = '正在读取 ' + file.name + '…';
    try {
      // Without the textures around it, which may be a hundred times larger.
      const inside = new Blob([await projectIn(file)]),
        saved = await openProject(inside);
      if (saved.vehicle !== id) {
        if (!Object.hasOwn(vehicles, saved.vehicle))
          throw wrong('涂装工坊里没有这套涂装的载具，无法打开');
        const { name } = vehicles[saved.vehicle];
        if (!(await askToBring('这是 ' + name + ' 的涂装', '切换并打开'))) {
          status.textContent = '没有导入 · 这是 ' + name + ' 的涂装';
          return;
        }
        await store.send(saved.vehicle, inside, file.name).catch(() => {
          throw wrong('浏览器不允许保存数据 · 请先切换到 ' + name + ' 再导入');
        });
        return change(saved.vehicle);
      }
      const covered = visible();
      if (covered && !(await askToBring('用导入的涂装替换当前画面？', '替换'))) {
        status.textContent = '没有导入';
        return;
      }
      await keep?.save();
      const news = await adopt(saved, '打开涂装');
      // The file still has it.
      exported = history.at(-1);
      status.textContent =
        '已导入 ' + file.name + (covered ? ' · 撤销可以退回原来的画面' : '') + news;
    } catch (error) {
      status.textContent = '导入失败 · ' + faultOf(error);
    }
  }
  function download(file: Blob, name: string) {
    const link = document.createElement('a');
    link.download = name;
    link.href = URL.createObjectURL(file);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }
  projectToFile = async (recovery = false) => {
    try {
      // Only an explicit recovery copy includes removed pictures and redo history.
      const undone = recovery ? future.length : 0,
        painting = recovery ? [...history, ...[...future].reverse()] : shownOnly(history);
      await pictures.write(imagesOf(painting));
      const packed = written(painting, undone, false);
      if (!packed) throw wrong('贴花尚未准备好，请稍后重试');
      download(new Blob([projectFile(packed).slice()]), vehicle.folder + ENDING);
      status.textContent = '已下载 ' + vehicle.folder + ENDING + ' · 用“导入涂装”可以重新打开';
      // The browser takes it over before the page goes.
      if (!recovery) await new Promise((done) => setTimeout(done, 1200));
      return true;
    } catch (error) {
      status.textContent = '下载失败 · ' + faultOf(error);
      return false;
    }
  };
  rescue.onclick = async () => {
    if (busy()) return;
    rescue.disabled = true;
    try {
      await projectToFile?.(true);
    } finally {
      rescue.disabled = false;
    }
  };
  const chooser = get<HTMLInputElement>('importFile');
  get('import').disabled = false;
  get('import').onclick = () => chooser.click();
  chooser.onchange = () => {
    const file = chooser.files?.[0];
    chooser.value = '';
    if (file) bring(file);
  };
  {
    const files = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
    // Dropped beside the stage the browser would leave the page for the file.
    window.addEventListener('dragover', (e) => {
      if (!files(e)) return;
      e.preventDefault();
      stage.classList.add('paint-drop');
    });
    window.addEventListener('dragleave', (e) => {
      if (!e.relatedTarget) stage.classList.remove('paint-drop');
    });
    window.addEventListener('drop', (e) => {
      if (!files(e)) return;
      e.preventDefault();
      stage.classList.remove('paint-drop');
      const dropped = [...e.dataTransfer!.files],
        images = dropped.filter(({ type }) => type.startsWith('image/'));
      if (dropped[0] && /\.(zip|wtpaint)$/i.test(dropped[0].name)) bring(dropped[0]);
      else if (images.length && !busy() && !document.querySelector('dialog[open]'))
        addPictures(images);
      else status.textContent = '请拖入图片，或涂装工坊导出的 ZIP';
    });
  }
  get('save').onclick = async () => {
    if (!(await atRest('正在生成涂装…'))) return;
    try {
      // The painting goes along, so that it can be opened again.
      const painting = shownOnly(history);
      await pictures.write(imagesOf(painting));
      const packed = written(painting, 0, false),
        more: Zippable = packed
          ? { [vehicle.folder + ENDING]: [projectFile(packed), { level: 0 }] }
          : {};
      const risk = await takeTime('生成涂装', (step) => prepare(false, step));
      const { flat, wide } = risk;
      const url = URL.createObjectURL(
        new Blob(
          [
            (skins
              ? await aircraftZip(flat, id, more)
              : skinZip(
                  flat,
                  id,
                  new Map([...looks].map(([name, { tile }]) => [name, tile.image as ImageBitmap])),
                  sheer.value,
                  !!base,
                  more,
                )
            ).slice(),
          ],
          { type: 'application/zip' },
        ),
      );
      const a = document.createElement('a');
      a.download = vehicle.folder + '.zip';
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      if (packed) exported = history.at(-1);
      const { cut } = unfinished();
      status.textContent =
        '已导出 ' +
        a.download +
        ' · 解压到 UserSkins 后刷新游戏涂装' +
        (wide ? '，涂装大小须为 200%、旋转为 0' : '') +
        // A hand's breadth is worth a look.
        (risk.direct >= 60 ? ' · 约 ' + risk.direct + ' cm² 可能与预览不同' : '') +
        (cut.length ? ' · 有 ' + cut.length + ' 个贴花被切掉一部分' : '') +
        (risk.shared ? ' · 共用贴图可能串色，请检查导出冲突' : '') +
        (risk.linkedCount ? ' · 已保留主动联动' : '');
    } catch (error) {
      status.textContent = String(error);
    }
  };
  let greeting = '在' + (skins ? '机身' : '装甲') + '表面拖动试画';
  try {
    const left = sessionStorage.getItem(LEFT);
    sessionStorage.removeItem(LEFT);
    if (left) greeting = left + ' 的涂装已保留，切回去可以继续画';
  } catch {
    /* no storage */
  }
  const [draft, parcel] = await stored;
  const backupMessage = '草稿已保存到备用存储，空间有限 · 建议导出备份';
  if (store.backedUp()) draftStatus(backupMessage);
  // Where the browser gave no answer yet it may do so later; each attempt to store begins anew.
  let drafts = true,
    news = '';
  if (draft)
    try {
      news = await adopt(unpack(draft), '恢复上次的涂装');
      if (visible()) greeting = '已恢复上次的涂装，不要了可以点“清空”' + news;
    } catch (error) {
      greeting = '上次的涂装无法恢复 · ' + faultOf(error);
      // Written by a later version of this page: it stays as it is.
      if (error instanceof Error && 'newer' in error) drafts = false;
    }
  if (parcel)
    try {
      greeting =
        '已导入 ' + parcel.name + (await adopt(await openProject(parcel.file), '打开涂装'));
    } catch (error) {
      greeting = '导入失败 · ' + faultOf(error);
    }
  if (drafts) {
    keep = keeper(store, {
      gather() {
        // Half of a file is no painting.
        if (opening) return;
        const actions = [...history, ...[...future].reverse()];
        if (!actions.length) return null;
        const packed = written(actions, future.length, true);
        return packed && withCovers(packed, actions, stamp);
      },
      prepare: () => pictures.write(imagesOf([...history, ...future])),
      finish: () => imagesOf([...history, ...future]).forEach(pictures.now),
      enrich: () => coverFiles([...history, ...future], [...layers.keys()], busy),
      busy,
      tell(stored) {
        const warning = stored
          ? store.backedUp()
            ? backupMessage
            : ''
          : '草稿未保存，正在重试 · 当前修改仅在本页，离开或刷新前请下载工程文件';
        draftStatus(warning, !stored);
        status.textContent = warning || '草稿已经存上';
      },
    });
    if (parcel || news) keep.touch();
    else if (draft) keep.settle();
  }
  // The browser may have kept the switch over a reload.
  if (lock.checked) chooseLock();
  status.textContent =
    (unknown ? '没有找到链接里的载具，已打开 ' + vehicle.name + ' · ' : '') +
    '模型已就绪 · ' +
    greeting;
  stage.dataset.state = 'ready';
  // After the vehicle has been seen.
  setTimeout(() => gone || camoPanel?.picture().catch(() => {}), 400);
  // What it was loaded with is enough to begin; small screens stay with it.
  if (skins && !small) sharpen(meshes, bindings, skins, render).catch(() => {});
}
start().catch((error) => {
  status.textContent = '加载失败 · ' + String(error);
  get('notice').textContent = '加载失败，请检查 WebGL 后刷新页面';
  stage.dataset.state = 'error';
});
