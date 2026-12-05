import { createReadStream } from 'node:fs';
import { mkdir, open, readdir, rename, rm, stat, statfs, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { isReplayFileUrl } from '../replays/performance';

const HOSTS = ['wt-game-replays.warthunder.com', 'wt-replays-cdnnow.cdn.gaijin.net'];
const MAX_PART_BYTES = 128 * 1024 * 1024;

/**
 * The original replay files on the replay download server (user, 2026-11-07: "把回放原文件也存到这台
 * 服务器上"; old replays are deleted only after the statistics have read them). Each public part is
 * downloaded whole once, kept as <dir>/<session hex>/<NNNN>.wrpl and served from disk to the readers,
 * Range requests included. When free space runs low, the replays read longest ago are deleted first,
 * never one still being read or waiting for its remaining parts.
 */
export function createReplayStore(options: {
  dir: string;
  fetcher?: typeof fetch;
  /** Keep at least this share of the disk free (default 20 %) … */
  freeShare?: number;
  /** … and at least this many bytes (default 3 GB). */
  minFreeBytes?: number;
  /** Disk space, for tests. */
  space?: () => Promise<{ free: number; total: number }>;
  log?: (line: string) => void;
}) {
  const { dir, fetcher = fetch, freeShare = 0.2, minFreeBytes = 3 * 1024 ** 3, log = console.log } = options;
  const space =
    options.space ??
    (async () => {
      const s = await statfs(dir);
      return { free: s.bavail * s.bsize, total: s.blocks * s.bsize };
    });
  const counts = { downloadedBytes: 0, downloadedFiles: 0, servedFromDisk: 0, deletedReplays: 0 };
  const inflight = new Map<string, Promise<{ file: string; size: number } | number>>();
  // Replays being read or waiting for their remaining parts: never deleted.
  const busy = new Map<string, number>();
  const hold = (hex: string) => busy.set(hex, (busy.get(hex) ?? 0) + 1);
  const release = (hex: string) => {
    const n = (busy.get(hex) ?? 1) - 1;
    if (n > 0) busy.set(hex, n);
    else busy.delete(hex);
  };

  async function lowOnSpace() {
    const { free, total } = await space();
    return free < Math.max(minFreeBytes, total * freeShare);
  }
  let pruning: Promise<void> | null = null;
  /** Deletes the replays stored longest ago, those no longer in use, until there is room again. */
  function prune() {
    pruning ??= (async () => {
      try {
        if (!(await lowOnSpace())) return;
        const replays = await Promise.all(
          (await readdir(dir).catch(() => [] as string[]))
            .filter((name) => /^[0-9a-f]{16}$/.test(name))
            .map(async (name) => ({ name, at: (await stat(join(dir, name)).catch(() => null))?.mtimeMs ?? 0 })),
        );
        replays.sort((a, b) => a.at - b.at);
        for (const { name } of replays) {
          if (!(await lowOnSpace())) break;
          if (busy.has(name)) continue;
          await rm(join(dir, name), { recursive: true, force: true });
          counts.deletedReplays++;
        }
      } catch (error) {
        log(`replay store: pruning failed: ${(error as Error).message}`);
      } finally {
        pruning = null;
      }
    })();
    return pruning;
  }

  /** Downloads one public part whole (official host or its CDN), into the store. */
  async function download(url: URL, file: string): Promise<{ file: string; size: number } | number> {
    const hosts = [url.hostname, ...HOSTS.filter((h) => h !== url.hostname)];
    let status = 502;
    let failure: unknown;
    for (const host of hosts) {
      try {
        let target = new URL(url.pathname, `https://${host}`);
        const init: RequestInit = { redirect: 'manual', credentials: 'omit', signal: AbortSignal.timeout(180000) };
        let response = await fetcher(target.href, init);
        if ([301, 302, 307, 308].includes(response.status)) {
          const location = response.headers.get('Location');
          await response.body?.cancel();
          if (!location) continue;
          target = new URL(location, target);
          if (!isReplayFileUrl(target) || target.pathname !== url.pathname) continue;
          response = await fetcher(target.href, init);
        }
        if (response.status !== 200 || !response.body) {
          await response.body?.cancel();
          status = response.status;
          continue;
        }
        const expected = Number(response.headers.get('Content-Length'));
        await mkdir(join(file, '..'), { recursive: true });
        const temp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
        const handle = await open(temp, 'w', 0o640);
        let size = 0;
        try {
          for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
            size += chunk.byteLength;
            counts.downloadedBytes += chunk.byteLength;
            if (size > MAX_PART_BYTES) throw new Error('part too large');
            await handle.write(chunk);
          }
        } catch (error) {
          await handle.close();
          await unlink(temp).catch(() => {});
          throw error;
        }
        await handle.close();
        if (Number.isSafeInteger(expected) && expected > 0 && !response.headers.get('Content-Encoding') && size !== expected) {
          await unlink(temp).catch(() => {});
          throw new Error('truncated part');
        }
        await rename(temp, file);
        counts.downloadedFiles++;
        return { file, size };
      } catch (error) {
        failure = error;
      }
    }
    if (status === 502 && failure) throw failure;
    return status;
  }

  /** The stored part, downloading it first when needed; the upstream status when it is not there. */
  async function part(url: URL) {
    const key = url.pathname.slice(1);
    const file = join(dir, ...key.split('/'));
    const found = await stat(file).catch(() => null);
    if (found?.isFile()) {
      counts.servedFromDisk++;
      return { file, size: found.size };
    }
    let job = inflight.get(key);
    if (!job) {
      if (await lowOnSpace()) await prune();
      job = download(url, file).finally(() => inflight.delete(key));
      inflight.set(key, job);
    }
    return job;
  }

  const until = <T>(work: Promise<T>, signal?: AbortSignal | null) =>
    signal
      ? Promise.race([
          work,
          new Promise<never>((_, reject) => {
            if (signal.aborted) reject(signal.reason);
            signal.addEventListener('abort', () => reject(signal.reason), { once: true });
          }),
        ])
      : work;

  /** A fetch for public replay files that answers from the store (200 whole, 206 for a Range). */
  const replayFetch: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (!isReplayFileUrl(url) || (init?.method && init.method !== 'GET')) throw new Error('INVALID_RESULTS');
    const found = await until(part(url), init?.signal);
    if (typeof found === 'number') return new Response(null, { status: found });
    const range = /^bytes=(\d+)-(\d+)$/.exec(new Headers(init?.headers).get('Range') || '');
    if (!range) {
      return new Response(Readable.toWeb(createReadStream(found.file)) as ReadableStream, {
        status: 200,
        headers: { 'Content-Length': String(found.size), 'Content-Type': 'application/octet-stream' },
      });
    }
    const start = Number(range[1]);
    const end = Math.min(Number(range[2]), found.size - 1);
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${found.size}` } });
    const handle = await open(found.file, 'r');
    try {
      const bytes = new Uint8Array(end - start + 1);
      await handle.read(bytes, 0, bytes.length, start);
      return new Response(bytes, {
        status: 206,
        headers: { 'Content-Range': `bytes ${start}-${end}/${found.size}`, 'Content-Length': String(bytes.length) },
      });
    } finally {
      await handle.close();
    }
  };

  // The remaining parts of the replays read, one at a time, so every stored replay is whole.
  const queue: { hex: string; urls: URL[] }[] = [];
  let filling = false;
  async function fill() {
    if (filling) return;
    filling = true;
    try {
      while (queue.length) {
        const { hex, urls } = queue.shift()!;
        try {
          for (const url of urls) {
            if (await lowOnSpace()) await prune();
            if (await lowOnSpace()) break;
            await part(url).catch(() => {});
          }
        } finally {
          release(hex);
        }
      }
    } finally {
      filling = false;
    }
  }
  /** Stores the parts of a replay not read yet (the official part list of its detail). */
  function keepWhole(id: string, detail: unknown) {
    const hex = BigInt(id).toString(16).padStart(16, '0');
    const list = (detail as { replay_parts?: unknown } | null)?.replay_parts;
    if (!Array.isArray(list) || list.length > 256) return;
    const urls: URL[] = [];
    for (const item of list) {
      try {
        const url = new URL(String(item));
        if (isReplayFileUrl(url) && url.pathname.startsWith(`/${hex}/`)) urls.push(url);
      } catch {}
    }
    if (!urls.length || queue.length > 500) return;
    hold(hex);
    queue.push({ hex, urls });
    void fill();
  }

  async function usage() {
    const names = (await readdir(dir).catch(() => [] as string[])).filter((n) => /^[0-9a-f]{16}$/.test(n));
    const { free, total } = await space().catch(() => ({ free: 0, total: 0 }));
    return { ...counts, replays: names.length, waiting: queue.length, freeBytes: free, totalBytes: total };
  }

  return {
    fetch: replayFetch,
    /** Marks a replay in use while it is read (by id); call the returned function when done. */
    use(id: string) {
      const hex = BigInt(id).toString(16).padStart(16, '0');
      hold(hex);
      return () => release(hex);
    },
    keepWhole,
    prune,
    usage,
    async ready() {
      await mkdir(dir, { recursive: true });
    },
  };
}
