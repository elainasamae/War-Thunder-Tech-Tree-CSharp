import { expect, test } from '@playwright/test';

const tank = (id: string, name: string, nation: string, wins: number, games: number) => ({
  id,
  name,
  nation,
  br: 12.7,
  image: `https://static.encyclopedia.warthunder.com/slots/${id}.png`,
  wins,
  games,
  winRate: games ? wins / games : null,
});
// As the server sends it: tanks by win rate, whatever their number of games.
const data = {
  updated_at: '2026-10-21T12:00:00.000Z',
  mode: 'ground_realistic',
  month: '2026-10',
  months: ['2026-10', '2026-09'],
  from: '2026-10-01',
  to: '2026-10-21',
  brackets: [
    {
      id: 'all',
      label: '全部',
      min: 1,
      max: 99,
      battles: 6,
      nations: [
        { nation: 'germany', wins: 12, games: 20, winRate: 0.6 },
        { nation: 'usa', wins: 8, games: 20, winRate: 0.4 },
      ],
    },
    { id: '10+', label: '10.0+', min: 10, max: 99, battles: 6, nations: [] },
  ],
  tanks: {
    battles: 40,
    pending: [tank('germ_leopard_2a8', '豹 2A8', 'germany', 0, 0), tank('sw_leopard_2a8no', '豹 2A8NO', 'sweden', 0, 0)],
    vehicles: [
      tank('jp_type_10', '10 式', 'japan', 3, 4),
      tank('germ_leopard_2a7v', '豹 2A7V', 'germany', 40, 70),
      tank('ussr_t_80bvm', 'T-80BVM', 'ussr', 55, 110),
      tank('us_m1a2_sep2_abrams', 'M1A2 SEPv2', 'usa', 30, 66),
    ],
  },
};

// Air realistic battles: nations only.
const air = {
  ...data,
  brackets: [
    {
      id: 'all',
      label: '全部',
      min: 1,
      max: 99,
      battles: 9,
      nations: [
        { nation: 'usa', wins: 30, games: 50, winRate: 0.6 },
        { nation: 'ussr', wins: 20, games: 50, winRate: 0.4 },
        { nation: 'sweden', wins: 5, games: 10, winRate: 0.5 },
      ],
    },
  ],
  tanks: { battles: 0, vehicles: [] },
};

test('win rates switch between ground nations, the main battle tank ranking and air nations', async ({ page }) => {
  await page.route(/^https:\/\/(?!static\.encyclopedia\.warthunder\.com\/)/, (route) => route.abort());
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
  const requested: string[] = [];
  await page.route('**/api/stats/nation-winrates**', (route) => {
    const url = new URL(route.request().url());
    requested.push(url.search);
    const selected = url.searchParams.get('month') === '2026-09' ? { ...data, month: '2026-09', tanks: { ...data.tanks, pending: [] } } : data;
    return route.fulfill({ json: url.searchParams.get('mode') === 'air' ? air : selected });
  });
  await page.goto('/winrates/');
  await expect(page.getByRole('heading', { name: '胜率统计', level: 1 })).toBeVisible();
  await expect(page.locator('.wr-grid tbody th')).toHaveText(['10.0+']);
  await page.getByRole('button', { name: '空战系别' }).click();
  await expect(page).toHaveURL(/\/winrates\/\?view=air$/);
  await expect(page.locator('.wr-grid thead th')).toHaveCount(11);
  // Back to ground: the data already read is reused.
  await page.getByRole('button', { name: '陆战系别' }).click();
  await expect(page.locator('.wr-grid tbody th')).toHaveText(['10.0+']);
  expect(requested).toEqual(['', '?mode=air']);
  await page.getByRole('button', { name: '主战坦克 12.0+' }).click();
  await expect(page).toHaveURL(/\/winrates\/\?view=tanks$/);
  // Ranked from 30 games by win rate; fewer games are listed below without a rank.
  const ranked = page.locator('ol.winrate-tanks li');
  await expect(ranked.locator('.winrate-tank b')).toHaveText(['豹 2A7V', 'T-80BVM', 'M1A2 SEPv2']);
  await expect(ranked.locator('.winrate-rank')).toHaveText(['1', '2', '3']);
  await expect(ranked.first().locator('strong')).toHaveText('57.1%');
  await expect(ranked.first().locator('.winrate-tank small')).toContainText('德国 · 12.7');
  await expect(ranked.first().locator('.winrate-tank-image img')).toHaveAttribute('src', /\/slots\/germ_leopard_2a7v\.png$/);
  await expect(page.locator('ul.winrate-tanks:not(.winrate-pending) li .winrate-tank b')).toHaveText(['10 式战车']);
  const pending = page.locator('.winrate-pending li');
  await expect(pending.locator('.winrate-tank b')).toHaveText(['豹 2A8', '豹 2A8NO']);
  await expect(pending.locator('strong')).toHaveText(['待统计', '待统计']);
  await expect(pending.locator('.winrate-bar')).toHaveCount(0);
  await expect(pending.locator('.winrate-rank')).toHaveText(['–', '–']);
  // The theme hides the heading timestamp. The sample period stays visible inside the panel.
  await expect(page.locator('.winrate-meta[role=status]')).toContainText(/数据更新于 .*2026/);
  await expect(page.locator('.winrate-tank-meta')).toBeVisible();
  const period = await page.evaluate(({ from, to }) =>
    new Intl.DateTimeFormat(document.documentElement.lang, { month: 'short', day: 'numeric' })
      .formatRange(new Date(from + 'T12:00:00'), new Date(to + 'T12:00:00')), data);
  await expect(page.locator('.winrate-tank-meta')).toContainText(period);
  const image = await ranked.first().locator('.winrate-tank-image img').boundingBox();
  expect(image!.width).toBeLessThanOrEqual(60);
  expect(image!.height).toBeLessThanOrEqual(30);
  await page.screenshot({ path: 'artifacts/winrates/tanks-desktop.png', fullPage: true });
  // The view survives a reload, also on a phone.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator('ol.winrate-tanks li')).toHaveCount(3);
  await expect(page.locator('.winrate-pending li')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/winrates/tanks-mobile.png', fullPage: true });
  await page.getByLabel('统计月份').selectOption('2026-09');
  await expect(page.locator('.winrate-pending')).toHaveCount(0);
  await page.getByLabel('统计月份').selectOption('2026-10');
  await expect(page.locator('.winrate-pending li')).toHaveCount(2);
});

test('the heatmap distinguishes missing samples from losses and shows all BR steps on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(/^https:\/\//, route => route.abort());
  await page.route('**/api/accounts/session', route => route.fulfill({ json: { user: null } }));
  await page.route('**/api/stats/nation-winrates**', route => {
    const isAir = route.request().url().includes('mode=air');
    const source = isAir ? air : data;
    const top = isAir ? 15 : 14;
    const heatmap = {
      ranges: Array.from({ length: top }, (_, i) => ({
        min: i + 1, max: Math.min(i + 1.7, top), battles: i ? 0 : source.brackets[0].battles,
        nations: i ? [] : source.brackets[0].nations,
      })),
      ratings: Array.from({ length: (top - 1) * 3 + 1 }, (_, i) => ({
        br: Math.round((1 + i / 3) * 10) / 10, battles: i === 1 ? 1 : 0,
        nations: i === 1 ? [{ nation: 'usa', games: 2, wins: 0, winRate: 0 }] : [],
      })),
    };
    return route.fulfill({ json: { ...source, heatmap } });
  });
  await page.goto('/winrates/');
  const rows = page.locator('.wr-grid tbody tr');
  await expect(rows).toHaveCount(14);
  await expect(rows.first().locator('button')).toHaveText(['40.0%', '60.0%']);
  await page.getByRole('button', { name: '逐档权重' }).click();
  await expect(rows).toHaveCount(40);
  await expect(rows.first().locator('th')).toHaveText('1.0');
  await expect(rows.first().locator('td').first()).toHaveText('—');
  await expect(rows.last().locator('th')).toHaveText('14.0');
  await rows.nth(1).getByText('0.0%', { exact: true }).click();
  await expect(page.getByRole('tooltip')).toContainText('美国 · BR 1.3 · 0.0% · 胜 0 / 2 人次');
  await page.getByRole('button', { name: '空战系别' }).click();
  await expect(rows).toHaveCount(43);
  await expect(rows.last().locator('th')).toHaveText('15.0');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('nation win rates and player statistics are tabs of one header entry', async ({ page }) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
  await page.route('**/api/stats/nation-winrates**', (route) => route.fulfill({ json: data }));
  await page.goto('/winrates/');
  const tabs = page.getByRole('navigation', { name: '胜率统计' });
  await expect(tabs.getByRole('link')).toHaveText(['各系胜率', '玩家数据']);
  await expect(tabs.locator('[aria-current="page"]')).toHaveText('各系胜率');
  await tabs.getByRole('link', { name: '玩家数据' }).click();
  await expect(page).toHaveURL(/\/player\/$/);
  await expect(page.getByRole('heading', { name: '玩家数据', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: '胜率统计' }).locator('[aria-current="page"]')).toHaveText('玩家数据');
  // The header keeps the one win-rate entry marked on the player page.
  await expect(page.locator('.site-header-nav [aria-current="page"]')).toHaveText('胜率统计');
});
