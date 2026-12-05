interface Point { x: number; y: number }

// Hand-drawn branches in replay view coordinates. Each starts at the animated tip
// on its own cue, then leaves a short line behind a small irregular chip.
const strokes = [
  // cue, distance along the picture, sideways offset, travel time, chip size
  [0,    .88, -.09, 580, 1.05],
  [.05,  .55,  .19, 410,  .72],
  [.13,  .72, -.24, 470,  .85],
  [.24, 1.00,  .06, 610, 1.1],
  [.34,  .42, -.17, 330,  .72],
  [.43,  .79,  .28, 510,  .91],
  [.58,  .61,  .08, 440, 1.0],
  [.66,  .37, -.29, 340,  .70],
  [.82,  .93, -.15, 520,  .83],
  [.96,  .51,  .14, 390,  .79],
] as const;

export const sheddingTime = 420;
const lastFrame = 1720;

export function fragmentTime(elapsed: number, reduced: boolean) {
  if (elapsed < 0 || elapsed >= lastFrame) return -1;
  return reduced ? 590 : elapsed;
}

export function drawReplayFragments(ctx: CanvasRenderingContext2D, from: Point, to: Point, elapsed: number) {
  if (elapsed < 0) return;
  const { width, height } = ctx.canvas;
  const dx = (to.x - from.x) * width, dy = (to.y - from.y) * height;
  const axis = Math.atan2(dy, dx);
  const run = Math.min(width * .16, height * .23);
  const unit = Math.max(.75, Math.min(width, height) / 550);
  ctx.save();
  ctx.translate(from.x * width, from.y * height);
  ctx.rotate(axis);
  const length = Math.hypot(dx, dy);
  for (const [cue, forward, sideways, travel, weight] of strokes) {
    const age = elapsed - cue * sheddingTime;
    const opacity = 1 - Math.max(0, (age - travel - 300) / 390);
    if (age <= 0 || opacity <= 0) continue;
    const progress = Math.min(1, age / travel);
    const along = progress * (1.6 - .6 * progress);
    const reach = Math.hypot(forward, sideways) * run * along;
    ctx.save();
    ctx.translate(cue * length, 0);
    ctx.rotate(Math.atan2(sideways, forward));
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = weight >= 1 ? '#df7036' : '#b65a36';
    ctx.lineWidth = unit * weight;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(reach, 0); ctx.stroke();

    // The darker leading edge stays legible against both grey and red interiors.
    ctx.translate(reach, 0);
    ctx.scale(unit * weight, unit * weight);
    ctx.fillStyle = '#544c40';
    ctx.beginPath(); ctx.moveTo(-4.5, -.7); ctx.lineTo(.7, -1.4);
    ctx.lineTo(2.2, .1); ctx.lineTo(-1.8, 1.3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e6bb80'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(-3.8, -.65); ctx.lineTo(.7, -1.3); ctx.lineTo(1.8, -.2); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
