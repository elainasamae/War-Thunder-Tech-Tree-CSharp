import type { Cover, Ink } from './brush';

/**
 * Sheer paint: strokes and pictures through which some of what lies below shows. Colours are mixed as a picture editor does
 * it, in the steps of the screen and not in light, because the strokes on a layer, the pictures and the exported camouflage
 * are mixed like that as well. Where nothing is sheer all stays as it was, to the last byte: `sheer` is off.
 */
export const LAY = `
uniform bool sheer;
vec3 lay(vec3 below, vec3 colour, float much) {
  if (!sheer) return mix(below, colour, much);
  if (much <= 0.) return below;
  return sRGBTransferEOTF(vec4(mix(
    sRGBTransferOETF(vec4(clamp(below, 0., 1.), 1.)).rgb,
    sRGBTransferOETF(vec4(clamp(colour, 0., 1.), 1.)).rgb, much), 1.)).rgb;
}`;

/** Whether something shows through a stroke or a picture. */
export const isSheer = ({ opacity = 1, soft = 0 }: { opacity?: number; soft?: number }) =>
  opacity < 1 || soft > 0;

/** The places that two texels' paint is for (whole.ts), in one: the greatest and the least of both. */
export const widest = (a: number, b: number) =>
  ((Math.max(a >>> 24, b >>> 24) << 24) |
    (Math.max((a >>> 16) & 255, (b >>> 16) & 255) << 16) |
    (Math.min((a >>> 8) & 255, (b >>> 8) & 255) << 8) |
    Math.min(a & 255, b & 255)) >>>
  0;

/** A stroke and its copy on the other side as one: where they meet the paint grows no thicker. */
export function together(one: Ink['cover'], other: Ink['cover']): Ink['cover'] {
  const all: Ink['cover'] = new Map(one);
  for (const [part, more] of other) {
    const first = one.get(part);
    if (!first) {
      all.set(part, more);
      continue;
    }
    const both: Cover = {
        texels: [...first.texels],
        amount: [...first.amount],
        owner: [...first.owner],
      },
      slot = new Map(first.texels.map((at, k) => [at, k]));
    more.texels.forEach((at, n) => {
      const k = slot.get(at);
      if (k === undefined) {
        both.texels.push(at);
        both.amount.push(more.amount[n]);
        both.owner.push(more.owner[n]);
        return;
      }
      both.amount[k] = Math.max(both.amount[k], more.amount[n]);
      both.owner[k] = widest(both.owner[k], more.owner[n]);
    });
    all.set(part, both);
  }
  return all;
}

/** The darkest and the brightest of what lies below a part's paint, over all places with a texel; alpha where there is one. */
export type Below = { low: Uint8Array; high: Uint8Array };
/** So far apart, of 255, two colours are still one to the eye. */
export const ALIKE = 36;
const LINEAR = Float64Array.from({ length: 256 }, (_, i) =>
  i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4,
);
const linear = (x: number) => (x <= 10.31475 ? x / 3294.6 : ((x / 255 + 0.055) / 1.055) ** 2.4),
  steps = (x: number) => 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);

/** Whether something may show through a part's paint; the soft edges of strokes count as well. */
export function isPartlySheer(data: Uint8ClampedArray) {
  for (let i = 3; i < data.length; i += 4) if (data[i] && data[i] < 255) return true;
  return false;
}
/**
 * The border that is painted beyond the edges, for filtering, has nothing below it, nor have faces thinner than a texel:
 * they take what lies beside them.
 */
export function border(data: Uint8ClampedArray, { low, high }: Below, width: number) {
  const size = width * width;
  for (let round = 0; round < 4; round++) {
    const found: number[] = [];
    for (let i = 0; i < size; i++) {
      if (low[i * 4 + 3] || !data[i * 4 + 3] || data[i * 4 + 3] === 255) continue;
      const x = i % width,
        beside = [
          x ? i - 1 : i + width - 1,
          x === width - 1 ? i - width + 1 : i + 1,
          (i + size - width) % size,
          (i + width) % size,
        ].find((k) => low[k * 4 + 3]);
      if (beside !== undefined) found.push(i, beside);
    }
    if (!found.length) return;
    for (let n = 0; n < found.length; n += 2)
      for (const side of [low, high])
        side.copyWithin(found[n] * 4, found[n + 1] * 4, found[n + 1] * 4 + 4);
  }
}
/**
 * Gives a part's texture in the skin the finished colour, with what lies below the paint in it. The game lays that texture
 * over the camouflage by its alpha and mixes light, so that sheer paint would look different there. Only where places with
 * one texel have different camouflage below does the alpha let that through; its colour is then such that the darkest and
 * the brightest of them come out right.
 */
export function settle(data: Uint8ClampedArray, { low, high }: Below) {
  const out = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (!low[i + 3] || !data[i + 3] || data[i + 3] === 255) continue;
    const a = data[i + 3] / 255;
    let apart = 0;
    for (let k = i; k < i + 3; k++) apart = Math.max(apart, high[k] - low[k]);
    if (apart <= ALIKE) {
      for (let k = i; k < i + 3; k++) data[k] = data[k] * a + ((low[k] + high[k]) / 2) * (1 - a);
      data[i + 3] = 255;
      continue;
    }
    // How much of the difference between them is left, and with it how much the game has to let through.
    let was = 0,
      left = 0,
      least = 0;
    for (let k = 0; k < 3; k++) {
      const [dark, bright] = [low[i + k], high[i + k]],
        [one, other] = [dark, bright].map((x) => linear(data[i + k] * a + x * (1 - a)));
      was += LINEAR[bright] - LINEAR[dark];
      left += other - one;
      // The colour itself has to stay between black and white.
      const middle = (LINEAR[dark] + LINEAR[bright]) / 2,
        wanted = (one + other) / 2;
      out[k] = wanted;
      least = Math.max(
        least,
        wanted > middle ? (wanted - middle) / (1 - middle) : (middle - wanted) / (middle || 1),
      );
    }
    const much = Math.ceil(255 * Math.min(1, Math.max(least, 1 - left / was))) / 255;
    for (let k = 0; k < 3; k++) {
      const middle = (LINEAR[low[i + k]] + LINEAR[high[i + k]]) / 2;
      data[i + k] = much ? steps((out[k] - middle * (1 - much)) / much) : 0;
    }
    data[i + 3] = much * 255;
  }
}
