import { boundedBytes, fetchReplayDetail, isReplayFileUrl, remoteReplayReader } from './performance';
import { TimelinePackets } from './timeline-packets';
import type { BattleTimeline } from './core';
import { matchesSessionHex } from './session-id';
import vehicleNames from '../../Data/vehicle-names-zh.json';
import weaponNames from './weapon-names-zh.json';
import { summarizeVehicleEvents } from './vehicle-statistics';

const vehicles = vehicleNames.vehicles as Record<string, string>;
const weapons = weaponNames.names as Record<string, string>;
const named = (id: string | undefined, names: Record<string, string>, weapon = false) =>
  id ? { id, name: names[id] || (weapon ? names[`weapons/${id}`] : undefined) || id } : undefined;

export async function readBattleTimeline(
  id: string,
  nickname: string,
  fetcher: typeof fetch,
  authHeaders: HeadersInit,
  signal: AbortSignal,
  parseJson: (text: string) => unknown,
): Promise<BattleTimeline> {
  let data: unknown = null;
  try {
    data = await fetchReplayDetail(id, fetcher, authHeaders, signal, parseJson);
  } catch {
    // Reported below like any unavailable detail (or as a timeout).
  }
  // The replay download server reads the public files when there is one (user, 2026-11-07).
  if (data) {
    const remote = (await remoteReplayReader()?.('timeline', { id, nickname, data }, signal)) as BattleTimeline | undefined;
    if (remote) return remote;
  }
  return readBattleTimelineFromDetail(id, nickname, data, fetcher, signal);
}
/** readBattleTimeline on an official detail already fetched (null when it could not be): only public replay files are read. */
export async function readBattleTimelineFromDetail(
  id: string,
  nickname: string,
  detail: unknown,
  fetcher: typeof fetch,
  signal: AbortSignal,
): Promise<BattleTimeline> {
  let parser = new TimelinePackets();
  let scannedParts = 0,
    totalParts = 0,
    userId = '';
  const finish = (reason?: string): BattleTimeline => {
    const target = [...parser.players].filter(([, p]) => p.userId === userId);
    if (target.length !== 1)
      return {
        replayId: id,
        status: 'unavailable',
        events: [],
        reason: reason || '无法在回放事件中确认该玩家。',
        scannedParts,
        totalParts,
      };
    const labels = {
      kill: '击毁一个目标',
      capture: '占领一个据点',
      critical: '重创一个目标',
      severe: '对一个目标造成严重损伤',
      death: '载具损失通知',
    };
    const events = parser.events
      .filter((e) => e.slot === target[0][0] && e.kind !== 'award')
      .map((e) => ({
        timeMs: e.timeMs,
        kind: e.kind as keyof typeof labels,
        label: labels[e.kind as keyof typeof labels],
        vehicle: named(e.vehicle, vehicles),
        weapon: named(e.weapon, weapons, true),
        targetVehicle: e.targetWeapon ? undefined : named(e.targetVehicle, vehicles),
        targetWeapon: named(e.targetWeapon, weapons, true),
        targetPlayer:
          e.targetWeapon || e.targetSlot === undefined
            ? undefined
            : parser.players.get(e.targetSlot)?.name,
        attackerVehicle: named(e.attackerVehicle, vehicles),
        attackerWeapon: named(e.attackerWeapon, weapons, true),
        attackerPlayer:
          e.attackerSlot === undefined ? undefined : parser.players.get(e.attackerSlot)?.name,
      }))
      .sort((a, b) => a.timeMs - b.timeMs);
    return {
      replayId: id,
      status: reason || parser.skipped ? 'partial' : 'available',
      events,
      reason:
        reason ||
        (parser.skipped ? '部分事件的数据格式暂不支持，下面仅显示已确认的记录。' : undefined),
      scannedParts,
      totalParts,
      durationMs: parser.durationMs,
      vehicleStats: summarizeVehicleEvents(
        target[0][0],
        parser.events,
        parser.players,
        parser.sortieVehicles.get(target[0][0]) || [],
        // Skipped constructions of templates without a vehicle storage component (rockets,
        // fortifications, ammo boxes, jettisoned parts in current game versions) never bind a unit
        // to a vehicle, so they cannot change kill/death attribution; only unresolved ones count.
        !reason &&
          parser.skipped === 0 &&
          parser.unresolvedConstructions === 0 &&
          scannedParts === totalParts,
      ),
    };
  };
  try {
    const data = detail as {
      replay?: {
        sessionId: string;
        sessionIdHex: string;
        players: Record<string, { userId: string; name: string }[]>;
      };
      replay_parts?: string[];
    } | null;
    if (!data) throw Error('TIMELINE_UNAVAILABLE');
    const hex = BigInt(id).toString(16).padStart(16, '0');
    if (
      data.replay?.sessionId !== id ||
      !matchesSessionHex(data.replay.sessionIdHex, hex) ||
      !Array.isArray(data.replay_parts) ||
      !data.replay_parts.length ||
      data.replay_parts.length > 256
    )
      throw Error('INVALID_TIMELINE');
    const matching = Object.values(data.replay.players || {})
      .flat()
      .filter((p) => typeof p.name === 'string' && p.name.toLowerCase() === nickname.toLowerCase());
    if (matching.length !== 1 || !/^\d{1,20}$/.test(matching[0].userId))
      throw Error('PLAYER_NOT_FOUND');
    userId = matching[0].userId;
    const parts = data.replay_parts
      .map((u) => {
        const url = new URL(u);
        if (!isReplayFileUrl(url) || !url.pathname.startsWith(`/${hex}/`))
          throw Error('INVALID_TIMELINE');
        return url;
      })
      .sort((a, b) => a.pathname.localeCompare(b.pathname));
    const packets = parts.filter((u) => Number(u.pathname.slice(-9, -5)) % 2 === 1);
    totalParts = packets.length;
    if (
      !totalParts ||
      new Set(parts.map((u) => u.pathname)).size !== parts.length ||
      packets.some((u, i) => Number(u.pathname.slice(-9, -5)) !== i * 2 + 1)
    )
      throw Error('INVALID_TIMELINE');
    let downloaded = 0;
    const bootstrap = parts.find((u) => Number(u.pathname.slice(-9, -5)) === 0);
    // Parts are downloaded a few at a time ahead of the parser (the CDN round trips dominate), and parsed
    // strictly in order. Downloads still running when reading stops are cancelled.
    const downloads = new AbortController();
    const stopDownloads = () => downloads.abort();
    signal.addEventListener('abort', stopDownloads, { once: true });
    const order = (bootstrap ? [bootstrap, ...packets] : packets).slice(
      0,
      (bootstrap ? 1 : 0) + 32,
    );
    // Replay CDN files are public. Never attach the official login cookie to a download.
    const download = async (original: URL, retry = true): Promise<Uint8Array | null> => {
      let url = original;
      const options: RequestInit = {
        redirect: 'manual',
        credentials: 'omit',
        signal: downloads.signal,
      };
      // The official host only redirects to its CDN (and fails under bursts of requests), so the
      // same public path is read from the CDN first, like the map tracks do.
      if (original.hostname === 'wt-game-replays.warthunder.com') {
        const cdn = new URL(original.pathname, 'https://wt-replays-cdnnow.cdn.gaijin.net');
        const direct = await fetcher(cdn.href, options).catch(() => null);
        if (direct?.status === 200) return boundedBytes(direct, 16777216);
        await direct?.body?.cancel();
      }
      let response = await fetcher(url.href, options);
      if ([301, 302, 307, 308].includes(response.status)) {
        const location = response.headers.get('Location');
        await response.body?.cancel();
        if (!location) throw Error('TIMELINE_UNAVAILABLE');
        url = new URL(location, url);
        if (!isReplayFileUrl(url) || url.pathname !== original.pathname)
          throw Error('INVALID_TIMELINE');
        response = await fetcher(url.href, options);
      }
      if (response.status !== 200) {
        await response.body?.cancel();
        if (original === bootstrap) return null;
        // One more try after a moment for a transient CDN or origin failure.
        if (retry && !downloads.signal.aborted) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          return download(original, false);
        }
        throw Error('TIMELINE_UNAVAILABLE');
      }
      return boundedBytes(response, 16777216);
    };
    const AHEAD = 4;
    const pending: (Promise<Uint8Array | null> | undefined)[] = [];
    const startDownload = (i: number) => {
      if (i >= order.length || pending[i]) return;
      const job = download(order[i]);
      job.catch(() => undefined); // Failures surface when the parser reaches this part.
      pending[i] = job;
    };
    try {
      for (let i = 0; i < order.length; i++) {
        const original = order[i];
        const initial = original === bootstrap;
        signal.throwIfAborted();
        for (let ahead = i; ahead < i + AHEAD; ahead++) startDownload(ahead);
        const bytes = await pending[i]!;
        pending[i] = undefined;
        if (!bytes) continue;
        downloaded += bytes.length;
        if (initial) {
          const initialized = new TimelinePackets();
          try {
            await initialized.part(bytes, id);
            parser = initialized;
          } catch {
            /* Event-only association remains available without valid construction metadata. */
          }
        } else {
          await parser.part(bytes, id);
          scannedParts++;
        }
        if (downloaded >= 100663296 && scannedParts < totalParts)
          return finish('已达到本次回放读取范围，下面仅显示已读取分段中的事件。');
      }
    } finally {
      signal.removeEventListener('abort', stopDownloads);
      downloads.abort();
    }
    if (scannedParts < totalParts)
      return finish('回放较长，本次已读取前 32 个分段；下面是该范围内的事件。');
    return finish();
  } catch (error) {
    const reasons: Record<string, string> = {
      PLAYER_NOT_FOUND: '无法在官网回放中确认该玩家。',
      UNSUPPORTED_TIMELINE: '此回放版本的事件格式暂不支持。',
      INVALID_TIMELINE: '回放事件数据无法验证。',
      TIMELINE_TOO_LARGE: '回放数据超出本次读取范围。',
    };
    return finish(
      signal.aborted
        ? '读取事件超时，下面仅显示已读取的记录，请稍后重试。'
        : reasons[(error as Error).message] || '回放分段暂不可用，请稍后重试。',
    );
  }
}
