import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import catalogue from '../src/shared/public-pages.json';
import pages_zh_TW from '../src/shared/public-pages.zh-TW.json';
import pages_ru from '../src/shared/public-pages.ru.json';
import pages_de from '../src/shared/public-pages.de.json';
import pages_fr from '../src/shared/public-pages.fr.json';
import pages_es from '../src/shared/public-pages.es.json';
import pages_pt from '../src/shared/public-pages.pt.json';
import pages_pl from '../src/shared/public-pages.pl.json';
import pages_ja from '../src/shared/public-pages.ja.json';
import pages_ko from '../src/shared/public-pages.ko.json';
import {
  crawlerPattern,
  languageStorageKey,
  prefixedLocales,
  siteLocale,
  siteLocales,
  splitLanguagePath,
  traditionalChineseTag,
  type SiteLanguage,
} from '../src/shared/site-locales';

type PageText = { heading: string; title: string; description: string; intro?: string };
const site = 'https://wtwikiapp.com';
const pages: Record<string, PageText> = catalogue;
// Page titles and descriptions per language; English is the fallback for a missing entry.
const catalogues: Partial<Record<SiteLanguage, Record<string, PageText>>> = {
  'zh-TW': pages_zh_TW,
  ru: pages_ru,
  de: pages_de,
  fr: pages_fr,
  es: pages_es,
  pt: pages_pt,
  pl: pages_pl,
  ja: pages_ja,
  ko: pages_ko,
};
const pageText = (language: SiteLanguage, path: string) => catalogues[language]?.[path] ?? pages[path];
const indexName = (path: string) => path.slice(1) + 'index.html';
const escapeHtml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

function alternateLinks(path: string) {
  return siteLocales
    .map((locale) => `<link rel="alternate" hreflang="${locale.tag}" href="${site + locale.prefix + path}" />`)
    .join('\n    ');
}

// Runs in <head> of the Chinese pages, before anything is painted: a visitor whose chosen or browser
// language is not Simplified Chinese goes straight to that language's address. Search engine
// crawlers stay, so the Chinese pages remain indexable in Chinese.
const languageRedirect = `<script>
      (() => {
        try {
          if (${crawlerPattern}.test(navigator.userAgent)) return;
          const prefixes = ${JSON.stringify(Object.fromEntries(siteLocales.map((locale) => [locale.code, locale.prefix])))};
          const known = (value) => typeof value === 'string' && Object.hasOwn(prefixes, value);
          let language = new URL(location.href).searchParams.get('lang');
          if (!known(language) && language !== 'auto') {
            try { language = localStorage.getItem('${languageStorageKey}'); } catch { language = null; }
          }
          if (!known(language)) {
            language = 'en';
            for (const tag of navigator.languages?.length ? navigator.languages : [navigator.language]) {
              const parts = String(tag).toLowerCase().split(/[-_]/);
              const match = parts[0] === 'zh'
                ? (${traditionalChineseTag}.test(tag) ? 'zh-TW' : 'zh')
                : parts[0];
              if (known(match)) { language = match; break; }
            }
          }
          if (language !== 'zh') location.replace(prefixes[language] + location.pathname + location.search + location.hash);
        } catch {}
      })();
    </script>`;

function chineseHtml(html: string, path: string) {
  const withAlternates = html.replace(/^\s*<link rel="alternate" hreflang="[^"]*"[^>]*>/gm, '')
    .replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    ${languageRedirect}`)
    .replace('</head>', `  ${alternateLinks(path)}\n  </head>`);
  const languageLinks = prefixedLocales
    .filter((locale) => !withAlternates.includes(`href="${locale.prefix + path}"`))
    .map((locale) => `<a href="${locale.prefix + path}" lang="${locale.tag}">${locale.name}</a>`);
  if (!languageLinks.length) return withAlternates;
  // Its own list, not inside 功能入口: that one names the site's tools only.
  const languageNav = `<nav aria-label="网站语言"><ul>${languageLinks.map((link) => `<li>${link}</li>`).join('')}</ul></nav>`;
  const toolNav = /<nav aria-label="功能入口">[\s\S]*?<\/nav>/;
  if (toolNav.test(withAlternates)) return withAlternates.replace(toolNav, (nav) => nav + languageNav);
  // Inside #root, like the other pages' link lists: crawlers see it, React replaces it on mount.
  return withAlternates.includes('<div id="root">')
    ? withAlternates.replace('<div id="root">', `<div id="root">${languageNav}`)
    : withAlternates.replace('</body>', `  ${languageNav}\n  </body>`);
}

// Use the same labels before React mounts, including for visitors without JavaScript.
const fallbackLabels = new Map(prefixedLocales.map(({ code }) => {
  const strings = JSON.parse(readFileSync(resolve(`src/shared/site-messages.${code}.json`), 'utf8'));
  return [code, {
    tools: escapeHtml(strings['功能入口']),
    notice: escapeHtml(strings['本站为社区工具站，与游戏官方无隶属关系。交互工具需要启用 JavaScript。']),
    signIn: escapeHtml(strings['登录 / 注册']),
    mine: strings['我的账户'],
  }];
}));

function localizedHtml(html: string, path: string, language: SiteLanguage) {
  const locale = siteLocale(language);
  const page = pageText(language, path);
  const labels = fallbackLabels.get(language)!;
  const url = site + locale.prefix + path;
  const title = page.title + ' | WTWIKI';
  const links = Object.keys(pages).filter((href) => href !== path).map((href) =>
    `<li><a href="${locale.prefix + href}">${escapeHtml(pageText(language, href).heading)}</a></li>`);
  const otherLanguages = siteLocales.filter((other) => other.code !== language).map((other) =>
    `<li><a href="${other.prefix + path}" lang="${other.tag}">${other.name}</a></li>`);
  const structured = {
    '@context': 'https://schema.org',
    '@type': path === '/' ? 'WebSite' : 'WebPage',
    name: title,
    description: page.description,
    url,
    inLanguage: locale.tag,
  };
  const metadata = `<title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(page.description)}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="${url}" />
    ${alternateLinks(path)}
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="${locale.og}" />
    <meta property="og:site_name" content="WTWIKI War Thunder Tools" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(page.description)}" />
    <meta property="og:url" content="${url}" />
    <script type="application/ld+json">${JSON.stringify(structured).replaceAll('<', '\\u003c')}</script>`;
  // The account page has its title where the app puts it, so that nothing moves while the sign-in is checked.
  const account = path === '/account/';
  const fallback = `<div id="root">
      ${account ? '<div class="uid-page account-page"><main class="uid-main account-main" data-account="guest">' : '<main>'}
        ${account ? `<div class="uid-heading"><div><h1>${labels.signIn}</h1></div></div>` : `<h1>${escapeHtml(page.heading)}</h1>`}
        <p>${escapeHtml(page.description)}</p>
        ${page.intro ? `<p>${escapeHtml(page.intro)}</p>` : ''}
        <nav aria-label="${labels.tools}"><ul>${links.join('')}${otherLanguages.join('')}</ul></nav>
        <p>${labels.notice}</p>
      </main>${account ? '</div>' : ''}
    </div>${account ? `
    <script>try{if(localStorage.getItem("wt-signed-in")==="1"){const m=document.querySelector(".account-main");m.dataset.account="user";m.querySelector("h1").textContent=${JSON.stringify(labels.mine)}}}catch{}</script>` : ''}`;

  const root = /<div id="root">[\s\S]*<\/div>(?:\s*<script>try\{if\(localStorage\.getItem\("wt-signed-in"\)[\s\S]*?<\/script>)?/;
  if (!root.test(html)) throw new Error(`Missing app root for ${path}`);
  return html
    .replace('<html lang="zh-CN">', `<html lang="${locale.tag}">`)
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
        const { language, path: source } = splitLanguagePath(path);
        if (!Object.hasOwn(pages, source)) return next();
        try {
          const html = await readFile(resolve(server.config.root, indexName(source)), 'utf8');
          const page = language === 'zh' ? chineseHtml(html, source) : localizedHtml(html, source, language);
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
          for (const locale of prefixedLocales) {
            this.emitFile({ type: 'asset', fileName: locale.prefix.slice(1) + '/' + indexName(path), source: localizedHtml(html, path, locale.code) });
          }
        }
      },
    },
  };
}
