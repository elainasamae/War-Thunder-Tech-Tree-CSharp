import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';

// Small pictures of the market items for /market/ (GET /api/market/icon?id=). The market's own
// pictures are 30–110 KB each on Gaijin's CDNs, which can be slow from China; the server fetches each
// once, shrinks it to a thumbnail and keeps it on disk.

/** The CDNs the market's pictures come from; nothing else is fetched. */
const HOSTS = ['static-ggc.gaijin.net', 'wt-ugc.cdn.gaijin.net', 'cdn-live.warthunder.com'];
/** Twice the size the page shows them at. */
const WIDTH = 96;
const HEIGHT = 72;
const MAX_SOURCE = 3_000_000;
const PARALLEL = 4;
/** How long a picture that could not be fetched is not tried again. */
const RETRY_MS = 60 * 60000;

type Pool = { execute(sql: string, values: unknown[]): Promise<[unknown, unknown]> };

/** The picture address if it is an https address on one of the market's CDNs. */
export function iconSource(url: unknown) {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && HOSTS.includes(u.hostname) && !u.port && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}

/** The picture fitted inside the thumbnail, keeping its shape, on a transparent background. */
export async function thumbnail(bytes: Uint8Array) {
  const image = await loadImage(Buffer.from(bytes));
  const scale = Math.min(WIDTH / image.width, HEIGHT / image.height);
  const w = Math.max(1, Math.round(image.width * scale));
  const h = Math.max(1, Math.round(image.height * scale));
  const canvas = createCanvas(WIDTH, HEIGHT);
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
  return new Uint8Array(await canvas.encode('webp', 82));
}

export function createMarketIcons(options: { pool: Pool; dir: string; fetcher?: typeof fetch }) {
  const { pool, dir, fetcher = fetch } = options;
  const failed = new Map<string, number>();
  const pending = new Map<string, Promise<Uint8Array | null>>();
  let running = 0;
  const waiting: (() => void)[] = [];
  const slot = async () => {
    if (running >= PARALLEL) await new Promise<void>((resolve) => waiting.push(resolve));
    running++;
  };
  const release = () => {
    running--;
    waiting.shift()?.();
  };

  const make = async (source: string, path: string) => {
    await slot();
    try {
      const response = await fetcher(source, { redirect: 'error', signal: AbortSignal.timeout(8000) });
      if (!response.ok || Number(response.headers.get('content-length') || 0) > MAX_SOURCE) throw Error();
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length > MAX_SOURCE) throw Error();
      const picture = await thumbnail(bytes);
      mkdirSync(dir, { recursive: true });
      writeFileSync(`${path}.tmp`, picture);
      renameSync(`${path}.tmp`, path);
      return picture;
    } catch {
      failed.set(path, Date.now());
      return null;
    } finally {
      release();
    }
  };

  const image = (body: Uint8Array) =>
    new Response(new Uint8Array(body), {
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=604800', 'X-Content-Type-Options': 'nosniff' },
    });
  const none = () => new Response(null, { status: 404, headers: { 'Cache-Control': 'public, max-age=3600' } });

  return async (request: Request): Promise<Response> => {
    if (request.method !== 'GET') return new Response(null, { status: 405 });
    const id = Number(new URL(request.url).searchParams.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) return none();
    const [rows] = await pool.execute('SELECT icon FROM market_items WHERE id = ?', [id]);
    const source = iconSource((rows as { icon: string | null }[])[0]?.icon);
    if (!source) return none();
    // A new picture address for the item makes a new file.
    const path = join(dir, `${id}-${createHash('sha1').update(source).digest('hex').slice(0, 12)}.webp`);
    if (existsSync(path)) return image(readFileSync(path));
    if (Date.now() - (failed.get(path) ?? 0) < RETRY_MS) return none();
    let job = pending.get(path);
    if (!job) {
      job = make(source, path).finally(() => pending.delete(path));
      pending.set(path, job);
    }
    const picture = await job;
    return picture ? image(picture) : none();
  };
}
