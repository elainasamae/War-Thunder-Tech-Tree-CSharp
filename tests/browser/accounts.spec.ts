import { expect, test } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.route('**/api/market/admin', (route) =>
    route.fulfill({
      json: { configured: false, updatedAt: null, expiresAt: null, state: 'no_token', lastRun: null, nextRun: null, lastError: null, items: 0 },
    }),
  );
  await page.route('**/api/player-profile/admin', (route) =>
    route.fulfill({ json: { configured: false, updatedAt: null, expiresAt: null, lastTest: null } }),
  );
  await page.route('**/api/replays/admin/session', (route) =>
    route.fulfill({
      json: {
        configured: false,
        updatedAt: null,
        checkedAt: null,
        code: 'UNCHECKED',
        storageError: false,
      },
    }),
  );
});
const admin = {
  id: 'admin-test-id',
  username: 'admin',
  role: 'admin',
  createdAt: '2026-10-03T00:00:00Z',
};
const member = {
  id: 'member-test-id',
  username: 'test_member',
  role: 'member',
  createdAt: '2026-10-03T00:00:00Z',
};
test('mobile registration opens an ordinary account and persists across reload without storing browser passwords', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let user: typeof member | null = null;
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user } }));
  await page.route('**/api/accounts/register', (route) => {
    expect(route.request().postDataJSON()).toEqual({
      username: member.username,
      password: 'test_password_123',
    });
    user = member;
    return route.fulfill({ status: 201, json: { user } });
  });
  await page.goto('/account/');
  await page.getByRole('button', { name: '注册账户', exact: true }).click();
  await page.getByLabel('用户名', { exact: true }).fill(member.username);
  await page.getByLabel('密码', { exact: true }).fill('test_password_123');
  await page.getByLabel('确认密码', { exact: true }).fill('test_password_123');
  await page.getByRole('button', { name: '创建账户' }).click();
  await expect(page.getByRole('heading', { name: member.username, exact: true })).toBeVisible();
  await expect(page.getByText('普通用户', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '用户权限' })).not.toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: member.username, exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })),
  ).not.toContain('test_password');
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('dark');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  await page.screenshot({ path: 'artifacts/accounts/member-mobile.png', fullPage: true });
});
test('admin grants and revokes roles while the protected admin has no mutation controls', async ({
  page,
}) => {
  let role = 'member';
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: admin } }));
  await page.route('**/api/accounts/users?*', (route) =>
    route.fulfill({ json: { users: [admin, { ...member, role }], total: 2, page: 1 } }),
  );
  await page.route('**/api/accounts/users/*/role', (route) => {
    if (route.request().url().includes(admin.id))
      return route.fulfill({ status: 409, json: { error: '至少需要保留一位管理员。' } });
    role = route.request().postDataJSON().role;
    return route.fulfill({ json: { user: { ...member, role } } });
  });
  await page.goto('/account/');
  await page.getByLabel('test_member 的权限').selectOption('editor');
  await page
    .locator('.account-user-row')
    .filter({ hasText: member.username })
    .getByRole('button', { name: '保存权限' })
    .click();
  await expect(page.locator('.account-users .uid-admin-success')).toContainText('黑名单维护者');
  await expect(page.getByLabel('test_member 的权限')).toHaveValue('editor');
  await page.getByLabel('test_member 的权限').selectOption('member');
  await page
    .locator('.account-user-row')
    .filter({ hasText: member.username })
    .getByRole('button', { name: '保存权限' })
    .click();
  await expect(page.locator('.account-users .uid-admin-success')).toContainText('普通用户');
  const protectedRow = page
    .locator('.account-user-row')
    .filter({ has: page.getByText('admin', { exact: true }) });
  await expect(protectedRow).toContainText('固定管理员 · 受保护');
  await expect(protectedRow.getByRole('combobox')).toHaveCount(0);
  await expect(protectedRow.getByRole('button')).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  await page.screenshot({ path: 'artifacts/accounts/admin-mobile.png', fullPage: true });
});

test('admin deletes another user only after confirmation and a successful response', async ({
  page,
}) => {
  let removed = false,
    calls = 0;
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: admin } }));
  await page.route('**/api/accounts/users?*', (route) =>
    route.fulfill({
      json: { users: removed ? [admin] : [admin, member], total: removed ? 1 : 2, page: 1 },
    }),
  );
  await page.route(`**/api/accounts/users/${member.id}`, (route) => {
    expect(route.request().method()).toBe('DELETE');
    calls++;
    if (calls === 1)
      return route.fulfill({ status: 503, json: { error: '账号服务暂时不可用，请稍后重试。' } });
    removed = true;
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto('/account/');
  const row = page.locator('.account-user-row').filter({ hasText: member.username });
  await row.getByRole('button', { name: '删除用户' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(member.username);
  await dialog.getByRole('button', { name: '取消' }).click();
  expect(calls).toBe(0);
  await row.getByRole('button', { name: '删除用户' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(calls).toBe(0);
  await row.getByRole('button', { name: '删除用户' }).click();
  await dialog.getByRole('button', { name: '确认删除' }).click();
  await expect(page.getByRole('alert')).toContainText('暂时不可用');
  await expect(row).toBeVisible();
  await expect(page.locator('.account-users .uid-admin-success')).toHaveCount(0);
  await row.getByRole('button', { name: '删除用户' }).click();
  await page.setViewportSize({ width: 320, height: 740 });
  await expect(dialog).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  await dialog.getByRole('button', { name: '确认删除' }).click();
  await expect(row).toHaveCount(0);
  await expect(page.locator('.account-users .uid-admin-success')).toContainText('已删除');
  await expect(page.getByText('1 个账号', { exact: true })).toBeVisible();
});
test('failed login keeps the username and cannot show an account or successful login', async ({
  page,
}) => {
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
  await page.route('**/api/accounts/login', (route) =>
    route.fulfill({ status: 401, json: { error: '用户名或密码不正确。' } }),
  );
  await page.goto('/account/');
  await page.getByLabel('用户名', { exact: true }).fill('test_member');
  await page.getByLabel('密码', { exact: true }).fill('incorrect_password');
  await page.getByRole('button', { name: '登录账户' }).click();
  await expect(page.getByRole('alert')).toContainText('用户名或密码不正确');
  await expect(page.getByLabel('用户名', { exact: true })).toHaveValue('test_member');
  await expect(page.getByRole('heading', { name: '我的账户' })).not.toBeVisible();
});

test('account service errors remain clear of the form and a successful retry clears them', async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    let unavailable = true;
    await page.route('**/api/accounts/session', (route) =>
      route.fulfill(
        unavailable
          ? { status: 503, json: { error: '账号服务暂时不可用，请稍后重试。' } }
          : { json: { user: null } },
      ),
    );
    await page.goto('/account/');
    await page
      .getByRole('combobox', { name: '页面主题' })
      .selectOption(width === 390 ? 'dark' : 'light');
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('账号服务暂时不可用');
    const retry = page.getByRole('button', { name: '重新检查登录状态' });
    await expect(retry).toBeVisible();
    const bounds = await alert.boundingBox();
    const panel = await page.locator('.account-login').boundingBox();
    const retryBounds = await retry.boundingBox();
    const tabs = await page.locator('.account-tabs').boundingBox();
    expect(bounds!.y + bounds!.height + 16).toBeLessThanOrEqual(panel!.y);
    expect(retryBounds!.y + retryBounds!.height + 12).toBeLessThanOrEqual(tabs!.y);
    await page.screenshot({
      path: `artifacts/accounts/service-error-${width}.png`,
      fullPage: true,
    });
    unavailable = false;
    await retry.click();
    await expect(alert).toHaveCount(0);
    await expect(retry).toHaveCount(0);
    await expect(page.getByRole('button', { name: '登录账户', exact: true })).toBeVisible();
    await page.unroute('**/api/accounts/session');
  }
});
