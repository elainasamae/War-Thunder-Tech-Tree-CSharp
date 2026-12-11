import { decodeResultsBlk, type ResultBlock } from './results-blk';
import type { BattlePerformance, Replay } from './core';
import { battleMetadata, playerLineups } from './battle-metadata';
import { outcomeFromState, outcomeState, type BattleOutcome, type OutcomeState } from './outcome';
import { inflateReplay } from './timeline-packets';
import { readAllSorties, readBattleSorties } from './sorties';
import { isReplayAiPlayer } from './player-kind';
import { matchesSessionHex } from './session-id';

const ORIGIN_HOST = 'wt-game-replays.warthunder.com',
  CDN_HOST = 'wt-replays-cdnnow.cdn.gaijin.net';
const fileHosts = new Set([ORIGIN_HOST, CDN_HOST]);
// The official host can stop answering while its CDN serves the same public paths (2026-11-01):
// after it fails once, scoreboards are read from the CDN for a while.
const ORIGIN_PAUSE_MS = 600000;
let originDownUntil = 0;
export function isReplayFileUrl(url: URL) {
  return (
    url.protocol === 'https:' &&
    fileHosts.has(url.hostname) &&
    !url.port &&
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash &&
    /^\/[0-9a-f]{16}\/[0-9]{4}\.wrpl$/.test(url.pathname)
  );
}
export async function boundedBytes(response: Response, max: number) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('RESULTS_UNAVAILABLE');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max) throw new Error('INVALID_RESULTS');
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
/**
 * The player's own squad (platoon): players of the same team with the same squadId whose
 * autoSquad is false. Players queuing alone are paired by the game into auto squads
 * (autoSquad true), which are not squads. null: alone; undefined: the scoreboard has no squad data.
 */
export function playerSquad(players: ResultBlock[], player: ResultBlock) {
  const squadId = player.fields.get('squadId');
  const auto = player.fields.get('autoSquad');
  if (typeof squadId !== 'number' || typeof auto !== 'boolean') return undefined;
  if (auto) return null;
  const team = player.fields.get('team');
  const mates = players.filter(
    (p) =>
      p !== player &&
      p.fields.get('team') === team &&
      p.fields.get('squadId') === squadId &&
      p.fields.get('autoSquad') === false &&
      !isReplayAiPlayer(p),
  );
  if (!mates.length) return null;
  return {
    size: mates.length + 1,
    members: mates.map((p) => ({ userId: String(p.fields.get('userId')), name: String(p.fields.get('name') ?? '').slice(0, 64) })),
  };
}
export function scoreboardPlayer(root: ResultBlock, userId: string, aiOpponentsOnly = false) {
  const players = root.children.filter((b) => b.name === 'player');
  const found = players.filter((b) => String(b.fields.get('userId')) === userId);
  if (found.length !== 1) throw new Error('PLAYER_NOT_FOUND');
  const player = found[0];
  const metric = (key: string) => {
    const value = player.fields.get(key);
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
  };
  const sum = (keys: string[]) => {
    const values = keys.map(metric);
    return values.some((v) => v === null) ? null : values.reduce<number>((a, b) => a + b!, 0);
  };
  // Assault's AI pilots also increment the ordinary vehicle counters. The
  // humanKills field is not a reliable player subtotal (it is zero in PvP too).
  const aiAirKills = aiOpponentsOnly ? sum(['kills', 'aiKills']) : metric('aiKills');
  const aiGroundKills = aiOpponentsOnly
    ? sum(['groundKills', 'aiGroundKills'])
    : metric('aiGroundKills');
  const aiNavalKills = aiOpponentsOnly
    ? sum(['navalKills', 'aiNavalKills'])
    : metric('aiNavalKills');
  const team = metric('team');
  const score = metric('score');
  const teamPlayers = players.filter((b) => b.fields.get('team') === team && !isReplayAiPlayer(b));
  const validScores = teamPlayers.map((b) => b.fields.get('score'));
  const rank =
    score !== null &&
    team !== null &&
    validScores.every((v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0)
      ? 1 + validScores.filter((v) => (v as number) > score).length
      : null;
  const clanTag = player.fields.get('clanTag');
  return {
    userId,
    // The squadron tag as the scoreboard shows it (with its decoration), or null without one.
    clanTag: typeof clanTag === 'string' && clanTag.trim() ? clanTag.trim().slice(0, 32) : null,
    kills: aiOpponentsOnly ? 0 : sum(['kills', 'groundKills', 'navalKills']),
    airKills: aiOpponentsOnly ? 0 : metric('kills'),
    groundKills: aiOpponentsOnly ? 0 : metric('groundKills'),
    navalKills: aiOpponentsOnly ? 0 : metric('navalKills'),
    aiKills: [aiAirKills, aiGroundKills, aiNavalKills].some((v) => v === null)
      ? null
      : aiAirKills! + aiGroundKills! + aiNavalKills!,
    aiAirKills,
    aiGroundKills,
    aiNavalKills,
    assists: metric('assists'),
    deaths: metric('deaths'),
    score,
    captures: metric('captureZone'),
    zoneDamage: metric('damageZone'),
    team,
    teamRank: rank,
    teamPlayers: team === null ? null : teamPlayers.length,
    squad: playerSquad(players, player),
    // Read with squad support; battles stored without it are read once more (server.ts).
    squadChecked: true as const,
  };
}
type ReplayDetail = {
  sessionId?: string;
  sessionIdHex?: string;
  players?: Record<string, { name?: string; userId?: string }[]>;
  gameVersion?: string;
  isCompleted?: boolean;
  gameType?: string;
  gameMode?: string;
  statisticGroup?: string;
  startTime?: number;
  endTime?: number;
};
/**
 * The official detail JSON of a replay. Since late October 2026 the detail endpoint finds newer
 * sessions only by their 16-digit hex id (the decimal one answers with an empty replay); older
 * sessions still answer by decimal. null when the official site does not answer successfully.
 */
export async function fetchReplayDetail(
  id: string,
  fetcher: typeof fetch,
  authHeaders: HeadersInit,
  signal: AbortSignal,
  parseJson: (text: string) => unknown,
) {
  type Detail = { replay?: { sessionId?: unknown }; replay_parts?: unknown };
  let data: Detail | null = null;
  for (const key of [id, BigInt(id).toString(16).padStart(16, '0')]) {
    const response = await fetcher(`https://warthunder.com/en/api/replay/${key}`, {
      headers: authHeaders,
      redirect: 'manual',
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      return null;
    }
    data = parseJson(new TextDecoder().decode(await boundedBytes(response, 1048576))) as Detail | null;
    if (data?.replay?.sessionId != null) break;
  }
  return data;
}
/**
 * Reads the public replay files on another machine (the replay download server, 2026-11-07): the
 * official detail is fetched here with the login, the downloading and parsing happen there, and only
 * the result comes back. Undefined when that machine cannot be asked; the files are then read here.
 */
export type RemoteReplayReader = (
  kind: 'teams' | 'performance' | 'timeline' | 'tracks',
  body: Record<string, unknown>,
  signal: AbortSignal,
  /** Parts read so far, for the readers that report progress (tracks). */
  onProgress?: (parts: number) => void,
) => Promise<unknown | undefined>;
let remoteReader: RemoteReplayReader | null = null;
export function useRemoteReplayReader(reader: RemoteReplayReader | null) {
  remoteReader = reader;
}
/** The replay download server's reader, when there is one (timeline.ts, replay-tracks.ts). */
export const remoteReplayReader = () => remoteReader;
/** The official detail of a replay and the validated URLs of its parts, in order. */
function parseReplayDetail(id: string, value: unknown) {
  const data = value as {
    replay?: ReplayDetail;
    replay_parts?: string[];
  } | null;
  if (!data) throw new Error('RESULTS_UNAVAILABLE');
  const detail = data?.replay;
  const hex = BigInt(id).toString(16).padStart(16, '0');
  if (
    !detail ||
    detail.sessionId !== id ||
    !matchesSessionHex(detail.sessionIdHex, hex) ||
    !Array.isArray(data.replay_parts) ||
    !data.replay_parts.length ||
    data.replay_parts.length > 256
  )
    throw new Error('INVALID_RESULTS');
  const parts = data.replay_parts
    .map((part) => {
      const url = new URL(part);
      if (!isReplayFileUrl(url) || !url.pathname.startsWith(`/${hex}/`))
        throw new Error('INVALID_RESULTS');
      return url;
    })
    .sort((a, b) => a.pathname.localeCompare(b.pathname));
  return { detail, hex, parts };
}
/**
 * The final scoreboard of a replay (the results block at the end of its last part), and the reader
 * of the session's files that found it: the ending is read from more of the same streams.
 */
async function replayResults(
  id: string,
  detail: ReplayDetail,
  hex: string,
  parts: URL[],
  fetcher: typeof fetch,
  signal: AbortSignal,
) {
  // Download hosts are public. No login cookie; permit one explicitly validated CDN hop.
  const reader = {
    file:
      Date.now() < originDownUntil && parts.at(-1)!.hostname === ORIGIN_HOST
        ? new URL(parts.at(-1)!.pathname, `https://${CDN_HOST}`)
        : parts.at(-1)!,
    async range(start: number, end: number, total?: number, probe = false) {
      const options: RequestInit = {
        headers: { Range: `bytes=${start}-${end}`, Accept: 'application/octet-stream' },
        credentials: 'omit',
        redirect: 'manual',
        signal,
      };
      const request = async () => {
        // Public CDN failures can be transient; never retry rejected authentication,
        // malformed ranges or redirects, and keep the caller's overall deadline.
        for (let attempt = 0; ; attempt++) {
          // Give up on the official host quickly when it does not answer (its CDN is tried next).
          const timed =
            reader.file.hostname === ORIGIN_HOST
              ? { ...options, signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) }
              : options;
          try {
            const response = await fetcher(reader.file.href, timed);
            if (attempt === 0 && [408, 429, 500, 502, 503, 504].includes(response.status)) {
              await response.body?.cancel();
              continue;
            }
            return response;
          } catch (error) {
            // A silent official host goes straight to its CDN instead of waiting twice.
            if (attempt || signal.aborted || reader.file.hostname === ORIGIN_HOST) throw error;
          }
        }
      };
      // The official host not answering: read the same public path from its CDN.
      let response = await request().catch((error) => {
        if (signal.aborted || reader.file.hostname !== ORIGIN_HOST) throw error;
        originDownUntil = Date.now() + ORIGIN_PAUSE_MS;
        reader.file = new URL(reader.file.pathname, `https://${CDN_HOST}`);
        return request();
      });
      if (response.status === 404 && reader.file.hostname === ORIGIN_HOST) {
        // The origin sometimes returns 404 while the same fragment already exists
        // on its official CDN. Use that exact public session/path, without auth.
        await response.body?.cancel();
        reader.file = new URL(reader.file.pathname, `https://${CDN_HOST}`);
        response = await request();
      }
      if ([301, 302, 307, 308].includes(response.status)) {
        const location = response.headers.get('Location');
        await response.body?.cancel();
        if (!location) throw new Error('RESULTS_UNAVAILABLE');
        const destination = new URL(location, reader.file);
        if (!isReplayFileUrl(destination) || destination.pathname !== reader.file.pathname)
          throw new Error('INVALID_RESULTS');
        reader.file = destination;
        response = await request();
      }
      if (response.status !== 206) {
        await response.body?.cancel();
        if (probe && response.status === 404) throw new Error('RESULTS_PART_MISSING');
        if (response.status === 404) throw new Error('RESULTS_DOWNLOAD_MISSING');
        if ([408, 429, 500, 502, 503, 504].includes(response.status))
          throw new Error('RESULTS_DOWNLOAD_BUSY');
        throw new Error('RESULTS_UNAVAILABLE');
      }
      const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('Content-Range') || '');
      if (
        !match ||
        Number(match[1]) !== start ||
        Number(match[2]) !== end ||
        Number(match[3]) > 268435456 ||
        Number(match[3]) <= end ||
        (total !== undefined && Number(match[3]) !== total)
      ) {
        await response.body?.cancel();
        throw new Error('INVALID_RESULTS');
      }
      const bytes = await boundedBytes(response, end - start + 1);
      if (bytes.length !== end - start + 1) throw new Error('INVALID_RESULTS');
      return { bytes, total: Number(match[3]) };
    },
  };
  let header = await reader.range(0, 1023);
  const validateHeader = (candidate: typeof header) => {
    const view = new DataView(candidate.bytes.buffer, candidate.bytes.byteOffset);
    if (
      view.getUint32(0, true) !== 0x1000ace5 ||
      view.getBigUint64(732, true).toString() !== id
    )
      throw new Error('INVALID_RESULTS');
    return view;
  };
  let view = validateHeader(header);
  const version = view.getUint32(4, true);
  const headers = new Map([[reader.file.pathname, header]]);
  let offset = view.getUint32(684, true);
  // Official detail can end at the player's exit while the battle continues.
  // Its part list may therefore omit the actual final scoreboard. Probe only
  // subsequent odd streams of this validated session, with bounded headers.
  if (!offset && detail.isCompleted === true) {
    const last = Number(reader.file.pathname.slice(-9, -5));
    const first = last + (last % 2 ? 2 : 1);
    for (let index = first, count = 0; count < 32 && index < 512; index += 2, count++) {
      signal.throwIfAborted();
      reader.file = new URL(`/${hex}/${String(index).padStart(4, '0')}.wrpl`, reader.file.origin);
      try {
        header = await reader.range(0, 1023, undefined, true);
      } catch (error) {
        if ((error as Error).message === 'RESULTS_PART_MISSING') break;
        throw error;
      }
      view = validateHeader(header);
      if (view.getUint32(4, true) !== version) throw new Error('INVALID_RESULTS');
      headers.set(reader.file.pathname, header);
      parts.push(new URL(reader.file.href));
      offset = view.getUint32(684, true);
      if (offset) break;
    }
  }
  if (!offset) throw new Error('RESULTS_NOT_FINAL');
  if (offset < 1234 || offset >= header.total || header.total - offset > 524288)
    throw new Error('INVALID_RESULTS');
  const results = await reader.range(offset, header.total - 1, header.total);
  const root = decodeResultsBlk(results.bytes);
  const mission = new TextDecoder().decode(header.bytes.subarray(136, 396)).split('\0')[0];
  return { root, mission, header, headers, reader };
}
type ReplayResults = Awaited<ReturnType<typeof replayResults>>;
/**
 * Both teams' tickets at the end of a finished replay: walks back through its streams until both
 * latest values are known. null when the ending cannot be read (unfinished, truncated, unsupported).
 */
async function replayEnding(
  id: string,
  detail: ReplayDetail,
  { header, headers, reader }: ReplayResults,
  parts: URL[],
): Promise<{ state: OutcomeState; timeLimitMs?: number } | null> {
  if (detail.isCompleted !== true) return null;
  try {
    const streams = parts.filter((u) => Number(u.pathname.slice(-9, -5)) % 2 === 1).reverse();
    const state: OutcomeState = { tickets: new Map(), finished: false };
    let timeLimitMs: number | undefined;
    let compressedBytes = 0,
      inflatedBytes = 0;
    for (const [index, part] of streams.entries()) {
      const same = part.pathname === reader.file.pathname;
      // Reuse the already validated public CDN for subsequent same-session
      // fragments instead of making another redirect hop for every fragment.
      if (!same)
        reader.file =
          reader.file.hostname === CDN_HOST
            ? new URL(part.pathname, reader.file.origin)
            : part;
      const packetHeader = headers.get(part.pathname) ?? (same ? header : await reader.range(0, 1023));
      const h = new DataView(packetHeader.bytes.buffer, packetHeader.bytes.byteOffset);
      const start = 1234 + h.getUint16(748, true);
      const end = h.getUint32(684, true) || packetHeader.total;
      if (
        h.getUint32(0, true) === 0x1000ace5 &&
        h.getBigUint64(732, true).toString() === id &&
        [0x18c0b, 0x18c1c, 0x18c2d].includes(h.getUint32(4, true)) &&
        start < end &&
        end <= packetHeader.total &&
        end - start <= 8388608 - compressedBytes
      ) {
        const compressed = await reader.range(start, end - 1, packetHeader.total);
        compressedBytes += compressed.bytes.length;
        const inflated = await inflateReplay(compressed.bytes);
        inflatedBytes += inflated.length;
        if (inflatedBytes > 33554432) break;
        const fragment = outcomeState(inflated);
        // The final fragment must itself contain the actual ending; an older
        // round's debriefing must not qualify an unfinished/corrupt final one.
        if (index === 0) {
          state.finished = fragment.finished;
          state.finishedAtMs = fragment.finishedAtMs;
          // Recorded WRPL time_limit (offset 912) is in minutes. Limit this
          // fallback to standard no-respawn BfD Air RB, not custom/PVE/races.
          const mission = new TextDecoder()
            .decode(packetHeader.bytes.subarray(136, 396))
            .split('\0')[0];
          const minutes = h.getUint32(912, true);
          if (
            detail.gameType === 'randomBattle' &&
            detail.gameMode === 'realistic' &&
            detail.statisticGroup === 'aircraft' &&
            /^gamedata\/missions\/cta\/planes\/historical\/bfd\/[a-z0-9_]+_bfd_norespawn\.blk$/.test(
              mission,
            ) &&
            minutes > 0 &&
            minutes <= 180 &&
            Number.isSafeInteger(detail.startTime) &&
            Number.isSafeInteger(detail.endTime) &&
            detail.endTime! > detail.startTime! &&
            (detail.endTime! - detail.startTime!) * 1000 >= minutes * 60000
          )
            timeLimitMs = minutes * 60000;
        }
        if (!state.finished) break;
        for (const [team, count] of fragment.tickets)
          if (!state.tickets.has(team)) state.tickets.set(team, count);
        if (state.tickets.size === 2) return { state, timeLimitMs };
      } else break;
    }
  } catch {
    // Unavailable, truncated, unsupported or ambiguous endings stay unknown.
  }
  return null;
}
/**
 * Every human player of a finished battle (team, the research nation of the lineup and its vehicles'
 * ranks) and how each team did: a double-zero ending is a defeat for both, an ending that cannot be
 * read is unknown. When `withSorties` says so for the room's battle rating, also the vehicles every
 * player spawned during the battle (every packet part, ~2.4 MB per minute); null when not read or unreadable.
 * Throws the results' error codes when the battle cannot be read.
 */
export async function readBattleTeams(
  id: string,
  fetcher: typeof fetch,
  authHeaders: HeadersInit,
  signal: AbortSignal,
  parseJson: (text: string) => unknown,
  sortiesFromRating?: number,
): Promise<BattleTeams> {
  const data = await fetchReplayDetail(id, fetcher, authHeaders, signal, parseJson);
  const remote = (await remoteReader?.('teams', { id, data, sortiesFromRating }, signal)) as
    | { teams: BattleTeams }
    | { error: string }
    | undefined;
  if (remote) {
    if ('error' in remote) throw new Error(remote.error);
    return remote.teams;
  }
  signal.throwIfAborted();
  return readBattleTeamsFromDetail(id, data, fetcher, signal, sortiesFromRating);
}
export type BattleTeams = Awaited<ReturnType<typeof readBattleTeamsFromDetail>>;
/** readBattleTeams on an official detail already fetched: only public replay files are read. */
export async function readBattleTeamsFromDetail(
  id: string,
  data: unknown,
  fetcher: typeof fetch,
  signal: AbortSignal,
  sortiesFromRating?: number,
) {
  const { detail, hex, parts } = parseReplayDetail(id, data);
  const results = await replayResults(id, detail, hex, parts, fetcher, signal);
  const ending = await replayEnding(id, detail, results, parts);
  const outcome = (team: number) => (ending ? outcomeFromState(ending.state, team, ending.timeLimitMs) : 'unknown');
  const roomBattleRating = battleMetadata(results.root, '').roomBattleRating ?? null;
  return {
    gameMode: detail.gameMode ?? null,
    statisticGroup: detail.statisticGroup ?? null,
    startTime: Number.isSafeInteger(detail.startTime) ? detail.startTime! : null,
    roomBattleRating,
    outcome: { 1: outcome(1), 2: outcome(2) } as Record<1 | 2, BattleOutcome>,
    players: playerLineups(results.root),
    sorties:
      sortiesFromRating !== undefined && roomBattleRating !== null && roomBattleRating >= sortiesFromRating
        ? await readAllSorties(id, parts, fetcher, signal)
        : null,
  };
}
export async function readBattlePerformance(
  replay: Replay,
  nickname: string,
  fetcher: typeof fetch,
  authHeaders: HeadersInit,
  signal: AbortSignal,
  parseJson: (text: string) => unknown,
  summaryOnly = false,
): Promise<BattlePerformance> {
  let data: unknown;
  try {
    data = await fetchReplayDetail(replay.id, fetcher, authHeaders, signal, parseJson);
  } catch (error) {
    return unavailablePerformance(replay.id, error, signal);
  }
  const remote = (await remoteReader?.('performance', { id: replay.id, nickname, data, summaryOnly }, signal)) as
    | BattlePerformance
    | undefined;
  if (remote) return remote;
  if (signal.aborted) return unavailablePerformance(replay.id, signal.reason, signal);
  return readBattlePerformanceFromDetail(replay.id, nickname, data, fetcher, signal, summaryOnly);
}
/** readBattlePerformance on an official detail already fetched: only public replay files are read. */
export async function readBattlePerformanceFromDetail(
  id: string,
  nickname: string,
  data: unknown,
  fetcher: typeof fetch,
  signal: AbortSignal,
  summaryOnly = false,
): Promise<BattlePerformance> {
  const replay = { id };
  try {
    const { detail, hex, parts } = parseReplayDetail(replay.id, data);
    const matching = Object.values(detail.players || {})
      .flat()
      .filter(
        (p) => typeof p?.name === 'string' && p.name.toLowerCase() === nickname.toLowerCase(),
      );
    if (matching.length !== 1 || !/^\d{1,20}$/.test(String(matching[0].userId)))
      throw new Error('PLAYER_NOT_FOUND');
    const userId = String(matching[0].userId);
    const results = await replayResults(replay.id, detail, hex, parts, fetcher, signal);
    const { root, mission } = results;
    const aiOpponentsOnly =
      detail.gameType === 'randomBattle' &&
      /^gamedata\/missions\/pve_missions\/(?:tank_pve|air_pve)\/[a-z0-9_]+\.blk$/.test(mission);
    // The nickname exactly as the official site spells it (the query matched it case-insensitively).
    const stats = { ...scoreboardPlayer(root, userId, aiOpponentsOnly), playerName: String(matching[0].name).slice(0, 64) };
    if (summaryOnly)
      return {
        status: 'available',
        replayId: replay.id,
        ...stats,
        ...battleMetadata(root, userId),
        outcome: 'unknown',
        detailsPending: true,
        gameVersion: typeof detail.gameVersion === 'string' ? detail.gameVersion.slice(0, 32) : '',
      };
    let outcome: BattleOutcome = 'unknown';
    let outcomeReason: string | undefined;
    // Outcome failures must never erase an already validated scoreboard.
    const ending =
      stats.team === 1 || stats.team === 2
        ? await replayEnding(replay.id, detail, results, parts)
        : null;
    if (ending) {
      const { state, timeLimitMs } = ending;
      outcome = outcomeFromState(state, stats.team, timeLimitMs);
      if (state.tickets.get(1) === 0 && state.tickets.get(2) === 0)
        outcomeReason = '回放结束时双方票数均为 0，按双零失败规则显示。';
      if (outcome !== 'unknown' && state.tickets.get(1)! > 0 && state.tickets.get(2)! > 0)
        outcomeReason = `达到回放记录的 ${timeLimitMs! / 60000} 分钟限时，按结束时双方剩余票数判定：本队 ${state.tickets.get(stats.team!)}，对方 ${state.tickets.get(3 - stats.team!)}。`;
    }
    const queued = root.children
      .filter((b) => b.name === 'matchingInfo')
      .flatMap((b) => b.children.filter((p) => p.name === userId))
      .flatMap((p) => p.children.filter((b) => b.name === 'crafts_info'))
      .flatMap((b) => b.children.map((c) => c.fields.get('name')));
    const singleVehicle =
      detail.gameType === 'randomBattle' &&
      detail.gameMode === 'realistic' &&
      detail.statisticGroup === 'aircraft' &&
      /^gamedata\/missions\/cta\/planes\/historical\/bfd\/[a-z0-9_]+_bfd_norespawn\.blk$/.test(
        mission,
      ) &&
      queued.length === 1 &&
      typeof queued[0] === 'string'
        ? queued[0]
        : undefined;
    const sorties = queued.length
      ? await readBattleSorties(
          replay.id,
          userId,
          // Reuse the public CDN already validated while reading the scoreboard.
          // Multi-spawn ground battles need later packets, not just the first spawn.
          parts.map((part) => new URL(part.pathname, results.reader.file.origin)),
          fetcher,
          AbortSignal.any([signal, AbortSignal.timeout(45000)]),
          singleVehicle,
        )
      : {};
    return {
      status: 'available',
      replayId: replay.id,
      ...stats,
      outcome,
      ...(outcomeReason ? { outcomeReason } : {}),
      ...sorties,
      ...battleMetadata(root, userId),
      gameVersion: typeof detail.gameVersion === 'string' ? detail.gameVersion.slice(0, 32) : '',
    };
  } catch (error) {
    return unavailablePerformance(replay.id, error, signal);
  }
}
function unavailablePerformance(replayId: string, error: unknown, signal: AbortSignal): BattlePerformance {
  const code = signal.aborted ? 'RESULTS_TIMEOUT' : (error as Error)?.message;
  const reasons: Record<string, string> = {
    RESULTS_TIMEOUT: '读取战绩超时，请稍后重试。',
    RESULTS_NOT_FINAL: '暂未找到此局完整的结算尾部，请稍后重新查询。',
    RESULTS_DOWNLOAD_MISSING: '此局回放分段暂无法下载，请稍后重新查询。',
    RESULTS_DOWNLOAD_BUSY: '官方回放下载服务暂时繁忙，请稍后重新查询。',
    PLAYER_NOT_FOUND: '无法在结算数据中确认该玩家。',
    UNSUPPORTED_RESULTS: '此回放的结算格式暂不支持。',
    INVALID_RESULTS: '此回放的结算数据无法验证。',
  };
  return {
    status: 'unavailable',
    replayId,
    reason: reasons[code] || '官网尚未提供此局的结算数据，或回放文件已不可用。',
  };
}
