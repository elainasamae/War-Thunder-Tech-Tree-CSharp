import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { deflateSync, strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import type { Dab } from '../src/paint/brush';
import type { Decal } from '../src/paint/decals';
import {
  adapted,
  openProject,
  pack,
  packCovers,
  packDabs,
  pictureHead,
  projectFile,
  shownOnly,
  snapped,
  unpack,
  unpackCovers,
  unpackDabs,
  type Action,
  type Packed,
  type Stroke,
} from '../src/paint/project';

const at = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
let seed = 1;
/** The same numbers in every run. */
const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
/** A stroke as the workshop records it, with a wheel's twins in between. */
function dabsOf(count: number, wheels = 0): Dab[] {
  const dabs: Dab[] = [],
    eye = at(3.3, 2.1, 6.6);
  let last = at(-2.13, 1.07, 1.62);
  for (let i = 0; i < count; i++) {
    const to = last.clone().add(at(0.05 + chance() * 0.01, chance() * 0.02 - 0.01, 0.001)),
      dab = snapped({
        from: last,
        to,
        met: [1, 2, 3].map((k) => last.clone().lerp(to, k / 4)),
        normal: at(0.02, 0.1, 1).normalize(),
        eye: i === count - 1 ? at(-3, 2, 6) : eye,
        radius: 23 / 200,
        setup: 1,
        avoid: 6,
        only: wheels ? 7 : undefined,
      });
    if (i % 5 === 4) dab.loose = true;
    if (i % 7 === 6) dab.along = true;
    dabs.push(dab);
    for (let w = 0; w < wheels; w++)
      dabs.push(
        snapped({
          ...dab,
          from: dab.from.clone().add(at(w + 1, 0, 0)),
          to: dab.to.clone().add(at(w + 1, 0, 0)),
          only: 20 + w,
          alone: true,
        }),
      );
    last = to;
  }
  return dabs;
}
const plain = (dabs: Dab[]) =>
  dabs.map(({ from, to, met, normal, eye, ...rest }) => ({
    ...rest,
    points: [from, to, normal, ...(eye ? [eye] : []), ...(met ?? [])].map((p) => p.toArray()),
  }));
const surface = { setup: 1, visibleIn: 255, mountedIn: 255 };
const strokeOf = (dabs: Dab[], more: object = {}): Stroke => ({
  color: '#ff5043',
  erase: false,
  cover: new Map(),
  dabs,
  surface,
  ...more,
});
const place = (x: number) => ({
  part: 'hull',
  center: at(x, 1 / 3, 1.6180339887),
  normal: at(0, 0.6, 0.8),
  right: at(1, 0, 0),
  surface,
});
const image = () => ({}) as unknown as T.CanvasTexture;
const about = (more: object = {}) => ({
  vehicle: 'ussr_2s38',
  model: 'a.glb',
  refits: [] as [string, boolean][],
  trim: true,
  lock: () => ({ block: { min: [0, 0, 0], max: [1, 1, 1] } }),
  picture: () => new Uint8Array([1, 2, 3]),
  font: () => undefined,
  ...more,
});
const file = (packed: Packed) => new Blob([projectFile(packed).slice()]);
const inSkin = (files: Zippable) => new Blob([zipSync({ WTWIKI_X: files }).slice()]);

test('The dabs of a stroke are read as they were painted', () => {
  for (const dabs of [dabsOf(60), dabsOf(12, 4), dabsOf(1)]) {
    const path = dabs.filter((_, i) => i % 3 === 0),
      bytes = packDabs(dabs, path),
      read = unpackDabs(bytes);
    assert.deepEqual(plain(read.dabs), plain(dabs));
    assert.deepEqual(
      read.path!.map((dab) => read.dabs.indexOf(dab)),
      path.map((dab) => dabs.indexOf(dab)),
    );
    assert(bytes.length < dabs.length * 45 + 60, String(bytes.length / dabs.length));
  }
  // Written numbers are on the grid already; the slider's sizes stay exactly the same.
  const [dab] = dabsOf(1);
  assert.deepEqual(plain([snapped(dab)]), plain([dab]));
  for (let size = 1; size <= 200; size++)
    assert.equal(snapped({ ...dab, radius: size / 200 }).radius, size / 200);
});

test('Cut or changed dabs are refused, whatever is wrong with them', () => {
  const bytes = packDabs(dabsOf(20, 2));
  for (let cut = 1; cut < bytes.length; cut += 7)
    assert.throws(() => unpackDabs(bytes.subarray(0, cut)), /损坏/);
  for (let n = 0; n < 400; n++) {
    const wrong = bytes.slice();
    for (let k = 0; k < 4; k++) wrong[Math.floor(chance() * wrong.length)] = chance() * 256;
    try {
      for (const { from, to, normal, radius, setup } of unpackDabs(wrong).dabs) {
        for (const x of [...from.toArray(), ...to.toArray(), ...normal.toArray()])
          assert(Math.abs(x) <= 1000);
        assert(radius > 0 && radius <= 5 && setup > 0 && setup < 256);
      }
    } catch (error) {
      assert.match(String(error), /损坏/);
    }
  }
});

test('The covers in a draft are the same afterwards', () => {
  const texels = [5, 6, 7, 900, 901, 12, 4095],
    cover = new Map([
      ['hull', { texels, amount: [255, 255, 13, 13, 255, 0, 1], owner: texels.map(() => 0) }],
      [
        '*',
        {
          texels: [1, 0],
          amount: [7, 7],
          owner: [4294967295, 2 ** 31],
        },
      ],
    ]);
  const written = deflateSync(packCovers([cover, new Map()], ['*', 'hull']));
  assert.deepEqual(unpackCovers(written, ['*', 'hull']), [cover, new Map()]);
});

test('A whole painting comes back with every field', async () => {
  const [one, two] = [image(), image()],
    lettering = {
      content: '虎式 <img src=x onerror=alert(1)>',
      family: 'KaiTi, STKaiti, serif',
      bold: true,
      fill: '#fff4db',
      outline: '#161c23',
      thickness: 4,
    },
    first: Decal = { id: 1, name: 'a.png', image: one, angle: 0, width: 0.8, cover: false },
    laid: Decal = {
      ...first,
      angle: -33,
      width: 1.23,
      placement: { ...place(0.1), group: 5 },
      pair: { opposite: place(-0.1), width: Infinity, height: Infinity, label: '' },
      protected: true,
      linked: false,
      only: 7,
      cover: true,
    },
    words: Decal = {
      id: 2,
      name: lettering.content,
      image: two,
      angle: 12,
      width: 0.5,
      placement: place(0.7),
      pair: { opposite: place(0), width: 0.62, height: 0.31, label: '车体后侧' },
      lettering,
      opacity: 0.4,
    };
  const dabs = dabsOf(9),
    actions: Action[] = [
      strokeOf(dabs, {
        path: dabs.slice(2, 5),
        copy: { middle: 0.123456789, cover: new Map(), share: 1 },
        opacity: 0.25,
      }),
      { decals: [first] },
      { decals: [], clear: true },
      { decals: [laid] },
      strokeOf(dabsOf(4), { erase: true, linked: true }),
      { decals: [laid, words] },
    ];
  const packed = pack(
    actions,
    2,
    about({ picture: (x: unknown) => new Uint8Array([x === one ? 1 : 2]) }),
  )!;
  const saved = await openProject(file(packed));
  assert.equal(saved.vehicle, 'ussr_2s38');
  assert.equal(saved.undone, 2);
  assert.deepEqual(
    saved.pictures.map((p) => [...p]),
    [[1], [2]],
  );
  const known = (x: object) => JSON.parse(JSON.stringify(x));
  assert.equal(saved.actions.length, actions.length);
  actions.forEach((action, i) => {
    const read = saved.actions[i];
    if ('decals' in action) {
      assert('decals' in read);
      assert.equal(!!read.clear, !!action.clear);
      assert.deepEqual(
        read.decals.map((d) => known({ ...d, image: 0 })),
        action.decals.map((d) => known({ ...d, image: 0 })),
      );
      assert.deepEqual(
        read.decals.map((d) => d.image),
        action.decals.map((d) => (d.image === one ? 0 : 1)),
      );
      read.decals.forEach((d, k) => assert.equal(d.pair?.width, action.decals[k].pair?.width));
      return;
    }
    assert(!('decals' in read));
    assert.deepEqual(plain(read.dabs), plain(action.dabs!));
    assert.equal(read.path?.length, action.path?.length);
    assert.equal(read.middle, action.copy?.middle);
    assert.deepEqual(
      [read.color, read.erase, !!read.linked, read.opacity, read.surface],
      [action.color, action.erase, !!action.linked, action.opacity, action.surface],
    );
  });
  // The same decal in two steps of the history is one afterwards too.
  const [, , , third, , last] = saved.actions;
  assert('decals' in third && 'decals' in last && third.decals[0] === last.decals[0]);
});

test('The file holds what shows, not what was cleared, taken off or replaced', () => {
  const [gone, kept, old] = [image(), image(), image()],
    d = (id: number, picture: T.CanvasTexture, width = 1): Decal => ({
      id,
      name: String(id),
      image: picture,
      angle: 0,
      width,
    });
  const [first, second] = [strokeOf(dabsOf(2)), strokeOf(dabsOf(2))],
    actions: Action[] = [
      strokeOf(dabsOf(2)),
      { decals: [], clear: true },
      first,
      { decals: [d(4, gone)] },
      { decals: [d(4, gone), d(6, old)] },
      { decals: [d(6, old)] },
      { decals: [d(6, kept)] },
      second,
      { decals: [d(6, kept, 2)] },
    ];
  const shown = shownOnly(actions);
  assert.equal(shown.length, 4);
  assert(shown[0] === first && shown[2] === second);
  const now = shown[3];
  assert('decals' in now && now.decals[0].width === 2 && now.decals[0].id === 1);
  // Written again after it was opened, it is the same file.
  assert.deepEqual(
    projectFile(pack(shown, 0, about())!),
    projectFile(pack(shownOnly(shown), 0, about())!),
  );
});

test('Wrong, damaged and hostile files are refused with a sentence', async () => {
  const good = pack([strokeOf(dabsOf(5)), { decals: [] }], 0, about())!,
    refused = (source: Blob, why: RegExp) =>
      assert.rejects(openProject(source), (error: Error) => {
        assert('said' in error, String(error));
        assert.match(error.message, why);
        return true;
      });
  await refused(new Blob(['no zip at all']), /不是 ZIP/);
  await refused(new Blob([]), /不是 ZIP/);
  await refused(inSkin({ 'x.blk': strToU8('name:t="user"') }), /没有工程文件/);
  await refused(inSkin({ 'readme.txt': strToU8('hello') }), /不是涂装工坊/);
  await refused(inSkin({ 'x.wtpaint': strToU8('nonsense') }), /损坏/);
  const whole = projectFile(good);
  assert.equal(
    (await openProject(inSkin({ 'x.blk': strToU8(''), 'x.wtpaint': whole }))).actions.length,
    2,
  );
  await refused(new Blob([whole.slice(0, whole.length - 40)]), /不是 ZIP|损坏/);
  // Single values of the text changed.
  const head = JSON.parse(good.head),
    changed = (change: (h: typeof head) => void) => {
      const copy = structuredClone(head);
      change(copy);
      return file({ ...good, head: JSON.stringify(copy) });
    };
  await refused(
    changed((h) => (h.version = 2)),
    /更新版本/,
  );
  for (const change of [
    (h) => (h.format = 'x'),
    (h) => delete h.version,
    (h) => (h.vehicle = 7),
    (h) => delete h.actions,
    (h) => (h.actions = { length: 3 }),
    (h) => (h.actions[0].stroke = 9),
    (h) => (h.actions[0].stroke = -1),
    (h) => (h.actions[0].color = 'url(http://example.com)'),
    (h) => (h.actions[0].surface = [3, 255, 255]),
    (h) => (h.actions[0].opacity = 2),
    (h) => (h.actions[1].decals = [0]),
    (h) => (h.undone = 5),
    (h) => (h.refits = [['a', true], 1]),
    (h) => (h.locks = 'x'),
    (h) =>
      (h.decals = [{ id: 1, name: 'x', image: 0, angle: 0, width: 1 }]) && (h.decals[0].image = 3),
  ] as ((h: typeof head) => void)[])
    await refused(changed(change), /损坏/);
  await refused(file({ ...good, head: '[]' }), /损坏/);
  await refused(file({ ...good, head: '{' }), /损坏/);
  // Decals with values that would freeze or break the drawing.
  const decal = { id: 1, name: 'x', image: 0, angle: 0, width: 1 },
    spot = {
      part: 'hull',
      center: [0, 0, 0],
      normal: [0, 0, 1],
      right: [1, 0, 0],
      surface: [1, 255, 255],
    };
  for (const more of [
    { width: 1e9 },
    { width: 'NaN' },
    { angle: null },
    { id: 1.5 },
    { placement: { ...spot, center: [0, 0] } },
    { placement: { ...spot, center: [0, 1e300, 0] } },
    { placement: { ...spot, normal: [0, 0, 0] } },
    { placement: { ...spot, surface: [0, 0, 0] } },
    { placement: { ...spot, group: 4 } },
    { only: 3 },
    { lettering: { content: 'x' } },
    { lettering: { content: 'x', family: 'a', fill: 'red', outline: '#000000', thickness: 1 } },
  ])
    await refused(
      file({
        ...good,
        pictures: [new Uint8Array(4)],
        head: JSON.stringify({ ...head, decals: [{ ...decal, ...more }] }),
      }),
      /损坏/,
    );
  // Names that mean something to JavaScript stay plain data.
  const poison = await openProject(
    file({
      ...good,
      head: good.head.replace('{', '{"__proto__":{"polluted":1},"constructor":{"x":1},'),
    }),
  );
  assert.equal(({} as { polluted?: number }).polluted, undefined);
  assert.equal((poison as { polluted?: number }).polluted, undefined);
  // A small file that claims to be huge.
  const parts = unzipSync(whole),
    bomb = zipSync({ ...parts, 'sizes.json': new Uint8Array(3e6) });
  await refused(new Blob([bomb.slice()]), /太大|损坏/);
  const sizes = strFromU8(parts['sizes.json']);
  assert.match(sizes, /^\[\[\d+\],\[\]\]$/);
  await refused(
    new Blob([zipSync({ ...parts, 'sizes.json': strToU8('[[99999999],[]]') }).slice()]),
    /损坏/,
  );
});

test('Another version of the model: modifications and locks are found again or left out', () => {
  const dabs = dabsOf(3, 1),
    old = [
      ['era', true],
      ['blade', false],
    ] as [string, boolean][];
  // Way 1: era fitted, blade not.
  for (const dab of dabs) dab.setup = 2;
  const packed = pack(
      [strokeOf(dabs, { surface: { setup: 2, visibleIn: 0b10, mountedIn: 0b1010 } })],
      0,
      about({ refits: old }),
    )!,
    read = () => unpack(packed);
  const same = adapted(read(), ['era', 'blade'], (only) => only);
  assert(same.same && !same.lost);
  const turned = adapted(read(), ['net', 'era'], (only) => (only === 7 ? 9 : undefined)),
    [stroke] = turned.actions;
  assert(!turned.same && turned.lost === 1 && !('decals' in stroke));
  // Era is the second one now: every way with the second bit.
  assert.deepEqual(stroke.surface, { setup: 4, visibleIn: 0b11001100, mountedIn: 0b11001100 });
  // The dabs that were only for the lost wheel are gone.
  assert.deepEqual(
    stroke.dabs.map(({ only, setup }) => [only, setup]),
    Array(3).fill([9, 4]),
  );
});

test('Only PNG and WebP count as pictures, with the size they claim', () => {
  const png = new Uint8Array(40);
  png.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]);
  new DataView(png.buffer).setUint32(16, 300);
  new DataView(png.buffer).setUint32(20, 70000);
  assert.deepEqual(pictureHead(png), { type: 'image/png', width: 300, height: 70000 });
  const webp = new Uint8Array(40);
  webp.set(strToU8('RIFF....WEBPVP8L....'));
  webp.set([0x2f, 0xff, 0xc7, 0x3f], 20);
  assert.deepEqual(pictureHead(webp), { type: 'image/webp', width: 2048, height: 256 });
  assert.equal(
    pictureHead(strToU8('<svg xmlns="http://www.w3.org/2000/svg" onload="x">')),
    undefined,
  );
  assert.equal(pictureHead(new Uint8Array(3)), undefined);
});
test('soft and ragged strokes and the colour below them are kept', () => {
  const dabs = dabsOf(4).map((dab) => ({ ...dab, soft: 0.4, rough: 0.7 })),
    stroke = {
      color: '#7a5a3c',
      erase: false,
      soft: 0.4,
      rough: 0.7,
      cover: new Map(),
      dabs,
      surface: { setup: 1, visibleIn: 1, mountedIn: 1 },
    } as unknown as Stroke,
    actions: Action[] = [{ decals: [], base: '#5b6236' }, stroke, { decals: [], base: '' }];
  const packed = pack(actions, 0, {
    vehicle: 'x',
    model: 'x',
    refits: [],
    trim: true,
    lock: () => ({}),
    picture: () => undefined,
    font: () => undefined,
  })!;
  const [first, second, third] = unpack(packed).actions;
  assert('decals' in first && first.base === '#5b6236');
  assert('decals' in third && third.base === '');
  assert('dabs' in second && second.soft === 0.4 && second.rough === 0.7);
  assert(second.dabs.every(({ soft, rough }) => soft === 0.4 && rough === 0.7));
  // Taking the colour back is a step of its own even if no picture changed.
  assert.equal(shownOnly(actions).length, 3);
});
