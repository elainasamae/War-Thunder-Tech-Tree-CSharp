import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchMatcher } from '../src/shared/search-key';

test('a vehicle is found however its name is joined', () => {
  for (const [typed, ...names] of [
    ['豹2A6', '豹 2A6', 'Leopard 2A6'],
    ['leopard2a6', '豹 2A6', 'Leopard 2A6'],
    ['LEOPARD-2a6', '豹 2A6', 'Leopard 2A6'],
    ['t90', 'T-90A'],
    ['Ｔ９０', 'T-90A'],
    ['т-90', 'T-90A'],
    ['T-80U-E1', 'T-80U-Е1'],
    ['sdkfz251', 'Sd.Kfz. 251/9'],
    ['109e', 'Bf 109 E-3'],
    ['f16c', 'ussr_x', 'f_16c_block_50'],
    ['米格29', '◊米格-29 (9-12A)'],
    ['90a', 'T-90A'],
    ['-', 'T-90A'],
    [' ', 'anything'],
  ])
    assert.equal(searchMatcher(typed)(...names), true, typed);
});

test('a short search does not start inside a word', () => {
  for (const [typed, ...names] of [
    ['m1', 'BM-13', 'ussr_bm_13'],
    ['v1', 'Strv 103'],
    ['t3', 'Fiat 3000'],
    ['*', 'T-90A'],
  ])
    assert.equal(searchMatcher(typed)(...names), false, typed);
  assert.equal(searchMatcher('m1')('M1A2'), true);
});
