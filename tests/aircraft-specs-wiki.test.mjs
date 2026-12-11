import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAircraftPage } from '../tools/update-aircraft-specs-wiki.mjs';

const modes = (rbRef, rbBasic, abRef, abBasic, unit) =>
  `<span class="game-unit_chars-value"><span class="show-char-rb-mod-ref">${rbRef}</span><span class="show-char-rb-mod-basic text-danger">${rbBasic}</span><span class="show-char-ab-mod-ref text-success">${abRef}</span><span class="show-char-ab-mod-basic text-danger">${abBasic}</span> ${unit} </span>`;
const line = (header, value) =>
  `<div class="game-unit_chars-block"><div class="game-unit_chars-line"><span class="game-unit_chars-header">${header}</span>${value}</div></div>`;
const plain = (text) => `<span class="game-unit_chars-value"> ${text} </span>`;
// The structure of a wiki aircraft page (P-51D-5), trimmed to the parts the parser reads.
const page = `<div id="specification"><div class="block mb-3"><div class="block-header">Flight performance</div>
<div class="block-content pb-3"><div class="game-unit_chars">
<div class="game-unit_chars-block"><div class="game-unit_chars-line"><span class="game-unit_chars-header">Max speed</span></div>
<div class="game-unit_chars-subline"><span> at <span>7,620</span> m </span>${modes(698, 657, 724, 674, 'km/h')}</div></div>
${line('Rate of Climb', modes(18, 15.3, 21.3, 15.3, 'm/s'))}
${line('Turn time', modes(23, 24.5, 22.2, 23.8, 's'))}
${line('Max altitude', plain('12,700 m'))}
${line('Takeoff Run', plain('396 m'))}</div><hr>
<div class="gunit_specs-table"><div class="gunit_specs-table_row mb-1"><div>Landing<br>flaps</div><div>Air<br>brake</div></div>
<div class="gunit_specs-table_row"><div><i class="bi bi bi-check-circle-fill text-success"></i></div><div><i class="bi bi-x-circle text-secondary-emphasis"></i></div></div>
</div></div></div>
<div class="block mb-3"><div class="block-header">General characteristics</div><div class="block-content pb-3"><div class="game-unit_chars">
${line('Crew', plain('1 person'))}
${line('Engine', '<span class="game-unit_chars-value"><button class="gunit_specs-table_btn">V-1650-7</button></span>')}
${line('<span class="underline-dotted">Base weight</span>', modes(3.85, 3.97, 3.75, 3.95, 't'))}
${line('Fuel in main tanks', '<span class="game-unit_chars-value"> 0.74 t<span class="text-secondary"> (1h&nbsp;45m)</span>\n</span>')}
${line('G limit', plain('≈ -5/11 G'))}</div></div></div></div>
<div id="weapon"><div class="block mb-3"><div class="block-header">Offensive armament</div><div class="tab-content">
<div id="weapon-preset-offensive-0" class="tab-pane"><div class="game-unit_weapon">
<span class="game-unit_weapon-title">6 × <a href="/w">12.7 mm M2 Browning machine gun</a></span><div class="game-unit_chars mt-2">
${line('Ammunition', '<span class="game-unit_chars-value"><span class="underline-dotted">2,080</span> rounds </span>')}
${line('Fire rate', plain('750 shots/min'))}
${line('One-second Burst Mass', plain('0.54 kg'))}</div><div class="game-unit_belts mt-2"></div></div></div>
<div id="weapon-preset-offensive-1" class="tab-pane"><div class="game-unit_weapon"><span class="game-unit_weapon-title">4 × other gun</span></div></div>
</div></div></div>`;

test('wiki aircraft pages give per-mode flight performance, characteristics, flaps and fixed guns', () => {
  const spec = parseAircraftPage(page);
  const range = (min, max) => ({ minimum: min, maximum: max });
  assert.deepEqual(spec.maximum_speed, { ab: range(674, 724), rb: range(657, 698), sb: range(657, 698), unit: 'km/h' });
  assert.equal(spec.max_speed_altitude, 7620);
  assert.deepEqual(spec.turn_time.rb, range(23, 24.5));
  assert.deepEqual([spec.max_altitude, spec.takeoff_run, spec.crew, spec.engine], ['12,700 m', '396 m', 1, 'V-1650-7']);
  assert.deepEqual(spec.base_weight.ab, range(3.75, 3.95));
  assert.equal(spec.fuel, '0.74 t (1h 45m)');
  assert.equal(spec.g_limit, '≈ -5/11 G');
  assert.deepEqual(spec.flaps, { 'Landing flaps': true, 'Air brake': false });
  // Only the first armament preset.
  assert.deepEqual(spec.armament, [
    { role: 'offensive', name: '12.7 mm M2 Browning machine gun', count: 6, ammunition: 2080, fire_rate: 750, burst_mass: 0.54, belts: [] },
  ]);
  assert.equal(parseAircraftPage('<html></html>'), null);
});
