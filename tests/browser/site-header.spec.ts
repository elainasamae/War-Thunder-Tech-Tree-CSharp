import { expect, test } from '@playwright/test';
import { siteLocales } from '../../src/shared/site-locales';
import { setTheme } from './theme-helper';

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

const pages = [
  ['/', '首页'],
  ['/tree/', '科技树'],
  ['/replays/', '战斗回放'],
  // The player statistics are a tab of the win rates, which stays marked.
  ['/player/', '胜率统计'],
  ['/winrates/', '胜率统计'],
  ['/market/', '市场行情'],
  ['/missiles/', '导弹弹道'],
  ['/missiles/3d/', '导弹弹道'],
  ['/models/', '载具模型'],
  ['/map/', '战场地图'],
  ['/gamedata/', '拆包数据'],
  ['/blacklist/', 'UID 黑名单'],
  ['/account/', '账户'],
] as const;
const listed = ([path]: readonly [string, string]) => path !== '/missiles/3d/' && path !== '/player/';
const labels = pages.filter(listed).map(([, label]) => label);
const destinations = pages
  .filter(listed)
  .map(([path]) => path)
  .sort();

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
});

test('every page lists every destination side by side and marks the current one', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let reference: unknown;
  for (const [path, current] of pages) {
    await page.goto(path);
    await expect(page.locator('.site-header')).toHaveCount(1);
    const nav = page.locator('.site-header-nav');
    await expect(nav.getByRole('link')).toHaveText(labels);
    expect(
      await nav
        .locator('a')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')).sort()),
    ).toEqual(destinations);
    await expect(nav.locator('[aria-current="page"]')).toHaveText(current);
    await expect(nav.locator('[aria-current="page"]')).toBeVisible();
    await expect(page.getByRole('button', { name: '页面导航', exact: true })).toBeHidden();
    const box = (await page.locator('.site-header').boundingBox())!;
    const theme = (await page.locator('.site-header .theme-control').boundingBox())!;
    const geometry = { box, theme };
    reference ??= geometry;
    expect(geometry).toEqual(reference);
    expect(box.x).toBe(0);
  }
});

for (const width of [1200, 1280, 1366, 1920]) {
  test(`all links stand between the brand and the theme control at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/market/');
    const nav = page.locator('.site-header-nav');
    expect(await nav.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
    const brand = (await page.locator('.site-brand').boundingBox())!;
    const theme = (await page.locator('.site-header .theme-control').boundingBox())!;
    for (const link of await nav.getByRole('link').all()) {
      const box = (await link.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(brand.y + brand.height);
      expect(box.y + box.height).toBeLessThanOrEqual(theme.y);
      expect(box.x + box.width).toBeLessThanOrEqual(216);
    }
  });
}

test('the header has the same layout in every language at the same width', async ({ page }) => {
  test.setTimeout(120000);
  for (const locale of siteLocales) {
    for (const width of [390, 768, 1024, 1279, 1280, 1366, 1440, 1600, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(locale.prefix + '/market/');
      await page.locator('.site-header-actions').waitFor();
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const layout = await page.evaluate(() => {
        const nav = document.querySelector('.site-header-nav') as HTMLElement;
        const actions = document.querySelector('.site-header-actions')!.getBoundingClientRect();
        const side = getComputedStyle(nav).display !== 'none';
        return {
          side,
          menu: getComputedStyle(document.querySelector('.site-menu-button')!).display !== 'none',
          fits: !side || (nav.scrollWidth <= nav.clientWidth && nav.lastElementChild!.getBoundingClientRect().bottom <= actions.top),
          inside: actions.right <= document.documentElement.clientWidth,
        };
      });
      expect(layout, `${locale.code} ${width}`).toEqual({ side: width >= 1280, menu: width < 1280, fits: true, inside: true });
    }
  }
});

for (const width of [320, 390, 768, 1024]) {
  test(`narrow header collapses links into a dismissible menu at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    for (const [path] of pages) {
      await page.goto(path);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(1);
      const button = page.getByRole('button', { name: '页面导航', exact: true });
      const menu = page.locator('#site-menu-panel');
      await expect(page.locator('.site-header-nav')).toBeHidden();
      await button.click();
      // On phones the feedback link moves from the header into the menu.
      const phone = width <= 420;
      await expect(menu.getByRole('link')).toHaveText(phone ? [...labels, '反馈'] : labels);
      expect(
        await menu
          .locator('a:visible')
          .evaluateAll((links) => links.map((link) => link.getAttribute('href')).sort()),
      ).toEqual(phone ? [...destinations, '/feedback/'].sort() : destinations);
      await expect(menu.getByRole('link')).toHaveCount(phone ? 12 : 11);
      const panel = (await menu.boundingBox())!;
      expect(panel.x).toBeGreaterThanOrEqual(0);
      expect(panel.x + panel.width).toBeLessThanOrEqual(width);
      await button.press('Escape');
      await expect(menu).toBeHidden();
      await expect(button).toBeFocused();
    }
  });
}

test('header stays pinned while scrolling and remains clickable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 580 });
  for (const path of ['/', '/missiles/', '/blacklist/', '/gamedata/']) {
    await page.goto(path);
    if (await page.evaluate(() => document.documentElement.scrollHeight > innerHeight)) {
      await page.evaluate(() => window.scrollTo(0, 350));
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
      await expect.poll(async () => (await page.locator('.site-header').boundingBox())!.y).toBe(0);
    }
    await setTheme(page, 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: '页面导航', exact: true }).click();
    await page.locator('#site-menu-panel').getByRole('link', { name: '首页', exact: true }).click();
    await expect(page.getByRole('heading', { name: '战雷中文工具站', exact: true })).toBeVisible();
  }
});

test('the menu closes on outside click and when the window grows to desktop width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto('/market/');
  const toggle = page.getByRole('button', { name: '页面导航', exact: true });
  await toggle.click();
  await expect(page.locator('#site-menu-panel')).toBeVisible();
  const panel = (await page.locator('#site-menu-panel').boundingBox())!;
  expect(panel.y + panel.height).toBeLessThanOrEqual(500);
  await page.mouse.click(2, 300);
  await expect(page.locator('#site-menu-panel')).toBeHidden();
  await toggle.click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('#site-menu-panel')).toBeHidden();
  await page.locator('.site-header-nav').getByRole('link', { name: '科技树', exact: true }).click();
  await expect(page).toHaveURL(/\/tree\/(\?|$)/);
  await expect(page.locator('.vehicle-card').first()).toBeVisible();
});

test('mobile menu survives page autofocus and closes when keyboard focus leaves it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/market/');
  await page.getByRole('button', { name: '页面导航', exact: true }).click();
  const menu = page.locator('#site-menu-panel');
  await page.getByRole('heading', { name: '市场行情', level: 1 }).evaluate((heading) => {
    heading.tabIndex = -1;
    heading.focus();
  });
  // Eleven pages plus the feedback link, which moves into the menu on phones.
  await expect(menu.getByRole('link')).toHaveCount(12);
  await menu.getByRole('link', { name: '反馈', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(menu).toBeHidden();
});

test('the tech tree fills the space beside the sidebar on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tree/');
  await expect(page.locator('.vehicle-card').first()).toBeVisible();
  const header = (await page.locator('.site-header').boundingBox())!;
  const shell = (await page.locator('.app-shell').boundingBox())!;
  expect(Math.abs(shell.x - (header.x + header.width))).toBeLessThanOrEqual(1);
  expect(shell.y).toBe(0);
  expect(Math.abs(shell.y + shell.height - 900)).toBeLessThanOrEqual(1);
});

test('the sidebar folds to icons, names them on hover and stays folded on the next page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/winrates/');
  const sidebar = page.locator('#site-header-root'), toggle = page.locator('.site-sidebar-toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(async () => (await sidebar.boundingBox())?.width).toBe(60);
  await page.locator('.site-header-nav a[href$="/market/"]').hover();
  await expect(page.locator('.site-sidebar-tip')).toBeVisible();
  await page.goto('/feedback/');
  await expect.poll(async () => (await sidebar.boundingBox())?.width).toBe(60);
  await page.setViewportSize({ width: 1000, height: 900 });
  await expect(toggle).toBeHidden();
});
