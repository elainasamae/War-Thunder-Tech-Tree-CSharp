import * as T from 'three';
import { SQUARE } from './brush';

/**
 * Gives an empty layer its room on the graphics card. The card clears it by itself; to send millions of empty texels would
 * hold up the first stroke.
 */
export function allot(renderer: T.WebGLRenderer, sheet: T.DataTexture) {
  sheet.source.dataReady = false;
  sheet.needsUpdate = true;
  renderer.initTexture(sheet);
  // Should the card lose its memory, all of it is sent again.
  sheet.source.dataReady = true;
}

/** Joins squares of a grid to rectangles: x, y, width and height in squares. */
export function joined(squares: Iterable<number>, across: number) {
  const done: [x: number, y: number, width: number, height: number][] = [],
    /** Those that end right above the present line, by their left edge. */
    above = new Map<number, (typeof done)[number]>();
  let run: (typeof done)[number] | undefined;
  function close() {
    if (!run) return;
    const [x, y, width] = run,
      upper = above.get(x);
    if (upper && upper[2] === width && upper[1] + upper[3] === y) upper[3]++;
    else {
      done.push(run);
      above.set(x, run);
    }
    run = undefined;
  }
  for (const square of [...squares].sort((a, b) => a - b)) {
    const x = square % across,
      y = Math.floor(square / across);
    if (run && run[1] === y && run[0] + run[2] === x) run[2]++;
    else {
      close();
      run = [x, y, 1, 1];
    }
  }
  close();
  return done;
}

const senders = new WeakMap<T.DataTexture, T.DataTexture>();
/** Sends the changed squares of a layer to the graphics card, not all of it for every dab. */
export function handOver(renderer: T.WebGLRenderer, sheet: T.DataTexture, squares: Set<number>) {
  const { data, width, height } = sheet.image;
  // three.js takes the texels of another texture's array only if the card does not know that one.
  let sender = senders.get(sheet);
  if (!sender) senders.set(sheet, (sender = new T.DataTexture(data, width, height)));
  for (const [x, y, w, h] of joined(squares, Math.ceil(width / SQUARE))) {
    const from = new T.Vector2(x, y).multiplyScalar(SQUARE),
      to = new T.Vector2(x + w, y + h).multiplyScalar(SQUARE).min(new T.Vector2(width, height));
    renderer.copyTextureToTexture(sender, sheet, new T.Box2(from, to), from);
  }
}
