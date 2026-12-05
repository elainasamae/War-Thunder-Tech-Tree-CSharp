import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, Copy, Download, ExternalLink, Search, X } from 'lucide-react';
import { SiteHeader } from '../shared/SiteHeader';
import { useVehicleNames, VehicleNamesProvider } from '../shared/vehicle-display-names';
import { fieldLabel, findEntry, manInTheLoop, flattenFields, numberValue, resolveBlock, searchEntries, weaponCount, type AmmoEntry, type AmmoIndex } from './core';
import './styles.css';
import { typeLabel, valueLabel, eraLabel, setOfficialTypeNames } from './translations';
import { catalogues, readDataset, entryName, summary } from './catalogues';

const PAGE_SIZE = 40;
// One row per weapon file: a shell repeats in every belt slot, which reads as duplication.
function groupUses(uses: NonNullable<AmmoEntry['usedBy']>) {
  const groups = new Map<string, { weapon: string; file: string; belts: string[]; count: number }>();
  for (const use of uses) {
    const item = groups.get(use.file) ?? groups.set(use.file, { weapon: use.weapon, file: use.file, belts: [], count: 0 }).get(use.file)!;
    item.count++;
    if (use.belt && !item.belts.includes(use.belt)) item.belts.push(use.belt);
  }
  return [...groups.values()];
}
function AmmunitionPage() {
  const dataset = readDataset(), config = catalogues[dataset], noun = config.noun;
  const [sourceIndex, setIndex] = useState<AmmoIndex>();
  const names = useVehicleNames();
  const index = useMemo(() => {
    if (!sourceIndex || dataset === 'ammunition') return sourceIndex;
    return { ...sourceIndex, entries: sourceIndex.entries.map(entry => {
      const id = dataset === 'vehicles' ? entry.id : entry.vehicleId;
      if (!id) return entry;
      const field = dataset === 'vehicles' ? 'name' : 'weapon';
      return { ...entry, [field]: names.label(id, entry[field]), searchNames: names.searchNames(id, entry[field]) };
    }) };
  }, [sourceIndex, dataset, names]);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get('q') ?? '');
  const [group, setGroup] = useState(() => new URLSearchParams(location.search).get('group') ?? 'all');
  const [type, setType] = useState(() => new URLSearchParams(location.search).get('type') ?? 'all');
  const [page, setPage] = useState(() => Math.max(0, Number(new URLSearchParams(location.search).get('page')) || 0));
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(location.search).get('id'));
  const selected = useMemo(() => findEntry(index?.entries ?? [], selectedId), [index, selectedId]);
  const [raw, setRaw] = useState<unknown>();
  const [detailError, setDetailError] = useState('');
  const [detailReload, setDetailReload] = useState(0);
  const [tab, setTab] = useState('fields');
  const [fieldSearch, setFieldSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [rawFile, setRawFile] = useState(0);
  const sourceEntry = useMemo(() => findEntry(sourceIndex?.entries ?? [], selectedId), [sourceIndex, selectedId]);
  const sourceFile = sourceEntry && rawFile > 0 ? sourceEntry.related?.[rawFile - 1] : sourceEntry;
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    fetch(`/datamine/${dataset}/index.json`, { signal: controller.signal })
      .then(async response => { if (!response.ok) throw Error(`${noun}索引加载失败`); return response.json() as Promise<AmmoIndex>; })
      .then(data => { setOfficialTypeNames(data.typeNames); setIndex(data); }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [reload, dataset, noun]);
  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(location.search);
      setSelectedId(params.get('id')); setSearch(params.get('q') ?? '');
      setRawFile(0);
      setGroup(params.get('group') ?? 'all'); setType(params.get('type') ?? 'all');
      setPage(Math.max(0, Number(params.get('page')) || 0));
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  useEffect(() => {
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({ q: search, group: group === 'all' ? '' : group, type: type === 'all' ? '' : type, page: page ? String(page) : '' })) {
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
    setRaw(undefined); setDetailError(''); setNotice(''); setFieldSearch('');
    fetch(sourceFile.detailUrl, { signal: controller.signal })
      .then(async response => { if (!response.ok) throw Error(`原始${noun}文件加载失败`); return response.json(); })
      .then(document => setRaw(resolveBlock(document, sourceFile.path)))
      .catch(error => { if (!controller.signal.aborted) setDetailError(error.message); });
    return () => controller.abort();
  }, [sourceFile, detailReload, noun]);
  const entries = useMemo(() => searchEntries(index?.entries ?? [], search, group, type), [index, search, group, type]);
  const allMatchCount = useMemo(() => search.trim() ? searchEntries(index?.entries ?? [], search, 'all', 'all').length : 0, [index, search]);
  // Several internal types share one official name (ap / ap_ball / ap_tank = 穿甲弹); filter by the shown name.
  const types = useMemo(() => [...new Set((index?.entries ?? []).filter(entry => group === 'all' || (entry.groups ?? [entry.group]).includes(group)).map(entry => typeLabel(entry.type)))].sort((a, b) => a.localeCompare(b, 'zh-CN')), [index, group]);
  const fields = useMemo(() => raw ? flattenFields(raw).filter(field => `${field.path} ${fieldLabel(field.path)} ${valueLabel(field.path, field.value)} ${JSON.stringify(field.value)}`.toLowerCase().includes(fieldSearch.toLowerCase())) : [], [raw, fieldSearch]);
  const pageCount = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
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
      {!selectedId && <><div className="datamine-heading"><span className="datamine-eyebrow">WAR THUNDER DATAMINE</span><h1 id="ammo-catalogue" tabIndex={-1}>拆包数据</h1><p>弹药、载具与爆反原始参数，按游戏版本快照查询。</p></div>
      <nav className="datamine-tabs" aria-label="数据分类">{Object.entries(catalogues).map(([key, item]) => <a key={key} href={key === 'ammunition' ? '/gamedata/' : `/gamedata/?dataset=${key}`} aria-current={dataset === key ? 'page' : undefined}>{item.label}</a>)}</nav></>}
      {selectedId && <div className="datamine-detail-nav"><button onClick={returnToCatalogue}><ArrowLeft size={17} />返回{noun}目录</button><span>{config.label} / {selected ? entryName(selected, dataset) : '详情'}</span></div>}
      {index && <div className="datamine-meta"><span>游戏版本 <b>{index.version}</b></span><span>{index.entries.length.toLocaleString()} 条{noun}记录{index.referenceCount && index.referenceCount > index.entries.length ? `（合并自 ${index.referenceCount.toLocaleString()} 处引用）` : ''}</span><span>{index.fileCount.toLocaleString()} 个{config.files}文件</span><span>快照日期 {new Date(index.sourceDate).toLocaleDateString()}</span><a href={`${index.repository}/tree/${index.commit}`} target="_blank" rel="noreferrer">来源提交 {index.commit.slice(0, 8)} <ExternalLink size={13} /></a></div>}
      <div className="datamine-note">原始字段保留游戏内部名称和数值；中文说明仅用于辅助阅读。{config.note}</div>
      {error ? <div role="alert" className="datamine-empty">{error}<button onClick={() => setReload(value => value + 1)}>重试</button></div> : !index ? <div role="status" className="datamine-empty">正在加载{noun}索引…</div> : <>
        {!selectedId && <><section className="datamine-filters" aria-label={`${noun}筛选`}>
          <label className="datamine-search"><Search size={18} /><input aria-label={`搜索${noun}`} placeholder={config.placeholder} value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} />{search && <button aria-label="清空搜索" onClick={() => { setSearch(''); setPage(0); }}><X size={16} /></button>}</label>
          <label>{noun}分类<select aria-label={`${noun}分类`} value={group} onChange={event => { setGroup(event.target.value); setType('all'); setPage(0); }}>{Object.entries(config.groups).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>{noun}类型<select aria-label={`${noun}类型`} value={type} onChange={event => { setType(event.target.value); setPage(0); }}><option value="all">全部类型</option>{type !== 'all' && !types.includes(type) && <option value={type}>{typeLabel(type)}</option>}{types.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
        </section>
          <section className="datamine-list" aria-label={`${noun}列表`}><div className="datamine-list-heading"><h2>{noun}目录</h2><span role="status">找到 {entries.length.toLocaleString()} 条记录</span></div>
            {entries.length ? <div className="datamine-table-scroll"><table><thead><tr><th>{dataset === 'era' ? '爆反 / 所属载具' : dataset === 'vehicles' ? '载具 / 内部型号' : '弹药 / 武器'}</th><th>{dataset === 'era' ? '材质' : '类型'}</th><th>{dataset === 'era' ? '动能防护等效参数' : dataset === 'vehicles' ? '分类' : '口径'}</th><th>{dataset === 'era' ? '聚能防护等效参数' : dataset === 'vehicles' ? '飞行模型' : '质量'}</th>{dataset === 'ammunition' && <th>初速</th>}<th>详情</th></tr></thead><tbody>{entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(entry => <tr key={entry.id}><td><b>{entryName(entry, dataset)}</b><small>{entry.weapon}{weaponCount(entry) > 1 ? ` 等 ${weaponCount(entry)} 种武器` : ''}</small><code title={entry.file}>{entry.file.split('/').at(-1)}{entry.path.length ? ` · ${entry.path.join('.')}` : ''}</code></td><td><span className="datamine-type" title={entry.type}>{typeLabel(entry.type)}</span></td><td>{dataset === 'era' ? numberValue(entry.kineticProtection, '毫米') : dataset === 'vehicles' ? (config.groups as Record<string, string>)[entry.group] : numberValue(entry.caliber, '毫米', 1000)}</td><td>{dataset === 'era' ? numberValue(entry.cumulativeProtection, '毫米') : dataset === 'vehicles' ? (entry.related?.length ? '可查看' : '—') : numberValue(entry.mass, '千克')}</td>{dataset === 'ammunition' && <td>{numberValue(entry.speed, '米/秒')}</td>}<td><button aria-label={`查看 ${entryName(entry, dataset)} 的拆包数据`} onClick={() => choose(entry)}>查看数据</button></td></tr>)}</tbody></table></div> : <div className="datamine-empty">{allMatchCount ? <><span>有 {allMatchCount} 条匹配记录被当前分类或类型筛选隐藏。</span><button onClick={() => { setGroup('all'); setType('all'); setPage(0); }}>查看全部匹配</button></> : `没有匹配的${noun}，请调整名称或筛选条件。`}</div>}
            <div className="datamine-pagination"><span>第 {page + 1} / {pageCount} 页</span><button disabled={page === 0} onClick={() => setPage(value => value - 1)}>上一页</button><button disabled={page + 1 >= pageCount} onClick={() => setPage(value => value + 1)}>下一页</button></div>
          </section></>}
          {selectedId && !selected && <div role="alert" className="datamine-empty">未找到这条{noun}数据，请返回目录重新选择。</div>}
          {selected && <section id="ammo-detail" tabIndex={-1} className="datamine-detail" aria-label={`${noun}详情`}><div className="datamine-detail-heading"><div><small>{(selected.groups ?? [selected.group]).map(key => (config.groups as Record<string, string>)[key] ?? key).join(' / ')} · {typeLabel(selected.type)}</small><h1>{entryName(selected, dataset)}</h1><p>{selected.weapon}</p></div></div>
            <div className="datamine-summary">{summary(selected, dataset).map(([label, value]) => <span key={label}>{label}<b>{value}</b></span>)}</div>
            {dataset === 'ammunition' && manInTheLoop(raw) && <p className="datamine-mitl"><b>人在回路</b>投放后可切换到弹体视角，通过数据链手动选择或修正目标（目标指示来源含 shellFpv）。</p>}
            {!!selected.usedBy?.length && <details className="datamine-uses" open={groupUses(selected.usedBy).length <= 8}><summary>使用此{noun}的武器与弹链（{weaponCount(selected)} 种武器 · {selected.usedBy.length} 处）</summary><ul>{groupUses(selected.usedBy).map(item => <li key={item.weapon + item.file}><b>{item.weapon}</b>{item.belts.map(belt => <span key={belt}>{belt}</span>)}<em>{item.count} 处</em><code title={item.file}>{item.file.split('/').at(-1)}</code></li>)}</ul></details>}
            {selected.materialId && <p><a href={`/gamedata/?dataset=era&id=${encodeURIComponent(selected.materialId)}`}>查看 {eraLabel(selected.armorClass!)} 的材质预设</a></p>}
            {!!selected.related?.length && <div className="datamine-detail-tabs" aria-label="原始配置文件"><button aria-pressed={rawFile === 0} onClick={() => setRawFile(0)}>载具配置</button>{selected.related.map((file, i) => <button key={file.file} aria-pressed={rawFile === i + 1} onClick={() => setRawFile(i + 1)}>{file.name}</button>)}</div>}
            {!!selected.missingRelated?.length && <p className="datamine-note">源快照中未包含此载具引用的飞行模型；载具配置仍可查看。</p>}
            <p className="datamine-file"><b>原始文件</b><code>{sourceFile?.file}</code><b>{noun}数据块</b><code>{sourceFile?.path.join('.') || '完整文件'}</code><a href={sourceFile?.source} target="_blank" rel="noreferrer">查看来源文件 <ExternalLink size={13} /></a></p>
            {detailError ? <div role="alert" className="datamine-empty">{detailError}<button onClick={() => setDetailReload(value => value + 1)}>重试</button></div> : !raw ? <p role="status">正在加载原始数据…</p> : <>
              <div className="datamine-detail-tabs" role="tablist" aria-label="详情视图"><button role="tab" aria-selected={tab === 'fields'} onClick={() => setTab('fields')}>字段说明</button><button role="tab" aria-selected={tab === 'json'} onClick={() => setTab('json')}>原始 JSON</button></div>
              <div className="datamine-actions"><button onClick={copy}><Copy size={14} />复制 JSON</button><button onClick={download}><Download size={14} />下载 JSON</button><span role="status">{notice}</span></div>
              {tab === 'json' ? <pre className="datamine-json" tabIndex={0} aria-label="原始 JSON">{json}</pre> : <div role="tabpanel"><input className="datamine-field-search" aria-label="搜索原始字段" placeholder="搜索字段或中文说明，如 mass、质量、guidance…" value={fieldSearch} onChange={event => setFieldSearch(event.target.value)} /><div className="datamine-field-scroll"><table className="datamine-fields"><thead><tr><th>参数 / 原始字段</th><th>数值 / 原始值</th></tr></thead><tbody>{fields.map(field => <tr key={field.path}><td>{fieldLabel(field.path) && <strong>{fieldLabel(field.path)}</strong>}<code>{field.path}</code></td><td>{valueLabel(field.path, field.value) && <strong>{valueLabel(field.path, field.value)}</strong>}<code>{JSON.stringify(field.value)}</code></td></tr>)}</tbody></table>{!fields.length && <p className="datamine-empty">没有匹配的字段。</p>}</div></div>}
            </>}
          </section>}
      </>}
    </main>
  </div>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><VehicleNamesProvider><AmmunitionPage /></VehicleNamesProvider></StrictMode>);
