import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { keysIn } from '../src/shared/build-page-messages.mjs';

const json = (file) => JSON.parse(readFileSync(new URL(`../src/shared/${file}`, import.meta.url), 'utf8'));

test('a text belongs to a page when every fixed part of it stands in the code', () => {
  const messages = { 反馈: 'a', '已发送 {0} 条': 'b', '已发送 {0} 份': 'c', '{0}': 'd' };
  assert.deepEqual(keysIn("uiText('反馈'); uiText(`已发送 ${n} 条`)", messages), ['反馈', '已发送 {0} 条']);
});

test('the account and feedback texts equal those of the whole site in every language', () => {
  const files = readdirSync(new URL('../src/shared/page-texts/', import.meta.url));
  assert.equal(files.length, 20);
  for (const file of files) {
    const [, language] = file.match(/^(?:account|feedback)\.(.+)\.json$/);
    const all = json(`site-messages.${language}.json`), own = json(`page-texts/${file}`);
    assert.ok(Object.keys(own).length > 100, file);
    for (const [key, text] of Object.entries(own)) assert.equal(text, all[key], `${file}: ${key}`);
  }
});
