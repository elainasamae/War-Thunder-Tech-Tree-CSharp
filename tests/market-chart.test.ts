import assert from 'node:assert/strict';
import test from 'node:test';
import { chartCeiling } from '../src/market/chart-ceiling';
import { percentText } from '../src/market/percent-text';

test('a short offer far above the usual price does not set the scale of the chart', () => {
  const week = [...Array(120).fill(0.99), 152.11, 152.11, 60, 20, ...Array(12).fill(9.99), 9.87];
  const ceiling = chartCeiling(week)!;
  assert.ok(ceiling > 9.99 && ceiling < 20, String(ceiling));
});
test('ordinary rises, the last price and short histories stay whole', () => {
  assert.equal(chartCeiling(Array.from({ length: 60 }, (_, i) => 1 + i / 10)), null);
  assert.equal(chartCeiling([...Array(100).fill(2.9), 1999.99]), null);
  assert.equal(chartCeiling([1, 1, 150, 1]), null);
});

test('a change of five figures is written without decimals', () => {
  assert.equal(percentText(68861.03), '68,861');
  assert.equal(percentText(887), '887.00');
  assert.equal(percentText(-9.126), '-9.13');
});
