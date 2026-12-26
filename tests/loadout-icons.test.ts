import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error The update tools are plain JavaScript modules.
import { fillIcons, kindIcon } from '../tools/update-loadout-icons.mjs';

const GUI = 'https://static.encyclopedia.warthunder.com/gui_skin/';

test('a weapon without an icon gets the icon the same weapon has elsewhere, the same count first', () => {
  const data = {
    vehicles: {
      lightning: { weapons: [
        { name: '2 × Firestreak air-to-air missiles', icon_url: `${GUI}missile_air_to_air_group.png` },
        { name: '1 × Firestreak air-to-air missiles', icon_url: `${GUI}missile_air_to_air.png` },
      ] },
      javelin: { weapons: [
        { name: '2 × Firestreak air-to-air missiles', icon_url: null },
        { name: '4 × Firestreak air-to-air missiles', icon_url: null },
        { name: '4 × 30 mm ADEN cannon', icon_url: null },
        { name: '1 × Mystery pod', icon_url: null },
      ] },
    },
  };
  assert.deepEqual(fillIcons(data), { same: 2, kind: 1, none: 1 });
  const [pair, four, guns, unknown] = data.vehicles.javelin.weapons as { icon_url: string | null; icon_inferred?: string }[];
  assert.deepEqual([pair.icon_url, pair.icon_inferred], [`${GUI}missile_air_to_air_group.png`, 'same weapon']);
  assert.ok(four.icon_url?.startsWith(`${GUI}missile_air_to_air`));
  assert.deepEqual([guns.icon_url, guns.icon_inferred], [`${GUI}cannon_inner_x4.png`, 'weapon kind']);
  assert.equal(unknown.icon_url, null);
  // Inferred icons are never a source for other weapons, and a second run changes nothing.
  const before = JSON.stringify(data);
  fillIcons(data);
  assert.equal(JSON.stringify(data), before);
});

test('the kind of a weapon picks the game icon, bombs by weight', () => {
  assert.equal(kindIcon('4 × 50 kg Army Type 94 GPHE bomb'), 'bombs_small');
  assert.equal(kindIcon('2 × 250 kg Army Type 92 GPHE bomb'), 'bombs_middle');
  assert.equal(kindIcon('1 × 500 lb G.P. Mk.IV bomb'), 'bombs_middle');
  assert.equal(kindIcon('1 × 800 kg Navy Type 99 Number 80 AP bomb'), 'bombs_heavy_middle');
  assert.equal(kindIcon('1 × 12000 lb H.C Mk.I bomb'), 'bombs_heavy');
  assert.equal(kindIcon('1 × Type 91 Model 3 torpedo (850 kg)'), 'air_torpedo');
  assert.equal(kindIcon('16 × S-5M rockets'), 'nar_ap_large');
  assert.equal(kindIcon('2 × RB 55B Heli TOW missiles'), 'atgm_type2_x2');
  assert.equal(kindIcon('2 × 7.62 mm Browning machine gun'), 'machine_gun');
  assert.equal(kindIcon('1 × 50 kg Type 61C'), 'bombs_small');
});
