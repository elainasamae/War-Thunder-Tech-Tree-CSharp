import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error The update tools are plain JavaScript modules.
import { economy, restoreTreeNameSymbols, shopColumns, syncChineseNames, syncTree, TREE_FILES } from '../tools/update-tech-trees.mjs';

test('squadron research uses game reqExp without entering ordinary research totals', () => {
  const result = economy({ researchType: 'clanVehicle', reqExp: 520000, value: 1000000 }, 'premium');
  assert.equal(result.squadron_research_rp, 520000);
  assert.equal(result.research_rp, 0);
  assert.equal(economy({ costGold: 1000, reqExp: 520000 }, 'premium').squadron_research_rp, undefined);
  const tree = { vehicles: [vehicle('squadron', 1, 1, 1, { tree_section: 'premium', premium_kind: 'squadron', research_rp: 0 })], groups: {} };
  syncTree(tree, { range: [{ squadron: { rank: 1 } }] }, new Map([['squadron', cost(1, 520000, 1000000, { researchType: 'clanVehicle' })]]), new Map(), 'test');
  assert.equal(tree.vehicles[0].squadron_research_rp, 520000);
  assert.equal(tree.vehicles[0].research_rp, 0);
});

type Vehicle = Record<string, unknown> & { unit_id: string };
const vehicle = (unit_id: string, rank: number, row: number, column: number, extra: Record<string, unknown> = {}): Vehicle => ({
  rank: ['', 'I', 'II', 'III'][rank],
  rank_number: rank,
  tree_section: 'researchable',
  tree_row: row,
  tree_column: column,
  group_id: null,
  group_name: null,
  group_image_url: null,
  group_position: null,
  premium_kind: null,
  unit_id,
  vehicle: unit_id.toUpperCase(),
  requirement_id: null,
  research_rp: 1000,
  research_display: '1,000',
  purchase_sl: 2000,
  purchase_display: '2,000',
  battle_rating_ab: '1.0',
  battle_rating_rb: '1.0',
  battle_rating_sb: '1.0',
  fetch_status: 'OK',
  tree_order: 0,
  ...extra,
});
const cost = (rank: number, reqExp = 1000, value = 2000, extra = {}) => ({
  economicRankArcade: rank,
  economicRankHistorical: rank,
  economicRankSimulation: rank,
  reqExp,
  value,
  ...extra,
});
const names = new Map([
  ['t_new_shop', { en: 'New Tank', zh: '新坦克' }],
  ['t_event_shop', { en: 'Event Tank', zh: '活动坦克' }],
]);

test('game-first mode repairs Wiki missing-price placeholders without inventing absent costs', () => {
  const before = process.env.GAME_FIRST;
  process.env.GAME_FIRST = '1';
  try {
    const tree = { vehicles: [vehicle('old',1,1,1,{research_rp:0,purchase_sl:null,fetch_status:'Research field not found; stored as 0'}),vehicle('unknown',1,2,1)], groups:{} };
    syncTree(tree, {range:[{old:{rank:1},unknown:{rank:1}}]}, new Map<string,Record<string,number>>([['old',cost(1,2900,700)],['unknown',{economicRankArcade:1}]]), new Map(), 'test');
    assert.equal(tree.vehicles[0].research_rp,2900);
    assert.equal(tree.vehicles[0].purchase_sl,700);
    assert.equal(tree.vehicles[0].fetch_status,'OK');
    assert.equal(tree.vehicles[1].research_rp,1000);
    assert.equal(tree.vehicles[1].purchase_sl,2000);
  } finally { if(before===undefined)delete process.env.GAME_FIRST; else process.env.GAME_FIRST=before; }
});

function setup() {
  // Game: column 1 (researchable) a → new → b at rank 1, c at rank 2 (moved from rank 3), folder f (d, e);
  // column 2 (premium) p, then the event tank. "hidden" is shown only once bought.
  const branch = {
    range: [
      {
        t_a: { rank: 1 },
        t_new: { rank: 1 },
        t_b: { rank: 1 },
        t_hidden: { rank: 1, showOnlyWhenBought: true },
        t_c: { rank: 2 },
        t_f_group: { image: '#ui/unitskin#t_f_group', t_d: { rank: 3 }, t_e: { rank: 3 } },
      },
      { t_p: { rank: 1, reqAir: '' }, t_event: { rank: 1, reqAir: '' } },
    ],
  };
  const tree = {
    groups: { t_f_group: { name: 'D/E', image_url: 'https://example/t_f_group.png' } },
    vehicles: [
      vehicle('t_a', 1, 1, 1, { tree_order: 1 }),
      vehicle('t_b', 1, 2, 1, { tree_order: 2, requirement_id: 't_a' }),
      vehicle('t_c', 3, 1, 1, { tree_order: 3 }),
      vehicle('t_d', 3, 2, 1, { tree_order: 4, group_id: 't_f_group', group_name: 'D/E', group_position: 1 }),
      vehicle('t_x', 3, 3, 1, { tree_order: 5, research_rp: 0, research_display: '0', fetch_status: 'Research field not found; stored as 0' }),
      vehicle('t_p', 1, 1, 1, { tree_order: 6, tree_section: 'premium', premium_kind: 'premium', research_rp: 0, research_display: '0', purchase_sl: null, purchase_display: null }),
    ],
  };
  const costs = new Map(
    Object.entries({
      t_a: cost(0, 1000, 2000),
      t_new: cost(1, 3000, 9000),
      t_b: cost(3, 5000, 2000),
      t_hidden: cost(0),
      t_c: cost(6, 9000, 30000),
      t_d: cost(9),
      t_e: cost(9, 7000, 8000),
      t_x: cost(9, 4000, 5000),
      t_p: cost(1, 0, 0, { costGold: 500 }),
      t_event: cost(3, 0, 0, { gift: 'event' }),
    }),
  );
  return { branch, tree, costs };
}

test('the game tree is read column by column with its folders', () => {
  const columns = shopColumns(setup().branch);
  assert.equal(columns.length, 2);
  assert.deepEqual(columns[0].map((c: { id: string }) => c.id), ['t_a', 't_new', 't_b', 't_hidden', 't_c', 't_f_group']);
  assert.deepEqual(columns[0][5].units.map((u: { id: string }) => u.id), ['t_d', 't_e']);
  assert.equal(TREE_FILES.length, 44);
});

test('new vehicles are placed where the game shows them, moved ones follow their rank', () => {
  const { branch, tree, costs } = setup();
  const result = syncTree(tree, branch, costs, names, '9.9.9');
  const get = (id: string) => tree.vehicles.find((v) => v.unit_id === id)!;
  assert.deepEqual(result.added, ['t_new', 't_e', 't_event']);
  assert.deepEqual(result.moved, ['t_c']);
  // Between a and b: b moves down a row; a opens it.
  assert.equal(get('t_new').tree_row, 2);
  assert.equal(get('t_b').tree_row, 3);
  assert.equal(get('t_new').requirement_id, 't_a');
  assert.equal(get('t_new').vehicle, 'New Tank');
  assert.equal(get('t_new').research_rp, 3000);
  assert.equal(get('t_new').purchase_sl, 9000);
  assert.equal(get('t_new').battle_rating_rb, '1.3');
  // Never bought, never shown.
  assert.equal(get('t_hidden'), undefined);
  // c left rank 3 (d and x close up) for rank 2.
  assert.deepEqual([get('t_c').rank_number, get('t_c').tree_row, get('t_c').rank], [2, 1, 'II']);
  assert.deepEqual([get('t_d').tree_row, get('t_x').tree_row], [1, 2]);
  // e joins d's folder card.
  assert.deepEqual([get('t_e').tree_row, get('t_e').group_id, get('t_e').group_position, get('t_d').group_position], [1, 't_f_group', 2, 1]);
  // The event tank goes into the premium column as a special vehicle without prices.
  assert.deepEqual([get('t_event').tree_section, get('t_event').tree_column, get('t_event').tree_row], ['premium', 1, 2]);
  assert.deepEqual([get('t_event').premium_kind, get('t_event').purchase_sl, get('t_event').research_rp], ['special', null, 0]);
  // Prices and battle ratings follow the game; the vehicle the wiki had no cost for keeps its 0.
  assert.deepEqual([get('t_b').research_rp, get('t_b').research_display, get('t_b').battle_rating_ab], [5000, '5,000', '2.0']);
  assert.equal(get('t_x').research_rp, 0);
  assert.equal(get('t_p').purchase_sl, null);
  // The order follows the game's columns.
  assert.deepEqual(
    [...tree.vehicles].sort((a, b) => (a.tree_order as number) - (b.tree_order as number)).map((v) => v.unit_id),
    ['t_a', 't_new', 't_b', 't_c', 't_d', 't_e', 't_x', 't_p', 't_event'],
  );
});

test('event rewards and gifts shown only once bought are added, test units and race copies are not', () => {
  const { tree, costs } = setup();
  const branch = {
    range: [
      { t_a: { rank: 1 } },
      {
        t_p: { rank: 1, reqAir: '' },
        t_reward: { rank: 2, reqAir: '', showOnlyWhenBought: true, event: 'winter_event', gift: 'event' },
        t_pack: { rank: 2, reqAir: '', showOnlyWhenBought: true, gift: 'pack' },
        t_reward_race: { rank: 2, reqAir: '', showOnlyWhenBought: true, gift: 'event' },
        t_killstreak: { rank: 2, reqAir: '', showOnlyWhenBought: true },
      },
    ],
  };
  for (const id of ['t_reward', 't_pack', 't_reward_race', 't_killstreak']) costs.set(id, cost(4, 0, 0, { costGold: 3000, gift: 'pack', showOnlyWhenBought: true }));
  const result = syncTree(tree, branch, costs, names, '9.9.9');
  assert.deepEqual(result.added, ['t_reward', 't_pack']);
  const reward = tree.vehicles.find((v) => v.unit_id === 't_reward')!;
  assert.equal(reward.tree_section, 'premium');
  assert.equal(reward.requirement_id, null);
  // Kind as for the gifts already listed; a pack price is no direct Golden Eagle offer.
  assert.equal(reward.premium_kind, 'premium');
  assert.equal(reward.purchase_ge, null);
});

test('a tree in step with the game stays as it is', () => {
  const { branch, tree, costs } = setup();
  syncTree(tree, branch, costs, names, '9.9.9');
  const before = JSON.stringify(tree);
  const again = syncTree(tree, branch, costs, names, '9.9.9');
  assert.deepEqual([again.added, again.moved, again.ratings, again.prices], [[], [], 0, 0]);
  assert.equal(JSON.stringify(tree), before);
});


test('released Chinese names replace preview English placeholders without overwriting translations', () => {
  const dictionary = { vehicles: { preview: 'Leopard 2A8', translated: '保留的中文名', edited: 'Custom label', legacy: 'Old Tank', pending: 'New Tank', nbsp: 'New Tank' } };
  const rows = [
    { unit_id: 'preview', vehicle: 'Leopard 2A8', added_from_game: '2.60.0.21' },
    { unit_id: 'translated', vehicle: 'Tank', added_from_game: '2.60.0.21' },
    { unit_id: 'edited', vehicle: 'Tank', added_from_game: '2.60.0.21' },
    { unit_id: 'legacy', vehicle: 'Old Tank' },
    { unit_id: 'missing', vehicle: 'Missing Tank', added_from_game: '2.61.0.9' },
    { unit_id: 'pending', vehicle: 'New Tank', added_from_game: '2.60.0.21' },
    { unit_id: 'nbsp', vehicle: 'New\u00a0Tank', added_from_game: '2.60.0.21' },
  ];
  const locales = new Map([
    ['preview_shop', { en: 'Leopard 2A8', zh: '豹 2A8' }],
    ['translated_shop', { en: 'Tank', zh: '官方中文名' }],
    ['edited_shop', { en: 'Tank', zh: '官方中文名' }],
    ['legacy_shop', { en: 'Old Tank', zh: '旧坦克' }],
    ['missing_shop', { en: 'Missing Tank', zh: '' }],
    ['missing_0', { en: 'Missing Tank', zh: '补充名称' }],
    ['pending_shop', { en: 'New Tank', zh: '' }],
    ['nbsp_shop', { en: 'New\u00a0Tank', zh: '新坦克' }],
  ]);
  assert.equal(syncChineseNames(dictionary, rows, locales), 3);
  assert.deepEqual(dictionary.vehicles, { preview: '豹 2A8', translated: '保留的中文名', edited: 'Custom label', legacy: 'Old Tank', missing: '补充名称', pending: 'New Tank', nbsp: '新坦克' });
  assert.equal(syncChineseNames(dictionary, rows, locales), 0);
});
test('unit insignia follow each language and preserve existing names on repeat updates', () => {
  const tree = { vehicles: [
    { unit_id: 'a', vehicle: 'Chosen A', requirement_id: 'b', requirement_name: 'F-86' },
    { unit_id: 'b', vehicle: 'F-86' },
    { unit_id: 'c', vehicle: "Challe's Yak-9T" },
  ] };
  const dictionary = { vehicles: { a: '已有译名', b: '军刀', c: '雅克-9T' } };
  const locales = new Map([
    ['a_shop', { en: '▄A', zh: '游戏译名' }],
    ['b_shop', { en: 'F-86 ▅', zh: '▅F-86' }],
    ['c_shop', { en: "Challe's ▄Yak-9T", zh: '▄雅克-9T' }],
  ]);
  for (let i = 0; i < 2; i++) {
    restoreTreeNameSymbols(tree, dictionary, locales);
    assert.deepEqual(tree.vehicles.map(v => v.vehicle), ['▄Chosen A', 'F-86 ▅', "Challe's ▄Yak-9T"]);
    assert.equal(tree.vehicles[0].requirement_name, 'F-86 ▅');
    assert.deepEqual(dictionary.vehicles, { a: '已有译名', b: '▅军刀', c: '▄雅克-9T' });
  }
});
