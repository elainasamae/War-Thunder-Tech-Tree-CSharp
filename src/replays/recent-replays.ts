import type { Replay } from './core';
import { hasDateWindow, inDateWindow } from './core';

// Use the official page size, de-duplicate page overlaps, and stop at real history end.
// With a date window, battles newer than its end are skipped and paging stops at the first battle
// older than its start (the official list is newest first).
export async function recentReplays(
  limit: number,
  loadPage: (page: number, size: number) => Promise<Replay[]>,
  onPage?: (items: Replay[], fresh: Replay[]) => Promise<void>,
  window: { from?: number; to?: number } = {},
) {
  const items: Replay[] = [],
    seen = new Set<string>();
  const windowed = hasDateWindow(window);
  const size = windowed ? 20 : Math.min(20, limit);
  const pages = windowed ? 60 : Math.ceil(limit / size) + 1;
  for (let page = 1; page <= pages && items.length < limit; page++) {
    const candidates = await loadPage(page, size);
    const unseen = candidates.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
    if (!unseen.length) break;
    const fresh = unseen
      .filter((item) => inDateWindow(window, item.startTime))
      .slice(0, limit - items.length)
      .map((item) => ({ ...item }));
    if (fresh.length) {
      items.push(...fresh);
      items.sort((a, b) => b.startTime - a.startTime);
      await onPage?.(items, fresh);
    }
    if (candidates.length < size) break;
    if (window.from !== undefined && candidates.some((item) => item.startTime < window.from!)) break;
  }
  return items;
}
