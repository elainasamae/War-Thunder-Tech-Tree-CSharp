import { chineseSite, siteLanguage, uiText } from '../shared/site-language';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { inspectionParts } from './inspectionParts';
import { inspectionScene, inspectionViews, type InspectionMode } from './inspectionScene';
import type { DamageModel } from './game';
import type { useGroundModelFiles } from './groundModelFiles';

type ViewMode = InspectionMode | 'exterior';
// Repeated part names are numbered with full-width brackets only where the text is Chinese or Japanese.
const wideNumber = chineseSite || siteLanguage === 'ja';
const modes: Record<ViewMode, string> = { exterior: '外观与模拟', armor: '装甲', interior: '内构' };
export function GroundViewModes({ value, onChange }: { value: ViewMode; onChange: (next: ViewMode) => void }) {
  return <div className="shot-views inspection-modes" role="group" aria-label={uiText("地面车辆查看模式")}>
    {(Object.keys(modes) as ViewMode[]).map(key => <button type="button" key={key} aria-pressed={key === value}
      onClick={() => onChange(key)}>{uiText(modes[key])}</button>)}
  </div>;
}

const protectionFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2, useGrouping: false });
function protectionText(value: ReturnType<typeof inspectionParts>[number]['kinetic'], nominal: boolean) {
  if (typeof value === 'number') return protectionFormat.format(value) + ' 毫米' + (nominal ? '（标称）' : '');
  if (value === 'varies') return '因内层模块而异';
  return value === 'geometry' ? '随模型形状变化' : '游戏未提供数据';
}

interface Props {
  mode: InspectionMode; picker: ReactNode; name: string; id: string;
  source: ReturnType<typeof useGroundModelFiles>;
  armorClasses?: DamageModel['classes'];
}
export function GroundInspection({ mode, picker, name, id, source, armorClasses }: Props) {
  const mesh = source.files?.mesh, doc = source.files?.doc;
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<ReturnType<typeof inspectionScene> | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [revealEra, setRevealEra] = useState(false);
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set());
  const details = useMemo(() => inspectionParts(id, mesh?.parts ?? [], doc, armorClasses), [id, mesh, doc, armorClasses]);
  useEffect(() => {
    if (!host.current || !mesh?.parts.length) return;
    setUnavailable(false);
    try { viewer.current = inspectionScene(host.current, id, mesh, setSelected); }
    catch { setUnavailable(true); }
    return () => { viewer.current?.dispose(); viewer.current = null; };
  }, [id, mesh]);
  useEffect(() => {
    setSelected(null);
    setRevealEra(false);
    setHidden(new Set());
  }, [mode, mesh]);
  const eraView = mode === 'armor' && revealEra;
  const part = selected === null ? undefined : mesh?.parts[selected];
  const active = selected !== null && part && !hidden.has(selected) &&
    (part.g === 'int') === (mode === 'interior') && (!eraView || details[selected].directEra) ? details[selected] : undefined;
  useEffect(() => {
    viewer.current?.show({ mode, selected: active ? selected : null, hidden, revealEra: eraView, details });
  }, [mode, active, selected, hidden, eraView, details]);
  const choices = useMemo(() => {
    const items = (mesh?.parts ?? []).flatMap((part, i) => {
      if ((part.g === 'int') !== (mode === 'interior') || hidden.has(i) || eraView && !details[i].directEra) return [];
      const { name, eraModel } = details[i];
      // Translate the part and the ERA model apart: no message covers the joined text.
      // "左侧{0}" / "右侧{0}" translate a side-prefixed part such as 右侧炮塔爆反模块.
      const partName = uiText(name);
      return [{ i, label: eraModel ? partName + ' · ' + uiText(eraModel) : partName }];
    });
    const totals = new Map<string, number>();
    const counts = new Map<string, number>();
    for (const { label } of items) totals.set(label, (totals.get(label) ?? 0) + 1);
    return items.map(({ i, label }) => {
      const number = (counts.get(label) ?? 0) + 1;
      counts.set(label, number);
      return { i, label: totals.get(label) === 1 ? label : label + (wideNumber ? '（' + number + '）' : ' (' + number + ')') };
    });
  }, [mesh, mode, details, hidden, eraView]);
  const failed = source.indexFailed || !!source.files && !mesh;
  const missing = source.indexed && !source.index.has(id);
  const message = failed ? '分件数据加载失败。' : missing ? '这辆车暂无可查看的游戏分件模型。' :
    !mesh ? '正在加载车辆分件…' : !choices.length && !hidden.size ? '这辆车没有对应的分件。' :
    unavailable ? '浏览器无法显示三维模型，可在部件列表中查看。' : '';
  return <div className="ground-inspection">
    <section className="shot-panel"><h2>{uiText("查看车辆")}</h2>{uiText(picker)}</section>
    <section className="shot-stage" aria-label={uiText(name + ' · ' + modes[mode])}>
      <div className="shot-toolbar"><div className="shot-views" role="group" aria-label={uiText("模型视角")}>
        {(Object.keys(inspectionViews) as (keyof typeof inspectionViews)[]).map(key =>
          <button type="button" key={key} disabled={!mesh || unavailable} onClick={() => viewer.current?.view(key)}>{uiText(inspectionViews[key])}</button>)}
      </div>
        {mode === 'armor' && details.some(item => item.directEra) && <button type="button" aria-pressed={eraView}
          disabled={unavailable} onClick={() => {
            if (!active?.directEra) setSelected(null);
            setRevealEra(!eraView);
          }}>{uiText("隐藏外罩")}</button>}
        {mode === 'armor' && hidden.size > 0 && <button type="button" onClick={() => {
          setSelected(null);
          setHidden(new Set());
          setRevealEra(false);
        }}>{uiText("恢复全部部件")}</button>}
      </div>
      <div className="shot-scene"><div className="air-canvas" ref={host} />
        {uiText(message && <div className="shot-scene-error" role="status"><div>{uiText(message)}
          {failed && <button type="button" onClick={source.retry}>{uiText("重试")}</button>}</div></div>)}
      </div>
      <div className="shot-hint">{uiText(eraView ? '外罩已隐藏，点击爆反模块查看资料。' : '点击部件查看资料，点击空白取消选择。')}{uiText("左键拖动旋转，右键拖动平移，滚轮或双指缩放。")}</div>
    </section>
    <section className="shot-panel inspection-details">
      <h2>{uiText("部件资料")}</h2>
      {choices.length > 0 && <label className="shot-field"><span>{uiText(mode === 'interior' ? '内部部件' : eraView ? '爆反部件' : '装甲与外部附件')}</span>
        <select value={active ? String(selected) : ''} onChange={event => setSelected(event.target.value === '' ? null : Number(event.target.value))}>
          <option value="">{uiText("选择部件")}</option>
          {choices.map(({ i, label }) => <option key={i} value={i}>{label}</option>)}
        </select></label>}
      <div aria-live="polite">{active && <>
        <h3>{uiText(active.name)}</h3>
        {mode === 'armor' && <dl className="air-facts">
          {active.era ? <div><dt>{uiText("爆反型号")}</dt><dd>{uiText(active.eraModel ?? '游戏未提供名称')}</dd></div> : <>
            <div><dt>{uiText("游戏材质")}</dt><dd>{uiText(active.material ?? '未提供名称')}</dd></div>
            <div><dt>{uiText("标称厚度")}</dt><dd>{uiText(active.thickness)}</dd></div>
          </>}
          {uiText((active.era || active.hasArmor) && <>
            <div><dt>{uiText("游戏内动能等效")}</dt><dd>{uiText(protectionText(active.kinetic, !active.era))}</dd></div>
            <div><dt>{uiText("游戏内聚能等效")}</dt><dd>{uiText(protectionText(active.cumulative, !active.era))}</dd></div>
          </>)}
        </dl>}
        {mode === 'armor' && selected !== null && !unavailable && <button className="inspection-hide-part" type="button" onClick={() => {
          setHidden(previous => new Set([...previous, selected]));
          setSelected(null);
        }}>{uiText("隐藏此部件")}</button>}
      </>}</div>
      {mode === 'armor' && mesh && !doc && <p role="status">{uiText("材质资料未载入。 ")}<button type="button" onClick={source.retry}>{uiText("重试")}</button></p>}
    </section>
  </div>;
}
