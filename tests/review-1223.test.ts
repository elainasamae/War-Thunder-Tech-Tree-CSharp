import assert from 'node:assert/strict';
import test from 'node:test';
import { closeUp, searchKey, sortByName } from '../src/shared/search-key.ts';
import { axis } from '../src/missiles/axis.ts';

test('a search finds names whatever stands between the words', () => {
  for (const typed of ['波兰镜湖', '波兰 · 镜湖', '波兰•镜湖']) assert.ok(searchKey('波兰 • 镜湖（冬季）').includes(searchKey(typed)));
  assert.equal(searchKey('Su-25 SM.3'), 'su25sm3');
  assert.equal(searchKey(undefined), '');
});

test('names are sorted without the signs in front, and figures by their value', () => {
  const names = ['␗堡垒-M', '1,000 磅', '霹雳-15', '霹雳-2', '100 磅', '“鱼叉”', 'T-90M'];
  assert.deepEqual(sortByName(names, (name) => name), ['100 磅', '1,000 磅', '␗堡垒-M', '霹雳-2', '霹雳-15', '“鱼叉”', 'T-90M']);
});

test('Chinese text loses its stray spaces, other languages keep theirs', () => {
  assert.equal(closeUp(' 见方'), '见方');
  assert.equal(closeUp('跑道方向。 放大后'), '跑道方向。放大后');
  assert.equal(closeUp(' square'), ' square');
});

test('an axis has round marks, starts at 0 and holds every value', () => {
  assert.deepEqual(axis(0, 20).ticks, [0, 5, 10, 15, 20, 25]);
  assert.deepEqual(axis(0, 4300).ticks, [0, 1000, 2000, 3000, 4000, 5000]);
  for (const [low, high] of [[0, 1], [-1.3, 4.2], [0, 7], [0, 0.6], [-20, 3]]) {
    const { min, max, ticks } = axis(low, high);
    assert.ok(min <= low && max >= high && ticks.length >= 4 && ticks.length <= 8, `${low} to ${high}: ${ticks}`);
    if (low === 0) assert.equal(min, 0);
  }
});
