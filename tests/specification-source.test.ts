import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hasAircraftFlightPerformance} from '../src/tree/specificationSource';
test('static aircraft limits never populate the flight-performance section', () => {
  assert.equal(hasAircraftFlightPerformance({speed_limit:'1629 km/h',mach_limit:2.55}),false);
  assert.equal(hasAircraftFlightPerformance({maximum_speed:{rb:2000}}),true);
  assert.equal(hasAircraftFlightPerformance({climb_rate:0}),true);
});
