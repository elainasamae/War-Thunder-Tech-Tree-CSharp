import { test, expect } from '@playwright/test';
const owner = { id: 'owner', username: 'admin', role: 'admin', createdAt: '2026-10-03T00:00:00Z' };
const safeStatus = {
  configured: true,
  updatedAt: '2026-10-03T06:00:00Z',
  checkedAt: '2026-10-03T06:10:00Z',
  code: 'AUTH_EXPIRED',
  storageError: false,
};
test('the installer download is served as a real ZIP from the built static output', async ({ request }) => {
  const response = await request.get('/downloads/replay-sync.zip');
  expect(response.status()).toBe(200);
  const bytes = await response.body();
  expect(bytes.subarray(0, 4).toString('hex')).toBe('504b0304');
  expect(bytes.length).toBeGreaterThan(5000);
});
test('owner updates authorization only on confirmed save; mobile/dark layout never persists the cookie', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: owner } }));
  await page.route('**/api/accounts/users?*', (route) =>
    route.fulfill({ json: { users: [owner], total: 1 } }),
  );
  let attempts = 0;
  await page.route('**/api/replays/admin/session', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: safeStatus });
    const body = route.request().postDataJSON();
    expect(body.cookie).toBe('identity_sid=fixture-browser-secret');
    attempts++;
    return attempts === 1
      ? route.fulfill({ status: 503, json: { error: '官网登录态已过期，请重新登录。' } })
      : route.fulfill({ json: { ...safeStatus, code: 'OK' } });
  });
  await page.goto('/account/#replay-session');
  const panel = page.locator('#replay-session');
  await expect(panel.getByText('需要重新登录官网', { exact: true })).toBeVisible();
  await page.getByLabel('新的官网登录态').fill('identity_sid=fixture-browser-secret');
  await panel.getByRole('button', { name: '验证并保存授权' }).click();
  await expect(panel.getByRole('alert')).toContainText('已过期');
  await expect(page.getByLabel('新的官网登录态')).toHaveValue(
    'identity_sid=fixture-browser-secret',
  );
  await expect(panel.getByText('授权已验证并保存。')).toHaveCount(0);
  await panel.getByRole('button', { name: '验证并保存授权' }).click();
  await expect(panel.getByText('授权已验证并保存。')).toBeVisible();
  await expect(page.getByLabel('新的官网登录态')).toHaveValue('');
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('dark');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })),
  ).not.toContain('fixture-browser-secret');
  await panel.screenshot({ path: 'artifacts/replays/authorization-mobile.png' });
});
test('delegated administrators do not load or display the owner authorization panel', async ({
  page,
}) => {
  let calls = 0;
  await page.route('**/api/accounts/session', (route) =>
    route.fulfill({ json: { user: { ...owner, username: 'delegated_admin' } } }),
  );
  await page.route('**/api/accounts/users?*', (route) =>
    route.fulfill({ json: { users: [], total: 0 } }),
  );
  await page.route('**/api/replays/admin/session', (route) => {
    calls++;
    return route.fulfill({ json: safeStatus });
  });
  await page.goto('/account/');
  await expect(page.getByRole('heading', { name: 'delegated_admin', exact: true })).toBeVisible();
  await expect(page.locator('#replay-session')).toHaveCount(0);
  expect(calls).toBe(0);
});

test('owner sees a paired helper and can revoke it without clearing the official session', async ({
  page,
}) => {
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: owner } }));
  await page.route('**/api/accounts/users?*', (route) =>
    route.fulfill({ json: { users: [owner], total: 1 } }),
  );
  await page.route('**/api/replays/admin/session', (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({ json: { ...safeStatus, sync: { connected: true, lastAt: null } } });
    expect(route.request().postDataJSON()).toEqual({ action: 'revoke-sync' });
    return route.fulfill({ json: { ...safeStatus, sync: { connected: false, lastAt: null } } });
  });
  await page.goto('/account/');
  await page.getByRole('button', { name: '撤销同步助手' }).click();
  await expect(page.getByText('同步助手权限已撤销。', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '撤销同步助手' })).toHaveCount(0);
  await expect(page.getByText('需要重新登录官网', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '下载同步助手（Edge / Chrome）' })).toHaveAttribute(
    'href',
    '/downloads/replay-sync.zip',
  );
});
