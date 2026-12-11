import { uiText } from '../shared/site-language';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { ReplayResult, TargetClass, VehicleBattleStats } from './core';
import { battleMatches, hasBattleFilter, hasDateWindow, inDateWindow, type ReplayQuery } from './core';
import { replayCountries } from './countries';
import { fetchTimeline } from './timeline-client';
import { useVehicleNames } from '../shared/vehicle-display-names';
import {
  aggregateVehicles,
  killDeathRatio,
  parseVehicleStats,
  targetLabels,
  UNASSIGNED,
  UNASSIGNED_NAME,
} from './vehicle-statistics';
import type { BattleHistory } from './battle-history';
// The official archive keeps about two weeks; older replays can no longer be parsed.
const PARSEABLE_MS = 13 * 86400000;
const day = (seconds: number) => new Date(seconds * 1000).toLocaleDateString('zh-CN');
const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
export function VehicleStatistics({
  result,
  details,
  onDetails,
  scope = {},
  busy = false,
}: {
  result: ReplayResult;
  details: Record<string, VehicleBattleStats>;
  onDetails: (id: string, stats: VehicleBattleStats) => void;
  /** The query's nation / vehicle / date filters: stored battles are narrowed the same way. */
  scope?: Pick<ReplayQuery, 'country' | 'vehicle' | 'from' | 'to'>;
  /** The main query is still reading scoreboards and details; classification waits for it. */
  busy?: boolean;
}) {
  // The per-vehicle table is long: collapsed until asked for, the totals stay visible.
  const names = useVehicleNames();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState(''),
    [loading, setLoading] = useState(false),
    [progress, setProgress] = useState(''),
    [failed, setFailed] = useState(0);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  // Every battle the site has kept for this player (by UID), merged with this query's battles.
  const [history, setHistory] = useState<BattleHistory | null>(null);
  const [historyRead, setHistoryRead] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ nickname: result.nickname, history: '1', limit: '10', mode: 'all' });
    fetch(`/api/replays?${params}`, { credentials: 'omit', cache: 'no-store', signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((value: BattleHistory | null) => { if (value && Array.isArray(value.battles)) setHistory(value); })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setHistoryRead(true);
      });
    return () => controller.abort();
  }, [result.nickname, result.fetchedAt]);
  const current = result.battlePerformances || (result.latestBattle ? [result.latestBattle] : []);
  const filtered = hasBattleFilter(scope) || hasDateWindow(scope);
  const performances = useMemo(() => {
    const ids = new Set(current.map((stats) => stats.replayId));
    const all = [...current, ...(history?.battles ?? []).filter((stats) => !ids.has(stats.replayId))];
    if (!filtered) return all;
    const started = new Map<string, number>();
    for (const stats of history?.battles ?? []) started.set(stats.replayId, stats.startTime);
    for (const item of result.items) started.set(item.id, item.startTime);
    return all.filter(
      (stats) =>
        (!hasDateWindow(scope) || inDateWindow(scope, started.get(stats.replayId) ?? 0)) &&
        (!hasBattleFilter(scope) || battleMatches(scope, stats)),
    );
  }, [current, history, filtered, scope.country, scope.vehicle, scope.from, scope.to, result.items]);
  // Kill classes already stored by the site count as parsed.
  const merged = useMemo(() => {
    const stored: Record<string, VehicleBattleStats> = {};
    for (const stats of history?.battles ?? []) if (stats.vehicleStats) stored[stats.replayId] = stats.vehicleStats;
    return { ...stored, ...details };
  }, [history, details]);
  const startTimes = useMemo(() => {
    const map = new Map<string, number>();
    for (const stats of history?.battles ?? []) map.set(stats.replayId, stats.startTime);
    for (const item of result.items) map.set(item.id, item.startTime);
    return map;
  }, [history, result.items]);
  const summary = useMemo(() => aggregateVehicles(performances, merged), [performances, merged]);
  const since = performances.reduce((min, stats) => Math.min(min, startTimes.get(stats.replayId) ?? Infinity), Infinity);
  const rows = summary.rows.filter((row) =>
    normalize(names.searchNames(row.id, row.name)).includes(normalize(filter)),
  );
  const games = new Set(rows.flatMap((row) => [...row.games]));
  const unparsed = performances.filter(
    (stats) => stats.status === 'available' && !(merged[stats.replayId] || stats.vehicleStats)?.complete,
  );
  const fresh = (stats: (typeof performances)[number]) =>
    Date.now() - (startTimes.get(stats.replayId) ?? 0) * 1000 < PARSEABLE_MS;
  const pending = [...new Map(unparsed.filter(fresh).map((stats) => [stats.replayId, stats])).values()];
  const expired = unparsed.filter((stats) => !fresh(stats)).length;
  // Kill classification starts by itself once the query and the stored history are in (stored battles
  // need no parsing), once per query; stopping it leaves the rest to the button.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (busy || loading || !historyRead || autoStarted.current || !pending.length) return;
    const timer = setTimeout(() => {
      autoStarted.current = true;
      void complete();
    }, 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, loading, historyRead, pending.length]);
  async function complete() {
    if (loading || !pending.length) return;
    // Any run, automatic or by the button, counts: stopping must not be undone by the automatic start.
    autoStarted.current = true;
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setFailed(0);
    let next = 0,
      done = 0,
      failures = 0;
    setProgress(`正在解析 0 / ${pending.length} 局`);
    await Promise.all(
      // The replay API reads two replays' events at a time (it bounds memory per read).
      Array.from({ length: 2 }, async () => {
        while (next < pending.length && !controller.signal.aborted) {
          const stats = pending[next++];
          try {
            const params = new URLSearchParams({
              nickname: result.nickname,
              timeline: stats.replayId,
              limit: '1',
            });
            const timeline = await fetchTimeline(params, controller.signal, (seconds) =>
              setProgress(
                `已解析 ${done} / ${pending.length} 局，服务繁忙，${seconds} 秒后自动继续…`,
              ),
            );
            const parsed = parseVehicleStats(timeline.vehicleStats);
            if (timeline.replayId !== stats.replayId || !parsed) throw Error('Missing statistics');
            if (!controller.signal.aborted) {
              onDetails(stats.replayId, parsed);
              if (!parsed.complete) failures++;
            }
          } catch {
            if (!controller.signal.aborted) failures++;
          }
          if (!controller.signal.aborted) {
            done++;
            setFailed(failures);
            setProgress(`已解析 ${done} / ${pending.length} 局`);
          }
        }
      }),
    );
    if (!controller.signal.aborted) {
      setLoading(false);
      setProgress('');
      active.current = null;
    }
  }
  if (!performances.length) return null;
  return (
    <section className="replay-aggregate" aria-label={uiText("整体载具统计")}>
      <div className="replay-aggregate-heading">
        <div>
          <h3>{uiText("整体载具统计")}</h3>
          <p>
            {filtered && (
              <span className="replay-aggregate-filter-tag">{uiText("按筛选：")}{uiText([
                  scope.country && replayCountries[scope.country]?.name,
                  scope.vehicle && `载具含“${names.label(scope.vehicle, scope.vehicle)}”`,
                  hasDateWindow(scope) &&
                    `${scope.from !== undefined ? day(scope.from) : '最早'} 至 ${scope.to !== undefined ? day(scope.to) : '今天'}`,
                ]
                  .filter(Boolean)
                  .join(' · '))}
              </span>
            )}{uiText("本站累计 ")}{summary.available}{uiText(" 局")}{uiText(filtered ? '符合条件的' : '')}{uiText("战绩")}{uiText(Number.isFinite(since) ? `（自 ${day(since)} 起）` : '')}{uiText("，其中本次查询 ")}{result.items.length}{uiText(" 局；按具体出击型号统计。 官网只保留约两周的回放，本站会长期保存查询过的对局，查询越多统计越完整。")}</p>
        </div>
        <button
          type="button"
          className="uid-secondary"
          disabled={!loading && !pending.length}
          onClick={() => {
            if (loading) {
              active.current?.abort();
              setLoading(false);
              setProgress('已停止解析，保留已读取的统计。');
            } else void complete();
          }}
        >
          {uiText(loading ? '停止统计' : pending.length ? '补全击杀分类' : '分类解析已完成')}
        </button>
      </div>
      <div className="replay-aggregate-totals">
        <span>{uiText("玩家击杀 ")}<b>{summary.kills}</b>
          {summary.unknownScores > 0 && (
            <small>（{summary.unknownScores}{uiText(" 局结算缺失，仅计已确认事件）")}</small>
          )}
        </span>
        <span>{uiText("AI 击杀 ")}<b>{summary.aiKills}</b>
          {summary.unknownAiScores > 0 && (
            <small>（{summary.unknownAiScores}{uiText(" 局结算缺失，仅计已确认事件）")}</small>
          )}
        </span>
        <span title={uiText("玩家击杀 ÷ 阵亡（没有阵亡按 1 计）")}>{uiText("阵亡 ")}<b>{summary.deaths}</b>
        </span>
        <span title={uiText("玩家击杀 ÷ 阵亡（没有阵亡按 1 计）")}>
          KD <b>{uiText(killDeathRatio(summary.kills, summary.deaths).toFixed(2))}</b>
        </span>
        <span>{uiText("完整解析")}{' '}
          <b>
            {summary.classified} / {summary.available}{uiText(" 局")}</b>
        </span>
      </div>
      {uiText((progress || failed > 0 || summary.conflicts > 0) && (
        <p className="replay-aggregate-note" role="status">
          {uiText(progress)}
          {uiText(failed > 0 && ` ${failed} 局回放未完整读取，可再次补全。`)}
          {uiText(summary.conflicts > 0 &&
            ` ${summary.conflicts} 局事件与结算不一致，仅保留结算数量，分类暂不分配。`)}
        </p>
      ))}
      <button
        type="button"
        className="replay-aggregate-toggle"
        aria-expanded={open}
        aria-controls="replay-aggregate-detail"
        onClick={() => setOpen((value) => !value)}
      >
        <ChevronDown size={16} aria-hidden="true" />
        {uiText(open ? '收起各载具明细' : `展开各载具明细（${summary.rows.filter((row) => row.id !== UNASSIGNED).length} 种载具）`)}
      </button>
      {open && (
        <div id="replay-aggregate-detail" className="replay-aggregate-detail">
          <p className="replay-aggregate-note">{uiText("同一载具一局多次出击只计 1 局；击杀按事件中的使用载具和目标类别归属，AI 单列。只用一辆载具的对局直接计入该载具；多载具对局在补全前计入“")}{uiText(UNASSIGNED_NAME)}{uiText("”，不重复分配给多个载具。")}</p>
          {expired > 0 && (
            <p className="replay-aggregate-note">{uiText("另有 ")}{expired}{uiText(" 局在官网已过期、当时未解析击杀分类，这些局的击杀计入“待分类”，局数与击杀总数仍准确。")}</p>
          )}
          <label className="replay-aggregate-filter">{uiText("筛选载具")}<input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder={uiText("输入载具名称，如 F15、苏-25…")}
            />
          </label>
          {rows.length ? (
            <div className="replay-aggregate-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{uiText("出击载具")}</th>
                    <th>{uiText("游玩局数")}</th>
                    <th>{uiText("玩家击杀")}</th>
                    <th>{uiText("场均击杀")}</th>
                    <th>{uiText("阵亡")}</th>
                    <th title={uiText("玩家击杀 ÷ 阵亡（没有阵亡按 1 计）")}>KD</th>
                    {Object.values(targetLabels).map((label) => (
                      <th key={label}>{uiText(label)}</th>
                    ))}
                    <th>{uiText("AI 击杀")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      className={row.id === UNASSIGNED ? 'replay-aggregate-pending-row' : undefined}
                      title={uiText(row.id === UNASSIGNED ? '多载具对局：补全击杀分类后分到具体载具' : undefined)}
                    >
                      <th scope="row" title={uiText(row.id)}>
                        {uiText(names.label(row.id, row.name))}
                      </th>
                      <td>{row.games.size}</td>
                      <td>{row.kills}</td>
                      <td>{uiText(row.games.size ? (row.kills / row.games.size).toFixed(2) : '—')}</td>
                      <td>{row.deaths}</td>
                      <td>{uiText(killDeathRatio(row.kills, row.deaths).toFixed(2))}</td>
                      {(Object.keys(targetLabels) as TargetClass[]).map((key) => (
                        <td key={key}>{row.targets[key]}</td>
                      ))}
                      <td>{row.aiKills}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="replay-aggregate-note">
              {uiText(filter ? '没有匹配的载具。' : '出击载具尚未确认，战绩补充或分类解析后会自动更新。')}
            </p>
          )}
          {(() => {
            const pendingRow = summary.rows.find((row) => row.id === UNASSIGNED);
            if (!pendingRow) return null;
            return (
              <p className="replay-aggregate-note replay-aggregate-pending">
                “{uiText(UNASSIGNED_NAME)}{uiText("”是 ")}{pendingRow.games.size}{uiText(" 局用了多辆载具的对局：官网结算只给全局击杀和阵亡总数，需要读取回放事件才能分到具体载具（阵亡数恰好等于所用载具数时已按每辆 1 次计入）。")}{uiText(pending.length > 0
                  ? `点击上方“补全击杀分类”读取回放后会自动分配。`
                  : '超过约两周的对局官网已删除回放，无法再分配。')}
              </p>
            );
          })()}
          {!!filter && rows.length > 0 && (
            <p className="replay-aggregate-note">{uiText("匹配载具合计：")}{games.size}{uiText(" 局，玩家击杀 ")}{rows.reduce((sum, row) => sum + row.kills, 0)}{uiText("，AI 击杀 ")}{rows.reduce((sum, row) => sum + row.aiKills, 0)}。
            </p>
          )}
        </div>
      )}
    </section>
  );
}
