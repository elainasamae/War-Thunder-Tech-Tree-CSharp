import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { prepareSiteLanguage } from './site-language';

export function renderSite(content: ReactNode) {
  const root = createRoot(document.getElementById('root')!);
  void prepareSiteLanguage()
    .catch((error: unknown) => {
      // Keep the page available if a browser cannot load the language bundle.
      document.documentElement.lang = 'zh-CN';
      console.error('WTWIKI language bundle could not be loaded', error);
    })
    .then(() => root.render(content));
}
