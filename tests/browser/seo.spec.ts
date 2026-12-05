import { expect, test } from '@playwright/test';

test('public pages are discoverable without JavaScript and use distinct canonical URLs', async ({ browser, request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain('Sitemap: https://wtwiki.pw/sitemap.xml');
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml.match(/<loc>/g)).toHaveLength(12);
  expect(xml).not.toContain('https://wtwiki.pw/account/');
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const titles = new Set<string>();
  for (const path of ['/', '/tree/', '/replays/', '/player/', '/winrates/', '/missiles/', '/missiles/3d/', '/blacklist/', '/account/', '/gamedata/']) {
    const response = await page.goto('http://127.0.0.1:4173' + path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://wtwiki.pw' + path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', path === '/account/' ? 'noindex, follow' : 'index, follow, max-image-preview:large');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('navigation', { name: '功能入口' }).getByRole('link')).toHaveCount(7);
    titles.add(await page.title());
  }
  expect(titles.size).toBe(10);
  await context.close();
});

test('React replaces the initial page introduction without duplicate content', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '战雷中文工具站', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.locator('.home-card')).toHaveCount(10);
});
