import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createPremiumCatalog, createRankedTankCatalog, type RankedTank } from '../src/self-host/winrate-vehicles';
import { battleTotals, dateOf, summarize } from '../src/self-host/nation-winrates';

const nations = ['usa', 'germany', 'ussr', 'britain', 'japan', 'china', 'italy', 'france', 'sweden', 'israel'];
const tank = (id: string, br: number): RankedTank => ({
  id, name: id === 'germ_leopard_2a8' ? '豹 2A8' : id, nation: 'germany', br,
  image: `https://static.encyclopedia.warthunder.com/slots/${id}.png`,
});
test('new eligible tanks are visible at zero samples without inventing a win rate or battle', () => {
  const now = Date.UTC(2026, 10, 11);
  const catalog = [tank('germ_leopard_2a8', 13.3), tank('sw_leopard_2a8no', 13.3)];
  const result = summarize([], '2026-11', [], now, catalog);
  assert.equal(result.tanks.battles, 0);
  assert.equal(result.brackets[0].battles, 0);
  assert.deepEqual(result.tanks.pending?.map((v) => [v.id, v.games, v.wins, v.winRate, v.br]), [
    ['germ_leopard_2a8', 0, 0, null, 13.3], ['sw_leopard_2a8no', 0, 0, null, 13.3],
  ]);
  assert.equal(result.tanks.vehicles.length, 0, 'older clients keep their sampled-only array');
  assert.equal(summarize([], '2026-10', [], now, catalog).tanks.pending, undefined, 'no future catalogue in past months');
});
test('an actual sample replaces the pending row once and retains the observed battle rating', () => {
  const summary = summarize([{ kind: 'tank', item: 'germ_leopard_2a8', bracket: 0, wins: 1, games: 2, rank: 36 }],
    '2026-11', [], Date.UTC(2026, 10, 11), [tank('germ_leopard_2a8', 13.3)]);
  assert.equal(summary.tanks.vehicles.length, 1);
  assert.equal(summary.tanks.pending, undefined);
  assert.deepEqual(summary.tanks.vehicles[0], { ...tank('germ_leopard_2a8', 13), wins: 1, games: 2, winRate: 0.5 });
});
test('live catalogue reloads new MBTs and RB changes, excludes light/low-BR/tournament placeholders', () => {
  const dir = mkdtempSync(join(tmpdir(), 'winrate-catalog-'));
  try {
    const index = join(dir, 'index.json');
    for (const nation of nations) writeFileSync(join(dir, nation + '-ground.json'), JSON.stringify({ country_code: nation, vehicles: [] }));
    writeFileSync(join(dir, 'vehicle-names-zh.json'), JSON.stringify({ vehicles: { germ_leopard_2a8: '豹 2A8' } }));
    const entries = [
      { id: 'germ_leopard_2a8', type: 'typeMediumTank' }, { id: 'light', type: 'typeLightTank' },
      { id: 'low', type: 'typeMediumTank' }, { id: 'us_m1a1_abrams_yt_cup_2019', type: 'typeMediumTank' },
    ];
    const write = (extra = false) => {
      writeFileSync(index, JSON.stringify({ entries: [...entries, ...(extra ? [{ id: 'new', type: 'typeHeavyTank' }] : [])] }));
      writeFileSync(join(dir, 'germany-ground.json'), JSON.stringify({ country_code: 'germany', vehicles: [
        ...entries.map((e) => ({ unit_id: e.id, vehicle: e.id, battle_rating_rb: e.id === 'low' ? '11.7' : '13.3' })),
        ...(extra ? [{ unit_id: 'new', vehicle: '新增重坦', battle_rating_rb: '12.0' }] : []),
      ] }));
    };
    write();
    const read = createRankedTankCatalog(index, dir);
    assert.deepEqual(read().vehicles, [tank('germ_leopard_2a8', 13.3)]);
    assert.ok(read().ids.has('low'), 'sampling classification is independent of present-day BR');
    assert.ok(!read().ids.has('light'));
    write(true);
    assert.deepEqual(read().vehicles.map((v) => v.id), ['germ_leopard_2a8', 'new']);
    writeFileSync(index, '{broken');
    assert.equal(read().vehicles.length, 2, 'broken refresh retains last good snapshot');
    write(true);
    const german = join(dir, 'germany-ground.json');
    writeFileSync(german, JSON.stringify({ vehicles: [{ unit_id: 'germ_leopard_2a8', battle_rating_rb: '11.7' }] }));
    utimesSync(german, new Date(), new Date(Date.now() + 2000));
    assert.equal(read().vehicles.length, 0, 'RB changes refresh eligibility');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('new vehicle IDs from the live index count genuine sorties with the same thresholds', () => {
  const dir = mkdtempSync(join(tmpdir(), 'winrate-new-sortie-'));
  try {
    const index = join(dir, 'index.json');
    writeFileSync(index, JSON.stringify({ entries: [
      { id: 'germ_leopard_2a8', type: 'typeMediumTank' }, { id: 'sw_leopard_2a8no', type: 'typeMediumTank' },
    ] }));
    const ids = createRankedTankCatalog(index)().ids;
    const result = battleTotals({
      gameMode: 'realistic', statisticGroup: 'tank', startTime: Date.now() / 1000, roomBattleRating: 13.3,
      outcome: { 1: 'victory', 2: 'defeat' },
      players: [{ userId: '1', team: 1, nation: 'germany', ranks: { germ_leopard_2a8: 37 } },
        { userId: '2', team: 2, nation: 'sweden', ranks: { sw_leopard_2a8no: 37 } }],
      sorties: { '1': ['germ_leopard_2a8'], '2': ['sw_leopard_2a8no'] },
    }, (id) => ids.has(id))!;
    assert.equal(result.month, dateOf(Date.now()).slice(0, 7));
    assert.deepEqual(result.totals.filter((t) => t.kind === 'tank').map((t) => [t.item, t.wins, t.games]),
      [['germ_leopard_2a8', 1, 1], ['sw_leopard_2a8no', 0, 1]]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});


test('a valid index keeps sampling even when display metadata is missing, and names refresh independently', () => {
  const dir = mkdtempSync(join(tmpdir(), 'winrate-catalog-partial-'));
  try {
    const index = join(dir, 'index.json');
    writeFileSync(index, JSON.stringify({ entries: [{ id: 'germ_leopard_2a8', type: 'typeMediumTank' }] }));
    const read = createRankedTankCatalog(index, dir);
    assert.ok(read().ids.has('germ_leopard_2a8'), 'missing trees cannot suppress sampling');
    assert.deepEqual(read().vehicles, []);
    for (const nation of nations) writeFileSync(join(dir, nation + '-ground.json'), JSON.stringify({ vehicles: nation === 'germany' ? [{ unit_id: 'germ_leopard_2a8', battle_rating_rb: '13.3' }] : [] }));
    assert.equal(read().vehicles.length, 1);
    writeFileSync(join(dir, 'vehicle-names-zh.json'), JSON.stringify({ vehicles: { germ_leopard_2a8: '豹 2A8' } }));
    assert.equal(read().vehicles[0].name, '豹 2A8', 'names-only updates refresh the catalogue');
    writeFileSync(join(dir, 'usa-ground.json'), '{broken');
    writeFileSync(index, JSON.stringify({ entries: [{ id: 'germ_leopard_2a8', type: 'typeMediumTank' }, { id: 'new_tank', type: 'typeHeavyTank' }] }));
    assert.ok(read().ids.has('new_tank'), 'malformed tree cannot suppress new ID classification');
    assert.equal(read().vehicles.length, 1, 'retain last-good display snapshot');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('a sampled legacy row without observed rank never borrows the current catalogue BR', () => {
  for (const month of ['2026-10', '2026-11']) {
    const result = summarize([{ kind: 'tank', item: 'germ_leopard_2a8', bracket: 0, wins: 2, games: 4 }],
      month, [], Date.UTC(2026, 10, 11), [tank('germ_leopard_2a8', 13.3)]);
    assert.equal(result.tanks.vehicles[0].br, null);
    assert.equal(result.tanks.vehicles[0].winRate, 0.5);
  }
});

test('premium vehicles are those for Golden Eagles or in packs, of every class, from 11.7', () => {
  const dir = mkdtempSync(join(tmpdir(), 'winrate-premium-'));
  try {
    const names = join(dir, 'vehicle-names-zh.json');
    writeFileSync(names, JSON.stringify({ vehicles: { rdf: 'RDF/LT', al_khalid: '阿尔-哈利德-I' } }));
    for (const nation of nations) writeFileSync(join(dir, nation + '-ground.json'), JSON.stringify({ country_code: nation, vehicles: [] }));
    const row = (unit_id: string, battle_rating_rb: string, premium_kind: string | null = 'premium') =>
      ({ unit_id, vehicle: unit_id, battle_rating_rb, premium_kind, tree_section: premium_kind ? 'premium' : 'researchable' });
    writeFileSync(join(dir, 'usa-ground.json'), JSON.stringify({ country_code: 'usa', vehicles: [
      row('rdf', '12.7'), row('low', '11.3'), row('event', '12.7', 'special'), row('squad', '12.0', 'squadron'), row('m1', '12.0', null)] }));
    writeFileSync(join(dir, 'china-ground.json'), JSON.stringify({ country_code: 'china', vehicles: [row('al_khalid', '11.7')] }));
    const read = createPremiumCatalog(dir);
    assert.deepEqual([...read().values()].map((v) => [v.id, v.name, v.nation, v.br]), [['rdf', 'RDF/LT', 'usa', 12.7], ['al_khalid', '阿尔-哈利德-I', 'china', 11.7]]);
    writeFileSync(join(dir, 'china-ground.json'), '{broken');
    utimesSync(join(dir, 'china-ground.json'), new Date(), new Date(Date.now() + 5000));
    assert.equal(read().size, 2, 'an incomplete refresh keeps the last list');
    assert.equal(createPremiumCatalog(undefined)().size, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('premium vehicles count from 11.7, and never twice beside the tank ranking', () => {
  const teams = {
    gameMode: 'realistic', statisticGroup: 'tank', roomBattleRating: 12.7, startTime: Date.UTC(2026, 11, 5) / 1000,
    outcome: { 1: 'victory', 2: 'defeat' },
    players: [
      { userId: '1', team: 1, nation: 'ussr', ranks: { t80: 34, khalid: 32, t72: 31, free: 32 } },
      { userId: '2', team: 2, nation: 'usa', ranks: { rdf: 35, khalid: 32 } },
    ],
    sorties: { 1: ['t80', 'khalid', 't72', 'free'], 2: ['rdf', 'khalid'] },
  } as unknown as Parameters<typeof battleTotals>[0];
  const premium = new Map(['t80', 'khalid', 'rdf', 't72'].map((id) => [id, tank(id, 12)]));
  const { totals } = battleTotals(teams, (id) => ['t80', 'khalid', 't72', 'free'].includes(id), 'ground', (id) => premium.has(id))!;
  const of = (kind: string) => totals.filter((t) => t.kind === kind).map((t) => [t.item, t.wins, t.games]);
  assert.deepEqual(of('tank'), [['t80', 1, 1]]);
  // Below 11.7 a premium vehicle does not count, and a tank of 11.7 that is not premium neither.
  assert.deepEqual(of('premium'), [['khalid', 1, 2], ['rdf', 0, 1]]);
  assert.deepEqual(of('tank_battles'), [['', 0, 1]]);
  const summary = summarize(totals, '2026-12', [], Date.UTC(2026, 11, 6), [], 'ground', premium);
  assert.deepEqual(summary.premiums.vehicles.map((v) => [v.id, v.wins, v.games, v.br]), [['t80', 1, 1, 12.3], ['khalid', 1, 2, 11.7], ['rdf', 0, 1, 12.7]]);
  assert.deepEqual(summary.tanks.vehicles.map((v) => v.id), ['t80'], 'the tank ranking is as before');
  // A battle with premium vehicles only is none of the tank ranking.
  const none = battleTotals(teams, undefined, 'ground', (id) => id === 'rdf')!.totals;
  assert.equal(none.some((t) => t.kind === 'tank_battles'), false);
  assert.deepEqual(summarize([], '2026-12', []).premiums.vehicles, []);
});
