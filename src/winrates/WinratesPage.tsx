import { uiText } from '../shared/site-language';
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
  tanks?: { battles: number; vehicles: Tank[]; pending?: Tank[] };
};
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
const percent = (rate: number) => `${(rate * 100).toFixed(1)}%`;
const monthLabel = (month: string) => `${month.slice(0, 4)} 年 ${Number(month.slice(5, 7))} 月`;
const dayLabel = (date: string) => `${Number(date.slice(5, 7))} 月 ${Number(date.slice(8, 10))} 日`;
const count = (n: number) => n.toLocaleString('zh-CN');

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

function NationView({ data, bracketId, onBracket }: { data: Data; bracketId: string; onBracket: (id: string) => void }) {
  const bracket = data.brackets.find((b) => b.id === bracketId) ?? data.brackets[0];
  const games = bracket.nations.reduce((sum, n) => sum + n.games, 0);
  return (
    <>
      <div className="winrate-toolbar">
        <div className="winrate-tabs" role="group" aria-label={uiText("对局权重")}>
          {data.brackets.map((b) => (
            <button key={b.id} type="button" aria-pressed={b.id === bracket.id} onClick={() => onBracket(b.id)}>
              {uiText(b.label)}
              <small>{uiText(count(b.battles))}{uiText(" 局")}</small>
            </button>
          ))}
        </div>
        <p className="winrate-meta">
          {uiText(dayLabel(data.from))}{uiText("至")}{uiText(dayLabel(data.to))}{uiText(" · 抽样 ")}{uiText(count(bracket.battles))}{uiText(" 局 · ")}{uiText(count(games))}{uiText(" 人次")}</p>
      </div>
      {bracket.nations.length ? (
        <ol className="winrate-list">
          {bracket.nations.map((n, i) => {
            const country = replayCountries[n.nation];
            const rate = n.winRate ?? 0.5;
            return (
              <li key={n.nation} className={n.games < FEW_GAMES ? 'is-few' : ''}>
                <span className="winrate-rank">{i + 1}</span>
                <span className="winrate-nation">
                  {country && <img src={country.flag} alt="" />}
                  {uiText(country?.name ?? n.nation)}
                </span>
                <RateBar rate={rate} />
                <strong className={rate >= 0.5 ? 'is-up' : 'is-down'}>{uiText(percent(rate))}</strong>
                <small title={uiText(`胜 ${count(n.wins)} / ${count(n.games)} 人次`)}>{uiText(count(n.games))}{uiText(" 人次")}</small>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="winrate-status">{uiText("这个月的这个权重段还没有抽到对局，正在持续抽样。")}</p>
      )}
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
        {uiText(dayLabel(data.from))}{uiText("至")}{uiText(dayLabel(data.to))}{uiText(" · 12.0 以上对局 ")}{uiText(count(data.tanks?.battles ?? 0))}{uiText(" 局 · ")}{uiText(count(sorties))}{uiText(" 次出击")}</p>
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
  const [error, setError] = useState('');
  const [view, setView] = useState<View>(() => {
    const wanted = new URLSearchParams(location.search).get('view');
    return views.some(([id]) => id === wanted) ? (wanted as View) : 'nations';
  });
  const [bracketId, setBracketId] = useState(() => new URLSearchParams(location.search).get('br') ?? 'all');
  // Empty: the current month.
  const [month, setMonth] = useState(() => new URLSearchParams(location.search).get('month') ?? '');
  const mode = view === 'air' ? 'air' : 'ground';
  const key = `${mode} ${month}`;
  const data = cache[key];

  useEffect(() => {
    if (cache[key]) return;
    const controller = new AbortController();
    setError('');
    const query = new URLSearchParams({ ...(mode === 'air' ? { mode } : {}), ...(month ? { month } : {}) });
    fetch(`/api/stats/nation-winrates${query.size ? `?${query}` : ''}`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error('胜率数据加载失败，请稍后再试。');
        return r.json();
      })
      .then((d: Data) => setCache((all) => ({ ...all, [key]: d })))
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [key, mode, month, cache]);
  useEffect(() => {
    const url = new URL(location.href);
    if (view === 'nations') url.searchParams.delete('view');
    else url.searchParams.set('view', view);
    if (view === 'tanks' || bracketId === 'all') url.searchParams.delete('br');
    else url.searchParams.set('br', bracketId);
    if (month) url.searchParams.set('month', month);
    else url.searchParams.delete('month');
    history.replaceState(null, '', url);
  }, [view, bracketId, month]);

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
          <p className="winrate-meta" role="status">{uiText("数据更新于 ")}{uiText(new Date(data.updated_at).toLocaleString('zh-CN'))}{uiText("（本地时间）")}{uiText(Date.now() - Date.parse(data.updated_at) > 3600000 && ' · 最近暂无新增有效样本，以下为已累计数据。')}
          </p>
        ))}
        {error ? (
          <p className="winrate-status" role="alert">{uiText(error)}</p>
        ) : (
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
            {!data ? (
              <p className="winrate-status" role="status">{uiText("正在加载胜率数据…")}</p>
            ) : view === 'tanks' ? (
              <TankView data={data} />
            ) : (
              <NationView data={data} bracketId={bracketId} onBracket={setBracketId} />
            )}
          </section>
        )}
      </main>
    </div>
  );
}
