import { useEffect, useRef, useState, type ReactNode } from 'react';
import { uiText } from '../shared/site-language';
import type { Country, VehicleType } from './types';

interface Props {
  countries: Country[];
  country?: Country;
  flagFor: (code: string) => string | undefined;
  branches: { code: VehicleType; label: string; disabled: boolean }[];
  type: VehicleType;
  icon: ReactNode;
  onCountry: (country: Country) => void;
  onType: (type: VehicleType) => void;
  filtered: boolean;
  searching: boolean;
}

function glyph(path: string, size = 18) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}
const arrow = glyph('m6 9 6 6 6-6', 15);

export default function MobileTreeControls(props: Props) {
  const [panel, setPanel] = useState<'search' | 'filter' | 'country' | null>(null);
  const picker = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const flag = props.country && props.flagFor(props.country.code);
  useEffect(() => {
    if (panel !== 'country') return;
    const outside = (event: Event) => {
      if (!picker.current?.contains(event.target as Node)) setPanel(null);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [panel]);
  const [full, setFull] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const branch = props.branches.find(item => item.code === props.type);
  useEffect(() => {
    const main = bar.current?.closest('main');
    if (panel === 'search') main?.querySelector<HTMLInputElement>('.filters input')?.focus({preventScroll:true});
    if (panel === 'filter') main?.querySelector('.mode-tabs .active')?.scrollIntoView({block:'nearest',inline:'center'});
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (panel === 'country') trigger.current?.focus();
      if (panel) setPanel(null);
      else setFull(false);
    };
    const close = () => setPanel(null);
    const view = main?.querySelector('.tree-viewport');
    // Closing moves the tree up: only once the tap has reached its card, or when the finger starts to scroll.
    view?.addEventListener('click', close, true);
    view?.addEventListener('pointercancel', close);
    window.addEventListener('keydown', escape);
    return () => {
      view?.removeEventListener('click', close, true);
      view?.removeEventListener('pointercancel', close);
      window.removeEventListener('keydown', escape);
    };
  }, [panel]);
  return <div className="mobile-tree-tools" ref={bar} data-panel={panel} data-full={full}>
    <button className="mt-expand" aria-label={uiText(full ? '退出全屏' : '全屏')} aria-pressed={full}
      onClick={() => setFull(!full)}>
      {glyph(full ? 'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6' : 'M9 3H4v5m11-5h5v5M4 16v5h5m11-5v5h-5')}
    </button>
    <div className="mt-country" ref={picker}>
      <button ref={trigger} aria-expanded={panel === 'country'}
        aria-label={uiText('国家选择') + ' ' + uiText(props.country?.name ?? '')}
        onClick={() => setPanel(panel === 'country' ? null : 'country')}>
        {flag && <img src={flag} alt="" />}
        <span>{uiText(props.country?.name)}</span>{arrow}
      </button>
      {panel === 'country' && <div className="mt-countries" role="group" aria-label={uiText('国家选择')}>
        {props.countries.map(item => <button key={item.code} aria-pressed={item.code === props.country?.code}
          onClick={() => {
            props.onCountry(item);
            setPanel(null);
            trigger.current?.focus({preventScroll:true});
          }}>
          <img src={props.flagFor(item.code)} alt="" />
          <span>{uiText(item.name)}</span>
        </button>)}
      </div>}
    </div>
    <label>
      {props.icon}<span>{uiText(branch?.label)}</span>{arrow}
      <select aria-label={uiText('兵种')} value={props.type}
        onChange={e => { props.onType(e.target.value as VehicleType); setPanel(null); }}>
        {props.branches.map(item => <option key={item.code} value={item.code} disabled={item.disabled}>{uiText(item.label)}</option>)}
      </select>
    </label>
    <button className="mt-search" aria-label={uiText('搜索载具')} aria-expanded={panel === 'search'}
      data-active={props.searching} onClick={() => setPanel(panel === 'search' ? null : 'search')}>
      {glyph('M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6')}
    </button>
    <button className="mt-filter" aria-expanded={panel === 'filter'} data-active={props.filtered}
      onClick={() => setPanel(panel === 'filter' ? null : 'filter')}>
      {glyph('M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0')}
      {uiText('筛选')}
    </button>
  </div>;
}
