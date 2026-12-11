// Ground vehicle tracks of every player in one server replay, for the battle map page.
// Replay part files are public on the official CDN, so no official login is involved: the
// replay id gives the part folder, parts are read in order until the first missing one.
import { boundedBytes, isReplayFileUrl, remoteReplayReader } from './performance';
import { TimelinePackets } from './timeline-packets';
import type { AirGroundUnit, ReplayAirfield } from './air-ground-units';
import { decodeResultsBlk } from './results-blk';
import { battleMetadata } from './battle-metadata';
import { playerLives, type MissileTrack } from './timeline-tracks';
import { analyseSuspicion, INDICATOR_LABELS, type PlayerSuspicion } from './suspicion';
import classes from './unit-classes.json';
import vehicleNames from '../../Data/vehicle-names-zh.json';

const names = vehicleNames.vehicles as Record<string, string>;
// Without a Chinese name, a readable id: "uk_challenger_II" → "challenger II".
const vehicleName = (id: string) => names[id] || id.replace(/^[a-z]{2,6}_/, '').replace(/_/g, ' ');
const HOSTS = ['wt-replays-cdnnow.cdn.gaijin.net', 'wt-game-replays.warthunder.com'];
const MAX_PARTS = 64,
  MAX_BYTES = 160 * 1048576;

export type TrackLife = {
  vehicle: string;
  vehicleName: string;
  startMs: number;
  endMs: number;
  died: boolean;
  killedBy?: { player?: string; vehicle?: string; vehicleName?: string };
  /** Flat [time in 0.1 s, x m, z m, …] (x east, z north). */
  points: number[];
  /** Flown, not driven; such positions come about once a second. */
  kind?: 'aircraft' | 'helicopter';
};
export type ReplayTracks = {
  replayId: string;
  level?: string;
  mission?: string;
  durationMs: number;
  complete: boolean;
  battleKind?: 'air' | 'ground';
  missiles?: MissileTrack[];
  missileDetailsVersion?: number;
  missileDataPartial?: boolean;
  groundUnits?: AirGroundUnit[];
  airfields?: ReplayAirfield[];
  roomRank?: number;
  players: { slot: number; name: string; team?: number; lives: TrackLife[] }[];
  /** Experimental suspicion score per player; undefined score = not enough data. */
  suspicion?: PublicSuspicion[];
};
/** Indicator details, only in administrators' responses. */
export type SuspicionDetails = {
  aimSeconds: number;
  shots: number;
  indicators: { key: string; name: string; unit: string; help: string; value: number; median: number; z?: number; samples: number }[];
};
export type PublicSuspicion = { slot: number; name: string; team: number; score?: number; details?: SuspicionDetails };
/** Everyone sees the scores; how they are worked out goes to administrators only. */
export const publicSuspicion = (players: PlayerSuspicion[], admin = false): PublicSuspicion[] =>
  players.map(({ slot, name, team, score, aimSeconds, shots, indicators }) => ({
    slot,
    name,
    team,
    ...(score === undefined ? {} : { score }),
    ...(admin ? { details: { aimSeconds, shots, indicators: indicators.map((i) => ({ ...i, ...INDICATOR_LABELS[i.key] })) } } : {}),
  }));
/** The parse result as kept on the server, with the full analysis. */
export type FullTracks = Omit<ReplayTracks, 'suspicion'> & { suspicion: PlayerSuspicion[] };
const unitClasses = (classes as { units: Record<string, string> }).units;

/** Decimal replay id from a pasted link or the bare id. */
export function replayIdFrom(input: string) {
  const text = input.trim();
  const match =
    /^(?:https?:\/\/(?:www\.)?warthunder\.com\/[a-z]{2}\/tournament\/replay\/)?(\d{6,20})\/?(?:[?#].*)?$/i.exec(
      text,
    );
  if (!match) return undefined;
  const id = BigInt(match[1]);
  return id > 0n && id < 2n ** 64n ? id.toString() : undefined;
}

/** Level and mission names from the bootstrap part's header text. */
function missionOf(bytes: Uint8Array) {
  const text = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 4096)));
  return {
    battleKind: /gamedata\/missions\/[^\0]*?\/planes\//i.test(text) ? 'air' as const
      : /gamedata\/missions\/[^\0]*?\/tanks\//i.test(text) ? 'ground' as const : undefined,
    level: /levels\/([a-z0-9_]+)\.bin/i.exec(text)?.[1],
    mission: /gamedata\/missions\/[a-z0-9_/]*?([a-z0-9_]+)\.blk/i.exec(text)?.[1]?.toLowerCase(),
  };
}

async function download(fetcher: typeof fetch, host: string, hex: string, part: number, signal: AbortSignal) {
  const name = String(part).padStart(4, '0');
  const url = new URL(`https://${host}/${hex}/${name}.wrpl`);
  if (!isReplayFileUrl(url)) throw Error('INVALID_TRACKS');
  const response = await fetcher(url.href, { redirect: 'manual', credentials: 'omit', signal });
  if (response.status === 200) return boundedBytes(response, 33554432);
  await response.body?.cancel();
  if ([301, 302, 307, 308, 403, 404].includes(response.status)) return null;
  throw Error('TRACKS_UNAVAILABLE');
}

/**
 * Reads the bootstrap part and the odd (packet) parts in order. Downloads run a few parts ahead
 * of the parser (CDN round trips dominate); ones still running when reading stops are cancelled.
 */
export async function readReplayTracks(
  id: string,
  fetcher: typeof fetch,
  signal: AbortSignal,
  onPart: (parts: number) => void = () => {},
): Promise<FullTracks> {
  const hex = BigInt(id).toString(16).padStart(16, '0');
  let parser = new TimelinePackets();
  parser.enableAim();
  parser.enableMissiles();
  let battleKind: ReplayTracks['battleKind'];
  let roomRank: number | undefined;
  let level: string | undefined,
    mission: string | undefined,
    total = 0,
    complete = true,
    found = false;
  const downloads = new AbortController();
  const stop = () => downloads.abort();
  signal.addEventListener('abort', stop, { once: true });
  const pending = new Map<number, Promise<Uint8Array | null>>();
  const fetchPart = (part: number) => {
    if (part >= MAX_PARTS || pending.has(part)) return;
    const job = download(fetcher, HOSTS[0], hex, part, downloads.signal);
    job.catch(() => undefined); // surfaces when the parser reaches this part
    pending.set(part, job);
  };
  // Only ask the alternate origin for a part we actually need. Prefetches past the
  // end of a battle would otherwise generate simultaneous unnecessary origin probes.
  const takePart = async (part: number) => {
    const bytes = await pending.get(part)!;
    pending.delete(part);
    return bytes ?? await download(fetcher, HOSTS[1], hex, part, downloads.signal);
  };
  const AHEAD = 4;
  try {
    fetchPart(0);
    for (let i = 0; i < AHEAD; i++) fetchPart(1 + i * 2);
    const bootstrap = await takePart(0);
    if (bootstrap) {
      ({ level, mission, battleKind } = missionOf(bootstrap));
      if (battleKind === 'air') parser.enableGroundUnits();
      const initial = new TimelinePackets();
      initial.enableAim();
      initial.enableMissiles();
      if (battleKind === 'air') initial.enableGroundUnits();
      try {
        await initial.part(bootstrap, id);
        parser = initial;
      } catch {
        /* Construction metadata missing: later parts still carry it. */
      }
    }
    for (let part = 1, read = 0; part < MAX_PARTS; part += 2) {
      signal.throwIfAborted();
      fetchPart(part + AHEAD * 2);
      fetchPart(part);
      let bytes: Uint8Array | null;
      try {
        bytes = await takePart(part);
      } catch (error) {
        if (!found || signal.aborted) throw error;
        complete = false;
        break;
      }
      if (!bytes) break;
      found = true;
      total += bytes.length;
      if (total > MAX_BYTES) {
        complete = false;
        break;
      }
      if (!level) {
        ({ level, mission, battleKind } = missionOf(bytes));
        if (battleKind === 'air' && !parser.groundUnits) parser.enableGroundUnits();
      }
      await parser.part(bytes, id);
      if (battleKind === 'air') {
        const offset = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(684,true);
        if (offset >= 1234 && offset < bytes.length) {
          try {
            const meta = battleMetadata(decodeResultsBlk(bytes.subarray(offset)), '');
            if (meta.roomBattleRating != null && !meta.roomBattleRatingEstimated) roomRank = Math.round((meta.roomBattleRating - 1) * 3);
          } catch { /* A partial scoreboard can still have usable map tracks. */ }
        }
      }
      onPart(++read);
      if (part + 2 >= MAX_PARTS) complete = false;
    }
  } finally {
    signal.removeEventListener('abort', stop);
    downloads.abort();
  }
  if (!found) throw Error('REPLAY_NOT_FOUND');
  const deaths = parser.events.filter((e) => e.kind === 'death');
  const players = [...parser.players]
    .map(([slot, player]) => {
      const own = deaths.filter((e) => e.slot === slot);
      const lives = playerLives(
        parser.tracks!.values(),
        slot,
        own.map((e) => e.timeMs),
      ).map((life): TrackLife => {
        const death = life.died
          ? own.find((e) => e.timeMs >= life.startMs && e.timeMs <= life.endMs + 2000)
          : undefined;
        const killer =
          death?.attackerSlot === undefined
            ? undefined
            : parser.players.get(death.attackerSlot)?.name;
        return {
          vehicle: life.vehicle,
          vehicleName: vehicleName(life.vehicle),
          startMs: life.startMs,
          endMs: life.endMs,
          died: life.died,
          ...(life.air ? { kind: unitClasses[life.vehicle] === 'exp_helicopter' ? ('helicopter' as const) : ('aircraft' as const) } : {}),
          killedBy:
            death && (killer || death.attackerVehicle)
              ? {
                  player: killer,
                  vehicle: death.attackerVehicle,
                  vehicleName: death.attackerVehicle && vehicleName(death.attackerVehicle),
                }
              : undefined,
          points: life.points.flatMap((p) => [
            Math.round(p.timeMs / 100),
            Math.round(p.x),
            Math.round(p.z),
          ]),
        };
      });
      return { slot, name: player.name, team: parser.teams.get(slot), lives };
    })
    .filter((p) => p.lives.length)
    .sort((a, b) => a.name.localeCompare(b.name));
  // Anti-aircraft guns aim at aircraft, which have no positions here.
  const suspicion = analyseSuspicion({
    aims: parser.aims!.values(),
    events: parser.events,
    players: parser.players,
    excluded: (vehicle) => unitClasses[vehicle] === 'exp_SPAA',
  });
  parser.resolveMissileModels();
  return { replayId: id, level, mission, battleKind, durationMs: parser.durationMs, complete, players, suspicion, missileDetailsVersion: 1,
    ...(parser.groundUnits ? {
      groundUnits: [...parser.groundUnits.units.values()].map(u=>
        (u.kind==='armor' || u.kind==='vehicle') && unitClasses[u.vehicle]==='exp_SPAA' ? {...u,kind:'aaa'} : u),
      airfields: [...parser.groundUnits.fields.values()], roomRank,
    } : {}),
    missiles: parser.missiles!.tracks, missileDataPartial: parser.missiles!.partial };
}

/**
 * GET /api/replays/track?replay=<id or link>. Answers as NDJSON: {"progress":n} after every part
 * read (which also keeps the proxy's read timeout from firing on long replays), then {"result":…}
 * or {"error":…}. One parse at a time; recent results are cached.
 */
export function createTrackHandler(fetcher: typeof fetch = fetch) {
  const cache = new Map<string, { at: number; result: FullTracks }>();
  const body = (result: FullTracks, admin: boolean) =>
    JSON.stringify({ ...result, suspicion: publicSuspicion(result.suspicion, admin) } satisfies ReplayTracks);
  let busy = false;
  const json = (body: unknown, status: number) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  const stream = (run: (send: (line: string) => void) => Promise<void>) => {
    const encoder = new TextEncoder();
    return new Response(
      new ReadableStream<Uint8Array>({
        async start(controller) {
          await run((line) => controller.enqueue(encoder.encode(line + '\n')));
          controller.close();
        },
      }),
      {
        headers: {
          'Content-Type': 'application/x-ndjson; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Accel-Buffering': 'no',
          Vary: 'Cookie',
        },
      },
    );
  };
  const failure = (message: string, aborted: boolean) =>
    message === 'REPLAY_NOT_FOUND'
      ? '找不到这场回放：官网只保留约两周内的回放，或链接有误。'
      : message === 'UNSUPPORTED_TIMELINE'
        ? '这场回放的版本格式暂不支持。'
        : aborted
          ? '解析超时，请稍后重试。'
          : '回放读取失败，请稍后重试。';
  /** `isAdmin` says whether the request comes from a signed-in administrator. */
  return async (request: Request, isAdmin: () => Promise<boolean> = async () => false) => {
    if (request.method !== 'GET') return json({ error: '不支持的请求。' }, 405);
    const id = replayIdFrom(new URL(request.url).searchParams.get('replay') || '');
    if (!id) return json({ error: '请输入有效的战争雷霆回放链接或回放编号。' }, 400);
    const admin = await isAdmin().catch(() => false);
    // The deployed remote reader can run an older packet decoder. Air-map requests
    // use this release's decoder with the main site's existing bounded public download route.
    const airReplay = new URL(request.url).searchParams.get('view') === 'air';
    const cacheKey = airReplay ? `air:${id}` : id;
    const hit = cache.get(cacheKey);
    if (hit && Date.now() - hit.at < (hit.result.complete ? 6 * 3600000 : 60000))
      return stream(async (send) => send(`{"result":${body(hit.result, admin)}}`));
    if (busy) return json({ error: '正在解析其他回放，请稍后再试。' }, 429);
    busy = true;
    const timeout = AbortSignal.any([request.signal, AbortSignal.timeout(120000)]);
    return stream(async (send) => {
      try {
        const progress = (parts: number) => send(JSON.stringify({ progress: parts }));
        // The replay download server reads the files when there is one (user, 2026-11-07).
        const remote = (airReplay ? undefined : await remoteReplayReader()?.('tracks', { id }, timeout, progress)) as
          | { result: FullTracks }
          | { error: string }
          | undefined;
        if (remote && 'error' in remote) throw Error(remote.error);
        timeout.throwIfAborted();
        const result = remote ? remote.result : await readReplayTracks(id, fetcher, timeout, progress);
        cache.set(cacheKey, { at: Date.now(), result });
        while (cache.size > 24) cache.delete(cache.keys().next().value!);
        send(`{"result":${body(result, admin)}}`);
      } catch (error) {
        send(JSON.stringify({ error: failure((error as Error).message, timeout.aborted) }));
      } finally {
        busy = false;
      }
    });
  };
}
