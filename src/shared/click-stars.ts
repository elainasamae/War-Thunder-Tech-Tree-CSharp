import './click-stars.css';

const excludedTargets = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  'img',
  'picture',
  'svg',
  'canvas',
  'video',
  'audio',
  'iframe',
  'dialog',
  '[role="dialog"]',
  '[aria-modal="true"]',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="slider"]',
  '[tabindex]',
  '[contenteditable]:not([contenteditable="false"])',
  '[draggable="true"]',
  '[data-no-click-stars]',
].join(',');
const starCount = 24;
const maxBursts = 5;
const particleColors = [
  ['#ffda83', '#b77914'], // Gold
  ['#a5ddff', '#397db3'], // Sky blue
  ['#ff9ed2', '#c74d90'], // Pink
  ['#c4a7ff', '#8961c5'], // Violet
  ['#8ee8bb', '#29866a'], // Mint
  ['#ffb07c', '#c76c2d'], // Orange
  ['#8ce9ed', '#23888e'], // Turquoise
] as const;

/** Keep decorative clicks off controls, tool surfaces, and the text itself. */
function isBlankPoint(event: MouseEvent): boolean {
  const target = event.target;
  if (!(target instanceof HTMLElement) || target.closest(excludedTargets)) return false;
  // Also cover custom clickable cards and draggable containers without ARIA roles.
  if (['pointer', 'grab', 'grabbing'].includes(getComputedStyle(target).cursor)) return false;

  const range = document.createRange();
  for (const node of target.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom
      )
        return false;
    }
  }
  return true;
}

/** One lightweight, click-through layer shared by every page via SiteHeader. */
export function installClickStars() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('div');
  layer.className = 'click-stars-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const bursts = new Map<HTMLElement, number>();
  let press: { x: number; y: number; id: number } | undefined;

  const removeBurst = (burst: HTMLElement) => {
    window.clearTimeout(bursts.get(burst));
    bursts.delete(burst);
    burst.remove();
  };
  const clear = () => {
    press = undefined;
    for (const burst of bursts.keys()) removeBurst(burst);
  };
  const resetPress = () => {
    press = undefined;
  };
  const down = (event: PointerEvent) => {
    press =
      !reducedMotion.matches && event.isPrimary && event.button === 0 && isBlankPoint(event)
        ? { x: event.clientX, y: event.clientY, id: event.pointerId }
        : undefined;
  };
  const preventBlankSelection = (event: MouseEvent) => {
    // Cancel the word/paragraph selection before it opens a browser selection
    // toolbar. Mousedown leaves click delivery and normal text selection intact.
    if (
      event.button === 0 &&
      event.detail > 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.shiftKey &&
      isBlankPoint(event)
    ) {
      event.preventDefault();
    }
  };
  const move = (event: PointerEvent) => {
    if (
      press &&
      (event.pointerId !== press.id ||
        Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8)
    ) {
      resetPress();
    }
  };
  const click = (event: MouseEvent) => {
    const origin = press;
    resetPress();
    // Repeated clicks in a block's blank space can select nearby text. The
    // pointer movement and hit checks already exclude drags and text clicks;
    // a document-wide selection must not disable later blank-space clicks.
    if (
      !origin ||
      reducedMotion.matches ||
      document.hidden ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.detail === 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 8 ||
      !isBlankPoint(event)
    )
      return;

    // Rapid clicks stay bounded; idle pages have no animation loop or particles.
    if (bursts.size >= maxBursts) removeBurst(bursts.keys().next().value!);
    const burst = document.createElement('div');
    burst.className = 'click-stars-burst';
    burst.style.left = `${event.clientX}px`;
    burst.style.top = `${event.clientY}px`;
    const angleOffset = Math.random() * Math.PI * 2;
    const colorOffset = Math.floor(Math.random() * particleColors.length);
    for (let index = 0; index < starCount; index++) {
      const star = document.createElement('span');
      // Mostly stars, with two suns and two moons in each burst.
      const shape = index % 12 === 0 ? 'sun' : index % 12 === 6 ? 'moon' : 'star';
      star.className = `click-stars-particle click-stars-particle--${shape}`;
      // Spread across all directions, with varied distances, sizes and rotation.
      const angle = angleOffset + ((index + Math.random() * 0.7) / starCount) * Math.PI * 2;
      const distance = 36 + Math.random() * 82;
      const rotation = shape === 'moon' ? Math.random() * 50 - 25 : Math.random() * 180;
      const [color, lightColor] = particleColors[(index + colorOffset) % particleColors.length];
      star.style.setProperty('--star-x', `${Math.cos(angle) * distance}px`);
      star.style.setProperty('--star-y', `${Math.sin(angle) * distance}px`);
      star.style.setProperty(
        '--star-size',
        `${shape === 'star' ? 7 + Math.random() * 8 : 13 + Math.random() * 5}px`,
      );
      star.style.setProperty('--star-color', color);
      star.style.setProperty('--star-color-light', lightColor);
      star.style.setProperty('--star-start', `${rotation}deg`);
      star.style.setProperty(
        '--star-end',
        `${rotation + (Math.random() - 0.5) * (shape === 'moon' ? 80 : 200)}deg`,
      );
      star.style.setProperty('--star-duration', `${1450 + Math.random() * 550}ms`);
      burst.append(star);
    }
    layer.append(burst);
    bursts.set(
      burst,
      window.setTimeout(() => removeBurst(burst), 2050),
    );
  };

  document.addEventListener('pointerdown', down, { passive: true });
  document.addEventListener('mousedown', preventBlankSelection);
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointercancel', resetPress, { passive: true });
  document.addEventListener('click', click);
  document.addEventListener('scroll', resetPress, { passive: true, capture: true });
  document.addEventListener('contextmenu', resetPress);
  document.addEventListener('visibilitychange', clear);
  window.addEventListener('blur', clear);
  reducedMotion.addEventListener('change', clear);
  return () => {
    clear();
    layer.remove();
    document.removeEventListener('pointerdown', down);
    document.removeEventListener('mousedown', preventBlankSelection);
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointercancel', resetPress);
    document.removeEventListener('click', click);
    document.removeEventListener('scroll', resetPress, true);
    document.removeEventListener('contextmenu', resetPress);
    document.removeEventListener('visibilitychange', clear);
    window.removeEventListener('blur', clear);
    reducedMotion.removeEventListener('change', clear);
  };
}
