import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.route('**/api/**', (route) => route.fulfill({ status: 503, json: {} }));
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
  page.on('pageerror', (error) => {
    throw error;
  });
});

for (const [file, json] of [
  ['countries.json', { countries: [null] }],
  ['vehicle-names-zh.json', { groups: {} }],
  ['usa-ground.json', { country_code: 'usa', vehicle_type: 'ground', vehicles: [null] }],
  ['usa-ground.json', { country_code: 'usa', vehicle_type: 'ground', vehicles: [] }],
  ['usa-ground.json', { country_code: 'germany', vehicle_type: 'ground', vehicles: [] }],
] as const) {
  test(`tree retries a malformed response for ${file} ${JSON.stringify(json)}`, async ({
    page,
  }) => {
    let broken = true;
    await page.route('**/' + file, (route) =>
      broken ? route.fulfill({ json }) : route.continue(),
    );
    await page.goto('/tree/?country=usa&type=ground');
    const retry = page.locator('.tree-viewport [role=alert] button');
    await expect(retry).toBeVisible();
    broken = false;
    await retry.click();
    await expect(page.locator('[data-vehicle-id="us_m2a4"]').first()).toBeVisible();
  });
}

test('cross-tree search still opens a result when another nation is incomplete', async ({
  page,
}) => {
  await page.route('**/germany-ground.json', (route) =>
    route.fulfill({ json: { country_code: 'germany', vehicle_type: 'ground', vehicles: [null] } }),
  );
  await page.goto('/en/tree/?country=usa&type=ground');
  await expect(page.locator('.vehicle-card').first()).toBeVisible();
  await page.locator('.search-field input').fill('ussr_t_35');
  await page.locator('.found-elsewhere button').first().press('Enter');
  await expect(page).toHaveURL(/\/en\/tree\/\?.*vehicle=ussr_t_35(?:&|$)/);
});

const quote = {
  id: 7,
  name: 'Sample',
  hash: 'sample',
  appid: 1067,
  type: 'chest',
  firstSeen: 1700000000,
  price: 1,
  buyPrice: null,
  depth: 1,
  buyDepth: 0,
  change24: 1,
  change7d: null,
  spark: [null, 1],
  spark7: [],
};
async function market(page: Page) {
  await page.route('**/api/market/overview', (route) =>
    route.fulfill({ json: { status: { updating: false, lastRun: 1700000000 }, index: [] } }),
  );
  await page.route('**/api/market/items', (route) => route.fulfill({ json: { items: [quote] } }));
}

test('market price history opens with the keyboard without toggling favourites', async ({
  page,
}) => {
  await market(page);
  await page.route('**/api/market/item?*', (route) =>
    route.fulfill({ json: { item: quote, ticks: 0, candles: [] } }),
  );
  await page.goto('/market/');
  const star = page.locator('tbody .market-star');
  await star.focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('.market-name :focus')).toHaveText('Sample');
  await page.keyboard.press('Enter');
  await expect(page.locator('.market-detail h2')).toHaveText('Sample');
  await expect(star).not.toHaveClass(/\bon\b/);
  await page.keyboard.press('Escape');
  await expect(page).not.toHaveURL(/item=7/);
});

test('market rejects a nonnumeric quote and retries the same sample', async ({ page }) => {
  await market(page);
  await page.route(
    '**/api/market/items',
    (route) => route.fulfill({ json: { items: [{ ...quote, change24: '3' }] } }),
    { times: 1 },
  );
  await page.goto('/market/');
  await page.getByRole('alert').getByText('重新加载').click({ timeout: 5000 });
  await expect(page.locator('.market-name')).toHaveText('Sample');
});

test('broken candles leave the market list available while the chart retries', async ({ page }) => {
  await market(page);
  let broken = true;
  await page.route('**/api/market/item?*', (route) =>
    route.fulfill({ json: { item: quote, ticks: 1, candles: broken ? [null] : [] } }),
  );
  await page.goto('/market/');
  await page.locator('.market-name').click();
  await expect(page.locator('.market-detail [role=alert]')).toContainText('价格走势加载失败');
  await expect(page.locator('.market-name')).toHaveText('Sample');
  broken = false;
  await page.locator('.market-detail').getByText('重新加载').click();
  await expect(page.locator('.market-detail h2')).toHaveText('Sample');
});

const admin = { id: 'test', role: 'admin', username: 'manager', createdAt: '2026-01-01T00:00:00Z' };
test('account session rejects an incomplete administrator and can be rechecked', async ({
  page,
}) => {
  await page.route(
    '**/api/accounts/session',
    (route) => route.fulfill({ json: { user: { role: 'admin' } } }),
    { times: 1 },
  );
  await page.goto('/account/');
  await expect(page.locator('.account-main > [role=alert]')).toBeVisible();
  await expect(page.locator('.account-users')).toHaveCount(0);
  await page.getByText('重新检查登录状态').click();
  await expect(page.locator('.account-main > [role=alert]')).toHaveCount(0);
});

test('an empty login response cannot trigger the return redirect', async ({ page }) => {
  await page.route('**/api/accounts/login', (route) => route.fulfill({ json: {} }));
  await page.goto('/account/?returnTo=%2Ftree%2F');
  await page.getByLabel('用户名', { exact: true }).fill('test_member');
  await page.getByLabel('密码', { exact: true }).fill('example' + Date.now());
  await page.getByRole('button', { name: '登录账户' }).click();
  await expect(page.locator('.account-main > [role=alert]')).toBeVisible();
  await expect(page).toHaveURL(/\/account\//);
  await expect(page.getByLabel('用户名', { exact: true })).toHaveValue('test_member');
});

test('account administration keeps the requested language, query and anchor', async ({ page }) => {
  await page.route('**/api/accounts/session', (route) =>
    route.fulfill({ json: { user: { ...admin, role: 'editor' } } }),
  );
  await page.goto('/account/?lang=en');
  await expect(page.locator('.account-profile a.uid-primary')).toHaveAttribute(
    'href',
    '/en/blacklist/?manage=1#manage',
  );
});

test('an invalid account row cannot replace the list with unusable actions', async ({ page }) => {
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: admin } }));
  let broken = true;
  await page.route('**/api/accounts/users?*', (route) =>
    route.fulfill({ json: { users: [broken ? null : admin], total: 1 } }),
  );
  await page.goto('/account/');
  await expect(page.locator('.account-users [role=alert]')).toBeVisible();
  await expect(page.locator('.account-user-row')).toHaveCount(0);
  broken = false;
  await page.locator('.account-search button').click();
  await expect(page.locator('.account-user-row')).toContainText('manager');
});

for (const path of ['/', '/en/']) {
  test(`home retains valid win rates beside incomplete records on ${path}`, async ({ page }) => {
    await page.route('**/api/stats/nation-winrates?*', (route) =>
      route.fulfill({
        json: {
          brackets: [
            { nations: [null, { nation: 'usa', winRate: 0 }, { nation: 'china', winRate: 2 }] },
          ],
          premiums: {
            vehicles: [
              null,
              { id: 'test', name: 'Example', wins: 15, games: 30, winRate: 0.5 },
              { id: 'other', name: 'Broken', games: 31, wins: 15, winRate: 0.5, br: 'invalid' },
            ],
          },
        },
      }),
    );
    await page.goto(path);
    await expect(page.locator('.home-winrates li')).toHaveCount(1);
    await expect(page.locator('.home-vehicles li span')).toHaveText('Example');
    await expect(page.locator('.home-vehicles li a')).toHaveAttribute(
      'href',
      path + 'winrates/?view=tanks',
    );
  });
}
