import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error The update tools are plain JavaScript modules.
import { economy, shopColumns, syncNames, syncTree, TREE_FILES, unitNames, unlockRequirements } from '../tools/update-tech-trees.mjs';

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
  // The game's tree has no x: it stays, below the others of its column, and is reported.
  assert.deepEqual(result.gone, ['t_x']);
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
  // The order: rank by rank, researchable vehicles first.
  assert.deepEqual(
    [...tree.vehicles].sort((a, b) => (a.tree_order as number) - (b.tree_order as number)).map((v) => v.unit_id),
    ['t_a', 't_new', 't_b', 't_p', 't_event', 't_c', 't_d', 't_e', 't_x'],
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
  assert.deepEqual([again.added, again.moved, again.relaid, again.ratings, again.prices], [[], [], [], 0, 0]);
  assert.equal(JSON.stringify(tree), before);
});


test('a vehicle the game moves within its rank takes its new column, row, folder and requirement', () => {
  const costs = new Map(['a', 'b', 'c', 'd', 'e'].map((id) => [id, cost(1)]));
  const tree = { groups: { old_group: { name: 'C/D', image_url: 'x' } }, vehicles: [
    vehicle('a', 1, 1, 1), vehicle('b', 1, 2, 1, { requirement_id: 'a' }), vehicle('e', 1, 1, 2),
    vehicle('c', 2, 1, 2, { group_id: 'old_group', group_position: 1, requirement_id: 'e' }), vehicle('d', 2, 1, 2, { group_id: 'old_group', group_position: 2, requirement_id: 'c' }),
  ] };
  // b now stands in the second column and opens c; a and e share a folder; c and d are single cards.
  const branch = { range: [{ new_group: { image: 'x', a: { rank: 1 }, e: { rank: 1 } }, d: { rank: 2 } }, { b: { rank: 1 }, c: { rank: 2 } }] };
  const result = syncTree(tree, branch, costs, new Map(), 'test');
  const place = (id: string) => { const v = tree.vehicles.find((x) => x.unit_id === id)!; return [v.tree_column, v.tree_row, v.group_id, v.group_position, v.requirement_id]; };
  assert.deepEqual([place('a'), place('e'), place('b')], [[1, 1, 'new_group', 1, null], [1, 1, 'new_group', 2, 'a'], [2, 1, null, null, null]]);
  assert.deepEqual([place('d'), place('c')], [[1, 1, null, null, 'new_group'], [2, 1, null, null, 'b']]);
  assert.deepEqual([result.added, result.moved, [...result.relaid].sort()], [[], [], ['a', 'b', 'c', 'd', 'e']]);
  assert.deepEqual(Object.keys(tree.groups), ['new_group']);
});

test('vehicles nobody can research any more have no price and count as special', () => {
  const row = (id: string) => vehicle(id, 1, 1, 1);
  const costs = new Map([['a', cost(1)], ['bought', cost(1, 2900, 700, { showOnlyWhenBought: true })], ['old', cost(1, 95000, 270000, { showOnlyWhenResearch: true })], ['p', cost(1, 0, 0, { costGold: 500 })]]);
  const tree = { groups: {}, vehicles: [row('a'), row('bought'), row('old'), vehicle('p', 1, 1, 1, { tree_section: 'premium', premium_kind: 'premium' })] };
  // The game took "old" out of research: into the premium column, visible only to those who had started it.
  syncTree(tree, { range: [{ bought: { rank: 1, showOnlyWhenBought: true }, a: { rank: 1, reqAir: '' } }, { p: { rank: 1, reqAir: '' }, old: { rank: 1, showOnlyWhenResearch: true } }] }, costs, new Map(), 'test');
  const get = (id: string) => { const v = tree.vehicles.find((x) => x.unit_id === id)!; return [v.tree_section, v.premium_kind, v.research_rp, v.research_display, v.purchase_sl, v.requirement_id]; };
  assert.deepEqual(get('a'), ['researchable', null, 1000, '1,000', 2000, null]);
  assert.deepEqual(get('bought'), ['researchable', 'special', 0, '0', null, null]);
  assert.deepEqual(get('old'), ['premium', 'special', 0, '0', null, null]);
});

test('the launcher of a surface-to-air system shares the card of its radar vehicle, which has the price of both', () => {
  const costs = new Map([['a', cost(1)], ['sam_fcs', cost(3, 410000, 1100000)], ['sam_launcher', cost(3, 410000, 1100000, { gift: 'x', showOnlyWhenBought: true })], ['p', cost(1, 0, 0, { costGold: 500 })]]);
  const tree = { groups: {} as Record<string, { name: string }>, vehicles: [vehicle('a', 1, 1, 1)] };
  const branch = { range: [{ a: { rank: 1 }, sam_fcs: { rank: 1, slaveUnit: 'sam_launcher' } }, { p: { rank: 1, reqAir: '' }, sam_launcher: { rank: 1, reqAir: '', gift: 'x', showOnlyWhenBought: true } }] };
  syncTree(tree, branch, costs, new Map(), 'test');
  const get = (id: string) => { const v = tree.vehicles.find((x) => x.unit_id === id)!; return [v.tree_section, v.tree_column, v.tree_row, v.group_id, v.group_position, v.requirement_id, v.premium_kind, v.research_rp, v.purchase_sl]; };
  assert.deepEqual(get('sam_fcs'), ['researchable', 1, 2, 'sam_fcs', 1, 'a', null, 410000, 1100000]);
  assert.deepEqual(get('sam_launcher'), ['researchable', 1, 2, 'sam_fcs', 2, null, null, 0, null]);
  syncNames(tree, { vehicles: {}, groups: {} }, new Map([['shop/group/sam_fcs_group', { en: 'SAM', zh: '防空系统' }]]));
  assert.equal(tree.groups.sam_fcs.name, 'SAM');
});

test('helicopters stand where rankPosXY puts them, without the columns nobody uses', () => {
  const costs = new Map(['h1', 'h2', 'h3', 'gift'].map((id) => [id, id === 'gift' ? cost(1, 0, 0, { gift: 'x' }) : cost(1)]));
  const tree = { groups: {}, vehicles: [vehicle('h1', 1, 1, 1), vehicle('h2', 1, 1, 2), vehicle('h3', 1, 2, 2)] };
  syncTree(tree, { range: { h1: { rank: 1, rankPosXY: [2, 1] }, h2: { rank: 1, rankPosXY: [4, 1], reqAir: 'h1' }, h3: { rank: 1, rankPosXY: [4, 3], reqAir: 'h2' }, gift: { rank: 1, rankPosXY: [6, 1], reqAir: '' } } }, costs, new Map(), 'test');
  assert.deepEqual(tree.vehicles.map((v) => [v.unit_id, v.tree_section, v.tree_column, v.tree_row, v.requirement_id]),
    [['h1', 'researchable', 1, 1, null], ['h2', 'researchable', 2, 1, 'h1'], ['h3', 'researchable', 2, 3, 'h2'], ['gift', 'premium', 1, 1, null]]);
});

test('names follow units.csv; an English placeholder never replaces a Chinese name', () => {
  const names = unitNames(['"<ID|readonly|noverify>";"<English>";"<Chinese>"', '"fw-190a-5_shop";"Fw 190 A-5/U12";"Fw 190 A-5/U12"', '"fw-190A-5_shop";"Fw 190 A-5";"Fw 190 A-5"',
    '"renamed_shop";"M1A1\u00a0SA";"M1A1 SA"', '"preview_shop";"Leopard 2A8";"Leopard 2A8"', '"released_shop";"Leopard 2A8";"豹\u200b 2A8"', '"shop/group/f_III_group";"▄Folder";"▄\u200b文件夹"', '"plain_0";"Full name";"全名"'].join('\n'));
  assert.equal(names.get('fw-190a-5_shop').en, 'Fw 190 A-5/U12');
  assert.equal(names.get('fw-190A-5_shop').en, 'Fw 190 A-5');
  const tree = { groups: { f_iii_group: { name: 'Old' }, own: { name: null as string | null } }, vehicles: [
    { unit_id: 'renamed', vehicle: 'M1A1 AIM', group_id: 'f_iii_group', group_position: 1 }, { unit_id: 'preview', vehicle: 'Leopard 2A8', requirement_id: 'renamed', requirement_name: 'M1A1 AIM' },
    { unit_id: 'released', vehicle: 'Leopard 2A8', group_id: 'own', group_position: 1 }, { unit_id: 'plain', vehicle: 'x', requirement_id: 'f_iii_group', group_id: 'own', group_position: 2 }, { unit_id: 'unnamed', vehicle: 'Kept' },
  ] as Record<string, unknown>[] };
  const dictionary = { vehicles: { renamed: 'M1A1 AIM', preview: '豹 2A8', released: 'Leopard 2A8', unnamed: '保留' } as Record<string, string>, groups: { f_iii_group: 'Folder' } as Record<string, string> };
  syncNames(tree, dictionary, names);
  assert.deepEqual(tree.vehicles.map((v) => v.vehicle), ['M1A1 SA', 'Leopard 2A8', 'Leopard 2A8', 'Full name', 'Kept']);
  assert.deepEqual(dictionary, { vehicles: { renamed: 'M1A1 SA', preview: '豹 2A8', released: '豹 2A8', plain: '全名', unnamed: '保留' }, groups: { f_iii_group: '▄文件夹', own: '豹 2A8/全名' } });
  assert.deepEqual([tree.groups.f_iii_group.name, tree.groups.own.name, tree.vehicles[0].group_name], ['▄Folder', 'Leopard 2A8/Full name', '▄Folder']);
  assert.deepEqual([tree.vehicles[1].requirement_name, tree.vehicles[3].requirement_name], ['M1A1 SA', '▄Folder']);
  assert.deepEqual(syncNames(tree, dictionary, names), { english: 0, chinese: 0, folders: 0 });
});

test('the vehicles that open the next rank are read per country and branch', () => {
  const ranks = { needBuyToOpenNextInEra: { country_usa: { needBuyToOpenNextInEraTank1: 6, needBuyToOpenNextInEraTank2: 5, needBuyToOpenNextInEraShip1: 3 } } };
  assert.deepEqual(unlockRequirements(ranks, 'usa', 'ground'), { 1: 6, 2: 5 });
  assert.deepEqual(unlockRequirements(ranks, 'china', 'ground'), {});
});
