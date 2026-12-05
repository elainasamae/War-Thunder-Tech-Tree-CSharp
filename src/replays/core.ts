export type BaseReplayMode = 'arcade' | 'realistic' | 'simulation';
export type ReplayMode =
  | 'all'
  | BaseReplayMode
  | `${'tank' | 'aircraft'}_${BaseReplayMode}`
  | `ship_${'arcade' | 'realistic'}`;
export type ReplayQuery = {
  nickname: string;
  limit: number;
  mode: ReplayMode;
  /** Only battles the player fought for this nation (research tree of the vehicles used). */
  country?: ReplayCountry;
  /** Only battles with a vehicle whose ID or Chinese name contains this text. */
  vehicle?: string;
  /** Battle start between these Unix times (seconds), inclusive. */
  from?: number;
  to?: number;
};
export const replayCountryIds = [
  'usa',
  'germany',
  'ussr',
  'britain',
  'japan',
  'china',
  'italy',
  'france',
  'sweden',
  'israel',
] as const;
export type ReplayCountry = (typeof replayCountryIds)[number];
/** Comparable form of a vehicle ID or name: "F-15A", "f_15a" and "Ｆ１５Ａ" all read as "f15a". */
export const vehicleSearchText = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
export const hasBattleFilter = (query: Pick<ReplayQuery, 'country' | 'vehicle'>) =>
  !!(query.country || query.vehicle);
export const hasDateWindow = (query: Pick<ReplayQuery, 'from' | 'to'>) =>
  query.from !== undefined || query.to !== undefined;
export const inDateWindow = (query: Pick<ReplayQuery, 'from' | 'to'>, startTime: number) =>
  (query.from === undefined || startTime >= query.from) &&
  (query.to === undefined || startTime <= query.to);
/**
 * Whether a battle's scoreboard matches the nation / vehicle filter. The vehicles used (from the
 * scoreboard) are known from the fast summary read; sortie vehicles from packet details also count.
 */
export function battleMatches(
  query: Pick<ReplayQuery, 'country' | 'vehicle'>,
  performance: BattlePerformance,
  nameOf: (id: string) => string | undefined = () => undefined,
) {
  if (performance.status !== 'available') return false;
  if (query.country && !(performance.playerCountries ?? []).includes(query.country)) return false;
  if (query.vehicle) {
    const wanted = vehicleSearchText(query.vehicle);
    const vehicles = [
      ...(performance.usedVehicles ?? []).map((v) => ({ id: v.id, name: v.name || nameOf(v.id) })),
      ...(performance.sortieVehicles ?? []),
    ];
    if (
      !vehicles.some(
        (v) =>
          vehicleSearchText(v.id).includes(wanted) ||
          (!!v.name && vehicleSearchText(v.name).includes(wanted)),
      )
    )
      return false;
  }
  return true;
}
export type BattleMetadata = {
  roomBattleRating?: number | null;
  roomBattleRatingEstimated?: boolean;
  playerCountries?: string[];
  /**
   * Lineup vehicles whose rank set the matchmaking (crafts_info entries with rankUnused = false),
   * usually the highest-ranked one. NOT the vehicles spawned: those are sortieVehicles.
   */
  usedVehicles?: { id: string; name: string; imageUrl?: string | null }[];
  /** Battle cards only: usedVehicles there are the spawned vehicles; false when not all are known. */
  usedVehiclesComplete?: boolean;
};
export type Replay = BattleMetadata & {
  id: string;
  mission: string;
  startTime: number;
  duration: number | null;
  mode: string;
  vehicleType: string;
  url: string;
};
export type BattlePerformance = BattleMetadata &
  (
    | {
        status: 'available';
        replayId: string;
        userId: string;
        /** The player's nickname as the official site spells it. */
        playerName?: string;
        /** Squadron tag shown on the scoreboard (with its decoration), null without a squadron. */
        clanTag?: string | null;
        gameVersion: string;
        kills: number | null;
        airKills: number | null;
        groundKills: number | null;
        navalKills: number | null;
        aiKills: number | null;
        aiAirKills?: number | null;
        aiGroundKills?: number | null;
        aiNavalKills?: number | null;
        assists: number | null;
        deaths: number | null;
        score: number | null;
        captures: number | null;
        /** The scoreboard's damageZone: damage to the zones and bases (absent in battles read before it). */
        zoneDamage?: number | null;
        team: number | null;
        teamRank: number | null;
        teamPlayers: number | null;
        /**
         * The squad the player queued with (not the game's auto squads): size including the player and
         * the other members. null: alone. Absent: battles read before this field existed.
         */
        squad?: { size: number; members: { userId: string; name: string }[] } | null;
        /** Internal: the scoreboard was read for the squad (also when it has no squad data). */
        squadChecked?: true;
        outcome?: 'victory' | 'defeat' | 'unknown';
        outcomeReason?: string;
        detailsPending?: boolean;
        sortieVehicles?: { id: string; name: string }[];
        sortieVehiclesComplete?: boolean;
        vehicleStats?: VehicleBattleStats;
        /** Set by the server when it sends the battle; null when the battle has no PR (naval battles). */
        pr?: BattlePrResult | null;
      }
    | { status: 'unavailable'; replayId: string; reason: string }
  );
export type ReplayResult = {
  nickname: string;
  fetchedAt: string;
  items: Replay[];
  latestBattle?: BattlePerformance;
  battlePerformances?: BattlePerformance[];
  performanceFilter?: {
    requested: number;
    scanned: number;
    stopped: 'enough' | 'end' | 'scan_limit' | 'timeout';
  };
};
export type ReplayUpdate =
  | {
      type: 'patch';
      item: Replay;
      performance?: BattlePerformance;
      phase: 'stats' | 'details';
      loaded: number;
      total: number;
    }
  | {
      type: 'result';
      value: ReplayResult;
      phase: 'stats' | 'details';
      loaded: number;
      total: number;
    }
  | { type: 'done'; value: ReplayResult }
  | { type: 'error'; error: string }
  | { type: 'ping' };
/** A battle's PR, worked out by the server (the method stays on the server). */
export type BattlePrResult = {
  value: number;
  /** The PR per spawned vehicle. */
  byVehicle: Record<string, number>;
};
export type BattleEvent = {
  timeMs: number;
  kind: 'kill' | 'capture' | 'critical' | 'severe' | 'death';
  label: string;
  vehicle?: { id: string; name: string };
  weapon?: { id: string; name: string };
  targetVehicle?: { id: string; name: string };
  targetWeapon?: { id: string; name: string };
  targetPlayer?: string;
  attackerVehicle?: { id: string; name: string };
  attackerWeapon?: { id: string; name: string };
  attackerPlayer?: string;
};
export type BattleTimeline = {
  replayId: string;
  status: 'available' | 'partial' | 'unavailable';
  events: BattleEvent[];
  reason?: string;
  durationMs?: number;
  scannedParts: number;
  totalParts: number;
  vehicleStats?: VehicleBattleStats;
  /** The battle's PR again with these events' kills and hits, when the site has the battle stored. */
  pr?: BattlePrResult | null;
};
export type TargetClass =
  'fighter' | 'attacker' | 'bomber' | 'helicopter' | 'ground' | 'naval' | 'unknown';
export type VehicleBattleStats = {
  complete: boolean;
  vehicles: {
    id: string;
    name: string;
    targets: Record<TargetClass, number>;
    aiKills: number;
    /** Times this vehicle was destroyed by another unit (absent in statistics saved before deaths were kept). */
    deaths?: number;
    /** Unit ids of the players this vehicle destroyed (absent in statistics saved before they were kept). */
    victims?: string[];
    /** Unit ids of the players this vehicle critically hit ('' when not known; absent in statistics saved before hits were kept). */
    criticals?: string[];
    /** Unit ids of the players this vehicle severely damaged, like `criticals`. */
    severes?: string[];
  }[];
};
// 1000 = everything the official archive still holds (about two weeks of battles).
export const replayLimits = [1, 5, 10, 20, 50, 100, 1000] as const;
export const ALL_AVAILABLE = 1000;
// Allow both bounded summary reads and slower details at three concurrent battles.
export const replayTimeoutMs = (limit: number, filtered = false) =>
  Math.min(1800000, Math.max(180000, limit * (filtered ? 20000 : 12000)));
export const modeLabels: Record<string, string> = {
  all: '全部模式',
  arcade: '街机 AB',
  realistic: '历史 RB',
  simulation: '全真 SB',
};
export const queryModeLabels: Record<ReplayMode, string> = {
  ...(modeLabels as Record<'all' | BaseReplayMode, string>),
  tank_arcade: '陆战街机 AB',
  tank_realistic: '陆战历史 RB',
  tank_simulation: '陆战全真 SB',
  aircraft_arcade: '空战街机 AB',
  aircraft_realistic: '空战历史 RB',
  aircraft_simulation: '空战全真 SB',
  ship_arcade: '海战街机 AB',
  ship_realistic: '海战历史 RB',
};
export function officialModeFilter(mode: ReplayMode) {
  if (mode === 'all') return { gameMode: ['arcade', 'realistic', 'simulation'], techType: 'all' };
  const [type, difficulty] = mode.split('_');
  return difficulty
    ? { gameMode: [difficulty], techType: type }
    : { gameMode: [type], techType: 'all' };
}
export const vehicleLabels: Record<string, string> = {
  aircraft: '空战',
  tank: '陆战',
  mixed: '陆空混合',
  ship: '海战',
  helicopter: '直升机',
};
export function queryFromParams(params: URLSearchParams): ReplayQuery {
  const nickname = (params.get('nickname') || '').trim();
  // One battle unless asked for more (battle cards show the latest).
  const limit = Number(params.get('limit') || 1);
  const mode = params.get('mode') || 'all';
  if (!nickname || Array.from(nickname).length > 64 || /[\u0000-\u001f\u007f]/u.test(nickname))
    throw new Error('请输入完整玩家昵称，最多 64 个字符。');
  if (!replayLimits.some((n) => n === limit))
    throw new Error('查询数量请选择 1、5、10、20、50、100 场或全部可用。');
  if (!Object.hasOwn(queryModeLabels, mode)) throw new Error('战斗模式无效。');
  const country = params.get('country') || undefined;
  if (country && !replayCountryIds.includes(country as ReplayCountry)) throw new Error('国家无效。');
  const vehicle = (params.get('vehicle') || '').trim() || undefined;
  if (
    vehicle &&
    (Array.from(vehicle).length > 64 ||
      /[\u0000-\u001f\u007f]/u.test(vehicle) ||
      !vehicleSearchText(vehicle))
  )
    throw new Error('载具名称请输入 1–64 个字符，如 F-15、苏-30。');
  const time = (key: string) => {
    const raw = params.get(key);
    if (!raw) return undefined;
    const value = Number(raw);
    if (!Number.isSafeInteger(value) || value < 0 || value > 4102444800)
      throw new Error('日期范围无效。');
    return value;
  };
  const from = time('from'),
    to = time('to');
  if (from !== undefined && to !== undefined && from > to)
    throw new Error('开始日期不能晚于结束日期。');
  return {
    nickname,
    limit,
    mode: mode as ReplayMode,
    ...(country ? { country: country as ReplayCountry } : {}),
    ...(vehicle ? { vehicle } : {}),
    ...(from !== undefined ? { from } : {}),
    ...(to !== undefined ? { to } : {}),
  };
}
export function replayUrl(id: string) {
  if (!/^\d{1,20}$/.test(id)) throw new Error('官网回放编号无效。');
  return `https://warthunder.com/en/tournament/replay/${id}`;
}
export function durationLabel(seconds: number | null) {
  if (seconds === null) return '时长未提供';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 3600)
    .toString()
    .padStart(2, '0')}:${Math.floor((total / 60) % 60)
    .toString()
    .padStart(2, '0')}:${(total % 60).toString().padStart(2, '0')}`;
}
