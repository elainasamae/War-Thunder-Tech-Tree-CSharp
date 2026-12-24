import test from 'node:test';
import assert from 'node:assert/strict';
import { beltTable, complete, decides, kinds, officialTables, pagesFor, plausible, signature } from '../tools/official-ammunition-tables.mjs';
import { ownTable } from '../tools/build-weapon-usage.mjs';

const DISTANCES = [10, 100, 500, 1000, 1500, 2000];
const table = (values) => DISTANCES.map((distance_m, i) => ({ distance_m, by_angle: { 0: values[i], 30: Math.round(values[i] * 0.9), 60: Math.round(values[i] * 0.4) } }));
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// The structure of a unit page: weapons one after another, each with its shells or belts; the tables are popovers.
const rows = (values) => '<table><tr><th>Distance / Angle of attack</th><th>0°</th><th>30°</th><th>60°</th></tr>'
  + table(values).map((r) => `<tr><th class="x">${r.distance_m.toLocaleString('en-US')} m</th><td>${r.by_angle[0]}</td><td>${r.by_angle[30]}</td><td>${r.by_angle[60]}</td></tr>`).join('') + '</table>';
const belt = (name, filling, values) => `<tr><td><button data-feature-popover="${escape(`<div data-bs-content="${escape(rows(values))}"></div>`)}">${name}</button></td><td style="x">${filling}</td><td>${values[0]}</td></tr>`;
const weapon = (title, list) => `<div class="game-unit_weapon"><span class="game-unit_weapon-title">${title}</span><div class="game-unit_belts mt-2">${list}</div></div>`;
const beltList = (...belts) => `<div>Available belts</div><table class="game-unit_belt-list">${belts.join('')}</table>`;
const page = (...weapons) => `<div id="specification"></div><div id="weapon" class="x">${weapons.join('')}</div><div id="economy"></div>`;

const APDS = [82, 81, 79, 75, 72, 69], HE = [8, 8, 7, 5, 4, 3];
const bmp2 = page(
  weapon('9M113 launcher', '<table></table>'),
  weapon('30 mm 2A42 cannon', beltList(belt('30 mm APDS', 'APDS/APDS/APDS/APDS/HEF-T', APDS), belt('Default', 'HEF-T/AP-T', [65, 63, 53, 44, 36, 29]))),
  weapon('7.62 mm PKT machine gun', beltList(belt('Default', 'API-T/BALL', [13, 12, 7, 4, 3, 3]))),
);

test('every weapon of a page is read, not only the first', () => {
  const tables = officialTables(bmp2);
  assert.deepEqual(tables.map((t) => [t.weapon, t.belt, t.name]), [
    ['30 mm 2A42 cannon', true, '30 mm APDS'], ['30 mm 2A42 cannon', true, 'Default'], ['7.62 mm PKT machine gun', true, 'Default']]);
  assert.deepEqual(tables[0].table, table(APDS));
  assert.ok(tables.every((t) => complete(t.table)));
  assert.deepEqual(officialTables('<div id="economy"></div>'), []);
});

test('a belt is found by its name and round types, whatever their order; two different ones are no answer', () => {
  const tables = officialTables(bmp2);
  assert.deepEqual(beltTable(tables, { weapon: '30 mm 2A72 cannon', name: '30 mm APDS', type: 'HEF-T/APDS' }), table(APDS));
  assert.equal(beltTable(tables, { weapon: 'x', name: '30 mm APDS', type: 'AP-T/HEF-T' }), undefined);
  const twins = [{ belt: true, weapon: 'A', name: 'Default', type: 'AP/HE', table: table(APDS) }, { belt: true, weapon: 'B', name: 'Default', type: 'AP/HE', table: table(HE) }];
  assert.equal(beltTable(twins, { weapon: 'C', name: 'Default', type: 'HE/AP' }), undefined);
  assert.deepEqual(beltTable(twins, { weapon: 'B', name: 'Default', type: 'HE/AP' }), table(HE));
});

test('belts with the same rounds share a table; another mass or velocity is another round', () => {
  const round = (name, mass, speed) => ({ name, type: name, projectile_mass: mass, muzzle_velocity: speed });
  const a = [round('M791', '134 g', '1,345 m/s'), round('M791', '134 g', '1,345 m/s'), round('M792', '185 g', '1,100 m/s')];
  assert.equal(signature(a), signature([a[2], a[0]]));
  assert.notEqual(signature(a), signature([round('M791', '134 g', '1,355 m/s'), a[2]]));
  assert.equal(kinds('APDS/HE/APDS'), 'APDS/HE');
});

test('an official table has to fit the rounds the game files describe', () => {
  // A round left out: the belt cannot be weaker than the others, and may be any amount stronger.
  assert.ok(plausible(table(APDS), table(HE), true));
  assert.ok(!plausible(table(HE), table(APDS), true));
  // Only the drag is approximate: the muzzle values agree, the distant ones need not.
  assert.ok(plausible(table([34, 32, 26, 21, 18, 16]), table([34, 32, 24, 17, 12, 8]), false));
  assert.ok(!plausible(table([50, 46, 34, 23, 16, 11]), table([34, 32, 24, 17, 12, 8]), false));
  assert.ok(!plausible(table(APDS).slice(1), table(HE), true));
  assert.ok(plausible(table(APDS), [], true));
});

test('a belt is official when one official round decides it at every distance and angle', () => {
  assert.equal(decides(table(APDS), table(APDS)), true);
  assert.equal(decides(table(APDS), table(APDS.map((v, i) => (i === 5 ? v + 1 : v)))), false);
  assert.equal(decides(table(HE), table(APDS)), false);
  assert.equal(decides(undefined, table(APDS)), false);
  assert.equal(decides(table(APDS), []), false);
});

test('as few pages as possible are read', () => {
  const wanted = new Map([['a', new Set(['1'])], ['b', new Set(['1', '2', '3'])], ['c', new Set(['3', '4'])]]);
  assert.deepEqual(pagesFor(wanted, ['1', '2', '3', '4']), ['b', 'c']);
  assert.deepEqual(pagesFor(wanted, ['1'], new Set(['b'])), ['a']);
  assert.deepEqual(pagesFor(wanted, ['5']), []);
});

test('a belt table counts only for the round that decides it', () => {
  const mixed = { belt: true, name: '30 mm HEI', rounds: [{ name: '30 mm HEI', type: 'HEF-I' }, { name: '30 mm AP-T', type: 'AP-T' }] };
  assert.equal(ownTable(mixed, '30 mm HEI'), false);
  assert.equal(ownTable(mixed, '30 mm AP-T'), true);
  assert.equal(ownTable({ belt: true, rounds: [{ name: 'API-T', type: 'API-T' }, { name: 'BS-41', type: 'AP-I(c)' }] }, 'API-T'), false);
  assert.equal(ownTable({ belt: true, rounds: [{ name: 'HE', type: 'HEF' }, { name: 'HE-T', type: 'HEF-T' }] }, 'HE'), true);
  assert.equal(ownTable({ belt: true, rounds: [{ name: 'DM23', type: 'APDS' }] }, 'DM23'), true);
  assert.equal(ownTable({ name: '3BM42' }, '3BM42'), true);
  assert.equal(ownTable(undefined, 'x'), false);
});
