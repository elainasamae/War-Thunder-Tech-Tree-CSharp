import { uiText } from '../shared/site-language';
import { Paintbrush } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { ALL_NATIONS, NationPicker, VehiclePicker } from './VehiclePicker';
import { useVehicleNames, VehicleNamesProvider } from '../shared/vehicle-display-names';
import { aircraftScene, type AircraftView } from './aircraftScene';
import { AircraftLoadoutPicker, type AircraftLoadout } from './AircraftLoadoutPicker';
import styles from './aircraftGarage.css?inline';

const kinds = { ground: '地面车辆', aviation: '飞机', helicopter: '直升机' };
type Kind = keyof typeof kinds;
type AirKind = Exclude<Kind, 'ground'>;
interface Aircraft { id: string; name: string; nation: string; rank: string; kind: AirKind; file: string }
const defaults = { aviation: 'f_16c_block_50', helicopter: 'ah_64d' };
const views: Record<AircraftView, string> = { oblique: '斜侧', front: '正面', side: '侧面', rear: '后方', top: '俯视' };

function locationState() {
  const query = new URLSearchParams(location.search);
  const kind = query.get('kind');
  return { kind: kind === 'aviation' || kind === 'helicopter' ? kind : 'ground' as Kind,
    id: query.get('aircraft') ?? '', nation: query.get('airNation') ?? '' };
}

function ModelCanvas({ item, loadout }: { item: Aircraft; loadout?: AircraftLoadout }) {
  const name = useVehicleNames().label(item.id, item.name);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof aircraftScene> | null>(null);
  const [view, setView] = useState<AircraftView>('oblique');
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed' | 'no-webgl'>('loading');
  const [storeStatus, setStoreStatus] = useState<'ready' | 'loading' | 'failed'>('ready');
  const [storeRetry, setStoreRetry] = useState(0);
  useEffect(() => {
    try { scene.current = aircraftScene(host.current!); }
    catch { setStatus('no-webgl'); }
    return () => { scene.current?.dispose(); scene.current = null; };
  }, []);
  useEffect(() => {
    const viewer = scene.current;
    if (!viewer) return;
    const controller = new AbortController();
    setStatus('loading');
    viewer.load(item.id, item.file, controller.signal).then(() => {
      if (!controller.signal.aborted) setStatus('ready');
    }).catch(() => { if (!controller.signal.aborted) setStatus('failed'); });
    return () => controller.abort();
  }, [item, retry]);
  useEffect(() => {
    const controller = new AbortController();
    const viewer = scene.current;
    if (status === 'ready' && viewer && loadout?.aircraft === item.id) {
      setStoreStatus(loadout.visuals.length ? 'loading' : 'ready');
      viewer.showLoadout(loadout, controller.signal).then(() => {
        if (!controller.signal.aborted) setStoreStatus('ready');
      }).catch(() => { if (!controller.signal.aborted) setStoreStatus('failed'); });
    } else { setStoreStatus('ready'); }
    return () => controller.abort();
  }, [item.id, loadout, status, storeRetry]);
  return <section className="shot-stage" aria-label={uiText(name + ' 三维外观')}>
    <div className="shot-toolbar"><div className="shot-views" role="group" aria-label={uiText("模型视角")}>
      {(Object.keys(views) as AircraftView[]).map(key => <button key={key} type="button" aria-pressed={view === key}
        onClick={() => { setView(key); scene.current?.view(key); }}>{uiText(views[key])}</button>)}
    </div></div>
    <div className="shot-scene air-scene">
      <div className="air-canvas" ref={host} />
      {status !== 'ready' && <div className="shot-scene-error" role="status"><div>
        {uiText(status === 'loading' ? '正在加载 ' + name + ' 的外观…' : status === 'no-webgl' ? '当前浏览器无法启用 WebGL。' :
          <>{uiText("模型加载失败。 ")}<button type="button" onClick={() => setRetry(n => n + 1)}>{uiText("重新加载")}</button></>)}
      </div></div>}
    </div>
    {storeStatus === 'loading' && <div className="shot-muted" role="status">{uiText("正在加载挂载外观…")}</div>}
    {storeStatus === 'failed' && <div className="shot-muted" role="alert">{uiText("挂载外观加载失败。 ")}<button type="button" onClick={() => setStoreRetry(n => n + 1)}>{uiText("重试")}</button></div>}
    <div className="shot-hint">{uiText("左键拖动旋转，按住右键拖动平移，滚轮或双指缩放")}</div>
  </section>;
}

let catalogue: Promise<Aircraft[]> | undefined;
function loadCatalogue() {
  return catalogue ??= fetch('/shot/aircraft/index.json').then(async response => {
    if (!response.ok) throw Error('机型列表加载失败');
    const items: Aircraft[] = await response.json();
    if (!items.length) throw Error('机型列表为空');
    return items;
  }).catch(error => { catalogue = undefined; throw error; });
}

function AircraftGarage({ kind, id, nation, select }: {
  kind: AirKind; id: string; nation: string; select: (id: string, nation: string) => void;
}) {
  const [items, setItems] = useState<Aircraft[]>([]);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [loadout, setLoadout] = useState<AircraftLoadout>();
  useEffect(() => {
    let active = true;
    setFailed(false);
    loadCatalogue().then(data => { if (active) setItems(data); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [retry]);
  const aircraft = items.filter(item => item.kind === kind);
  const current = aircraft.find(item => item.id === id) ?? aircraft.find(item => item.id === defaults[kind]) ?? aircraft[0];
  const filter = nation === ALL_NATIONS || aircraft.some(item => item.nation === nation) ? nation : current?.nation ?? '';
  const choices = filter === ALL_NATIONS ? aircraft : aircraft.filter(item => item.nation === filter);
  const selected = current && choices.includes(current) ? current : choices[0];
  useEffect(() => {
    if (selected && (selected.id !== id || nation !== filter)) select(selected.id, filter);
  }, [selected, id, nation, filter, select]);
  if (failed) return <p className="shot-empty" role="alert">{uiText("机型列表加载失败。 ")}<button type="button" onClick={() => setRetry(n => n + 1)}>{uiText("重试")}</button></p>;
  if (!selected) return <p className="shot-empty" role="status">{uiText("正在加载机型…")}</p>;
  return <div className="air-layout">
    <section className="shot-panel" aria-label={uiText("机型选择")}>
      <NationPicker label={uiText("国家")} items={aircraft} value={filter} onChange={next => {
        const item = next === ALL_NATIONS || selected.nation === next ? selected : aircraft.find(a => a.nation === next);
        if (item) select(item.id, next);
      }} />
      <VehiclePicker key={kind + filter} aircraft groupByNation={filter === ALL_NATIONS} label={uiText('选择' + kinds[kind])}
        items={choices} value={selected.id} onChange={next => select(next, filter)} />
      <AircraftLoadoutPicker key={selected.id} aircraft={selected.id} onChange={setLoadout} />
      <dl className="air-facts">{filter === ALL_NATIONS && <div><dt>{uiText("国家")}</dt><dd>{uiText(selected.nation)}</dd></div>}<div><dt>{uiText("等级")}</dt><dd>{uiText(selected.rank)}</dd></div></dl>
    </section>
    <ModelCanvas item={selected} loadout={loadout} />
  </div>;
}

export function GaragePage({ Ground, header }: { Ground: ComponentType<{ switcher: ReactNode }>; header: ReactNode }) {
  const [state, setState] = useState(locationState);
  const remembered = useRef<Partial<Record<AirKind, string>>>({});
  if (state.kind !== 'ground' && state.id) remembered.current[state.kind] = state.id;
  useEffect(() => {
    const back = () => setState(locationState());
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  function change(kind: Kind, id: string, push: boolean, nation: string) {
    const url = new URL(location.href);
    if (kind === 'ground') { url.searchParams.delete('kind'); url.searchParams.delete('aircraft'); }
    else { url.searchParams.set('kind', kind); url.searchParams.set('aircraft', id); }
    if (kind === 'ground' || !nation) url.searchParams.delete('airNation');
    else url.searchParams.set('airNation', nation);
    if (push) history.pushState(null, '', url);
    else history.replaceState(null, '', url);
    setState({ kind, id, nation: kind === 'ground' ? '' : nation });
  }
  // The skin painter opens on the vehicle shown here.
  const paintHref = () => {
    const vehicle = state.kind === 'ground' ? new URLSearchParams(location.search).get('t') : state.id;
    const query = new URLSearchParams();
    if (state.kind !== 'ground') query.set('kind', state.kind);
    if (vehicle) query.set('v', vehicle);
    const search = query.toString();
    return '/models/paint/' + (search ? '?' + search : '');
  };
  const switcher = <div className="garage-switcher">
    <div className="shot-views air-kinds" role="group" aria-label={uiText("载具类型")}>
      {(Object.keys(kinds) as Kind[]).map(kind => <button key={kind} type="button" aria-pressed={state.kind === kind}
        onClick={() => { if (state.kind !== kind) change(kind, kind === 'ground' ? '' : remembered.current[kind] ?? defaults[kind], true, state.nation); }}>
        {uiText(kinds[kind])}</button>)}
    </div>
    <a className="garage-paint-link" href="/models/paint/" onClick={event => { event.currentTarget.href = paintHref(); }}>
      <Paintbrush size={15} aria-hidden="true" />{uiText("涂装制作")}</a>
  </div>;
  return <VehicleNamesProvider><style>{styles}</style>{state.kind === 'ground' ? <Ground switcher={switcher} /> :
    <div className="shot-page">{header}<main className="shot-main">
      <div className="shot-heading"><h1>{uiText("载具模型")}</h1>{switcher}</div>
      <AircraftGarage kind={state.kind} id={state.id} nation={state.nation} select={(id, nation) => change(state.kind, id, false, nation)} />
    </main></div>}</VehicleNamesProvider>;
}
