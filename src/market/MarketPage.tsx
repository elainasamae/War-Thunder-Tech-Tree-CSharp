import { withoutMark } from '../shared/vehicle-display-names';
import { marketKey } from '../shared/desktop-review';
import { chartCeiling } from './chart-ceiling';
import { chartRange, type Candle, type Point } from './chart-range';
import { closeItem, followItem, initialFilters, itemInAddress, openItem, revealLinked, type SortKey, type Tab } from './item-history';
import { percentText } from './percent-text';
import { columnLabel, revealMarketDetail } from '../shared/tablet';
import { uiText } from '../shared/site-language';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AreaSeries,
  createChart,
  CrosshairMode,
  type AutoscaleInfo,
  type IChartApi,
  type Time,
} from 'lightweight-charts';
import { SiteHeader } from '../shared/SiteHeader';
import { useVehicleNames } from '../shared/vehicle-display-names';
import { marketVehicleName } from './vehicle-names';

// War Thunder items on the Gaijin Market as stock quotes (GET /api/market/overview, /items, /item;
// the server samples the market every 15 minutes). Favourites, period and colours stay in this browser.
type Status = { updating: boolean; lastRun: number | null; nextRun: number | null; items: number };
type Run = { ts: number; idx: number; items: number; up: number; down: number; flat: number };
type Overview = { game: { appid: number; name: string }; status: Status; index: Run[] };
type Item = {
  id: number;
  name: string;
  hash: string;
  color: string | null;
  icon: string | null;
  firstSeen: number;
  price: number | null;
  buyPrice: number | null;
  depth: number;
  buyDepth: number;
  change24: number | null;
  change7d: number | null;
  spark: (number | null)[];
  spark7: (number | null)[];
  /** From the listing's tags: "skin", "tank", "decal"…, the nation, and the vehicle a skin is for. */
  type: string | null;
  country: string | null;
  vehicleType: string | null;
};
type Detail = {
  item: {
    id: number;
    name: string;
    hash: string;
    appid: number;
    icon: string | null;
    firstSeen: number;
  };
  ticks: number;
  candles: Candle[];
};

const nullableNumber = (value: unknown) => value === null || Number.isFinite(value);
function validQuote(item: Item) {
  return Number.isSafeInteger(item?.id) && typeof item.name === 'string' && typeof item.hash === 'string' &&
    (item.icon == null || typeof item.icon === 'string') &&
    [item.price, item.buyPrice, item.change24, item.change7d].every(nullableNumber) &&
    Number.isFinite(item.depth) && Number.isFinite(item.buyDepth) &&
    [item.spark, item.spark7].every((series) => Array.isArray(series) && series.every(nullableNumber));
}
const PAGE = 100;
// Kinds of items, as the market tags them; vehicles of every branch are one kind.
const VEHICLES = ['tank', 'aircraft', 'helicopter', 'ship'];
const KINDS: { id: string; label: string; types: string[] }[] = [
  { id: 'vehicle', label: '载具', types: VEHICLES },
  { id: 'skin', label: '涂装', types: ['skin'] },
  { id: 'decal', label: '贴花', types: ['decal'] },
  { id: 'attachable', label: '挂件', types: ['attachable'] },
  { id: 'chest', label: '箱子', types: ['chest'] },
  { id: 'key', label: '钥匙', types: ['key'] },
  { id: 'profile_icon', label: '头像', types: ['profile_icon'] },
];
const kindOf = (it: Item) => KINDS.find((k) => k.types.includes(it.type ?? ''))?.id ?? 'other';
// The branch of a vehicle, or of the vehicle a skin or attachment is for.
const BRANCHES: [string, string][] = [
  ['tank', '陆战'],
  ['aircraft', '空战'],
  ['helicopter', '直升机'],
  ['ship', '海战'],
];
const branchOf = (it: Item) => (VEHICLES.includes(it.type ?? '') ? it.type : it.vehicleType);
const COUNTRIES: Record<string, string> = {
  usa: '美国',
  germany: '德国',
  ussr: '苏联',
  britain: '英国',
  japan: '日本',
  china: '中国',
  italy: '意大利',
  france: '法国',
  sweden: '瑞典',
  israel: '以色列',
  finland: '芬兰',
  south_africa: '南非',
};
const countBy = <T,>(list: T[], key: (item: T) => string | null) => {
  const counts = new Map<string, number>();
  for (const item of list) {
    const k = key(item);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return counts;
};
// Price chart ranges in days; 0 is the item's whole history.
const RANGES = [
  { label: '24 小时', days: 1 },
  { label: '7 天', days: 7 },
  { label: '30 天', days: 30 },
  { label: '全部', days: 0 },
];
// The charts show UTC; shift to the viewer's clock.
const SHIFT = -new Date().getTimezoneOffset() * 60;
const at = (ts: number) => (ts + SHIFT) as Time;

const stored = <T,>(key: string, fallback: T): T => {
  try {
    const value = localStorage.getItem(`wt-market-${key}`);
    return value === null ? fallback : (JSON.parse(value) as T);
  } catch {
    return fallback;
  }
};
const store = (key: string, value: unknown) => {
  try {
    localStorage.setItem(`wt-market-${key}`, JSON.stringify(value));
  } catch {
    // Private windows: kept for this visit only.
  }
};
const price = (v: number | null | undefined) =>
  v === null || v === undefined
    ? '--'
    : v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (v: number | null | undefined) =>
  v === null || v === undefined || !isFinite(v) ? '--' : `${v > 0 ? '+' : ''}${percentText(v)}%`;
const arrow = (v: number | null | undefined) =>
  v === null || v === undefined || !isFinite(v)
    ? '--'
    : `${v > 0 ? '▲ ' : v < 0 ? '▼ ' : ''}${pct(v)}`;
const dir = (v: number | null | undefined) =>
  v === null || v === undefined || !isFinite(v) || Math.abs(v) < 1e-9
    ? 'flat'
    : v > 0
      ? 'up'
      : 'down';
const ago = (ts: number | null) => {
  if (!ts) return '从未';
  const s = Math.round(Date.now() / 1000 - ts);
  if (s < 60) return `${s} 秒前`;
  if (s < 3600) return `${Math.round(s / 60)} 分钟前`;
  if (s < 86400) return `${Math.round(s / 3600)} 小时前`;
  return `${Math.round(s / 86400)} 天前`;
};
const clock = (ts: number) =>
  new Date(ts * 1000).toLocaleTimeString('zh-CN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  });
const css = (name: string) =>
  getComputedStyle(document.querySelector('.market-page')!).getPropertyValue(name).trim();
const officialUrl = (appid: number, hash: string) =>
  `https://trade.gaijin.net/market/${appid}/${encodeURIComponent(hash)}`;
const safeColor = (color: string | null) =>
  color && /^[0-9a-f]{3,8}$/i.test(color) ? `#${color}` : undefined;

/** The item's picture (shrunk by the server), underlined in its rarity colour; empty if there is none. */
function Thumb({ id, color, type, big }: { id: number; color: string | null; type: string | null; big?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={`market-thumb${big ? ' big' : ''}${type === 'decal' ? ' decal' : ''}`} style={{ borderColor: safeColor(color) }}>
      {!failed && (
        <img
          src={`/api/market/icon?id=${id}`}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

/** A small line of prices, coloured like the change beside it. */
function Spark({ values, change }: { values: (number | null)[]; change: number | null }) {
  const points = values.flatMap((v, i) => (v === null ? [] : [[i, v] as const]));
  if (points.length < 2) return <svg className="market-spark" width="96" height="28" />;
  const n = values.length - 1;
  let min = Math.min(...points.map((p) => p[1]));
  let max = Math.max(...points.map((p) => p[1]));
  if (max === min) {
    max += 1;
    min -= 1;
  }
  const d = points
    .map(
      ([i, v], k) =>
        `${k ? 'L' : 'M'}${((i / n) * 94 + 1).toFixed(1)} ${(26 - ((v - min) / (max - min)) * 24).toFixed(1)}`,
    )
    .join('');
  return (
    <svg
      className={`market-spark ${dir(change)}`}
      width="96"
      height="28"
      viewBox="0 0 96 28"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function chartOptions(el: HTMLElement, priceFormat: (p: number) => string) {
  const line = css('--line');
  return {
    width: el.clientWidth,
    height: el.clientHeight,
    layout: {
      background: { color: 'transparent' },
      textColor: css('--muted'),
      fontSize: 11,
      attributionLogo: false,
    },
    grid: { vertLines: { color: line }, horzLines: { color: line } },
    // Neither the lowest price nor the first time is cut by the edge.
    rightPriceScale: { borderColor: line, entireTextOnly: true },
    timeScale: { borderColor: line, timeVisible: true, secondsVisible: false, fixLeftEdge: true },
    crosshair: { mode: CrosshairMode.Normal },
    localization: { locale: 'zh-CN', priceFormatter: priceFormat },
  };
}
/** Shows the points from `first` to `last`, with room behind the last one for half a time label (the edge would cut it). */
function showBars(chart: IChartApi, el: HTMLElement, first: number, last: number) {
  const plot = Math.max(120, el.clientWidth - 62), count = last - first + 1;
  chart.timeScale().setVisibleLogicalRange({ from: first - 0.5, to: last + 0.5 + (count * 18) / (plot - 18) });
}
/** Keeps a chart as wide as its box; returns the clean-up. */
function follow(chart: IChartApi, el: HTMLElement) {
  const observer = new ResizeObserver(() =>
    chart.applyOptions({ width: el.clientWidth, height: el.clientHeight }),
  );
  observer.observe(el);
  return () => {
    observer.disconnect();
    chart.remove();
  };
}

/** The list also keeps items the last round did not find; the card says how many of them it did. */
function Sampled({ found, listed }: { found: number; listed: number }) {
  if (listed <= found) return <b>{found}</b>;
  return (
    <span
      className="market-sampled"
      title={uiText(`行情列表共 ${listed.toLocaleString('zh-CN')} 件：本轮在市场上采到 ${found.toLocaleString('zh-CN')} 件，其余 ${(listed - found).toLocaleString('zh-CN')} 件暂时没有人出售，保留上次的记录。`)}
    >
      <b>{found}</b> / {listed}
    </span>
  );
}

const INDEX_DAYS = 18;
function IndexChart({ runs, colors }: { runs: Run[]; colors: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || runs.length < 2) return;
    const chart = createChart(
      el,
      chartOptions(el, (p) => p.toFixed(2)),
    );
    const color = css('--accent');
    const series = chart.addSeries(AreaSeries, {
      lineColor: color,
      topColor: `${color}44`,
      bottomColor: `${color}00`,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    series.setData(runs.map((r) => ({ time: at(r.ts), value: r.idx })));
    // The last weeks, whatever the width; older ones by dragging or zooming out.
    chart.timeScale().applyOptions({ minBarSpacing: 0.05 });
    const end = at(runs[runs.length - 1].ts) as number;
    showBars(chart, el, Math.max(0, runs.findIndex((r) => (at(r.ts) as number) >= end - INDEX_DAYS * 86400)), runs.length - 1);
    return follow(chart, el);
  }, [runs, colors]);
  return <div className="market-index-chart" ref={box} />;
}

const stamp = (ts: number) =>
  new Date(ts * 1000).toLocaleString('zh-CN', {
    hour12: false,
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/** The lowest sell price over the chosen range, coloured by its rise or fall since the range began. `change` is
 *  the list's own figure for the last point. */
function PriceChart({
  points,
  first,
  change: latest,
  colors,
}: {
  points: Point[];
  first: number | null;
  change?: number | null;
  colors: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const last = [...points].reverse().find((p) => p.price !== null) ?? null;
  const [hover, setHover] = useState<Point | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || !points.length) return;
    const chart = createChart(el, chartOptions(el, price));
    const color = css(
      first !== null && last && last.price! < first ? '--market-down' : '--market-up',
    );
    const series = chart.addSeries(AreaSeries, {
      lineColor: color,
      topColor: `${color}44`,
      bottomColor: `${color}00`,
      lineWidth: 2,
      priceLineVisible: false,
      // The price stands in large type above; its tag would cover the scale.
      lastValueVisible: false,
    });
    const ceiling = chartCeiling(points.flatMap((p) => (p.price === null ? [] : [p.price])));
    if (ceiling !== null) {
      series.applyOptions({
        autoscaleInfoProvider: (original: () => AutoscaleInfo | null) => {
          const info = original();
          if (info?.priceRange) info.priceRange.maxValue = Math.min(info.priceRange.maxValue, ceiling);
          return info;
        },
      });
    }
    series.setData(
      points.map((p) =>
        p.price === null ? { time: at(p.time) } : { time: at(p.time), value: p.price },
      ),
    );
    const byTime = new Map(points.map((p) => [p.time + SHIFT, p]));
    chart.subscribeCrosshairMove((e) =>
      setHover(e.time ? (byTime.get(e.time as number) ?? null) : null),
    );
    showBars(chart, el, 0, points.length - 1);
    // The peak above the scale is named where it leaves the chart.
    const tag = document.createElement('span');
    if (ceiling !== null) {
      const peak = points.reduce((a, b) => ((b.price ?? 0) > (a.price ?? 0) ? b : a));
      tag.className = 'market-peak';
      tag.textContent = `↑ ${price(peak.price)}`;
      el.append(tag);
      const place = () => {
        const x = chart.timeScale().timeToCoordinate(at(peak.time));
        tag.hidden = x === null;
        tag.style.left = `${Math.max(4, Math.min((x ?? 0) + 7, chart.timeScale().width() - tag.offsetWidth - 4))}px`;
      };
      chart.timeScale().subscribeVisibleLogicalRangeChange(place);
      chart.timeScale().subscribeSizeChange(place);
      place();
    }
    const stop = follow(chart, el);
    return () => { tag.remove(); stop(); };
  }, [points, colors]);
  const shown = hover ?? last;
  const change =
    shown === last && latest != null
      ? latest
      : shown?.price != null && first
        ? ((shown.price - first) / first) * 100
        : null;
  return (
    <>
      <p className="market-legend">
        {shown && (
          <>
            {uiText(stamp(shown.time))} ·{' '}
            {uiText(shown.price === null ? (
              '售罄'
            ) : (
              <span className={dir(change)}>
                {uiText(price(shown.price))}（{uiText(arrow(change))}）
              </span>
            ))}
          </>
        )}
      </p>
      <div className="market-price-chart" ref={box} />
    </>
  );
}

export default function MarketPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [listings, setItems] = useState<Item[] | null>(null);
  const names = useVehicleNames();
  const items = useMemo(() => listings?.map(item => ({
    ...item, ...marketVehicleName(item, names),
  })) ?? null, [listings, names]);
  const [firstRun, setFirstRun] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>(initialFilters?.tab ?? 'all');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>(initialFilters?.sort ?? { key: 'change', dir: -1 });
  const [period, setPeriod] = useState<'change24' | 'change7d'>(() => initialFilters?.period ?? stored('period', 'change24'));
  const [search, setSearch] = useState(initialFilters?.search ?? '');
  const [page, setPage] = useState(initialFilters?.page ?? 0);
  const [fav, setFav] = useState(() => {
    const saved = stored<number[]>('fav', []);
    return new Set<number>(Array.isArray(saved) ? saved.filter(Number.isSafeInteger) : []);
  });
  const [greenUp, setGreenUp] = useState(() => stored('green-up', false));
  const [selected, setSelected] = useState(itemInAddress);
  const [range, setRange] = useState(() => stored('range', 7));
  const [kind, setKind] = useState(() => initialFilters?.kind ?? stored('kind', 'all'));
  const [branch, setBranch] = useState(() => initialFilters?.branch ?? stored('branch', 'all'));
  const [country, setCountry] = useState(() => initialFilters?.country ?? stored('country', 'all'));
  const [detail, setDetail] = useState<Detail | null>(null);
  const [detailError, setDetailError] = useState(false);
  const [retryDetail, setRetryDetail] = useState(0);
  const lastRun = useRef<number | null | undefined>(undefined);
  const active = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]);
    try {
      const overviewResponse = await fetch('/api/market/overview', { signal });
      if (!overviewResponse.ok) throw Error();
      const ov: Overview = await overviewResponse.json();
      if (!ov.status || (ov.status.lastRun !== null && !Number.isFinite(ov.status.lastRun)) ||
          !Array.isArray(ov.index) || ov.index.some((run) => !Number.isFinite(run?.ts) || !Number.isFinite(run.idx))) throw Error();
      if (ov.status.lastRun !== lastRun.current) {
        const response = await fetch('/api/market/items', { signal });
        if (!response.ok) throw Error();
        const list = await response.json();
        if (!Array.isArray(list?.items) || !list.items.every(validQuote)) throw Error();
        if (controller.signal.aborted) return;
        // Mark a poll complete only after both parts of this sample arrived.
        lastRun.current = ov.status.lastRun;
        setItems(list.items);
        setFirstRun(list.firstRun);
      }
      if (controller.signal.aborted) return;
      setOverview(ov);
      setError('');
    } catch {
      if (!controller.signal.aborted) setError('行情数据加载失败，请稍后再试。');
    } finally {
      if (active.current === controller) active.current = null;
    }
  }, []);
  useEffect(() => {
    void load();
    const timer = setInterval(load, 60000);
    return () => {
      clearInterval(timer);
      active.current?.abort();
      active.current = null;
    };
  }, [load]);
  // "全部" uses the finest step that still covers the item's whole history in a few hundred points.
  const firstSeen = items?.find((it) => it.id === selected)?.firstSeen;
  const days = range || (firstSeen ? (Date.now() / 1000 - firstSeen) / 86400 : 30);
  const bucket = days <= 1.5 ? 900 : days <= 8 ? 3600 : days <= 31 ? 14400 : 86400;
  useEffect(() => {
    setDetailError(false);
    if (!selected) return void setDetail(null);
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    fetch(`/api/market/item?id=${selected}&bucket=${bucket}`, { signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Detail | null) => {
        if (d?.item?.id !== selected || !Array.isArray(d.candles) ||
            !d.candles.every((c) => Number.isFinite(c?.time) &&
              nullableNumber(c.open) && nullableNumber(c.close))) throw Error();
        if (!controller.signal.aborted) setDetail(d);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setDetail(null);
        setDetailError(true);
      });
    return () => controller.abort();
  }, [selected, bucket, overview?.status.lastRun, retryDetail]);
  useEffect(() => followItem(setSelected), []);
  useEffect(() => {
    if (selected === null) return;
    // Esc belongs to the search box, a menu or the assistant while one of them is in use.
    const close = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const at = e.target as Element;
      if (at === document.body || (at.closest('main') && !at.closest('input, select'))) closeItem();
    };
    addEventListener('keydown', close);
    return () => removeEventListener('keydown', close);
  }, [selected]);
  useEffect(() => store('period', period), [period]);
  useEffect(() => store('range', range), [range]);
  useEffect(() => store('green-up', greenUp), [greenUp]);
  useEffect(() => store('kind', kind), [kind]);
  useEffect(() => store('branch', branch), [branch]);
  useEffect(() => store('country', country), [country]);

  const toggleFav = (id: number) =>
    setFav((all) => {
      const next = new Set(all);
      if (!next.delete(id)) next.add(id);
      store('fav', [...next]);
      return next;
    });

  const matching = useMemo(() => {
    const q = marketKey(search);
    return (items ?? []).filter(
      (it) =>
        (!q || marketKey(it.name).includes(q) || marketKey(it.searchNames).includes(q) || marketKey(it.hash).includes(q)) &&
        (tab !== 'fav' || fav.has(it.id)) &&
        (tab !== 'gainers' || (it[period] ?? 0) > 0) &&
        (tab !== 'losers' || (it[period] ?? 0) < 0),
    );
  }, [items, search, tab, fav, period]);
  // Every choice says how many items the list would hold with it, the search and the other filters staying as they
  // are. The choices themselves, and the room for their counts, come from the whole list: the rows of buttons do not
  // move while typing.
  const { offered, counts, showBranches, filtered } = useMemo(() => {
    const all = items ?? [];
    const inKind = (it: Item) => kind === 'all' || kindOf(it) === kind;
    const inCountry = (it: Item) => country === 'all' || it.country === country;
    const branches = countBy(all.filter(inKind), branchOf);
    const showBranches = kind !== 'all' && branches.size > 1;
    const inBranch = (it: Item) => !showBranches || branch === 'all' || branchOf(it) === branch;
    const ofCountry = matching.filter(inCountry);
    const ofKind = matching.filter((it) => inKind(it) && inBranch(it));
    return {
      offered: {
        kinds: countBy(all, kindOf),
        branches,
        countries: countBy(all.filter((it) => inKind(it) && inBranch(it)), (it) => it.country),
      },
      counts: {
        all: ofCountry.length,
        kinds: countBy(ofCountry, kindOf),
        branches: countBy(ofCountry.filter(inKind), branchOf),
        countries: countBy(ofKind, (it) => it.country),
      },
      showBranches,
      filtered: ofKind.filter(inCountry),
    };
  }, [items, matching, kind, branch, country]);
  const kinds = [
    { id: 'all', label: '全部', count: counts.all, most: items?.length },
    ...[...KINDS, { id: 'other', label: '其他', types: [] }].map((k) => ({
      id: k.id,
      label: k.label,
      count: counts.kinds.get(k.id) ?? 0,
      most: offered.kinds.get(k.id),
    })),
  ].filter((k) => k.id === 'all' || offered.kinds.has(k.id));
  const lost = kinds.reduce((sum, k) => sum + String(k.most ?? k.count).length - String(k.count).length, 0);
  const rows = useMemo(() => {
    const list = filtered.map((it) => {
      const change = it[period];
      return {
        ...it,
        change,
        changeAmount:
          change === null || it.price === null ? null : it.price - it.price / (1 + change / 100),
      };
    });
    let { key, dir: order } = sort;
    if (tab === 'gainers' || tab === 'losers') {
      key = 'change';
      order = tab === 'gainers' ? -1 : 1;
    }
    return list.sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return (
        (typeof av === 'string'
          ? av.localeCompare(bv as string, 'zh-CN')
          : (av as number) - (bv as number)) * order
      );
    });
  }, [filtered, tab, period, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  useEffect(() => {
    if (items && page >= pages) setPage(pages - 1);
  }, [items, page, pages]);
  const shown = rows.slice(
    Math.min(page, pages - 1) * PAGE,
    (Math.min(page, pages - 1) + 1) * PAGE,
  );
  const current = items?.find((it) => it.id === selected) ?? null;
  const ready = !!current && detail?.item.id === selected;
  useEffect(() => {
    if (ready) revealLinked();
  }, [ready]);
  const quoted = current?.price ?? null;
  const change = range === 1 ? current?.change24 : range === 7 ? current?.change7d : null;
  const trend = useMemo(() => {
    const from = range ? Date.now() / 1000 - range * 86400 : 0;
    return chartRange(detail?.candles ?? [], from, { price: quoted, change });
  }, [detail, range, quoted, change]);

  const runs = overview?.index ?? [];
  const latest = runs[runs.length - 1];
  const dayBefore = latest
    ? ([...runs].reverse().find((r) => r.ts <= latest.ts - 86400) ?? runs[0])
    : undefined;
  const indexChange =
    latest && dayBefore ? ((latest.idx - dayBefore.idx) / dayBefore.idx) * 100 : null;
  const span = firstRun ? Date.now() / 1000 - firstRun : 0;
  const short = firstRun && span < (period === 'change7d' ? 7 * 86400 : 86400);
  const colors = greenUp ? 'green' : 'red';
  const loading = !overview && !error;
  const header = (key: SortKey, label: string) => (
    <th
      className={
        sort.key === key && tab !== 'gainers' && tab !== 'losers'
          ? `sorted ${sort.dir === 1 ? 'asc' : ''}`
          : ''
      }
      onClick={() => {
        setSort((s) => ({
          key,
          dir: s.key === key ? (s.dir === 1 ? -1 : 1) : key === 'name' ? 1 : -1,
        }));
        if (tab !== 'fav') setTab('all');
      }}
    >
      <span>{uiText(label)}</span>
    </th>
  );

  return (
    <div className={`uid-page market-page${greenUp ? ' green-up' : ''}`}>
      <SiteHeader current="/market/" />
      <main className="uid-main market-main">
        <div className="uid-heading">
          <div>
            <p className="uid-eyebrow">GAIJIN MARKET // WAR THUNDER</p>
            <h1>{uiText("市场行情")}</h1>
            <p>{uiText("战争雷霆在 Gaijin 市场上的商品价格，像看股票一样看涨跌：市场指数、涨跌幅榜、价格走势和自选。")}</p>
          </div>
        </div>
        {uiText(error && (
          <p className="market-status" role="alert">
            {uiText(error)} <button type="button" onClick={() => void load()}>{uiText("重新加载")}</button>
          </p>
        ))}
        <section className="market-top" aria-label={uiText("市场指数")}>
          <div className="market-index" aria-busy={loading}>
            <span>{uiText("市场指数")}</span>
            <strong className={loading ? 'loading' : dir(indexChange)}>{uiText(latest ? latest.idx.toFixed(2) : loading ? '加载中…' : '--')}</strong>
            <em className={dir(indexChange)}>
              {uiText(latest && dayBefore
                ? `${latest.idx - dayBefore.idx >= 0 ? '+' : ''}${(latest.idx - dayBefore.idx).toFixed(2)}  ${arrow(indexChange)}`
                : overview ? '等待首次抓取' : '\u00a0')}
            </em>
            {latest && (
              <p className="market-breadth">{uiText("本轮采样 ")}<Sampled found={latest.items} listed={items?.length ?? 0} />{' '}
                <span className="up">{uiText("上涨 ")}<b>{latest.up}</b>
                </span>{' '}
                <span className="down">{uiText("下跌 ")}<b>{latest.down}</b>
                </span>{' '}
                <span className="flat">{uiText("持平 ")}<b>{latest.flat}</b>
                </span>
              </p>
            )}
            <p className="market-updated">
              {uiText(!overview
                ? '\u00a0'
                : !overview.status.updating
                  ? '行情暂停更新' +
                    (overview.status.lastRun ? ` · 最后更新 ${ago(overview.status.lastRun)}` : '')
                  : `更新于 ${ago(overview.status.lastRun)}${overview.status.nextRun ? ` · 下次 ${clock(overview.status.nextRun)}` : ''}`)}
            </p>
          </div>
          <IndexChart runs={runs} colors={colors} />
        </section>
        <div className="market-layout">
          <section className="market-board" aria-label={uiText("商品行情")}>
            <div className="market-toolbar">
              <div className="market-tabs" role="group" aria-label={uiText("列表")}>
                {(
                  [
                    ['all', '全部'],
                    ['gainers', '涨幅榜'],
                    ['losers', '跌幅榜'],
                    ['fav', '自选 ★'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={tab === id}
                    onClick={() => {
                      setTab(id);
                      setPage(0);
                    }}
                  >
                    {uiText(label)}
                  </button>
                ))}
              </div>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as typeof period)}
                aria-label={uiText("涨跌幅周期")}
              >
                <option value="change24">{uiText("24 小时")}</option>
                <option value="change7d">{uiText("7 天")}</option>
              </select>
              <input
                type="search"
                placeholder={uiText("搜索商品…")}
                aria-label={uiText("搜索商品")}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
              <button type="button" className="market-colors" onClick={() => setGreenUp((g) => !g)}>
                {uiText(greenUp ? '绿涨红跌' : '红涨绿跌')}
              </button>
            </div>
            <div className="market-filters">
              <div className="market-filter-row">
                <div className="market-kinds" role="group" aria-label={uiText("商品类型")}>
                  {kinds.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      aria-pressed={kind === k.id}
                      onClick={() => {
                        setKind(k.id);
                        setBranch('all');
                        setPage(0);
                      }}
                    >
                      {uiText(k.label)}
                      {items && <small>{k.count}</small>}
                    </button>
                  ))}
                  {/* What the counts lose in width while typing, so that the rows below stay where they are. */}
                  <i aria-hidden="true" style={{ width: `${lost}ch` }} />
                </div>
                <select
                  value={country}
                  aria-label={uiText("国家")}
                  onChange={(e) => {
                    setCountry(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="all">{uiText("全部国家")}</option>
                  {Object.entries(COUNTRIES)
                    .filter(([code]) => offered.countries.has(code) || code === country)
                    .map(([code, name]) => (
                      <option key={code} value={code}>
                        {uiText(name)}（{counts.countries.get(code) ?? 0}）
                      </option>
                    ))}
                </select>
              </div>
              {showBranches && (
                <div className="market-kinds" role="group" aria-label={uiText("载具类型")}>
                  {[
                    ['all', '全部'] as [string, string],
                    ...BRANCHES.filter(([id]) => offered.branches.has(id)),
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={branch === id}
                      onClick={() => {
                        setBranch(id);
                        setPage(0);
                      }}
                    >
                      {uiText(label)}
                      {id !== 'all' && <small>{counts.branches.get(id) ?? 0}</small>}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <label className="market-columns"><input type="checkbox" />{columnLabel()}</label>
            <div className="market-table-wrap">
              <table className="market-table">
                <thead>
                  <tr>
                    <th className="market-star-col" aria-label={uiText("自选")} />
                    {header('name', '名称')}
                    {header('price', '现价 (GJN)')}
                    {header('change', '涨跌幅')}
                    {header('changeAmount', '涨跌额')}
                    {header('buyPrice', '最高求购')}
                    {header('depth', '在售')}
                    {header('buyDepth', '求购')}
                    <th className="market-spark-col">{uiText("走势")}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((it) => {
                    const cls = dir(it.change);
                    return (
                      <tr
                        key={it.id}
                        className={selected === it.id ? 'selected' : ''}
                        onClick={() => {
                          openItem(it.id, { tab, sort, period, search, page, kind, branch, country });
                          setSelected(it.id);
                          requestAnimationFrame(revealMarketDetail);
                        }}
                      >
                        <td>
                          <button
                            type="button"
                            className={`market-star${fav.has(it.id) ? ' on' : ''}`}
                            aria-label={uiText(fav.has(it.id) ? '移出自选' : '加入自选')}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFav(it.id);
                            }}
                          >
                            {uiText(fav.has(it.id) ? '★' : '☆')}
                          </button>
                        </td>
                        <td className="market-name" title={withoutMark(uiText(it.name))}>
                          <Thumb id={it.id} color={it.color} type={it.type} />
                          <button type="button" className="market-open">{uiText(it.name)}</button>
                        </td>
                        <td className={cls}>
                          {uiText(it.price === null ? (
                            <span className="market-soldout">{uiText("售罄")}</span>
                          ) : (
                            price(it.price)
                          ))}
                        </td>
                        <td>
                          <span className={`market-badge ${cls}`}>{uiText(arrow(it.change))}</span>
                        </td>
                        <td className={cls}>
                          {uiText(it.changeAmount === null
                            ? '--'
                            : `${it.changeAmount > 0 ? '+' : ''}${price(it.changeAmount)}`)}
                        </td>
                        <td>{uiText(price(it.buyPrice))}</td>
                        <td>{it.depth}</td>
                        <td>{it.buyDepth}</td>
                        <td>
                          <Spark values={period === 'change7d' ? it.spark7 : it.spark} change={it[period]} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!rows.length && (
                <p className="market-status">
                  {uiText(!items
                    ? error ? '' : '正在加载行情…'
                    : !items.length
                      ? '还没有行情数据，等待第一次抓取完成。'
                      : tab === 'fav'
                        ? '自选为空，点商品前面的 ☆ 加入自选。'
                        : '没有符合条件的商品。')}
                </p>
              )}
            </div>
            {rows.length > 0 && (
              <div className="market-pager">
                {short && (
                  <span className="market-hint">{uiText("* 历史数据仅")}{' '}
                    {uiText(span < 86400
                      ? `${(span / 3600).toFixed(1)} 小时`
                      : `${(span / 86400).toFixed(1)} 天`)}{uiText("，涨跌幅暂从首次记录起算")}</span>
                )}
                <span>{uiText("共 ")}{rows.length}{uiText(" 件")}</span>
                <button type="button" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>{uiText("上一页")}</button>
                <span>
                  {Math.min(page, pages - 1) + 1} / {pages}
                </span>
                <button
                  type="button"
                  disabled={page >= pages - 1}
                  onClick={() => setPage((p) => p + 1)}
                >{uiText("下一页")}</button>
              </div>
            )}
          </section>
          <aside className="market-detail" aria-label={uiText("商品详情")}>
            {selected && (detailError || (items && !current) || (!items && error)) ? (
              <div className="market-status" role="alert">
                <p>{uiText(items && !current ? '没有找到该商品。' : '价格走势加载失败，请稍后再试。')}</p>
                <button type="button" onClick={() => {
                  if (!current) void load();
                  setRetryDetail((n) => n + 1);
                }}>{uiText("重新加载")}</button>
                <button type="button" onClick={closeItem}>{uiText("关闭")}</button>
              </div>
            ) : !current || detail?.item.id !== selected ? (
              <p className="market-status">
                {uiText(selected ? '正在加载价格走势…' : '点击任意商品查看价格走势')}
              </p>
            ) : (
              <>
                <div className="market-detail-head">
                  <Thumb id={current.id} color={current.color} type={current.type} big />
                  <div>
                    <h2>{uiText(current.name)}</h2>
                    <a
                      href={officialUrl(detail.item.appid, detail.item.hash)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >{uiText("在官方市场打开 ↗")}</a>
                  </div>
                  <div className="market-detail-tools">
                    <button type="button" className="market-close" onClick={closeItem} aria-label={uiText("关闭")}>×</button>
                    <button
                      type="button"
                      className={`market-star big${fav.has(current.id) ? ' on' : ''}`}
                      onClick={() => toggleFav(current.id)}
                      aria-label={uiText("自选")}
                    >
                      {uiText(fav.has(current.id) ? '★' : '☆')}
                    </button>
                  </div>
                </div>
                <p className="market-detail-price">
                  <strong className={dir(current.change24)}>
                    {uiText(current.price === null ? '售罄' : price(current.price))}
                  </strong>
                  <span className={dir(current.change24)}>
                    {uiText(arrow(current.change24))} <small>24h</small>
                  </span>
                  <span className={dir(current.change7d)}>
                    {uiText(arrow(current.change7d))} <small>{uiText("7天")}</small>
                  </span>
                </p>
                <dl className="market-stats">
                  <div>
                    <dt>{uiText("最高求购")}</dt>
                    <dd>{uiText(price(current.buyPrice))}</dd>
                  </div>
                  <div>
                    <dt>{uiText("买卖价差")}</dt>
                    <dd>
                      {uiText(current.price !== null && current.buyPrice !== null
                        ? price(current.price - current.buyPrice)
                        : '--')}
                    </dd>
                  </div>
                  <div>
                    <dt>{uiText("在售数量")}</dt>
                    <dd>{current.depth}</dd>
                  </div>
                  <div>
                    <dt>{uiText("求购数量")}</dt>
                    <dd>{current.buyDepth}</dd>
                  </div>
                </dl>
                <div className="market-periods" role="group" aria-label={uiText("价格走势范围")}>
                  {RANGES.map((r) => (
                    <button
                      key={r.days}
                      type="button"
                      aria-pressed={range === r.days}
                      onClick={() => setRange(r.days)}
                    >
                      {uiText(r.label)}
                    </button>
                  ))}
                </div>
                <PriceChart key={`${detail.item.id}-${range}`} {...trend} change={change} colors={colors} />
                <p className="market-note">
                  {uiText(detail.ticks < 2
                    ? '数据点还很少，需要多抓取几轮才会有走势。'
                    : '最低售价走势，涨跌幅从所选范围的起点算起。')}
                </p>
              </>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
