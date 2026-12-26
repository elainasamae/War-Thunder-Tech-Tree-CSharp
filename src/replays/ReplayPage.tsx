import { validDay } from '../shared/local-time';
import { uiText } from '../shared/site-language';
import { OfficialPlayerProfile } from '../shared/OfficialPlayerProfile';
import { useVehicleNames } from '../shared/vehicle-display-names';
import { SiteHeader } from '../shared/SiteHeader';
import { useEffect, useRef, useState } from 'react';
import { Clock, ExternalLink, Film, Search, X } from 'lucide-react';
import { deviceTimeZone, formatLocalDateTime, formatLocalTime } from '../shared/local-time';
import { missionLabel } from './mission-label';
import { replayCountries } from './countries';
import { BattleTimeline } from './BattleTimeline';
import { VehicleStatistics } from './VehicleStatistics';
import { SuspicionCheck } from './SuspicionCheck';
import { recentNicknames, rememberNickname, saveSettings, savedSettings } from '../shared/recent-nicknames';
import { readBinding } from '../shared/game-binding';
import type { VehicleBattleStats } from './core';
import { readReplayStream } from './client-response';
import {
  durationLabel,
  modeLabels,
  queryModeLabels,
  queryFromParams,
  vehicleLabels,
  type ReplayResult,
  type BattlePerformance,
  replayLimits,
  ALL_AVAILABLE,
  replayTimeoutMs,
  replayCountryIds,
  type ReplayQuery,
} from './core';

/**
 * A calendar day in the browser's time zone, as the date inputs show it (YYYY-MM-DD). Battle times
 * and date filters follow the visitor's own time zone (user, 2026-11-07), not the site's CET day.
 */
const dayText = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return dayText(date);
};
const dayStart = (day: string) => Math.floor(new Date(`${day}T00:00:00`).getTime() / 1000);
const dayEnd = (day: string) => Math.floor(new Date(`${day}T23:59:59`).getTime() / 1000);
export type ReplayFilter = Pick<ReplayQuery, 'country' | 'vehicle' | 'from' | 'to'>;
/** What is wrong with one field alone, whatever the others hold; '' when it can be sent. */
const fieldProblem = (field: { nickname: string } | { vehicle: string }) => {
  try {
    queryFromParams(new URLSearchParams({ nickname: 'x', ...field }));
    return '';
  } catch (failure) {
    return (failure as Error).message;
  }
};

function Scoreboard({
  stats,
  nickname,
  onStatistics,
}: {
  stats: BattlePerformance;
  nickname: string;
  onStatistics: (id: string, value: VehicleBattleStats) => void;
}) {
  // The server's PR, again once the replay events add their kills and hits.
  const [timelinePr, setTimelinePr] = useState<number | null>(null);
  const names = useVehicleNames();
  const pr = timelinePr ?? (stats.status === 'available' ? (stats.pr?.value ?? null) : null);
  const [timelineVehicles, setTimelineVehicles] = useState<{ id: string; name: string }[]>([]);
  const sortieVehicles = [
    ...new Map(
      [
        ...(stats.status === 'available' ? stats.sortieVehicles || [] : []),
        ...timelineVehicles,
      ].map((vehicle) => [vehicle.id, vehicle]),
    ).values(),
  ];
  return (
    <section className="replay-performance" aria-label={uiText("本局战绩")}>
      <h4>{uiText("战绩")}</h4>
      {stats.status === 'unavailable' ? (
        <p role="status">{uiText(stats.reason)}</p>
      ) : (
        <>
          {uiText(stats.outcome === 'unknown' && stats.outcomeReason && !stats.detailsPending && (
            <p className="replay-sorties-note">{uiText(stats.outcomeReason)}</p>
          ))}
          <div className="replay-sorties" aria-label={uiText("出击载具")}>
            <span className="replay-sorties-label">{uiText("出击载具")}</span>
            {sortieVehicles.length ? (
              sortieVehicles.map((vehicle) => (
                <span className="replay-sortie-vehicle" key={vehicle.id} title={uiText(vehicle.id)}>
                  {uiText(names.label(vehicle.id, vehicle.name))}
                </span>
              ))
            ) : (
              <span className="replay-sorties-note">
                {uiText(stats.detailsPending ? '正在读取…' : '暂无法确认')}
              </span>
            )}
            {!!sortieVehicles.length && stats.sortieVehiclesComplete !== true && (
              <small className="replay-sorties-note">{uiText("已确认部分")}</small>
            )}
          </div>
          <dl className="replay-stats">
            {pr !== null && (
              <div className="replay-pr">
                <dt>PR</dt>
                <dd>{pr}</dd>
              </div>
            )}
            {(
              [
                ['玩家击杀', stats.kills],
                ['助攻', stats.assists],
                ['分数', stats.score],
                ['死亡', stats.deaths],
                ['占领', stats.captures],
                [
                  '队内排名',
                  stats.teamRank === null ? null : `${stats.teamRank} / ${stats.teamPlayers}`,
                ],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt>{uiText(label)}</dt>
                <dd>{uiText(value ?? '未提供')}</dd>
              </div>
            ))}
          </dl>
          <div className="replay-stats-detail">
            <span>{uiText("空中击杀 ")}{uiText(stats.airKills ?? '未提供')}</span>
            <span>{uiText("地面击杀 ")}{uiText(stats.groundKills ?? '未提供')}</span>
            <span>{uiText("海上击杀 ")}{uiText(stats.navalKills ?? '未提供')}</span>
            <span>{uiText("AI 击杀 ")}{uiText(stats.aiKills ?? '未提供')}</span>
            {stats.aiAirKills != null && stats.aiAirKills > 0 && (
              <span>{uiText("其中空中 AI ")}{stats.aiAirKills}</span>
            )}
          </div>
          <BattleTimeline
            replayId={stats.replayId}
            nickname={nickname}
            onVehiclesConfirmed={setTimelineVehicles}
            onStatisticsConfirmed={(id, value, next) => {
              onStatistics(id, value);
              if (next) setTimelinePr(next.value);
            }}
          />
        </>
      )}
    </section>
  );
}

const SETTINGS_KEY = 'wt-replay-settings';
export default function ReplayPage() {
  const names = useVehicleNames();
  // The address wins; otherwise the last nickname, battle count and mode this browser used.
  const [recent, setRecent] = useState(recentNicknames);
  const [nickname, setNickname] = useState(
    () => new URLSearchParams(location.search).get('nickname') || recentNicknames()[0] || '',
  );
  const [initialSettings] = useState(() =>
    savedSettings(SETTINGS_KEY, { limit: '10', mode: 'all' }, (v) =>
      replayLimits.some((n) => String(n) === v.limit) && typeof v.mode === 'string' && Object.hasOwn(queryModeLabels, v.mode),
    ),
  );
  // A signed-in account's bound nickname comes before the remembered one (not before the address).
  const [bound, setBound] = useState<string | null>(null);
  useEffect(() => {
    void readBinding().then((value) => {
      if (!value?.nickname) return;
      setBound(value.nickname);
      if (!new URLSearchParams(location.search).get('nickname')) setNickname((current) => (current === (recentNicknames()[0] || '') ? value.nickname! : current));
    });
  }, []);
  const [limit, setLimit] = useState(initialSettings.limit);
  const [mode, setMode] = useState(initialSettings.mode);
  // Optional filters (also kept in the address so a link reopens the same query).
  const [country, setCountry] = useState(() => {
    const value = new URLSearchParams(location.search).get('country') || '';
    return (replayCountryIds as readonly string[]).includes(value) ? value : '';
  });
  const [vehicle, setVehicle] = useState(
    () => new URLSearchParams(location.search).get('vehicle')?.slice(0, 64) || '',
  );
  const [fromDate, setFromDate] = useState(() => validDay(new URLSearchParams(location.search).get('from')));
  const [toDate, setToDate] = useState(() => validDay(new URLSearchParams(location.search).get('to')));
  const [applied, setApplied] = useState<ReplayFilter>({});
  const today = dayText(new Date());
  const futureDate = fromDate > today || toDate > today;
  const wrongDates = futureDate || !!(fromDate && toDate && fromDate > toDate);
  // A field the last try could not send is judged again with every change, on its own.
  const [checked, setChecked] = useState(false);
  const nameField = useRef<HTMLInputElement>(null),
    vehicleField = useRef<HTMLInputElement>(null);
  const nameProblem = fieldProblem({ nickname }),
    vehicleProblem = vehicle.trim() ? fieldProblem({ vehicle: names.replayFilter(vehicle.trim()) }) : '';
  const problems = checked ? [nameProblem, vehicleProblem].filter(Boolean) : [];
  const filtering = !!(country || vehicle.trim() || fromDate || toDate);
  const presets: [string, string, string][] = [
    ['不限', '', ''],
    ['今天', today, today],
    ['近 3 天', daysAgo(2), today],
    ['近 7 天', daysAgo(6), today],
  ];
  const [onlyWithPerformance, setOnlyWithPerformance] = useState(false);
  const [profileNickname, setProfileNickname] = useState('');
  const [result, setResult] = useState<ReplayResult | null>(null);
  const [statistics, setStatistics] = useState<Record<string, VehicleBattleStats>>({});
  function recordStatistics(id: string, value: VehicleBattleStats) {
    setStatistics((previous) => ({ ...previous, [id]: value }));
  }
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const active = useRef<AbortController | null>(null);
  function finishPending() {
    setResult((value) =>
      value
        ? {
            ...value,
            battlePerformances: value.battlePerformances?.map((stats) =>
              stats.status === 'available' ? { ...stats, detailsPending: false } : stats,
            ),
          }
        : value,
    );
  }
  function stopLoading() {
    active.current?.abort();
    active.current = null;
    setLoading(false);
    setProgress('');
    finishPending();
  }
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  async function search(event: React.SyntheticEvent, performance = false) {
    event.preventDefault();
    if (loading || wrongDates) return;
    const params = new URLSearchParams({ nickname, limit, mode, details: '1', stream: '1' });
    if (performance) params.set('performance', 'all');
    if (onlyWithPerformance) params.set('onlyWithPerformance', '1');
    if (country) params.set('country', country);
    if (vehicle.trim()) params.set('vehicle', names.replayFilter(vehicle.trim()));
    if (fromDate) params.set('from', String(dayStart(fromDate)));
    if (toDate) params.set('to', String(dayEnd(toDate)));
    let filter: ReplayFilter;
    try {
      const query = queryFromParams(params);
      filter = { country: query.country, vehicle: query.vehicle, from: query.from, to: query.to };
    } catch (failure) {
      if (nameProblem || vehicleProblem) {
        setError('');
        setChecked(true);
        (nameProblem ? nameField : vehicleField).current?.focus();
      } else setError((failure as Error).message);
      return;
    }
    setChecked(false);
    const narrowed = onlyWithPerformance || !!filter.country || !!filter.vehicle;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setProfileNickname(nickname.trim());
    setResult(null);
    setStatistics({});
    setApplied(filter);
    setError('');
    setProgress('');
    setLoading(true);
    try {
      const response = await fetch(`/api/replays?${params}`, {
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(replayTimeoutMs(Number(limit), narrowed) + 10000),
        ]),
        cache: 'no-store',
        credentials: 'omit',
      });
      const data = await readReplayStream(response, (update) => {
        if (active.current !== controller || controller.signal.aborted) return;
        setResult(update.value);
        setProgress(
          update.phase === 'stats'
            ? update.total >= ALL_AVAILABLE ? `已读取战绩 ${update.loaded} 场，继续读取官网全部可用回放…` : `已读取战绩 ${update.loaded} / ${update.total} 场`
            : `战绩已显示，正在补充胜负与载具 ${update.loaded} / ${update.total} 场`,
        );
        if (update.phase === 'details') setLoading(false);
      });
      if (active.current !== controller || controller.signal.aborted) return;
      if (
        !Array.isArray(data.items) ||
        typeof data.nickname !== 'string' ||
        typeof data.fetchedAt !== 'string'
      )
        throw new Error('查询服务未返回有效回放数据。');
      setResult(data);
      setRecent(rememberNickname(data.nickname));
      saveSettings(SETTINGS_KEY, { limit, mode });
      const address = new URLSearchParams({ nickname: data.nickname });
      if (country) address.set('country', country);
      if (filter.vehicle) address.set('vehicle', filter.vehicle);
      if (fromDate) address.set('from', fromDate);
      if (toDate) address.set('to', toDate);
      const lang = new URLSearchParams(location.search).get('lang');
      if (lang) address.set('lang', lang);
      history.replaceState(history.state, '', `?${address}${location.hash}`);
    } catch (failure) {
      if (active.current !== controller || controller.signal.aborted) return;
      finishPending();
      setError(
        failure instanceof Error && ['TimeoutError', 'AbortError'].includes(failure.name)
          ? '查询超时，请稍后重试。'
          : failure instanceof TypeError || failure instanceof SyntaxError
            ? '无法连接回放查询服务，请稍后重试。'
            : (failure as Error).message,
      );
    } finally {
      if (active.current === controller) {
        setLoading(false);
        setProgress('');
      }
    }
  }
  return (
    <div className="uid-page replay-page">
      <SiteHeader current="/replays/" />
      <main className="uid-main">
        <div className="uid-heading">
          <div>
            <p className="uid-eyebrow">RECENT BATTLES</p>
            <h1>{uiText("玩家近期回放")}</h1>
            <p>{uiText("输入完整昵称，查找最近完成的战斗。")}</p>
          </div>
        </div>
        <form className="replay-search" onSubmit={(event) => void search(event)}>
          <label className="replay-name">{uiText("玩家昵称")}<input
              ref={nameField}
              aria-invalid={(checked && !!nameProblem) || undefined}
              required
              maxLength={64}
              autoComplete="off"
              spellCheck={false}
              aria-label={uiText("玩家昵称")}
              list="replay-recent-nicknames"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
            <datalist id="replay-recent-nicknames">
              {[...new Set([...(bound ? [bound] : []), ...recent])].map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            {uiText(bound && bound !== nickname && (
              <button type="button" className="replay-bound-name" onClick={() => setNickname(bound)}>{uiText("使用绑定昵称 ")}{uiText(bound)}
              </button>
            ))}
          </label>
          <label>{uiText("战斗模式")}<select value={mode} onChange={(e) => setMode(e.target.value)}>
              {Object.entries(queryModeLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {uiText(label)}
                </option>
              ))}
            </select>
          </label>
          <label>{uiText("最近场数")}<select value={limit} onChange={(e) => setLimit(e.target.value)}>
              {replayLimits.map((n) => (
                <option key={n} value={n}>
                  {uiText(n === ALL_AVAILABLE ? '全部可用（约两周）' : `最近 ${n} 场`)}
                </option>
              ))}
            </select>
          </label>
          <div className="replay-filters" role="group" aria-label={uiText("筛选条件")}>
            <div className="replay-filter-row">
              <span className="replay-filter-label">{uiText("国家")}</span>
              <div className="replay-chips">
                <button
                  type="button"
                  className={`replay-chip ${country ? '' : 'active'}`}
                  aria-pressed={!country}
                  onClick={() => setCountry('')}
                >{uiText("全部")}</button>
                {replayCountryIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`replay-chip ${country === id ? 'active' : ''}`}
                    aria-pressed={country === id}
                    onClick={() => setCountry(country === id ? '' : id)}
                  >
                    <img src={replayCountries[id].flag} alt="" />
                    {uiText(replayCountries[id].name)}
                  </button>
                ))}
              </div>
            </div>
            <div className="replay-filter-grid">
              <label>{uiText("载具")}<input
                  ref={vehicleField}
                  aria-invalid={(checked && !!vehicleProblem) || undefined}
                  value={vehicle}
                  maxLength={64}
                  autoComplete="off"
                  spellCheck={false}
                  list="replay-vehicle-options"
                  aria-label={uiText("按载具筛选")}
                  placeholder={uiText("名称或编号，如 F-15、苏-30、T-90M")}
                  onChange={(e) => setVehicle(e.target.value)}
                />
                <datalist id="replay-vehicle-options">
                  {[
                    ...new Set(
                      (result?.battlePerformances ?? []).flatMap((stats) =>
                        stats.status === 'available'
                          ? (stats.sortieVehicles ?? []).map((v) => names.label(v.id, v.name))
                          : [],
                      ),
                    ),
                  ].map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>
              <div className="replay-date">
                <span className="replay-filter-label">{uiText("日期")}</span>
                <div className="replay-date-inputs">
                  <input
                    type="date"
                    aria-invalid={wrongDates}
                    aria-describedby={wrongDates ? 'wt-date-error' : undefined}
                    aria-label={uiText("开始日期")}
                    value={fromDate}
                    max={toDate && toDate < today ? toDate : today}
                    onChange={(e) => setFromDate(e.target.value)}
                  />
                  <span>{uiText("至")}</span>
                  <input
                    type="date"
                    aria-invalid={wrongDates}
                    aria-describedby={wrongDates ? 'wt-date-error' : undefined}
                    aria-label={uiText("结束日期")}
                    value={toDate}
                    min={fromDate || undefined}
                    max={today}
                    onChange={(e) => setToDate(e.target.value)}
                  />
                </div>
                <div className="replay-chips">
                  {presets.map(([label, from, to]) => (
                    <button
                      key={label}
                      type="button"
                      className={`replay-chip ${fromDate === from && toDate === to ? 'active' : ''}`}
                      aria-pressed={fromDate === from && toDate === to}
                      onClick={() => {
                        setFromDate(from);
                        setToDate(to);
                      }}
                    >
                      {uiText(label)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {filtering && (
              <p className="replay-filter-note">
                {wrongDates ? (
                  <span id="wt-date-error" role="alert" className="uid-form-error">
                    {uiText(futureDate ? '日期不能晚于今天。' : '开始日期不能晚于结束日期。')}
                  </span>
                ) : (
                  uiText(country || vehicle.trim()
                    ? '按国家或载具筛选时，只显示符合条件且有战绩的对局；本站已保存的对局无需重复读取。'
                    : '只显示所选日期内的对局。')
                )}
                <button
                  type="button"
                  className="replay-clear-filters"
                  onClick={() => {
                    setCountry('');
                    setVehicle('');
                    setFromDate('');
                    setToDate('');
                  }}
                >
                  <X size={14} />{uiText("清除筛选")}</button>
              </p>
            )}
          </div>
          <div className="replay-search-actions">
            <button
              className="uid-primary"
              disabled={loading || wrongDates}
              type="button"
              onClick={(event) => void search(event, true)}
            >
              <Search size={18} />{uiText("查询战绩")}</button>
            <button className="uid-secondary" disabled={loading || wrongDates} type="submit">
              {uiText(loading ? '正在查询…' : '查询回放')}
            </button>
            {uiText((loading || progress) && (
              <button className="uid-secondary" type="button" onClick={stopLoading}>{uiText("停止加载")}</button>
            ))}
            <label className="replay-only-performance">
              <input
                type="checkbox"
                checked={onlyWithPerformance}
                disabled={loading}
                onChange={(event) => setOnlyWithPerformance(event.target.checked)}
              />{uiText("只查看有战绩的对局")}</label>
          </div>
        </form>
        <OfficialPlayerProfile nickname={profileNickname} />
        <p className="replay-help">{uiText("保留完整昵称及 @live / @psn 等后缀。点击回放后，在官网选择开始播放，并保持游戏客户端已启动。")}</p>
        <div aria-live="polite" aria-busy={loading}>
          {problems.length > 0 && (
            <div className="replay-message replay-error" role="alert">
              {problems.map((problem) => <div key={problem}>{uiText(problem)}</div>)}
            </div>
          )}
          {uiText(error && (
            <div className="replay-message replay-error" role="alert">
              {uiText(error)}
            </div>
          ))}
          {loading && (
            <div className="replay-message">
              {uiText(progress ||
                (onlyWithPerformance ? '正在查找有战绩的对局…' : '正在查询官网战斗记录…'))}
            </div>
          )}
          {uiText(!loading && progress && (
            <div className="replay-message" role="status">
              {uiText(progress)}
            </div>
          ))}
          {!loading && !error && !problems.length && !result && (
            <div className="replay-empty">
              <Film size={34} />
              <h2>{uiText("查找一名玩家的最近战斗")}</h2>
              <p>{uiText("查询结果按时间从新到旧显示。")}</p>
            </div>
          )}
          {result && (
            <section aria-label={uiText("查询结果")}>
              <div className="replay-summary">
                <h2>
                  {result.nickname}{' '}
                  <span>{uiText("最近 ")}{result.items.length}{uiText(" 场")}{uiText(result.performanceFilter ? '有战绩对局' : '')}
                  </span>
                </h2>
                <small>{uiText("查询于 ")}{uiText(formatLocalTime(result.fetchedAt))}{uiText(" · 设备时区 ")}{uiText(deviceTimeZone())}
                </small>
              </div>
              <VehicleStatistics
                key={`${result.nickname}:${result.fetchedAt}`}
                result={result}
                details={statistics}
                onDetails={recordStatistics}
                scope={applied}
                busy={loading || !!progress}
              />
              {result.performanceFilter &&
                result.items.length < result.performanceFilter.requested && (
                  <p className="replay-filter-note" role="status">{uiText("已检查 ")}{result.performanceFilter.scanned}{uiText(" 局，找到 ")}{result.items.length}{' '}{uiText("局有战绩的对局，未补足所选的 ")}{result.performanceFilter.requested}{uiText(" 局。")}{uiText(result.performanceFilter.stopped === 'timeout'
                      ? '查询时间已到，可稍后重试。'
                      : result.performanceFilter.stopped === 'scan_limit'
                        ? '已达到本次查询范围上限。'
                        : '已查完官网返回的记录。')}
                  </p>
                )}
              {!result.items.length && (
                <div className="replay-message">
                  {uiText(result.performanceFilter
                    ? '暂未找到有战绩的对局，可取消勾选查看回放。'
                    : '暂未找到该昵称的回放。请检查昵称是否完整、是否改名，或稍后再试。')}
                </div>
              )}
              <div className="replay-list">
                {result.items.map((item) => {
                  const stats =
                    result.battlePerformances?.find((entry) => entry.replayId === item.id) ||
                    (result.latestBattle?.replayId === item.id ? result.latestBattle : undefined);
                  return (
                    <article className="replay-card" key={item.id}>
                      <div className="replay-card-title">
                        <span className="replay-icon">
                          <Film size={20} />
                        </span>
                        <div>
                          <div className="replay-mission-row">
                            <h3 title={uiText(item.mission)}>
                              {uiText(missionLabel(item.mission, item.vehicleType))}
                            </h3>
                            {stats?.status === 'available' && (
                              <small
                                className={`replay-outcome replay-outcome-${stats.outcome || 'unknown'}`}
                                title={
                                  uiText(stats.outcomeReason ||
                                  (stats.outcome === 'unknown'
                                    ? '回放的结束票数不足以确认胜负，或结果读取暂时失败；重新查询会再次尝试'
                                    : undefined))
                                }
                              >
                                {uiText(stats.outcome === 'victory'
                                  ? '胜利'
                                  : stats.outcome === 'defeat'
                                    ? '失败'
                                    : stats.detailsPending
                                      ? '胜负读取中…'
                                      : '胜负无法确认')}
                              </small>
                            )}
                            <small
                              className="replay-room-rating"
                              title={
                                uiText(item.roomBattleRating == null
                                  ? stats?.status === 'unavailable'
                                    ? stats.reason
                                    : '此回放缺少可验证的完整匹配权重，无法确认房间最高值'
                                  : item.roomBattleRatingEstimated
                                    ? '部分玩家汇总权重缺失，此值取同一回放内已计入载具的最高权重，可能存在阵容调整差异'
                                    : '按本局双方玩家的最高分房权重计算')
                              }
                            >
                              {uiText(typeof item.roomBattleRating === 'number' &&
                              Number.isFinite(item.roomBattleRating)
                                ? `分房权重${item.roomBattleRatingEstimated ? '约' : ''} ${item.roomBattleRating.toFixed(1)}`
                                : loading && !stats
                                  ? '权重读取中…'
                                  : '权重未提供')}
                            </small>
                            {(item.playerCountries ?? [])
                              .filter((id) => replayCountries[id])
                              .map((id) => (
                                <small className="replay-country" key={id}>
                                  <img src={replayCountries[id].flag} alt="" />
                                  {uiText(replayCountries[id].name)}
                                </small>
                              ))}
                          </div>
                          <time
                            dateTime={new Date(item.startTime * 1000).toISOString()}
                            title={uiText(`按设备时区 ${deviceTimeZone()} 显示`)}
                          >
                            {uiText(formatLocalDateTime(item.startTime * 1000))}
                          </time>
                        </div>
                      </div>
                      <div className="replay-card-meta">
                        <span>{uiText(modeLabels[item.mode] || item.mode || '模式未提供')}</span>
                        {uiText(item.vehicleType && (
                          <span>{uiText(vehicleLabels[item.vehicleType] || item.vehicleType)}</span>
                        ))}
                        <span>
                          <Clock size={14} />
                          {uiText(durationLabel(item.duration))}
                        </span>
                      </div>
                      <a
                        className="replay-open"
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >{uiText("打开回放 ")}<ExternalLink size={16} />
                      </a>
                      {(result.battlePerformances?.find((stats) => stats.replayId === item.id) ||
                        (result.latestBattle?.replayId === item.id
                          ? result.latestBattle
                          : undefined)) && (
                        <Scoreboard
                          key={`${result.nickname}:${item.id}`}
                          nickname={result.nickname}
                          onStatistics={recordStatistics}
                          stats={
                            (result.battlePerformances?.find(
                              (stats) => stats.replayId === item.id,
                            ) || result.latestBattle)!
                          }
                        />
                      )}
                      {item.vehicleType !== 'aircraft' && (
                        <SuspicionCheck replayId={item.id} nickname={result.nickname} />
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
