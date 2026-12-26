// The launcher lives in an open shadow root and can move without a window resize.
// Keep its saved position. Only yield to controls while the two rectangles intersect.
const controls = [
  'button', 'a[href]', 'input', 'textarea', 'select', 'summary', '[role=button]',
  '[role=link]', '[role=tab]', '[role=option]', '.market-table tbody tr',
].join(',');

export function installAssistantClearance() {
  if (!('IntersectionObserver' in window)) return;
  function mount() {
    const host = document.getElementById('wtwiki-chat');
    const button = host?.shadowRoot?.querySelector<HTMLElement>('[part~="fab"]');
    if (!host || !button) return false;
    const launcher = button;
    const style = document.createElement('style');
    style.textContent = '#wtwiki-chat[data-yield]:not([data-open])::part(fab){visibility:hidden;pointer-events:none}';
    document.head.append(style);

    let observer: IntersectionObserver | undefined;
    let margin = '';
    let frame = 0;
    const covered = new Set<Element>();
    const update = () => {
      if (launcher.matches('.mio-grab,.mio-carry,:active')) return;
      if (!covered.size) return host.removeAttribute('data-yield');
      const alternate = document.querySelector('.site-assistant-button')?.getClientRects().length ||
        document.querySelector('.site-menu-button')?.getClientRects().length;
      host.toggleAttribute('data-yield', !!alternate);
    };
    function measure() {
      frame = 0;
      if (launcher.matches('.mio-grab,.mio-carry,:active')) return;
      const r = launcher.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const next = [-r.top, r.right - document.documentElement.clientWidth,
        r.bottom - document.documentElement.clientHeight, -r.left].map(n => Math.ceil(n) + 'px').join(' ');
      if (next === margin) return update();
      margin = next;
      observer?.disconnect();
      covered.clear();
      observer = new IntersectionObserver((entries, source) => {
        if (source !== observer) return;
        for (const { target, isIntersecting, intersectionRect: rect } of entries) {
          if (isIntersecting && rect.width && rect.height && target.isConnected) covered.add(target);
          else covered.delete(target);
        }
        update();
      }, { rootMargin: margin, threshold: 0.000001 });
      document.querySelectorAll(controls).forEach(el => observer!.observe(el));
    }
    function queue() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    // Scrolling and layout changes are handled by the browser. Only register newly
    // rendered controls here, including results added after a search or page turn.
    new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches(controls)) observer?.observe(node);
          node.querySelectorAll(controls).forEach(el => observer?.observe(el));
        }
      }
      const count = covered.size;
      for (const el of covered) if (!el.isConnected) covered.delete(el);
      if (count !== covered.size || !host.hasAttribute('data-yield') && covered.size) update();
    }).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(queue).observe(launcher, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    new ResizeObserver(queue).observe(launcher);
    window.addEventListener('resize', queue);
    launcher.addEventListener('pointerup', queue);
    queue();
    return true;
  }
  if (mount()) return;
  const waiting = new MutationObserver(() => { if (mount()) waiting.disconnect(); });
  waiting.observe(document.documentElement, { childList: true, subtree: true });
}
