import { drawReplayFragments, fragmentTime, sheddingTime } from './replayFragments';
import { drawProjectile, type ProjectileAppearance } from './projectileArt';

export const replayTimes = { arrival: 1450, mark: 1910, reveal: 2160, track: 2650, fragments: 3920, damage: 4730, end: 6590 };
export function fraction(t: number, start: number, end: number) { return Math.min(1, Math.max(0, (t - start) / (end - start))); }
export function smooth(t: number) { return t * t * (3 - 2 * t); }
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
interface Point { x: number; y: number }
interface Track { start: Point; end: Point }
const inside: Track = { start: { x: .24, y: .57 }, end: { x: .45, y: .492 } };
const innerFlightEnd = replayTimes.fragments + sheddingTime;
const sheddingStart = pointOn(inside, fraction(replayTimes.fragments, replayTimes.track, innerFlightEnd));

function pointOn(track: Track, progress: number): Point {
  return { x: mix(track.start.x, track.end.x, progress), y: mix(track.start.y, track.end.y, progress) };
}
function crop(focus: Point, zoom: number) {
  // Leave space ahead of the nose and keep all crop edges inside the captured view.
  const offset = (anchor: number, position: number) => Math.max(1 - zoom, Math.min(0, anchor - position * zoom));
  return { x: offset(.42, focus.x), y: offset(.51, focus.y), zoom };
}

// Both the projectile and the viewport sample the same animation frame. The interior
// track is a fixed piece of screen artwork, shared by every vehicle and ammunition type.
export function followFrame(t: number, hit: Point, hasInterior: boolean, reduced: boolean) {
  const times = replayTimes;
  const outer: Track = { start: { x: Math.max(.025, hit.x - .39), y: Math.min(.94, hit.y + .19) }, end: hit };
  const outerHead = pointOn(outer, reduced ? 1 : fraction(t, 0, times.arrival));
  const innerHead = pointOn(inside, reduced ? 1 : fraction(t, times.track, innerFlightEnd));
  const blend = hasInterior ? smooth(fraction(t, times.reveal, times.track)) : 0;
  const release = smooth(fraction(t, innerFlightEnd + 180, times.end - 480));
  const follow = reduced ? 0 : blend * (1 - release);
  const close = crop(innerHead, 2.12);
  const zoom = mix(1, close.zoom, follow);
  const panX = close.x * follow, panY = close.y * follow;
  return {
    transform: zoom === 1 ? 'none' : `translate(${(panX * 100).toFixed(3)}%, ${(panY * 100).toFixed(3)}%) scale(${zoom.toFixed(4)})`,
    outer, outerHead, outerAlpha: 1 - smooth(fraction(t, times.arrival + 100, times.reveal + 100)),
    innerHead, innerAlpha: blend * (1 - smooth(fraction(t, innerFlightEnd + 120, times.damage + 200))),
    innerBody: 1 - smooth(fraction(t, innerFlightEnd, innerFlightEnd + 190)),
    fragmentAge: hasInterior ? fragmentTime(t - times.fragments, reduced) : -1,
  };
}

export function drawFollowShot(ctx: CanvasRenderingContext2D, frame: ReturnType<typeof followFrame>, projectile: ProjectileAppearance, sheet?: CanvasImageSource) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const unit = Math.max(.7, Math.min(width, height) / 580);
  function draw(track: Track, head: Point, alpha: number, body: number) {
    if (alpha <= 0) return;
    const x = head.x * width, y = head.y * height;
    const angle = Math.atan2((track.end.y - track.start.y) * height, (track.end.x - track.start.x) * width);
    const length = Math.hypot(x - track.start.x * width, y - track.start.y * height) / unit;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle); ctx.scale(unit, unit);
    ctx.globalAlpha = alpha;
    if (length > 1) {
      const trail = ctx.createLinearGradient(-length, 0, 0, 0);
      trail.addColorStop(0, 'rgba(245,112,20,.18)');
      trail.addColorStop(.55, 'rgba(255,161,39,.92)');
      trail.addColorStop(1, '#fff2b2');
      ctx.fillStyle = trail;
      ctx.shadowColor = '#ff9c31'; ctx.shadowBlur = 5 * unit;
      ctx.beginPath(); ctx.moveTo(-length, -.5); ctx.lineTo(-2, -1.6);
      ctx.lineTo(0, 0); ctx.lineTo(-2, 1.6); ctx.lineTo(-length, .5); ctx.fill();
      ctx.shadowBlur = 0;
    }
    if (body > 0) {
      ctx.globalAlpha = alpha * body;
      drawProjectile(ctx, projectile, sheet);
    }
    ctx.restore();
  }
  draw(frame.outer, frame.outerHead, frame.outerAlpha, frame.outerAlpha);
  drawReplayFragments(ctx, sheddingStart, inside.end, frame.fragmentAge);
  draw(inside, frame.innerHead, frame.innerAlpha, frame.innerBody);
}
