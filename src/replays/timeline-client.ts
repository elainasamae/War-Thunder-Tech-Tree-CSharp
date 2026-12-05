// Reads one replay's events (GET /api/replays?timeline=…), waiting and retrying while the API is
// busy (429 with Retry-After) and giving up after a few attempts.
import type { BattleTimeline } from './core';
import { readReplayResponse } from './client-response';

function waitForRetry(seconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const aborted = () => {
      clearTimeout(timer);
      reject(new DOMException('Stopped', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', aborted);
      resolve();
    }, seconds * 1000);
    signal.addEventListener('abort', aborted, { once: true });
    if (signal.aborted) aborted();
  });
}
export async function fetchTimeline(
  params: URLSearchParams,
  signal: AbortSignal,
  onWait: (seconds: number) => void,
) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const requestController = new AbortController();
    const abortRequest = () => requestController.abort();
    signal.addEventListener('abort', abortRequest, { once: true });
    const timeout = setTimeout(abortRequest, 75000);
    let retrySeconds = 0;
    try {
      if (signal.aborted) throw new DOMException('Stopped', 'AbortError');
      const response = await fetch(`/api/replays?${params}`, {
        credentials: 'omit',
        cache: 'no-store',
        signal: requestController.signal,
      });
      if (response.status !== 429 || attempt === 3)
        return await readReplayResponse<BattleTimeline>(response);
      retrySeconds = Math.min(60, Math.max(1, Number(response.headers.get('Retry-After')) || 2));
      await response.body?.cancel();
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abortRequest);
    }
    onWait(retrySeconds);
    await waitForRetry(retrySeconds, signal);
  }
  throw Error('Statistics unavailable');
}
