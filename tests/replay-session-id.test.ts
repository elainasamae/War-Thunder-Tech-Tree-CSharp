import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesSessionHex } from '../src/replays/session-id';

test('official unpadded hex identifies the same 64-bit replay without accepting malformed or unrelated sessions', () => {
  const expected = BigInt('954253106521070643').toString(16).padStart(16, '0');
  assert.equal(expected, '0d3e302500005c33');
  for (const value of [expected, 'd3e302500005c33'])
    assert.equal(matchesSessionHex(value, expected), true);
  for (const value of [
    undefined,
    null,
    0,
    '',
    '0x' + expected,
    ' ' + expected,
    expected + '0',
    'd3e302500005c34',
    'D3E302500005C33',
    'g3e302500005c33',
  ])
    assert.equal(matchesSessionHex(value, expected), false);
});
