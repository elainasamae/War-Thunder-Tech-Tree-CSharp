import { expect, test, type Page } from '@playwright/test';
import { siteLocales } from '../../src/shared/site-locales';
import fs from 'node:fs';

// Read as a file: Playwright loads this spec as an ES module, where a bare JSON import fails on Node 22+.
const publicPages: Record<string, { heading: string; title: string; description: string }> =
  JSON.parse(fs.readFileSync('src/shared/public-pages.json', 'utf8'));

// The header's language picker: a button showing the current language's flag, and a list of
// every language with its flag.
const languageButton = (page: Page) => page.locator('.site-language-button');
async function chooseLanguage(page: Page, code: string, buttonName?: string) {
  const button = buttonName ? page.getByRole('button', { name: buttonName }) : languageButton(page);
  await button.click();
  await page.locator(`.site-language-menu [role="option"][data-language="${code}"]`).click();
}

test('public pages are discoverable without JavaScript and use distinct canonical URLs', async ({ browser, request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain('Sitemap: https://wtwikiapp.com/sitemap.xml');
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml.match(/<loc>/g)).toHaveLength(Object.keys(publicPages).length * siteLocales.length);
  for (const path of Object.keys(publicPages)) {
    for (const locale of siteLocales) expect(xml).toContain(`<loc>https://wtwikiapp.com${locale.prefix}${path}</loc>`);
  }
  expect(xml).not.toContain('https://wtwikiapp.com/account/');
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const titles = new Set<string>();
  for (const path of ['/', '/tree/', '/replays/', '/player/', '/winrates/', '/missiles/', '/missiles/3d/', '/blacklist/', '/account/', '/gamedata/']) {
    const response = await page.goto('http://127.0.0.1:4173' + path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://wtwikiapp.com' + path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', path === '/account/' ? 'noindex, follow' : 'index, follow, max-image-preview:large');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // Each page lists its own tools: the built page keeps exactly the links its source page has,
    // so nothing (such as language links) is added to this list at build time.
    const source = fs.readFileSync(`pages${path}index.html`, 'utf8');
    const toolNav = source.match(/<nav aria-label="功能入口">([\s\S]*?)<\/nav>/)?.[1] ?? '';
    const toolLinks = toolNav.match(/<a\s/g)?.length ?? 0;
    expect(toolLinks).toBeGreaterThan(0);
    await expect(page.getByRole('navigation', { name: '功能入口' }).getByRole('link')).toHaveCount(toolLinks);
    titles.add(await page.title());
  }
  expect(titles.size).toBe(10);
  await context.close();
});

test('React replaces the initial page introduction without duplicate content', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '战雷中文工具站', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.locator('.home-tile, .home-tools a')).toHaveCount(11);
});

test('public tools have English search metadata and reciprocal alternate URLs', async ({ request }) => {
  await Promise.all(Object.entries(publicPages).map(async ([path, meta]) => {
    const [english, chinese] = await Promise.all([request.get('/en' + path), request.get(path)]);
    expect(english.ok() && chinese.ok()).toBe(true);
    expect(await english.text()).toContain(`<link rel="canonical" href="https://wtwikiapp.com/en${path}"`);
    expect(await english.text()).toContain(`hreflang="zh-CN" href="https://wtwikiapp.com${path}"`);
    expect(await english.text()).toContain(`<h1>${meta.heading}</h1>`);
    expect(await chinese.text()).toContain(`hreflang="en" href="https://wtwikiapp.com/en${path}"`);
  }));
});

test('the English battle map has its own searchable address and opens the map in English', async ({ baseURL, browser, request }) => {
  const englishUrl = 'https://wtwikiapp.com/en/map/';
  const chineseUrl = 'https://wtwikiapp.com/map/';
  const title = 'War Thunder Ground & Air Maps and Battle Replays | WTWIKI';
  const [english, chinese] = await Promise.all([request.get('/en/map/'), request.get('/map/')]);
  expect(english.ok() && chinese.ok()).toBe(true);
  expect(await english.text()).toContain('<html lang="en">');
  expect(await chinese.text()).toContain(`hreflang="en" href="${englishUrl}"`);
  const context = await browser.newContext({ baseURL, locale: 'zh-CN' });
  try {
    const page = await context.newPage();
    await page.goto('/en/map/?type=air-replay', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveTitle(title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', englishUrl);
    await expect(page.locator('link[hreflang="zh-CN"]')).toHaveAttribute('href', chineseUrl);
    await expect(page.getByRole('button', { name: 'Air Maps & Replays' })).toHaveAttribute('aria-pressed', 'true');
    await chooseLanguage(page, 'zh', 'Website language: English');
    await expect(page).toHaveURL(/\/map\/\?type=air-replay$/);
    await expect(page.getByRole('button', { name: '空战回放', exact: true })).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await context.close();
  }
});

test('every site language has its own address with its own page text', async ({ baseURL, browser, request }) => {
  for (const locale of siteLocales.filter((entry) => entry.prefix)) {
    const response = await request.get(locale.prefix + '/tree/');
    expect(response.ok()).toBe(true);
    const html = await response.text();
    expect(html).toContain(`<html lang="${locale.tag}">`);
    expect(html).toContain(`<link rel="canonical" href="https://wtwikiapp.com${locale.prefix}/tree/"`);
    expect(html).toContain(`<meta property="og:locale" content="${locale.og}" />`);
    expect(html).toContain('hreflang="zh-CN" href="https://wtwikiapp.com/tree/"');
  }
  const context = await browser.newContext({ baseURL, locale: 'zh-CN' });
  try {
    const page = await context.newPage();
    await page.goto('/ru/tree/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await chooseLanguage(page, 'de', 'Язык сайта: Русский');
    await expect(page).toHaveURL(/\/de\/tree\/(\?|$)/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  } finally {
    await context.close();
  }
});

test('automatic language sends a visitor to their language address before the page paints', async ({ baseURL, browser }) => {
  const visitor = await browser.newContext({ baseURL, locale: 'de-DE' });
  try {
    const page = await visitor.newPage();
    await page.goto('/winrates/?from=test');
    await expect(page).toHaveURL(/\/de\/winrates\/\?from=test/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await chooseLanguage(page, 'zh', 'Sprache der Website: Deutsch');
    await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/winrates\/\?from=test/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  } finally {
    await visitor.close();
  }
  const crawler = await browser.newContext({ baseURL, locale: 'en-US', userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' });
  try {
    const page = await crawler.newPage();
    await page.goto('/tree/');
    await expect(page).toHaveURL(/\/tree\/(\?|$)/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  } finally {
    await crawler.close();
  }
});

test('language picker reflects each browser language and translated navigation fits the header', async ({ browser, baseURL }) => {
  test.setTimeout(60000);
  for (const locale of siteLocales) {
    const context = await browser.newContext({ baseURL, locale: locale.tag, viewport: { width: 1600, height: 900 } });
    try {
      const page = await context.newPage();
      await page.addInitScript(() => localStorage.setItem('wt-site-language', 'auto'));
      await page.goto('/?from=home#tools');
      const select = languageButton(page);
      await expect(select).toHaveAttribute('data-language', locale.code);
      await expect(select.locator('img.site-flag')).toHaveJSProperty('complete', true);
      await select.click();
      const options = page.locator('.site-language-menu [role="option"]');
      await expect(options).toHaveCount(siteLocales.length);
      await expect(options.locator('img.site-flag')).toHaveCount(siteLocales.length);
      await expect(page.locator('.site-language-menu [aria-selected="true"]')).toHaveAttribute('data-language', locale.code);
      await page.keyboard.press('Escape');
      await expect(page.locator('.site-language-menu')).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe(locale.prefix + '/');
      expect(new URL(page.url()).search + new URL(page.url()).hash).toBe('?from=home#tools');
      await expect(page.locator('html')).toHaveAttribute('lang', locale.tag);
      await expect(page.locator('.home-tile, .home-tools a')).toHaveCount(11);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const fits = await page.locator('.site-header-nav').evaluate(nav =>
        nav.scrollWidth <= nav.clientWidth &&
        nav.lastElementChild!.getBoundingClientRect().bottom <= document.querySelector('.site-header-actions')!.getBoundingClientRect().top
      );
      expect(fits, locale.code).toBe(true);
      await page.setViewportSize({ width: 360, height: 760 });
      await expect(select).toBeInViewport({ ratio: 1 });
      await page.locator('.site-menu-button').click();
      expect(await page.locator('.site-menu-panel').evaluate(el => el.scrollWidth <= el.clientWidth), locale.code).toBe(true);
    } finally {
      await context.close();
    }
  }
});

test('a manual choice persists until the browser language is selected again', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: 'de-AT' });
  try {
    const page = await context.newPage();
    const picker = languageButton(page);
    await page.goto('/');
    await expect(picker).toHaveAttribute('data-language', 'de');
    await chooseLanguage(page, 'fr');
    await expect(page).toHaveURL(/\/fr\/$/);
    await page.goto('/');
    await expect(picker).toHaveAttribute('data-language', 'fr');
    await chooseLanguage(page, 'de');
    await expect(page).toHaveURL(/\/de\/$/);
    await expect(picker).toHaveAttribute('data-language', 'de');
    expect(await page.evaluate(() => localStorage.getItem('wt-site-language'))).toBeNull();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'languages', { value: ['ja-JP'] });
      window.dispatchEvent(new Event('languagechange'));
    });
    await expect(page).toHaveURL(/\/ja\/$/);
    await expect(picker).toHaveAttribute('data-language', 'ja');
    await expect(page.locator('.home-tools a[href="/account/?lang=ja"]')).toHaveCount(1);
  } finally {
    await context.close();
  }
});

test('an explicit language survives navigation when preferences cannot be stored', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: 'fr-CA' });
  try {
    await context.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } });
    });
    const page = await context.newPage();
    await page.goto('/en/');
    const picker = languageButton(page);
    await expect(picker).toHaveAttribute('data-language', 'en');
    await chooseLanguage(page, 'zh');
    await expect(picker).toHaveAttribute('data-language', 'zh');
    await expect(page.locator('.home-tools a[href="/map/?lang=zh"]')).toHaveCount(1);
    await page.locator('.home-tools a[href="/map/?lang=zh"]').click();
    await expect(page).toHaveURL(/\/map\/\?lang=zh/);
    await expect(picker).toHaveAttribute('data-language', 'zh');
  } finally {
    await context.close();
  }
});
