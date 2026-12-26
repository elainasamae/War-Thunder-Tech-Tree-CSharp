import { MIRRORED, REPEATED } from './coverage';
import type { Ink } from './brush';
import type { Part } from './skin';

// Only suppress a shared-texture warning if *all* visible ink at that texel
// was explicitly linked. A translucent stroke can leave earlier ink visible.
const EMPTY = 0,
  LINKED = 1,
  OTHER = 2;
export function linkedInk(
  strokes: (Ink & { linked?: boolean })[],
  marksOf: (part: Part) => Uint8Array,
) {
  const intent = new Map<Part, Uint8Array>();
  for (const s of strokes) {
    if (!s.linked || s.erase) continue;
    for (const part of s.cover.keys())
      if (!intent.has(part)) intent.set(part, new Uint8Array(marksOf(part).length));
  }
  if (!intent.size) return intent;
  for (const { cover, linked, erase, opacity = 1 } of strokes) {
    for (const [part, { texels, amount }] of cover) {
      const state = intent.get(part);
      if (!state) continue;
      const marks = marksOf(part);
      for (let i = 0; i < texels.length; i++) {
        const at = texels[i];
        if (!(marks[at] & (MIRRORED | REPEATED))) continue;
        const alpha = amount[i] * opacity;
        if (alpha <= 0) continue;
        if (erase) {
          if (alpha === 255) state[at] = EMPTY;
        } else if (!linked) state[at] = OTHER;
        else if (alpha === 255 || state[at] !== OTHER) state[at] = LINKED;
      }
    }
  }
  return intent;
}

/** The already composited decals over the brush. A mixed decal pass records
 * how much unlinked colour is visible, including through transparent holes. */
export function overlayIntent(
  under: number,
  inkAlpha: number,
  decalAlpha: number,
  unlinked: number,
) {
  if (!decalAlpha) return under;
  return unlinked || (decalAlpha < 255 && inkAlpha && under !== LINKED) ? OTHER : LINKED;
}

// One byte per fixed texture pixel, allocated only for parts that need a warning.
// Keep these marks separate from brush coverage: a review must never change a stroke.
export function inspectPart(
  rgba: Uint8ClampedArray,
  marks: Uint8Array,
  conflicts?: Uint8Array,
  intent?: Uint8Array,
) {
  let direct = 0,
    edge = 0,
    shared = 0,
    linked = 0,
    pixels: Uint8Array | undefined;
  for (let n = 0; n < marks.length; n++) {
    const alpha = rgba[n * 4 + 3];
    const fixed = alpha > 0 && (marks[n] & (MIRRORED | REPEATED)) !== 0;
    const risk = alpha === 255 ? 0 : (conflicts?.[n] ?? 0);
    if (!fixed && !risk) continue;
    if (fixed && intent?.[n] === LINKED) {
      linked++;
      if (!risk) continue;
    }
    pixels ??= new Uint8Array(marks.length);
    if (risk === 2) {
      direct++;
      pixels[n] = 255;
    } else if (fixed && intent?.[n] !== LINKED) {
      shared++;
      pixels[n] = 160;
    } else {
      edge++;
      pixels[n] = 80;
    }
  }
  return { direct, edge, shared, linked, pixels };
}
