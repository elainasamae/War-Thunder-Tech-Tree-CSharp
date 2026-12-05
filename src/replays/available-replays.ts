import type { BattlePerformance, Replay, ReplayResult } from './core';
import { inDateWindow } from './core';

// Bound upstream work while continuing beyond the first page to fill the requested
// number of usable scoreboards. Preserve newest-first order even with parallel reads.
// `matches` narrows usable scoreboards further (nation / vehicle filters), and a date window
// skips battles outside it without reading their scoreboards, stopping once the list is older.
export async function availableReplays(
  limit: number,
  loadPage: (page: number, pageSize: number) => Promise<Replay[]>,
  readPerformance: (item: Replay) => Promise<BattlePerformance>,
  signal: AbortSignal,
  onBatch?: (items: Replay[], performances: BattlePerformance[], scanned: number) => void,
  options: {
    window?: { from?: number; to?: number };
    matches?: (performance: BattlePerformance) => boolean;
    scanLimit?: number;
  } = {},
) {
  const items: Replay[] = [];
  const performances: BattlePerformance[] = [];
  const seen = new Set<string>();
  const window = options.window ?? {};
  const matches = options.matches ?? ((value: BattlePerformance) => value.status === 'available');
  let scanned = 0;
  const scanLimit = options.scanLimit ?? Math.max(100, limit * 3);
  let stopped: NonNullable<ReplayResult['performanceFilter']>['stopped'] = 'scan_limit';
  // Pages without any battle in the window still have to be turned; bound them separately.
  const pageLimit = Math.ceil(scanLimit / 20) + (window.to !== undefined ? 40 : 0);
  pages: for (let page = 1; page <= pageLimit && scanned < scanLimit; page++) {
    if (signal.aborted) {
      stopped = 'timeout';
      break;
    }
    let candidates: Replay[];
    try {
      candidates = await loadPage(page, 20);
    } catch (error) {
      if (!signal.aborted) throw error;
      stopped = 'timeout';
      break;
    }
    const unseen = candidates.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
    if (!unseen.length) {
      stopped = 'end';
      break;
    }
    const fresh = unseen.filter((item) => inDateWindow(window, item.startTime));
    let cursor = 0;
    while (cursor < fresh.length && scanned < scanLimit) {
      if (signal.aborted) {
        stopped = 'timeout';
        break pages;
      }
      const batch = fresh.slice(
        cursor,
        cursor + Math.min(3, limit - items.length, scanLimit - scanned),
      );
      const values = await Promise.all(batch.map(readPerformance));
      cursor += batch.length;
      scanned += batch.length;
      for (let i = 0; i < batch.length; i++) {
        if (matches(values[i])) {
          items.push(batch[i]);
          performances.push(values[i]);
        }
      }
      onBatch?.(items, performances, scanned);
      if (items.length >= limit) {
        stopped = 'enough';
        break pages;
      }
    }
    if (signal.aborted) {
      stopped = 'timeout';
      break;
    }
    if (candidates.length < 20) {
      stopped = 'end';
      break;
    }
    if (window.from !== undefined && candidates.some((item) => item.startTime < window.from!)) {
      stopped = 'end';
      break;
    }
  }
  return { items, performances, performanceFilter: { requested: limit, scanned, stopped } };
}
