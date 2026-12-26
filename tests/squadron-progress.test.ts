import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import SquadronProgress from '../src/tree/SquadronProgress';

for (const [label, stored, expected] of [
  ['missing', null, 0],
  ['partial', '275000', 275000],
  ['complete', '550000', 550000],
  ['negative', '-50', 0],
  ['too large', '900000', 550000],
  ['invalid', 'not a number', 0],
  ['infinite', 'Infinity', 0],
] as const) {
  test(`squadron progress displays ${label} saved progress without a control`, (context) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => {
          assert.equal(key, 'wt-squadron-progress:mig_21_2000_iaf');
          return stored;
        },
        setItem: () => assert.fail('Read-only progress must not write to storage'),
      },
    });
    context.after(() => {
      if (original) Object.defineProperty(globalThis, 'localStorage', original);
      else Reflect.deleteProperty(globalThis, 'localStorage');
    });
    const html = renderToStaticMarkup(
      createElement(SquadronProgress, {
        unitId: 'mig_21_2000_iaf',
        name: '米格-21 2000',
        total: 550000,
      }),
    );
    assert.match(html, /role="progressbar"/);
    assert.match(html, /aria-valuemin="0"/);
    assert.match(html, /aria-valuemax="550000"/);
    assert.ok(html.includes(`aria-valuenow="${expected}"`));
    assert.ok(html.includes(`<span>${expected.toLocaleString('en')}</span><span>550,000</span>`));
    assert.doesNotMatch(html, /<input|tabindex=|拖动|onchange|onkeydown/i);
  });
}

test('squadron progress remains readable when storage is unavailable and total is zero', (context) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => {
      throw new Error('Storage disabled');
    },
  });
  context.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const html = renderToStaticMarkup(
    createElement(SquadronProgress, { unitId: 'none', name: '测试载具', total: 0 }),
  );
  assert.match(html, /aria-valuenow="0"/);
  assert.match(html, /--progress:0%/);
  assert.doesNotMatch(html, /NaN|Infinity/);
});
