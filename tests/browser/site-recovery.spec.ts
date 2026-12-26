import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // No mail, account changes or live API calls in these failure scenarios.
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.route('**/api/**', (route) => route.fulfill({ status: 503, json: {} }));
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
});

test('home keeps zero win rates, skips missing rates and avoids a null nation link', async ({
  page,
}) => {
  await page.route('**/api/stats/nation-winrates?*', (route) =>
    route.fulfill({
      json: {
        brackets: [
          {
            nations: [
              { nation: 'usa', winRate: 0 },
              { nation: 'china', winRate: null },
            ],
          },
        ],
        premiums: {
          vehicles: [
            { id: 'unknown', nation: null, name: 'Test Tank', winRate: 0, games: 31, wins: 0 },
          ],
        },
      },
    }),
  );
  await page.goto('/');
  await expect(page.locator('.home-winrates li')).toHaveCount(1);
  await expect(page.locator('.home-winrates li b')).toHaveText('0.0%');
  await expect(page.locator('.home-vehicles li a')).toHaveAttribute(
    'href',
    '/winrates/?view=tanks',
  );
});

test('tree index failure stays retryable after switching branches', async ({ page }) => {
  let offline = true;
  await page.route('**/vehicle-names-zh.json', (route) =>
    offline ? route.fulfill({ status: 503, json: {} }) : route.continue(),
  );
  await page.goto('/tree/');
  const retry = page.locator('.tree-viewport').getByText('重新加载');
  await expect(retry).toBeVisible();
  await page.locator('.branch-tabs button[aria-pressed=false]').first().click();
  await expect(page.locator('.tree-viewport')).toHaveAttribute('aria-busy', 'false');
  await expect(retry).toBeVisible();
  offline = false;
  await retry.click();
  await expect(page.locator('.vehicle-card').first()).toBeVisible();
});

test('market retries both missing listings and failed price history', async ({ page }) => {
  let listReady = false,
    pricesReady = false;
  await page.addInitScript(() => localStorage.setItem('wt-market-fav', '{}'));
  const item = {
    id: 1,
    name: 'Example',
    hash: 'item_1',
    appid: 1067,
    type: 'chest',
    color: null,
    firstSeen: 1700000000,
    spark: [],
    spark7: [],
    price: 1,
    buyPrice: null,
    depth: 1,
    buyDepth: 0,
    change24: null,
    change7d: null,
    vehicleType: null,
    country: null,
  };
  await page.route('**/api/market/overview', (route) =>
    route.fulfill({
      json: { status: { updating: false, lastRun: 1700000000 }, index: [] },
    }),
  );
  await page.route('**/api/market/items', (route) =>
    listReady
      ? route.fulfill({ json: { items: [item], firstRun: 1700000000 } })
      : route.fulfill({ status: 503, json: {} }),
  );
  await page.route('**/api/market/item?*', (route) =>
    pricesReady
      ? route.fulfill({ json: { item, ticks: 0, candles: [] } })
      : route.fulfill({ status: 503, json: {} }),
  );
  await page.goto('/market/');
  await expect(page.getByRole('alert').filter({ hasText: '行情数据加载失败' })).toBeVisible();
  listReady = true;
  await page.getByText('重新加载').click();
  await page.locator('.market-table tbody tr').click();
  await expect(page.locator('.market-detail')).toContainText('价格走势加载失败');
  pricesReady = true;
  await page.locator('.market-detail').getByText('重新加载').click();
  await expect(page.locator('.market-detail h2')).toHaveText('Example');
});

test('replays ignores invalid bookmark dates instead of silently shifting the query', async ({
  page,
}) => {
  await page.goto('/replays/?nickname=TestUser&from=2025-02-30&to=2025-03-04');
  const query = page.waitForRequest('**/api/replays?*');
  await page.getByRole('button', { name: '查询回放', exact: true }).click();
  const params = new URL((await query).url()).searchParams;
  expect(params.has('from')).toBe(false);
  expect(params.has('to')).toBe(true);
});

test('feedback keeps the input on activation and counts characters against the actual limit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('https://formsubmit.co/**', (route) =>
    route.fulfill({
      status: 403,
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: { success: false, message: 'Please activate your email' },
    }),
  );
  await page.goto('/feedback/');
  const field = page.locator('#feedback-content');
  await field.fill('    ');
  await expect(page.locator('.feedback-actions span')).toHaveText('4 / 4,000');
  const submit = page.locator('.feedback-actions button');
  await expect(submit).toBeDisabled();
  await field.fill('Mock feedback');
  await submit.click();
  await expect(page.locator('.feedback-panel [role=alert]')).toContainText('维护者确认开通');
  await expect(field).toHaveValue('Mock feedback');
  await expect(submit).toBeEnabled();
});

test('a failed account search hides previous actions and supports the same query again', async ({
  page,
}) => {
  const admin = {
    id: 'test-1',
    username: 'testadmin',
    role: 'admin',
    createdAt: '2026-01-01T00:00:00Z',
  };
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: admin } }));
  let failed = true;
  await page.route('**/api/accounts/users?*', (route) => {
    const q = new URL(route.request().url()).searchParams.get('q');
    return q && failed
      ? route.fulfill({ status: 503, json: { error: 'Test Error' } })
      : route.fulfill({
          json: {
            users: [{ ...admin, role: 'member', id: 'test-2', username: q || 'previous' }],
            total: 1,
          },
        });
  });
  await page.goto('/account/');
  const rows = page.locator('.account-user-row');
  await expect(rows).toContainText('previous');
  await page.fill('#user-search', 'next');
  const search = page.locator('.account-search button');
  await search.click();
  await expect(page.locator('.account-users [role=alert]')).toHaveText('Test Error');
  await expect(rows).toHaveCount(0);
  failed = false;
  await search.click();
  await expect(rows).toContainText('next');
});
