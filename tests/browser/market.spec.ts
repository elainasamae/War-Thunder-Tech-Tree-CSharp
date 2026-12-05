import { expect, test } from '@playwright/test';

const now = Math.floor(Date.now() / 1000);
const spark = (from: number, to: number) => Array.from({ length: 48 }, (_, i) => from + ((to - from) * i) / 47);
const item = (
  id: number,
  name: string,
  price: number | null,
  change24: number | null,
  type: string | null = null,
  country: string | null = null,
  vehicleType: string | null = null,
) => ({
  id,
  name,
  hash: `item_${id}`,
  color: 'd2413a',
  icon: null,
  firstSeen: now - 3 * 86400,
  price,
  buyPrice: price === null ? null : price * 0.8,
  depth: 5,
  buyDepth: 2,
  change24,
  change7d: change24 === null ? null : change24 * 2,
  spark: spark(1, 2),
  spark7: spark(2, 1).slice(0, 43),
  type,
  country,
  vehicleType,
});
const overview = {
  game: { appid: 1067, name: 'War Thunder' },
  status: { updating: true, lastRun: now - 120, nextRun: now + 780, items: 3 },
  index: [
    { ts: now - 2 * 86400, idx: 1000, items: 3, up: 0, down: 0, flat: 3 },
    { ts: now - 86400, idx: 1010, items: 3, up: 2, down: 1, flat: 0 },
    { ts: now - 120, idx: 1030.3, items: 3, up: 2, down: 1, flat: 0 },
  ],
};
const items = {
  generated: now,
  firstRun: now - 2 * 86400,
  items: [
    item(1, '虎式坦克涂装', 12.5, 10, 'skin', 'germany', 'tank'),
    item(2, '黄金箱', 3, -20, 'chest'),
    item(3, '稀有贴花', null, null, 'decal', 'usa'),
    item(4, 'F-16XL（美国）', 38, null, 'aircraft', 'usa'),
    item(5, 'F-16A 涂装', 1.2, null, 'skin', 'usa', 'aircraft'),
  ],
};
const candles = Array.from({ length: 30 }, (_, i) => ({
  time: Math.floor((now - (30 - i) * 3600) / 3600) * 3600,
  open: 10 + i * 0.1,
  high: 10.5 + i * 0.1,
  low: 9.8 + i * 0.1,
  close: 10.2 + i * 0.1,
  buy: 9 + i * 0.1,
  depth: 5,
  buyDepth: 2,
}));

test('market quotes rank by change, keep favourites and open a price chart', async ({ page }) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
  await page.route('**/api/market/overview', (route) => route.fulfill({ json: overview }));
  await page.route('**/api/market/items', (route) => route.fulfill({ json: items }));
  await page.route('**/api/market/icon?*', (route) =>
    route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') }),
  );
  await page.route('**/api/market/item?*', (route) =>
    route.fulfill({ json: { item: { id: 1, name: '虎式坦克涂装', hash: 'item_1', appid: 1067, icon: null, firstSeen: now }, ticks: 30, candles } }),
  );
  await page.goto('/market/');
  await expect(page.getByRole('heading', { name: '市场行情', level: 1 })).toBeVisible();
  await expect(page.locator('.market-index strong')).toHaveText('1030.30');
  await expect(page.locator('.market-name')).toHaveText(['虎式坦克涂装', '黄金箱', '稀有贴花', 'F-16XL（美国）', 'F-16A 涂装']);
  await expect(page.locator('.market-name .market-thumb img').first()).toBeVisible();
  await page.getByRole('button', { name: '跌幅榜' }).click();
  await expect(page.locator('.market-name')).toHaveText(['黄金箱']);
  await page.getByRole('button', { name: '全部', exact: true }).click();
  await page.getByRole('button', { name: '加入自选' }).first().click();
  await page.getByRole('button', { name: '自选 ★' }).click();
  await expect(page.locator('.market-name')).toHaveText(['虎式坦克涂装']);
  await page.reload();
  await page.getByRole('button', { name: '自选 ★' }).click();
  await expect(page.locator('.market-name')).toHaveText(['虎式坦克涂装'], { timeout: 10000 });
  await page.locator('.market-table tbody tr').first().click();
  await expect(page).toHaveURL(/[?&]item=1/);
  await expect(page.getByRole('heading', { name: '虎式坦克涂装', level: 2 })).toBeVisible();
  await expect(page.locator('.market-price-chart canvas').first()).toBeVisible();
  await expect(page.getByRole('link', { name: '在官方市场打开 ↗' })).toHaveAttribute('href', 'https://trade.gaijin.net/market/1067/item_1');
  await page.getByRole('button', { name: '红涨绿跌' }).click();
  await expect(page.locator('.market-page')).toHaveClass(/green-up/);
  await page.screenshot({ path: 'artifacts/market/market-desktop.png', fullPage: true });
});

test('market items filter by kind, the vehicle a skin is for, and nation', async ({ page }) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
  await page.route('**/api/market/overview', (route) => route.fulfill({ json: overview }));
  await page.route('**/api/market/items', (route) => route.fulfill({ json: items }));
  await page.route('**/api/market/icon?*', (route) => route.abort());
  await page.goto('/market/');
  const kinds = page.getByRole('group', { name: '商品类型' });
  const names = page.locator('.market-name');
  await expect(kinds.getByRole('button')).toHaveText(['全部5', '载具1', '涂装2', '贴花1', '箱子1']);
  await kinds.getByRole('button', { name: /^涂装/ }).click();
  await expect(names).toHaveText(['虎式坦克涂装', 'F-16A 涂装']);
  // Skins split by the vehicle they are for.
  const branches = page.getByRole('group', { name: '载具类型' });
  await expect(branches.getByRole('button')).toHaveText(['全部', '陆战1', '空战1']);
  await branches.getByRole('button', { name: /^空战/ }).click();
  await expect(names).toHaveText(['F-16A 涂装']);
  await branches.getByRole('button', { name: '全部', exact: true }).click();
  await page.getByRole('combobox', { name: '国家' }).selectOption('germany');
  await expect(names).toHaveText(['虎式坦克涂装']);
  // The choice stays after a reload; one vehicle branch only shows no branch row.
  await page.reload();
  await expect(names).toHaveText(['虎式坦克涂装']);
  await page.getByRole('combobox', { name: '国家' }).selectOption('all');
  await kinds.getByRole('button', { name: /^载具/ }).click();
  await expect(names).toHaveText(['F-16XL（美国）']);
  await expect(page.getByRole('group', { name: '载具类型' })).toHaveCount(0);
  await kinds.getByRole('button', { name: /^全部/ }).click();
  await expect(names).toHaveCount(5);
});
