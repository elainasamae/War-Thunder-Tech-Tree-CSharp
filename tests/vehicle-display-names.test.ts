import assert from 'node:assert/strict';
import test from 'node:test';
import { vehicleDisplayNames } from '../src/shared/vehicle-display-names';
import { marketVehicleName } from '../src/market/vehicle-names';

test('historical names resolve by unit ID with the insignia of each tree language', () => {
  const index = {
    vehicles: { sabre: '▅军刀', a: '同名', b: '同名' },
    english: { sabre: 'F-86 ▅', a: 'A', b: 'B', preview: 'Prototype' },
    groups: {},
  };
  const zh = vehicleDisplayNames(index, true), en = vehicleDisplayNames(index, false);
  assert.equal(zh.label('SABRE', '军刀'), '▅军刀');
  assert.equal(en.label('sabre', '军刀'), 'F-86 ▅');
  assert.equal(zh.label('preview', 'old'), 'Prototype');
  assert.equal(zh.label('constructor', '未收录'), '未收录');
  assert.equal(en.label(undefined, '目标载具未确认'), '目标载具未确认');
  assert.equal(vehicleDisplayNames(null, true).label('sabre', '历史名称'), '历史名称');
  assert.match(en.searchNames('sabre', '旧名称'), /旧名称.*军刀.*F-86.*sabre/);
  assert.equal(zh.replayFilter('▅军刀'), 'sabre');
  assert.equal(en.replayFilter('F-86 ▅'), 'sabre');
  assert.equal(zh.replayFilter('同名'), '同名');
  assert.equal(en.replayFilter('F-8'), 'F-8');
});

test('market vehicle coupons use the unit icon ID and keep the listing country', () => {
  const names = vehicleDisplayNames({ groups: {}, vehicles: { jp_tiger: '▅六号重战车' } }, true);
  const listing = { type: 'tank', name: '旧名（日本）', icon: 'https://static-ggc.gaijin.net/units/JP_TIGER_improved.png' };
  assert.equal(marketVehicleName(listing, names)?.name, '▅六号重战车（日本）');
  assert.equal(marketVehicleName({ ...listing, type: 'skin' }, names), null);
  assert.equal(marketVehicleName({ ...listing, icon: null }, names), null);
});
