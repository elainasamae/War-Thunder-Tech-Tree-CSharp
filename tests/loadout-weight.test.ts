import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { formatLoadoutWeight } from '../src/tree/loadoutWeight';
import { releaseSpeedDetails } from '../src/tree/releaseLimits';

test('loadout total weight discards decimals instead of rounding', () => {
  for (const [raw, displayed] of [
    ['168.92 kg', '168 kg'], ['312.9788 kg', '312 kg'],
    ['322.9578 kg', '322 kg'], ['324.7722 kg', '324 kg'],
    ['362.8739 kg', '362 kg'], ['84.46 kg', '84 kg'],
    ['1158.88 kg', '1158 kg'], ['1,158.88 kg', '1,158 kg'],
    ['-312.9788 kg', '-312 kg'], ['-0.9 kg', '0 kg'],
    ['0.9 kg', '0 kg'], ['9007199254740993.9 kg', '9007199254740993 kg'],
  ]) assert.equal(formatLoadoutWeight(raw), displayed);
});

test('weight formatting preserves integers, missing values, and unrelated fields', () => {
  for (const raw of ['168 kg', '0 kg', '—', '', 'Mach 1.01', '15.0', '4.8768 km', '273.2 mm', '500.1 s', '2 × AIM-9M', '重量 168.92 kg']) {
    assert.equal(formatLoadoutWeight(raw), raw);
  }
  const weapon = Object.freeze({ weight: '168.92 kg', release_limit_by_slot: { '1': { mach: 1.01 } } });
  assert.equal(formatLoadoutWeight(weapon.weight), '168 kg');
  assert.equal(weapon.weight, '168.92 kg');
  assert.equal(releaseSpeedDetails(weapon), 'Mach 1.01');
});

test('integer formatting is scoped to total weight table and popup, not weapon parameters', () => {
  const source = readFileSync(new URL('../src/tree/VehicleDetails.tsx', import.meta.url), 'utf8');
  assert.match(source, /<td>\{uiText\(formatLoadoutWeight\(text\(entry\.weight\)\)\)\}<\/td>/);
  assert.match(source, /formatLoadoutWeight\(text\(active.weapon.weight\)\)/);
  assert.equal((source.match(/formatLoadoutWeight\(/g) ?? []).length, 2);
  assert.match(source, /labels\[text\(entry\.label\)\] \|\| text\(entry\.label\),\s*formatLoadoutParameter\(text\(entry\.label\), text\(entry\.value\)\)/);
});
