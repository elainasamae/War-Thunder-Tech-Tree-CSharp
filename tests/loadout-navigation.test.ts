import test from 'node:test';
import assert from 'node:assert/strict';
import { visibleLoadoutParameters } from '../src/tree/loadoutParameterDisplay';

test('hide only navigation codes already in the guidance row', () => {
  const vector = { label: 'Thrust vectoring', value: true };
  const inertial = { label: '惯性导航', value: true };
  const satellite = { label: '卫星导航', value: true };
  const rows = [vector, inertial, satellite];
  const show = (value: string) => visibleLoadoutParameters([{ label: 'Guidance', value }, ...rows]).slice(1);
  assert.deepEqual(show('IR + IOG + GNSS + DL'), [vector]);
  assert.deepEqual(show('IR+IOG'), [vector, satellite]);
  assert.deepEqual(show('GNSS'), [vector, inertial]);
  assert.deepEqual(visibleLoadoutParameters(rows), rows);
});
