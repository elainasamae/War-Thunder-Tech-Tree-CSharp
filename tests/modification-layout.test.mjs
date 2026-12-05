import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutFromGame } from '../tools/update-modifications.mjs';

const entries = (game, extra = {}) => Object.entries(game).map(([mod_id, { tier }]) => ({
  mod_id, tier, name: mod_id, ...extra,
}));
const byId = (categories) => Object.fromEntries(categories.flatMap(({ name, mods }) =>
  mods.map((mod) => [mod.mod_id, { ...mod, category: name }])));
const weaponDefinitions = (game) => Object.fromEntries(Object.keys(game).map((id) => [id, { modClass: 'weapon' }]));

test('JH-7A restores the four game weapon columns and keeps vehicle category overrides', () => {
  // Game snapshot 6869f5d428002e65ea6bc4965177fd1508e114f6, wpcost.blkx / modifications.blkx.
  // Retain insertion order: it is the order supplied by the game, not the old rendered rows.
  const game = {
    countermeasures_belt_pack: { tier: 1, modClass: 'armor' },
    f_4c_g_suit: { tier: 2, prevModification: 'countermeasures_belt_pack' },
    ns23_belt_pack: { tier: 1 },
    ns23_new_gun: { tier: 2, reqModification: 'ns23_belt_pack' },
    tv_atgm: { tier: 4, prevModification: 'ns23_new_gun' },
    cn_k_adc03a: { tier: 1 },
    cn_ls_laser: { tier: 2, reqModification: 'cn_k_adc03a' },
    cn_glide_bomb: { tier: 3, prevModification: 'cn_ls_laser' },
    cn_glide_bomb_ir: { tier: 4, reqModification: 'cn_glide_bomb' },
    j_7_pl5b: { tier: 1 },
    cn_pl5c: { tier: 2, reqModification: 'j_7_pl5b' },
    cn_pl5e2: { tier: 3, reqModification: 'cn_pl5c' },
    asm: { tier: 1 },
    su_arm: { tier: 4, prevModification: 'asm' },
  };
  const definitions = weaponDefinitions(game);
  definitions.f_4c_g_suit.modClass = 'armor';
  // Deliberately stale wiki positions must not survive the refresh.
  const mods = entries(game, { column: 9, category: 'Flight performance', research_rp: 7500 });
  const original = structuredClone(mods);
  const result = layoutFromGame(mods, game, definitions, 'aviation');
  const placed = byId(result);
  assert.deepEqual(result.map(({ name }) => name), ['Survivability', 'Weaponry']);
  assert.equal(placed.countermeasures_belt_pack.category, 'Survivability');
  assert.equal(placed.f_4c_g_suit.column, placed.countermeasures_belt_pack.column);
  const columns = [
    ['ns23_belt_pack', 'ns23_new_gun', 'tv_atgm'],
    ['cn_k_adc03a', 'cn_ls_laser', 'cn_glide_bomb', 'cn_glide_bomb_ir'],
    ['j_7_pl5b', 'cn_pl5c', 'cn_pl5e2'],
    ['asm', 'su_arm'],
  ];
  columns.forEach((ids, index) => ids.forEach((id) => {
    assert.equal(placed[id].column, index + 1, id);
    assert.equal(placed[id].tier, game[id].tier, id);
    assert.equal(placed[id].research_rp, 7500, id);
  }));
  assert.deepEqual(mods, original, 'a refresh must not mutate its input');
  const refreshed = Object.keys(game).map((id) => placed[id]);
  assert.deepEqual(layoutFromGame(refreshed, game, definitions, 'aviation'), result);
});

test('layout-only predecessors align cards without inventing research prerequisites', () => {
  const game = {
    pod: { tier: 1, modClass: 'weapon' },
    bomb: { tier: 3 },
    missile: { tier: 4, prevModification: 'bomb' },
  };
  const definitions = {
    pod: { modClass: 'armor' },
    bomb: { modClass: 'weapon', prevModification: 'pod' },
    missile: { modClass: 'weapon', prevModification: 'missing_old_mod' },
  };
  const result = layoutFromGame(entries(game), game, definitions, 'aviation');
  assert.deepEqual(result.map(({ name }) => name), ['Weaponry']);
  for (const mod of result[0].mods) {
    assert.equal(mod.column, 1);
    assert.equal(mod.requirement_ids, undefined);
    assert.equal(mod.requires, undefined);
    assert.equal(mod.previous, undefined);
  }
});

test('long chains reserve empty intermediate tiers before independent modifications fill them', () => {
  const game = {
    independent_two: { tier: 2 },
    independent_three: { tier: 3 },
    root: { tier: 1 },
    end: { tier: 4, reqModification: 'root' },
  };
  const placed = byId(layoutFromGame(entries(game), game, weaponDefinitions(game), 'aviation'));
  assert.equal(placed.root.column, 1);
  assert.equal(placed.end.column, 1);
  assert.equal(placed.independent_two.column, 2);
  assert.equal(placed.independent_three.column, 2);
});

test('same-tier branches retain separate columns through their complete descendant chains', () => {
  const game = {
    root: { tier: 1 },
    right: { tier: 1, prevModification: 'root' },
    right_end: { tier: 4, reqModification: 'right' },
    left: { tier: 1, prevModification: 'root' },
    left_end: { tier: 3, reqModification: 'left' },
    independent: { tier: 2 },
  };
  const placed = byId(layoutFromGame(entries(game), game, weaponDefinitions(game), 'aviation'));
  assert.ok(placed.left.column < placed.root.column);
  assert.ok(placed.root.column < placed.right.column);
  assert.equal(placed.left_end.column, placed.left.column);
  assert.equal(placed.right_end.column, placed.right.column);
  assert.ok(placed.independent.column > placed.right.column);
  const cells = Object.values(placed).map((mod) => `${mod.tier}:${mod.column}`);
  assert.equal(new Set(cells).size, cells.length);
});

test('empty modification lists and a tree with only a final tier remain valid', () => {
  assert.deepEqual(layoutFromGame([], {}, {}, 'ground'), []);
  const game = { final: { tier: 4, modClass: 'firepower' } };
  const result = layoutFromGame(entries(game), game, {}, 'ground');
  assert.equal(result[0].name, 'Firepower');
  assert.deepEqual(result[0].mods.map(({ tier, column }) => [tier, column]), [[4, 1]]);
});
