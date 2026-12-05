import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyseSuspicion, inferTeams } from '../src/replays/suspicion';
import type { AimTrack } from '../src/replays/timeline-tracks';

// Deterministic pseudo-random numbers.
function random(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
}

/** A battle of 8 against 8 for 10 minutes: team 1 west, team 2 east, enemies drive north and south. */
function battle(cheater: number | undefined) {
  const rand = random(7);
  const aims: AimTrack[] = [];
  const position = (slot: number, t: number) => {
    const team = slot < 8 ? 1 : 2;
    return { x: team === 1 ? -800 : 800, z: (slot % 8) * 150 - 525 + Math.sin(t / 20000 + slot) * 200 };
  };
  for (let slot = 0; slot < 16; slot++) {
    const samples: number[] = [];
    let gun = slot < 8 ? 0 : Math.PI;
    let ammo = 40;
    for (let t = 0; t <= 600000; t += 500) {
      const me = position(slot, t);
      if (slot === cheater) {
        // Always on the nearest enemy, moving with it.
        const target = position(8 + ((Math.floor(t / 30000) + slot) % 8), t);
        gun = Math.atan2(target.z - me.z, target.x - me.x);
      } else gun += (rand() - 0.5) * 0.3;
      if (t % 15000 === 0 && t) ammo--;
      samples.push(t, me.x, me.z, gun, ammo);
    }
    aims.push({ slot, vehicle: 'us_m1a2_sep2_abrams', samples, ammo });
  }
  const players = new Map(Array.from({ length: 16 }, (_, slot) => [slot, { name: `p${slot}` }]));
  // A hit graph that links everyone across the two teams.
  const events = Array.from({ length: 8 }, (_, i) => ({ timeMs: 1000 * i, slot: i, kind: 'critical', targetSlot: 8 + i }));
  return { aims, players, events };
}

test('a gun that keeps following enemies stands out from the lobby', () => {
  const result = analyseSuspicion(battle(3));
  const cheater = result.find((p) => p.name === 'p3')!;
  assert.equal(result[0], cheater);
  assert.ok(cheater.score! >= 60, `score ${cheater.score}`);
  const onEnemy = cheater.indicators.find((i) => i.key === 'onEnemy')!;
  assert.ok(onEnemy.value > 80 && onEnemy.z! > 5);
  assert.ok(cheater.shots >= 30);
  for (const p of result.filter((p) => p !== cheater)) assert.ok((p.score ?? 0) < 30, `${p.name} ${p.score}`);
  assert.deepEqual([...new Set(result.map((p) => p.team))].sort(), [1, 2]);
});

test('no outlier, no high score; excluded vehicles are not scored', () => {
  const plain = analyseSuspicion(battle(undefined));
  assert.ok(plain.every((p) => (p.score ?? 0) < 30));
  const input = battle(3);
  const excluded = analyseSuspicion({ ...input, excluded: () => true });
  assert.ok(excluded.every((p) => p.score === undefined && p.aimSeconds === 0));
});

test('teams come from who hit whom, unconnected players from their starting side', () => {
  const events = [
    { timeMs: 1, slot: 1, kind: 'kill', targetSlot: 2 },
    { timeMs: 2, slot: 3, kind: 'critical', targetSlot: 2 },
    { timeMs: 3, slot: 4, kind: 'death' },
  ];
  const start = (slot: number) => ({ 1: { x: -1, z: 0 }, 2: { x: 1, z: 0 }, 3: { x: -1, z: 1 }, 4: { x: 1, z: 2 }, 5: { x: -2, z: 0 } })[slot];
  const team = inferTeams(events, [1, 2, 3, 4, 5], start);
  assert.equal(team.get(1), team.get(3));
  assert.notEqual(team.get(1), team.get(2));
  assert.equal(team.get(4), team.get(2));
  assert.equal(team.get(5), team.get(1));
});

test('the published result carries only the score, never the indicators behind it', async () => {
  const { publicSuspicion } = await import('../src/replays/replay-tracks');
  const shown = publicSuspicion(analyseSuspicion(battle(3)));
  for (const p of shown) assert.deepEqual(Object.keys(p).filter((k) => !['slot', 'name', 'team', 'score'].includes(k)), []);
  assert.ok(shown.find((p) => p.name === 'p3')!.score! >= 60);
  assert.ok(!JSON.stringify(shown).includes('炮'));
  // Administrators also get the named indicators.
  const admin = publicSuspicion(analyseSuspicion(battle(3)), true).find((p) => p.name === 'p3')!;
  assert.equal(admin.details!.indicators.length, 4);
  assert.equal(admin.details!.indicators[0].name, '炮口对敌时间');
  assert.ok(admin.details!.indicators.every((i) => i.help && i.unit && typeof i.value === 'number'));
});
