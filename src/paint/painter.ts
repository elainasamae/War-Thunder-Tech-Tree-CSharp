import { falloff, rasterTriangle, TriangleGrid, connectedPieces, type TriangleSet, type Vec3 } from './raster';

/** One paint layer: transparent RGBA pixels laid over one of the model's colour textures. */
export interface Layer {
  width: number;
  height: number;
  /** Straight (not premultiplied) RGBA. */
  data: Uint8Array;
  /** Paint mask of the base texture (255 = paintable hull), sampled at this layer's size. */
  mask?: Uint8Array;
  /** Pixels changed since the screen last showed this layer: [x0, y0, x1, y1]. */
  dirty?: [number, number, number, number];
}

/** Records that a rectangle of a layer changed. */
export function touchRect(layer: Layer, x0: number, y0: number, x1: number, y1: number) {
  const d = layer.dirty;
  layer.dirty = d ? [Math.min(d[0], x0), Math.min(d[1], y0), Math.max(d[2], x1), Math.max(d[3], y1)] : [x0, y0, x1, y1];
}

export type RGB = [number, number, number];

/** A decal: RGBA pixels stamped flat onto the surface. */
export interface DecalImage { width: number; height: number; data: Uint8ClampedArray | Uint8Array }

interface Change { layer: number; x: number; y: number; width: number; height: number; before: Uint8Array; after?: Uint8Array }
interface Touched { before: Uint8Array; cover: Uint8Array; x0: number; y0: number; x1: number; y1: number }

const HISTORY_BYTES = 256 * 1024 * 1024;

/**
 * Paints into the layers of one model. Pixels a stroke covers several times keep
 * their highest coverage, so a stroke at half opacity stays at half opacity.
 */
export class Painter {
  readonly grid: TriangleGrid;
  private pieces?: Uint32Array;
  private stroke = new Map<number, Touched>();
  private undoStack: Change[][] = [];
  private redoStack: Change[][] = [];
  /** Whether paint stays on the hull's paintable surface and off tracks, glass and fittings. */
  maskOnly = true;

  constructor(
    readonly layers: Layer[],
    readonly triangles: TriangleSet,
    /** Parts whose base texture carries a paint mask. */
    readonly maskedParts: Set<number>,
    private readonly changed: (layer: number) => void = () => {},
  ) {
    this.grid = new TriangleGrid(triangles);
  }

  get hasMask() { return this.maskedParts.size > 0; }
  get canUndo() { return this.undoStack.length > 0 || this.stroke.size > 0; }
  get canRedo() { return this.redoStack.length > 0; }

  /**
   * Whether a triangle takes paint, and whether its pixels are limited by the layer's mask.
   * Erasing reaches everything: the mask keeps new paint off tracks and glass, but paint already
   * there (from partly masked edge pixels, or laid with the limit off) must still come off.
   */
  private reach(t: number, erase = false) {
    const masked = this.maskedParts.has(this.triangles.part[t]);
    if (erase || !this.maskOnly || !this.hasMask) return { paints: true, masked: false };
    return { paints: masked, masked };
  }

  private touch(layerIndex: number) {
    let state = this.stroke.get(layerIndex);
    if (!state) {
      const layer = this.layers[layerIndex];
      state = {
        before: layer.data.slice(), cover: new Uint8Array(layer.width * layer.height),
        x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity,
      };
      this.stroke.set(layerIndex, state);
    }
    return state;
  }

  private mark(state: Touched, layer: Layer, index: number) {
    const x = index % layer.width, y = (index - x) / layer.width;
    if (x < state.x0) state.x0 = x;
    if (x > state.x1) state.x1 = x;
    if (y < state.y0) state.y0 = y;
    if (y > state.y1) state.y1 = y;
    const d = layer.dirty;
    if (!d) layer.dirty = [x, y, x, y];
    else {
      if (x < d[0]) d[0] = x;
      if (x > d[2]) d[2] = x;
      if (y < d[1]) d[1] = y;
      if (y > d[3]) d[3] = y;
    }
  }

  /** Writes colour `rgb` at strength `cover` (0–255) over the pixel as it was before the stroke. */
  private apply(layer: Layer, state: Touched, index: number, cover: number, opacity: number, rgb: RGB | undefined, masked: boolean) {
    if (cover <= state.cover[index]) return;
    state.cover[index] = cover;
    let alpha = cover / 255 * opacity;
    if (masked && layer.mask) alpha *= layer.mask[index] / 255;
    const o = index * 4, before = state.before, data = layer.data;
    const ba = before[o + 3] / 255;
    if (!rgb) {
      data[o] = before[o]; data[o + 1] = before[o + 1]; data[o + 2] = before[o + 2];
      data[o + 3] = Math.round(before[o + 3] * (1 - alpha));
    } else {
      const outA = alpha + ba * (1 - alpha);
      if (outA <= 0) { data[o + 3] = 0; return; }
      for (let c = 0; c < 3; c++) data[o + c] = Math.round((rgb[c] * alpha + before[o + c] * ba * (1 - alpha)) / outA);
      data[o + 3] = Math.round(outA * 255);
    }
  }

  /** Paints a round brush dab at a surface point. `rgb` undefined erases. */
  brush(center: Vec3, normal: Vec3, radius: number, rgb: RGB | undefined, opacity: number, hardness: number) {
    const set = this.triangles;
    for (const t of this.grid.near(center, radius)) {
      // Skip faces turned away from the brush, so thin plates are not painted through.
      const n = t * 3;
      if (set.normals[n] * normal[0] + set.normals[n + 1] * normal[1] + set.normals[n + 2] * normal[2] < 0.15) continue;
      const { paints, masked } = this.reach(t, !rgb);
      if (!paints) continue;
      const index = set.layer[t], layer = this.layers[index], state = this.touch(index);
      rasterTriangle(set, t, layer.width, layer.height, { center, radius }, (pixel, _x, _y, _z, distance) => {
        const cover = Math.round(falloff(distance, radius, hardness) * 255);
        if (!cover) return;
        this.mark(state, layer, pixel);
        this.apply(layer, state, pixel, cover, opacity, rgb, masked);
      });
      this.changed(index);
    }
  }

  /**
   * Stamps an image flat onto the surface around `center`. `right` and `up` are
   * unit vectors in the surface's plane; `size` is the image's width in metres.
   */
  decal(center: Vec3, normal: Vec3, right: Vec3, up: Vec3, size: number, image: DecalImage, opacity: number) {
    const aspect = image.height / image.width, height = size * aspect;
    const radius = Math.hypot(size, height) / 2;
    const set = this.triangles;
    for (const t of this.grid.near(center, radius)) {
      const n = t * 3;
      if (set.normals[n] * normal[0] + set.normals[n + 1] * normal[1] + set.normals[n + 2] * normal[2] < 0.25) continue;
      const { paints, masked } = this.reach(t);
      if (!paints) continue;
      const index = set.layer[t], layer = this.layers[index], state = this.touch(index);
      const rgb: RGB = [0, 0, 0];
      rasterTriangle(set, t, layer.width, layer.height, { center, radius }, (pixel, x, y, z) => {
        const dx = x - center[0], dy = y - center[1], dz = z - center[2];
        const u = (dx * right[0] + dy * right[1] + dz * right[2]) / size + 0.5;
        const v = 0.5 - (dx * up[0] + dy * up[1] + dz * up[2]) / height;
        if (u < 0 || u >= 1 || v < 0 || v >= 1) return;
        const o = (Math.floor(v * image.height) * image.width + Math.floor(u * image.width)) * 4;
        const cover = image.data[o + 3];
        if (!cover) return;
        rgb[0] = image.data[o]; rgb[1] = image.data[o + 1]; rgb[2] = image.data[o + 2];
        this.mark(state, layer, pixel);
        // One stamp writes each pixel once; a neighbouring triangle's overlap must not stack.
        if (state.cover[pixel]) return;
        this.apply(layer, state, pixel, cover, opacity, rgb, masked);
      });
      this.changed(index);
    }
  }

  /** Fills the connected piece of the model that triangle `t` belongs to. */
  fillPiece(t: number, rgb: RGB | undefined, opacity: number) {
    this.pieces ??= connectedPieces(this.triangles);
    const piece = this.pieces[t], set = this.triangles;
    for (let i = 0; i < set.count; i++) {
      if (this.pieces[i] !== piece) continue;
      const { paints, masked } = this.reach(i, !rgb);
      if (!paints) continue;
      const index = set.layer[i], layer = this.layers[index], state = this.touch(index);
      rasterTriangle(set, i, layer.width, layer.height, undefined, pixel => {
        this.mark(state, layer, pixel);
        this.apply(layer, state, pixel, 255, opacity, rgb, masked);
      });
      this.changed(index);
    }
  }

  /** Fills every layer: the whole paintable surface. */
  fillAll(rgb: RGB | undefined, opacity: number) {
    const used = new Map<number, { paints: boolean; masked: boolean }>();
    for (let t = 0; t < this.triangles.count; t++) {
      const reach = this.reach(t, !rgb), index = this.triangles.layer[t], seen = used.get(index);
      if (!seen) used.set(index, reach);
      else { seen.paints ||= reach.paints; seen.masked &&= reach.masked; }
    }
    for (const [index, reach] of used) {
      if (!reach.paints) continue;
      const layer = this.layers[index], state = this.touch(index);
      state.x0 = 0; state.y0 = 0; state.x1 = layer.width - 1; state.y1 = layer.height - 1;
      touchRect(layer, 0, 0, layer.width - 1, layer.height - 1);
      for (let i = 0; i < layer.width * layer.height; i++) this.apply(layer, state, i, 255, opacity, rgb, reach.masked);
      this.changed(index);
    }
  }

  /** Ends the current stroke and records it for undo. */
  commit() {
    const changes: Change[] = [];
    for (const [index, state] of this.stroke) {
      if (state.x1 < state.x0) continue;
      const layer = this.layers[index];
      const width = state.x1 - state.x0 + 1, height = state.y1 - state.y0 + 1;
      changes.push({ layer: index, x: state.x0, y: state.y0, width, height, before: crop(state.before, layer.width, state.x0, state.y0, width, height) });
    }
    this.stroke.clear();
    if (!changes.length) return false;
    this.undoStack.push(changes);
    this.redoStack = [];
    let bytes = 0;
    for (let i = this.undoStack.length - 1; i >= 0; i--) {
      bytes += this.undoStack[i].reduce((sum, change) => sum + change.before.length, 0);
      if (bytes > HISTORY_BYTES) { this.undoStack.splice(0, i + 1); break; }
    }
    return true;
  }

  /** Drops the stroke in progress, putting its pixels back as they were (e.g. when a second finger turns it into a camera gesture). */
  cancel() {
    for (const [index, state] of this.stroke) {
      if (state.x1 < state.x0) continue;
      const layer = this.layers[index];
      const width = state.x1 - state.x0 + 1, height = state.y1 - state.y0 + 1;
      paste(layer.data, layer.width, state.x0, state.y0, width, height, crop(state.before, layer.width, state.x0, state.y0, width, height));
      touchRect(layer, state.x0, state.y0, state.x1, state.y1);
      this.changed(index);
    }
    this.stroke.clear();
  }

  private swap(from: Change[][], to: Change[][], key: 'before' | 'after') {
    this.commit();
    const changes = from.pop();
    if (!changes) return false;
    for (const change of changes) {
      const layer = this.layers[change.layer];
      const current = crop(layer.data, layer.width, change.x, change.y, change.width, change.height);
      paste(layer.data, layer.width, change.x, change.y, change.width, change.height, change[key]!);
      touchRect(layer, change.x, change.y, change.x + change.width - 1, change.y + change.height - 1);
      if (key === 'before') change.after = current;
      else change.before = current;
      this.changed(change.layer);
    }
    to.push(changes);
    return true;
  }

  /** Replaces a layer's paint, e.g. from an opened project, and forgets the undo history. */
  replace(index: number, data: Uint8Array) {
    const layer = this.layers[index];
    layer.data.set(data.subarray(0, layer.data.length));
    touchRect(layer, 0, 0, layer.width - 1, layer.height - 1);
    this.stroke.clear();
    this.undoStack = [];
    this.redoStack = [];
    this.changed(index);
  }

  undo() { return this.swap(this.undoStack, this.redoStack, 'before'); }
  redo() { return this.swap(this.redoStack, this.undoStack, 'after'); }

  /** Paint colour at a layer pixel, if any was painted there. */
  colourAt(layerIndex: number, pixel: number): RGB | undefined {
    const data = this.layers[layerIndex].data, o = pixel * 4;
    return data[o + 3] > 127 ? [data[o], data[o + 1], data[o + 2]] : undefined;
  }

  /** Whether any layer holds paint. */
  get painted() {
    return this.layers.some(layer => {
      for (let o = 3; o < layer.data.length; o += 4) if (layer.data[o]) return true;
      return false;
    });
  }
}

function crop(data: Uint8Array, stride: number, x: number, y: number, width: number, height: number) {
  const out = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const start = ((y + row) * stride + x) * 4;
    out.set(data.subarray(start, start + width * 4), row * width * 4);
  }
  return out;
}

function paste(data: Uint8Array, stride: number, x: number, y: number, width: number, height: number, source: Uint8Array) {
  for (let row = 0; row < height; row++) {
    data.set(source.subarray(row * width * 4, (row + 1) * width * 4), ((y + row) * stride + x) * 4);
  }
}

/** Parses #rrggbb. */
export function parseColour(hex: string): RGB {
  const value = Number.parseInt(hex.replace('#', ''), 16) || 0;
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function colourHex([r, g, b]: RGB) {
  return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
}
