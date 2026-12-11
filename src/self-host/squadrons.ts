import { readFileSync, statSync } from 'node:fs';

// Full squadron names for /api/replays: the scoreboard only has the tag ("^WRTMD^"); the table built by
// tools/update-squadrons.mjs from the official squadron leaderboard maps it to the name.
type Squadron = { name: string; members: number | null; rank: number | null };

export function createSquadronNames(file: string) {
  let cache: { mtime: number; map: Map<string, Squadron> } | undefined;
  const table = () => {
    try {
      const mtime = statSync(file).mtimeMs;
      if (cache?.mtime !== mtime) {
        const data = JSON.parse(readFileSync(file, 'utf8')) as { squadrons?: Record<string, Squadron> };
        cache = { mtime, map: new Map(Object.entries(data.squadrons ?? {})) };
      }
      return cache.map;
    } catch {
      return new Map<string, Squadron>();
    }
  };
  /** The squadron of a tag, or null when the leaderboard does not list it. */
  const lookup = (tag: string) => table().get(tag) ?? null;

  /** Fills player.squadron.{name, members, rank} in a JSON /api/replays response. */
  return async (response: Response): Promise<Response> => {
    if (!response.ok || !response.headers.get('Content-Type')?.startsWith('application/json')) return response;
    const body = (await response.clone().json().catch(() => null)) as {
      player?: { squadron?: { tag?: string; name?: string | null; members?: number | null; rank?: number | null } | null };
    } | null;
    const squadron = body?.player?.squadron;
    if (!squadron?.tag) return response;
    const found = lookup(squadron.tag);
    squadron.name = found?.name ?? null;
    squadron.members = found?.members ?? null;
    squadron.rank = found?.rank ?? null;
    const headers = new Headers(response.headers);
    headers.delete('Content-Length');
    return new Response(JSON.stringify(body), { status: response.status, headers });
  };
}
