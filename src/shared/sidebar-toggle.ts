import { installAssistantClearance } from './assistant-clearance';

// The left sidebar (from 1280px, workbench-theme.css) folds to a rail of icons. The state is <html data-sidebar="collapsed">
// and is remembered; an inline line in every page's head sets it before the first paint. No framework: the live pages
// load this file as a script of its own.
const KEY = 'wt-sidebar';
const labels: Record<string, [collapse: string, expand: string]> = {
  zh: ['收起侧栏', '展开侧栏'], 'zh-TW': ['收合側欄', '展開側欄'], en: ['Collapse sidebar', 'Expand sidebar'],
  ru: ['Свернуть боковую панель', 'Развернуть боковую панель'], de: ['Seitenleiste einklappen', 'Seitenleiste ausklappen'],
  fr: ['Réduire la barre latérale', 'Déplier la barre latérale'], es: ['Contraer la barra lateral', 'Expandir la barra lateral'],
  pt: ['Recolher a barra lateral', 'Expandir a barra lateral'], pl: ['Zwiń panel boczny', 'Rozwiń panel boczny'],
  ja: ['サイドバーを折りたたむ', 'サイドバーを展開'], ko: ['사이드바 접기', '사이드바 펼치기'],
};

export function installSidebarToggle() {
  const page = document.documentElement;
  if (page.dataset.sidebarToggle !== undefined) return;
  page.dataset.sidebarToggle = '';
  installAssistantClearance();
  const collapsed = () => page.dataset.sidebar === 'collapsed';
  const show = (value: boolean) => { if (value) page.dataset.sidebar = 'collapsed'; else delete page.dataset.sidebar; };
  try { show(localStorage.getItem(KEY) === 'collapsed'); } catch { /* Not remembered in a private window. */ }

  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'site-sidebar-toggle' });
  button.setAttribute('aria-controls', 'site-header-root');
  button.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/><path class="site-sidebar-arrow" d="m16 9.5-2.5 2.5 2.5 2.5"/></svg>';
  const label = () => {
    const lang = page.lang, own = labels[lang] ?? labels[/^zh-(?:TW|HK|Hant)/i.test(lang) ? 'zh-TW' : lang.slice(0, 2)] ?? labels.en;
    button.setAttribute('aria-label', own[collapsed() ? 1 : 0]);
    button.setAttribute('aria-expanded', String(!collapsed()));
  };

  // Names beside the icons. One element for all, on the body: the rail may not clip it.
  const tip = Object.assign(document.createElement('div'), { className: 'site-sidebar-tip', hidden: true });
  tip.setAttribute('aria-hidden', 'true');
  let target: HTMLElement | null = null;
  const leave = () => {
    if (target?.dataset.tipTitle !== undefined) { target.title = target.dataset.tipTitle; delete target.dataset.tipTitle; }
    target = null;
    tip.hidden = true;
  };
  const enter = (event: Event) => {
    const element = event.target instanceof Element ? event.target.closest<HTMLElement>('.site-sidebar-toggle,.site-brand,.site-header-nav a,.site-assistant-button,.site-feedback-link,.wt-theme-switch,.theme-control,.site-language-button') : null;
    if (element === target) return;
    leave();
    if (!element || (element !== button && !collapsed()) || !matchMedia('(min-width: 1280px)').matches || element.getAttribute('aria-expanded') === 'true' && element !== button) return;
    if (event.type === 'focusin' && !element.matches(':focus-visible')) return;
    target = element;
    const text = element === button ? button.getAttribute('aria-label') : element.title || element.textContent?.trim();
    // The browser's own tooltip would show the same name a second time.
    if (element.title) { element.dataset.tipTitle = element.title; element.removeAttribute('title'); }
    tip.textContent = element.matches('.site-brand') ? element.getAttribute('aria-label') : text ?? '';
    tip.hidden = !tip.textContent;
    const box = element.getBoundingClientRect(), rail = document.getElementById('site-header-root')!.getBoundingClientRect();
    tip.style.top = `${Math.round(box.top + box.height / 2)}px`;
    tip.style.left = `${Math.round(rail.right + 8)}px`;
  };

  button.addEventListener('click', () => {
    leave();
    show(!collapsed());
    label();
    try { localStorage.setItem(KEY, collapsed() ? 'collapsed' : 'open'); } catch { /* This visit only. */ }
    // Maps, charts and 3D views that measure the window only.
    window.dispatchEvent(new Event('resize'));
  });
  label();
  new MutationObserver(label).observe(page, { attributes: true, attributeFilter: ['lang'] });

  const mount = () => {
    const root = document.getElementById('site-header-root');
    if (!root) return false;
    root.prepend(button);
    document.body.append(tip);
    for (const type of ['pointerover', 'focusin']) root.addEventListener(type, enter);
    for (const type of ['pointerleave', 'focusout', 'click']) root.addEventListener(type, leave);
    return true;
  };
  if (!mount()) {
    // The header's script creates its root when it runs.
    const observer = new MutationObserver(() => { if (mount()) observer.disconnect(); });
    observer.observe(page, { childList: true, subtree: true });
  }
}
