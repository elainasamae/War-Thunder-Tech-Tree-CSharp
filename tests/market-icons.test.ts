import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { createMarketIcons, iconSource } from '../src/self-host/market-icons';

const icons: Record<number, string | null> = {
  1: 'https://static-ggc.gaijin.net/units/fr_amx_elc_901.png',
  2: 'https://wt-ugc.cdn.gaijin.net/th/zp/broken.icon.jpg',
  3: 'http://169.254.169.254/latest/meta-data',
};
const pool = {
  async execute(_sql: string, values: unknown[]): Promise<[unknown, unknown]> {
    const id = Number(values[0]);
    return [id in icons ? [{ icon: icons[id] }] : [], []];
  },
};
const png = async (w: number, h: number) => {
  const canvas = createCanvas(w, h);
  canvas.getContext('2d').fillRect(0, 0, w, h);
  return canvas.encode('png');
};

test('only the market CDNs are picture sources', () => {
  assert.equal(iconSource('https://static-ggc.gaijin.net/units/a.png'), 'https://static-ggc.gaijin.net/units/a.png');
  assert.equal(iconSource('https://cdn-live.warthunder.com/uploads/x/Cover.jpg'), 'https://cdn-live.warthunder.com/uploads/x/Cover.jpg');
  for (const bad of ['http://static-ggc.gaijin.net/a.png', 'https://static-ggc.gaijin.net:8443/a.png', 'https://user@wt-ugc.cdn.gaijin.net/a', 'https://evil.example/a.png', 'not a url', null])
    assert.equal(iconSource(bad), null);
});

test('pictures are shrunk once, kept on disk and failures are not retried at once', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'market-icons-'));
  const fetched: string[] = [];
  const source = await png(440, 200);
  const handler = createMarketIcons({
    pool,
    dir,
    fetcher: (async (url: string) => {
      fetched.push(url);
      return url.endsWith('broken.icon.jpg') ? new Response('gone', { status: 404 }) : new Response(new Uint8Array(source));
    }) as typeof fetch,
  });
  const get = (id: string) => handler(new Request(`https://wtwiki.pw/api/market/icon?id=${id}`));
  try {
    const first = await get('1');
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('Content-Type'), 'image/webp');
    const image = await loadImage(Buffer.from(await first.arrayBuffer()));
    assert.deepEqual([image.width, image.height], [96, 72]);
    assert.equal((await get('1')).status, 200);
    assert.equal(readdirSync(dir).filter((f) => f.endsWith('.webp')).length, 1);
    assert.equal((await get('2')).status, 404);
    assert.equal((await get('2')).status, 404);
    // Not a market CDN, unknown or invalid ids: never fetched.
    for (const id of ['3', '99', 'x', '-1']) assert.equal((await get(id)).status, 404);
    assert.deepEqual(fetched, [icons[1], icons[2]]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
