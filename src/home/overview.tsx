import { percentText } from '../market/percent-text';
import { localizedSiteHref, uiText } from '../shared/site-language';
import { SITE_TIME_ZONE } from '../shared/cet-day';
import { replayCountries } from '../replays/countries';
import { Tank } from '../tree/TankIcon';
import { Anchor, ChartLine, GitBranch, Helicopter, Medal, Plane, Ship, TrendingUp, Trophy, type LucideIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

// The home page's live tiles: market index, top gainers, tree by nation, win rates by nation and by vehicle. Each tile is an
// entrance on its own: while its data loads, or when it cannot be read, it says what the page behind it does.

/** Two tiles read the win rates: one request for both. */
const answers = new Map<string, Promise<unknown>>();
const answer = (address: string) => {
  const known = answers.get(address);
  if (known) return known;
  const request = fetch(address).then((response) => (response.ok ? response.json() : null)).catch(() => null);
  answers.set(address, request);
  return request;
};
/** One JSON answer, or null while loading and after a failure. */
function useData<T>(address: string) {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    let shown = true;
    void answer(address).then((value) => { if (shown) setData(value as T | null); });
    return () => { shown = false; };
  }, [address]);
  return data;
}

function Tile({ name, href, title, icon: Icon, note, description, children }: {
  name: string;
  href: string;
  title: string;
  icon: LucideIcon;
  note?: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <section className={`home-tile home-${name}`}>
      <h2>
        <a href={localizedSiteHref(href)}><Icon size={18} aria-hidden="true" />{uiText(title)}</a>
        {note && <small>{uiText(note)}</small>}
      </h2>
      {children || <p className="home-tile-text">{uiText(description)}</p>}
    </section>
  );
}

const signed = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
const direction = (value: number) => (value > 0 ? 'up' : value < 0 ? 'down' : 'flat');

interface Run { ts: number; idx: number; items: number; up: number; down: number; flat: number }
const DAYS = 18;

function IndexChart({ runs }: { runs: Run[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const { width, height } = size;
  let drawing: ReactNode = null;
  if (width > 80 && height > 40 && runs.length > 1 && runs[0].ts < runs[runs.length - 1].ts) {
    const right = 42, bottom = 20, top = 6;
    const from = runs[0].ts, to = runs[runs.length - 1].ts;
    const values = runs.map((run) => run.idx), low = Math.min(...values), high = Math.max(...values);
    const room = Math.max((high - low) * 0.08, 0.5), least = low - room, most = high + room;
    const x = (ts: number) => ((ts - from) / (to - from)) * (width - right);
    const y = (value: number) => top + (1 - (value - least) / (most - least)) * (height - top - bottom);
    const line = runs.map((run, index) => `${index ? 'L' : 'M'}${x(run.ts).toFixed(1)} ${y(run.idx).toFixed(1)}`).join('');
    const raw = (most - least) / 3, power = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((value) => value >= raw)!;
    const marks: number[] = [];
    for (let value = Math.ceil(least / step) * step; value <= most; value += step) marks.push(value);
    const day = new Intl.DateTimeFormat(document.documentElement.lang || 'zh-CN', { timeZone: SITE_TIME_ZONE, day: 'numeric' });
    const days: number[] = [];
    let previous = day.format(from * 1000);
    for (let ts = from; ts <= to; ts += 3600) {
      const now = day.format(ts * 1000);
      if (now !== previous) days.push(ts);
      previous = now;
    }
    const every = Math.max(1, Math.ceil((days.length * 52) / (width - right)));
    const last = runs[runs.length - 1];
    drawing = (
      <svg width={width} height={height} aria-hidden="true">
        <defs>
          <linearGradient id="home-index-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity=".2" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {marks.map((value) => (
          <g key={value}>
            <line x1="0" x2={width - right} y1={y(value)} y2={y(value)} />
            <text x={width - right + 8} y={y(value) + 4}>{uiText(String(Math.round(value * 100) / 100))}</text>
          </g>
        ))}
        {days.filter((_, index) => index % every === 0).map((ts) =>
          x(ts) > 12 && x(ts) < width - right - 12 ? <text key={ts} x={x(ts)} y={height - 3} textAnchor="middle">{day.format(ts * 1000)}</text> : null,
        )}
        <path d={`${line}L${width - right} ${height - bottom}L0 ${height - bottom}Z`} fill="url(#home-index-fill)" />
        <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(last.ts)} cy={y(last.idx)} r="4" fill="currentColor" />
      </svg>
    );
  }
  return <div className="home-index-chart" ref={box}>{drawing}</div>;
}

export function MarketTile() {
  const data = useData<{ index?: Run[] }>(`/api/market/overview?days=${DAYS}`);
  const all = Array.isArray(data?.index)
    ? data.index.filter((run) => Number.isFinite(run?.ts) && Number.isFinite(run?.idx))
    : [];
  const latest = all[all.length - 1];
  const runs = latest ? all.filter((run) => run.ts >= latest.ts - DAYS * 86400) : [];
  const before = latest && ([...runs].reverse().find((run) => run.ts <= latest.ts - 86400) ?? runs[0]);
  const change = latest && before ? latest.idx - before.idx : 0;
  return (
    <Tile name="market" href="/market/" title="市场行情" icon={ChartLine} description="Gaijin 市场战雷商品价格走势与涨跌幅榜">
      {latest && before && (
        <>
          <div className="home-index">
            <strong title={uiText('市场指数')}>{uiText(latest.idx.toFixed(2))}</strong>
            <span className={direction(change)}>
              {uiText(signed(change))} {change < 0 ? '▼' : '▲'} {uiText(`${signed((change / before.idx) * 100)}%`)}
            </span>
            <p>
              <span className="up">{uiText('上涨')} {latest.up}</span>
              <span className="down">{uiText('下跌')} {latest.down}</span>
              <span>{uiText('持平')} {latest.flat}</span>
            </p>
          </div>
          <IndexChart runs={runs} />
        </>
      )}
    </Tile>
  );
}

interface Gainer { id: number; name: string; change24: number | null; spark: (number | null)[] }

function Spark({ values }: { values: (number | null)[] }) {
  const points = values.flatMap((value, index) => (value === null ? [] : [[index, value] as const]));
  if (points.length < 2) return <svg className="home-spark" aria-hidden="true" />;
  const low = Math.min(...points.map((point) => point[1])), high = Math.max(...points.map((point) => point[1]));
  const last = values.length - 1;
  const line = points.map(([index, value], order) =>
    `${order ? 'L' : 'M'}${((index / last) * 60 + 1).toFixed(1)} ${(high === low ? 10 : 18 - ((value - low) / (high - low)) * 16).toFixed(1)}`).join('');
  return <svg className="home-spark" viewBox="0 0 62 20" aria-hidden="true"><path d={line} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>;
}

export function GainersTile() {
  const data = useData<{ items?: Gainer[] }>('/api/market/items?top=5');
  const items = (Array.isArray(data?.items) ? data.items : [])
    .filter((item) => Number.isFinite(item?.change24) && item.change24! > 0 && Array.isArray(item.spark))
    .sort((a, b) => b.change24! - a.change24!)
    .slice(0, 5);
  return (
    <Tile name="gainers" href="/market/" title="涨幅榜" note="24 小时" icon={TrendingUp} description="Gaijin 市场战雷商品价格走势与涨跌幅榜">
      {items.length > 0 && (
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <a href={localizedSiteHref(`/market/?item=${item.id}`)}>
                <img src={`/api/market/icon?id=${item.id}`} alt="" loading="lazy" decoding="async" />
                <span>{uiText(item.name)}</span>
                <i className="up"><Spark values={item.spark} /></i>
                <b className="up">{uiText(`+${percentText(item.change24!)}%`)}</b>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

const branches = [
  ['ground', '陆军', Tank], ['aviation', '空军', Plane], ['helicopter', '直升机', Helicopter],
  ['ship', '蓝水舰队', Ship], ['boat', '近海舰队', Anchor],
] as const;

/** These nations have no fleets: their two naval icons go to the first nation that has. */
const WITHOUT_FLEET = ['china', 'sweden', 'israel'];
const [FIRST_NATION] = Object.keys(replayCountries);
/** The nation last seen in the tree, from the tree page's own settings (src/tree/App.tsx); before any visit the first of the card. */
const lastNation = () => {
  try {
    const { country } = JSON.parse(localStorage.getItem('wt-settings') || '{}');
    if (Object.hasOwn(replayCountries, country)) return country as string;
  } catch {
    /* Private browsing can disable storage. */
  }
  return FIRST_NATION;
};
/** The tree does not store the nation of a link, only later choices there; one picked on this card counts as seen. */
const rememberNation = (country: string, type: string) => {
  try {
    const settings = JSON.parse(localStorage.getItem('wt-settings') || '{}');
    localStorage.setItem('wt-settings', JSON.stringify({ mode: 'rb', ...settings, country, type }));
  } catch {
    /* Private browsing can disable storage. */
  }
};
/** Back from the tree this page can come out of the browser's memory with the old nation. */
const onReturn = (again: () => void) => {
  window.addEventListener('pageshow', again);
  window.addEventListener('storage', again);
  return () => {
    window.removeEventListener('pageshow', again);
    window.removeEventListener('storage', again);
  };
};

export function TreeTile() {
  const nation = useSyncExternalStore(onReturn, lastNation);
  return (
    <Tile name="tree" href="/tree/" title="科技树" icon={GitBranch} description="战雷科技树、研发路线与研发点计算">
      <ul className="home-nations">
        {Object.entries(replayCountries).map(([code, country]) => (
          <li key={code}>
            <a aria-current={code === nation || undefined} href={localizedSiteHref(`/tree/?country=${code}&type=ground`)}
              onClick={() => rememberNation(code, 'ground')}>
              <img src={country.flag} alt="" />
              <span>{uiText(country.name)}</span>
            </a>
          </li>
        ))}
      </ul>
      <ul className="home-branches">
        {branches.map(([type, label, Icon]) => {
          const naval = type === 'ship' || type === 'boat';
          const country = naval && WITHOUT_FLEET.includes(nation) ? FIRST_NATION : nation;
          const name = `${uiText(replayCountries[country].name)} · ${uiText(label)}`;
          return (
            <li key={type}>
              <a href={localizedSiteHref(`/tree/?country=${country}&type=${type}`)} aria-label={name} title={name}
                data-other={country !== nation || undefined} onClick={() => rememberNation(country, type)}><Icon size={19} aria-hidden="true" /></a>
            </li>
          );
        })}
      </ul>
    </Tile>
  );
}

const winrates = '/api/stats/nation-winrates?interval=1';
interface Winrates {
  brackets?: { id: string; label: string; nations: { nation: string; winRate: number | null }[] }[];
  /** Premium vehicles from 11.7, best win rate first. */
  premiums?: { vehicles?: { id: string; name: string; nation: string | null; image: string | null; br: number | null; wins: number; games: number; winRate: number | null }[] };
}

const validRate = (value: number | null): value is number =>
  value !== null && Number.isFinite(value) && value >= 0 && value <= 1;

export function WinratesTile() {
  const data = useData<Winrates>(winrates);
  // The whole month at every battle rating (the first entry), as on /winrates/.
  const rows = data?.brackets?.[0]?.nations;
  const nations = (Array.isArray(rows) ? rows : [])
    .flatMap((row) => typeof row?.nation === 'string' && row.nation && validRate(row.winRate)
      ? [{ nation: row.nation, winRate: row.winRate }] : [])
    .sort((a, b) => b.winRate - a.winRate);
  return (
    <Tile name="winrates" href="/winrates/" title="胜率统计" icon={Trophy} description="各系胜率、主战坦克排行与玩家载具胜率">
      {nations.length > 0 && (
        <ol>
          {nations.map((entry, index) => (
            <li key={entry.nation} className={index ? '' : 'first'}>
              <span>{uiText(replayCountries[entry.nation]?.name ?? entry.nation)}</span>
              <i><i style={{ width: `${(entry.winRate / (nations[0].winRate || 1)) * 100}%` }} /></i>
              <b>{uiText(`${(entry.winRate * 100).toFixed(1)}%`)}</b>
            </li>
          ))}
        </ol>
      )}
    </Tile>
  );
}

/** Fewer battles than this are not ranked, as on /winrates/. */
const MIN_GAMES = 30;

/** Premium vehicles (Golden Eagles, packs) from 11.7 by win rate; each opens its card in the tree, with the price of today. */
export function VehiclesTile() {
  const data = useData<Winrates>(winrates);
  // Not the Chinese names for a moment: in other languages the page's own texts are there before the names (main.tsx).
  const waiting = document.documentElement.dataset.siteTexts === 'own';
  const rows = data?.premiums?.vehicles;
  const vehicles = (!waiting && Array.isArray(rows) ? rows : [])
    .flatMap((row) => typeof row?.id === 'string' && row.id && typeof row.name === 'string' &&
      validRate(row.winRate) && Number.isFinite(row.games) && row.games >= MIN_GAMES &&
      Number.isFinite(row.wins) && (row.br == null || Number.isFinite(row.br))
      ? [{ ...row, winRate: row.winRate }] : [])
    .slice(0, 10);
  return (
    <Tile name="vehicles" href="/winrates/?view=tanks" title="车辆胜率" icon={Medal} description="11.7 及以上金币（礼包）车辆的胜率排行">
      {vehicles.length > 0 && (
        <ol>
          {vehicles.map((vehicle, index) => (
            <li key={vehicle.id} className={index ? '' : 'first'}>
              <a href={localizedSiteHref(vehicle.nation && Object.hasOwn(replayCountries, vehicle.nation)
                  ? `/tree/?country=${vehicle.nation}&type=ground&vehicle=${encodeURIComponent(vehicle.id)}` : '/winrates/?view=tanks')}
                title={uiText(`胜 ${vehicle.wins} / ${vehicle.games} 局`)}>
                {vehicle.image ? <img src={vehicle.image} alt="" loading="lazy" decoding="async" /> : <i />}
                <span>{uiText(vehicle.name)}</span>
                <small>{vehicle.br?.toFixed(1)}</small>
                <b>{uiText(`${(vehicle.winRate * 100).toFixed(1)}%`)}</b>
              </a>
            </li>
          ))}
        </ol>
      )}
    </Tile>
  );
}
