import { expect, test, type Page } from '@playwright/test';

async function base(page: Page) {
  await page.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({ json: { Players: [] } }),
  );
  await page.route('**/api/uid/blacklist', (route) => route.fulfill({ json: { Players: [] } }));
}
test('anonymous visitors cannot see management even through a direct management URL', async ({
  page,
}) => {
  await base(page);
  await page.route('**/api/uid/admin', (route) =>
    route.fulfill({ json: { signedIn: false, canManage: false } }),
  );
  const status = page.waitForResponse('**/api/uid/admin');
  await page.goto('/blacklist/?manage=1#manage');
  await status;
  await expect(page.getByRole('link', { name: '管理黑名单', exact: true })).not.toBeVisible();
  await expect(page.locator('.uid-admin-panel')).not.toBeVisible();
  await expect(page.getByRole('link', { name: '申请添加', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '保存到黑名单' })).not.toBeVisible();
});

test('ordinary users and failed permission checks never expose a management button', async ({
  page,
}) => {
  await base(page);
  for (const identity of [{ signedIn: true, canManage: false, canEdit: false }, null]) {
    await page.route('**/api/uid/admin', (route) =>
      identity
        ? route.fulfill({ json: identity })
        : route.fulfill({ status: 503, json: { error: '暂时无法确认权限' } }),
    );
    const status = page.waitForResponse('**/api/uid/admin');
    await page.goto(`/blacklist/?manage=1&case=${identity ? 'member' : 'failure'}#manage`);
    await status;
    await expect(page.getByRole('link', { name: '管理黑名单', exact: true })).not.toBeVisible();
    await expect(page.locator('.uid-admin-panel')).not.toBeVisible();
    await expect(page.getByRole('link', { name: '申请添加', exact: true })).toBeVisible();
  }
});

test('management stays hidden while permission loads and appears after authorization', async ({
  page,
}) => {
  await base(page);
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/uid/admin', async (route) => {
    await ready;
    await route.fulfill({ json: { signedIn: true, canManage: true, canEdit: true } });
  });
  await page.goto('/blacklist/');
  await expect(page.getByRole('link', { name: '管理黑名单', exact: true })).not.toBeVisible();
  release();
  await page.getByRole('link', { name: '管理黑名单', exact: true }).click();
  await expect(page.getByRole('button', { name: '保存到黑名单', exact: true })).toBeVisible();
});
test('administrator save immediately updates the public list and survives reload on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await base(page);
  await page.route('**/api/uid/admin', (route) =>
    route.fulfill({ json: { signedIn: true, canManage: true, canEdit: true } }),
  );
  const players: unknown[] = [];
  await page.route('**/api/uid/blacklist', async (route) => {
    if (route.request().method() === 'POST') {
      const input = route.request().postDataJSON();
      const player = {
        Uid: input.uid,
        Aliases: [input.nickname],
        Note: input.reason,
        Evidence: [input.evidence],
        UpdatedAt: '2026-10-03T00:00:00Z',
      };
      players.push(player);
      await route.fulfill({ status: 201, json: { player, created: true } });
    } else await route.fulfill({ json: { Players: players } });
  });
  await page.goto('/blacklist/?manage=1#manage');
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('dark');
  await page.locator('#admin-uid').fill('18446744073709551614');
  await page.locator('#admin-nickname').fill('browser-test-player');
  await page.locator('#admin-reason').fill('测试原因，仅用于浏览器测试');
  await page.locator('#admin-evidence').fill('https://example.test/evidence');
  await page.getByRole('button', { name: '保存到黑名单' }).click();
  await expect(page.locator('[data-uid="18446744073709551614"]')).toContainText(
    'browser-test-player',
  );
  await expect(page.locator('.uid-admin-success')).toContainText('已保存');
  await expect(page.locator('[data-uid] a', { hasText: '证据 1' })).toHaveAttribute(
    'href',
    'https://example.test/evidence',
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  await page.screenshot({ path: 'artifacts/uid/admin-mobile.png', fullPage: true });
  await page.reload();
  await expect(page.locator('[data-uid="18446744073709551614"]')).toContainText('测试原因');
  expect(players).toHaveLength(1);
});
test('saving failures preserve all input and never display a false success', async ({ page }) => {
  await base(page);
  await page.route('**/api/uid/admin', (route) =>
    route.fulfill({ json: { signedIn: true, canManage: true, canEdit: true } }),
  );
  await page.route('**/api/uid/blacklist', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 503, json: { error: '名单保存或读取失败，请稍后重试。' } })
      : route.fulfill({ json: { Players: [] } }),
  );
  await page.goto('/blacklist/?manage=1#manage');
  await page.locator('#admin-uid').fill('123456789');
  await page.locator('#admin-nickname').fill('failed-test');
  await page.locator('#admin-reason').fill('保留这条原因');
  await page.getByRole('button', { name: '保存到黑名单' }).click();
  await expect(page.locator('.uid-admin-panel [role="alert"]')).toContainText('保存或读取失败');
  await expect(page.locator('#admin-uid')).toHaveValue('123456789');
  await expect(page.locator('#admin-nickname')).toHaveValue('failed-test');
  await expect(page.locator('#admin-reason')).toHaveValue('保留这条原因');
  await expect(page.locator('.uid-admin-success')).not.toBeVisible();
  await expect(page.locator('[data-uid]')).toHaveCount(0);
});
test('administrator edits feed records, cancels then confirms deletion, and reload cannot restore them', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await base(page);
  await page.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({
      json: {
        Players: [{ Uid: '123456789', Aliases: ['旧昵称', '应删除的旧名'], Note: '原来的原因' }],
      },
    }),
  );
  await page.route('**/api/uid/admin', (route) =>
    route.fulfill({ json: { signedIn: true, canManage: true, canEdit: true } }),
  );
  let saved: unknown[] = [];
  let deleted: string[] = [];
  let writes = 0;
  await page.route('**/api/uid/blacklist', async (route) => {
    const method = route.request().method();
    if (method === 'PUT') {
      writes++;
      const input = route.request().postDataJSON();
      const player = {
        Uid: input.uid,
        Aliases: [input.nickname, ...input.aliases],
        Note: input.reason,
        Evidence: [],
        UpdatedAt: '2026-10-05T12:00:00Z',
        Override: true,
      };
      saved = [player];
      await route.fulfill({ json: { player } });
    } else if (method === 'DELETE') {
      writes++;
      deleted = [route.request().postDataJSON().uid];
      saved = [];
      await route.fulfill({ json: { deletedUid: deleted[0] } });
    } else await route.fulfill({ json: { Players: saved, DeletedUids: deleted } });
  });
  await page.goto('/blacklist/?manage=1#manage');
  await page.getByRole('button', { name: '修改 UID 123456789', exact: true }).click();
  await expect(page.locator('#admin-uid')).toHaveAttribute('readonly', '');
  await page.locator('#admin-nickname').fill('修订昵称');
  await page.locator('#admin-reason').fill('管理员修订后的原因');
  await page.locator('#admin-aliases').fill('保留的昵称');
  await page.getByRole('button', { name: '保存修改', exact: true }).click();
  await expect(page.locator('[data-uid="123456789"]')).toContainText('修订昵称');
  await expect(page.locator('[data-uid="123456789"]')).not.toContainText('应删除的旧名');
  await page.reload();
  await expect(page.locator('[data-uid="123456789"]')).toContainText('管理员修订后的原因');
  await expect(page.locator('[data-uid="123456789"]')).not.toContainText('应删除的旧名');
  await page.getByRole('button', { name: '删除 UID 123456789', exact: true }).click();
  await page.getByRole('button', { name: '取消删除', exact: true }).click();
  expect(writes).toBe(1);
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('dark');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  await page.screenshot({ path: 'artifacts/uid-management/admin-mobile-dark.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('light');
  await page.screenshot({ path: 'artifacts/uid-management/admin-desktop.png', fullPage: true });
  await page.getByRole('button', { name: '删除 UID 123456789', exact: true }).click();
  await page.getByRole('button', { name: '确认删除', exact: true }).click();
  await expect(page.locator('[data-uid="123456789"]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.uid-admin-records')).toBeVisible();
  await expect(page.locator('[data-uid="123456789"]')).toHaveCount(0);
  expect(writes).toBe(2);
});
test('maintainers may add but cannot see edit or delete controls', async ({ page }) => {
  await base(page);
  await page.route('**/api/uid/admin', (route) =>
    route.fulfill({ json: { signedIn: true, canManage: true, canEdit: false } }),
  );
  await page.goto('/blacklist/?manage=1#manage');
  await expect(page.getByRole('button', { name: '保存到黑名单' })).toBeVisible();
  await expect(page.locator('.uid-admin-records')).not.toBeVisible();
});
test('failed editing or deleting preserves the record and edit inputs', async ({ page }) => {
  await base(page);
  await page.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({
      json: { Players: [{ Uid: '123456789', Aliases: ['保留玩家'], Note: '保留原因' }] },
    }),
  );
  await page.route('**/api/uid/admin', (route) =>
    route.fulfill({ json: { signedIn: true, canManage: true, canEdit: true } }),
  );
  await page.route('**/api/uid/blacklist', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ json: { Players: [] } })
      : route.fulfill({ status: 503, json: { error: '存储暂时不可用' } }),
  );
  await page.goto('/blacklist/?manage=1#manage');
  await page.getByRole('button', { name: '修改 UID 123456789', exact: true }).click();
  await page.locator('#admin-reason').fill('未保存的新原因');
  await page.getByRole('button', { name: '保存修改', exact: true }).click();
  await expect(page.locator('#admin-reason')).toHaveValue('未保存的新原因');
  await expect(page.locator('[data-uid="123456789"]')).toContainText('保留原因');
  await page.getByRole('button', { name: '删除 UID 123456789', exact: true }).click();
  await page.getByRole('button', { name: '确认删除', exact: true }).click();
  await expect(page.locator('[data-uid="123456789"]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: '确认删除', exact: true })).toBeVisible();
  await expect(page.locator('.uid-admin-success')).not.toBeVisible();
});
