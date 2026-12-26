/**
 * The workshop's own choice of colours. The browser's window differs from one system to the next, closes at a careless
 * click and cannot be typed into everywhere.
 */

export type Hsv = [hue: number, saturation: number, value: number];
/** Reads a colour as people write it: #C8102E, c8102e, #c12, or 200, 16, 46. Undefined for anything else. */
export function readColour(text: string): string | undefined {
  const plain = text.trim().toLowerCase(),
    hex = /^#?([\da-f]{6}|[\da-f]{3})$/.exec(plain)?.[1];
  if (hex) return '#' + (hex.length === 3 ? [...hex].map((x) => x + x).join('') : hex);
  const parts = /^(?:rgb\()?\s*(\d{1,3})\s*[,，\s]\s*(\d{1,3})\s*[,，\s]\s*(\d{1,3})\s*\)?$/.exec(
    plain,
  );
  if (!parts) return;
  const values = parts.slice(1).map(Number);
  return values.every((x) => x < 256) ? hexOf(values) : undefined;
}
export const hexOf = (rgb: number[]) =>
  '#' + rgb.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
export const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** `hue` in degrees, the others 0 … 1. Grey keeps the hue that it is given. */
export function hsvOf(hex: string, hue = 0): Hsv {
  const [r, g, b] = rgbOf(hex).map((x) => x / 255),
    most = Math.max(r, g, b),
    range = most - Math.min(r, g, b);
  if (range)
    hue =
      60 *
      (most === r
        ? ((g - b) / range + 6) % 6
        : most === g
          ? (b - r) / range + 2
          : (r - g) / range + 4);
  return [hue, most ? range / most : 0, most];
}
export function fromHsv([hue, saturation, value]: Hsv) {
  const part = (n: number) => {
    const k = (n + hue / 60) % 6;
    return 255 * (value - value * saturation * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return hexOf([part(5), part(3), part(1)]);
}

type Dropper = new () => { open(): Promise<{ sRGBHex: string }> };

/** Opens beside whichever of the given colour fields is clicked. They stay what holds the value, and tell of changes. */
export function setupInk(inputs: HTMLInputElement[], swatches: string[]) {
  const box = document.querySelector<HTMLElement>('#ink')!,
    find = <E extends HTMLElement>(name: string) => box.querySelector<E>('.ink-' + name)!,
    field = find('field'),
    knob = find('knob'),
    hue = find<HTMLInputElement>('hue'),
    hex = find<HTMLInputElement>('hex'),
    rgb = [...box.querySelectorAll<HTMLInputElement>('.ink-rgb input')],
    drop = find<HTMLButtonElement>('drop'),
    chips = find('chips');
  let input: HTMLInputElement | undefined,
    hsv: Hsv = [0, 0, 0],
    /** What it was before, to be told of a change once and for all. */
    before = '';
  const tell = (type: string) => input!.dispatchEvent(new Event(type, { bubbles: true }));
  /** Shows a colour everywhere but in the field that is being typed into. */
  function show(typed?: Element) {
    const value = fromHsv(hsv);
    field.style.setProperty('--hue', `hsl(${hsv[0]} 100% 50%)`);
    knob.style.left = hsv[1] * 100 + '%';
    knob.style.top = (1 - hsv[2]) * 100 + '%';
    knob.style.background = value;
    field.setAttribute(
      'aria-valuetext',
      `饱和度 ${Math.round(hsv[1] * 100)}%，明度 ${Math.round(hsv[2] * 100)}%`,
    );
    hue.value = String(Math.round(hsv[0]));
    if (hex !== typed) hex.value = value.toUpperCase();
    rgbOf(value).forEach((x, k) => {
      if (rgb[k] !== typed) rgb[k].value = String(x);
    });
    for (const chip of chips.children)
      chip.setAttribute(
        'aria-pressed',
        String((chip as HTMLElement).title === value.toUpperCase()),
      );
  }
  function choose(next: Hsv, typed?: Element) {
    hsv = next;
    show(typed);
    const value = fromHsv(hsv);
    if (!input || input.value === value) return;
    input.value = value;
    tell('input');
  }
  /** The change is worth a step back. */
  function settle() {
    if (!input || input.value === before) return;
    before = input.value;
    tell('change');
  }
  function close() {
    if (!input) return;
    settle();
    const last = input;
    input = undefined;
    box.hidden = true;
    last.focus({ preventScroll: true });
  }
  function open(next: HTMLInputElement) {
    if (input === next) return close();
    if (input) settle();
    input = next;
    before = next.value;
    hsv = hsvOf(next.value, hsv[0]);
    box.hidden = false;
    show();
    position();
  }
  // Opening the on-screen keyboard resizes the viewport while an RGB
  // component is still being typed. Keep both the field and selection.
  function position() {
    if (!input) return;
    const at = input.getBoundingClientRect(),
      { offsetWidth: width, offsetHeight: height } = box,
      left = Math.min(at.left, innerWidth - width - 8),
      low = at.bottom + 8;
    box.style.left = Math.max(8, left) + 'px';
    box.style.top =
      Math.max(
        8,
        low + height > innerHeight - 8
          ? Math.min(at.top - height - 8, innerHeight - height - 8)
          : low,
      ) + 'px';
  }
  for (const own of inputs)
    own.addEventListener('click', (e) => {
      e.preventDefault();
      open(own);
    });
  const keep = (x: number) => Math.min(1, Math.max(0, x));
  function pick(e: PointerEvent) {
    const { left, top, width, height } = field.getBoundingClientRect();
    choose([hsv[0], keep((e.clientX - left) / width), keep(1 - (e.clientY - top) / height)]);
  }
  field.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    field.focus({ preventScroll: true });
    field.setPointerCapture(e.pointerId);
    pick(e);
  });
  field.addEventListener('pointermove', (e) => {
    if (field.hasPointerCapture(e.pointerId)) pick(e);
  });
  field.addEventListener('lostpointercapture', settle);
  field.addEventListener('keydown', (e) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[
      e.key
    ];
    if (!way) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.1 : 0.01;
    choose([hsv[0], keep(hsv[1] + way[0] * step), keep(hsv[2] + way[1] * step)]);
  });
  field.addEventListener('keyup', settle);
  hue.oninput = () => choose([+hue.value, hsv[1], hsv[2]]);
  hue.onchange = settle;
  hex.oninput = () => {
    const value = readColour(hex.value);
    hex.toggleAttribute('aria-invalid', !value && !!hex.value);
    if (value) choose(hsvOf(value, hsv[0]), hex);
  };
  rgb.forEach((own) => {
    own.oninput = () => {
      const values = rgb.map((x) => Number(x.value));
      const valid = rgb.every((x) => /^\d{1,3}$/.test(x.value) && +x.value < 256);
      own.toggleAttribute('aria-invalid', !valid && !!own.value);
      if (valid) choose(hsvOf(hexOf(values), hsv[0]), own);
    };
  });
  for (const own of [hex, ...rgb]) {
    if (own !== hex) own.inputMode = 'numeric';
    own.onblur = () => {
      own.removeAttribute('aria-invalid');
      settle();
      show();
    };
    own.onfocus = () => own.select();
    own.addEventListener('pointerdown', () => {
      if (document.activeElement === own) return;
      // A mouse click can collapse the selection made by the focus event.
      own.addEventListener('mouseup', (e) => e.preventDefault(), { once: true });
    });
  }
  for (const value of swatches) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.style.background = value;
    chip.title = value.toUpperCase();
    chip.onclick = () => {
      choose(hsvOf(value, hsv[0]));
      settle();
    };
    chips.append(chip);
  }
  const { EyeDropper } = window as unknown as { EyeDropper?: Dropper };
  drop.hidden = !EyeDropper;
  drop.onclick = async () => {
    const found = await new EyeDropper!().open().catch(() => undefined),
      value = found && readColour(found.sRGBHex);
    if (!value || !input) return;
    choose(hsvOf(value, hsv[0]));
    settle();
  };
  box.addEventListener('keydown', (e) => {
    // Neither leaves the colour as it was before, nor means the vehicle.
    if (
      !e.isComposing &&
      (e.key === 'Escape' || (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)))
    ) {
      e.preventDefault();
      close();
    }
    e.stopPropagation();
  });
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!input || box.contains(e.target as Node) || e.target === input) return;
      settle();
      input = undefined;
      box.hidden = true;
    },
    true,
  );
  // Right after a click on the field that is what has the focus, not the window.
  window.addEventListener(
    'keydown',
    (e) => {
      if (!input || e.key !== 'Escape' || box.contains(e.target as Node)) return;
      e.preventDefault();
      e.stopPropagation();
      close();
    },
    true,
  );
  window.addEventListener('resize', position);
}
