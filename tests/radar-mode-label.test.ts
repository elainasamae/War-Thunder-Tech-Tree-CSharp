import assert from 'node:assert/strict';
import test from 'node:test';
import { radarModeLabel } from '../src/tree/radarModeLabel';
test('radar mode labels omit only the trailing internal search suffix', () => {
  assert.equal(radarModeLabel('TWS GTM search'), 'TWS GTM');
  assert.equal(radarModeLabel('PD HDN VS search'), 'PD HDN VS');
  assert.equal(radarModeLabel('TWS search'), 'TWS');
  assert.equal(radarModeLabel('search'), '搜索');
  assert.equal(radarModeLabel('PD ACM'), 'PD ACM');
  assert.equal(radarModeLabel('TWS acquisition'), 'TWS acquisition');
  assert.equal(radarModeLabel('research mode'), 'research mode');
});

import { isVisibleRadarMode, angularExtent } from '../src/tree/radarModeLabel';
test('lock, acquisition and helmet modes are hidden; normal search and ranging stay', () => {
  const m = { id: 'main.search', name: 'TWS search', kind: 'search' };
  assert.equal(isVisibleRadarMode(m), true);
  for (const name of ['hmdLock', 'HMD search', 'PD lock', 'helmet scan']) assert.equal(isVisibleRadarMode({ ...m, name }), false);
  for (const kind of ['track', 'acquisition']) assert.equal(isVisibleRadarMode({ ...m, kind }), false);
  assert.equal(isVisibleRadarMode({ ...m, kind: 'ranging' }), true);
  assert.equal(isVisibleRadarMode({ ...m, scanPatterns: [{ id: 'hmdTrack' }] }), false);
});
test('angular dimensions require both verified axes', () => {
  assert.equal(angularExtent(200, 70), '200° × 70°');
  assert.equal(angularExtent(null, 70), '未提供');
  assert.equal(angularExtent(-2, 70), '未提供');
});

import { radarScanExtent } from '../src/tree/radarModeLabel';
test('verified horizontal raster is twice the half-width by bar count times height', () => {
  const p = { type: 'pyramide', rowMajor: true, configuredWidthDeg: 85, barHeightDeg: 2, bars: 15, azimuthWidthDeg: null, elevationHeightDeg: null };
  assert.equal(radarScanExtent(p), '170° × 30°'); // AN/APS-21 wide
  assert.equal(radarScanExtent({ ...p, configuredWidthDeg: 30 }), '60° × 30°'); // AN/APS-21 narrow
  assert.equal(radarScanExtent({ ...p, configuredWidthDeg: 35, barHeightDeg: 2.5, bars: 12 }), '70° × 30°'); // APG-79 wide
  for (const update of [{ rowMajor: false }, { rowMajor: null }, { type: 'cone' }, { type: 'no' }, { bars: null }, { bars: 0 }, { bars: 1.5 }, { configuredWidthDeg: -1 }, { configuredWidthDeg: 181 }, { barHeightDeg: 100 }])
    assert.equal(radarScanExtent({ ...p, ...update }), '未提供');
  assert.equal(radarScanExtent({ ...p, type: 'other', azimuthWidthDeg: 200, elevationHeightDeg: 70 }), '200° × 70°');
});

import { radarModelLabel } from '../src/tree/radarModeLabel';
test('radar models prefer verified game Chinese names, keep codes and fallback', () => {
 assert.equal(radarModelLabel({model:'N010M Zhuk-M',modelZh:'N010M 甲虫-M',modelSourceKey:'sensors/ru_n010m'}),'N010M 甲虫-M');
 assert.equal(radarModelLabel({model:'AN/APG-82(V)1',modelZh:'AN/APG-82(V)1',modelSourceKey:'sensors/apg82'}),'AN/APG-82(V)1');
 assert.equal(radarModelLabel({model:'CAPTOR-M',modelZh:null}),'CAPTOR-M');
 assert.equal(radarModelLabel({model:'Unknown',modelZh:'未经验证'}),'Unknown');
});
