import { StrictMode, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { Brush, Download, Droplet, Eraser, FolderOpen, ImagePlus, Move3D, PaintBucket, Pipette, Redo2, Stamp, Trash2, Undo2 } from 'lucide-react';
import { uiText } from '../shared/site-language';
import { SiteHeader } from '../shared/SiteHeader';
import { renderSite } from '../shared/render-site';
import { useVehicleNames, VehicleNamesProvider } from '../shared/vehicle-display-names';
import { ALL_NATIONS, NationPicker, VehiclePicker, type PickerItem } from '../shot/VehiclePicker';
import exteriorIndex from '../../Data/shot/exterior/index.json';
import { PaintModel, PaintScene, type Tool } from './scene';
import { colourHex, parseColour } from './painter';
import { imageDecal, shapeDecal, textDecal, type Decal, type DecalShape } from './decals';
import { applySkin, exportSkin, readSkin, type SkinInfo } from './export';
import '../shot/styles.css';
import './style.css';

type Kind = 'ground' | 'aviation' | 'helicopter';
interface Item extends PickerItem { file: string; kind: Kind }

const kinds: Record<Kind, string> = { ground: '地面车辆', aviation: '飞机', helicopter: '直升机' };
const groundModels: Readonly<Record<string, string>> = exteriorIndex;
const defaults: Record<Kind, string> = { ground: 'germ_leopard_2a4', aviation: 'f_16c_block_50', helicopter: 'ah_64d' };

const swatches = [
  ['#4b5320', '橄榄绿'], ['#2f3b23', '深绿'], ['#6b7a46', '浅绿'], ['#c2a878', '沙黄'], ['#8a6a43', '土黄'], ['#5a4632', '棕色'],
  ['#1c1c1c', '黑色'], ['#e8e8e4', '白色'], ['#6b6f72', '灰色'], ['#5a6b78', '海军灰'], ['#a8281e', '红色'], ['#d9b21c', '黄色'], ['#2c4a7a', '蓝色'],
] as const;

const tools: { id: Tool; label: string; key: string; icon: ReactNode }[] = [
  { id: 'view', label: '旋转视角', key: 'V', icon: <Move3D size={17} /> },
  { id: 'brush', label: '画笔', key: 'B', icon: <Brush size={17} /> },
  { id: 'eraser', label: '橡皮擦', key: 'E', icon: <Eraser size={17} /> },
  { id: 'fill', label: '油漆桶', key: 'G', icon: <PaintBucket size={17} /> },
  { id: 'decal', label: '贴花', key: 'D', icon: <Stamp size={17} /> },
  { id: 'picker', label: '吸管', key: 'I', icon: <Pipette size={17} /> },
];

const shapes: { id: DecalShape; label: string }[] = [
  { id: 'text', label: '文字或编号' }, { id: 'star', label: '五角星' }, { id: 'roundel', label: '圆形机徽' },
  { id: 'cross', label: '十字徽' }, { id: 'triangle', label: '三角' }, { id: 'stripes', label: '条纹' }, { id: 'image', label: '上传图片' },
];

const toolHints: Record<Tool, string> = {
  view: '左键拖动旋转，右键拖动平移，滚轮或双指缩放。',
  brush: '在模型上按住左键涂画。右键拖动旋转，滚轮缩放；触屏用双指旋转和缩放。',
  eraser: '在模型上按住左键擦掉涂装。右键拖动旋转，滚轮缩放。',
  fill: '点击模型的一个部件，把整块涂满当前颜色。',
  decal: '点击模型放置贴花，贴花会正对视角铺在表面上。',
  picker: '点击模型取色：画过的地方取涂装颜色，没画过的地方取屏幕上的颜色。',
};

function locationState() {
  const query = new URLSearchParams(location.search);
  const kind = query.get('kind');
  return { kind: (kind === 'aviation' || kind === 'helicopter' ? kind : 'ground') as Kind, id: query.get('v') ?? '' };
}

let catalogue: Promise<Item[]> | undefined;
function loadCatalogue() {
  catalogue ??= Promise.all([
    fetch('/shot/targets.json').then(response => { if (!response.ok) throw Error('车辆列表加载失败'); return response.json(); }),
    fetch('/shot/aircraft/index.json').then(response => { if (!response.ok) throw Error('机型列表加载失败'); return response.json(); }),
  ]).then(([targets, aircraft]: [{ targets: { id: string; name: string; type?: string }[] }, { id: string; name: string; nation: string; kind: Kind; file: string }[]]) => [
    ...targets.targets.filter(item => groundModels[item.id]).map(item => ({ id: item.id, name: item.name, type: item.type, kind: 'ground' as const, file: groundModels[item.id] })),
    ...aircraft.filter(item => item.kind === 'aviation' || item.kind === 'helicopter').map(item => ({ id: item.id, name: item.name, nation: item.nation, kind: item.kind, file: item.file })),
  ]).catch(error => { catalogue = undefined; throw error; });
  return catalogue;
}

let camouflages: Promise<Record<string, string>> | undefined;
function loadCamouflages() {
  camouflages ??= fetch('/shot/paint/catalogue.json').then(async response => {
    if (!response.ok) throw Error('迷彩列表加载失败');
    return ((await response.json()) as { tiles: Record<string, string> }).tiles;
  }).catch(error => { camouflages = undefined; throw error; });
  return camouflages;
}

function camouflageLabel(name: string) {
  return name.replace(/_camo_|_camo$|^camo_/g, ' ').replace(/_/g, ' ').trim();
}

function download(blob: Blob | string, name: string) {
  const link = document.createElement('a');
  const url = typeof blob === 'string' ? blob : URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  if (typeof blob !== 'string') setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function Range({ label, value, min, max, step = 1, unit, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (value: number) => void;
}) {
  return <label className="shot-field paint-range">
    <span>{uiText(label)} <b>{value}{unit}</b></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={event => onChange(Number(event.target.value))} />
  </label>;
}

function Painter() {
  const names = useVehicleNames();
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<PaintScene | null>(null);
  const [state, setState] = useState(locationState);
  const [items, setItems] = useState<Item[]>([]);
  const [listError, setListError] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed' | 'no-webgl'>('loading');
  const [retry, setRetry] = useState(0);
  const [tool, setTool] = useState<Tool>('brush');
  const [colour, setColour] = useState('#4b5320');
  const [second, setSecond] = useState('#e8e8e4');
  const [radius, setRadius] = useState(25);
  const [opacity, setOpacity] = useState(100);
  const [hardness, setHardness] = useState(60);
  const [maskOnly, setMaskOnly] = useState(true);
  const [hasMask, setHasMask] = useState(false);
  const [camoNames, setCamoNames] = useState<Record<string, string>>({});
  const [camo, setCamo] = useState<string | null>('');
  const [shape, setShape] = useState<DecalShape>('text');
  const [text, setText] = useState('101');
  const [outline, setOutline] = useState(true);
  const [upload, setUpload] = useState<Decal>();
  const [decalSize, setDecalSize] = useState(60);
  const [decalAngle, setDecalAngle] = useState(0);
  const [undoState, setHistory] = useState({ undo: false, redo: false });
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [nation, setNation] = useState(ALL_NATIONS);
  const unsaved = useRef(false);
  const pendingSkin = useRef<Awaited<ReturnType<typeof readSkin>>>(undefined);
  const imageInput = useRef<HTMLInputElement>(null);
  const skinInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try { scene.current = new PaintScene(host.current!); }
    catch { setStatus('no-webgl'); }
    return () => { scene.current?.dispose(); scene.current = null; };
  }, []);

  useEffect(() => {
    loadCatalogue().then(setItems).catch(error => setListError(error.message));
    loadCamouflages().then(setCamoNames).catch(() => setCamoNames({}));
    const warn = (event: BeforeUnloadEvent) => { if (unsaved.current) event.preventDefault(); };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, []);

  const list = useMemo(() => items.filter(item => item.kind === state.kind), [items, state.kind]);
  const current = list.find(item => item.id === state.id) ?? list.find(item => item.id === defaults[state.kind]) ?? list[0];
  const vehicleName = current ? names.label(current.id, current.name) : '';

  const refreshHistory = useCallback(() => {
    const painter = scene.current?.model?.painter;
    setHistory({ undo: !!painter?.canUndo, redo: !!painter?.canRedo });
  }, []);

  // Load the chosen vehicle.
  useEffect(() => {
    const view = scene.current;
    if (!view || !current) return;
    const controller = new AbortController();
    setStatus('loading');
    setMessage('');
    view.setModel(undefined);
    const base = current.kind === 'ground' ? '/shot/exterior/' : '/shot/aircraft/';
    PaintModel.load(base + current.file, controller.signal).then(async model => {
      if (controller.signal.aborted) { model.dispose(); return; }
      view.setModel(model);
      model.painter.maskOnly = maskOnly;
      setHasMask(model.painter.hasMask);
      setCamo('');
      unsaved.current = false;
      const skin = pendingSkin.current;
      pendingSkin.current = undefined;
      if (skin) {
        const applied = await applySkin(model, skin);
        if (skin.manifest.camouflage !== '') setCamo(skin.manifest.camouflage);
        setMessage(applied ? uiText(`已打开涂装包，载入 ${applied} 个图层。`) : uiText('涂装包里没有和这个模型对应的图层。'));
        view.request();
      }
      refreshHistory();
      setStatus('ready');
    }).catch(error => {
      if (!controller.signal.aborted) { console.warn('Paint model unavailable', current.id, error); setStatus('failed'); }
    });
    return () => controller.abort();
    // maskOnly is applied to each new model as it loads; changing it later is handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, retry, refreshHistory]);

  // Camouflage under the paint.
  useEffect(() => {
    const model = scene.current?.model;
    if (!model?.hasCamouflage || status !== 'ready') return;
    if (camo === null || camo === '') { model.setCamouflage(camo === null ? null : undefined); scene.current!.request(); return; }
    const file = camoNames[camo];
    if (!file || !/^[a-z0-9_-]+\.webp$/.test(file)) return;
    let active = true;
    new THREE.TextureLoader().loadAsync('/shot/paint/' + file).then(texture => {
      if (!active || scene.current?.model !== model) { texture.dispose(); return; }
      texture.flipY = false;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.needsUpdate = true;
      model.setCamouflage(texture);
      scene.current!.request();
    }).catch(() => setMessage(uiText('这个迷彩加载失败。')));
    return () => { active = false; };
  }, [camo, camoNames, status]);

  const decal = useMemo<Decal | undefined>(() => {
    if (tool !== 'decal') return undefined;
    if (shape === 'image') return upload;
    if (shape === 'text') return textDecal(text, colour, outline ? second : undefined);
    return shapeDecal(shape, colour, second);
  }, [tool, shape, upload, text, colour, second, outline]);

  // Hand the tool settings to the 3D view.
  useEffect(() => {
    const view = scene.current;
    if (!view) return;
    view.settings = {
      tool, colour: parseColour(colour), radius: radius / 100, opacity: opacity / 100, hardness: hardness / 100,
      decal, decalSize: decalSize / 100, decalAngle,
    };
    view.applyTool();
    view.onPaint = event => {
      if (event.type === 'pick' && event.colour) { setColour(colourHex(event.colour)); setTool('brush'); }
      if (event.type === 'stroke') unsaved.current = true;
      refreshHistory();
    };
  }, [tool, colour, radius, opacity, hardness, decal, decalSize, decalAngle, refreshHistory]);

  useEffect(() => {
    const painter = scene.current?.model?.painter;
    if (painter) painter.maskOnly = maskOnly;
  }, [maskOnly, status]);

  const undo = useCallback(() => { scene.current?.model?.painter.undo(); scene.current?.request(); refreshHistory(); }, [refreshHistory]);
  const redo = useCallback(() => { scene.current?.model?.painter.redo(); scene.current?.request(); refreshHistory(); }, [refreshHistory]);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
      if ((event.ctrlKey || event.metaKey) && key === 'y') { event.preventDefault(); redo(); return; }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const match = tools.find(item => item.key.toLowerCase() === key);
      if (match) setTool(match.id);
      else if (key === '[') setRadius(value => Math.max(2, Math.round(value / 1.25)));
      else if (key === ']') setRadius(value => Math.min(200, Math.round(value * 1.25)));
    };
    addEventListener('keydown', keys);
    return () => removeEventListener('keydown', keys);
  }, [undo, redo]);

  function select(kind: Kind, id: string) {
    if (unsaved.current && !confirm(uiText('换载具会丢掉还没导出的涂装，继续吗？'))) return false;
    const url = new URL(location.href);
    if (kind === 'ground') url.searchParams.delete('kind'); else url.searchParams.set('kind', kind);
    url.searchParams.set('v', id);
    history.replaceState(history.state, '', url);
    setState({ kind, id });
    return true;
  }

  function fillAll(erase: boolean) {
    const model = scene.current?.model;
    if (!model) return;
    if (erase && !confirm(uiText('清空这辆载具上画的全部涂装吗？可以用撤销恢复。'))) return;
    model.painter.fillAll(erase ? undefined : parseColour(colour), erase ? 1 : opacity / 100);
    if (model.painter.commit()) unsaved.current = true;
    scene.current!.request();
    refreshHistory();
  }

  async function exportPackage() {
    const view = scene.current, model = view?.model;
    if (!view || !model || !current) return;
    setBusy(uiText('正在生成涂装包…'));
    try {
      const info: SkinInfo = { vehicle: current.id, kind: current.kind, name: vehicleName, camouflage: camo };
      const blob = await exportSkin(model, info, view.snapshot(), value => setBusy(uiText(`正在生成涂装包… ${Math.round(value * 100)}%`)));
      download(blob, `${current.id}-wtwiki-skin.zip`);
      unsaved.current = false;
      setMessage(uiText('涂装包已下载。'));
    } catch (error) {
      console.error(error);
      setMessage(uiText('涂装包生成失败。'));
    } finally {
      setBusy('');
    }
  }

  async function openPackage(file: File) {
    try {
      const skin = await readSkin(file);
      const { vehicle, kind } = skin.manifest;
      const model = scene.current?.model;
      if (current && vehicle === current.id && kind === current.kind && model) {
        const applied = await applySkin(model, skin);
        if (skin.manifest.camouflage !== '') setCamo(skin.manifest.camouflage);
        setMessage(applied ? uiText(`已打开涂装包，载入 ${applied} 个图层。`) : uiText('涂装包里没有和这个模型对应的图层。'));
        scene.current!.request();
        refreshHistory();
        return;
      }
      if (!items.some(item => item.id === vehicle && item.kind === kind)) { setMessage(uiText('网站上没有这个涂装包对应的载具。')); return; }
      pendingSkin.current = skin;
      if (!select(kind, vehicle)) pendingSkin.current = undefined;
    } catch (error) {
      setMessage(error instanceof Error ? uiText(error.message) : uiText('涂装包打开失败。'));
    }
  }

  const camoOptions = useMemo(() => Object.keys(camoNames).sort(), [camoNames]);
  const ready = status === 'ready';
  const painting = tool === 'brush' || tool === 'eraser';

  return <div className="shot-page paint-page">
    <SiteHeader current="/models/" />
    <main className="shot-main paint-main">
      <div className="shot-heading">
        <span className="shot-eyebrow">SKIN PAINTER</span>
        <h1>{uiText('涂装制作')}</h1>
        <p>{uiText('选一辆载具，直接在三维模型上画涂装、刷底色、贴编号和徽标，做好后下载涂装包。')} <a href="/models/">{uiText('返回载具模型')}</a></p>
      </div>
      <div className="paint-layout">
        <aside className="shot-panel paint-panel" aria-label={uiText('涂装工具')}>
          <div className="paint-kinds" role="group" aria-label={uiText('载具类型')}>
            {(Object.keys(kinds) as Kind[]).map(kind => <button key={kind} type="button" aria-pressed={state.kind === kind}
              onClick={() => { if (kind !== state.kind) select(kind, defaults[kind]); }}>{uiText(kinds[kind])}</button>)}
          </div>
          {listError ? <p role="alert" className="paint-message">{uiText(listError)}</p> : <>
            {state.kind !== 'ground' && <NationPicker label="国家" items={list} value={nation} onChange={next => {
              setNation(next);
              const first = list.find(item => item.nation === next);
              if (next !== ALL_NATIONS && first && current?.nation !== next) select(state.kind, first.id);
            }} />}
            <VehiclePicker key={state.kind + nation} label={state.kind === 'ground' ? '车辆' : '机型'} aircraft={state.kind !== 'ground'}
              items={nation === ALL_NATIONS || state.kind === 'ground' ? list : list.filter(item => item.nation === nation)}
              groupByNation={nation === ALL_NATIONS || state.kind === 'ground'} value={current?.id}
              onChange={id => select(state.kind, id)} />
          </>}

          <div className="paint-tools" role="toolbar" aria-label={uiText('工具')}>
            {tools.map(item => <button key={item.id} type="button" aria-pressed={tool === item.id} title={`${uiText(item.label)} (${item.key})`}
              onClick={() => setTool(item.id)}>{item.icon}<span>{uiText(item.label)}</span></button>)}
          </div>

          <div className="shot-field">
            <span>{uiText('颜色')}</span>
            <div className="paint-colours">
              <input type="color" aria-label={uiText('主颜色')} value={colour} onChange={event => setColour(event.target.value)} />
              <div className="paint-swatches">
                {swatches.map(([value, label]) => <button key={value} type="button" title={uiText(label)} aria-label={uiText(label)}
                  aria-pressed={colour === value} style={{ background: value }} onClick={() => setColour(value)} />)}
              </div>
            </div>
          </div>

          {painting && <>
            <Range label="笔刷大小" value={radius} min={2} max={200} unit=" cm" onChange={setRadius} />
            <Range label="硬度" value={hardness} min={0} max={100} unit="%" onChange={setHardness} />
          </>}
          {tool !== 'view' && tool !== 'picker' && <Range label="不透明度" value={opacity} min={5} max={100} unit="%" onChange={setOpacity} />}

          {tool === 'decal' && <div className="paint-decal">
            <label className="shot-field"><span>{uiText('贴花')}</span>
              <select value={shape} onChange={event => setShape(event.target.value as DecalShape)}>
                {shapes.map(item => <option key={item.id} value={item.id}>{uiText(item.label)}</option>)}
              </select>
            </label>
            {shape === 'text' && <>
              <label className="shot-field"><span>{uiText('文字')}</span>
                <input value={text} maxLength={24} onChange={event => setText(event.target.value)} />
              </label>
              <label className="paint-check"><input type="checkbox" checked={outline} onChange={event => setOutline(event.target.checked)} />{uiText('加描边')}</label>
            </>}
            {(shape === 'roundel' || shape === 'cross' || shape === 'stripes' || (shape === 'text' && outline)) &&
              <label className="shot-field paint-second"><span>{uiText('第二颜色')}</span>
                <input type="color" value={second} onChange={event => setSecond(event.target.value)} />
              </label>}
            {shape === 'image' && <>
              <button type="button" onClick={() => imageInput.current?.click()}><ImagePlus size={16} />{uiText(upload ? '换一张图片' : '选择图片')}</button>
              <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) imageDecal(file).then(setUpload).catch(() => setMessage(uiText('这张图片读不出来。')));
              }} />
            </>}
            {decal && <img className="paint-decal-preview" src={decal.canvas.toDataURL()} alt="" />}
            <Range label="贴花宽度" value={decalSize} min={5} max={400} unit=" cm" onChange={setDecalSize} />
            <Range label="旋转" value={decalAngle} min={-180} max={180} unit="°" onChange={setDecalAngle} />
          </div>}

          {hasMask && <label className="paint-check" title={uiText('只涂车体漆面，不涂履带、玻璃、轮胎等部件')}>
            <input type="checkbox" checked={maskOnly} onChange={event => setMaskOnly(event.target.checked)} />{uiText('只画在漆面上')}
          </label>}
          {scene.current?.model?.hasCamouflage && <label className="shot-field"><span>{uiText('底层迷彩')}</span>
            <select value={camo === null ? 'none' : camo} onChange={event => setCamo(event.target.value === 'none' ? null : event.target.value)}>
              <option value="">{uiText('游戏默认迷彩')}</option>
              <option value="none">{uiText('不用迷彩（底漆色）')}</option>
              {camoOptions.map(name => <option key={name} value={name}>{camouflageLabel(name)}</option>)}
            </select>
          </label>}

          <div className="paint-actions">
            <button type="button" disabled={!undoState.undo} onClick={undo} title="Ctrl+Z"><Undo2 size={16} />{uiText('撤销')}</button>
            <button type="button" disabled={!undoState.redo} onClick={redo} title="Ctrl+Y"><Redo2 size={16} />{uiText('重做')}</button>
            <button type="button" disabled={!ready} onClick={() => fillAll(false)}><Droplet size={16} />{uiText('整车填色')}</button>
            <button type="button" disabled={!ready} onClick={() => fillAll(true)}><Trash2 size={16} />{uiText('清空')}</button>
          </div>
          <div className="paint-actions paint-files">
            <button type="button" className="paint-primary" disabled={!ready || !!busy} onClick={exportPackage}><Download size={16} />{uiText('下载涂装包')}</button>
            <button type="button" disabled={!ready} onClick={() => { const url = scene.current?.snapshot(); if (url && current) download(url, `${current.id}-wtwiki-skin.png`); }}>
              <ImagePlus size={16} />{uiText('保存截图')}</button>
            <button type="button" disabled={!items.length || !!busy} onClick={() => skinInput.current?.click()}><FolderOpen size={16} />{uiText('打开涂装包')}</button>
            <input ref={skinInput} type="file" accept=".zip,application/zip" hidden onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void openPackage(file);
            }} />
          </div>
          {(busy || message) && <p className="paint-message" role="status">{busy || message}</p>}
        </aside>

        <section className="shot-stage paint-stage" aria-label={uiText(vehicleName + ' 涂装')}>
          <div className="shot-toolbar">
            <div className="shot-views" role="group" aria-label={uiText('模型视角')}>
              {([['oblique', '斜侧'], ['front', '正面'], ['side', '左侧'], ['other', '右侧'], ['rear', '后方'], ['top', '俯视']] as const).map(([key, label]) =>
                <button key={key} type="button" onClick={() => scene.current?.view(key)}>{uiText(label)}</button>)}
            </div>
          </div>
          <div ref={host} className="paint-host" data-status={status} data-vehicle={current?.id} />
          {status === 'loading' && <div className="paint-overlay" role="status">{uiText('正在加载模型…')}</div>}
          {status === 'failed' && <div className="paint-overlay" role="alert">{uiText('模型加载失败。')}
            <button type="button" onClick={() => setRetry(value => value + 1)}>{uiText('重试')}</button></div>}
          {status === 'no-webgl' && <div className="paint-overlay" role="alert">{uiText('浏览器不支持 WebGL，无法显示三维模型。')}</div>}
          <div className="shot-hint">{uiText(toolHints[tool])}</div>
        </section>
      </div>
      <section className="paint-notes">
        <h2>{uiText('涂装包里有什么')}</h2>
        <p>{uiText('涂装包是一个 ZIP 文件：每张贴图一份透明的涂装层 PNG 和一份合成好的整张贴图 PNG，外加一张截图和工程信息。之后可以用「打开涂装包」继续编辑。')}</p>
        <p>{uiText('网站上的模型和贴图是从游戏文件转换来的，贴图已重新编号，所以导出的文件不能直接放进游戏的 UserSkins 文件夹使用。')}</p>
      </section>
    </main>
  </div>;
}

renderSite(<StrictMode><VehicleNamesProvider><Painter /></VehicleNamesProvider></StrictMode>);
