import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createMarketNames, MARKET_LANGUAGES } from '../src/self-host/market-names';

test('market names: all languages once, then one stale language per round; sold-out items keep their name', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'market-names-')), file = join(folder, 'names.json'), asked: string[] = [];
  let listed = ['a', 'b'];
  const options = { file, log: () => {}, fetchNames: async (language: string) => { asked.push(language); return new Map(listed.map((key) => [key, `${language} ${key}`])); } };
  try {
    const names = createMarketNames(options), hour = 3600_000;
    await names.update(['a', 'b'], hour);
    assert.deepEqual(asked, Object.values(MARKET_LANGUAGES));
    asked.length = 0;
    await names.update(['a', 'b'], 2 * hour);
    assert.deepEqual(asked, []);
    listed = ['b', 'c'];
    await names.update(['a', 'b', 'c'], 8 * hour); // a new item: earlier than after a day
    assert.deepEqual(asked, ['en_US']);
    const again = createMarketNames(options); // read back from the file
    const items = [{ id: 1, key: 'a', name: '甲' }, { id: 3, key: 'c', name: '丙' }, { id: 4, key: 'd', name: '丁' }, { id: 5, key: 'b', name: 'ru_RU b' }];
    assert.deepEqual(again.byId('ru', items), { 1: 'ru_RU a', 3: 'en_US c' });
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test('a failure in one language keeps what was fetched', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'market-names-'));
  try {
    const names = createMarketNames({ file: join(folder, 'names.json'), log: () => {}, fetchNames: async (language) => { if (language === 'de_DE') throw Error('HTTP_502'); return new Map([['a', language]]); } });
    await assert.rejects(names.update(['a']), /HTTP_502/);
    assert.deepEqual(names.byId('en', [{ id: 1, key: 'a', name: '甲' }]), { 1: 'en_US' });
  } finally {
    rmSync(folder, { recursive: true });
  }
});
