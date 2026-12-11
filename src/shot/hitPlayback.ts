import { drawFollowShot, followFrame, fraction, replayTimes, smooth } from './followShot';
import { projectileArt, type ReplayAmmunition } from './projectileArt';
import projectileSheetUrl from './projectile-sprites.webp';

const projectileSheet = new Image();
projectileSheet.src = projectileSheetUrl;

export type CameraDirection = [number, number, number];
export interface HitRecording {
  ammunition?: ReplayAmmunition;
  before: HTMLCanvasElement;
  marked: HTMLCanvasElement;
  x: number;
  y: number;
  direction: CameraDirection;
}
export interface InspectionFrame { reveal: number; damage: number; reduced: boolean; direction?: CameraDirection }

// Copy immediately after the WebGL render, while its drawing buffer is still available.
export function copyExterior(canvas: HTMLCanvasElement) {
  const copy = document.createElement('canvas');
  const scale = Math.min(1, 1280 / Math.max(canvas.width, canvas.height));
  copy.width = Math.max(1, Math.round(canvas.width * scale));
  copy.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = copy.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(canvas, 0, 0, copy.width, copy.height);
  return copy;
}

const clip = 'https://staticfiles.warthunder.com/upload/video/EN_Video/New_Xray_1310230a26ca9b6b787cf98ce8be6f4d.mp4';
const officialPage = 'https://warthunder.com/en/news/7843-development-new-visual-effects-in-the-drone-age-update-en';
const { arrival, mark, reveal: revealAt, track: trackAt, fragments: fragmentsAt, damage: highlightAt, end: endAt } = replayTimes;

// The click positions the exterior effect. The interior artwork has its own clock.
function drawImpact(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, reduced: boolean) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const age = t - arrival;
  if (age < 0 || age >= 1100) return;
  const scale = Math.max(.65, Math.min(width, height) / 540);
  ctx.save();
  ctx.translate(x * width, y * height);
  ctx.scale(scale, scale);
  const p = age / 1100;
  // A short, uncalibrated colour pulse on the captured exterior image.
  const pulse = fraction(age, 0, 880);
  if (pulse < 1) {
    const radius = reduced ? 24 : 9 + 31 * Math.sin(pulse * Math.PI / 2);
    ctx.save();
    ctx.scale(0.88, 1);
    ctx.globalAlpha = (reduced ? 0.62 : 0.88) * (1 - smooth(fraction(pulse, 0.50, 1)));
    const ring = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    ring.addColorStop(0, '#fff3a1');
    ring.addColorStop(0.12, '#ff5936');
    ring.addColorStop(0.31, '#f4a53e');
    ring.addColorStop(0.43, '#e2e850');
    ring.addColorStop(0.58, 'rgba(103,239,94,.84)');
    ring.addColorStop(0.73, 'rgba(44,219,220,.74)');
    ring.addColorStop(0.86, 'rgba(66,156,255,.67)');
    ring.addColorStop(0.92, 'rgba(116,169,255,.79)');
    ring.addColorStop(1, 'rgba(115,165,255,0)');
    ctx.fillStyle = ring;
    ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    ctx.restore();
  }
  if (!reduced) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const px = Math.cos(a) * (3 + p * 26), py = Math.sin(a) * p * 15 - p * 26;
      const r = 5 + p * 23;
      const dust = ctx.createRadialGradient(px, py, 0, px, py, r);
      dust.addColorStop(0, 'rgba(133,123,107,' + (.21 * (1 - p)) + ')');
      dust.addColorStop(1, 'transparent');
      ctx.fillStyle = dust; ctx.fillRect(px - r, py - r, 2 * r, 2 * r);
    }
  }
  const glow = 1 - fraction(age, 0, reduced ? 180 : 275);
  if (glow > 0) {
    const r = reduced ? 9 : 11 + (1 - glow) * 19;
    const flash = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    flash.addColorStop(0, 'rgba(255,250,220,' + glow + ')');
    flash.addColorStop(.35, 'rgba(255,179,85,' + glow * .9 + ')');
    flash.addColorStop(1, 'transparent');
    ctx.fillStyle = flash; ctx.fillRect(-r, -r, r * 2, r * 2);
  }
  ctx.restore();
}

class HitPlayback extends HTMLElement {
  private shot?: HitRecording;
  private showInterior = false;
  private elapsed = 0;
  private frame = 0;
  private resetCamera = true;
  private reduced = false;
  private surface = document.createElement('div');
  private stage: HTMLElement | null = null;
  private tracer = document.createElement('canvas');
  private effects = document.createElement('canvas');
  private label = document.createElement('span');
  private bar = document.createElement('i');
  private action = document.createElement('button');
  private sample = document.createElement('button');
  private video?: HTMLVideoElement;

  set recording(value: HitRecording | undefined) {
    if (this.shot === value) return;
    this.shot = value;
    if (this.isConnected) this.play();
  }
  set interior(value: boolean) {
    if (this.showInterior === value) return;
    this.showInterior = value;
    if (value && this.isConnected && this.shot && !this.video && this.dataset.phase === 'done') this.play(revealAt);
  }
  connectedCallback() {
    this.stage = this.closest('.shot-stage');
    const controls = document.createElement('div');
    controls.className = 'hit-playback-tools';
    this.action.type = this.sample.type = 'button';
    this.sample.textContent = '官方示例';
    controls.append(this.action, this.sample);
    const status = document.createElement('div');
    status.className = 'hit-playback-status';
    this.label.setAttribute('role', 'status');
    this.bar.setAttribute('aria-hidden', 'true');
    status.append(this.label, this.bar);
    this.surface.className = 'hit-playback-surface';
    this.surface.setAttribute('aria-hidden', 'true');
    this.tracer.className = 'hit-playback-tracer';
    this.tracer.setAttribute('aria-hidden', 'true');
    this.replaceChildren(this.surface, this.tracer, status, controls);
    this.action.onclick = () => this.frame ? this.finish() : this.play();
    this.sample.onclick = () => this.video ? this.play() : this.openSample();
    this.play();
  }
  disconnectedCallback() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.closeSample();
    this.stage?.style.removeProperty('--shot-follow-view');
    this.stage = null;
  }
  private closeSample() {
    if (!this.video) return;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.video.remove();
    this.video = undefined;
    this.querySelector('.hit-playback-error')?.remove();
  }
  private openSample() {
    this.finish();
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.muted = true;
    video.setAttribute('aria-label', '官方游戏实录示例');
    this.video = video;
    this.dataset.phase = 'sample';
    this.label.textContent = '官方游戏实录 · 示例';
    this.action.hidden = true;
    this.sample.textContent = '返回本次回放';
    video.onerror = () => {
      if (this.video !== video || this.querySelector('.hit-playback-error')) return;
      const link = document.createElement('a');
      link.className = 'hit-playback-error';
      link.href = officialPage; link.target = '_blank'; link.rel = 'noopener';
      link.textContent = '视频未能加载，打开官方示例';
      this.append(link);
    };
    this.prepend(video);
    video.src = clip;
    void video.play().catch(() => { /* Native controls also allow manual playback. */ });
  }
  private send(reveal: number, damage: number) {
    if (!this.showInterior || !this.shot) return;
    this.dispatchEvent(new CustomEvent<InspectionFrame>('inspectionframe', {
      detail: { reveal, damage, reduced: this.reduced, direction: this.resetCamera ? this.shot.direction : undefined },
    }));
    this.resetCamera = false;
  }
  private finish() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.send(1, 1);
    this.dataset.phase = 'done';
    this.surface.hidden = true;
    this.tracer.hidden = true;
    this.stage?.style.removeProperty('--shot-follow-view');
    this.label.textContent = this.showInterior ? '受损定格 · 示意' : '命中车体';
    this.action.textContent = '重播本发';
  }
  private play(offset = 0) {
    this.closeSample();
    cancelAnimationFrame(this.frame);
    const shot = this.shot;
    if (!shot) {
      this.frame = 0;
      this.tracer.hidden = true;
      this.stage?.style.removeProperty('--shot-follow-view');
      return;
    }
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const projectile = projectileArt(shot.ammunition);
    const ammoName = shot.ammunition?.name === 'Default' ? '默认弹链' : shot.ammunition?.name;
    if (offset === 0) this.send(0, 0);
    this.resetCamera = true;
    this.surface.hidden = false;
    this.action.hidden = false;
    this.action.textContent = '跳过回放';
    this.sample.textContent = '官方示例';
    this.effects.width = shot.before.width; this.effects.height = shot.before.height;
    this.tracer.width = shot.before.width; this.tracer.height = shot.before.height;
    this.tracer.hidden = false;
    this.surface.replaceChildren(shot.before, shot.marked, this.effects);
    const ctx = this.effects.getContext('2d');
    const ink = this.tracer.getContext('2d');
    this.elapsed = offset;
    let previous = performance.now();
    const tick = (now: number) => {
      // Give every stage time on screen even while the newly opened 3D view compiles its shaders.
      this.elapsed += Math.max(0, Math.min(100, now - previous));
      previous = now;
      const t = this.elapsed;
      const end = this.showInterior ? endAt : revealAt + 300;
      if (t >= end) { this.finish(); return; }
      const phase = t < arrival ? 'flight' : t < mark ? 'impact' : t < revealAt || !this.showInterior ? 'mark'
        : t < trackAt ? 'reveal' : t < fragmentsAt ? 'track' : t < highlightAt ? 'fragments' : 'damage';
      if (this.dataset.phase !== phase) {
        this.dataset.phase = phase;
        this.label.textContent = { flight: ammoName ? `来弹 · ${ammoName}` : '来弹', impact: '撞击', mark: '弹痕', reveal: '车体透视', track: '车内跟弹 · 示意', fragments: '破片飞散 · 示意', damage: '部件受损 · 示意' }[phase];
      }
      shot.marked.hidden = t < arrival;
      shot.before.hidden = !shot.marked.hidden;
      if (ctx) drawImpact(ctx, shot.x, shot.y, t, this.reduced);
      const follow = followFrame(t, shot, this.showInterior, this.reduced);
      this.stage?.style.setProperty('--shot-follow-view', follow.transform);
      if (ink) drawFollowShot(ink, follow, projectile, projectileSheet.complete && projectileSheet.naturalWidth ? projectileSheet : undefined);
      this.bar.style.transform = 'scaleX(' + t / end + ')';
      const dissolve = this.showInterior ? smooth(fraction(t, revealAt, trackAt)) : 0;
      this.surface.style.opacity = String(this.reduced ? Number(dissolve < .5) : 1 - dissolve);
      if (t >= revealAt) this.send(this.reduced ? Number(dissolve > .5) : dissolve, fraction(t, fragmentsAt, endAt));
      this.frame = requestAnimationFrame(tick);
    };
    tick(performance.now());
  }
}
if (!customElements.get('wt-hit-playback')) customElements.define('wt-hit-playback', HitPlayback);
