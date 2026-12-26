import assert from 'node:assert/strict';
import test from 'node:test';
import { fillGaps, PRESETS, readCamo, sameBase, STYLES, widenEdges } from '../src/paint/camo';
import { pack, unpack, type Action } from '../src/paint/project';

const { name: _, ...kind } = PRESETS[0],
  camo = { ...kind, seed: 7 };

test('a pattern is read as it was written, and nothing else is', () => {
  assert.deepEqual(readCamo(JSON.parse(JSON.stringify(camo))), camo);
  for (const wrong of [
    null,
    'blotch',
    { ...camo, style: 'toString' },
    { ...camo, colours: ['#4a5a3c'] },
    { ...camo, colours: ['#4a5a3c', 'red'] },
    { ...camo, colours: Array(5).fill('#4a5a3c') },
    { ...camo, size: 0 },
    { ...camo, size: NaN },
    { ...camo, share: 1.5 },
    { ...camo, seed: 0.5 },
    { ...camo, soft: '0' },
  ])
    assert.equal(readCamo(wrong), undefined, JSON.stringify(wrong));
});

test('the same pattern is known again', () => {
  assert.ok(sameBase(camo, { ...camo }));
  assert.ok(!sameBase(camo, { ...camo, seed: 8 }));
  assert.ok(!sameBase(camo, ''));
  assert.ok(sameBase('#112233', '#112233'));
});

test('there is a sound pattern behind each picture of the panel', () => {
  for (const preset of PRESETS) {
    assert.ok(Object.hasOwn(STYLES, preset.style));
    assert.ok(readCamo({ ...preset, seed: 0 }), preset.name);
  }
  assert.equal(new Set(PRESETS.map(({ name }) => name)).size, PRESETS.length);
});

test('every texel without a face takes the colour of what is next to it', () => {
  const width = 16,
    texels = new Uint32Array(width * width),
    left = 0xff0000aa,
    right = 0xffbb0000,
    picture = { width, height: width, data: new Uint8ClampedArray(texels.buffer) };
  for (let y = 4; y < 8; y++) {
    texels[y * width + 4] = left;
    texels[y * width + 9] = right;
  }
  widenEdges(picture);
  assert.deepEqual(
    [...texels.subarray(5 * width, 5 * width + 12)],
    [0, 0, left, left, left, left, left, right, right, right, right, right],
  );
  assert.ok(texels.includes(0));
  fillGaps(picture);
  assert.ok([...texels].every((x) => x === left || x === right));
});

test('a painting keeps its pattern in the file', () => {
  const about = {
      vehicle: 'x',
      model: 'x',
      refits: [],
      trim: true,
      lock: () => ({}),
      picture: () => undefined,
      font: () => undefined,
    },
    bases = [camo, '#5b6236', { ...camo, colours: ['#112233', '#445566'], mirror: true }, ''],
    actions: Action[] = bases.map((base) => ({ decals: [], base }));
  assert.deepEqual(
    unpack(pack(actions, 0, about)!).actions.map((action) => 'decals' in action && action.base),
    bases,
  );
  const wrong: Action[] = [{ decals: [], base: { ...camo, size: 1e9 } }];
  assert.throws(() => unpack(pack(wrong, 0, about)!));
});
