import { localizedSiteHref, uiText } from './site-language';
import { Crosshair, Menu, X } from 'lucide-react';
import { LanguagePicker } from './LanguagePicker';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SiteNavigation } from './SiteNavigation';
import { installGlassTabs } from './glass-tabs';
import { installSidebarToggle } from './sidebar-toggle';
import { ThemeControl } from './theme';
import { useClickStars } from './useClickStars';
import './site-header.css';
import './header-feedback.css';
import './workbench-theme.css';

// One body-level host keeps the bar full width and sticky regardless of the
// padding or overflow of each page's own wrapper.
const headerRoot =
  document.getElementById('site-header-root') ??
  Object.assign(document.createElement('div'), { id: 'site-header-root' });
if (!headerRoot.isConnected) document.body.prepend(headerRoot);
installSidebarToggle();
installGlassTabs();

/** The single top bar every page renders: brand, site links and theme switch. */
export function SiteHeader({ current }: { current: string }) {
  useClickStars();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    // Same breakpoint as the CSS that shows the links side by side, in every language.
    const wide = window.matchMedia('(min-width: 1280px)');
    const close = () => wide.matches && setOpen(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    wide.addEventListener('change', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      wide.removeEventListener('change', close);
    };
  }, [open]);

  return createPortal(
    <header
      className="site-header"
      ref={container}
      onKeyDown={(event) => {
        // Only keyboard navigation dismisses on focus leaving the header.
        // A page finishing its async load may focus its heading independently.
        if (event.key === 'Tab')
          requestAnimationFrame(() => {
            if (!container.current?.contains(document.activeElement)) setOpen(false);
          });
      }}
    >
      <div className="site-header-inner">
        <a href={localizedSiteHref('/')} className="site-brand" aria-label={uiText("WTWIKI 首页")}>
          <span className="site-brand-mark">
            <Crosshair size={18} aria-hidden="true" />
          </span>
          <span className="site-brand-text">
            <b>WTWIKI</b>
            <small>{uiText("战争雷霆中文工具站")}</small>
          </span>
        </a>
        <SiteNavigation current={current} className="site-header-nav" />
        <div className="site-header-actions">
          <a
            className="site-feedback-link"
            href={localizedSiteHref('/feedback/')}
            aria-label={uiText("网站反馈")}
            aria-current={current === '/feedback/' ? 'page' : undefined}
            onClick={current === '/feedback/' ? event => event.preventDefault() : undefined}
          >{uiText("反馈")}</a>
          <ThemeControl />
          <LanguagePicker />
          <button
            ref={trigger}
            type="button"
            className="site-menu-button"
            aria-label={uiText("页面导航")}
            aria-expanded={open}
            aria-controls="site-menu-panel"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {open && (
        <div id="site-menu-panel" className="site-menu-panel">
          <SiteNavigation current={current} showFeedback />
        </div>
      )}
    </header>,
    headerRoot,
  );
}
