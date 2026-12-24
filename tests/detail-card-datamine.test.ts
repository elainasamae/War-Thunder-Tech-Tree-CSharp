// The tech tree's detail card from the game files: the stat-card formulas of the ammunition tab (the same
// as the shot simulator's), missile guidance, modification costs and layout, the specifications of
// vehicles without a wiki page, and that every released tree vehicle has every tab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
// @ts-expect-error The update tools are plain JavaScript modules.
import { deMarre, guidanceText, kineticAtAngle, lanzOdermatt, massText, speedAt } from '../tools/update-ground-ammunition.mjs';
// @ts-expect-error The update tools are plain JavaScript modules.
import { costs, iconUrl, layout } from '../tools/update-modifications.mjs';
// @ts-expect-error The update tools are plain JavaScript modules.
import { gearSpeed, zoomText } from '../tools/update-missing-specifications.mjs';
import {
  deMarre as gameDeMarre,
  lanzOdermatt as gameLanzOdermatt,
  speedAt as gameSpeedAt,
  statCardAngle,
  type DamageModel,
  type GameBullet,
} from '../src/shot/game';

const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const damage: DamageModel = json('Data/shot/damage-model.json');
// The stat card's tables as update-ground-ammunition.mjs reads them from the same game files.
const tables = {
  slope: damage.slope,
  explosiveMass: damage.k.explosiveMass,
  armorResistance: damage.k.armorResistance,
  explosives: Object.fromEntries(Object.entries(damage.explosive.types).map(([name, [strength]]) => [name, strength])),
  splashPenetration: damage.explosive.splash.pen,
};
const close = (a: number, b: number, label: string) => assert.ok(Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * 1e-9), `${label}: ${a} vs ${b}`);

test('the ammunition tab computes penetration exactly as the shot simulator does', () => {
  const bullets: Record<string, GameBullet> = json('Data/shot/attackers.json').bullets;
  let checked = 0;
  for (const [key, g] of Object.entries(bullets)) {
    const b = { m: g.m, c: g.c, v: g.v, dc: g.dc, bc: g.bc, cx: g.cx, dm: g.dm, lo: g.lo, de: g.de, ex: g.ex, slope: g.pr[1] };
    close(speedAt(b, 2000), gameSpeedAt(g, 2000), `${key} speed`);
    if (g.lo) close(lanzOdermatt(b, 1500), gameLanzOdermatt(g, 1500), `${key} Lanz-Odermatt`);
    if (g.de) close(deMarre(b, 900, tables), gameDeMarre(g, 900, damage), `${key} de Marre`);
    if (!g.cu && !g.hesh) close(kineticAtAngle(tables, b, 300, 60), statCardAngle(damage, g, 300, 60), `${key} 60°`);
    checked++;
  }
  assert.ok(checked > 500);
});

test('angled penetration is the root of T · slope(T) = power, also on the steep APBC preset', () => {
  // BR-471B (122 mm APHEBC, 205 mm): the in-game card shows 173 mm at 30° and 86 mm at 60°; plain
  // iteration of the equation oscillates there and stopped at 158 mm.
  const shell = { c: 122, slope: 'apbc' };
  assert.equal(Math.round(kineticAtAngle(tables, shell, 205, 30)), 173);
  assert.ok(Math.abs(kineticAtAngle(tables, shell, 205, 60) - 86) <= 1);
  assert.equal(kineticAtAngle(tables, shell, 205, 0), 205);
});

test('missile guidance reads as the game lists it', () => {
  assert.equal(guidanceText({ guidanceType: 'saclos', guidance: { beamRider: {} } }), 'Beam riding');
  assert.equal(guidanceText({ guidanceType: 'saclos', guidance: {} }), 'Semi-Automatic (SACLOS)');
  // Early wire-guided missiles: steered by hand, or kept on the sight line.
  assert.equal(guidanceText({ operated: true, autoAiming: false }), 'Manual (MCLOS)');
  assert.equal(guidanceText({ operated: true, autoAiming: true }), 'Semi-Automatic (SACLOS)');
  assert.equal(guidanceText({ guidanceType: 'optical', guidance: { inertialGuidance: { datalink: true } } }), 'IR+IOG+DL');
  assert.equal(guidanceText({ guidanceType: 'radar', guidance: { radarSeeker: { active: true }, inertialGuidance: { datalink: true } } }), 'ARH+IOG+DL');
  assert.deepEqual([massText(0.36), massText(13.5), massText(0.0005), massText(1.07)], ['360 g', '13.5 kg', '0.5 g', '1.1 kg']);
});

test('modification costs and layout follow the game files', () => {
  assert.deepEqual(costs({ tier: 1, reqExp: 4800, value: 24000, openCostGold: 330 }), {
    research_display: '4,800', research_rp: 4800, purchase_display: '24,000', purchase_sl: 24000, ge_display: 'or 330', ge_cost: 330,
  });
  // Premium vehicles: nothing to research or buy.
  assert.equal(costs({ tier: 1, value: 0, costGold: 0 }).research_rp, null);
  assert.equal(costs({ tier: 1, value: 0, costGold: 0 }).purchase_sl, null);
  assert.equal(iconUrl('!#ui/gameuiskin#new_tank_engine.avif'), 'https://static.encyclopedia.warthunder.com/gui_skin/new_tank_engine.png');
  const [firepower] = layout([
    { mod_id: 'a', tier: 1, category: 'Firepower' },
    { mod_id: 'c', tier: 2, category: 'Firepower' },
    { mod_id: 'b', tier: 2, category: 'Firepower', requires: 'a' },
  ], 'ground');
  const at = (id: string) => firepower.mods.find((m: { mod_id: string }) => m.mod_id === id)!.column;
  // b sits under the a it needs; c takes the next place of its tier.
  assert.deepEqual([at('a'), at('b'), at('c')], [1, 1, 2]);
});

test('specifications the game files state: sight zoom and gearbox top speed', () => {
  assert.equal(zoomText(18.5), '4.0x');
  assert.equal(zoomText(6.14), '12.0x');
  // Leopard 2A6: 2600 rpm, final drive 4.47, top gear 1.003, sprocket 0.312 m → 68 km/h on the card.
  assert.equal(Math.round(gearSpeed({ engine: { maxRPM: 2600 }, mechanics: { mainGearRatio: 4.47, driveGearRadius: 0.312 } }, 1.003)!), 68);
});

test('every released tree vehicle has every tab of the detail card', () => {
  const ammunition = json('Data/vehicle-ammunition.json').vehicles;
  const specifications = json('Data/vehicle-specifications.json').vehicles;
  const loadouts = json('Data/aircraft-loadouts.json').vehicles;
  const missing: string[] = [];
  let released = 0;
  for (const file of readdirSync('Data').filter((name) => /^[a-z]+-(ground|aviation|helicopter|ship|boat)\.json$/.test(name))) {
    const type = file.replace('.json', '').split('-')[1];
    const mods = json(`Data/${file.replace('.json', '-mods.json')}`).vehicles;
    for (const vehicle of json(`Data/${file}`).vehicles) {
      // Vehicles of a coming update are not in the live game yet.
      if (vehicle.in_development) continue;
      released++;
      const id = vehicle.unit_id;
      if (!specifications[id]) missing.push(`${id}: specifications`);
      if (id === 'ju_88g_1_mistel' && !mods[id]?.categories?.length) {
        // 2.63 lists the unmanned lower Mistel separately from its carrier.
        assert.equal(loadouts[id].slot_count, 0);
        assert.deepEqual(loadouts[id].weapons, []);
        assert.ok(mods.fw_190a_8_mistel.categories.length);
      } else if (!mods[id]?.categories?.length && !(vehicle.group_id && mods[vehicle.group_id])) missing.push(`${id}: modifications`);
      if (type === 'aviation' || type === 'helicopter') {
        if (!loadouts[id]) missing.push(`${id}: loadouts`);
      } else if (!ammunition[id] || (type === 'ground' && !ammunition[id].weapons?.length && !ammunition[id].no_weapons)) missing.push(`${id}: ammunition`);
    }
  }
  assert.ok(released > 3000);
  assert.deepEqual(missing, []);
  // The example the user gave: the FK-2000 lists its missiles next to its cannons.
  const fk2000 = ammunition.cn_fk_2000;
  assert.deepEqual(fk2000.weapons.map((w: { role: string }) => w.role), ['main', 'special']);
  const missile = fk2000.ammunition.find((round: { weapon_index: number }) => round.weapon_index === 1);
  assert.equal(missile.type, 'SAM');
  assert.ok(missile.characteristics.some((c: { label: string }) => c.label === 'Guidance'));
});
