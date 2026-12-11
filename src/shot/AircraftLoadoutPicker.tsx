import { uiText } from '../shared/site-language';
import { useEffect, useState } from 'react';

export type MountedVisual = [file: string, matrix: number[]];
interface Appearance { parts: number[]; nodes?: string[]; hiddenNodes?: string[] }
interface Mount { tier: number; options: (Appearance & { name: string })[] }
type Selection = Record<number, number>;
interface Preset extends Appearance { id: string; name: string; selection?: Selection; fixed?: Appearance }
interface Catalogue { visuals: MountedVisual[]; presets: Preset[]; mounts?: Mount[] }
export interface AircraftLoadout { aircraft: string; preset: string; visuals: MountedVisual[]; nodes: string[]; hiddenNodes: string[] }
const CUSTOM = '@custom';

function compose(aircraft: string, preset: string, data: Catalogue, groups: Appearance[]): AircraftLoadout {
  return {
    aircraft, preset,
    visuals: [...new Set(groups.flatMap(group => group.parts))].map(i => data.visuals[i]),
    nodes: [...new Set(groups.flatMap(group => group.nodes ?? []))],
    hiddenNodes: [...new Set(groups.flatMap(group => group.hiddenNodes ?? []))],
  };
}

function MountEditor({ mounts, selection, onChange, onClear, canClear }: {
  mounts: Mount[]; selection: Selection; onChange: (selection: Selection) => void; onClear: () => void; canClear: boolean;
}) {
  const [tier, setTier] = useState(mounts[0].tier);
  const [search, setSearch] = useState('');
  const active = mounts.find(mount => mount.tier === tier) ?? mounts[0];
  const query = search.trim().normalize('NFKC').toLowerCase();
  const options = active.options.map((option, index) => ({ option, index }))
    .filter(({ option }) => option.name.normalize('NFKC').toLowerCase().includes(query));
  function remove() {
    const next = { ...selection };
    delete next[active.tier];
    onChange(next);
  }
  return <section className="air-mounts" aria-label={uiText("自定义挂载编辑器")}>
    <div className="air-mount-heading"><strong>{uiText("选择挂点")}</strong>
      <button type="button" disabled={!canClear} onClick={onClear}>{uiText("清空挂载")}</button>
    </div>
    <div className="air-mount-grid" role="group" aria-label={uiText("挂点分布")}>
      {mounts.map(mount => {
        const name = mount.options[selection[mount.tier]]?.name ?? '空挂点';
        return <button type="button" key={mount.tier} aria-pressed={active.tier === mount.tier}
          title={uiText(name)} onClick={() => {
            setSearch('');
            if (mount.tier === active.tier && selection[mount.tier] !== undefined) remove();
            else setTier(mount.tier);
          }}><b>{uiText("挂点 ")}{mount.tier + 1}</b><span>{uiText(name)}</span></button>;
      })}
    </div>
    <label className="shot-field"><span>{uiText("挂点 ")}{active.tier + 1}{uiText(" · 可选挂载")}</span>
      <input type="search" aria-label={uiText("搜索自定义挂载")} placeholder={uiText("搜索挂载名称")} value={search}
        onChange={event => setSearch(event.target.value)} />
    </label>
    <div className="air-mount-options" role="group" aria-label={uiText('挂点 ' + (active.tier + 1) + ' 可选挂载')}>
      {!query && <button type="button" aria-pressed={selection[active.tier] === undefined} onClick={remove}>{uiText("空挂点")}</button>}
      {options.map(({ option, index }) => <button type="button" key={index} aria-pressed={selection[active.tier] === index}
        onClick={() => onChange({ ...selection, [active.tier]: index })}>
        {uiText(option.name)}{uiText(!option.parts.length && !option.nodes?.length && !option.hiddenNodes?.length && '（无独立外观）')}
      </button>)}
      {uiText(!options.length && query && <p className="shot-muted" role="status">{uiText("没有匹配的挂载")}</p>)}
    </div>
  </section>;
}

export function AircraftLoadoutPicker({ aircraft, onChange }: {
  aircraft: string;
  onChange: (loadout: AircraftLoadout) => void;
}) {
  const [catalogue, setCatalogue] = useState<Catalogue>();
  const [selected, setSelected] = useState('');
  const [base, setBase] = useState<Preset>();
  const [selection, setSelection] = useState<Selection>({});
  const [editing, setEditing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    async function load() {
      const response = await fetch('/shot/aircraft/loadouts/' + encodeURIComponent(aircraft) + '.json', { signal: controller.signal });
      if (!response.ok) throw Error('Mount catalogue unavailable');
      const data: Catalogue = await response.json();
      controller.signal.throwIfAborted();
      const stock = data.presets.find(p => p.id === aircraft + '_default');
      setSelected(stock?.id ?? '');
      setBase(stock);
      setSelection(stock?.selection ?? {});
      setCatalogue(data);
      onChange(compose(aircraft, stock?.id ?? '', data, stock ? [stock] : []));
    }
    load().catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [aircraft, retry, onChange]);

  if (failed) return <p className="shot-muted" role="status">{uiText("挂载列表加载失败。 ")}<button type="button" onClick={() => setRetry(n => n + 1)}>{uiText("重试")}</button></p>;
  const mounts = catalogue?.mounts ?? [];
  if (catalogue && !catalogue.presets.length && !mounts.length) return <p className="shot-muted">{uiText("这架机型暂无可预览的外挂。")}</p>;
  function applyCustom(next: Selection) {
    if (!catalogue) return;
    const groups: Appearance[] = base?.fixed ? [base.fixed] : [];
    for (const mount of mounts) {
      const chosen = mount.options[next[mount.tier]];
      if (chosen) groups.push(chosen);
    }
    setSelection(next);
    setSelected(CUSTOM);
    onChange(compose(aircraft, CUSTOM, catalogue, groups));
  }
  function applyPreset(id: string) {
    if (!catalogue) return;
    if (id === CUSTOM) { setEditing(true); return; }
    const preset = catalogue.presets.find(p => p.id === id);
    setSelected(id);
    setBase(preset);
    setSelection(preset?.selection ?? {});
    onChange(compose(aircraft, id, catalogue, preset ? [preset] : []));
  }
  return <>{mounts.length > 0 && <div className="shot-views air-loadout-modes" role="group" aria-label={uiText("挂载查看方式")}>
    <button type="button" aria-pressed={!editing} onClick={() => setEditing(false)}>{uiText("预设挂载")}</button>
    <button type="button" aria-pressed={editing} onClick={() => setEditing(true)}>{uiText("自定义挂载")}</button>
  </div>}
  {!editing && <label className="shot-field air-loadout"><span>{uiText("挂载预设")}</span>
    <select aria-label={uiText("挂载预设")} value={selected} disabled={!catalogue} onChange={event => applyPreset(event.target.value)}>
      <option value="">{uiText(catalogue ? '无外挂' : '正在加载挂载…')}</option>
      {mounts.length > 0 && <option value={CUSTOM}>{uiText("自定义挂载")}</option>}
      {catalogue?.presets.map(p => <option key={p.id} value={p.id}>{uiText(p.name)}</option>)}
    </select>
  </label>}
    {editing && mounts.length > 0 && <MountEditor mounts={mounts} selection={selection} onChange={applyCustom}
      canClear={Object.keys(selection).length > 0 || !!base?.fixed?.parts.length || !!base?.fixed?.nodes?.length || !!base?.fixed?.hiddenNodes?.length}
      onClear={() => applyPreset('')} />}
  </>;
}
