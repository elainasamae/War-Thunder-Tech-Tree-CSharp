import assert from 'node:assert/strict';
import test from 'node:test';
import { build, sameDesignation, splitEnglish, kindName } from '../tools/build-language-names.mjs';

const row = (en, own = {}) => ({ en, zh: '', de: en, es: en, fr: en, ja: en, ko: en, pl: en, pt: en, ru: en, 'zh-TW': en, ...own });
const make = (rows, options = {}) => build({ units: new Map(), tables: [new Map(rows)], vehicleIds: [], english: {}, texts: [], messages: {}, ...options }).result;

test('a translation that names another weapon is refused', () => {
  assert.equal(sameDesignation('HJ-8L missiles', 'Misiles HJ-8H'), false);
  assert.equal(sameDesignation('Kh-25MP missile', 'Управляемая ракета Х-25МП'), true);
  assert.equal(sameDesignation('IS-2 No.321', 'IS-2 n.º 321'), true);
});
test('Polish spellings of Soviet designations are the same weapon, in Polish only', () => {
  for (const [english, polish] of [['Yak-9T', 'Jak-9T'], ['KV-1 (L-11)', 'KW-1 (Ł-11)'], ['IL-28Sh', 'Ił-28Sz'], ['Mi-8AMTSh-VN', 'Mi-8AMTSz-WN'], ['Yer-2 (M-105)', 'Jer-2 M-105'], ['Strela-10M2', 'Strieła-10M2']]) {
    assert.equal(sameDesignation(english, polish, 'pl'), true, polish);
  }
  assert.equal(sameDesignation('Yak-9T', 'Jak-9T', 'de'), false);
  assert.equal(sameDesignation('Yak-9T', 'Jak-9P', 'pl'), false);
  assert.equal(sameDesignation('AH-129D', 'AW129D', 'pl'), false);
});
test('ids that differ only in case keep their own names', () => {
  const units = new Map([['fw-190a-5_shop', row('Fw 190 A-5/U12', { ru: 'Фв 190 А-5/U12' })], ['fw-190A-5_shop', row('Fw 190 A-5', { ru: 'Фв 190 А-5' })]]);
  assert.equal(make([], { units, vehicleIds: ['fw-190a-5'], english: { 'fw-190a-5': 'Fw 190 A-5/U12' } }).ru.vehicles['fw-190a-5'], 'Фв 190 А-5/U12');
});
test('names come from the game table, in the script of the language', () => {
  const result = make([['weapons/a', row('100 kg bomb', { zh: '100 千克炸弹', de: '100 kg Bombe', ru: '100-кг бомба' })], ['weapons/b', row('T-10M gun', { de: 'Т-10М Kanone' })], ['r_73', row('R-73', { ru: 'Р-73' })]], { texts: ['100 kg bomb', '100 千克炸弹', 'T-10M gun', 'R-73'] });
  assert.equal(result.de.names['100 kg bomb'], '100 kg Bombe');
  assert.equal(result.en.names['100 千克炸弹'], '100 kg bomb');
  // The table's own name has Cyrillic letters: the designation with the language's word for the kind instead.
  assert.equal(result.de.names['T-10M gun'], 'T-10M Geschütz');
  assert.equal(result.ru.names['R-73'], 'Р-73');
});
test('two vehicles told apart in English keep their difference', () => {
  const units = new Map([['a_shop', row('Fw 190 A-5')], ['b_shop', row('Fw 190 A-5/U12', { de: 'Fw 190 A-5' })], ['c_shop', row('Tiger H1', { de: 'Panzer Tiger' })]]);
  const { de } = make([], { units, vehicleIds: ['a', 'b', 'c'], english: { a: 'Fw 190 A-5', b: 'Fw 190 A-5/U12', c: 'Tiger H1' } });
  assert.deepEqual(de.vehicles, { c: 'Panzer Tiger' });
});
test('texts put together by the site are taken apart', () => {
  assert.deepEqual(splitEnglish('A + B'), ['A', 'B']);
  assert.deepEqual(splitEnglish('Ardennes (Winter)'), ['Ardennes', 'Winter']);
  assert.deepEqual(splitEnglish('Battle #2'), ['Battle']);
});
test('weapons and mission titles the game has no name for are put together from its words', () => {
  assert.equal(kindName('fr', 'GB6A cluster missile'), 'Missile à sous-munitions GB6A');
  assert.equal(kindName('ru', 'PL-10 air-to-air missiles'), 'Управляемые ракеты воздух-воздух PL-10');
  assert.equal(kindName('de', '500 kg PD500 armor-piercing bomb'), undefined);
  assert.equal(kindName('de', 'Torpedo'), undefined);
  const result = make([['m/ad', row('[Air Domination]', { zh: '【空域控制】', de: '[Luftüberlegenheit]' })], ['location/a', row('Afghanistan', { zh: '阿富汗', de: 'Afghanistan' })], ['m/b', row('[Operation] Near East', { zh: '【军事行动】近东', de: '[Operation] Naher Osten' })]],
    { texts: ['【空域控制】阿富汗', '【军事行动】近东（轻型载具）', '【空域控制】月球'], messages: { de: { 轻型载具: 'leichte Fahrzeuge' } } });
  assert.equal(result.de.names['【空域控制】阿富汗'], '[Luftüberlegenheit] Afghanistan');
  assert.equal(result.de.names['【军事行动】近东（轻型载具）'], '[Operation] Naher Osten (leichte Fahrzeuge)');
  assert.equal(result.de.names['【空域控制】月球'], undefined);
});
