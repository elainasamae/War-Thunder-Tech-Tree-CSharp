import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Helicopter, Plane, RefreshCw, Search, Ship, UserRound } from 'lucide-react';
import { Tank } from '../tree/TankIcon';
import { SiteHeader } from '../shared/SiteHeader';
import { useVehicleNames } from '../shared/vehicle-display-names';
import { OfficialPlayerProfile } from '../shared/OfficialPlayerProfile';
import { StatsTabs } from '../shared/StatsTabs';
import type { BattlePerformance, ReplayResult } from '../replays/core';
import type { BattleHistory } from '../replays/battle-history';
import { readReplayStream } from '../replays/client-response';
import { replayCountries } from '../replays/countries';
import { recentNicknames, rememberNickname } from '../shared/recent-nicknames';
import { readBinding } from '../shared/game-binding';
import { kindLabels, playerProfile, type ProfileBattle, type ProfileRow, type VehicleKind } from '../replays/player-profile';

const day = (seconds: number | null) => (seconds ? new Date(seconds * 1000).toLocaleDateString('zh-CN') : '—');
const percent = (value: number | null) => (value === null ? '—' : `${(value * 100).toFixed(1)}%`);
const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
type Available = Extract<BattlePerformance, { status: 'available' }>;

type SortKey = 'country' | 'rank' | 'name' | 'wins' | 'battles' | 'winRate' | 'pr' | 'deaths' | 'air' | 'ground' | 'naval' | 'aiKills';
// The columns of the game's own vehicle statistics (without respawns, which replays do not tell
// per vehicle), plus AI kills.
const COLUMNS: [SortKey, string, string?][] = [
  ['country', '国家'],
  ['rank', '等级'],
  ['name', '载具'],
  ['wins', '胜利'],
  ['battles', '对局'],
  ['winRate', '胜率', '按已确认胜负的对局计算'],
  ['pr', '场均 PR'],
  ['deaths', '死亡'],
  ['air', '空中击杀', '击毁玩家的飞机与直升机'],
  ['ground', '地面击杀', '击毁玩家的地面载具'],
  ['naval', '海上击杀', '击毁玩家的舰船'],
  ['aiKills', '击杀 AI'],
];
// Time ranges in days; 'custom' reads the from/to dates.
const RANGES = [
  ['all', '全部'],
  ['1', '近 1 天'],
  ['3', '近 3 天'],
  ['7', '近 1 周'],
  ['14', '近 2 周'],
  ['30', '近 1 月'],
  ['90', '近 3 月'],
  ['custom', '自定义'],
] as const;
type Range = (typeof RANGES)[number][0];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Start and end (Unix seconds, end exclusive) of a range; custom dates are local days. */
function rangeWindow(range: Range, from: string, to: string): [number, number] {
  if (range === 'all') return [-Infinity, Infinity];
  if (range !== 'custom') return [Date.now() / 1000 - Number(range) * 86400, Infinity];
  const local = (date: string) => new Date(`${date}T00:00:00`).getTime() / 1000;
  return [DATE.test(from) ? local(from) : -Infinity, DATE.test(to) ? local(to) + 86400 : Infinity];
}
const KIND_ICON: Record<VehicleKind, typeof Plane> = { ground: Tank, air: Plane, helicopter: Helicopter, naval: Ship, other: Plane };
// Tech tree files per nation and branch, for vehicle ranks.
const TREE_BRANCH: Partial<Record<VehicleKind, string[]>> = {
  ground: ['ground'],
  air: ['aviation'],
  helicopter: ['helicopter'],
  naval: ['ship', 'boat'],
};

export default function PlayerPage() {
  const names = useVehicleNames();
  const address = new URLSearchParams(location.search);
  const fromAddress = address.get('nickname') ?? '';
  // The address wins; otherwise the last nickname this browser looked up (shown, not queried).
  const [recent, setRecent] = useState(recentNicknames);
  const [nickname, setNickname] = useState(() => fromAddress || recentNicknames()[0] || '');
  const initial = fromAddress;
  // A signed-in account's bound nickname comes before the remembered one (not before the address).
  const [bound, setBound] = useState<string | null>(null);
  useEffect(() => {
    void readBinding().then((value) => {
      if (!value?.nickname) return;
      setBound(value.nickname);
      if (!fromAddress) setNickname((current) => (current === (recentNicknames()[0] || '') ? value.nickname! : current));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [player, setPlayer] = useState('');
  const [battles, setBattles] = useState<ProfileBattle[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sync, setSync] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [kind, setKind] = useState<VehicleKind | 'all'>('all');
  const [country, setCountry] = useState('');
  const [filter, setFilter] = useState('');
  const [range, setRange] = useState<Range>(() => {
    const days = address.get('days');
    if (address.has('from') || address.has('to')) return 'custom';
    return RANGES.some(([key]) => key === days) ? (days as Range) : 'all';
  });
  const [from, setFrom] = useState(() => (DATE.test(address.get('from') ?? '') ? address.get('from')! : ''));
  const [to, setTo] = useState(() => (DATE.test(address.get('to') ?? '') ? address.get('to')! : ''));
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'battles', desc: true });
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function readHistory(name: string, signal: AbortSignal) {
    const params = new URLSearchParams({ nickname: name, history: '1', limit: '10', mode: 'all' });
    const response = await fetch(`/api/replays?${params}`, { credentials: 'omit', cache: 'no-store', signal });
    const value = (await response.json().catch(() => null)) as (BattleHistory & { error?: string }) | null;
    if (!response.ok || !value || !Array.isArray(value.battles)) throw Error(value?.error || '读取本站保存的战绩失败，请稍后重试。');
    return value.battles as ProfileBattle[];
  }
  /** Reads the newest battles from the official site; the site keeps every one it reads. */
  async function syncRecent(name: string, limit: number, signal: AbortSignal) {
    const params = new URLSearchParams({ nickname: name, limit: String(limit), mode: 'all', details: '1', stream: '1', performance: 'all' });
    const response = await fetch(`/api/replays?${params}`, { credentials: 'omit', cache: 'no-store', signal });
    const result: ReplayResult = await readReplayStream(response, (update) => {
      const read = (update.value.battlePerformances ?? []).filter((p) => p?.status === 'available').length;
      setSync(`正在同步最近 ${update.value.items.length} 局：已读取 ${read} 局战绩…`);
    });
    const items = new Map(result.items.map((i) => [i.id, i]));
    return (result.battlePerformances ?? [])
      .filter((p): p is Available => p?.status === 'available')
      .map((p) => {
        const item = items.get(p.replayId);
        return { ...p, startTime: item?.startTime ?? 0, mode: item?.mode, vehicleType: item?.vehicleType };
      });
  }
  const merge = (a: ProfileBattle[], b: ProfileBattle[]) => [...new Map([...a, ...b].map((x) => [x.replayId, x])).values()];

  /** Keeps the nickname and time range in the address, so the view can be shared. */
  function writeAddress(name: string, next = { range, from, to }) {
    const params = new URLSearchParams({ nickname: name });
    if (next.range === 'custom') {
      if (next.from) params.set('from', next.from);
      if (next.to) params.set('to', next.to);
    } else if (next.range !== 'all') params.set('days', next.range);
    history.replaceState(null, '', `/player/?${params}`);
  }
  function chooseRange(next: { range: Range; from: string; to: string }) {
    setRange(next.range);
    setFrom(next.from);
    setTo(next.to);
    if (player) writeAddress(player, next);
  }

  async function load(name: string, limit = 20) {
    const trimmed = name.trim();
    if (!trimmed) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setError('');
    setSync('');
    if (trimmed !== player) setBattles([]);
    setPlayer(trimmed);
    setRecent(rememberNickname(trimmed));
    writeAddress(trimmed);
    try {
      const stored = await readHistory(trimmed, controller.signal);
      setBattles(stored);
      setLoading(false);
      // Then bring in the newest battles, which also stores them for next time.
      setSyncing(true);
      setSync(`正在同步最近 ${limit} 局…`);
      const fresh = await syncRecent(trimmed, limit, controller.signal);
      const again = await readHistory(trimmed, controller.signal).catch(() => stored);
      setBattles(merge(again, fresh));
      setSync(`已同步最近 ${limit} 局。`);
    } catch (e) {
      if (controller.signal.aborted) return;
      setError((e as Error).message || '查询失败，请稍后重试。');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setSyncing(false);
      }
    }
  }
  useEffect(() => {
    if (initial) void load(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // No replay parsing here: vehicles come from what each stored battle already records.
  const all = useMemo(() => playerProfile(battles), [battles]);
  const profile = useMemo(() => {
    if (range === 'all') return all;
    const [start, end] = rangeWindow(range, from, to);
    return playerProfile(battles.filter((b) => b.startTime >= start && b.startTime < end));
  }, [all, battles, range, from, to]);

  const countries = useMemo(() => [...new Set(profile.rows.map((r) => r.country).filter((c): c is string => !!c && !!replayCountries[c]))], [profile.rows]);
  const kinds = useMemo(() => [...new Set(profile.rows.map((r) => r.kind))], [profile.rows]);
  // Vehicle ranks from the tech tree files of the nations and branches in the table.
  const [ranks, setRanks] = useState<Record<string, number>>({});
  const trees = useMemo(
    () => [...new Set(profile.rows.flatMap((r) => (r.country ? (TREE_BRANCH[r.kind] ?? []).map((branch) => `${r.country}-${branch}`) : [])))].sort().join(','),
    [profile.rows],
  );
  useEffect(() => {
    if (!trees) return;
    let alive = true;
    for (const tree of trees.split(','))
      fetch(`/${tree}.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { vehicles?: { unit_id?: string; rank_number?: number }[] } | null) => {
          if (!alive || !Array.isArray(data?.vehicles)) return;
          const found: Record<string, number> = {};
          for (const v of data.vehicles) if (v.unit_id && Number.isInteger(v.rank_number)) found[v.unit_id] = v.rank_number!;
          setRanks((r) => ({ ...r, ...found }));
        })
        .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [trees]);
  const sortValue: Record<SortKey, (row: ProfileRow) => number | string> = {
    country: (r) => (r.country && replayCountries[r.country]?.name) || '',
    rank: (r) => ranks[r.id] ?? 0,
    name: (r) => names.label(r.id, r.name),
    wins: (r) => r.wins,
    battles: (r) => r.battles,
    winRate: (r) => r.winRate ?? -1,
    pr: (r) => r.pr ?? -1,
    deaths: (r) => r.deaths,
    air: (r) => r.air,
    ground: (r) => r.ground,
    naval: (r) => r.naval,
    aiKills: (r) => r.aiKills,
  };
  const rows = profile.rows
    .filter((r) => (kind === 'all' || r.kind === kind) && (!country || r.country === country) && normalize(names.searchNames(r.id, r.name)).includes(normalize(filter)))
    .sort((a, b) => {
      const x = sortValue[sort.key](a),
        y = sortValue[sort.key](b);
      const order = typeof x === 'string' ? x.localeCompare(y as string, 'zh') : (x as number) - (y as number);
      return (sort.desc ? -order : order) || b.battles - a.battles;
    });

  return (
    <div className="uid-page player-page">
      <SiteHeader current="/player/" />
      <main className="uid-main">
        <StatsTabs current="/player/" />
        <div className="uid-heading">
          <div>
            <p className="uid-eyebrow">PLAYER DATA</p>
            <h1>玩家数据</h1>
            <p>按载具查看一名玩家的对局、胜率、击杀和死亡。</p>
          </div>
        </div>
        <form
          className="replay-search player-search"
          onSubmit={(e) => {
            e.preventDefault();
            void load(nickname);
          }}
        >
          <label className="replay-name">
            玩家昵称
            <input required maxLength={64} autoComplete="off" spellCheck={false} aria-label="玩家昵称" list="player-recent-nicknames" value={nickname} placeholder="完整昵称，含 @live / @psn 后缀" onChange={(e) => setNickname(e.target.value)} />
            <datalist id="player-recent-nicknames">
              {[...new Set([...(bound ? [bound] : []), ...recent])].map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            {bound && bound !== nickname && (
              <button type="button" className="replay-bound-name" onClick={() => setNickname(bound)}>
                使用绑定昵称 {bound}
              </button>
            )}
          </label>
          <div className="replay-search-actions">
            <button className="uid-primary" type="submit" disabled={loading}>
              <Search size={18} />
              查询
            </button>
            {player && (
              <button className="uid-secondary" type="button" disabled={loading || syncing} title="读取官网仍保留的全部回放（约两周），较慢" onClick={() => void load(player, 1000)}>
                <RefreshCw size={16} />
                同步近两周全部对局
              </button>
            )}
          </div>
        </form>
        <OfficialPlayerProfile nickname={player} />
        <div aria-live="polite">
          {error && <div className="replay-message replay-error" role="alert">{error}</div>}
          {loading && <div className="replay-message">正在读取本站保存的战绩…</div>}
          {!player && !loading && (
            <div className="replay-empty">
              <UserRound size={34} />
              <h2>查看一名玩家的载具数据</h2>
              <p>先显示本站已保存的对局，再自动同步官网最近的对局。</p>
            </div>
          )}
          {sync && (
            <p className="player-status" role="status">
              {sync}
            </p>
          )}
        </div>
        {player && !loading && (
          <section className="player-data" aria-label="玩家数据">
            <h2>
              {player}
              <small>
                本站保存 {all.battles} 局 · {day(all.since)} 至 {day(all.until)}
              </small>
            </h2>
            {all.battles === 0 ? (
              <p className="player-note">{syncing ? '正在从官网同步…' : '本站还没有这名玩家的对局。官网只保留约两周的回放；请确认昵称完整。'}</p>
            ) : (
              <>
                <div className="player-range">
                  <div className="player-kinds" role="group" aria-label="时间范围">
                    {RANGES.map(([key, label]) => (
                      <button key={key} type="button" aria-pressed={range === key} onClick={() => chooseRange({ range: key, from, to })}>
                        {label}
                      </button>
                    ))}
                  </div>
                  {range === 'custom' && (
                    <span className="player-dates">
                      <input type="date" aria-label="开始日期" value={from} max={to || undefined} onChange={(e) => chooseRange({ range, from: e.target.value, to })} />
                      至
                      <input type="date" aria-label="结束日期" value={to} min={from || undefined} onChange={(e) => chooseRange({ range, from, to: e.target.value })} />
                    </span>
                  )}
                  {range !== 'all' && <span className="player-range-count">所选时间内 {profile.battles} 局</span>}
                </div>
                {profile.battles === 0 ? (
                  <p className="player-note">所选时间内没有对局。</p>
                ) : (
                  <>
                    <dl className="player-totals">
                      <div><dt>对局</dt><dd>{profile.battles}</dd></div>
                      <div><dt>胜率</dt><dd>{percent(profile.winRate)}<small>{profile.wins} 胜 / {profile.losses} 负</small></dd></div>
                      <div><dt>击杀玩家</dt><dd>{profile.kills}</dd></div>
                      <div><dt>击杀 AI</dt><dd>{profile.aiKills}</dd></div>
                      <div><dt>死亡</dt><dd>{profile.deaths}</dd></div>
                      <div><dt>KD</dt><dd>{profile.kd.toFixed(2)}</dd></div>
                      <div><dt>场均 PR</dt><dd>{profile.pr ?? '—'}</dd></div>
                    </dl>
                    <div className="player-filters">
                      <div className="player-kinds" role="group" aria-label="载具类型">
                        {(['all', ...kinds] as const).map((k) => (
                          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
                            {k === 'all' ? '全部' : kindLabels[k]}
                          </button>
                        ))}
                      </div>
                      <select aria-label="国家" value={country} onChange={(e) => setCountry(e.target.value)}>
                        <option value="">全部国家</option>
                        {countries.map((c) => (
                          <option key={c} value={c}>{replayCountries[c].name}</option>
                        ))}
                      </select>
                      <input aria-label="筛选载具" placeholder="筛选载具，如 F-15、豹 2" value={filter} onChange={(e) => setFilter(e.target.value)} />
                    </div>
                    <div className="player-table-wrap">
                      <table className="player-table">
                        <thead>
                          <tr>
                            <th>#</th>
                            {COLUMNS.map(([key, label, help]) => (
                              <th key={key} title={help} aria-sort={sort.key === key ? (sort.desc ? 'descending' : 'ascending') : undefined}>
                                <button type="button" onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : !['name', 'country'].includes(key) }))}>
                                  {label}
                                  {sort.key === key && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                                </button>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((r, i) => {
                            const Icon = KIND_ICON[r.kind];
                            return (
                              <tr key={r.id}>
                                <td className="player-index">{i + 1}</td>
                                <td>{r.country && replayCountries[r.country] ? <img className="player-flag" src={replayCountries[r.country].flag} alt={replayCountries[r.country].name} title={replayCountries[r.country].name} /> : '—'}</td>
                                <td>{ranks[r.id] ?? '—'}</td>
                                <td>
                                  <span className="player-vehicle" title={`${kindLabels[r.kind]} · ${r.id}`}>
                                    <Icon size={15} aria-label={kindLabels[r.kind]} />
                                    <b>{names.label(r.id, r.name)}</b>
                                  </span>
                                </td>
                                <td className="player-wins">{r.wins}</td>
                                <td>{r.battles}</td>
                                <td>{r.winRate === null ? '—' : `${Math.round(r.winRate * 100)}%`}</td>
                                <td>{r.pr ?? '—'}</td>
                                <td>{r.deaths}</td>
                                <td>{r.air}</td>
                                <td>{r.ground}</td>
                                <td>{r.naval}</td>
                                <td>{r.aiKills}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    {!rows.length && <p className="player-note">没有符合筛选的载具。</p>}
                    {profile.unassigned && (
                      <p className="player-note">
                        另有 {profile.unassigned.battles} 局未记录出击载具或用了多辆载具（击杀 {profile.unassigned.kills}、击杀 AI {profile.unassigned.aiKills}、死亡 {profile.unassigned.deaths}），只计入上方总数。
                      </p>
                    )}
                  </>
                )}
                <p className="player-note">
                  只统计本站读到过的对局：官网只保留约两周的回放，本站从首次查询起长期保存并定期同步；游戏内的生涯数据无法获取。空中、地面、海上击杀只计玩家，击杀 AI 单独统计。
                </p>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
