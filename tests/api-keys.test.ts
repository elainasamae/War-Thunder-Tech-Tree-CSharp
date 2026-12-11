import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApiKeyGate, hashKey } from '../src/self-host/api-keys';

const origins = ['https://wtwiki.pw', 'https://www.wtwiki.pw'];
const setup = (mode: 'warn' | 'enforce') => {
  const dir = mkdtempSync(join(tmpdir(), 'wt-keys-'));
  const file = join(dir, 'keys.json');
  writeFileSync(file, JSON.stringify({ keys: [
    { id: 'bot', name: 'QQ bot', hash: hashKey('wtk_good') },
    { id: 'old', name: 'old', hash: hashKey('wtk_old'), disabled: true },
  ] }));
  return { gate: createApiKeyGate({ file, mode, origins }), done: () => rmSync(dir, { recursive: true, force: true }) };
};
const h = (init: Record<string, string>) => new Headers(init);

test('programs need a valid key; the site pages and signed-in endpoints do not', async () => {
  const { gate, done } = setup('enforce');
  try {
    const keyed = h({ 'x-api-key': 'wtk_good' });
    assert.deepEqual(gate('/api/vehicles/search', keyed), { client: 'bot' });
    assert.equal(keyed.get('x-api-key'), null, 'the key never reaches the handlers');
    const bearer = h({ authorization: 'Bearer wtk_good' });
    assert.deepEqual(gate('/api/replays', bearer), { client: 'bot' });
    assert.equal(bearer.get('authorization'), null, 'program API keys are still stripped');
    const bare = gate('/api/vehicles/search', h({}));
    assert.equal(bare.refuse?.status, 401);
    assert.equal((await bare.refuse!.json()).code, 'API_KEY_REQUIRED');
    for (const key of ['wtk_bad', 'wtk_old']) {
      const refused = gate('/api/weapons/search', h({ 'x-api-key': key }));
      assert.equal((await refused.refuse!.json()).code, 'API_KEY_INVALID');
    }
    // The site's own pages.
    assert.deepEqual(gate('/api/replays', h({ 'sec-fetch-site': 'same-origin' })), {});
    assert.deepEqual(gate('/api/replays/track', h({ referer: 'https://wtwiki.pw/replays/?nickname=x' })), {});
    assert.deepEqual(gate('/api/uid/blacklist', h({ origin: 'https://www.wtwiki.pw' })), {});
    assert.ok(gate('/api/replays', h({ referer: 'https://wtwiki.pw.evil.example/' })).refuse);
    assert.ok(gate('/api/replays', h({ 'sec-fetch-site': 'cross-site' })).refuse);
    // Endpoints with their own sign-in, and the extension.
    for (const path of ['/api/accounts/session', '/api/binding', '/api/replays/admin/session', '/api/replays/sync', '/api/uid/admin']) {
      const own = h({ authorization: 'Bearer scoped-fixture', 'x-api-key': 'wtk_bad' });
      assert.deepEqual(gate(path, own), {}, path);
      assert.equal(own.get('authorization'), 'Bearer scoped-fixture', path);
      assert.equal(own.get('x-api-key'), null, path);
    }
  } finally {
    done();
  }
});

test('warn mode lets keyless programs through with a notice; a wrong key is still refused', () => {
  const { gate, done } = setup('warn');
  try {
    assert.ok(gate('/api/vehicles/info', h({})).notice?.['X-API-Key-Notice']);
    assert.ok(gate('/api/vehicles/info', h({ 'x-api-key': 'wtk_bad' })).refuse);
    assert.deepEqual(gate('/api/vehicles/info', h({ 'x-api-key': 'wtk_good' })), { client: 'bot' });
  } finally {
    done();
  }
});
