import {
  MOST,
  PRESETS,
  SEEDS,
  STYLES,
  type Base,
  type Camo,
  type CamoMaker,
  type Style,
} from './camo';

/** Pixels of the graphics card for the picture of a kind. */
const SIDE = 96;
const seed = () => Math.floor(Math.random() * SEEDS);

/** The panel for patterns: known kinds to begin with, then colours and the shape of the patches. */
export function setupCamo({
  maker,
  calm,
  moving,
  settled,
  change,
}: {
  maker(): Promise<CamoMaker>;
  /** Waits until nobody paints. */
  calm(): Promise<void>;
  /** Shows a pattern while somebody still turns a slider. */
  moving(camo: Camo): void;
  /** What lies below the paint since the last step. */
  settled(): Base;
  change(next: Base, says: string): void;
}) {
  const get = <E extends HTMLElement = HTMLButtonElement>(id: string) =>
      document.getElementById(id) as E,
    kinds = get('camoKinds'),
    inks = [...document.querySelectorAll<HTMLInputElement>('#camoInks input')],
    style = get<HTMLSelectElement>('camoStyle'),
    size = get<HTMLInputElement>('camoSize'),
    share = get<HTMLInputElement>('camoShare'),
    soft = get<HTMLInputElement>('camoSoft'),
    mirror = get<HTMLInputElement>('camoMirror');
  let camo: Camo | undefined,
    /** Both sides of this vehicle are one. */
    twins = false;
  for (const [value, name] of Object.entries(STYLES)) style.add(new Option(name, value));
  const chips = PRESETS.map(({ name, ...kind }) => {
    const chip = document.createElement('button'),
      canvas = document.createElement('canvas');
    chip.type = 'button';
    chip.title = name;
    chip.setAttribute('aria-label', name);
    canvas.width = canvas.height = SIDE;
    // Its colours, until the graphics card is ready for more.
    const ctx = canvas.getContext('2d')!;
    kind.colours.forEach((colour, k, { length }) => {
      ctx.fillStyle = colour;
      ctx.fillRect(0, (k * SIDE) / length, SIDE, SIDE);
    });
    chip.append(canvas);
    chip.onclick = () => change({ ...kind, seed: seed() }, '已铺上“' + name + '” · 可以继续往上画');
    kinds.append(chip);
    return { chip, ctx, kind };
  });

  /** The pattern as the fields have it. */
  const read = (): Camo => ({
    ...camo!,
    style: style.value as Style,
    colours: inks.slice(0, camo!.colours.length).map((input) => input.value),
    size: +size.value,
    share: +share.value / 100,
    soft: +soft.value / 100,
    mirror: twins ? camo!.mirror : mirror.checked,
  });
  function figures() {
    get('camoSizeText').textContent = (+size.value).toFixed(1) + ' m';
    get('camoShareText').textContent = share.value + '%';
    get('camoSoftText').textContent = soft.value + '%';
  }
  function show(next: Camo | undefined) {
    camo = next;
    get('camoTune').hidden = !camo;
    for (const { chip, kind } of chips)
      chip.setAttribute(
        'aria-pressed',
        String(kind.style === camo?.style && kind.colours.join() === camo.colours.join()),
      );
    if (!camo) return;
    inks.forEach((input, k) => {
      input.parentElement!.hidden = k >= camo!.colours.length;
      if (k < camo!.colours.length) input.value = camo!.colours[k];
    });
    get('camoLess').disabled = camo.colours.length < 3;
    get('camoMore').disabled = camo.colours.length === MOST;
    style.value = camo.style;
    size.value = String(camo.size);
    share.value = String(Math.round(camo.share * 100));
    soft.value = String(Math.round(camo.soft * 100));
    mirror.checked = twins || camo.mirror;
    // Its squares are sharp.
    get('camoSoftRow').hidden = camo.style === 'digital';
    figures();
  }
  let queued = false;
  for (const input of [size, share, soft, ...inks]) {
    input.addEventListener('input', () => {
      figures();
      if (queued || !camo) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        // Undone in the meantime, or finished already.
        if (camo && settled()) moving(read());
      });
    });
    input.addEventListener('change', () => camo && change(read(), '迷彩已调整'));
  }
  style.onchange = () => change(read(), '花纹已换成' + STYLES[style.value as Style]);
  mirror.onchange = () =>
    change(read(), mirror.checked ? '两侧的迷彩一样了' : '两侧的迷彩不再一样');
  get('camoLess').onclick = () => {
    const now = read();
    change({ ...now, colours: now.colours.slice(0, -1) }, '迷彩少了一种颜色');
  };
  get('camoMore').onclick = () => {
    const now = read(),
      more = ['#23252a', '#8f8a6a', '#5a4632', '#dcdcd2'].find(
        (hex) => !now.colours.includes(hex),
      )!;
    change({ ...now, colours: [...now.colours, more] }, '迷彩多了一种颜色 · 点色块可以改');
  };
  get('camoAgain').onclick = () => change({ ...read(), seed: seed() }, '斑块换了一种排布');
  get('camoOff').onclick = () => change('', '已恢复原来的迷彩');
  return {
    show,
    /** Draws the kinds as they are. */
    async picture() {
      const own = await maker();
      twins = mirror.disabled = own.twins;
      if (twins) mirror.closest('label')!.title = '这辆车的两侧共用同一块迷彩，只能对称';
      show(camo);
      for (const { ctx, kind } of chips) {
        await calm();
        ctx.putImageData(new ImageData(own.sample({ ...kind, seed: 7 }, SIDE), SIDE), 0, 0);
      }
    },
  };
}
