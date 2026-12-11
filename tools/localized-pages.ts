import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import catalogue from '../src/shared/public-pages.json';

const site = 'https://wtwiki.pw';
const pages: Record<string, { heading: string; title: string; description: string; intro?: string }> = catalogue;
const indexName = (path: string) => path.slice(1) + 'index.html';
const escapeHtml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

function alternateLinks(path: string) {
  return `<link rel="alternate" hreflang="zh-CN" href="${site + path}" />
    <link rel="alternate" hreflang="en" href="${site}/en${path}" />`;
}

function chineseHtml(html: string, path: string) {
  const withAlternates = html.replace(/^\s*<link rel="alternate" hreflang="(?:zh-CN|en)"[^>]*>/gm, '')
    .replace('</head>', `  ${alternateLinks(path)}\n  </head>`);
  const englishLink = `<a href="/en${path}" lang="en">English</a>`;
  if (withAlternates.includes(`href="/en${path}"`)) return withAlternates;
  if (withAlternates.includes('</ul>')) return withAlternates.replace('</ul>', `<li>${englishLink}</li></ul>`);
  // Inside #root, like the other pages' link lists: crawlers see it, React replaces it on mount.
  const languageNav = `<nav aria-label="网站语言">${englishLink}</nav>`;
  return withAlternates.includes('<div id="root">')
    ? withAlternates.replace('<div id="root">', `<div id="root">${languageNav}`)
    : withAlternates.replace('</body>', `  ${languageNav}\n  </body>`);
}

function englishHtml(html: string, path: string) {
  const page = pages[path];
  const url = site + '/en' + path;
  const title = page.title + ' | WTWIKI';
  const links = Object.entries(pages).filter(([href]) => href !== path).map(([href, entry]) =>
    `<li><a href="/en${href}">${escapeHtml(entry.heading)}</a></li>`);
  const structured = {
    '@context': 'https://schema.org',
    '@type': path === '/' ? 'WebSite' : 'WebPage',
    name: title,
    description: page.description,
    url,
    inLanguage: 'en',
  };
  const metadata = `<title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(page.description)}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="${url}" />
    ${alternateLinks(path)}
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:site_name" content="WTWIKI War Thunder Tools" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(page.description)}" />
    <meta property="og:url" content="${url}" />
    <script type="application/ld+json">${JSON.stringify(structured).replaceAll('<', '\\u003c')}</script>`;
  const fallback = `<div id="root">
      <main>
        <h1>${escapeHtml(page.heading)}</h1>
        <p>${escapeHtml(page.description)}</p>
        ${page.intro ? `<p>${escapeHtml(page.intro)}</p>` : ''}
        <nav aria-label="WTWIKI tools"><ul>${links.join('')}<li><a href="${path}" lang="zh-CN">简体中文</a></li></ul></nav>
        <p>WTWIKI is a community project. Enable JavaScript to use the interactive tool.</p>
      </main>
    </div>`;

  const root = /<div id="root">[\s\S]*?<\/div>/;
  if (!root.test(html)) throw new Error(`Missing app root for ${path}`);
  return html
    .replace('<html lang="zh-CN">', '<html lang="en">')
    .replace(/^\s*<(?:link rel="(?:canonical|alternate)"|meta (?:name="(?:description|robots|msvalidate\.01)"|property="og:))[^>]*>/gm, '')
    .replace(/\s*<title>[^<]*<\/title>/, '')
    .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, '')
    .replace('</head>', `  ${metadata}\n  </head>`)
    .replace(root, () => fallback);
}

export function localizedPages(): Plugin {
  return {
    name: 'wtwiki-localized-pages',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const url = new URL(request.url ?? '/', 'http://localhost');
        const path = url.pathname.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');
        const english = path.startsWith('/en/');
        const source = english ? path.slice(3) : path;
        if (!Object.hasOwn(pages, source)) return next();
        try {
          const html = await readFile(resolve(server.config.root, indexName(source)), 'utf8');
          const page = english ? englishHtml(html, source) : chineseHtml(html, source);
          response.setHeader('Content-Type', 'text/html; charset=utf-8');
          response.end(await server.transformIndexHtml(url.pathname, page));
        } catch (error) {
          next(error);
        }
      });
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        for (const path of Object.keys(pages)) {
          const entry = bundle[indexName(path)];
          if (!entry || entry.type !== 'asset' || typeof entry.source !== 'string') {
            this.error(`Missing HTML for ${path}`);
            continue;
          }
          const html = entry.source;
          entry.source = chineseHtml(html, path);
          this.emitFile({ type: 'asset', fileName: 'en/' + indexName(path), source: englishHtml(html, path) });
        }
      },
    },
  };
}
