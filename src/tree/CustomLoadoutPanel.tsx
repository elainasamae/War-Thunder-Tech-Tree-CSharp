import { uiText } from '../shared/site-language';
import { isValidElement, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, RotateCcw, Save, Search, X } from 'lucide-react';
import { loadCustomLoadout } from './customLoadoutData';
import { previewCustomLoadoutSelection, validateCustomLoadout } from './customLoadout';
import { customLoadoutBattleZone } from './customLoadoutBattleZone';
import { customLoadoutBase } from './customLoadoutBase';
import { customLoadoutDetail } from './customLoadoutDetails';
import { labels } from './detailNames';
import { chineseWeapon } from './displayNames';
import { formatLoadoutParameter, visibleLoadoutParameters } from './loadoutParameterDisplay';
import { releaseMachBySlot, releaseSpeedDetails } from './releaseLimits';
import { loadoutName } from './loadoutNames';
import { useTouchDetails } from '../shared/touchDetails';
import type { Json, JsonObject } from './types';
import type { CustomLoadoutData, CustomLoadoutOption, CustomLoadoutReference, CustomLoadoutSelection, CustomLoadoutSlot } from './customLoadoutTypes';
import './customLoadout.css';

const kg = (value: number | null | undefined) => value == null ? '—' : `${value.toLocaleString('zh-CN', { maximumFractionDigits: 1 })} kg`;
const optionName = (option: CustomLoadoutOption | undefined, chinese: boolean) => option ? (chinese ? chineseWeapon(option.name_zh || option.name) : option.name) : '不挂载';
const damageNumber = (value: number) => value.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
const baseStatusText = { sufficient: '预计可摧毁', insufficient: '伤害不足', unknown: '待确认' } as const;
type Proposal = ReturnType<typeof previewCustomLoadoutSelection>;
type SavedLoadout = { name: string; selection: CustomLoadoutSelection; commit: string };
type StoreDetails = { slot: CustomLoadoutSlot; option: CustomLoadoutOption; anchor: HTMLButtonElement };

const detailText = (value: Json | undefined): string => {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? '有' : '无';
  if (Array.isArray(value)) return value.map(detailText).join(' / ');
  if (typeof value === 'object') return Object.entries(value).filter(([key]) => key !== 'unit')
    .map(([key, entry]) => `${labels[key] || key}: ${detailText(entry)}`).join(' · ');
  return String(value);
};

function LoadoutDetails({ active, detail, chinese, fixed, onClose }: {
  active: StoreDetails; detail: JsonObject | null; chinese: boolean; fixed: boolean; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    close.current?.focus();
    return () => {
      element?.close();
      if (active.anchor.isConnected) active.anchor.focus({ preventScroll: true });
    };
  }, [active.anchor]);
  const option = active.option;
  const parameters = visibleLoadoutParameters(Array.isArray(detail?.parameters) ? detail.parameters.filter((entry): entry is JsonObject =>
    entry !== null && typeof entry === 'object' && !Array.isArray(entry)) : []);
  const source = detail?.game_parameter_source;
  const projectile = source && typeof source === 'object' && !Array.isArray(source) ? source : null;
  const rows: [string, string][] = [
    [fixed ? '挂载方案' : '当前挂点', fixed ? optionName(option, chinese) : String(active.slot.tier + 1)],
    ['挂载重量', option.weight_complete ? kg(option.mass_kg) : '待确认'],
    ...(option.battle_zone_complete && typeof option.battle_zone_damage === 'number'
      ? [['战区伤害', `${option.battle_zone_estimated ? '≈' : ''}${damageNumber(option.battle_zone_damage)}`] as [string, string]] : []),
    ...(detail ? [['投放极速', releaseMachBySlot(detail)[active.slot.tier + 1] != null
      ? releaseSpeedDetails(detail, active.slot.tier + 1) : '—'] as [string, string]] : []),
  ];
  return <dialog ref={dialog} className="custom-loadout-details" aria-label={uiText("挂载详情")}
    onCancel={(event) => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onClick={(event) => { event.stopPropagation(); if (event.target === event.currentTarget) onClose(); }}>
    <header><StoreIcon option={option} /><h3>{uiText(detail ? loadoutName(detail, chinese) : optionName(option, chinese))}</h3>
      <button ref={close} type="button" aria-label={uiText("关闭挂载详情")} onClick={onClose}><X size={18} /></button></header>
    <div className="custom-loadout-detail-body">
      <dl className="detail-rows">{rows.map(([label, value], index) => <div key={`${label}-${index}`}><dt>{uiText(label)}</dt><dd>{uiText(value)}</dd></div>)}</dl>
      {parameters.length > 0 && <><h4>{uiText(projectile?.scope === 'per_projectile' ? '武器参数（单枚）' : '武器参数')}</h4>
        <dl className="detail-rows">{parameters.map((entry, index) => <div key={index}><dt>{uiText(labels[detailText(entry.label)] || detailText(entry.label))}</dt><dd>{uiText(formatLoadoutParameter(detailText(entry.label), detailText(entry.value)))}</dd></div>)}</dl></>}
      {(detail?.man_in_the_loop === true || projectile?.man_in_the_loop === true) && <p className="detail-note">{uiText("人在回路：投放后可切换到弹体视角，通过数据链手动选择或修正目标。")}</p>}
      {detail?.seeker_ranges != null && <p className="detail-note">{uiText("锁定距离为导引头上限，实际距离受目标特征、天气和遮挡影响。")}</p>}
      {!parameters.length && <p className="detail-note">{uiText("暂无其他武器参数")}</p>}
    </div>
  </dialog>;
}

function storedLoadouts(unitId: string): SavedLoadout[] {
  try {
    const entries: unknown = JSON.parse(localStorage.getItem(`wt-custom-loadouts-v1:${unitId}`) || '[]');
    if (!Array.isArray(entries)) return [];
    return entries.filter((entry): entry is SavedLoadout => entry && typeof entry.name === 'string' && entry.name.length <= 60
      && entry.selection && typeof entry.selection === 'object' && !Array.isArray(entry.selection)
      && Object.entries(entry.selection).every(([slot, value]) => /^\d+$/.test(slot) && typeof value === 'string'));
  } catch { return []; }
}

function StoreIcon({ option }: { option?: CustomLoadoutOption }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [option?.icon_url]);
  return <span className="custom-store-icon" aria-hidden="true">{option?.icon_url && !failed
    ? <img src={option.icon_url} alt="" loading="lazy" onError={() => setFailed(true)} />
    : option ? <span>◆</span> : <span>—</span>}</span>;
}

function selectedAt(data: CustomLoadoutData, selection: CustomLoadoutSelection, tier: number) {
  for (const slot of data.slots.filter((item) => item.tier === tier)) {
    const option = slot.options.find((item) => item.id === selection[String(slot.id)]);
    if (option) return { slot, option };
  }
  return null;
}

function ChangeStore({ option, chinese, tier }: { option?: CustomLoadoutOption; chinese: boolean; tier?: number }) {
  const name = optionName(option, chinese);
  return <span className="loadout-change-store" title={uiText(name)}>
    {tier != null && <b>{uiText("挂点 ")}{tier + 1}</b>}
    <StoreIcon option={option} />
    <span>{uiText(name)}</span>
  </span>;
}

function referencedStore(data: CustomLoadoutData, reference: CustomLoadoutReference) {
  const slot = data.slots.find((item) => item.id === reference.slot);
  const option = slot?.options.find((item) => item.id === reference.option);
  return { option, tier: slot?.tier };
}

function ConfirmChanges({ data, proposal, chinese, onCancel, onConfirm }: {
  data: CustomLoadoutData; proposal: Proposal; chinese: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    cancelRef.current?.focus();
    return () => dialog?.close();
  }, []);
  const tiers = [...new Set(proposal.changedSlots.map((id) => data.slots.find((slot) => slot.id === id)?.tier).filter((tier): tier is number => tier != null))].sort((a, b) => a - b);
  return <dialog ref={ref} className="loadout-confirm" aria-label={uiText("调整挂载")} onCancel={(event) => { event.preventDefault(); event.stopPropagation(); onCancel(); }}>
    <header><div><h3>{uiText("调整挂载")}</h3><p>{uiText("此操作需要同时调整以下挂点。")}</p></div><button aria-label={uiText("取消挂载调整")} onClick={onCancel}><X size={18} /></button></header>
    {proposal.conflicts.length > 0 && <div className="loadout-conflicts" aria-label={uiText("冲突武器")}>
      {proposal.conflicts.map((conflict, index) => <div className="loadout-conflict-pair" key={index} role="group" aria-label={uiText(conflict.reason)}>
        <ChangeStore {...referencedStore(data, conflict.source)} chinese={chinese} />
        <span className="loadout-conflict-marker"><X size={22} aria-hidden="true" /><span>{uiText("冲突")}</span></span>
        <ChangeStore {...referencedStore(data, conflict.target)} chinese={chinese} />
      </div>)}
    </div>}
    {proposal.reasons.filter((reason) => !proposal.conflictReasons.includes(reason)).length > 0
      && <ul className="loadout-change-reasons">{proposal.reasons.filter((reason) => !proposal.conflictReasons.includes(reason))
        .map((reason, index) => <li key={index}>{uiText(reason)}</li>)}</ul>}
    <div className="loadout-change-table">
      <div className="loadout-change-head"><span>{uiText("挂点")}</span><span>{uiText("调整前")}</span><span>{uiText("调整后")}</span></div>
      {tiers.map((tier) => <div className="loadout-change-row" key={tier}>
        <strong>{tier + 1}</strong>
        <ChangeStore option={selectedAt(data, proposal.before, tier)?.option} chinese={chinese} />
        <ChangeStore option={selectedAt(data, proposal.after, tier)?.option} chinese={chinese} />
      </div>)}
    </div>
    <footer><button ref={cancelRef} autoFocus onClick={onCancel}>{uiText("取消")}</button><button className="primary-button" onClick={onConfirm}>{uiText("确认调整")}</button></footer>
  </dialog>;
}

function LoadoutEditor({ data, chinese, reference }: { data: CustomLoadoutData; chinese: boolean; reference: unknown }) {
  const fixed = data.mode === 'fixed-presets';
  const [selection, setSelection] = useState<CustomLoadoutSelection>({});
  const tiers = useMemo(() => Array.from({ length: data.slot_count }, (_, index) => index), [data]);
  const [tier, setTier] = useState(Math.min(...data.slots.filter((slot) => slot.options.length > 0).map((slot) => slot.tier)));
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState<Proposal | null>(null);
  const [details, setDetails] = useState<StoreDetails | null>(null);
  const touchDetails = useTouchDetails<{ slot: CustomLoadoutSlot; option: CustomLoadoutOption }>((value, anchor) => setDetails({ ...value, anchor }));
  const [saved, setSaved] = useState(() => storedLoadouts(data.unit_id));
  const [name, setName] = useState('');
  const [savedName, setSavedName] = useState('');
  const [notice, setNotice] = useState('');
  const [storageError, setStorageError] = useState('');
  const result = useMemo(() => validateCustomLoadout(data, selection), [data, selection]);
  const battleZone = useMemo(() => customLoadoutBattleZone(data, selection), [data, selection]);
  const base = useMemo(() => customLoadoutBase(data.battle_zone_targets, battleZone.damage, battleZone.complete), [data.battle_zone_targets, battleZone.damage, battleZone.complete]);
  const selected = selectedAt(data, selection, tier);
  const options = data.slots.filter((slot) => slot.tier === tier).flatMap((slot) => slot.options.map((option) => ({ slot, option })))
    .filter(({ option }) => `${option.name} ${option.name_zh || ''} ${option.stores.map((store) => `${store.name} ${store.name_zh || ''}`).join(' ')}`.toLowerCase().includes(search.trim().toLowerCase()));

  function choose(slot: CustomLoadoutSlot, option: CustomLoadoutOption | null) {
    setDetails(null);
    const proposal = previewCustomLoadoutSelection(data, selection, slot.id, option?.id ?? null);
    setNotice('');
    if (proposal.requiresConfirmation) setPending(proposal);
    else setSelection(proposal.after);
  }
  function persist(next: SavedLoadout[]) {
    try {
      localStorage.setItem(`wt-custom-loadouts-v1:${data.unit_id}`, JSON.stringify(next));
      setSaved(next); setStorageError('');
      return true;
    } catch { setStorageError('无法保存到此浏览器，请检查存储空间或浏览器隐私设置。'); return false; }
  }
  function save() {
    if (!result.valid || !result.totals.complete || !name.trim()) return;
    const normalized = name.trim();
    const next = { name: normalized, selection: { ...selection }, commit: data.commit };
    if (persist([...saved.filter((entry) => entry.name !== normalized), next])) {
      setSavedName(normalized); setName(normalized); setNotice('方案已保存到此浏览器。');
    }
  }
  const activeSlots = data.slots.filter((slot) => slot.tier === tier);
  return <section className="custom-loadout-editor" aria-label={uiText(fixed ? '预设挂载编辑器' : '自定义挂载编辑器')}>
    <div className="custom-loadout-toolbar">
      <div><h3>{uiText(fixed ? '预设挂载' : '自定义挂载')}</h3><p>{uiText(fixed ? '选择整套挂载方案，右键或长按查看详情。切换方案会替换当前挂载。' : '点击挂点切换位置，再点已选挂点可卸下武器。右键或长按可查看详情。关联挂载的调整需要确认。')}</p></div>
      <button onClick={() => { setSelection({}); setPending(null); setNotice('挂载已清空。'); }}><RotateCcw size={14} />{uiText("清空挂载")}</button>
    </div>
    {data.battle_zone_reward && <section className="custom-battle-zone" aria-label={uiText("挂载战区效果")}>
      <div><span>{uiText("预计战区伤害")}</span><div className="custom-base-value">
        <strong className={base ? `custom-base-${base.status}` : undefined} data-base-status={base?.status}
          aria-label={uiText(base ? `预计战区伤害 ${battleZone.damage == null ? '待确认' : `${battleZone.estimated ? '约' : ''}${damageNumber(battleZone.damage)}`}，${baseStatusText[base.status]}` : undefined)}>{uiText(battleZone.damage == null ? '待确认' : `${battleZone.estimated ? '≈' : ''}${damageNumber(battleZone.damage)}`)}</strong>
        {base && base.variants.length > 1 && <span className="custom-base-alternatives" aria-label={uiText("可能的战区血量")}>（{[...base.variants].sort((a, b) => a.health - b.health).map((variant, index) => <span key={variant.id}>
          {uiText(index > 0 && ' / ')}<span className={`custom-base-${variant.status}`} data-base-id={variant.id} data-base-status={variant.status}
            aria-label={uiText(`战区血量 ${damageNumber(variant.health)}，${baseStatusText[variant.status]}`)}>{uiText(damageNumber(variant.health))}</span>
        </span>)}）</span>}
      </div></div>
      <div><span>{uiText("收益系数")}</span><strong>{uiText(battleZone.multiplier == null ? (battleZone.complete && battleZone.rewardComplete ? '—' : '待确认') : `×${battleZone.multiplier.toFixed(1)}`)}</strong></div>
    </section>}
    {result.issues.length > 0 && <div className="custom-loadout-errors" role="alert"><strong>{uiText("当前方案无法保存")}</strong><ul>{result.issues.map((issue, index) => <li key={`${issue.code}-${index}`}>{uiText(issue.message)}</li>)}</ul></div>}
    {!fixed && <div className="custom-pylon-scroll" aria-label={uiText("挂点分布")}>
      <div className="custom-pylon-row">
        {tiers.map((value) => {
          const current = selectedAt(data, selection, value);
          const available = data.slots.some((slot) => slot.tier === value && slot.options.length > 0);
          const canUnmount = tier === value && current;
          return <button key={value} className={`custom-pylon ${tier === value ? 'active' : ''}`} aria-label={uiText(`挂点 ${value + 1}：${optionName(current?.option, chinese)}`)} aria-pressed={tier === value} disabled={!available}
            {...(current ? touchDetails(current) : {})}
            aria-haspopup={current ? 'dialog' : undefined} aria-expanded={current ? details?.slot === current.slot && details.option === current.option : undefined}
            title={uiText(canUnmount ? '卸下挂载；右键或长按查看详情' : current ? '选择挂点；右键或长按查看详情' : '选择挂点')}
            onContextMenu={current ? (event) => { event.preventDefault(); event.stopPropagation(); setDetails({ ...current, anchor: event.currentTarget }); } : undefined}
            onKeyDown={current ? (event) => {
              if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
                event.preventDefault(); event.stopPropagation(); setDetails({ ...current, anchor: event.currentTarget });
              }
            } : undefined}
            onClick={() => {
              setTier(value);
              setSearch('');
              if (canUnmount) choose(current.slot, null);
              else setDetails(null);
            }}>
            <b>{uiText("挂点 ")}{value + 1}</b><StoreIcon option={current?.option} /><span>{uiText(optionName(current?.option, chinese))}</span>
          </button>;
        })}
      </div>
    </div>}
    <div className="custom-options-heading"><h4>{uiText(fixed ? '可选挂载方案' : `挂点 ${tier + 1} · 可选挂载`)}</h4><label className="search-field"><Search size={14} /><input aria-label={uiText(fixed ? '搜索预设挂载' : '搜索自定义挂载')} placeholder={uiText("搜索武器名称…")} value={search} onChange={(event) => setSearch(event.target.value)} /></label></div>
    <div className="custom-options" aria-label={uiText(fixed ? '预设挂载方案' : `挂点 ${tier + 1} 可选挂载`)}>
      <button className={`custom-option ${!selected ? 'selected' : ''}`} aria-pressed={!selected} onClick={() => { if (selected) choose(selected.slot, null); }}>
        <StoreIcon /><span><b>{uiText("不挂载")}</b><small>{uiText(fixed ? '使用无外置挂载方案' : '清除此挂点')}</small></span>{!selected && <Check size={15} />}
      </button>
      {options.map(({ slot, option }) => {
        const chosen = selection[String(slot.id)] === option.id;
        return <button key={`${slot.id}:${option.id}`} className={`custom-option ${chosen ? 'selected' : ''}`} aria-pressed={chosen} aria-label={uiText(`选择 ${optionName(option, chinese)}`)}
          {...touchDetails({ slot, option })} aria-haspopup="dialog" aria-expanded={details?.slot === slot && details.option === option}
          title={uiText("左键选择或卸下；右键或长按查看详情")}
          onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); setDetails({ slot, option, anchor: event.currentTarget }); }}
          onKeyDown={(event) => {
            if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
              event.preventDefault(); event.stopPropagation(); setDetails({ slot, option, anchor: event.currentTarget });
            }
          }}
          onClick={() => choose(slot, chosen ? null : option)}>
          <StoreIcon option={option} /><span><b>{uiText(optionName(option, chinese))}</b><small>{uiText(option.weight_complete ? kg(option.mass_kg) : '重量待确认')}</small>
            {option.battle_zone_complete && typeof option.battle_zone_damage === 'number' && option.battle_zone_damage > 0
              ? <small>{uiText("战区伤害 ")}{uiText(option.battle_zone_estimated ? '≈' : '')}{uiText(option.battle_zone_damage.toLocaleString('zh-CN', { maximumFractionDigits: 2 }))}</small>
              : option.battle_zone_complete === false && <small>{uiText("战区伤害待确认")}</small>}
          </span>{chosen && <Check size={15} />}
        </button>;
      })}
      {!options.length && activeSlots.some((slot) => slot.options.length) && <p className="muted">{uiText("没有匹配的挂载武器。")}</p>}
    </div>
    {!fixed && <form className="custom-loadout-save" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <label>{uiText("方案名称")}<input aria-label={uiText("自定义挂载方案名称")} maxLength={60} placeholder={uiText("例如：空优 / 对地")} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <button className="primary-button" type="submit" disabled={!result.valid || !result.totals.complete || !name.trim()}><Save size={14} />{uiText(saved.some((entry) => entry.name === name.trim()) ? '更新方案' : '保存方案')}</button>
      {saved.length > 0 && <><label>{uiText("已保存方案")}<select aria-label={uiText("已保存的自定义挂载")} value={savedName} onChange={(event) => {
        const entry = saved.find((item) => item.name === event.target.value); if (!entry) return;
        setSelection({ ...entry.selection }); setName(entry.name); setSavedName(entry.name); setNotice('已载入方案，并按当前游戏数据重新检查。');
      }}><option value="">{uiText("选择方案…")}</option>{saved.map((entry) => <option key={entry.name} value={entry.name}>{uiText(entry.name)}</option>)}</select></label>
      <button type="button" disabled={!savedName} onClick={() => {
        if (persist(saved.filter((entry) => entry.name !== savedName))) { setSavedName(''); setNotice('已删除保存的方案。'); }
      }}>{uiText("删除方案")}</button></>}
    </form>}
    {uiText(storageError && <p className="custom-loadout-errors" role="alert">{uiText(storageError)}</p>)}
    <p className="custom-loadout-notice" role="status">{uiText(notice)}</p>
    <p className="detail-note">{uiText(fixed ? '按全部相关改装件已解锁配置。' : '按全部相关改装件已解锁配置；方案保存在此浏览器。')}</p>
    {details && <LoadoutDetails active={details} detail={customLoadoutDetail(data, details.slot, details.option, reference)} chinese={chinese} fixed={fixed} onClose={() => setDetails(null)} />}
    {pending && <ConfirmChanges data={data} proposal={pending} chinese={chinese} onCancel={() => setPending(null)} onConfirm={() => { setSelection(pending.after); setPending(null); setNotice('已应用关联挂载调整。'); }} />}
  </section>;
}

export default function CustomLoadoutPanel({ unitId, chinese, children }: { unitId: string; chinese: boolean; children: ReactNode }) {
  // The existing vehicle dialog supplies <Loadouts data={...}> as this child.
  // Reuse its immutable detail snapshot without fetching the full global catalog.
  const reference = isValidElement<{ data?: unknown }>(children) ? children.props.data : null;
  const [data, setData] = useState<CustomLoadoutData | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [mode, setMode] = useState<'reference' | 'custom'>('reference');
  useEffect(() => {
    let alive = true;
    setError(false);
    loadCustomLoadout(unitId).then((value) => { if (alive) setData(value); }).catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [unitId, retry]);
  return <>
    {(data || error) && <div className="loadout-view-switch" role="group" aria-label={uiText("挂载查看方式")}>
      <button aria-pressed={mode === 'reference'} onClick={() => setMode('reference')}>{uiText("挂载资料")}</button>
      <button aria-pressed={mode === 'custom'} onClick={() => setMode('custom')}>{uiText(data?.mode === 'fixed-presets' ? '预设挂载' : '自定义挂载')}</button>
    </div>}
    <div hidden={mode !== 'reference'}>{uiText(children)}</div>
    {data && <div hidden={mode !== 'custom'}><LoadoutEditor key={unitId} data={data} chinese={chinese} reference={reference} /></div>}
    {mode === 'custom' && !data && <div className="empty-detail"><p>{uiText("自定义挂载数据暂时无法读取")}</p><button onClick={() => setRetry((value) => value + 1)}>{uiText("重试")}</button></div>}
  </>;
}
