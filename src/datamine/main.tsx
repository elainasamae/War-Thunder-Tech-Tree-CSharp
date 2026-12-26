import { pageIndex, gotoCataloguePage } from '../shared/desktop-review';
import { compactDisclosure, labelRows } from '../shared/tablet';
import { chineseSite, localizedSiteHref, siteLanguageTag, uiText } from '../shared/site-language';
import { Fragment, StrictMode, useEffect, useMemo, useState } from 'react';
import { renderSite } from '../shared/render-site';
import { ArrowLeft, Copy, Download, ExternalLink, Search, X } from 'lucide-react';
import { SiteHeader } from '../shared/SiteHeader';
import { useVehicleNames, VehicleNamesProvider } from '../shared/vehicle-display-names';
import { fieldGroups, fieldLabel, findEntry, manInTheLoop, flattenFields, numberValue, rawText, resolveBlock, searchEntries, singleTypePacks, weaponCount, weaponUses, type AmmoEntry, type AmmoIndex } from './core';
import { loadOwnFieldNames } from './own-field-names';
import './styles.css';
import { typeLabel, valueLabel, eraLabel, setOfficialTypeNames } from './translations';
import { catalogues, readDataset, entryName, summary } from './catalogues';
import { sortByName } from '../shared/search-key';

const PAGE_SIZE = 40;
// Labels such as "100 磅" and "1,000 磅" sort by their numbers, not character by character.
const plainNumbers = (text: string) => text.replace(/(\d),(?=\d{3}\b)/g, '$1');
const byNumberAware = (a: string, b: string) =>
  plainNumbers(a).localeCompare(plainNumbers(b), siteLanguageTag, { numeric: true });
// Snapshot dates read as 2026-12-04 rather than a locale's month/day order.
function isoDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function displayedType(type: string) {
  const label = typeLabel(type);
  if (chineseSite) return uiText(label);
  const translated = uiText(label);
  return /\p{Script=Han}/u.test(translated) ? uiText(typeLabel(type, false)) : translated;
}
// Groups of up to 8 fields, and every group of a short file, start open.
const SHORT_GROUP = 8, SHORT_FILE = 60;
// The places after which a long name or value may go on in the next line: between its words, never inside one.
const PARTS = /[a-z](?=[A-Z])|[A-Z](?=[A-Z][a-z])|[_/\\](?=\w)|\.(?=[A-Za-z_])|,(?=["[{\d-])|\s(?=\S)/g;
/** Text of the game's files for a narrow column; a closing quote stays with the characters before it. */
function breakable(text: string) {
  if (text.length < 16) return text;
  return text.replace(PARTS, '$&\0').split('\0').map((part, index) => {
    const [, word, end, space] = part.match(/^([^]*?)([^\s"]{0,3}"[\]},:]*)?(\s*)$/)!;
    return <Fragment key={index}>{index > 0 && <wbr />}{word}{end && <span>{end}</span>}{space}</Fragment>;
  });
}
// Long lists scroll in a small box of their own.
function rawValue(value: unknown) {
  const text = rawText(value), rows = text.split('\n').length;
  return rows > 14 ? <code className="lines long" tabIndex={0}>{breakable(text)}</code> : <code className={rows > 1 ? 'lines' : undefined}>{breakable(text)}</code>;
}
/** The fields of a file: plain values first, then one group for every first part of a path. */
function FieldTable({ raw }: { raw: unknown }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const all = useMemo(() => flattenFields(raw), [raw]);
  const groups = useMemo(() => fieldGroups(all), [all]);
  const needle = search.trim().toLowerCase();
  const shown = useMemo(() => !needle ? groups : groups.map(group => {
    const name = group.key && `${group.key} ${fieldLabel(group.key)}`;
    return { ...group, fields: group.fields.filter(field => `${field.path} ${name} ${fieldLabel(field.path)} ${valueLabel(field.path, field.value)} ${JSON.stringify(field.value)}`.toLowerCase().includes(needle)) };
  }).filter(group => group.fields.length), [groups, needle]);
  const sizes = useMemo(() => new Map(groups.map(group => [group.key, group.fields.length])), [groups]);
  // A search opens every group with a match.
  const isOpen = (key: string) => open[key] ?? (!!needle || !key || all.length <= SHORT_FILE || sizes.get(key)! <= SHORT_GROUP);
  const allOpen = shown.every(group => isOpen(group.key));
  return <div role="tabpanel">
    <div className="datamine-field-tools"><input className="datamine-field-search" aria-label={uiText("搜索原始字段")} placeholder={uiText("搜索字段或中文说明，如 mass、质量、guidance…")} value={search} onChange={event => { setSearch(event.target.value); setOpen({}); }} />{shown.length > 1 && <button type="button" onClick={() => setOpen(Object.fromEntries(groups.map(group => [group.key, !allOpen])))}>{uiText(allOpen ? '全部收起' : '全部展开')}</button>}</div>
    <div className="datamine-field-scroll"><table className="datamine-fields"><thead><tr><th>{uiText("参数 / 原始字段")}</th><th>{uiText("数值 / 原始值")}</th></tr></thead>
      {shown.map(({ key, fields }) => <tbody key={key}>
        {groups.length > 1 && <tr className="datamine-group"><th colSpan={2} scope="rowgroup"><button type="button" aria-expanded={isOpen(key)} onClick={() => setOpen({ ...open, [key]: !isOpen(key) })}>
          {(!key || fieldLabel(key)) && <b>{uiText(key ? fieldLabel(key) : '基本参数')}</b>}{key && <code>{breakable(key)}</code>}<small>{needle ? `${fields.length} / ${sizes.get(key)}` : uiText(`${fields.length} 个字段`)}</small></button></th></tr>}
        {isOpen(key) && fields.map(field => <tr key={field.path}><td>{uiText(fieldLabel(field.path) && <strong>{uiText(fieldLabel(field.path))}</strong>)}<code>{breakable(uiText(field.path))}</code></td><td>{uiText(valueLabel(field.path, field.value) && <strong>{uiText(valueLabel(field.path, field.value))}</strong>)}{rawValue(field.value)}</td></tr>)}
      </tbody>)}</table>{!shown.length && <p className="datamine-empty">{uiText("没有匹配的字段。")}</p>}</div>
  </div>;
}
function validIndex(data: AmmoIndex) {
  return typeof data?.commit === 'string' && typeof data.version === 'string' &&
    Number.isFinite(data.fileCount) && Array.isArray(data.entries) && data.entries.every(entry =>
      typeof entry?.id === 'string' && typeof entry.type === 'string' && typeof entry.name === 'string' &&
      typeof entry.nameEn === 'string' && typeof entry.weapon === 'string' && typeof entry.file === 'string' &&
      typeof entry.detailUrl === 'string' && Array.isArray(entry.path) &&
      (entry.groups == null || Array.isArray(entry.groups)) &&
      (entry.usedBy == null || (Array.isArray(entry.usedBy) && entry.usedBy.every(use =>
        typeof use?.weapon === 'string' && typeof use.file === 'string' && Array.isArray(use.path)))) &&
      (entry.related == null || (Array.isArray(entry.related) && entry.related.every(file =>
        typeof file?.name === 'string' && typeof file.file === 'string' &&
        typeof file.detailUrl === 'string' && Array.isArray(file.path)))));
}

function AmmunitionPage() {
  const dataset = readDataset(), config = catalogues[dataset], noun = config.noun;
  const [sourceIndex, setIndex] = useState<AmmoIndex>();
  const names = useVehicleNames();
  const index = useMemo(() => {
    if (!sourceIndex) return sourceIndex;
    const byName = (entries: AmmoIndex['entries']) => ({ ...sourceIndex, entries: sortByName(entries, entry => entryName(entry, dataset)) });
    if (dataset === 'ammunition') return byName(sourceIndex.entries);
    return byName(sourceIndex.entries.map(entry => {
      const id = dataset === 'vehicles' ? entry.id : entry.vehicleId;
      if (!id) return entry;
      const field = dataset === 'vehicles' ? 'name' : 'weapon';
      return { ...entry, [field]: names.label(id, entry[field]), searchNames: names.searchNames(id, entry[field]) };
    }));
  }, [sourceIndex, dataset, names]);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get('q') ?? '');
  const readGroup = (params: URLSearchParams) => {
    const value = params.get('group');
    return value && Object.hasOwn(config.groups, value) ? value : 'all';
  };
  const [group, setGroup] = useState(() => readGroup(new URLSearchParams(location.search)));
  const [type, setType] = useState(() => new URLSearchParams(location.search).get('type') ?? 'all');
  const [page, setPage] = useState(() => pageIndex(new URLSearchParams(location.search).get('page')));
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(location.search).get('id'));
  const selected = useMemo(() => findEntry(index?.entries ?? [], selectedId), [index, selectedId]);
  const [raw, setRaw] = useState<unknown>();
  const [detailError, setDetailError] = useState('');
  const [detailReload, setDetailReload] = useState(0);
  const [tab, setTab] = useState('fields');
  const [notice, setNotice] = useState('');
  const [rawFile, setRawFile] = useState(0);
  const sourceEntry = useMemo(() => findEntry(sourceIndex?.entries ?? [], selectedId), [sourceIndex, selectedId]);
  const sourceFile = sourceEntry && rawFile > 0 ? sourceEntry.related?.[rawFile - 1] : sourceEntry;
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    fetch(`/datamine/${dataset}/index.json`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]) })
      .then(async response => { if (!response.ok) throw Error(`${noun}索引加载失败`); return response.json() as Promise<AmmoIndex>; })
      .then(data => {
        if (controller.signal.aborted) return;
        if (!validIndex(data)) throw Error();
        setOfficialTypeNames(data.typeNames);
        setIndex(data);
      })
      .catch(() => { if (!controller.signal.aborted) setError(`${noun}索引加载失败`); });
    return () => controller.abort();
  }, [reload, dataset, noun]);
  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(location.search);
      setSelectedId(params.get('id')); setSearch(params.get('q') ?? '');
      setRawFile(0);
      setGroup(readGroup(params)); setType(params.get('type') ?? 'all');
      setPage(pageIndex(params.get('page')));
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  useEffect(() => {
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({ q: search, group: group === 'all' ? '' : group, type: type === 'all' ? '' : type, page: page || url.searchParams.has('page') ? String(page + 1) : '' })) {
      if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
    }
    history.replaceState(null, '', url);
  }, [search, group, type, page]);
  useEffect(() => {
    if (sourceIndex) {
      document.getElementById(selectedId ? 'ammo-detail' : 'ammo-catalogue')?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [selectedId, sourceIndex]);
  useEffect(() => {
    if (!sourceFile) return;
    const controller = new AbortController();
    setRaw(undefined); setDetailError(''); setNotice('');
    fetch(sourceFile.detailUrl, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]) })
      .then(async response => { if (!response.ok) throw Error(`原始${noun}文件加载失败`); return response.json(); })
      .then(document => {
        if (!controller.signal.aborted) setRaw(resolveBlock(document, sourceFile.path));
      })
      .catch(error => { if (!controller.signal.aborted) setDetailError(error.message); });
    return () => controller.abort();
  }, [sourceFile, detailReload, noun]);
  const entries = useMemo(() => searchEntries(index?.entries ?? [], search, group, type), [index, search, group, type]);
  const allMatchCount = useMemo(() => search.trim() ? searchEntries(index?.entries ?? [], search, 'all', 'all').length : 0, [index, search]);
  // Several internal types share one official name (ap / ap_ball / ap_tank = 穿甲弹); filter by the shown name.
  const types = useMemo(() => new Map((index?.entries ?? [])
    .filter(entry => group === 'all' || (entry.groups ?? [entry.group]).includes(group))
    .map(entry => [typeLabel(entry.type), displayedType(entry.type)] as const)
    .sort((a, b) => byNumberAware(a[1], b[1]))), [index, group]);
  const packs = useMemo(() => singleTypePacks(index?.entries ?? []), [index]);
  const uses = useMemo(() => selected ? weaponUses(selected, packs, displayedType(selected.type), uiText) : [], [selected, packs]);
  const pageCount = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  useEffect(() => {
    if (index && page >= pageCount) setPage(pageCount - 1);
  }, [index, page, pageCount]);
  function changePage(next: number) {
    if (page === next) return;
    gotoCataloguePage(next);
    setPage(next);
  }
  function choose(entry: AmmoEntry) {
    const url = new URL(location.href); url.searchParams.set('id', entry.id);
    history.pushState(null, '', url); setSelectedId(entry.id); setTab('fields'); setRawFile(0);
  }
  function returnToCatalogue() {
    const url = new URL(location.href); url.searchParams.delete('id');
    history.pushState(null, '', url); setSelectedId(null);
  }
  const json = raw ? JSON.stringify(raw, null, 2) : '';
  async function copy() {
    try { await navigator.clipboard.writeText(json); setNotice('已复制原始 JSON'); }
    catch { setNotice('无法复制，请使用下载按钮保存 JSON'); }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = `${selected!.id}${rawFile ? '-fm' : ''}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); setNotice('已生成 JSON 下载');
  }
  return <div className="datamine-page">
    <SiteHeader current="/gamedata/" />
    <main className="datamine-main">
      {!selectedId && <><div className="datamine-heading"><span className="datamine-eyebrow">WAR THUNDER DATAMINE</span><h1 id="ammo-catalogue" tabIndex={-1}>{uiText("拆包数据")}</h1><p>{uiText("弹药、载具与爆反原始参数，按游戏版本快照查询。")}</p></div>
      <nav className="datamine-tabs" aria-label={uiText("数据分类")}>{Object.entries(catalogues).map(([key, item]) => <a key={key} href={localizedSiteHref(key === 'ammunition' ? '/gamedata/' : `/gamedata/?dataset=${key}`)} aria-current={dataset === key ? 'page' : undefined}>{uiText(item.label)}</a>)}</nav></>}
      {uiText(selectedId && <div className="datamine-detail-nav"><button onClick={returnToCatalogue}><ArrowLeft size={17} />{uiText(`返回${noun}目录`)}</button><span>{uiText(config.label)} / {uiText(selected ? entryName(selected, dataset) : '详情')}</span></div>)}
      {index && <div className="datamine-meta"><span>{uiText("游戏版本 ")}<b>{uiText(index.version)}</b></span><span>{uiText(`${index.entries.length.toLocaleString()} 条${noun}记录`)} {uiText(index.referenceCount && index.referenceCount > index.entries.length ? `（合并自 ${index.referenceCount.toLocaleString()} 处引用）` : '')}</span><span>{uiText(`${index.fileCount.toLocaleString()} 个${config.files}文件`)}</span><span>{uiText("快照日期 ")}{isoDate(index.sourceDate)}</span><a href={`${index.repository}/tree/${index.commit}`} target="_blank" rel="noreferrer">{uiText("来源提交 ")}{uiText(index.commit.slice(0, 8))} <ExternalLink size={13} /></a></div>}
      <details className="datamine-note" ref={compactDisclosure}><summary>{uiText("游戏版本 ")}{index?.version}</summary>{uiText("原始字段保留游戏内部名称和数值；中文说明仅用于辅助阅读。")} {uiText(config.note)}</details>
      {error ? <div role="alert" className="datamine-empty">{uiText(error)}<button onClick={() => setReload(value => value + 1)}>{uiText("重试")}</button></div> : !index ? <div role="status" className="datamine-empty">{uiText(`正在加载${noun}索引…`)}</div> : <>
        {!selectedId && <><section className="datamine-filters" aria-label={uiText(`${noun}筛选`)}>
          <label className="datamine-search"><Search size={18} /><input aria-label={uiText(`搜索${noun}`)} placeholder={uiText(config.placeholder)} value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} />{uiText(search && <button aria-label={uiText("清空搜索")} onClick={() => { setSearch(''); setPage(0); }}><X size={16} /></button>)}</label>
          <label>{uiText(`${noun}分类`)}<select aria-label={uiText(`${noun}分类`)} value={group} onChange={event => { setGroup(event.target.value); setType('all'); setPage(0); }}>{Object.entries(config.groups).map(([key, label]) => <option key={key} value={key}>{uiText(label)}</option>)}</select></label>
          <label>{uiText(`${noun}类型`)}<select aria-label={uiText(`${noun}类型`)} value={type} onChange={event => { setType(event.target.value); setPage(0); }}><option value="all">{uiText("全部类型")}</option>{type !== 'all' && !types.has(type) && <option value={type}>{displayedType(type)}</option>}{Array.from(types, ([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </section>
          <section className="datamine-list" aria-label={uiText(`${noun}列表`)}><div className="datamine-list-heading"><h2>{uiText(`${noun}目录`)}</h2><span role="status">{uiText("找到 ")}{uiText(entries.length.toLocaleString())}{uiText(" 条记录")}</span></div>
            {entries.length ? <div className="datamine-table-scroll"><table ref={node => labelRows(node)}><thead><tr><th>{uiText(dataset === 'era' ? '爆反 / 所属载具' : dataset === 'vehicles' ? '载具 / 内部型号' : '弹药 / 武器')}</th><th>{uiText(dataset === 'era' ? '材质' : '类型')}</th><th>{uiText(dataset === 'era' ? '动能防护等效参数' : dataset === 'vehicles' ? '分类' : '口径')}</th><th>{uiText(dataset === 'era' ? '聚能防护等效参数' : dataset === 'vehicles' ? '飞行模型' : '质量')}</th>{dataset === 'ammunition' && <th>{uiText("初速")}</th>}<th>{uiText("详情")}</th></tr></thead><tbody>{entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(entry => <tr key={entry.id}><td><b>{uiText(entryName(entry, dataset))}</b><small>{uiText(entry.weapon)}{uiText(weaponCount(entry) > 1 ? ` 等 ${weaponCount(entry)} 种武器` : '')}</small><code title={uiText(entry.file)}>{uiText(entry.file.split('/').at(-1))}{uiText(entry.path.length ? ` · ${entry.path.join('.')}` : '')}</code></td><td><span className="datamine-type" title={uiText(entry.type)}>{displayedType(entry.type)}</span></td><td>{uiText(dataset === 'era' ? numberValue(entry.kineticProtection, '毫米') : dataset === 'vehicles' ? (config.groups as Record<string, string>)[entry.group] : numberValue(entry.caliber, '毫米', 1000))}</td><td>{uiText(dataset === 'era' ? numberValue(entry.cumulativeProtection, '毫米') : dataset === 'vehicles' ? (entry.related?.length ? '可查看' : '—') : numberValue(entry.mass, '千克'))}</td>{dataset === 'ammunition' && <td>{uiText(numberValue(entry.speed, '米/秒'))}</td>}<td><button aria-label={uiText(`查看 ${entryName(entry, dataset)} 的拆包数据`)} onClick={() => choose(entry)}>{uiText("查看数据")}</button></td></tr>)}</tbody></table></div> : <div className="datamine-empty">{uiText(allMatchCount ? <><span>{uiText("有 ")}{allMatchCount}{uiText(" 条匹配记录被当前分类或类型筛选隐藏。")}</span><button onClick={() => { setGroup('all'); setType('all'); setPage(0); }}>{uiText("查看全部匹配")}</button></> : `没有匹配的${noun}，请调整名称或筛选条件。`)}</div>}
            <div className="datamine-pagination"><span>{uiText("第 ")}{page + 1} / {pageCount}{uiText(" 页")}</span>{pageCount > 2 && <label className="datamine-page-jump">{uiText("跳至")}<input key={page} type="number" inputMode="numeric" min={1} max={pageCount} defaultValue={page + 1} aria-label={uiText("跳转到页码")} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} onBlur={event => { const value = Math.round(Number(event.currentTarget.value)); if (Number.isFinite(value) && value >= 1) changePage(Math.min(value, pageCount) - 1); else event.currentTarget.value = String(page + 1); }} />{uiText("页")}</label>}<button disabled={page === 0} onClick={() => changePage(page - 1)}>{uiText("上一页")}</button><button disabled={page + 1 >= pageCount} onClick={() => changePage(page + 1)}>{uiText("下一页")}</button></div>
          </section></>}
          {uiText(selectedId && !selected && <div role="alert" className="datamine-empty">{uiText(`未找到这条${noun}数据，请返回目录重新选择。`)}</div>)}
          {selected && <section id="ammo-detail" tabIndex={-1} className="datamine-detail" aria-label={uiText(`${noun}详情`)}><div className="datamine-detail-heading"><div><small>{uiText((selected.groups ?? [selected.group]).map(key => (config.groups as Record<string, string>)[key] ?? key).join(' / '))} · {displayedType(selected.type)}</small><h1>{uiText(entryName(selected, dataset))}</h1><p>{uiText(selected.weapon)}</p></div></div>
            <div className="datamine-summary">{summary(selected, dataset).filter(([, value]) => value !== '—').map(([label, value]) => <span key={label}>{uiText(label)}<b>{uiText(value)}</b></span>)}</div>
            {dataset === 'ammunition' && manInTheLoop(raw) && <p className="datamine-mitl"><b>{uiText("人在回路")}</b>{uiText("投放后可切换到弹体视角，通过数据链手动选择或修正目标（目标指示来源含 shellFpv）。")}</p>}
            {!!selected.usedBy?.length && <details className="datamine-uses" open={uses.length <= 8}><summary>{uiText(`使用此${noun}的武器与弹链（${weaponCount(selected)} 种武器 · ${selected.usedBy.length} 处）`)}</summary><ul>{uses.map(item => <li key={item.weapon + item.files[0]}><b>{uiText(item.weapon)}</b>{item.belts.map(belt => <span key={belt}>{belt}</span>)}<em>{item.count}{uiText(" 处")}</em>{item.files.map(file => <code key={file} title={file}>{file.split('/').at(-1)}</code>)}</li>)}</ul></details>}
            {uiText(selected.materialId && <p><a href={localizedSiteHref(`/gamedata/?dataset=era&id=${encodeURIComponent(selected.materialId)}`)}>{uiText("查看 ")}{uiText(eraLabel(selected.armorClass!))}{uiText(" 的材质预设")}</a></p>)}
            {!!selected.related?.length && <div className="datamine-detail-tabs" aria-label={uiText("原始配置文件")}><button aria-pressed={rawFile === 0} onClick={() => setRawFile(0)}>{uiText("载具配置")}</button>{selected.related.map((file, i) => <button key={file.file} aria-pressed={rawFile === i + 1} onClick={() => setRawFile(i + 1)}>{uiText(file.name)}</button>)}</div>}
            {!!selected.missingRelated?.length && <p className="datamine-note">{uiText("源快照中未包含此载具引用的飞行模型；载具配置仍可查看。")}</p>}
            <p className="datamine-file"><b>{uiText("原始文件")}</b><code>{uiText(sourceFile?.file)}</code><b>{uiText(`${noun}数据块`)}</b><code>{uiText(sourceFile?.path.join('.') || '完整文件')}</code><a href={sourceFile?.source} target="_blank" rel="noreferrer">{uiText("查看来源文件 ")}<ExternalLink size={13} /></a></p>
            {detailError ? <div role="alert" className="datamine-empty">{uiText(detailError)}<button onClick={() => setDetailReload(value => value + 1)}>{uiText("重试")}</button></div> : !raw ? <p role="status">{uiText("正在加载原始数据…")}</p> : <>
              <div className="datamine-detail-tabs" role="tablist" aria-label={uiText("详情视图")}><button role="tab" aria-selected={tab === 'fields'} onClick={() => setTab('fields')}>{uiText("字段说明")}</button><button role="tab" aria-selected={tab === 'json'} onClick={() => setTab('json')}>{uiText("原始 JSON")}</button></div>
              <div className="datamine-actions"><button onClick={copy}><Copy size={14} />{uiText("复制 JSON")}</button><button onClick={download}><Download size={14} />{uiText("下载 JSON")}</button><span role="status">{uiText(notice)}</span></div>
              {tab === 'json' ? <pre className="datamine-json" tabIndex={0} aria-label={uiText("原始 JSON")}>{json}</pre> : <FieldTable raw={raw} />}
            </>}
          </section>}
      </>}
    </main>
  </div>;
}
void loadOwnFieldNames().then(() => renderSite(<StrictMode><VehicleNamesProvider><AmmunitionPage /></VehicleNamesProvider></StrictMode>));
