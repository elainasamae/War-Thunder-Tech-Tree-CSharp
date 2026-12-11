import { boundedBytes, type RemoteReplayReader } from '../replays/performance';

/**
 * Asks the replay download server (replay-worker.ts, since 2026-11-07 on its own machine, reached
 * through an SSH tunnel) to read a replay's public files. Undefined when it cannot be asked (down,
 * tunnel closed, overloaded): the caller then reads the files itself, and this one is left alone for
 * a minute.
 */
export function createRemoteReplayReader(options: {
  url: string;
  token: string;
  fetcher?: typeof fetch;
  now?: () => number;
  log?: (line: string) => void;
}): RemoteReplayReader {
  const { url, token, fetcher = fetch, now = Date.now, log = console.log } = options;
  let pausedUntil = 0;
  let failing = false;
  /** An NDJSON answer: {"progress":n} lines while reading, then the result line. */
  async function lines(response: Response, onProgress: (parts: number) => void) {
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let text = '';
    let size = 0;
    let last: unknown;
    for (;;) {
      const { done, value } = await reader.read();
      if (value) {
        size += value.byteLength;
        if (size > 33554432) {
          await reader.cancel();
          throw new Error('answer too large');
        }
        text += decoder.decode(value, { stream: true });
      }
      let end;
      while ((end = text.indexOf('\n')) >= 0) {
        const line = text.slice(0, end).trim();
        text = text.slice(end + 1);
        if (!line) continue;
        const value = JSON.parse(line) as { progress?: unknown };
        if (typeof value?.progress === 'number' && Object.keys(value).length === 1) onProgress(value.progress);
        else last = value;
      }
      if (done) break;
    }
    if (text.trim()) last = JSON.parse(text);
    if (last === undefined) throw new Error('no answer');
    return last;
  }
  return async (kind, body, signal, onProgress) => {
    if (now() < pausedUntil || signal.aborted) return undefined;
    try {
      const response = await fetcher(`${url.replace(/\/$/, '')}/${kind}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal,
      });
      if (response.status !== 200) {
        await response.body?.cancel();
        throw new Error(`status ${response.status}`);
      }
      const result = /ndjson/.test(response.headers.get('Content-Type') || '')
        ? await lines(response, onProgress ?? (() => {}))
        : JSON.parse(new TextDecoder().decode(await boundedBytes(response, 8388608)));
      if (failing) log('replay worker: answering again');
      failing = false;
      return result;
    } catch (error) {
      // The caller's own deadline is no fault of the worker.
      if (signal.aborted) return undefined;
      if (!failing) log(`replay worker: unavailable (${(error as Error).message}); reading replays here`);
      failing = true;
      pausedUntil = now() + 60000;
      return undefined;
    }
  };
}
