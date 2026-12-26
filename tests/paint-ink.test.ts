import assert from 'node:assert/strict';
import test from 'node:test';
import { fromHsv, hsvOf, readColour } from '../src/paint/ink';

test('colours are read as people write them', () => {
  for (const [text, colour] of [
    ['#C8102E', '#c8102e'],
    ['c8102e', '#c8102e'],
    [' #c12 ', '#cc1122'],
    ['200, 16, 46', '#c8102e'],
    ['200 16 46', '#c8102e'],
    ['200，16，46', '#c8102e'],
    ['rgb(200, 16, 46)', '#c8102e'],
  ])
    assert.equal(readColour(text), colour, text);
  for (const text of ['', '#c810', 'red', '256, 0, 0', '1, 2', '#12345g'])
    assert.equal(readColour(text), undefined, text);
});
test('hue, saturation and brightness give back the very same colour', () => {
  for (let n = 0; n < 4096; n += 7) {
    const hex = '#' + (n * 4099).toString(16).padStart(6, '0').slice(-6);
    assert.equal(fromHsv(hsvOf(hex)), hex);
  }
  assert.deepEqual(hsvOf('#ff0000'), [0, 1, 1]);
  // Grey has no hue of its own: the slider stays where it is.
  assert.deepEqual(hsvOf('#808080', 210).slice(0, 2), [210, 0]);
});
