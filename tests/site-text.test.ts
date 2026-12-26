import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The page language is read once, when the module loads: these tests see it as an English page.
Object.assign(globalThis, { window: { location: { href: 'https://wtwiki.pw/en/tree/', pathname: '/en/tree/' }, fetch: async () => new Response('{}', { status: 404 }) } });
const { addSiteMessages, siteLanguage, uiText } = await import('../src/shared/site-language');
const json = (file: string) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
addSiteMessages(json('src/shared/site-messages.en.json'));

test('lists are translated part by part, with the separators of the language', () => {
  assert.equal(siteLanguage, 'en');
  assert.equal(uiText('复合装甲、激光告警系统'), `${uiText('复合装甲')}, ${uiText('激光告警系统')}`);
  assert.equal(uiText('123 g · 838 m/s · 装药 6 g'), '123 g · 838 m/s · Explosive charge 6 g');
  assert.equal(uiText('备弹 200 发 · 射速 900 发/分'), `${uiText('备弹 200 发')} · ${uiText('射速 900 发/分')}`);
  assert.equal(uiText('水平 360°，俯仰 ±45°'), 'Horizontal 360°, elevation ±45°');
});

test('a text without a translation stays as it is', () => {
  for (const text of ['甲乙丙丁', '甲、乙', '甲 + 乙']) assert.equal(uiText(text), text);
});

test('names loaded later join, the strings of the site win', () => {
  addSiteMessages({ '20 毫米 测试 机炮': '20 mm Test cannon', 测试导弹: 'Test missile', 装药量: 'wrong' });
  assert.equal(uiText('20 毫米 测试 机炮 + 测试导弹'), '20 mm Test cannon + Test missile');
  assert.equal(uiText('装药量'), 'Explosive mass');
});

test('every support equipment text has a translation', () => {
  const missing = new Set<string>();
  const check = (value: unknown): void => {
    if (typeof value === 'string') { if (/\p{Script=Han}/u.test(uiText(value))) missing.add(value); }
    else if (Array.isArray(value)) value.forEach(check);
    else if (value && typeof value === 'object') for (const [key, entry] of Object.entries(value)) if (!/^(source|note|evidence|id)/.test(key)) check(entry);
  };
  check(json('Data/vehicle-auxiliary-equipment.json').vehicles);
  assert.deepEqual([...missing], []);
});

test('count phrases take the form of their number', () => {
  assert.equal(uiText('最近 1 场'), 'Last 1 battle');
  assert.equal(uiText('最近 20 场'), 'Last 20 battles');
  assert.equal(uiText('近 60 天 · 1 场回放'), 'Last 60 days · 1 replay');
});

test('one ending for several weapons', () => {
  assert.equal(uiText('7.62 mm GShG-7.62 machine gun + 12.7 mm YaK-B machine gun 挂点 5 参数'), '7.62 mm GShG-7.62 machine gun + 12.7 mm YaK-B machine gun, pylon 5: parameters');
});
