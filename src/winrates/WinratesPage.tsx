import { validDay } from '../shared/local-time';
import { siteLanguageTag, uiText } from '../shared/site-language';
import { useEffect, useState } from 'react';
import { SiteHeader } from '../shared/SiteHeader';
import { useVehicleNames } from '../shared/vehicle-display-names';
import { StatsTabs } from '../shared/StatsTabs';
import { replayCountries } from '../replays/countries';

// Win rates in ground and air realistic battles per calendar month, CET (GET
// /api/stats/nation-winrates?[mode=air&]month=, battles sampled from the official replay archive by the
// server): each nation's, by room battle rating, and a ranking of the main battle tanks from 12.0.
type Nation = { nation: string; wins: number; games: number; winRate: number | null };
type Bracket = { id: string; label: string; battles: number; nations: Nation[] };
type Tank = {
  id: string;
  name: string;
  nation: string | null;
  br: number | null;
  image: string | null;
  wins: number;
  games: number;
  winRate: number | null;
};
type Data = {
  updated_at: string | null;
  month: string;
  months: string[];
  from: string;
  to: string;
  brackets: Bracket[];
  heatmap?: {
    ratings: (Pick<Bracket, 'battles' | 'nations'> & { br: number })[];
    ranges: (Pick<Bracket, 'battles' | 'nations'> & { min: number; max: number })[];
  };
  tanks?: { battles: number; vehicles: Tank[]; pending?: Tank[] };
};
function validMonth(value: string | null): value is string {
  return !!value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function validStats(d: Data) {
  const validRate = ({ games, wins, winRate }: Pick<Nation, 'games' | 'wins' | 'winRate'>) =>
    Number.isFinite(games) && Number.isFinite(wins) && wins >= 0 && games >= wins &&
    (winRate == null ? games === 0 : Number.isFinite(winRate) && winRate >= 0 && winRate <= 1);
  const row = (b: Pick<Bracket, 'battles' | 'nations'>) => Number.isFinite(b?.battles) &&
    Array.isArray(b.nations) && b.nations.every(n => typeof n?.nation === 'string' && validRate(n));
  const tanks = (list: Tank[]) => Array.isArray(list) && list.every(t => typeof t?.id === 'string' &&
    typeof t.name === 'string' && (t.br === null || Number.isFinite(t.br)) && validRate(t));
  return validMonth(d?.month) && Array.isArray(d.months) && d.months.every(validMonth) &&
    validDay(d.from) && validDay(d.to) && d.from <= d.to &&
    Array.isArray(d.brackets) && d.brackets.every(row) && d.brackets.some(b => b.id === 'all') &&
    (!d.heatmap || (Array.isArray(d.heatmap.ratings) && Array.isArray(d.heatmap.ranges) &&
      d.heatmap.ratings.every(r => row(r) && Number.isFinite(r.br)) &&
      d.heatmap.ranges.every(r => row(r) && Number.isFinite(r.min) && Number.isFinite(r.max)))) &&
    (!d.tanks || (tanks(d.tanks.vehicles) && tanks(d.tanks.pending ?? [])));
}

type View = 'nations' | 'tanks' | 'air';
const views: [View, string][] = [
  ['nations', '陆战系别'],
  ['tanks', '主战坦克 12.0+'],
  ['air', '空战系别'],
];

/** Fewer player-games than this: shown, but too few to compare. */
const FEW_GAMES = 300;
/** Tanks with fewer games than this are listed below the ranking. */
const TANK_MIN_GAMES = 30;
/** Each half spans 50 percentage points, so the full track covers 0–100 %. */
const SPAN = 0.5;
const percent = (rate: number) => uiText(`${(rate * 100).toFixed(1)}%`);
const monthLabel = (month: string) => new Date(month + '-01T12:00:00').toLocaleDateString(siteLanguageTag, { year: 'numeric', month: 'long' });
const dateRange = ({ from, to }: Data) => new Intl.DateTimeFormat(siteLanguageTag, { month: 'short', day: 'numeric' })
  .formatRange(new Date(from + 'T12:00:00'), new Date(to + 'T12:00:00'));
const count = (n: number) => n.toLocaleString(siteLanguageTag);

/** A bar centred on 50 %, growing right above it and left below. */
function RateBar({ rate }: { rate: number }) {
  const offset = Math.max(-1, Math.min(1, (rate - 0.5) / SPAN));
  return (
    <span className="winrate-bar" aria-hidden="true">
      <i
        className={rate >= 0.5 ? 'is-up' : 'is-down'}
        style={offset >= 0 ? { left: '50%', width: `${offset * 50}%` } : { right: '50%', width: `${-offset * 50}%` }}
      />
    </span>
  );
}

type HeatRow = Pick<Bracket, 'battles' | 'nations'> & { label: string };
const countries = Object.entries(replayCountries);
const tones = ['#a43737', '#b44434', '#ed9983', '#f7c4ae', '#f7dfd3', '#edf0ed', '#d2ebe3', '#a6dfcf', '#67c7b5', '#137765', '#086252'];
const tone = (rate: number) => Math.max(0, Math.min(10, Math.round((rate - 0.5) * 25) + 5));
const brLabel = (min: number, max: number) => min === max ? min.toFixed(1) : `${min.toFixed(1)}–${max.toFixed(1)}`;

function NationView({ data, precision, onPrecision }: {
  data: Data;
  precision: string;
  onPrecision: (value: string) => void;
}) {
  const [tip, setTip] = useState<{ text: string; x: number; y: number; below: boolean } | null>(null);
  useEffect(() => {
    const hide = () => setTip(null);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, []);
  const all = data.brackets.find(b => b.id === 'all')!;
  const heat = data.heatmap;
  const detailed = heat?.ratings.reduce((sum, r) => sum + r.battles, 0) ?? 0;
  const exact = !!heat && (precision === 'exact' || (!precision && detailed === all.battles));
  // Older cached responses contain only the original broad brackets.
  const rows: HeatRow[] = !heat ? data.brackets.filter(b => b.id !== 'all')
    : exact ? heat.ratings.map(r => ({ ...r, label: r.br.toFixed(1) }))
    : heat.ranges.map(r => ({ ...r, label: brLabel(r.min, r.max) }));
  const battles = exact ? detailed : all.battles;
  const totals = new Map<string, Nation>();
  for (const row of rows) {
    for (const n of row.nations) {
      const entry = totals.get(n.nation) ?? { ...n, wins: 0, games: 0 };
      entry.wins += n.wins;
      entry.games += n.games;
      entry.winRate = entry.games ? entry.wins / entry.games : null;
      totals.set(n.nation, entry);
    }
  }
  const combined = exact ? [...totals.values()] : all.nations;
  const games = combined.reduce((sum, n) => sum + n.games, 0);
  function show(target: HTMLElement, text: string) {
    const box = target.getBoundingClientRect();
    setTip({ text, below: box.top < 85, x: Math.max(145, Math.min(innerWidth - 145, box.left + box.width / 2)), y: box.top < 85 ? box.bottom + 8 : box.top - 8 });
  }
  function renderRow(row: HeatRow) {
    return (
      <tr key={row.label}>
        <th scope="row">{row.label}</th>
        {countries.map(([id, c]) => {
          const n = row.nations.find(entry => entry.nation === id);
          if (!n?.games || n.winRate == null) return <td key={id}><span aria-label={uiText("暂无样本")}>—</span></td>;
          const level = tone(n.winRate);
          const rate = percent(n.winRate);
          const text = `${uiText(c.name)} · ${row.label === uiText('全部') ? row.label : 'BR ' + row.label} · ${rate} · ${uiText(`胜 ${count(n.wins)} / ${count(n.games)} 人次`)}`;
          const reveal = (event: React.SyntheticEvent<HTMLButtonElement>) => show(event.currentTarget, text);
          return (
            <td key={id}>
              <button type="button" aria-label={text} className={n.games < FEW_GAMES ? 'is-few' : ''}
                style={{ backgroundColor: tones[level], color: level < 2 || level > 8 ? '#fff' : '#16242b' }}
                onMouseEnter={reveal} onMouseLeave={() => setTip(null)}
                onFocus={reveal} onBlur={() => setTip(null)} onClick={reveal}>
                {rate}
              </button>
            </td>
          );
        })}
      </tr>
    );
  }
  return (
    <>
      <div className="winrate-toolbar">
        {heat && <div className="winrate-tabs" role="group" aria-label={uiText("对局权重")}>
          <button type="button" aria-pressed={!exact} onClick={() => onPrecision('range')}>{uiText("权重区间")}</button>
          <button type="button" aria-pressed={exact} onClick={() => onPrecision('exact')}>{uiText("逐档权重")}</button>
        </div>}
        <p className="winrate-meta">
          {dateRange(data)}{uiText(" · 抽样 ")}{count(battles)}{uiText(" 局 · ")}{count(games)}{uiText(" 人次")}
        </p>
      </div>
      <div className="wr-key">
        <strong>{uiText("系别胜率热力图")}</strong>
        <span className="wr-scale">≤30% <i style={{ background: `linear-gradient(to right, ${tones.slice(0, 6).join(',')})` }} /> 50% <i style={{ background: `linear-gradient(to right, ${tones.slice(5).join(',')})` }} /> ≥70%</span>
        <span>• {uiText("样本少于 300 人次")}</span>
        <span>— {uiText("暂无样本")}</span>
      </div>
      {heat && detailed < all.battles && <p className="winrate-meta wr-note">{uiText("早期样本只记录了权重区间，逐档胜率仅统计有具体权重的对局。")}</p>}
      <div key={String(exact)} className="wr-scroll" onKeyDown={event => { if (event.key === 'Escape') setTip(null); }}>
        <table className="wr-grid" aria-label={uiText("系别胜率热力图")}>
          <thead><tr>
            <th scope="col">BR</th>
            {countries.map(([id, c]) => <th scope="col" key={id}><img src={c.flag} alt="" />{uiText(c.name)}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(renderRow)}
          </tbody>
          <tfoot>{renderRow({ label: uiText('全部'), battles, nations: combined })}</tfoot>
        </table>
      </div>
      {tip && <div className="wr-tooltip" role="tooltip" style={{ left: tip.x, top: tip.y, transform: tip.below ? 'translateX(-50%)' : 'translate(-50%, -100%)' }}>{tip.text}</div>}
    </>
  );
}

function TankRow({ tank, rank }: { tank: Tank; rank?: number }) {
  const names = useVehicleNames();
  const country = tank.nation ? replayCountries[tank.nation] : undefined;
  const rate = tank.games > 0 ? tank.winRate : null;
  return (
    <li className={rank === undefined ? 'is-few' : ''}>
      <span className="winrate-rank">{uiText(rank ?? '–')}</span>
      <span className="winrate-tank-image">
        {uiText(tank.image && (
          <img src={tank.image} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
        ))}
      </span>
      <span className="winrate-tank">
        <b>{uiText(names.label(tank.id, tank.name))}</b>
        <small>
          {country && <img src={country.flag} alt="" />}
          {uiText(country?.name ?? '')}
          {uiText(tank.br !== null && ` · ${tank.br.toFixed(1)}`)}
        </small>
      </span>
      {rate === null ? <span className="winrate-bar-empty" aria-hidden="true" /> : <RateBar rate={rate} />}
      <strong className={rate === null ? 'is-pending' : rate >= 0.5 ? 'is-up' : 'is-down'}>
        {uiText(rate === null ? '待统计' : percent(rate))}
      </strong>
      <small title={uiText(`胜 ${count(tank.wins)} / ${count(tank.games)} 局`)}>{uiText(count(tank.games))}{uiText(" 局")}</small>
    </li>
  );
}

function TankView({ data }: { data: Data }) {
  const tanks = [...(data.tanks?.vehicles ?? []), ...(data.tanks?.pending ?? [])];
  const ranked = tanks.filter((t) => t.games >= TANK_MIN_GAMES);
  const pending = tanks.filter((t) => t.games === 0);
  const few = tanks.filter((t) => t.games > 0 && t.games < TANK_MIN_GAMES).sort((a, b) => b.games - a.games);
  const sorties = tanks.reduce((sum, t) => sum + t.games, 0);
  return (
    <>
      <p className="winrate-meta winrate-tank-meta">
        {dateRange(data)}{document.documentElement.lang === "en" ? " · BR 12.0+ · " : uiText(" · 12.0 以上对局 ")}{uiText(count(data.tanks?.battles ?? 0))}{uiText(" 局 · ")}{uiText(count(sorties))}{uiText(" 次出击")}</p>
      {ranked.length ? (
        <ol className="winrate-list winrate-tanks">
          {ranked.map((tank, i) => <TankRow key={tank.id} tank={tank} rank={i + 1} />)}
        </ol>
      ) : (
        <p className="winrate-status">{uiText("这个月还没有达到 ")}{TANK_MIN_GAMES}{uiText(" 局的主战坦克，正在持续抽样。")}</p>
      )}
      {few.length > 0 && (
        <>
          <h2 className="winrate-subhead">{uiText("样本不足 ")}{TANK_MIN_GAMES}{uiText(" 局（不参与排名，仅供参考）")}</h2>
          <ul className="winrate-list winrate-tanks">
            {few.map((tank) => <TankRow key={tank.id} tank={tank} />)}
          </ul>
        </>
      )}
      {pending.length > 0 && (
        <>
          <h2 className="winrate-subhead">{uiText("暂无样本（已纳入统计，等待有效对局）")}</h2>
          <ul className="winrate-list winrate-tanks winrate-pending">
            {pending.map((tank) => <TankRow key={tank.id} tank={tank} />)}
          </ul>
        </>
      )}
      <p className="winrate-note">{uiText("统计 12.0 及以上的主战坦克（中型、重型坦克，不含轻型坦克、坦克歼击车和防空车）。在 12.0 以上的对局中读取整局回放，玩家这局出击过的每辆主战坦克各计一次该局胜负（同一辆车多次出击只算一次）。胜率 = 获胜局数 ÷ 出击局数；双方票数都归零算双方失败，无法判断胜负的对局不计入。权重为该车在对局中的匹配权重，中线为 50%，少于 ")}{TANK_MIN_GAMES}{uiText(" 局的坦克不参与排名。当前符合范围但尚无样本的载具会单独列出，不计算胜率，其权重使用当前陆战 RB 数据。")}</p>
    </>
  );
}

export default function WinratesPage() {
  const [cache, setCache] = useState<Record<string, Data>>({});
  const [failedKey, setFailedKey] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<View>(() => {
    const wanted = new URLSearchParams(location.search).get('view');
    return views.some(([id]) => id === wanted) ? (wanted as View) : 'nations';
  });
  const [precision, setPrecision] = useState(() => new URLSearchParams(location.search).get('br') ?? '');
  // Empty: the current month.
  const [month, setMonth] = useState(() => {
    const value = new URLSearchParams(location.search).get('month');
    return validMonth(value) ? value : '';
  });
  const mode = view === 'air' ? 'air' : 'ground';
  const key = `${mode} ${month}`;
  const data = cache[key];

  useEffect(() => {
    setFailedKey('');
    if (cache[key]) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ ...(mode === 'air' ? { mode } : {}), ...(month ? { month } : {}) });
    fetch(`/api/stats/nation-winrates${query.size ? `?${query}` : ''}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]) })
      .then((r) => {
        if (!r.ok) throw Error('胜率数据加载失败，请稍后再试。');
        return r.json();
      })
      .then((d: Data) => {
        if (!validStats(d)) throw Error();
        if (!controller.signal.aborted) setCache((all) => ({ ...all, [key]: d }));
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailedKey(key);
      });
    return () => controller.abort();
  }, [key, mode, month, cache, attempt]);
  useEffect(() => {
    const url = new URL(location.href);
    if (view === 'nations') url.searchParams.delete('view');
    else url.searchParams.set('view', view);
    if (view === 'tanks' || !['range', 'exact'].includes(precision)) url.searchParams.delete('br');
    else url.searchParams.set('br', precision);
    if (month) url.searchParams.set('month', month);
    else url.searchParams.delete('month');
    history.replaceState(null, '', url);
  }, [view, precision, month]);

  return (
    <div className="uid-page winrate-page">
      <SiteHeader current="/winrates/" />
      <main className="uid-main">
        <StatsTabs current="/winrates/" />
        <div className="uid-heading">
          <div>
            <p className="uid-eyebrow">WIN RATES // GROUND &amp; AIR RB</p>
            <h1>{uiText("胜率统计")}</h1>
            <p>{uiText("陆战历史和空战历史（RB）各系胜率，以及 12.0 以上主战坦克胜率排行。")}</p>
          </div>
        </div>
        {uiText(data?.updated_at && (
          <p className="winrate-meta" role="status">{uiText("数据更新于 ")}{uiText(new Date(data.updated_at).toLocaleString(siteLanguageTag))}{uiText("（本地时间）")}{uiText(Date.now() - Date.parse(data.updated_at) > 3600000 && ' · 最近暂无新增有效样本，以下为已累计数据。')}
          </p>
        ))}
        <section className="winrate-panel" aria-label={uiText("胜率统计")}>
          <div className="winrate-toolbar">
            <div className="winrate-views" role="group" aria-label={uiText("统计内容")}>
              {views.map(([id, label]) => (
                <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
                  {uiText(label)}
                </button>
              ))}
            </div>
            {data && (
              <label className="winrate-month">{uiText("统计月份")}<select value={data.month} onChange={(e) => setMonth(e.target.value === data.months[0] ? '' : e.target.value)}>
                  {data.months.map((m) => <option key={m} value={m}>{uiText(monthLabel(m))}</option>)}
                </select>
              </label>
            )}
          </div>
          {failedKey === key ? (
            <div className="winrate-status" role="alert">
              {uiText("胜率数据加载失败，请稍后再试。")}
              <button onClick={() => setAttempt(n => n + 1)}>{uiText("重试")}</button>
              {month && <button onClick={() => setMonth('')}>{uiText("本月")}</button>}
            </div>
          ) : !data ? (
            <p className="winrate-status" role="status">{uiText("正在加载胜率数据…")}</p>
          ) : view === 'tanks' ? (
            <TankView data={data} />
          ) : (
            <NationView key={key} data={data} precision={precision} onPrecision={setPrecision} />
          )}
        </section>
      </main>
    </div>
  );
}
