import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTreeImageHandler, inlineSvgStyles, parseTreeImageQuery } from '../src/self-host/tree-image';

const countries = ['usa', 'germany'];
// 1 × 1 PNG standing in for the encyclopedia pictures.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('queries are checked and defaulted; ground modes stand in for ground-battle air modes', () => {
  const q = parseTreeImageQuery(new URLSearchParams('selected=us_m2a4,us_m2a4, us_m3_stuart'), countries);
  assert.ok(typeof q !== 'string');
  assert.deepEqual([q.country, q.type, q.mode, q.theme, q.scale, q.width, q.chinese, q.special], ['usa', 'ground', 'rb', 'dark', 1.5, 1390, true, true]);
  assert.deepEqual(q.selected, ['us_m2a4', 'us_m3_stuart']);
  const air = parseTreeImageQuery(new URLSearchParams('type=aviation&mode=trb'), countries);
  assert.ok(typeof air !== 'string' && air.mode === 'trb');
  const ground = parseTreeImageQuery(new URLSearchParams('type=ground&mode=tsb&lang=en&special=0'), countries);
  assert.ok(typeof ground !== 'string' && ground.mode === 'sb' && !ground.chinese && !ground.special);
  // Naval battles have no simulator mode.
  const ship = parseTreeImageQuery(new URLSearchParams('type=ship&mode=sb'), countries);
  assert.ok(typeof ship !== 'string' && ship.type === 'ship' && ship.mode === 'rb');
  for (const bad of ['country=xx', 'type=fleet', 'mode=x', 'theme=pink', 'scale=3', 'width=100', 'selected=../x'])
    assert.equal(typeof parseTreeImageQuery(new URLSearchParams(bad), countries), 'string', bad);
});

test('flag class styles become inline styles the SVG renderer understands', () => {
  const svg = '<svg><defs><style>.a, .b { fill: #fff; } .b { opacity: .5 }</style></defs><path class="a"/><rect class="b a"/></svg>';
  assert.equal(inlineSvgStyles(svg), '<svg><defs></defs><path style="fill: #fff;"/><rect style="fill: #fff;opacity: .5;fill: #fff;"/></svg>');
});

test('the API draws the tree from the release files as a JPEG, caches it and limits clients', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'wt-tree-image-'));
  try {
    let fetched = 0;
    const handler = createTreeImageHandler({
      dataDir: 'Data',
      fontDirs: ['artifacts/fonts'],
      pictureDir: dir,
      fetcher: (async () => {
        fetched++;
        return new Response(png, { headers: { 'Content-Type': 'image/png' } });
      }) as typeof fetch,
    });
    const get = (query: string, ip = '1.1.1.1') => handler(new Request(`https://wtwiki.pw/api/tree/image?${query}`, { headers: { 'CF-Connecting-IP': ip } }));
    const first = await get('country=usa&type=helicopter&selected=ah_1g,unknown_vehicle&scale=1');
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('Content-Type'), 'image/jpeg');
    assert.equal(first.headers.get('X-Cache'), 'MISS');
    assert.equal(first.headers.get('X-Selected-Count'), '1');
    const bytes = new Uint8Array(await first.arrayBuffer());
    assert.deepEqual([bytes[0], bytes[1]], [0xff, 0xd8]);
    assert.ok(fetched > 0);
    // Pictures are kept on disk; the same query is answered from the cache.
    const again = await get('country=usa&type=helicopter&selected=ah_1g,unknown_vehicle&scale=1');
    assert.equal(again.headers.get('X-Cache'), 'HIT');
    const png2 = await get('country=usa&type=helicopter&scale=1&format=png&theme=light');
    assert.equal(png2.headers.get('Content-Type'), 'image/png');
    // Bad queries and too many new images from one client.
    assert.equal((await get('country=nowhere')).status, 400);
    for (let i = 0; i < 10; i++) await get(`country=usa&type=helicopter&scale=1&width=${1000 + i}`, '2.2.2.2');
    const limited = await get('country=usa&type=helicopter&scale=1&width=1500', '2.2.2.2');
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get('Retry-After'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('missing data is reported, not thrown', async () => {
  const handler = createTreeImageHandler({ dataDir: 'no-such-folder', fontDirs: [], pictureDir: tmpdir() });
  const response = await handler(new Request('https://wtwiki.pw/api/tree/image'));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'DATA_UNAVAILABLE');
});
