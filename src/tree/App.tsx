import { reviewLabel, watchExpandedTree } from '../shared/desktop-review';
import { searchMatcher } from '../shared/search-key';
import { revealMatch } from '../shared/tablet';
import { chineseVehicleNames, siteLanguage, uiText } from '../shared/site-language';
import { SiteHeader } from '../shared/SiteHeader';
import { replayCountries } from '../replays/countries';
import {
  Anchor,
  Download,
  Helicopter,
  Minus,
  Plane,
  Plus,
  RotateCcw,
  Route,
  Search,
  Shield,
  Ship,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { registerResearchTool } from './webmcp';
import { formatNumber, loadCountries, loadNames, loadTree, vehicleName } from './data';
import { canResearch, planResearch } from './planner';
import { usePlan, type Plan } from './savedPlans';
import { availableModes, modeLabel, modes, normalizeMode } from './modes';
import { download, renderTreeImage } from './exportImage';
import { silverTotal } from './sales';
import { Was } from './storePrices';
import TechTree from './TechTree';
import FoundElsewhere, { type FoundVehicle } from './FoundElsewhere';
import { countText } from './count-text';
import MobileTreeControls from './MobileTreeControls';
import './mobileTree.css';
import { Tank } from './TankIcon';
import { useTreeZoom, MIN_TREE_ZOOM, MAX_TREE_ZOOM } from './useTreeZoom';
import VehicleDetails from './VehicleDetails';
import {
  isNaval,
  type CountriesIndex,
  type Country,
  type Mode,
  type NameIndex,
  type TreeData,
  type Vehicle,
  type VehicleType,
} from './types';

const types = [
  { code: 'ground', label: '陆军', icon: Tank },
  { code: 'aviation', label: '空军', icon: Plane },
  { code: 'helicopter', label: '直升机', icon: Helicopter },
  { code: 'ship', label: '蓝水舰队', icon: Ship },
  { code: 'boat', label: '近海舰队', icon: Anchor },
] as const;
// Nations list their trees in countries.json; one without a fleet has no naval tree files.
const hasTree = (country: Country | undefined, type: VehicleType) =>
  !country?.types || type in country.types;
function readSettings(): { country: string; type: VehicleType; mode: Mode } {
  try {
    const value = JSON.parse(localStorage.getItem('wt-settings') || '{}');
    const type = types.some((type) => type.code === value.type) ? value.type : 'ground';
    return {
      country: Object.hasOwn(replayCountries, value.country) ? value.country : 'usa',
      type,
      mode: normalizeMode(modes.some((mode) => mode.code === value.mode) ? value.mode : 'rb', type),
    };
  } catch {
    return { country: 'usa', type: 'ground', mode: 'rb' };
  }
}
const entryParams = new URLSearchParams(location.search);
const entryCountry = entryParams.get('country');
const entryType = types.find(t => t.code === entryParams.get('type'))?.code;
const linkedTree = entryCountry && Object.hasOwn(replayCountries, entryCountry) && entryType;
const entryMode = modes.find((mode) => mode.code === entryParams.get('mode'))?.code ?? 'rb';
const initial = linkedTree
  ? { country: entryCountry, type: entryType, mode: normalizeMode(entryMode, entryType) }
  : readSettings();
/** Quick research plans at most this many targets together. */
const MAX_ROUTE_TARGETS = 5;
/** How long an emptied plan can be brought back (ms). */
const UNDO_TIME = 10_000;
export default function App() {
  const [index, setIndex] = useState<CountriesIndex | null>(null);
  const [names, setNames] = useState<NameIndex | null>(null);
  const [countryCode, setCountryCode] = useState(initial.country);
  const [type, setType] = useState<VehicleType>(initial.type);
  const [mode, setMode] = useState<Mode>(initial.mode);
  const chinese = chineseVehicleNames();
  const [tree, setTree] = useState<TreeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [expanded, setExpanded] = useState(new Set<string>());
  const [query, setQuery] = useState('');
  const [rank, setRank] = useState('all');
  const [zoom, setZoom] = useState(1);
  const [detail, setDetail] = useState<Vehicle | null>(null);
  const linkedVehicle = useRef(linkedTree ? entryParams.get('vehicle') : null);
  const [quickPlanOpen, setQuickPlanOpen] = useState(false);
  const [targetId, setTargetId] = useState('');
  const [targetQuery, setTargetQuery] = useState('');
  const planKey = `${countryCode}/${type}`;
  const activeTree =
    tree?.country_code === countryCode && tree.vehicle_type === type && !loading ? tree : null;
  const [plan, updatePlan] = usePlan(planKey, activeTree);
  const { selected, route: plannedRoute, goals: targetIds } = plan;
  const setTargetIds = (change: (ids: string[]) => string[]) =>
    updatePlan((previous) => ({ ...previous, goals: change(previous.goals) }));
  /** The plan the bin has just emptied. */
  const [cleared, setCleared] = useState<{ tree: string; plan: Plan; at: number } | null>(null);
  useEffect(() => {
    if (!cleared) return;
    const timer = setTimeout(() => setCleared(null), UNDO_TIME);
    return () => clearTimeout(timer);
  }, [cleared]);
  const viewport = useRef<HTMLDivElement>(null);
  const flags = useRef<HTMLElement>(null);
  const planPanel = useRef<HTMLElement>(null);
  const planBar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const bar = planBar.current;
    const main = bar?.closest<HTMLElement>('.main');
    if (!bar || !main) return;
    const measure = () => main.style.setProperty('--wt-dock-h', `${Math.ceil(bar.getBoundingClientRect().height)}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      main.style.removeProperty('--wt-dock-h');
    };
  }, []);
  /** How far the open quick research panel covers the tree, so its last rows can scroll above it. */
  const [planOverlap, setPlanOverlap] = useState(0);
  useEffect(() => {
    const panel = planPanel.current,
      view = viewport.current;
    if (!quickPlanOpen || !panel || !view) {
      setPlanOverlap(0);
      return;
    }
    const measure = () => {
      const covered = view.getBoundingClientRect().bottom - panel.getBoundingClientRect().top;
      setPlanOverlap(covered > 0 ? Math.ceil(covered) + 16 : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(view);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [quickPlanOpen]);
  useTreeZoom(viewport, zoom, setZoom);
  // On narrow screens the flag row scrolls; keep the selected nation in view.
  useEffect(() => {
    const list = flags.current;
    const active = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (list && active) list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
  }, [countryCode, index]);

  useEffect(() => {
    let alive = true;
    Promise.all([loadCountries(), loadNames()])
      .then(([countries, translations]) => {
        if (alive) {
          setIndex(countries);
          setNames(translations);
        }
      })
      .catch((error) => {
        if (alive) setError(error.message);
      });
    return () => {
      alive = false;
    };
  }, [retry]);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    setDetail(null);
    setExpanded(new Set());
    setQuery('');
    setRank('all');
    setQuickPlanOpen(false);
    setTargetId('');
    setTargetQuery('');
    loadTree(countryCode, type)
      .then((data) => {
        if (alive) {
          setTree(data);
          if (linkedVehicle.current) {
            const vehicle = data.vehicles.find(v => v.unit_id === linkedVehicle.current);
            linkedVehicle.current = null;
            if (vehicle) setDetail(vehicle);
          }
          setLoading(false);
          viewport.current?.scrollTo(0, 0);
        }
      })
      .catch((error) => {
        if (alive) {
          setTree(null);
          setLoading(false);
          setError(error.message);
        }
      });
    return () => {
      alive = false;
    };
  }, [countryCode, type, retry]);
  const moved = useRef(false);
  useEffect(() => {
    try {
      // Opening a link leaves the last own choice as it is.
      if (
        linkedTree &&
        !moved.current &&
        countryCode === initial.country &&
        type === initial.type &&
        mode === initial.mode
      )
        return;
      moved.current = true;
      localStorage.setItem(
        'wt-settings',
        JSON.stringify({ country: countryCode, type, mode }),
      );
    } catch {
      /* Private browsing can disable storage. */
    }
  }, [countryCode, type, mode]);
  // The address names what is on screen, so a reload or a shared link opens the same nation, branch,
  // battle mode (left out for realistic) and vehicle. It never adds an entry: Back leaves the page.
  useEffect(() => {
    if (countryCode !== initial.country || type !== initial.type) linkedVehicle.current = null;
    const address = new URL(location.href);
    const shown = {
      country: countryCode,
      type,
      mode: mode === 'rb' ? null : mode,
      vehicle: detail?.unit_id ?? linkedVehicle.current,
    };
    for (const [key, value] of Object.entries(shown))
      if (value) address.searchParams.set(key, value);
      else address.searchParams.delete(key);
    if (address.href !== location.href) history.replaceState(history.state, '', address);
  }, [countryCode, type, mode, detail, activeTree]);

  const country = index?.countries.find((country) => country.code === countryCode);
  // A saved fleet tree for a nation that has none falls back to its ground tree.
  useEffect(() => {
    if (country && !hasTree(country, type)) {
      setType('ground');
      setMode((previous) => normalizeMode(previous, 'ground'));
    }
  }, [country, type]);
  const selectedVehicles =
    activeTree?.vehicles.filter((vehicle) => selected.has(vehicle.unit_id)) ?? [];
  const undoable = cleared?.tree === planKey && !!activeTree && !selectedVehicles.length;
  const totalRp = selectedVehicles.reduce((sum, vehicle) => sum + (vehicle.research_rp ?? 0), 0);
  const totalSl = silverTotal(selectedVehicles);
  const fullSl = selectedVehicles.reduce((sum, vehicle) => sum + (vehicle.purchase_sl ?? 0), 0);
  const squadronRp = selectedVehicles.reduce((sum, vehicle) => sum + (vehicle.squadron_research_rp ?? 0), 0);
  const [exporting, setExporting] = useState(false);
  const routeInfo = plannedRoute
    ? `目标：${plannedRoute.targets
        .flatMap((id) => activeTree?.vehicles.filter((vehicle) => vehicle.unit_id === id) ?? [])
        .map((vehicle) => vehicleName(vehicle, names, chinese))
        .join('、')} · 新增 ${plannedRoute.added} 辆（其中 ${plannedRoute.extra} 辆用于满足等级解锁），已选载具保留`
    : '';
  // Export the full tree and the displayed plan together at 100 % zoom.
  async function exportPlan() {
    const canvas = viewport.current?.querySelector<HTMLElement>('.tree-canvas');
    const plan = planBar.current;
    if (!activeTree || !canvas || !plan || exporting) return;
    setExporting(true);
    try {
      const country = index?.countries.find((c) => c.code === countryCode)?.name ?? activeTree.country;
      const blob = await renderTreeImage({
        tree: canvas,
        title: `${country} ${activeTree.vehicle_type_name}科技树`,
        subtitle: `${modeLabel(mode)} · ${new Date().toLocaleDateString('zh-CN')}${routeInfo ? ` · ${routeInfo}` : ''}`,
        flag: replayCountries[countryCode]?.flag,
        plan,
      });
      const day = new Date().toISOString().slice(0, 10).replaceAll('-', '');
      download(blob, `科技树-${country}-${activeTree.vehicle_type_name}-${day}.jpg`);
    } catch {
      alert(uiText('图片生成失败，请稍后重试。'));
    } finally {
      setExporting(false);
    }
  }

  const filteredTree = useMemo(() => {
    if (!activeTree) return null;
    const matches = searchMatcher(query);
    return {
      ...activeTree,
      vehicles: activeTree.vehicles.filter(
        (vehicle) =>
          (rank === 'all' || vehicle.rank === rank) &&
          matches(vehicle.vehicle, names?.vehicles[vehicle.unit_id], vehicle.unit_id),
      ),
    };
  }, [activeTree, names, query, rank]);
  useLayoutEffect(() => {
    if (query.trim() && filteredTree?.vehicles.length && !loading) revealMatch(viewport.current);
  }, [filteredTree, loading, query]);
  /** A vehicle of another tree, chosen among the matches: its tree opens first. */
  const [goal, setGoal] = useState<FoundVehicle | null>(null);
  const openFound = (found: FoundVehicle) => {
    setGoal(found);
    setQuery('');
    setRank('all');
    setCountryCode(found.country);
    setType(found.type);
    setMode((previous) => normalizeMode(previous, found.type));
  };
  useEffect(() => {
    if (!goal || activeTree?.country_code !== goal.country || activeTree.vehicle_type !== goal.type) return;
    const vehicle = activeTree.vehicles.find((item) => item.unit_id === goal.vehicle.unit_id);
    setGoal(null);
    if (!vehicle) return;
    setDetail(vehicle);
    // Behind the open card the tree stands at the vehicle, or at the folder it is in.
    const places = [vehicle, ...activeTree.vehicles.filter((item) => item.group_id && item.group_id === vehicle.group_id)];
    requestAnimationFrame(() => {
      const card = places.map((item) => viewport.current?.querySelector(`[data-vehicle-id="${CSS.escape(item.unit_id)}"]`)).find(Boolean);
      if (card) revealMatch(viewport.current, card);
    });
  }, [activeTree, goal]);
  const ranks = [...new Set(activeTree?.vehicles.map((vehicle) => vehicle.rank) ?? [])];
  const researchTargets =
    activeTree?.vehicles.filter(canResearch) ?? [];
  // Targets already on the list leave the menu, so the next pick is always one that can be added.
  const matchesTarget = searchMatcher(targetQuery);
  const matchingTargets = researchTargets.filter(
    (vehicle) =>
      !targetIds.includes(vehicle.unit_id) &&
      matchesTarget(vehicle.vehicle, names?.vehicles[vehicle.unit_id], vehicle.unit_id),
  );
  // Nothing is chosen until the user picks a target, chose its card, or a search leaves only one.
  const quickTarget =
    matchingTargets.find((vehicle) => vehicle.unit_id === targetId) ??
    (targetQuery.trim() && matchingTargets.length === 1 ? matchingTargets[0] : undefined);
  const listedTargets = targetIds.flatMap((id) => researchTargets.filter((vehicle) => vehicle.unit_id === id));
  // With targets on the list the route covers all of them; otherwise the one picked in the menu.
  const routeTargets = listedTargets.length ? listedTargets : quickTarget ? [quickTarget] : [];
  const clear = () => {
    setCleared({ tree: planKey, plan, at: Date.now() });
    updatePlan((previous) => ({ ...previous, selected: new Set(), route: null }));
    setTargetId('');
  };
  const undoClear = () => {
    // The second half of a double click on the bin is not an answer.
    if (!cleared || Date.now() - cleared.at < 400) return;
    updatePlan((previous) => ({ ...cleared.plan, goals: previous.goals }));
    setCleared(null);
  };
  function toggleSelection(vehicle: Vehicle) {
    if (!selected.has(vehicle.unit_id)) {
      if (canResearch(vehicle)) setTargetId(vehicle.unit_id);
    } else if (targetId === vehicle.unit_id) setTargetId('');
    updatePlan((previous) => {
      const next = new Set(previous.selected);
      if (!next.delete(vehicle.unit_id)) next.add(vehicle.unit_id);
      return { ...previous, selected: next, route: null };
    });
  }
  function selectRoute(target: Vehicle | Vehicle[]) {
    const targets = Array.isArray(target) ? target : [target];
    if (!activeTree || !targets.length) return;
    // Vehicles the user already chose stay chosen; the route only adds what is missing.
    updatePlan((previous) => {
      const route = planResearch(activeTree, targets, previous.selected);
      return {
        ...previous,
        selected: new Set(route.vehicles.map((item) => item.unit_id)),
        route: {
          targets: targets.map((item) => item.unit_id),
          added: route.addedCount,
          extra: route.extraCount,
        },
      };
    });
    setExpanded(new Set());
    setQuery('');
    setRank('all');
    setDetail(null);
    setQuickPlanOpen(false);
    setTargetId(targets[targets.length - 1].unit_id);
  }
  useEffect(() => {
    if (!activeTree) return;
    return registerResearchTool(activeTree, (vehicle) => {
      flushSync(() => selectRoute(vehicle));
    });
  }, [activeTree, names, chinese]);

  const [expandedView, setExpandedView] = useState(false);
  useEffect(() => {
    if (expandedView) return watchExpandedTree(() => setExpandedView(false));
  }, [expandedView]);

  return (
    <div className="app-shell" data-expanded={expandedView}>
      <SiteHeader current="/tree/" />
      <main className="main">
        <header className="page-header">
          <div>
            <h1>
              {uiText(country?.name ?? '')}
              <span>{uiText(types.find((item) => item.code === type)?.label)}{/^(?:zh|ja)/.test(siteLanguage) ? '' : ' '}{uiText("科技树")}</span>
            </h1>
          </div>
          <MobileTreeControls countries={index?.countries ?? []} country={country}
            flagFor={code => replayCountries[code]?.flag} type={type}
            branches={types.map(item => ({code:item.code, label:item.label, disabled:!hasTree(country,item.code)}))}
            icon={types.map(item => item.code === type ? <item.icon key={item.code} size={17} /> : null)}
            onCountry={item => {
              setCountryCode(item.code);
              if (!hasTree(item,type)) { setType('ground'); setMode(previous => normalizeMode(previous,'ground')); }
            }}
            onType={next => { setType(next); setMode(previous => normalizeMode(previous,next)); }}
            searching={!!query} filtered={rank !== 'all' || mode !== 'rb'} />
          <div className="header-controls">
            <div className="mode-control">
              <span>{uiText("战斗模式")}</span>
              <div className="mode-tabs" aria-label={uiText("战斗模式")}>
                {availableModes(type).map((item) => (
                  <button
                    key={item.code}
                    className={mode === item.code ? 'active' : ''}
                    aria-pressed={mode === item.code}
                    onClick={() => setMode(item.code)}
                  >
                    {uiText(item.label)} <small>{uiText(item.code.toUpperCase())}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </header>
        <section className="workspace" aria-label={uiText("科技树工作区")}>
          <div className="tree-toolbar">
            <div className="tree-switcher">
              <nav aria-label={uiText("国家选择")} className="flag-list" ref={flags}>
                {index?.countries.map((item) => (
                  <button
                    key={item.code}
                    className="flag-button"
                    aria-pressed={countryCode === item.code}
                    aria-label={uiText(item.name)}
                    title={uiText(item.name)}
                    onClick={() => {
                      setCountryCode(item.code);
                      // Nations without a fleet open their ground tree instead.
                      if (!hasTree(item, type)) {
                        setType('ground');
                        setMode((previous) => normalizeMode(previous, 'ground'));
                      }
                    }}
                  >
                    {replayCountries[item.code] ? (
                      <img src={replayCountries[item.code].flag} alt="" draggable={false} />
                    ) : (
                      <span>{uiText(item.code.slice(0, 2).toUpperCase())}</span>
                    )}
                  </button>
                ))}
              </nav>
              <nav className="branch-tabs" aria-label={uiText("兵种")}>
                {types.map((item) => (
                  <button
                    key={item.code}
                    aria-pressed={type === item.code}
                    aria-label={uiText(item.label)}
                    title={
                      uiText(hasTree(country, item.code)
                        ? item.label
                        : `${country?.name ?? ''}没有${item.label}`)
                    }
                    disabled={!hasTree(country, item.code)}
                    onClick={() => {
                      setType(item.code);
                      setMode((previous) => normalizeMode(previous, item.code));
                    }}
                  >
                    <item.icon size={17} />
                  </button>
                ))}
              </nav>
              <span className="tree-count">
                {uiText(activeTree?.vehicles.length ?? '—')} {uiText(isNaval(type) ? '艘舰艇' : '辆载具')}
              </span>
            </div>
            <div className="filters">
              <label className="search-field">
                <Search size={16} />
                <input
                  aria-label={uiText("搜索载具")}
                  placeholder={uiText("搜索名称或载具 ID…")}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    viewport.current?.scrollTo(0, 0);
                  }}
                />
                {query.trim() && <output>{filteredTree?.vehicles.length ?? '…'}</output>}
                {uiText(query && (
                  <button aria-label={uiText("清空搜索")} onClick={() => setQuery('')}>
                    <X size={14} />
                  </button>
                ))}
              </label>
              <select
                aria-label={uiText("等级筛选")}
                value={rank}
                onChange={(event) => {
                  setRank(event.target.value);
                  viewport.current?.scrollTo(0, 0);
                }}
              >
                <option value="all">{uiText("全部等级")}</option>
                {ranks.map((rank) => (
                  <option key={rank} value={rank}>{uiText("等级 ")}{uiText(rank)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="tree-viewport" ref={viewport} aria-busy={loading}>
            {error ? (
              <div className="empty-state" role="alert">
                <Shield size={32} />
                <h2>{uiText("数据读取失败")}</h2>
                <p>{uiText(error)}</p>
                <button className="primary-button" onClick={() => setRetry((value) => value + 1)}>{uiText("重新加载")}</button>
              </div>
            ) : loading || !index || !names ? (
              <div className="empty-state">
                <span className="spinner" />
                <p>{uiText("正在加载科技树…")}</p>
              </div>
            ) : !filteredTree?.vehicles.length ? (
              <FoundElsewhere
                query={query}
                countries={index.countries}
                country={countryCode}
                type={type}
                mode={mode}
                names={names}
                chinese={chinese}
                onOpen={openFound}
              >
                <div className="empty-state">
                  <Search size={32} />
                  <h2>{uiText("没有找到匹配载具")}</h2>
                  <p>{uiText("尝试其他名称，或调整等级筛选。")}</p>
                  <button
                    onClick={() => {
                      setQuery('');
                      setRank('all');
                    }}
                  >{uiText("重置筛选")}</button>
                </div>
              </FoundElsewhere>
            ) : (
              <TechTree
                tree={filteredTree}
                names={names}
                chinese={chinese}
                mode={mode}
                selected={selected}
                expanded={expanded}
                zoom={zoom}
                maxRank={Math.max(
                  ...(activeTree?.vehicles.map((vehicle) => vehicle.rank_number) ?? [0]),
                )}
                onSelect={toggleSelection}
                onDetails={setDetail}
                onGroup={(id) =>
                  setExpanded((previous) => {
                    return previous.has(id) ? new Set() : new Set([id]);
                  })
                }
              />
            )}
            {/* Room to scroll the last rows out from under the open quick research panel. */}
            {planOverlap > 0 && <div className="plan-panel-room" style={{ height: planOverlap }} aria-hidden="true" />}
          </div>
          <div className="tree-bottom">
            <div className="zoom-controls">
              <button
                aria-label={uiText("缩小科技树")}
                disabled={zoom <= MIN_TREE_ZOOM}
                onClick={() => setZoom((value) => Math.max(MIN_TREE_ZOOM, +(value - 0.1).toFixed(1)))}
              >
                <Minus size={14} />
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                aria-label={uiText("放大科技树")}
                disabled={zoom >= MAX_TREE_ZOOM}
                onClick={() => setZoom((value) => Math.min(MAX_TREE_ZOOM, +(value + 0.1).toFixed(1)))}
              >
                <Plus size={14} />
              </button>
              <button aria-label={uiText("重置缩放")} onClick={() => setZoom(1)}>
                <RotateCcw size={13} />
              </button>
              <button className="tree-expand" type="button" aria-pressed={expandedView}
                onClick={() => setExpandedView(value => !value)}>
                {reviewLabel(expandedView ? 1 : 0)}
              </button>
            </div>
          </div>
        </section>
        <section ref={planBar} className="plan-bar" aria-label={uiText("研发计划")}>
          <span className="wt-plan-announcement" role="status" aria-live="polite" aria-atomic="true">
            {uiText("已选择")} {selectedVehicles.length}{countText(type, uiText(" 辆"))}, {formatNumber(totalRp)} RP, {formatNumber(totalSl)} SL
            {squadronRp > 0 && `, ${uiText("联队")} ${formatNumber(squadronRp)} RP`}
          </span>
          <div className="plan-label">
            <span className="plan-symbol">↗</span>
            <div>
              <b>{uiText("研发计划")}</b>
              <small>
                {uiText(routeInfo || selectedVehicles.length ? '按研发点估算 · 从零进度开始' : '选择载具，计算你的研发投入')}
              </small>
            </div>
          </div>
          <div className="plan-stat">
            <span>{uiText("已选择")}</span>
            <strong>
              {selectedVehicles.length}
              <small>{countText(type, uiText(" 辆"))}</small>
            </strong>
          </div>
          <div className="plan-stat">
            <span>{uiText("研发点")}</span>
            <strong className="rp-total">
              {uiText(formatNumber(totalRp))}
              <small role="img" data-currency="rp" aria-label={uiText("研发点")} title={uiText("研发点")} />
            </strong>
          </div>
          <div className="plan-stat">
            <span>{uiText("购买银狮")}</span>
            <strong className={totalSl < fullSl ? 'wt-sale' : undefined}>
              {totalSl < fullSl && <Was>{uiText(formatNumber(fullSl))}</Was>}{uiText(formatNumber(totalSl))}
              <small role="img" data-currency="sl" aria-label={uiText("购买银狮")} title={uiText("购买银狮")} />
            </strong>
          </div>
          {squadronRp > 0 && (
            <div className="plan-stat wt-squad-stat">
              <span>{uiText("联队")}</span>
              <strong>
                {formatNumber(squadronRp)}
                <small role="img" data-currency="rp" aria-label={uiText("研发点")} title={uiText("研发点")} />
              </strong>
            </div>
          )}
          <div className={undoable ? 'plan-actions undoing' : 'plan-actions'}>
            <button
              className="quick-plan-button"
              disabled={!researchTargets.length}
              aria-expanded={quickPlanOpen}
              aria-controls="quick-research-panel"
              onClick={() => {
                setQuickPlanOpen((value) => !value);
                setTargetQuery('');
              }}
            >
              <Route size={15} />{uiText(" 快速研发")}</button>
            <button
              className="export-plan-button"
              aria-label={uiText("导出图片")}
              title={uiText("把科技树（含已选择的载具）导出为图片")}
              disabled={!activeTree || exporting}
              onClick={() => void exportPlan()}
            >
              <Download size={16} />
              <span>{uiText(exporting ? '生成中…' : '导出图片')}</span>
            </button>
            {/* One button, so keyboard focus stays on it. */}
            <button
              aria-label={uiText(undoable ? '撤销清空' : '清空选择')}
              title={uiText(undoable ? '撤销清空' : '清空选择')}
              disabled={!undoable && !selectedVehicles.length}
              onClick={undoable ? undoClear : clear}
            >
              {undoable ? (
                <>
                  <Undo2 size={16} />
                  <span>{uiText('撤销清空')}</span>
                </>
              ) : (
                <Trash2 size={16} />
              )}
            </button>
          </div>
        </section>
        {quickPlanOpen && (
          <section
            ref={planPanel}
            className="plan-panel quick-research-panel"
            id="quick-research-panel"
            aria-label={uiText("快速研发计算")}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setQuickPlanOpen(false);
            }}
          >
            <div className="plan-panel-header">
              <div>
                <b>{uiText("快速研发")}</b>
                <p>{uiText("选择一个或多个目标，自动补齐前置载具和等级解锁所需载具，计算资源合计。")}</p>
              </div>
              <button aria-label={uiText("关闭快速研发")} onClick={() => setQuickPlanOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form
              className="quick-research-form"
              onSubmit={(event) => {
                event.preventDefault();
                selectRoute(routeTargets);
              }}
            >
              <label>{uiText("搜索目标")}<input
                  aria-label={uiText("搜索研发目标")}
                  autoFocus
                  placeholder={uiText("输入载具名称或 ID…")}
                  value={targetQuery}
                  onChange={(event) => setTargetQuery(event.target.value)}
                />
              </label>
              <label>{uiText("目标载具")}<select
                  aria-label={uiText("目标载具")}
                  value={quickTarget?.unit_id ?? ''}
                  disabled={!matchingTargets.length}
                  onChange={(event) => setTargetId(event.target.value)}
                >
                  <option value="" disabled hidden={!!matchingTargets.length}>
                    {uiText(matchingTargets.length ? '请选择' : '没有匹配的可研发载具')}
                  </option>
                  {matchingTargets.map((vehicle) => (
                    <option key={vehicle.unit_id} value={vehicle.unit_id}>
                      {uiText(vehicleName(vehicle, names, chinese))}{uiText(" · 等级 ")}{uiText(vehicle.rank)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="quick-target-add"
                disabled={!quickTarget || targetIds.length >= MAX_ROUTE_TARGETS}
                onClick={() => {
                  if (!quickTarget) return;
                  setTargetIds((ids) => [...ids, quickTarget.unit_id].slice(0, MAX_ROUTE_TARGETS));
                  setTargetQuery('');
                  setTargetId('');
                }}
              >
                <Plus size={16} />{uiText(" 添加目标 ")}{targetIds.length}/{MAX_ROUTE_TARGETS}
              </button>
              <button className="primary-button" type="submit" disabled={!routeTargets.length}>
                <Route size={16} />
                {uiText(listedTargets.length > 1 ? `计算 ${listedTargets.length} 个目标的路线` : '计算研发路线')}
              </button>
            </form>
            {listedTargets.length > 0 && (
              <ul className="quick-target-list" aria-label={uiText("研发目标")}>
                {listedTargets.map((vehicle) => (
                  <li key={vehicle.unit_id}>
                    {uiText(vehicleName(vehicle, names, chinese))}
                    <small>{uiText("等级 ")}{uiText(vehicle.rank)}</small>
                    <button
                      type="button"
                      aria-label={uiText(`移除目标 ${vehicleName(vehicle, names, chinese)}`)}
                      onClick={() => setTargetIds((ids) => ids.filter((id) => id !== vehicle.unit_id))}
                    >
                      <X size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="quick-research-note">{uiText("最多 ")}{MAX_ROUTE_TARGETS}{uiText(" 个目标，会一起规划，共用前置与等级解锁载具。从零进度按研发点估算，未扣除已拥有载具；银狮仅包含载具购买费用。采用贪心规划，不保证全局最低费用。")}</p>
          </section>
        )}
      </main>
      {detail && activeTree && (
        <VehicleDetails
          key={detail.unit_id}
          vehicle={detail}
          country={countryCode}
          type={type}
          mode={mode}
          chinese={chinese}
          names={names}
          onClose={() => setDetail(null)}
          onPlan={() => selectRoute(detail)}
        />
      )}
    </div>
  );
}
