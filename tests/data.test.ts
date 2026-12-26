import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildLayout, CARD_HEIGHT, CARD_WIDTH } from '../src/tree/layout';
import { canResearch, planResearch, unlockRequirement } from '../src/tree/planner';
import { availableModes, normalizeMode, performanceMode } from '../src/tree/modes';
import { planModifications, type PlanMod, type TierRequirements } from '../src/tree/modPlanner';
import type { CountriesIndex, TreeData } from '../src/tree/types';
import { readdirSync } from 'node:fs';

function read<T>(file: string): T {
  return JSON.parse(readFileSync(new URL(`../Data/${file}`, import.meta.url), 'utf8'));
}
const countries = read<CountriesIndex>('countries.json').countries;
const trees = countries.flatMap((country) =>
  (['ground', 'aviation', 'helicopter'] as const).map((type) =>
    read<TreeData>(`${country.code}-${type}.json`),
  ),
);

// The trees gain the game's new vehicles (tools/update-tech-trees.mjs) and never lose one.
test('all 30 trees retain at least their 2,660 vehicles, unique IDs and all mode ratings', () => {
  assert.equal(countries.length, 10);
  assert.equal(trees.length, 30);
  assert.ok(trees.reduce((sum, tree) => sum + tree.vehicles.length, 0) >= 2660);
  for (const tree of trees) {
    assert.equal(new Set(tree.vehicles.map((v) => v.unit_id)).size, tree.vehicles.length);
    for (const vehicle of tree.vehicles) {
      for (const mode of ['ab', 'rb', 'sb'] as const)
        assert.ok(vehicle[`battle_rating_${mode}`] && vehicle[`battle_rating_${mode}`] !== '—');
    }
  }
});

test('tree slots never overlap and retain all folder members at narrow and wide widths', () => {
  for (const tree of trees) {
    for (const width of [0, 2200]) {
      const layout = buildLayout(tree, width);
      assert.ok(layout.cards.length > 0);
      assert.equal(layout.cards.flatMap((card) => card.members).length, tree.vehicles.length);
      for (const [index, card] of layout.cards.entries()) {
        assert.ok(
          card.x >= 0 &&
            card.x + CARD_WIDTH <= layout.width &&
            card.y + CARD_HEIGHT <= layout.height,
        );
        for (const other of layout.cards.slice(index + 1)) {
          const overlaps =
            card.x < other.x + CARD_WIDTH &&
            other.x < card.x + CARD_WIDTH &&
            card.y < other.y + CARD_HEIGHT &&
            other.y < card.y + CARD_HEIGHT;
          assert.ok(
            !overlaps,
            `${tree.country_code}-${tree.vehicle_type}: ${card.vehicle.unit_id} overlaps ${other.vehicle.unit_id}`,
          );
        }
      }
    }
  }
});

test('a folder on the way is passed by a vehicle that can still be researched', () => {
  const vehicle = (unit_id: string, rank_number: number, rest: object) => ({ unit_id, vehicle: unit_id, rank_number, tree_order: 1, tree_section: 'researchable', research_rp: 100, purchase_sl: 5, ...rest });
  const tree = { country_code: 'x', vehicle_type: 'helicopter', unlock_requirements: { 1: 1 }, vehicles: [
    vehicle('hidden', 1, { group_id: 'folder', research_rp: 0, purchase_sl: null }), vehicle('open', 1, { group_id: 'folder', research_rp: 900 }),
    vehicle('goal', 2, { requirement_id: 'folder' })] } as unknown as Parameters<typeof planResearch>[0];
  assert.deepEqual(planResearch(tree, tree.vehicles[2]).vehicles.map((v) => v.unit_id), ['open', 'goal']);
  assert.deepEqual(planResearch(tree, tree.vehicles[2], ['hidden']).vehicles.map((v) => v.unit_id), ['hidden', 'goal'], 'an owner keeps it');
});

test('every researchable target produces a closed route with valid tier unlocks and totals', () => {
  for (const tree of trees) {
    for (const target of tree.vehicles.filter(canResearch)) {
      const route = planResearch(tree, target);
      const ids = new Set(route.vehicles.map((v) => v.unit_id));
      assert.ok(ids.has(target.unit_id));
      assert.equal(ids.size, route.vehicles.length);
      for (const vehicle of route.vehicles) {
        if (vehicle.requirement_id) {
          const prerequisite = tree.vehicles.find((v) => v.unit_id === vehicle.requirement_id);
          const group = tree.vehicles.filter((v) => v.group_id === vehicle.requirement_id);
          if (prerequisite) assert.ok(ids.has(prerequisite.unit_id));
          else if (group.length) assert.ok(group.some((v) => ids.has(v.unit_id)));
        }
      }
      for (const rank of [...new Set(tree.vehicles.map((v) => v.rank_number))].filter(
        (rank) => rank < target.rank_number,
      )) {
        const available = tree.vehicles.filter(
          (v) => v.rank_number === rank && canResearch(v),
        ).length;
        assert.ok(
          route.vehicles.filter((v) => v.rank_number === rank && canResearch(v))
            .length >= Math.min(available, unlockRequirement(tree.vehicle_type, rank, tree.unlock_requirements)),
          `${target.unit_id}: rank ${rank}`,
        );
      }
      assert.equal(
        route.totalRp,
        route.vehicles.reduce((sum, v) => sum + (v.research_rp ?? 0), 0),
      );
      assert.equal(
        route.totalSl,
        route.vehicles.reduce((sum, v) => sum + (v.purchase_sl ?? 0), 0),
      );
    }
  }
});

test('cyclic prerequisites terminate without duplicating vehicles', () => {
  const original = trees[0];
  const a = { ...original.vehicles[0], requirement_id: original.vehicles[1].unit_id };
  const b = { ...original.vehicles[1], requirement_id: a.unit_id };
  const route = planResearch({ ...original, vehicles: [a, b] }, a);
  assert.equal(route.vehicles.length, 2);
});

test('all aircraft have ground battle ratings, available only for aviation', () => {
  const ratings = read<{
    vehicles: Record<string, { battle_rating_trb: string; battle_rating_tsb: string }>;
  }>('aircraft-ground-battle-ratings.json');
  const aircraft = trees
    .filter((tree) => tree.vehicle_type === 'aviation')
    .flatMap((tree) => tree.vehicles);
  assert.equal(Object.keys(ratings.vehicles).length, aircraft.length);
  for (const vehicle of aircraft) {
    for (const mode of ['trb', 'tsb'] as const) {
      assert.match(ratings.vehicles[vehicle.unit_id][`battle_rating_${mode}`], /^\d+\.[037]$/);
    }
  }
  assert.equal(ratings.vehicles['p-26a_34_m2'].battle_rating_trb, '1.0');
  // From the game files (wpcost.blkx), which moved it up from the wiki's 12.7.
  assert.equal(ratings.vehicles['f_16c_block_50'].battle_rating_trb, '13.7');
  assert.deepEqual(
    availableModes('aviation').map((mode) => mode.code),
    ['ab', 'rb', 'trb', 'sb', 'tsb'],
  );
  for (const type of ['ground', 'helicopter'] as const) {
    assert.deepEqual(
      availableModes(type).map((mode) => mode.code),
      ['ab', 'rb', 'sb'],
    );
    assert.equal(normalizeMode('trb', type), 'rb');
    assert.equal(normalizeMode('tsb', type), 'sb');
  }
  assert.equal(performanceMode('trb'), 'rb');
  assert.equal(performanceMode('tsb'), 'sb');
});

test('modification dependencies use real per-vehicle IDs and preserve the Su-30 missile chain', () => {
  const data = read<{ vehicle_count: number; vehicles: Record<string, Record<string, string[]>> }>(
    'modification-dependencies.json',
  );
  assert.equal(data.vehicle_count, Object.keys(data.vehicles).length);
  let edgeCount = 0;
  for (const file of readdirSync(new URL('../Data/', import.meta.url)).filter((file) =>
    file.endsWith('-mods.json'),
  )) {
    const index = read<{
      vehicles: Record<string, { categories: { mods: { mod_id: string }[] }[] }>;
    }>(file);
    for (const [id, vehicle] of Object.entries(index.vehicles)) {
      const ids = new Set(
        vehicle.categories.flatMap((category) => category.mods.map((mod) => mod.mod_id)),
      );
      if (!ids.size) continue;
      const dependencies = data.vehicles[id];
      assert.ok(dependencies, `Missing dependency list: ${id}`);
      for (const [target, prerequisites] of Object.entries(dependencies)) {
        assert.ok(ids.has(target));
        for (const prerequisite of prerequisites) {
          assert.ok(ids.has(prerequisite));
          assert.notEqual(prerequisite, target);
          edgeCount++;
        }
      }
    }
  }
  assert.ok(edgeCount > 5000);
  const chain = data.vehicles.su_30sm2;
  assert.deepEqual(chain.su_r_74m, ['mig_29_r_27et']);
  assert.deepEqual(chain.mig_29_r_27er, ['su_r_74m']);
  assert.deepEqual(chain.su_r_77_1, ['mig_29_r_27er']);
  assert.deepEqual(chain.su_r_74m2, ['su_r_77_1']);
  assert.equal(chain.structure_str, undefined);
  assert.equal(chain.su_x29td_x59m, undefined);
});

test('every modification target satisfies previous-tier counts and direct prerequisites', () => {
  const gates = read<{ vehicles: Record<string, { required_to_unlock_next: TierRequirements }> }>(
    'modification-tier-requirements.json',
  );
  const deps = read<{ vehicles: Record<string, Record<string, string[]>> }>(
    'modification-dependencies.json',
  );
  for (const file of readdirSync(new URL('../Data/', import.meta.url)).filter((file) =>
    file.endsWith('-mods.json'),
  )) {
    const index = read<{
      vehicles: Record<
        string,
        { categories: { mods: { mod_id: string; tier: number; research_rp: number }[] }[] }
      >;
    }>(file);
    for (const [id, vehicle] of Object.entries(index.vehicles)) {
      const mods: PlanMod[] = vehicle.categories.flatMap((category) =>
        category.mods.map((mod) => ({
          id: mod.mod_id,
          tier: mod.tier,
          researchRp: mod.research_rp ?? 0,
          prerequisites: deps.vehicles[id]?.[mod.mod_id] ?? [],
        })),
      );
      if (!mods.length) continue;
      assert.ok(gates.vehicles[id], `Missing tier requirements: ${id}`);
      const requirements = gates.vehicles[id].required_to_unlock_next;
      for (const target of mods) {
        const plan = planModifications(mods, new Set([target.id]), requirements);
        assert.ok(plan.selected.has(target.id));
        for (const selected of mods.filter((mod) => plan.selected.has(mod.id))) {
          assert.ok(
            plan.tiers[selected.tier - 1].unlocked,
            `${id}: tier ${selected.tier} locked for ${selected.id}`,
          );
          for (const prerequisite of selected.prerequisites)
            assert.ok(plan.selected.has(prerequisite));
        }
      }
    }
  }
  assert.deepEqual(gates.vehicles.su_30sm2.required_to_unlock_next, { 1: 1, 2: 3, 3: 3, 4: 3 });
});

test('modification plan uses each previous tier, preserves explicit choices and removes automatic extras with targets', () => {
  const mods: PlanMod[] = [
    { id: 'a', tier: 1, researchRp: 100, prerequisites: [] },
    { id: 'b', tier: 1, researchRp: 1000, prerequisites: [] },
    { id: 'c', tier: 2, researchRp: 200, prerequisites: ['a'] },
    { id: 'd', tier: 2, researchRp: 500, prerequisites: [] },
    { id: 'e', tier: 3, researchRp: 300, prerequisites: ['c'] },
  ];
  const requirements = { 1: 2, 2: 2 };
  const plan = planModifications(mods, new Set(['e']), requirements);
  assert.deepEqual([...plan.selected].sort(), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(plan.extraCount, 4);
  assert.equal(plan.tiers[2].unlocked, true);
  const empty = planModifications(mods, new Set(), requirements);
  assert.equal(empty.selected.size, 0);
  assert.equal(empty.tiers[1].unlocked, false);
  const chosen = planModifications(mods, new Set(['b', 'c']), { 1: 1 });
  assert.ok(chosen.selected.has('b'));
  assert.ok(chosen.selected.has('a'));
  assert.equal(chosen.extraCount, 1);
});

// Fleets: the bluewater (ship) and coastal (boat) trees of the nations countries.json lists them for.
const navalTrees = countries.flatMap((country) =>
  (['ship', 'boat'] as const)
    .filter((type) => country.types && type in country.types)
    .map((type) => read<TreeData>(`${country.code}-${type}.json`)),
);

test('naval trees cover the seven fleet nations with ratings, research costs and Chinese names', () => {
  const names = read<{ vehicles: Record<string, string> }>('vehicle-names-zh.json').vehicles;
  assert.equal(navalTrees.length, 14);
  assert.deepEqual([...new Set(navalTrees.map((tree) => tree.country_code))].sort(), [
    'britain',
    'france',
    'germany',
    'italy',
    'japan',
    'usa',
    'ussr',
  ]);
  const count = (type: string) =>
    navalTrees.filter((t) => t.vehicle_type === type).reduce((s, t) => s + t.vehicles.length, 0);
  assert.equal(count('ship'), 350);
  assert.equal(count('boat'), 251);
  const all = navalTrees.flatMap((tree) => tree.vehicles);
  assert.equal(new Set(all.map((v) => v.unit_id)).size, all.length);
  for (const tree of navalTrees) {
    assert.ok(Object.keys(tree.unlock_requirements ?? {}).length >= 4, tree.country_code);
    for (const vehicle of tree.vehicles) {
      assert.match(vehicle.battle_rating_ab ?? '', /^\d+\.[037]$/);
      assert.match(vehicle.battle_rating_rb ?? '', /^\d+\.[037]$/);
      assert.equal(vehicle.battle_rating_sb, null);
      if (vehicle.tree_section === 'researchable' && !vehicle.premium_kind)
        assert.ok(vehicle.research_rp != null && vehicle.research_display, vehicle.unit_id);
      assert.ok(names[vehicle.unit_id], `${vehicle.unit_id} has a Chinese name`);
    }
  }
  const find = (id: string) => all.find((v) => v.unit_id === id)!;
  assert.equal(find('jp_battleship_yamato').research_rp, 400000);
  assert.equal(names.jp_battleship_yamato, '大和');
  assert.equal(names.germ_battleship_bismarck, '俾斯麦');
  assert.equal(find('us_battleship_iowa_class_iowa').battle_rating_rb, '8.7');
  assert.equal(find('us_battleship_iowa_class_iowa').role, 'Battleship');
});

test('naval trees lay out without overlaps, plan with the game rank rules and offer AB/RB only', () => {
  for (const tree of navalTrees) {
    const layout = buildLayout(tree, 2200);
    assert.equal(layout.cards.flatMap((card) => card.members).length, tree.vehicles.length);
    for (const [index, card] of layout.cards.entries())
      for (const other of layout.cards.slice(index + 1))
        assert.ok(
          !(
            card.x < other.x + CARD_WIDTH &&
            other.x < card.x + CARD_WIDTH &&
            card.y < other.y + CARD_HEIGHT &&
            other.y < card.y + CARD_HEIGHT
          ),
          `${tree.country_code}-${tree.vehicle_type}: ${card.vehicle.unit_id} overlaps ${other.vehicle.unit_id}`,
        );
  }
  const usa = navalTrees.find((t) => t.country_code === 'usa' && t.vehicle_type === 'ship')!;
  // USA bluewater fleet: 3 ships of rank I open rank II (char.vromfs.bin_u/config/rank.blkx).
  assert.equal(unlockRequirement('ship', 1, usa.unlock_requirements), 3);
  assert.equal(unlockRequirement('ground', 1), 6);
  const iowa = usa.vehicles.find((v) => v.unit_id === 'us_battleship_iowa_class_iowa')!;
  const route = planResearch(usa, iowa);
  assert.equal(route.vehicles.at(-1)?.unit_id, iowa.unit_id);
  for (const rank of [1, 2, 3, 4, 5, 6])
    assert.ok(
      route.vehicles.filter((v) => v.rank_number === rank && canResearch(v))
        .length >= usa.unlock_requirements![rank],
      `rank ${rank}`,
    );
  for (const type of ['ship', 'boat'] as const) {
    assert.deepEqual(
      availableModes(type).map((mode) => mode.code),
      ['ab', 'rb'],
    );
    assert.equal(normalizeMode('sb', type), 'rb');
    assert.equal(normalizeMode('trb', type), 'rb');
    assert.equal(normalizeMode('ab', type), 'ab');
  }
});

test('quick research keeps the vehicles already chosen and counts them toward rank unlocks', () => {
  const tree = trees.find((t) => t.country_code === 'usa' && t.vehicle_type === 'ground')!;
  const researchable = tree.vehicles.filter((v) => v.tree_section === 'researchable');
  const target = researchable.filter((v) => v.rank_number === 3).sort((a, b) => a.tree_order - b.tree_order)[0];
  // Rank I vehicles the user already picked, off the target's own line.
  const chosen = researchable.filter((v) => v.rank_number === 1).slice(-6).map((v) => v.unit_id);
  const fresh = planResearch(tree, target);
  const kept = planResearch(tree, target, chosen);
  const ids = new Set(kept.vehicles.map((v) => v.unit_id));
  for (const id of chosen) assert.ok(ids.has(id), `${id} stays chosen`);
  assert.ok(ids.has(target.unit_id));
  assert.equal(kept.addedCount, kept.vehicles.length - chosen.length);
  // The chosen vehicles count toward rank unlocks, so the plan needs no more unlock-only extras than before.
  assert.ok(kept.extraCount <= fresh.extraCount);
});

test('a premium vehicle the user owns counts toward opening the next rank', () => {
  const tree = trees.find((t) => t.country_code === 'france' && t.vehicle_type === 'aviation')!;
  const byId = new Map(tree.vehicles.map((v) => [v.unit_id, v]));
  const target = byId.get('rafale_c_f3')!;
  const researched = (plan: ReturnType<typeof planResearch>, rank: number) =>
    plan.vehicles.filter((v) => v.rank_number === rank && v.tree_section === 'researchable').length;
  const fresh = planResearch(tree, target);
  // With the Mirage F1C-200 (premium, rank VII) four researched rank VII jets open rank VIII.
  const owned = planResearch(tree, target, ['mirage_f1c_200']);
  assert.equal(researched(fresh, 7), 5);
  assert.equal(researched(owned, 7), 4);
  assert.ok(owned.vehicles.some((v) => v.unit_id === 'mirage_f1c_200'));
  assert.ok(owned.totalRp < fresh.totalRp);
});

test('quick research plans several targets together and needs no more than planning them one after another', () => {
  for (const tree of trees) {
    const researchable = tree.vehicles.filter((v) => v.tree_section === 'researchable');
    const top = Math.max(...researchable.map((v) => v.rank_number));
    // The first and last vehicle of the top rank: usually on different lines.
    const tops = researchable.filter((v) => v.rank_number === top).sort((a, b) => a.tree_order - b.tree_order);
    if (tops.length < 2) continue;
    const [a, b] = [tops[0], tops[tops.length - 1]];
    const together = planResearch(tree, [a, b]);
    const ids = new Set(together.vehicles.map((v) => v.unit_id));
    assert.ok(ids.has(a.unit_id) && ids.has(b.unit_id), `${tree.country_code}-${tree.vehicle_type}`);
    // Every rank below the top is still unlocked.
    for (let rank = 1; rank < top; rank++) {
      const available = researchable.filter((v) => v.rank_number === rank).length;
      if (!available) continue;
      const need = Math.min(unlockRequirement(tree.vehicle_type, rank, tree.unlock_requirements), available);
      const have = together.vehicles.filter((v) => v.rank_number === rank && v.tree_section === 'researchable').length;
      assert.ok(have >= need, `${tree.country_code}-${tree.vehicle_type} rank ${rank}: ${have} < ${need}`);
    }
    const oneThenOther = planResearch(tree, b, planResearch(tree, a).vehicles.map((v) => v.unit_id));
    assert.ok(together.totalRp <= oneThenOther.totalRp, `${tree.country_code}-${tree.vehicle_type}`);
  }
});

test('quick research for M1A2 and HSTV-L shares the lower ranks', () => {
  const tree = trees.find((t) => t.country_code === 'usa' && t.vehicle_type === 'ground')!;
  const byId = (id: string) => tree.vehicles.find((v) => v.unit_id === id)!;
  const m1a2 = planResearch(tree, byId('us_m1a2_abrams'));
  const hstv = planResearch(tree, byId('us_hstv_l'));
  const both = planResearch(tree, [byId('us_m1a2_abrams'), byId('us_hstv_l')]);
  assert.ok(both.vehicles.some((v) => v.unit_id === 'us_m1a2_abrams'));
  assert.ok(both.vehicles.some((v) => v.unit_id === 'us_hstv_l'));
  assert.ok(both.totalRp < m1a2.totalRp + hstv.totalRp);
  assert.ok(both.totalRp >= Math.max(m1a2.totalRp, hstv.totalRp));
});

test('a folder as prerequisite costs only its cheapest whole line (M1A2 needs M1A1, not IPM1 + M1A1)', () => {
  const tree = trees.find((t) => t.country_code === 'usa' && t.vehicle_type === 'ground')!;
  const m1a2 = tree.vehicles.find((v) => v.unit_id === 'us_m1a2_abrams')!;
  const ids = new Set(planResearch(tree, m1a2).vehicles.map((v) => v.unit_id));
  assert.ok(ids.has('us_m1a1_abrams'));
  assert.ok(!ids.has('us_m1_ip_abrams'));
});

test('compact trees take the full trees’ grid on wide screens, side by side and centred on narrow ones; ranks sit close together', () => {
  const find = (country: string, type: string) => trees.find((t) => t.country_code === country && t.vehicle_type === type)!;
  const ground = find('usa', 'ground');
  const columnsOf = (tree: TreeData, width: number) => {
    const layout = buildLayout(tree, width);
    return { layout, xs: [...new Set(layout.cards.map((card) => Math.round(card.x)))].sort((a, b) => a - b) };
  };
  const full = columnsOf(ground, 1800);
  assert.equal(full.xs.length, 7);
  const [, s1, s2, s3, , s5, s6] = full.xs;
  // USA helicopters (three research, two special columns): the middle research slots and both special
  // slots of a ground tree at the same width, with the divider at the same place.
  const heli = columnsOf(find('usa', 'helicopter'), 1800);
  assert.deepEqual(heli.xs, [s1, s2, s3, s5, s6]);
  assert.equal(Math.round(heli.layout.dividerX!), Math.round(full.layout.dividerX!));
  // One research and one special column: the middle research slot, between the two special slots.
  const italy = columnsOf(find('italy', 'helicopter'), 1800);
  assert.deepEqual(italy.xs, [s2, Math.round((s5 + s6) / 2)]);
  // Too narrow for that grid: columns side by side (gaps up to 44 px), centred.
  const narrow = columnsOf(find('usa', 'helicopter'), 1100);
  const gaps = narrow.xs.slice(1).map((x, i) => x - narrow.xs[i] - CARD_WIDTH);
  assert.deepEqual([...new Set(gaps)], [44, 44 + 24]);
  assert.ok(Math.abs((narrow.xs[0] + narrow.xs.at(-1)! + CARD_WIDTH) / 2 - narrow.layout.width / 2) <= 1, 'centred');
  // From a rank's last row to the next rank's first cards: 14 + 2 + 40 px.
  const layout = buildLayout(ground, 1600);
  const [first, second] = layout.ranks;
  const lastBottom = Math.max(...layout.cards.filter((c) => c.vehicle.rank_number === first.number).map((c) => c.y + CARD_HEIGHT));
  const nextTop = Math.min(...layout.cards.filter((c) => c.vehicle.rank_number === second.number).map((c) => c.y));
  assert.equal(nextTop - lastBottom, 56);
});
