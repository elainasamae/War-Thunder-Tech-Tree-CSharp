import { test } from 'node:test';
import assert from 'node:assert/strict';
import { squadronsOf } from '../tools/update-squadrons.mjs';

test('leaderboard pages give tag, name, members and the rank of rated squadrons', () => {
  const page = {
    status: 'ok',
    data: [
      { pos: 0, tag: '[AVR] ', name: 'AVANGARD', members_cnt: 120, astat: { dr_era5_hist: 48223 } },
      { pos: 1980, tag: '^KOvSA^', name: 'KOvSA', members_cnt: 3, astat: { dr_era5_hist: 0 } },
      { pos: 5, tag: '', name: 'no tag' },
    ],
  };
  assert.deepEqual(squadronsOf(page), [
    ['[AVR]', { name: 'AVANGARD', members: 120, rank: 1 }],
    ['^KOvSA^', { name: 'KOvSA', members: 3, rank: null }],
  ]);
  assert.throws(() => squadronsOf({ status: 'error' }));
});
