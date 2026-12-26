/** Where a picture may lie: cells around its present place, 1 where the vehicle can take its colour. */
export type Ground = {
  cols: number;
  rows: number;
  /** The size of all cells together, in metres. */
  width: number;
  height: number;
  good: Uint8Array;
};
/** A place that is not transparent, from the picture's middle, in shares of its width and height. */
export type Dot = [x: number, y: number];

/** Keep a sample of every occupied cell. Averaging alpha on resize can
 * erase a thin outline or even an entire transparent PNG's line drawing. */
export function dotsOf(image: HTMLCanvasElement) {
  const { width, height } = image;
  const scale = Math.min(1, 192 / Math.max(width, height)),
    across = Math.ceil(width * scale),
    down = Math.ceil(height * scale),
    used = new Uint8Array(across * down),
    ctx = image.getContext('2d')!;
  for (let y = 0; y < height; y += 256) {
    const { data } = ctx.getImageData(0, y, width, Math.min(256, height - y));
    for (let i = 0; i < data.length / 4; i++) {
      if (data[i * 4 + 3] < 16) continue;
      const row = Math.floor(((y + Math.floor(i / width)) * down) / height),
        col = Math.floor(((i % width) * across) / width);
      used[row * across + col] = 1;
    }
  }
  const detail: Dot[] = [],
    quick = new Map<number, Dot>();
  for (let i = 0; i < used.length; i++) {
    if (!used[i]) continue;
    const u = ((i % across) + 0.5) / across,
      v = (Math.floor(i / across) + 0.5) / down;
    const dot: Dot = [u - 0.5, 0.5 - v];
    detail.push(dot);
    quick.set(Math.floor(v * 48) * 48 + Math.floor(u * 48), dot);
  }
  return { detail, quick: [...quick.values()] };
}

/** The share of a picture that falls beside what takes colour. `x`, `y`: its middle, in metres. */
export function cutOff(
  { cols, rows, width, height, good }: Ground,
  dots: Dot[],
  size: [width: number, height: number],
  x = 0,
  y = 0,
  /** Counting on is no use beyond this share. */
  most = 1,
) {
  let lost = 0;
  const limit = dots.length * most;
  for (const [u, v] of dots) {
    const col = Math.floor(((x + u * size[0]) / width + 0.5) * cols),
      row = Math.floor(((y + v * size[1]) / height + 0.5) * rows);
    if (col < 0 || row < 0 || col >= cols || row >= rows || !good[row * cols + col]) {
      lost++;
      if (lost > limit) return 1;
    }
  }
  return dots.length ? lost / dots.length : 0;
}

/** Share of a picture that may be missing without anybody noticing. */
export const SPECK = 0.006;
/** A step from one cell to the next that breaks a picture for whoever does not look at it straight on, in metres. */
const STEP = 0.05;
/** Leaves out the cells beside a step, as from the turret to the hull: a picture over it would fall into two halves. */
export function even({ good, ...ground }: Ground, heights: ArrayLike<number>): Ground {
  const { cols, rows } = ground,
    left = good.slice();
  for (let i = 0; i < left.length; i++)
    for (const [j, inside] of [
      [i + 1, i % cols < cols - 1],
      [i + cols, i < cols * (rows - 1)],
    ] as const)
      if (inside && Math.abs(heights[i] - heights[j]) > STEP) left[i] = left[j] = 0;
  return { ...ground, good: left };
}

export type Room = { x: number; y: number; scale: number; cost: number };
/**
 * Places where all of a picture seems to show, the best first: a tenth less in size counts like moving it by a sixth of its
 * width.
 */
export function roomsFor(
  ground: Ground,
  dots: Dot[],
  size: [width: number, height: number],
  /** Where the picture should rather lie, and how far away from there counts like a picture of no width at all. */
  { from: [fromX, fromY], reach }: { from: [x: number, y: number]; reach: number } = {
    from: [0, 0],
    reach: size[0],
  },
) {
  const { cols, rows, width, height } = ground,
    moves: { x: number; y: number; far: number }[] = [{ x: fromX, y: fromY, far: 0 }];
  const pace = Math.max(1, Math.round(Math.min(cols, rows) / 60));
  for (let row = 0; row < rows; row += pace)
    for (let col = 0; col < cols; col += pace) {
      const x = ((col + 0.5) / cols - 0.5) * width,
        y = ((row + 0.5) / rows - 0.5) * height;
      moves.push({ x, y, far: Math.hypot(x - fromX, y - fromY) / reach });
    }
  moves.sort((a, b) => a.far - b.far);
  const found: Room[] = [];
  for (let scale = 1; scale > 0.24; scale -= 0.06) {
    const now: [number, number] = [size[0] * scale, size[1] * scale],
      near: Room[] = [];
    for (const { x, y, far } of moves) {
      // Some that are not neighbours: the surface may turn out to be another one there.
      if (near.some((n) => Math.hypot(n.x - x, n.y - y) < size[0] * 0.14)) continue;
      if (cutOff(ground, dots, now, x, y, SPECK) > SPECK) continue;
      near.push({ x, y, scale, cost: 1.65 * (1 - scale) + far });
      if (near.length === 4) break;
    }
    found.push(...near);
  }
  return found.sort((a, b) => a.cost - b.cost).slice(0, 18);
}
