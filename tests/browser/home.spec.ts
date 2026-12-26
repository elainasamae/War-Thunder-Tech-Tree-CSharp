import { expect, test } from '@playwright/test';
import { setTheme } from './theme-helper';

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

test('home is a light entry page; every tool link opens its own page and return home', async ({
  page,
}) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '战雷中文工具站', exact: true })).toBeVisible();
  // Five tiles with live figures and eight plain tools; the market has two tiles.
  await expect(page.locator('.home-tile')).toHaveCount(5);
  await expect(page.locator('.home-tools a')).toHaveCount(8);
  // The paint workshop is built on its own (tools/build-paint-preview.mjs), so only its address is checked.
  await expect(page.getByRole('link', { name: '3D 涂装绘画', exact: true })).toHaveAttribute('href', '/paint/');
  expect(requests.some((path) => /countries\.json|vehicle_names|trees\//.test(path))).toBe(false);
  const links = [
    ['科技树', '/tree/', '搜索载具'],
    ['战斗回放', '/replays/', '玩家近期回放'],
    ['胜率统计', '/winrates/', '胜率统计'],
    ['市场行情', '/market/', '市场行情'],
    ['导弹弹道', '/missiles/', '空空导弹 弹道'],
    ['载具模型', '/models/', '载具模型'],
    ['战场地图', '/map/', '战场地图'],
    ['拆包数据', '/gamedata/', '拆包数据'],
    ['UID 黑名单', '/blacklist/', '黑名单查询'],
    ['账户', '/account/', '登录 / 注册'],
  ];
  for (const [name, path, label] of links) {
    const link = page.locator('.home-main').getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', path);
    await link.click();
    // Tools may record their state in the query string (the shot simulator does).
    await expect(page).toHaveURL(new RegExp(path.replaceAll('/', '\\/') + '(\\?.*)?$'));
    if (path === '/tree/') {
      await expect(page.getByRole('textbox', { name: label, exact: true })).toBeVisible();
      await expect(page.getByText('本地数据已就绪')).toHaveCount(0);
      await expect(page.getByText(/游戏版本|非官方社区项目|War Thunder © Gaijin/)).toHaveCount(0);
    } else {
      await expect(page.getByRole('heading', { name: label, exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: '科技树', exact: true })).toHaveAttribute(
        'href',
        '/tree/',
      );
    }
    await page.getByRole('link', { name: '首页', exact: true }).click();
    await expect(page.getByRole('heading', { name: '战雷中文工具站', exact: true })).toBeVisible();
  }
});

test('home fits phone and desktop layouts, preserves the night theme, and supports keyboard links', async ({
  page,
}) => {
  await page.goto('/');
  await setTheme(page, 'dark');
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThanOrEqual(1);
    await expect(page.locator('.home-tile')).toHaveCount(5);
    const columns = await page
      .locator('.home-tools')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(width <= 760 ? 1 : width < 1280 ? 4 : 8);
  }
  await page.reload();
  // Start tabbing once the page has mounted: before that the plain fallback list (hidden while
  // the script loads) is all there is, and React replaces it.
  await expect(page.getByRole('link', { name: 'WTWIKI 首页' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: '收起侧栏' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'WTWIKI 首页' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '首页', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    page.locator('.site-header-nav').getByRole('link', { name: '科技树', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/tree\/(\?|$)/);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
