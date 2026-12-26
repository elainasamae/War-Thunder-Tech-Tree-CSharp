// The segmented controls (branches, battle modes, map kinds …): a click lets the marked field slide to its new place like a
// drop of glass. Everything that has to move (the mark, the neighbours that make room, the name of the marked button, the
// width of the control) moves on the same curve and never past its end: nothing pops, bounces or grows (user, 2026-12-23:
// 「可以改成滑动而不是跳动吗」). At rest nothing differs from the plain stylesheet: the glass is ::before/::after of the
// control and exists only while data-glide is set (workbench-theme.css). No backdrop blur: screenshot tools draw blurred
// elements empty. No framework: the live pages load this file as a script of its own.
// The marked field can also be dragged (user, 2026-12-24: 「可以做成可以拖动的吗」): it follows the pointer, and letting go
// clicks the button it is over, so the page notices no difference.
const CONTROLS = '.maps-segment,.maps-tabs,.view-tabs,.ballistic-views,.shot-views,.winrate-views,.market-tabs,.market-periods,.account-tabs,.mode-tabs,.branch-tabs';
const MARKED = ':is([aria-pressed=true],[aria-current],[aria-selected=true],.active,.selected)';
const DURATION = 560, FRAMES = 40, RADIUS = 8;

type Edge = { left: number; right: number };
type Step = Edge & { done: number; glass: number };
type Before = { marked: number; from: Edge; places: number[]; widths: number[]; width: number; named: number; code?: { left: number; top: number } };
const running = new WeakMap<HTMLElement, { animations: Animation[]; to: Edge; full: number }>();
/** Where a dragged mark was let go, until it slides on from there. */
const held = new WeakMap<HTMLElement, Edge>();

const buttonsOf = (control: HTMLElement) => [...control.children] as HTMLElement[];
const markedOf = (control: HTMLElement) => buttonsOf(control).findIndex((child) => child.matches(MARKED));
/** Edges of a button inside its control, whatever the page or the control is scrolled to. */
function edgesOf(control: HTMLElement, button: HTMLElement): Edge {
  const outer = control.getBoundingClientRect(), box = button.getBoundingClientRect(), left = box.left - outer.left - control.clientLeft + control.scrollLeft;
  return { left, right: left + box.width };
}
/** What only the marked button shows: the code of a battle mode (<small>); the name of a branch is its ::after. */
const codeOf = (button: HTMLElement) => button.querySelector<HTMLElement>(':scope > small');
const opacityOf = (button: HTMLElement) => { const code = codeOf(button); return Number((code ? getComputedStyle(code) : getComputedStyle(button, '::after')).opacity); };
/** From 0 to 1 with a soft start, a long soft end and no overshoot (a critically damped spring). */
function slide(part: number, speed: number) {
  const way = (time: number) => 1 - (1 + speed * time) * Math.exp(-speed * time);
  return way(part) / way(1);
}

/** The way of the mark, frame by frame: its edges, how much is done (0 … 1) and how much glass shows (none at both ends). */
export function glide(from: Edge, to: Edge): Step[] {
  const forward = to.left + to.right >= from.left + from.right;
  return Array.from({ length: FRAMES + 1 }, (_, frame) => {
    const part = frame / FRAMES, done = slide(part, 7.5), front = slide(part, 8.6), back = slide(part, 6.6);
    return {
      left: from.left + (to.left - from.left) * (forward ? back : front),
      right: from.right + (to.right - from.right) * (forward ? front : back),
      done,
      glass: 4 * done * (1 - done),
    };
  });
}

function look(control: HTMLElement): Before | undefined {
  const buttons = buttonsOf(control), marked = markedOf(control);
  if (marked < 0) return undefined;
  let from = edgesOf(control, buttons[marked]), named = 1;
  const now = running.get(control);
  if (now) {
    // Clicked again on the way: go on from where everything is.
    const { a, e } = new DOMMatrix(getComputedStyle(control, '::before').transform), left = now.to.left + e;
    from = { left, right: left + (now.to.right - now.to.left) * a };
    named = Math.min(1, opacityOf(buttons[marked]) / now.full);
  }
  from = held.get(control) ?? from;
  const code = codeOf(buttons[marked])?.getBoundingClientRect(), box = buttons[marked].getBoundingClientRect();
  return { marked, from, named, code: code && { left: code.left - box.left, top: code.top - box.top }, places: buttons.map((button) => edgesOf(control, button).left), widths: buttons.map((button) => button.offsetWidth), width: control.getBoundingClientRect().width };
}

function closed(button: HTMLElement) {
  delete button.dataset.glideOut;
  button.style.removeProperty('--glide-name');
  button.style.removeProperty('--glide-name-top');
}

/** Shows the mark at these edges, as high as this button. */
function mark(control: HTMLElement, { left, right }: Edge, button: HTMLElement) {
  const outer = control.getBoundingClientRect(), box = button.getBoundingClientRect();
  for (const [name, value] of [['x', left], ['y', box.top - outer.top - control.clientTop], ['w', right - left], ['h', box.height]] as const) control.style.setProperty(`--glide-${name}`, `${value}px`);
  control.dataset.glide = '';
}
/** Back to the plain stylesheet: the marked button shows its own background again. */
function rest(control: HTMLElement) {
  delete control.dataset.glide;
  for (const name of ['x', 'y', 'w', 'h']) control.style.removeProperty(`--glide-${name}`);
}

function run(control: HTMLElement, before: Before, target: HTMLElement) {
  running.get(control)?.animations.forEach((animation) => animation.cancel());
  held.delete(control);
  for (const button of buttonsOf(control)) closed(button);
  const to = edgesOf(control, target), box = target.getBoundingClientRect(), outer = control.getBoundingClientRect(), width = to.right - to.left;
  if (!width || !box.height) { rest(control); return; }
  mark(control, to, target);
  const way = glide(before.from, to), animations: Animation[] = [];
  const play = (element: HTMLElement, frames: (step: Step) => Keyframe, pseudoElement?: string) => animations.push(element.animate(way.map(frames), { duration: DURATION, pseudoElement }));
  const shape = ({ left, right }: Edge) => `translateX(${left - to.left}px) scaleX(${(right - left) / width})`;
  play(control, (step) => ({ transform: shape(step), opacity: 1 - 0.4 * step.glass }), '::before');
  play(control, (step) => ({ transform: shape(step), opacity: step.glass }), '::after');
  // Stretching would flatten the round corners.
  for (const pseudo of ['::before', '::after']) play(control, ({ left, right }) => ({ borderRadius: `${(RADIUS * width) / (right - left)}px / ${RADIUS}px` }), pseudo);

  const buttons = buttonsOf(control);
  for (const [index, button] of buttons.entries()) {
    const left = edgesOf(control, button).left, moved = (before.places[index] ?? left) - left;
    if (Math.abs(moved) > 0.1) play(button, ({ done }) => ({ translate: `${moved * (1 - done)}px` }));
  }
  // What shows on the marked button only: one closes while the other opens, exactly as fast as the neighbours move.
  const old = buttons[before.marked], closes = old ? before.widths[before.marked] - old.offsetWidth : 0, opens = target.offsetWidth - before.widths[buttons.indexOf(target)], full = opacityOf(target);
  const unfold = (button: HTMLElement, frames: (step: Step) => Keyframe) => { const code = codeOf(button); if (code) play(code, frames); else play(button, frames, '::after'); };
  if (closes > 12) {
    const icon = old.firstElementChild?.getBoundingClientRect(), start = old.getBoundingClientRect();
    old.style.setProperty('--glide-name', `${before.code ? before.code.left : (icon ? icon.right - start.left : 0) + (parseFloat(getComputedStyle(old).columnGap) || 0)}px`);
    if (before.code) old.style.setProperty('--glide-name-top', `${before.code.top}px`);
    old.dataset.glideOut = '';
    unfold(old, ({ done }) => ({ opacity: full * before.named * Math.max(0, 1 - 1.6 * done), clipPath: `inset(-4px ${closes * (1 - before.named * (1 - done))}px -4px 0)` }));
  }
  if (opens > 12) unfold(target, ({ done }) => ({ opacity: full * done, clipPath: `inset(-4px ${opens * (1 - done)}px -4px 0)` }));
  // The control itself, and with it whatever stands beside it.
  if (Math.abs(outer.width - before.width) > 0.5 && getComputedStyle(control).overflowX === 'visible') {
    // Names stay on their lines meanwhile; a control that has broken lines at rest keeps its width.
    control.dataset.glide = 'width';
    const kept = control.getBoundingClientRect();
    if (Math.abs(kept.width - outer.width) > 0.5 || Math.abs(kept.height - outer.height) > 0.5) control.dataset.glide = '';
    else play(control, ({ done }) => ({ width: `${before.width + (outer.width - before.width) * done}px` }));
  }
  const state = { animations, to, full };
  running.set(control, state);
  void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
    if (running.get(control) !== state) return;
    running.delete(control);
    rest(control);
    if (old) closed(old);
  });
}

type Beside = { control: HTMLElement; places: Map<string, number>; width: number };
const along = new WeakMap<HTMLElement, Animation[]>();
const nameOf = (button: HTMLElement) => button.textContent?.trim() ?? '';

/** The battle modes stand beside the branches, and every branch has its own number of them (2, 3 or 5). */
function lookBeside(clicked: HTMLElement): Beside | undefined {
  const control = clicked.matches('.branch-tabs') ? document.querySelector<HTMLElement>('.mode-tabs') : null;
  if (!control?.getClientRects().length) return undefined;
  return { control, width: control.getBoundingClientRect().width, places: new Map(buttonsOf(control).map((button) => [nameOf(button), edgesOf(control, button).left])) };
}

/** They slide to their new places as well, new ones fade in, and the control opens or closes at the same pace. */
function runBeside({ control, places, width }: Beside) {
  along.get(control)?.forEach((animation) => animation.cancel());
  const buttons = buttonsOf(control), now = control.getBoundingClientRect().width;
  if (!control.isConnected || (buttons.length === places.size && buttons.every((button) => places.has(nameOf(button))))) return;
  const way = glide({ left: 0, right: 1 }, { left: 0, right: 1 }), animations: Animation[] = [];
  const play = (element: HTMLElement, frames: (step: Step) => Keyframe) => animations.push(element.animate(way.map(frames), { duration: DURATION }));
  const shifts = buttons.map((button) => { const old = places.get(nameOf(button)); return old === undefined ? undefined : old - edgesOf(control, button).left; });
  for (const [index, button] of buttons.entries()) {
    const moved = shifts[index];
    if (moved === undefined) {
      // A new one shows as far as the next one has made room for it.
      const room = Math.abs(shifts.slice(index).find((shift) => shift !== undefined) ?? 0);
      play(button, ({ done }) => ({ opacity: done, clipPath: `inset(0 ${room * (1 - done)}px 0 0)` }));
    } else if (Math.abs(moved) > 0.1) play(button, ({ done }) => ({ translate: `${moved * (1 - done)}px` }));
  }
  if (Math.abs(now - width) > 0.5) {
    control.dataset.glideAlong = '';
    play(control, ({ done }) => ({ width: `${width + (now - width) * done}px` }));
  }
  along.set(control, animations);
  void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
    if (along.get(control) !== animations) return;
    along.delete(control);
    delete control.dataset.glideAlong;
  });
}

/** Edges of the mark with its middle at `middle`: as wide as the buttons there, in between something in between. */
export function dragged(places: Edge[], middle: number): Edge {
  const middles = places.map(({ left, right }) => (left + right) / 2), next = middles.findIndex((x) => x >= middle);
  const b = next < 0 ? places.length - 1 : next, a = Math.max(0, b - 1), part = b === a ? 0 : Math.min(1, Math.max(0, (middle - middles[a]) / (middles[b] - middles[a])));
  const width = (index: number) => places[index].right - places[index].left, half = (width(a) + (width(b) - width(a)) * part) / 2;
  const at = Math.min(Math.max(middle, places[0].left + half), places.at(-1)!.right - half);
  return { left: at - half, right: at + half };
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The mark is pressed: from the first real movement sideways on it follows the pointer. */
function press(down: PointerEvent) {
  const control = down.isPrimary && down.button === 0 && down.target instanceof Element ? down.target.closest<HTMLElement>(CONTROLS) : null;
  if (!control) return;
  const buttons = buttonsOf(control), button = buttons[markedOf(control)], touch = down.pointerType === 'touch';
  if (!button?.contains(down.target as Element)) return;
  const free = buttons.filter((other) => !other.matches(':disabled,[aria-disabled=true]'));
  // Not where the buttons stand on several lines; a row that is wider than the screen scrolls under the finger instead.
  if (free.length < 2 || new Set(buttons.map((other) => Math.round(other.getBoundingClientRect().top))).size > 1) return;
  if (touch && control.scrollWidth > control.clientWidth + 1) return;
  let drag: { places: Edge[]; start: number; edge: Edge; aim: HTMLElement } | undefined;

  const begin = () => {
    // Caught on the way: go on from there.
    const from = look(control)!.from;
    running.get(control)?.animations.forEach((animation) => animation.cancel());
    running.delete(control);
    buttons.forEach(closed);
    try { button.setPointerCapture(down.pointerId); } catch { /* the pointer is gone already */ }
    control.dataset.glideHeld = '';
    drag = { places: buttons.map((other) => edgesOf(control, other)), start: (from.left + from.right) / 2, edge: from, aim: button };
    return drag;
  };
  const move = (event: PointerEvent) => {
    if (event.pointerId !== down.pointerId) return;
    const way = event.clientX - down.clientX;
    if (!drag && Math.abs(way) < (touch ? 8 : 4)) return;
    const { places, start } = drag ?? begin(), middle = (place: Edge) => (place.left + place.right) / 2;
    const stops = free.map((other) => ({ other, at: middle(places[buttons.indexOf(other)]) }));
    const at = Math.min(Math.max(start + way, stops[0].at), stops.at(-1)!.at);
    const aim = stops.reduce((best, stop) => (Math.abs(stop.at - at) < Math.abs(best.at - at) ? stop : best)).other;
    Object.assign(drag!, { edge: dragged(places, at), aim });
    for (const other of buttons) other.toggleAttribute('data-glide-aim', other === aim);
    mark(control, drag!.edge, button);
  };
  const finish = (event: PointerEvent) => {
    if (event.pointerId !== down.pointerId) return;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', finish);
    window.removeEventListener('pointercancel', finish);
    if (!drag) return;
    const { edge, aim } = drag;
    delete control.dataset.glideHeld;
    for (const other of buttons) other.removeAttribute('data-glide-aim');
    // The browser's own click after the drag is for the button that was pressed.
    const swallow = (click: MouseEvent) => { if (click.isTrusted) { click.stopPropagation(); click.preventDefault(); } };
    window.addEventListener('click', swallow, true);
    setTimeout(() => window.removeEventListener('click', swallow, true), 60);
    const chosen = event.type === 'pointerup' && aim !== button;
    if (calm()) {
      rest(control);
      if (chosen) aim.click();
      return;
    }
    held.set(control, edge);
    const back = () => {
      if (!held.has(control) || !control.isConnected) return;
      const before = look(control);
      if (before) run(control, before, buttonsOf(control)[before.marked]);
      else rest(control);
    };
    if (!chosen) { back(); return; }
    aim.click();
    // The page did not take it.
    setTimeout(back, 1500);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', finish);
}

export function installGlassTabs() {
  const page = document.documentElement;
  if (page.dataset.glassTabs !== undefined || typeof page.animate !== 'function') return;
  page.dataset.glassTabs = '';
  document.addEventListener('pointerdown', press, true);
  // Links would be dragged as links.
  document.addEventListener('dragstart', (event) => { if (event.target instanceof Element && event.target.closest(CONTROLS)) event.preventDefault(); }, true);
  // Before the page's own handlers: the places as they are now.
  document.addEventListener('click', (event) => {
    const control = event.target instanceof Element ? event.target.closest<HTMLElement>(CONTROLS) : null;
    if (!control || calm()) return;
    const before = look(control), beside = lookBeside(control);
    if (!before) return;
    // Some pages (/models/) build the control anew: then the glass goes on in the one that took its place.
    const alike = () => [...document.querySelectorAll<HTMLElement>(CONTROLS)].filter((other) => other.className === control.className && other.childElementCount === before.places.length);
    const place = alike().indexOf(control);
    const observer = new MutationObserver(() => {
      const shown = control.isConnected ? control : alike()[place];
      const target = shown ? markedOf(shown) : -1;
      if (!shown || target < 0 || target === before.marked) return;
      observer.disconnect();
      if (beside) runBeside(beside);
      run(shown, before, buttonsOf(shown)[target]);
    });
    observer.observe(control, { attributes: true, subtree: true, attributeFilter: ['aria-pressed', 'aria-selected', 'aria-current', 'class'] });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 1500);
  }, true);
}
