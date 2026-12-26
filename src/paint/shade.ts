import * as T from 'three';
import type { Layer } from './brush';

/**
 * The game multiplies its camouflage with the part's own texture, so that shadows, dirt and scratches show through; what is
 * painted on the layer over the whole vehicle (whole.ts) therefore looks like paint. A skin's own texture for a part covers
 * everything as it is, and one stroke would change its shade from plate to plate. So the same shade goes into that texture.
 * Where a part takes no camouflage, as on rubber and bare metal, the colour stays what it is.
 */
export const SHADE = `
vec3 shadeOf(vec4 own, vec3 neutral) {
  return mix(vec3(1.), own.rgb / neutral, clamp((own.a * 255. - 128.) / 127., 0., 1.));
}`;

/** Brightness as a number for calculating, 0 … 1, of each of the 256 steps. */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) =>
  i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4,
);
const FINE = 8191,
  /** The way back. */
  STEPS = Uint8ClampedArray.from({ length: FINE + 1 }, (_, i) => {
    const x = i / FINE;
    return 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);
  });

/** The paint of one part as it goes into the skin. `own` is the part's texture in the size of the layer, straight RGBA. */
export function shaded(layer: Layer, own: Uint8ClampedArray, neutral: T.Color): Layer {
  const { width, height, data } = layer,
    out = data.slice(),
    usual = neutral.toArray();
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const takes = Math.min(1, Math.max(0, (own[i + 3] - 128) / 127));
    if (takes)
      for (let k = 0; k < 3; k++) {
        const shade = 1 - takes + (takes * LINEAR[own[i + k]]) / usual[k];
        out[i + k] = STEPS[Math.min(FINE, Math.round(LINEAR[data[i + k]] * shade * FINE))];
      }
  }
  return { width, height, data: out };
}
/** The pixels of a part's texture in the size of its layer. */
export function pixelsOf(image: CanvasImageSource, width: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = width;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, width, width);
  return ctx.getImageData(0, 0, width, width).data;
}
