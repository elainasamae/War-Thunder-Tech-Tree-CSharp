import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error The update tools are plain JavaScript modules.
import { parseGroundAmmunition, parseGroundPage } from '../tools/update-new-vehicles-wiki.mjs';

// A wiki unit page cut down to the parts the parsers read (structure as on wiki.warthunder.com).
const value = (rb: string, ab: string, unit: string) =>
  `<span class="show-char-rb-mod-ref">${rb}</span><span class="show-char-rb-mod-basic text-danger">${Number(rb) - 1}</span><span class="show-char-ab-mod-ref text-success">${ab}</span><span class="show-char-ab-mod-basic text-danger">${Number(ab) - 1}</span> ${unit}`;
const line = (header: string, html: string) =>
  `<div class="game-unit_chars-line"> <span class="game-unit_chars-header">${header}</span> <span class="game-unit_chars-value"> ${html} </span> </div>`;
const sub = (header: string, html: string) =>
  `<div class="game-unit_chars-subline"> <span>${header}</span> <span class="game-unit_chars-value"> ${html} </span> </div>`;
const popover = (inner: string) => inner.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const heat = popover(
  `<div><div class="game-unit_chars-header">Projectile Mass</div><div class="game-unit_chars-value">19 kg</div><div class="game-unit_chars-header">Muzzle Velocity</div><div class="game-unit_chars-value">905 m/s</div>` +
    `<button data-bs-content="${popover('<div><div class="form-text text-center">Cumulative jet</div><table class="w-100"><tr class="border-bottom"><th>0°</th><th>30°</th><th>60°</th></tr><tr><td>440&nbsp;mm</td><td>381&nbsp;mm</td><td>220&nbsp;mm</td></tr></table></div>')}"></button></div>`,
);
const atgm = popover(
  `<div><div class="game-unit_chars-header">Projectile Mass</div><div class="game-unit_chars-value">18.8 kg</div><div class="game-unit_chars-header">Maximum speed</div><div class="game-unit_chars-value">370 m/s</div>` +
    `<button data-bs-content="${popover('<div><div class="form-text text-center">Cumulative jet</div><table><tr><th>0°</th><th>30°</th><th>60°</th></tr><tr><td>750</td><td>650</td><td>375</td></tr></table></div>')}"></button></div>`,
);
const html = `
<div id="specification">
  <div class="block-header">Survivability and armour</div>
  ${line('Crew', '3 persons')}
  <div class="game-unit_chars-line"> <span class="game-unit_chars-header">Max speed</span> </div>
  ${sub('Forward', '<span class="show-char-rb">100</span><span class="show-char-ab text-success">111</span> km/h')}
  ${sub('Backward', '<span class="show-char-rb">17</span><span class="show-char-ab text-success">19</span> km/h')}
  ${line('Power-to-weight ratio', value('19.6', '37.5', 'hp/t'))}
  ${sub('Engine power', value('550', '1049', 'hp'))}
  ${sub('Weight', '<span>28</span> t')}
</div>
<div id="weapon">
  <div class="game-unit_weapon"><span class="game-unit_weapon-title">100 mm 2A70 cannon</span>
    ${line('Ammunition', '48 rounds')}
    ${line('Reload', '4 s')}
    ${line('Vertical guidance', '-6 / 60°')}
    <div class="game-unit_chars-line"> <span class="game-unit_chars-header">Turret Rotation Speed</span> <span class="game-unit_chars-info">basic crew → aces</span> </div>
    ${sub('Horizontal', `${value('21', '39.5', '')} → ${value('30', '56.5', '°/s')}`)}
    <div class="game-unit_belts">Available ammunition
      <table class="game-unit_belt-list"><thead><tr><th scope="col">10 m</th><th scope="col">1,000 m</th></tr></thead>
        <tbody><tr><td><span data-feature-popover="${heat}">3BK12M</span></td><td>HEATFS</td></tr>
        <tr><td><span data-feature-popover="${atgm}">9M117M1</span></td><td>ATGM (tandem)</td></tr></tbody></table>
    </div>
  </div>
</div>`;

test('a ground vehicle page gives the mobility and gun handling the ground specifications store', () => {
  const spec = parseGroundPage(html);
  assert.deepEqual(spec.forward_speed, { ab: 111, rb: 100, sb: 100, unit: 'km/h' });
  assert.deepEqual(spec.reverse_speed, { ab: 19, rb: 17, sb: 17, unit: 'km/h' });
  assert.deepEqual(spec.weight, { ab: { minimum: 28, maximum: 28 }, rb: { minimum: 28, maximum: 28 }, sb: { minimum: 28, maximum: 28 }, unit: 't' });
  assert.deepEqual(spec.engine_power.rb, { minimum: 549, maximum: 550 });
  assert.equal(spec.power_to_weight.unit, 'hp/t');
  assert.deepEqual(spec.reload, { basic: 4, aces: 4, unit: 's' });
  assert.deepEqual(spec.vertical_guidance, { minimum: -6, maximum: 60, unit: '°' });
  // Stock basic crew to upgraded aces.
  assert.deepEqual(spec.turret_horizontal, { ab: { minimum: 38.5, maximum: 56.5 }, rb: { minimum: 20, maximum: 30 }, sb: { minimum: 20, maximum: 30 }, unit: '°/s' });
  assert.equal(spec.main_gun.name, '100 mm 2A70 cannon');
  assert.equal(spec.main_gun.ammunition, 48);
});

test('the main gun shells come in the ground table format', () => {
  const gun = parseGroundAmmunition(html);
  assert.equal(gun.weapon, '100 mm 2A70 cannon');
  assert.deepEqual(gun.distances_m, [10, 1000]);
  const [shell, missile] = gun.ammunition;
  assert.deepEqual([shell.name, shell.type, shell.projectile_mass, shell.muzzle_velocity], ['3BK12M', 'HEATFS', '19 kg', '905 m/s']);
  // A cumulative jet does not fall off: the same values at every distance.
  assert.deepEqual(shell.penetration_profiles, [
    {
      mechanism: 'Cumulative jet',
      angles_deg: [0, 30, 60],
      penetration_mm: [10, 1000].map((distance_m) => ({ distance_m, by_angle: { 0: 440, 30: 381, 60: 220 } })),
    },
  ]);
  // A missile's speed is its muzzle velocity.
  assert.equal(missile.muzzle_velocity, '370 m/s');
  assert.ok(!missile.characteristics.some((c: { label: string }) => c.label === 'Maximum speed'));
});

test('gun handling is the main gun\u2019s when the page lists a missile first', () => {
  const missile = `<div class="game-unit_weapon"><span class="game-unit_weapon-title">9M113 anti-tank guided missile</span>${line('Reload', '13 → 10 s')}<div class="game-unit_belts"></div></div>`;
  const spec = parseGroundPage(html.replace('<div class="game-unit_weapon">', `${missile}<div class="game-unit_weapon">`), '100 mm 2A70 cannon');
  assert.equal(spec.main_gun.name, '100 mm 2A70 cannon');
  assert.deepEqual(spec.reload, { basic: 4, aces: 4, unit: 's' });
});
