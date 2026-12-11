import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
// @ts-expect-error The offline importer is a JavaScript build tool.
import { releaseLimitsForWeapon } from '../tools/loadout-release-limits.mjs';
import { releaseMachBySlot, releaseSpeedLabel, releaseSpeedDetails } from '../src/tree/releaseLimits';
import type { JsonObject } from '../src/tree/types';

const weapon = (slots = [2]) => ({ icon_url: '/weapon-icons/cache/0123456789abcdef-bomb.png', available_slots: slots });
const preset = (mach?: number) => ({ name: 'bomb', iconType: 'bomb', Weapon: { blk: 'bomb.blk', trigger: 'bombs', ...(mach == null ? {} : { machLimit: mach }) } });
const model = (presets: unknown[]) => ({ WeaponSlots: { WeaponSlot: { index: 2, order: 7, WeaponPreset: presets } } });

test('release speed details merge identical limits and retain differing or unknown hardpoints in one value', () => {
  const data: JsonObject = { available_slots: [2, 12], release_limit_by_slot: { 2: { mach: 1.4 }, 12: { mach: 1.4 } } };
  assert.equal(releaseSpeedDetails(data), 'Mach 1.4');
  assert.equal(releaseSpeedDetails({ ...data, release_limit_by_slot: { 2: { mach: 1.4 }, 12: { mach: 1.1 } } }), 'Mach 1.4（挂点 2）；Mach 1.1（挂点 12）');
  assert.equal(releaseSpeedDetails({ ...data, release_limit_by_slot: { 2: { mach: 1.4 } } }), 'Mach 1.4');
  assert.equal(releaseSpeedDetails(data, 12), 'Mach 1.4');
  assert.equal(releaseSpeedDetails({}), '—');
});

test('one uniform known release speed applies to every compatible hardpoint without changing raw data', () => {
  const data: JsonObject = { available_slots: [3, 5, 9, 11], release_limit_by_slot: { 3: { mach: 1.01 }, 5: { mach: 1.01 } } };
  assert.equal(releaseSpeedLabel(data), 'Mach 1.01');
  assert.equal(releaseSpeedDetails(data), 'Mach 1.01');
  for (const slot of [3, 5, 9, 11]) {
    assert.equal(releaseSpeedLabel(data, slot), 'Mach 1.01');
    assert.equal(releaseSpeedDetails(data, slot), 'Mach 1.01');
  }
  assert.deepEqual(releaseMachBySlot(data), { 3: 1.01, 5: 1.01 });
});

test('release restrictions use the exact hardpoint index, including cached icons and singleton blocks', () => {
  const expected = { 2: { mach: 1.01, presets: ['bomb'] } };
  assert.deepEqual(releaseLimitsForWeapon(model([preset(1.01)]), weapon([2, 7])), expected);
  assert.deepEqual(releaseLimitsForWeapon({ WeaponSlots: { WeaponSlot: { index: 2, WeaponPreset: preset(1.01) } } }, weapon()), expected);
});

test('shared icons cannot assign a speed restriction from a different or ambiguous preset', () => {
  for (const presets of [[preset(1.01), preset(1.1)], [preset(1.01), preset()], [preset(0)], [preset(-1)], [preset(NaN)]]) {
    assert.deepEqual(releaseLimitsForWeapon(model(presets), weapon()), {});
  }
  assert.deepEqual(releaseLimitsForWeapon(model([{ ...preset(1.01), iconType: 'other' }]), weapon()), {});
});

test('combined fuel tanks are excluded, but every actual armament must have an explicit matching limit', () => {
  const bombs = [{ blk: 'tank.blk', trigger: 'fuel tanks' }, preset(1.1).Weapon, preset(1.1).Weapon];
  const data = model([{ ...preset(), Weapon: bombs }]);
  assert.equal(releaseLimitsForWeapon(data, weapon())[2].mach, 1.1);
  bombs.push(preset().Weapon);
  assert.deepEqual(releaseLimitsForWeapon(data, weapon()), {});
});

test('ejection, projectile and guidance speeds never become aircraft release limits', () => {
  const otherSpeeds = { ...preset(), Weapon: { blk: 'bomb.blk', trigger: 'bombs', dropSpeed: 10, startSpeed: 300, afterLaunchSpeedUp: 500 } };
  assert.deepEqual(releaseLimitsForWeapon(model([otherSpeeds]), weapon()), {});
});

test('verified per-slot speeds remain separate and unknown slots remain unknown', () => {
  const data: JsonObject = { available_slots: [2, 7], release_limit_by_slot: { 2: { mach: 1.01 }, 7: { mach: 1.1 } } };
  assert.equal(releaseSpeedLabel(data), '按挂点查看');
  assert.equal(releaseSpeedLabel(data, 2), 'Mach 1.01');
  assert.equal(releaseSpeedLabel(data, 12), '—');
  assert.equal(releaseSpeedLabel({ ...data, available_slots: [2, 7, 12] }), '按挂点查看');
  assert.deepEqual(releaseMachBySlot({ release_limit_by_slot: { 2: { mach: -1 }, 7: { mach: '1.1' }, 12: { mach: 1.1 } } }), { 12: 1.1 });
  assert.equal(releaseSpeedLabel({}), '—');
});

test('F-15E data reproduces GBU-62 and GBU-39 limits without changing weapons or slots', () => {
  const loadout = JSON.parse(readFileSync('Data/aircraft-loadouts.json', 'utf8')).vehicles.f_15e;
  const index = JSON.parse(readFileSync('Data/datamine/vehicles/index.json', 'utf8'));
  const source = index.entries.find((entry: { id: string }) => entry.id === 'f_15e');
  const raw = JSON.parse(readFileSync(`Data${source.detailUrl}`, 'utf8'));
  assert.equal(loadout.weapons.length, 63);
  assert.equal(loadout.slot_count, 13);
  for (const [name, slots, speed] of [
    ['GBU-62 JDAM-ER guided bomb', [2, 7, 12], 1.01],
    ['4 × GBU-39/B (SDB I) guided bomb', [7], 1.1],
    ['8 × GBU-39/B (SDB I) guided bomb', [5, 9], 1.1],
  ] as const) {
    const entry = loadout.weapons.find((item: { name: string }) => item.name === name);
    assert.ok(entry, name);
    assert.deepEqual(entry.available_slots, slots);
    assert.deepEqual(entry.release_limit_by_slot, releaseLimitsForWeapon(raw, entry));
    assert.equal(releaseSpeedLabel(entry), `Mach ${speed}`);
  }
  assert.equal(loadout.weapons.find((item: { name: string }) => item.name.includes('AIM-9L')).release_limit_by_slot, undefined);
});
