import { boundedBytes, isReplayFileUrl } from './performance';
import { TimelinePackets } from './timeline-packets';
import names from '../../Data/vehicle-names-zh.json';
import { summarizeVehicleEvents } from './vehicle-statistics';

const labels: Record<string, string> = names.vehicles;

/**
 * One public replay part, without cookies. The first request may be redirected once to a CDN
 * replay host, whose origin then serves the following parts (`site.origin`). Null when a redirect
 * leads elsewhere; the status when the part is not there.
 */
async function fetchPart(
  original: URL,
  site: { origin?: string },
  fetcher: typeof fetch,
  signal: AbortSignal,
  max: number,
): Promise<Uint8Array | number | null> {
  let url = site.origin ? new URL(original.pathname, site.origin) : original;
  const options: RequestInit = { redirect: 'manual', credentials: 'omit', signal };
  let response = await fetcher(url.href, options);
  if ([301, 302, 307, 308].includes(response.status)) {
    const location = response.headers.get('Location');
    await response.body?.cancel();
    if (!location) return null;
    url = new URL(location, url);
    if (!isReplayFileUrl(url) || url.pathname !== original.pathname) return null;
    site.origin = url.origin;
    response = await fetcher(url.href, options);
  }
  if (response.status !== 200) {
    await response.body?.cancel();
    return response.status;
  }
  return boundedBytes(response, max);
}

/**
 * The initial state (if any) and the packet parts (odd numbers) in order; null when the packet parts
 * are not one unbroken sequence.
 */
function packetFiles(parts: URL[]) {
  const packets = parts.filter((u) => Number(u.pathname.slice(-9, -5)) % 2 === 1);
  if (
    !packets.length ||
    new Set(parts.map((u) => u.pathname)).size !== parts.length ||
    packets.some((u, i) => Number(u.pathname.slice(-9, -5)) !== i * 2 + 1)
  )
    return null;
  const bootstrap = parts.find((u) => u.pathname.endsWith('/0000.wrpl'));
  return { bootstrap, files: bootstrap ? [bootstrap, ...packets] : packets };
}

/**
 * The vehicles each player spawned during the whole battle, by user id: every packet part on top of
 * the initial state (about 2.4 MB per minute of battle). Null when any packet part cannot be read.
 */
export async function readAllSorties(id: string, parts: URL[], fetcher: typeof fetch, signal: AbortSignal) {
  const sequence = packetFiles(parts);
  if (!sequence) return null;
  const parser = new TimelinePackets();
  const site: { origin?: string } = {};
  let bytesRead = 0;
  let newFormat = false;
  try {
    for (const [index, original] of sequence.files.entries()) {
      if (index >= 33 || bytesRead >= 100663296) return null;
      const bytes = await fetchPart(original, site, fetcher, signal, Math.min(16777216, 100663296 - bytesRead));
      if (bytes === null) return null;
      if (typeof bytes === 'number') {
        // Initial state is optional; the packets establish identities too.
        if (original === sequence.bootstrap) continue;
        return null;
      }
      bytesRead += bytes.length;
      newFormat ||= bytes.length >= 8 && new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true) === 0x18c2d;
      await parser.part(bytes, id);
    }
  } catch {
    return null;
  }
  // New-format samples must not count a partially decoded set of spawned vehicles.
  if (newFormat && (parser.skipped > 0 || parser.unresolvedConstructions > 0)) return null;
  const sorties: Record<string, string[]> = {};
  for (const [slot, player] of parser.players)
    sorties[player.userId] = [...new Set([...(sorties[player.userId] ?? []), ...(parser.sortieVehicles.get(slot) ?? [])])];
  return sorties;
}

/** Reuse the validated session and public parts; no second authenticated API request. */
export async function readBattleSorties(
  id: string,
  userId: string,
  parts: URL[],
  fetcher: typeof fetch,
  signal: AbortSignal,
  singleVehicle?: string,
) {
  const parser = new TimelinePackets();
  let complete = false;
  const finish = () => {
    const mine = [...parser.players].filter(([, player]) => player.userId === userId);
    const ids = mine.length === 1 ? [...(parser.sortieVehicles.get(mine[0][0]) ?? [])] : [];
    return {
      sortieVehicles: ids.map((id) => ({ id, name: labels[id] || id })),
      sortieVehiclesComplete: complete && mine.length === 1,
      ...(mine.length === 1
        ? {
            vehicleStats: summarizeVehicleEvents(
              mine[0][0],
              parser.events,
              parser.players,
              ids,
              complete,
            ),
          }
        : {}),
    };
  };
  try {
    const sequence = packetFiles(parts);
    if (!sequence) return finish();
    const { bootstrap, files } = sequence;
    let bytesRead = 0;
    const site: { origin?: string } = {};
    for (const [index, original] of files.entries()) {
      signal.throwIfAborted();
      if (index >= 33 || bytesRead >= 100663296) return finish();
      const bytes = await fetchPart(original, site, fetcher, signal, Math.min(16777216, 100663296 - bytesRead));
      if (bytes === null) return finish();
      if (typeof bytes === 'number') {
        // Initial state is optional; sequential packets may establish identities.
        if (original === bootstrap) continue;
        return finish();
      }
      bytesRead += bytes.length;
      if (original === bootstrap) {
        try {
          await parser.part(bytes, id);
        } catch {
          return finish();
        }
      } else await parser.part(bytes, id);
      // A verified standard no-respawn Air RB match has one queued vehicle. Stop
      // only after its actual construction/combat record and owner are confirmed.
      if (singleVehicle) {
        const mine = [...parser.players].filter(([, player]) => player.userId === userId);
        if (mine.length === 1 && parser.sortieVehicles.get(mine[0][0])?.has(singleVehicle)) {
          const result = finish();
          return { ...result, sortieVehiclesComplete: true };
        }
      }
    }
    // Same rule as the timeline: only constructions that could bind a vehicle (see timeline.ts).
    complete = parser.skipped === 0 && parser.unresolvedConstructions === 0;
  } catch {
    // Preserve confirmed sorties and independently validated score/outcome.
  }
  return finish();
}
