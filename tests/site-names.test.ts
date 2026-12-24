import assert from 'node:assert/strict';
import test from 'node:test';
import { indexInLanguage, marketInLanguage, nameText, requestInEnglish, vehiclesInLanguage, winratesInLanguage } from '../src/shared/site-names';

const table = { vehicles: { ussr_t_34: 'Т-34' }, names: { Winter: 'Зима', Ardennes: 'Арденны', Battle: 'Сражение', 'cannon X': 'пушка X', 'R-73': 'Р-73', Default: 'Базовый' } };

test('names are replaced alone and inside the texts the pages put together', () => {
  const cases = { Ardennes: 'Арденны', 'Ardennes (Winter)': 'Арденны (Зима)', 'Battle #1': 'Сражение #1', 'Battle #1 2': 'Сражение #1 2', '20 mm cannon X': '20 мм пушка X', '7 × R-73': '7 × Р-73', 'R-73 + Unknown': 'Р-73 + Unknown', '20 mm Unknown': '20 mm Unknown', constructor: 'constructor', '12': '12' };
  for (const [text, wanted] of Object.entries(cases)) assert.equal(nameText(table, text, 'ru'), wanted);
});

test('vehicles change by id and stay searchable by their English and Chinese names', () => {
  const index = indexInLanguage(table, { vehicles: { ussr_t_34: 'T-34 坦克' }, english: { ussr_t_34: 'T-34' } });
  assert.equal(index.english!.ussr_t_34, 'Т-34');
  assert.match(index.vehicles!.ussr_t_34, /T-34 .*坦克/);
  const tree = { vehicles: [{ unit_id: 'ussr_t_34', vehicle: 'T-34' }, { unit_id: 'x', vehicle: 'X', requirement_id: 'ussr_t_34', requirement_name: 'T-34' }] };
  vehiclesInLanguage(table, tree);
  assert.deepEqual(tree.vehicles.map((v) => [v.vehicle, (v as { vehicle_en?: string }).vehicle_en, v.requirement_name]), [['Т-34', 'T-34', undefined], ['X', undefined, 'Т-34']]);
  assert.equal(requestInEnglish(table, { ussr_t_34: 'T-34' }, 'т-34'), 'T-34');
  assert.equal(requestInEnglish(table, {}, 'Tiger'), 'Tiger');
});

test('market items take their names by id; vehicles keep the country the page translates', () => {
  const items = [{ id: 1, name: 'T-34（苏联）', type: 'tank' }, { id: 2, name: '钥匙', type: 'key' }, { id: 3, name: '其他', type: null }];
  marketInLanguage({ 1: 'Т-34 (СССР)', 2: 'Ключ' }, null, { items });
  assert.deepEqual(items.map((item) => item.name), ['Т-34（苏联）', 'Ключ', '其他']);
  const decal = [{ id: 4, name: '鲨鱼嘴', type: 'decal' }];
  marketInLanguage({ 4: 'Shark Jaws' }, { vehicles: {}, names: {}, market: { 'shark jaws': 'サメ顎' } }, { items: decal });
  assert.equal(decal[0].name, 'サメ顎');
  const tank: { id: number; name: string; type: string; icon: string; names?: Record<string, string> }[] = [{ id: 5, name: '虎式（德国）', type: 'tank', icon: 'https://static-ggc.gaijin.net/units/germ_tiger_improved.png' }];
  marketInLanguage({ 5: 'Tiger (Germany)' }, { vehicles: { germ_tiger: 'VI号戦車' }, names: {} }, { items: tank }, 'ja', () => 'ドイツ');
  assert.deepEqual(tank[0].names, { ja: 'VI号戦車 (ドイツ)' });
});

test('premium vehicles in the win rates take the name of the page language, else the English one', () => {
  const data = () => ({ premiums: { vehicles: [{ id: 'jp_type_90b_camo', name: '90 式战车 B 型', english: 'Type 90 (B) "Fuji"' }, { id: 'rdf', name: 'RDF 轻坦', english: 'RDF/LT' }, { id: 'old', name: '旧' }] } });
  const table = { vehicles: { jp_type_90b_camo: 'Typ 90 (B) "Fuji"' }, names: {} };
  assert.deepEqual(winratesInLanguage(table, data()).premiums.vehicles.map((v) => v.name), ['Typ 90 (B) "Fuji"', 'RDF/LT', '旧']);
  assert.equal(winratesInLanguage(null, data()).premiums.vehicles[0].name, 'Type 90 (B) "Fuji"', 'without the table the English name');
  assert.deepEqual(winratesInLanguage(null, { brackets: [] }), { brackets: [] });
});
