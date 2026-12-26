import * as T from 'three';
import type { DraftStore } from './drafts';
import { wrong } from './pictures';
import { pictureHead, writeCovers, type Action, type Font, type Packed } from './project';
import type { Part } from './skin';

/** Fonts larger than this are not kept: some with all Chinese characters are, and their texts stay pictures. */
const FONT = 30e6;
/** All pictures of a painting together, in pixels: four bytes each stay in memory. */
const PIXELS = 160e6;
/** The longest side of a decal's picture. */
const SIDE = 4096;
/** Milliseconds: a pause after the last change before the draft is written, and how long that is put off at most. */
const PAUSE = 350,
  PATIENCE = 2500,
  /** After a longer pause what the strokes coloured is written too. */
  REST = 1200,
  /** So long after a draft that could not be written it is tried again. */
  AGAIN = [2000, 6000, 15000, 30000];

const blobOf = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((done) => canvas.toBlob(done, type, 1));
const pixelsOf = (canvas: HTMLCanvasElement) =>
  canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
/**
 * Whether this browser writes WebP without loss, as Chrome does; it is a third smaller than PNG. Where a picture is
 * transparent, browsers round its colours differently in both, so that only PNG gives back the very same ones.
 */
let exact: Promise<boolean> | undefined;
async function tryWebp() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!,
    noise = ctx.createImageData(32, 32);
  for (let i = 0; i < noise.data.length; i++) noise.data[i] = i % 4 === 3 ? 255 : (i * 7919) % 251;
  ctx.putImageData(noise, 0, 0);
  const blob = await blobOf(canvas, 'image/webp');
  if (blob?.type !== 'image/webp') return false;
  ctx.clearRect(0, 0, 32, 32);
  ctx.drawImage(await createImageBitmap(blob), 0, 0);
  return pixelsOf(canvas).every((x, i) => x === noise.data[i]);
}
async function smallest(canvas: HTMLCanvasElement) {
  exact ??= tryWebp().catch(() => false);
  if (!(await exact)) return 'image/png';
  const data = pixelsOf(canvas);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return 'image/png';
  return 'image/webp';
}

/** The pictures of the decals as files, each written once. */
export function pictureFiles() {
  const files = new WeakMap<T.CanvasTexture, Uint8Array>();
  /** Writes one at once, while the page waits: there is no later when it closes. */
  function now(image: T.CanvasTexture) {
    if (files.has(image)) return;
    try {
      const [, text] = (image.image as HTMLCanvasElement).toDataURL('image/png').split(',');
      if (text)
        files.set(
          image,
          Uint8Array.from(atob(text), (c) => c.charCodeAt(0)),
        );
    } catch {
      /* The browser has no memory for it. */
    }
  }
  return {
    of: (image: T.CanvasTexture) => files.get(image),
    /** Writes those that have no file yet. */
    async write(images: Iterable<T.CanvasTexture>) {
      for (const image of images) {
        if (files.has(image)) continue;
        const canvas = image.image as HTMLCanvasElement,
          blob = await blobOf(canvas, await smallest(canvas));
        // While the page closed or went on it may have got one.
        if (files.has(image)) continue;
        if (blob) files.set(image, new Uint8Array(await blob.arrayBuffer()));
        else now(image);
      }
    },
    now,
    /** Reads pictures, whoever made them; undefined for each that is none. */
    async read(pictures: Uint8Array[]) {
      const heads = pictures.map((bytes) => {
          const head = pictureHead(bytes);
          return head && Math.max(head.width, head.height) <= SIDE ? head : undefined;
        }),
        pixels = heads.reduce((sum, head) => sum + (head ? head.width * head.height : 0), 0);
      if (pixels > PIXELS) throw wrong('工程文件里的图片太多，无法打开');
      const textures: (T.CanvasTexture | undefined)[] = [];
      for (const [i, head] of heads.entries()) {
        textures.push(undefined);
        if (!head) continue;
        const file = new Blob([pictures[i].slice()], { type: head.type }),
          bitmap = await createImageBitmap(file, { colorSpaceConversion: 'none' }).catch(() => {});
        if (!bitmap || bitmap.width !== head.width || bitmap.height !== head.height) continue;
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        // As in lettering.ts.
        canvas.getContext('2d', { willReadFrequently: true })!.drawImage(bitmap, 0, 0);
        bitmap.close();
        textures[i] = new T.CanvasTexture(canvas);
        files.set(textures[i]!, pictures[i]);
      }
      return textures;
    },
  };
}

const later = window.requestIdleCallback
  ? (work: () => void) => window.requestIdleCallback(work, { timeout: 300 })
  : (work: () => void) => setTimeout(work);
/**
 * Writes what the strokes coloured, in small pieces so that nobody waits for it, and a second or so of that at a time.
 * Whether there was something new.
 */
export async function coverFiles(actions: Action[], parts: Part[], busy: () => boolean) {
  const end = performance.now() + 1500;
  let until = performance.now() + 10,
    some = false;
  /** Lets the page see to the pointer first. */
  async function rest() {
    if (performance.now() < until) return;
    await new Promise((done) => setTimeout(done));
    until = performance.now() + 10;
  }
  for (const action of actions) {
    if (busy() || performance.now() > end) break;
    const finish = 'decals' in action ? undefined : writeCovers(action, parts);
    if (!finish) continue;
    await rest();
    finish();
    some = true;
    await rest();
  }
  return some;
}

/** The fonts that the user loaded, by the names that the page gave them. */
export function fontFiles(menu: HTMLSelectElement) {
  const fonts = new Map<string, Font>(),
    /** Those that a painting names and nobody has loaded here. */
    absent = new Set<string>(),
    /** The page's own ones. */
    usual = new Set([...menu.options].map(({ value }) => value));
  let count = 0;
  async function add(name: string, bytes: Uint8Array<ArrayBuffer>) {
    const key = 'LocalDecalFont' + ++count;
    document.fonts.add(await new FontFace(key, bytes.slice()).load());
    menu.add(new Option(name, key));
    fonts.set(key, { key, name, bytes: bytes.length > FONT ? undefined : bytes });
    return key;
  }
  return {
    add,
    get: (key: string) => fonts.get(key),
    /** The names that fonts of a kept painting have on this page. */
    async adopt(kept: Font[]) {
      const names = new Map<string, string>();
      for (const { key, name, bytes } of kept) {
        const here = [...fonts.values()].filter((font) => font.name === name);
        // Loaded already, for this painting or another.
        let now = here.find((font) => !absent.has(font.key))?.key;
        if (!now && bytes) now = await add(name, bytes.slice()).catch(() => undefined);
        now ??= here[0]?.key;
        if (!now) {
          // Its texts are there as pictures; only a changed one needs the font.
          now = 'LocalDecalFont' + ++count;
          menu.add(new Option(name + '（未载入）', now));
          fonts.set(now, { key: now, name });
          absent.add(now);
        }
        names.set(key, now);
      }
      return (family: string) =>
        names.get(family) ?? (usual.has(family) ? family : menu.options[0].value);
    },
  };
}

/**
 * Writes the draft whenever the hand rests. `gather` gives the painting, null if there is none, undefined while one of its
 * pictures is not ready; `prepare` makes them ready, `finish` does so at once. `enrich`
 * adds what only saves time later and says whether that is new.
 */
export function keeper(
  store: DraftStore,
  {
    gather,
    prepare,
    finish,
    enrich,
    busy,
    tell,
  }: {
    gather(): Packed | null | undefined;
    prepare(): Promise<void>;
    finish(): void;
    enrich(): Promise<boolean>;
    busy(): boolean;
    /** Hears whether drafts can be written, whenever that changes. */
    tell(stored: boolean): void;
  },
) {
  let dirty = false,
    failed = false,
    /** How often in a row it did not work, and whether somebody was told. */
    faults = 0,
    told = false,
    backup = store.backedUp(),
    /** When the first change came that is not stored yet. */
    since = 0,
    timer: ReturnType<typeof setTimeout> | undefined,
    running: Promise<void> | undefined;
  function touch() {
    if (!dirty) since = performance.now();
    dirty = true;
    // Whoever draws one stroke right after the other does not rest for long.
    const wait = performance.now() - since > PATIENCE ? 0 : PAUSE;
    clearTimeout(timer);
    timer = setTimeout(due, wait);
  }
  function due() {
    if (busy()) timer = setTimeout(due, 60);
    else later(once);
  }
  async function write() {
    dirty = false;
    try {
      let packed = gather();
      if (packed === undefined) {
        // Never replace a complete draft with one missing its decals.
        await prepare();
        packed = gather();
      }
      if (packed === null) await store.remove();
      failed = packed === undefined || (packed !== null && !(await store.save(packed)));
    } catch {
      failed = true;
    }
    faults = failed ? faults + 1 : 0;
    if (failed !== told || backup !== store.backedUp()) {
      told = failed;
      backup = store.backedUp();
      tell(!failed);
    }
    if (failed) {
      dirty = true;
      since = performance.now();
      clearTimeout(timer);
      timer = setTimeout(due, AGAIN[Math.min(faults, AGAIN.length) - 1]);
    } else if (dirty) touch();
    else settle();
  }
  function settle() {
    clearTimeout(timer);
    timer = setTimeout(add, REST);
  }
  async function add() {
    if (store.backedUp() || busy() || !(await enrich().catch(() => false)) || dirty || running)
      return;
    const packed = gather();
    // There may be more to do.
    if (!packed) return;
    running = store
      .save(packed)
      .then((saved) => {
        if (saved && !dirty) settle();
      })
      .finally(() => (running = undefined));
    await running;
  }
  async function once() {
    while (running) await running;
    if (dirty) await (running = write().finally(() => (running = undefined)));
    return !failed && !dirty;
  }
  /** Whether all of the painting is stored. What did not work just now is tried once more. */
  const save = async () => (await once()) || (await once());
  /** The same while the page closes. */
  function flush() {
    if (!dirty && !running) return !failed;
    let all = gather();
    if (all === undefined) {
      finish();
      all = gather();
    }
    // Queuing a transaction is best effort only. A later vehicle switch must
    // still wait for the confirmed save, even after a visibility change.
    return all === null || (!!all && store.flush(all) && !failed);
  }
  /** Whether another tab has a later painting of this vehicle, and nothing here is newer. */
  const outdated = async () =>
    !dirty && !running && !failed && (await store.elsewhere().catch(() => false)) && !dirty;
  return {
    touch,
    save,
    flush,
    outdated,
    /** Nothing has changed, but opening the draft may have shown what it does without. */
    settle,
  };
}
export type Keeper = ReturnType<typeof keeper>;
