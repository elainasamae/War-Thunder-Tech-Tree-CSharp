import assert from 'node:assert/strict';
import test from 'node:test';
import { localFormat } from '../src/shared/local-format.ts';

const spaces = (text: string) => text.replace(/[\u00a0\u202f]/g, '_');
const show = (language: Parameters<typeof localFormat>[0], text: string, raw = false) => spaces(localFormat(language, raw).text(text));

test('numbers, units and percent signs follow the language', () => {
  assert.equal(show('de', '1,478 m/s · 42.4 t · 57.9%'), '1.478 m/s · 42,4 t · 57,9_%');
  assert.equal(show('ru', '1,478 m/s · 42.4 t · 57.9%'), '1_478 м/с · 42,4 т · 57,9_%');
  assert.equal(show('fr', '6,300 SL · 57.9%'), '6_300 SL · 57,9_%');
  assert.equal(show('pl', '1,478 m · 12,345 m · 57.9%'), '1478 m · 12_345 m · 57,9%');
  assert.equal(show('pt', '1,478 m/s · 57.9%'), '1.478 m/s · 57,9%');
  assert.equal(show('es', '12,345.6 kg'), '12.345,6 kg');
  for (const language of ['en', 'ja', 'ko', 'zh-TW'] as const) assert.equal(show(language, '1,478 m/s · 42.4 t · 57.9%'), '1,478 m/s · 42.4 t · 57.9%');
  assert.equal(show('ru', '9.2 hp/t, 238 kg/m², 11 °/s, 0.5–40 GHz, 2,900 RP'), '9,2 л. с./т, 238 кг/м², 11 °/с, 0,5–40 ГГц, 2_900 ОИ');
  assert.equal(show('de', '9.2 hp/t · 2,900 RP'), '9,2 PS/t · 2.900 FP');
  for (const name of ['RB24J', 'Rh120 L/44', 'su_kab_1500l.blkx', '100mm d10s cannon', 'Bf 109 G-6']) assert.equal(show('ru', name), name);
});

test('ranges and lists take the unit behind the last number', () => {
  assert.equal(show('de', '10.88 – 11.22 t'), '10,88 – 11,22 t');
  assert.equal(show('de', '3.7x–4.0x'), '3,7x–4,0x');
  assert.equal(show('ru', 'Курсовые ленты 12.7 мм → Новые 12.7-мм пулемёты'), 'Курсовые ленты 12,7 мм → Новые 12,7-мм пулемёты');
  assert.equal(show('de', '7.7–12.7 mm'), '7,7–12,7 mm');
  assert.equal(show('de', '70° × 15.75° / 30° × 15.75°'), '70° × 15,75° / 30° × 15,75°');
  assert.equal(show('en', '67.5 ° · 25.6 °/s'), '67.5° · 25.6 °/s');
});

test('battle ratings, names, versions and raw values stay', () => {
  for (const text of ['12.3', '3.3–13.3', '1.0–2.0', 'BR 7.7+', '12.0+', 'VK 30.02 (M)', 'A-12.7', 'Sprgr. L/4.5', '2.63.0.32', '[0.23,0.1,2]', 'Leopard 2A6', 'Abwurftank (1.300 Liter)', 'su_fab_1000m_43.blkx', '23.12.2026, 01:55:48']) assert.equal(show('de', text), text);
  assert.equal(show('de', '0.3048', true), '0.3048');
  assert.equal(show('de', '0.3048 m', true), '0,3048 m');
  assert.equal(show('de', '-0.8'), '-0,8');
  assert.equal(show('de', '156.5'), '156,5');
  assert.equal(show('de', 'Frankreich · 6.0–7.0 · 57.9%'), 'Frankreich · 6.0–7.0 · 57,9_%');
});

test('a text already in the language does not change again', () => {
  for (const language of ['de', 'ru', 'fr', 'es', 'pl', 'pt'] as const) {
    const format = localFormat(language);
    for (const text of ['1,478 m/s · 2.654 t', '57.9%', '$1,279.99', '2026-12-17', '12.7 mm', '13,416.4']) {
      const once = format.text(text);
      assert.equal(format.text(once), once, `${language} ${text}`);
    }
  }
  assert.equal(show('de', '12,7 mm · zwischen 0 und 25.000 m'), '12,7 mm · zwischen 0 und 25.000 m');
});

test('the source number of a written one', () => {
  const format = localFormat('ru');
  assert.equal(format.source(format.numbers('2 × 12.7 mm M2, 1,478 m')), '2 × 12.7 mm M2, 1,478 m');
});

test('prices, dates and marks', () => {
  assert.equal(show('de', 'Paket · $79.99 · 2026-12-17'), 'Paket · 79,99_$ · 17.12.2026');
  assert.equal(show('ru', '$1,280'), '1_280_$');
  assert.equal(show('en', '$79.99 · 2026-12-17'), '$79.99 · 17/12/2026');
  assert.equal(show('ja', '2026-12-17'), '2026/12/17');
  assert.equal(show('en', 'game-2026-12-17.zip'), 'game-2026-12-17.zip');
  assert.equal(show('ru', 'C–J（0.5–20 GHz）'), 'C–J (0,5–20 ГГц)');
  assert.equal(show('en', 'X、Y at 0.89、0.00'), 'X, Y at 0.89, 0.00');
  assert.equal(show('de', '-50° ～ 90°'), '-50° – 90°');
  assert.equal(show('ja', '（0.5）、'), '（0.5）、');
  assert.equal(show('ko', 'C–J（0.5–20 GHz）'), 'C–J(0.5–20 GHz)');
  assert.equal(show('en', 'near B3  · runway'), 'near B3 · runway');
  assert.equal(show('en', '队伍（1）'), '队伍（1）');
});

test('numbers and dates the page formats itself', () => {
  const number = Number.prototype.toLocaleString, dates = (['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'] as const).map((name) => [name, Date.prototype[name]] as const);
  try {
    const format = localFormat('de');
    format.install();
    assert.equal((1478.5).toLocaleString('zh-CN'), '1.478,5');
    assert.equal(format.text(`${(1046).toLocaleString('zh-CN')} kg`), '1.046 kg');
    assert.equal(new Date('2026-12-17T12:00:00Z').toLocaleDateString('zh-CN', { timeZone: 'UTC' }), '17.12.2026');
    assert.equal(new Date('2026-12-17T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC' }), '12/17/2026');
  } finally {
    Number.prototype.toLocaleString = number;
    for (const [name, format] of dates) Date.prototype[name] = format as never;
  }
});
