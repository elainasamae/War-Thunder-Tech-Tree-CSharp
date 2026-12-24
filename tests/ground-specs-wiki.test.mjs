import assert from 'node:assert/strict';
import test from 'node:test';
import { parseUnitPage } from '../tools/update-ground-specs-wiki.mjs';

const feature = (name, popover = '') =>
  `<button type="button" class="game-unit_feature"${popover}><div class="icon"><svg><path d="M0"/></svg></div><span>${name}</span></button>`;
const popover = (html) => ` data-feature-popover="${html.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}"`;
const thermal = popover(
  '<div>Thermal imager</div><div class="t"><div>Optics resolution</div><div>Gunner</div><div>Commander</div><div>Driver</div><div>500x300</div><div>800x600</div><div>—</div></div>',
);
// The structure of a wiki unit page (Leopard 2A6), trimmed to the parts the parser reads.
const page = `<div id="specification"><div class="block mb-3">
<div class="block-header">Survivability and armour</div><div class="block-content pb-3">
<div class="game-unit_features mb-2">${feature('Composite armour')}</div>
<div class="game-unit_chars"><div class="game-unit_chars-block">
<div class="game-unit_chars-line"><span class="game-unit_chars-header">Armour</span><span class="game-unit_chars-info">front / side / back</span></div>
<div class="game-unit_chars-subline"><span>Hull</span><span class="game-unit_chars-value"> 80 / 30 / 20&nbsp;mm </span></div>
<div class="game-unit_chars-subline"><span>Turret</span><span class="game-unit_chars-value"> 75 / 80 / 20&nbsp;mm </span></div></div>
<div class="game-unit_chars-block"><div class="game-unit_chars-line"><span class="game-unit_chars-header">Visibility</span><span class="game-unit_chars-value"> 87 % </span></div>
<div class="game-unit_chars-line"><span class="game-unit_chars-header">Crew</span><span class="game-unit_chars-value"> 4 persons </span></div></div></div>
<div class="form-text mt-3">Support systems</div><div class="game-unit_features">${feature('Smoke grenades')}${feature('Dual control')}</div>
</div></div>
<div class="block mb-3"><div class="block-header">Optics</div><div class="block-content pb-3">
<div class="game-unit_features mb-2">${feature('Laser rangefinder')}</div>
<div class="gunit_specs-table"><div class="gunit_specs-table_row" style="font-weight:500;"><div>Gunner</div><div>Commander</div><div>Driver</div></div>
<div class="form-text mb-1">Optics zoom</div><div class="gunit_specs-table_row"><div>4.0x–12.0x</div><div>2.0x–8.0x</div><div>—</div></div>
<div class="form-text mb-1">Optical device</div><div class="gunit_specs-table_row">
<div><button class="gunit_specs-table_btn underline-dotted"${thermal}>Thermal imager</button></div>
<div><button class="gunit_specs-table_btn underline-dotted"${thermal}>Thermal imager</button></div>
<div><button class="gunit_specs-table_btn underline-dotted">Night vision device</button></div>
</div></div></div></div>
<div id="weapon" class="block mb-3"><div class="block-header">Armaments</div>
<div class="game-unit_weapon"><span class="game-unit_weapon-title"><a href="/w">120 mm Rh120 L/55 cannon</a></span>
<div class="game-unit_features mt-1">${feature('Two-plane stabilizer')}</div>
<div class="game-unit_chars mt-2"><div class="game-unit_chars-block">
<div class="game-unit_chars-line"><span class="game-unit_chars-header">Ammunition</span><span class="game-unit_chars-value"> 42 rounds </span></div>
<div class="game-unit_chars-subline"><span>First-order</span><span class="game-unit_chars-value"> 15 rounds </span></div></div></div>
<div class="game-unit_belts mt-2"></div></div>
<div class="game-unit_weapon"><span class="game-unit_weapon-title">7.62 mm MG3A1 machine gun</span></div></div>`;

test('wiki unit pages give protection, optics per crew position and the main gun', () => {
  assert.deepEqual(parseUnitPage(page), {
    protection: {
      hull: '80 / 30 / 20',
      turret: '75 / 80 / 20',
      visibility: 87,
      crew: 4,
      features: ['Composite armour'],
      support: ['Smoke grenades', 'Dual control'],
    },
    optics: {
      features: ['Laser rangefinder'],
      zoom: { gunner: '4.0x–12.0x', commander: '2.0x–8.0x', driver: null },
      device: { gunner: 'Thermal imager', commander: 'Thermal imager', driver: 'Night vision device' },
      resolution: { gunner: '500x300', commander: '800x600', driver: null },
    },
    main_gun: { name: '120 mm Rh120 L/55 cannon', features: ['Two-plane stabilizer'], ammunition: 42, first_order: 15 },
  });
  assert.equal(parseUnitPage('<html>not a unit</html>'), null);
});

test('the main gun is found behind the missiles a page lists first', () => {
  const weapon = (title, value) => `<div class="game-unit_weapon"><span class="game-unit_weapon-title">${title}</span>
<div class="game-unit_chars-line"><span class="game-unit_chars-header">Ammunition</span><span class="game-unit_chars-value"> ${value} rounds </span></div><div class="game-unit_belts mt-2"></div></div>`;
  const unit = (...weapons) => `<div id="specification"></div><div id="weapon" class="block">${weapons.join('')}</div><div id="economy">${weapon('75 mm cannon of another section', 1)}</div>`;
  const missile = weapon('SS.11 anti-tank guided missile', 4), coaxial = weapon('7.5 mm MAC 31 machine gun', 3600);
  const carrier = unit(missile, weapon('100 mm ZPL04 cannon', 38), weapon('30 mm ZPL02 cannon', 500), coaxial);
  // The weapon the game calls the main gun, else the first gun, else (missile carriers) the first weapon.
  assert.equal(parseUnitPage(carrier, '30 mm ZPL02 cannon').main_gun.ammunition, 500);
  assert.equal(parseUnitPage(carrier, 'a name the page does not have').main_gun.ammunition, 38);
  assert.equal(parseUnitPage(carrier).main_gun.ammunition, 38);
  assert.equal(parseUnitPage(unit(missile, coaxial)).main_gun.name, 'SS.11 anti-tank guided missile');
  assert.equal(parseUnitPage('<div id="specification"></div>').main_gun, null);
});
