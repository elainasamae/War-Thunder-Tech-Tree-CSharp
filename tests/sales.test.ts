import test from 'node:test';
import assert from 'node:assert/strict';
import { modSale, packSale, saleNote, setSales, shortNumber, silverTotal, tooWide, vehicleSale, type Sales } from '../src/tree/sales';
import { vehiclePrice } from '../src/tree/storePrices';
import packs from '../src/tree/storePacks.json';
// @ts-expect-error The updater runs as a standalone JS module.
import { articleLines, generalSale, money, reduced, saleWindow, storeSales, updateStart, vehicleSales } from '../tools/update-sales.mjs';

const at = (text: string) => Date.parse(text + 'Z') / 1000;
const now = Math.floor(Date.now() / 1000);
const offer = (id: number, old: string, price: string, end = '1798801200') =>
  `data-cart-item-id="${id}"><div class="js-remain-time" data-remain-time-date="${end}"></div><b>-50%</b><span class="showcase-item-price__old">${old}</span><span class="showcase-item-price__new">${price}</span>`;

test('money is read in every currency of the store', () => {
  assert.deepEqual(['&pound;42.48', '10560DP', '1 234,56 €', '$1,234.50', '12,480', ''].map(money), [42.48, 10560, 1234.56, 1234.5, 12480, null]);
});

test('the store gives percentage and end of each offer', () => {
  const page = `<a href="?page=6&amp;category=WarThunderPacks">${offer(1, '&pound;64.99', '&pound;32.5')}${offer(2, '10560DP', '7392DP')}data-cart-item-id="3"><span class="showcase-item-price__default">6732DP</span>`;
  assert.deepEqual(storeSales(page), { count: 3, packs: { 1: [50, 1798801200], 2: [30, 1798801200] }, last: 6 });
});

test('the time of a sale gets the nearest year, also over New Year', () => {
  assert.deepEqual(saleWindow('When: From December 15th (11:00 GMT) until December 17th (11:00 GMT).', at('2026-12-15T09:00')), [at('2026-12-15T11:00'), at('2026-12-17T11:00')]);
  assert.deepEqual(saleWindow('From December 23rd (11:00 GMT) until January 1st(11:00 GMT)', at('2026-12-23T09:00')), [at('2026-12-23T11:00'), at('2027-01-01T11:00')]);
  assert.deepEqual(saleWindow('When: From January 2nd (09:00 GMT) until the end of the sale, January 5th (09:00 GMT).', at('2026-12-30T09:00')), [at('2027-01-02T09:00'), at('2027-01-05T09:00')]);
  assert.equal(saleWindow('When: soon', 0), null);
});

const fleet = [
  { id: 'spg', name: '▄GBT 155', tree: 'britain-ground', ge: 4880 },
  { id: 'other', name: 'Centurion', tree: 'britain-ground', ge: 7100 },
  { id: 'jet', name: 'JH-7A Prototype', tree: 'china-aviation', ge: 9800 },
  { id: 't62', name: 'T-62 N545', tree: 'china-ground', ge: 8730 },
  { id: 'gone', name: 'Rare One', tree: 'china-ground', ge: null },
];
const sale = (head: string, where: string, ...rest: string[]) => [head, 'When: From December 15th (11:00 GMT) until December 17th (11:00 GMT).', `Where: ${where} > Premium vehicles.`, ...rest];
const read = (lines: string[]) => vehicleSales(lines, fleet, at('2026-12-15T09:00'));

test('an announced discount has to agree with the regular price', () => {
  const time = [at('2026-12-15T11:00'), at('2026-12-17T11:00')];
  assert.deepEqual(read(sale('The GBT 155 has a 30% discount at 3,416 Golden Eagles!', 'Great Britain > Army', 'Unlike the Centurion, it is slow.')).sales, { spg: [30, ...time, 3416, 4880] });
  // The regular price after the sale is not a price of the sale.
  assert.deepEqual(read(sale('The JH-7A Prototype has a 30% discount for 6,860 Golden Eagles!', 'China > Aviation', 'Later at its regular price of 9,800 Golden Eagles.')), { sales: { jet: [30, ...time, 6860, 9800] }, open: [] });
  // Another spelling in the tree, and Cyrillic letters in the announcement.
  assert.deepEqual(Object.keys(read(sale('The Т-62 №545 is available at a 30% discount!', 'China > Army', '6,111 Golden Eagles')).sales), ['t62']);
  // Not on sale otherwise: the announcement itself names the regular price.
  assert.deepEqual(read(sale('The Rare One has a 50% discount for 2,000 Golden Eagles!', 'China > Army', 'Later at the usual price of 4,000 Golden Eagles.')).sales, { gone: [50, ...time, 2000, 4000] });
  // A price that does not fit, a wrong branch: nothing is shown, and the log says so.
  for (const lines of [sale('The GBT 155 has a 30% discount at 3,000 Golden Eagles!', 'Great Britain > Army'), sale('The GBT 155 has a 30% discount at 3,416 Golden Eagles!', 'Great Britain > Aviation')]) {
    const { sales, open } = read(lines);
    assert.deepEqual(sales, {});
    assert.equal(open.length, 1);
  }
});

test('a sale on everything leaves out the latest updates and squadron vehicles', () => {
  const lines = ['When: From December 17th (11:00 GMT) until December 23rd (11:00 GMT).', '50% discount on all vehicles for Silver Lions and Golden Eagles', 'Please note! Discounts do not apply to:', 'Vehicles released in the Third, Second’s and First major updates and their modifications', 'All Squadron Vehicles'];
  assert.deepEqual(generalSale(lines, at('2026-12-17T09:00')), { percent: 50, mods: 0, start: at('2026-12-17T11:00'), end: at('2026-12-23T11:00'), sl: true, ge: true, updates: ['Third', 'Second’s', 'First'], squadron: false });
  const more = [...lines.slice(0, 2), '30% discount on all modifications, talismans and backups', ...lines.slice(2)];
  assert.deepEqual([generalSale(more, at('2026-12-17T09:00')).percent, generalSale(more, at('2026-12-17T09:00')).mods], [50, 30]);
  // Modifications under a time of their own do not belong to the sale of the vehicles.
  assert.equal(generalSale([lines[0], lines[1], 'When: From December 24th (11:00 GMT) until December 25th (11:00 GMT).', '30% discount on all modifications'], at('2026-12-17T09:00')).mods, 0);
  const only = generalSale(['When: From December 17th (11:00 GMT) until December 23rd (11:00 GMT).', '50% discount on all modifications'], at('2026-12-17T09:00'));
  assert.deepEqual([only.percent, only.mods, only.sl, only.ge], [0, 50, false, false]);
  assert.equal(generalSale(['When: From December 17th (11:00 GMT) until December 23rd (11:00 GMT).', '50% discount on a Premium Account'], 0), null);
  const dates = ['2026-06-24', '2026-09-16', '2026-12-15'].flatMap((day) => Array(25).fill(day)).concat('2026-11-01', undefined);
  assert.equal(updateStart(dates, 2, at('2026-12-17T11:00')), '2026-09-16');
  assert.equal(updateStart(dates, 2, at('2026-10-23T11:00')), '2026-06-24');
  assert.equal(updateStart(dates, 9, at('2026-10-23T11:00')), null);
});

test('only the announcement itself is read, not the page around it', () => {
  assert.deepEqual(articleLines('<p>50% discount</p><div class="section section--narrow article"><h2>A&nbsp;sale</h2><p>One<br>two &amp; three</p><h3>Read more:</h3><p>Other</p>'), ['A sale', 'One', 'two & three']);
});

test('prices follow the running sales and return to normal by themselves', () => {
  const file = (change: Partial<Sales>): Sales => ({ checked: now, packs: {}, units: {}, all: null, ...change });
  const jet = { unit_id: 'jet', purchase_ge: 9800 };
  setSales(null);
  assert.equal(vehicleSale(jet, 'ge'), null);
  setSales(file({ units: { jet: [30, now - 5, now + 5, 6860, 9800], gone: [50, now - 5, now + 5, 2000, 4000], late: [30, now + 60, now + 90, 7, 10] } }));
  assert.deepEqual(vehicleSale(jet, 'ge'), { percent: 30, end: now + 5, now: 6860, full: 9800 });
  assert.equal(vehicleSale({ unit_id: 'gone', purchase_ge: null }, 'ge')?.full, 4000);
  assert.equal(vehicleSale({ unit_id: 'late', purchase_ge: 10 }, 'ge'), null);
  const all = { percent: 50, start: now - 5, end: now + 5, sl: true, ge: true, squadron: false, except: ['new'] };
  setSales(file({ all }));
  assert.equal(vehicleSale({ unit_id: 'a', purchase_sl: 1_010_000 }, 'sl')?.now, 505_000);
  assert.equal(vehicleSale({ unit_id: 'new', purchase_sl: 1_010_000 }, 'sl'), null);
  assert.equal(vehicleSale({ unit_id: 'a', purchase_sl: 700, premium_kind: 'squadron' }, 'sl'), null);
  assert.equal(vehicleSale({ unit_id: 'a', purchase_sl: 0 }, 'sl'), null);
  setSales(file({ all: { ...all, end: now - 1 } }));
  assert.equal(vehicleSale({ unit_id: 'a', purchase_sl: 700 }, 'sl'), null);
  // The store rounds half a cent up: 69.99 → 35.00.
  setSales(file({ packs: { 1: [50, now + 5], 2: [50, now - 5], 3: [15, 0] } }));
  assert.deepEqual([packSale('1', 6999)?.now, packSale('2', 6999), packSale('3', 4998)?.now, packSale('4', 1)], [3500, null, 4248, null]);
  setSales(file({ checked: now - 90000, packs: { 3: [15, 0] } }));
  assert.equal(packSale('3', 4998), null);
  assert.equal(reduced(4880, 30), 3416);
  setSales(null);
});

test('modifications follow the sale of their vehicle', () => {
  const all = { percent: 0, mods: 50, start: now - 5, end: now + 5, sl: false, ge: false, squadron: false, except: ['new'] };
  setSales({ checked: now, packs: {}, units: {}, all });
  assert.deepEqual(modSale({ unit_id: 'a' }, 23_000), { percent: 50, end: now + 5, now: 11_500, full: 23_000 });
  assert.equal(modSale({ unit_id: 'a' }, 0), null);
  assert.equal(modSale({ unit_id: 'new' }, 23_000), null);
  assert.equal(modSale({ unit_id: 'a', premium_kind: 'squadron' }, 23_000), null);
  // A sale on modifications alone leaves the vehicles at their price, and the other way round.
  assert.equal(vehicleSale({ unit_id: 'a', purchase_sl: 1000 }, 'sl'), null);
  setSales({ checked: now, packs: {}, units: {}, all: { ...all, percent: 50, mods: undefined, sl: true } });
  assert.equal(modSale({ unit_id: 'a' }, 23_000), null);
  setSales(null);
});

test('the total of a plan counts each vehicle at its price of today', () => {
  const plan = [{ unit_id: 'a', purchase_sl: 1_010_000 }, { unit_id: 'new', purchase_sl: 700_000 }, { unit_id: 'b', purchase_sl: 200_000, premium_kind: 'squadron' as const }, { unit_id: 'free', purchase_sl: 0 }, { unit_id: 'pack', purchase_sl: null }];
  setSales(null);
  assert.equal(silverTotal(plan), 1_910_000);
  setSales({ checked: now, packs: {}, units: {}, all: { percent: 50, start: now - 5, end: now + 5, sl: true, ge: true, squadron: false, except: ['new'] } });
  assert.equal(silverTotal(plan), 505_000 + 700_000 + 200_000);
  setSales(null);
});

test('long prices get a short, exact form', () => {
  assert.deepEqual([1_020_000, 505_000, 52_500, 9_900].map((n) => shortNumber(n, 'zh-CN')), ['102万', '50.5万', '5.25万', '9,900']);
  assert.deepEqual([1_020_000, 505_000, 52_500, 9_900].map((n) => shortNumber(n, 'en')), ['1.02M', '505K', '52.5K', '9,900']);
  assert.equal(shortNumber(1_020_000, 'de'), '1,02M');
  assert.equal(tooWide(11_000, 22_000, 11_000), false);
  assert.equal(tooWide(33_000, 105_000, 52_500), true);
});

test('a pack on sale shows both prices in every language', () => {
  setSales({ checked: now, packs: { 12205: [50, now + 3600] }, units: {}, all: null });
  const price = vehiclePrice({ unit_id: packs.units['12205'][0] }, 'zh-CN');
  assert.equal(price?.kind, 'pack');
  assert.equal(price?.kind === 'pack' && price.was, '$' + packs.prices['12205'].toFixed(2));
  assert.equal(price?.amount, '$' + (Math.round(Math.round(packs.prices['12205'] * 100) / 2) / 100).toFixed(2));
  for (const locale of ['zh-CN', 'zh-TW', 'en', 'de', 'fr', 'es', 'ru', 'pt-BR', 'ja', 'ko', 'pl']) assert.match(saleNote({ percent: 50, end: now + 3600, now: 1, full: 2 }, locale), /^−50% · .+\d/);
  setSales(null);
});
