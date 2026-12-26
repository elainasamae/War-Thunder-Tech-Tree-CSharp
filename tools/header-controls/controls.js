// The live headers share a React theme select and a flag menu, including the older models page.
(() => {
  'use strict';

  function attach(header) {
    const actions = header.querySelector('.site-header-actions');
    const select = actions?.querySelector('.theme-control select');
    const language = actions?.querySelector('.site-language-button');
    const menu = actions?.querySelector('.site-menu-button');
    if (!language || !menu || !select?.querySelector('[value="light"]') || !select.querySelector('[value="dark"]')) return;

    const target = () => document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    function createSwitch() {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'wt-theme-switch';
      // Without the accompanying stylesheet, keep the native theme select usable.
      button.hidden = true;
      button.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="wt-sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/></g><path class="wt-moon" d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/></svg><span></span>';
      button.addEventListener('click', () => {
        // Leave persistence, theme-color and the page's change event to the existing control.
        select.value = target();
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
      return button;
    }

    function update() {
      const label = select.querySelector('option[value="' + target() + '"]').textContent;
      for (const button of header.querySelectorAll('.wt-theme-switch')) {
        button.title = label;
        button.setAttribute('aria-label', label);
        button.querySelector('span').textContent = label;
      }
    }

    language.closest('.site-language-control').before(createSwitch());
    header.setAttribute('data-wt-controls', '');
    function mountMobileSwitch() {
      const panel = header.querySelector('.site-menu-panel');
      if (panel && !panel.querySelector('.wt-theme-switch')) panel.prepend(createSwitch());
      update();
    }
    mountMobileSwitch();
    const panelObserver = new MutationObserver(mountMobileSwitch);
    panelObserver.observe(header, { childList: true });
    const themeObserver = new MutationObserver(update);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    // Keep the two popovers mutually exclusive using their existing React handlers.
    const expanded = button => button.getAttribute('aria-expanded') === 'true';
    const dismiss = event => {
      const button = event.target.closest?.('button');
      if (!button) return;
      if (button !== menu && !button.closest('.site-menu-panel') && expanded(menu)) menu.click();
      if (button !== language && expanded(language)) language.click();
    };
    header.addEventListener('click', dismiss, true);
    header.addEventListener('keydown', event => {
      if (event.target === language && ['ArrowUp', 'ArrowDown'].includes(event.key)) dismiss(event);
    }, true);
    return () => {
      panelObserver.disconnect();
      themeObserver.disconnect();
    };
  }

  // The header portal mounts asynchronously. Observe only its direct children once present.
  function start() {
    const root = document.getElementById('site-header-root');
    if (!root) return;
    bodyObserver.disconnect();
    let previous, dispose;
    const mount = () => {
      const header = root.querySelector('.site-header');
      if (header === previous) return;
      dispose?.();
      previous = header;
      dispose = header && !header.hasAttribute('data-wt-controls') ? attach(header) : undefined;
    };
    new MutationObserver(mount).observe(root, { childList: true });
    mount();
  }
  const bodyObserver = new MutationObserver(start);
  bodyObserver.observe(document.body, { childList: true });
  start();
})();
