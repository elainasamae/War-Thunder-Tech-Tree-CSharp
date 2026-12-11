import { expect, test } from '@playwright/test';

const user = { id: 'u1', username: 'member1', role: 'member', createdAt: '2026-10-01T00:00:00Z' };

test('an account binds, replaces and removes its game nickname; replay pages start with it', async ({ page }) => {
  let bound: string | null = null;
  const writes: { method: string; body: string | null }[] = [];
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user } }));
  await page.route('**/api/binding', (route) => {
    const request = route.request();
    if (request.method() !== 'GET') writes.push({ method: request.method(), body: request.postData() });
    if (request.method() === 'PUT') bound = JSON.parse(request.postData() || '{}').nickname.trim();
    if (request.method() === 'DELETE') bound = null;
    return route.fulfill({ json: { nickname: bound, boundAt: bound ? '2026-10-11T00:00:00Z' : null } });
  });
  await page.goto('/account/');
  const panel = page.getByRole('region', { name: '绑定游戏昵称' });
  await panel.getByLabel('游戏昵称').fill('popPower');
  await panel.getByRole('button', { name: '绑定', exact: true }).click();
  await expect(panel).toContainText('popPower');
  await expect(panel.getByRole('link', { name: '查看数据' })).toHaveAttribute('href', '/player/?nickname=popPower');
  // Replace it.
  await panel.getByRole('button', { name: '换绑' }).click();
  await panel.getByLabel('游戏昵称').fill('Other_Player');
  await panel.getByRole('button', { name: '换绑', exact: true }).click();
  await expect(panel.locator('b')).toHaveText('Other_Player');
  expect(writes.map((w) => w.method)).toEqual(['PUT', 'PUT']);

  // The replay and player pages start with the bound nickname (the address still wins).
  await page.goto('/replays/');
  await expect(page.getByLabel('玩家昵称', { exact: true })).toHaveValue('Other_Player');
  await page.getByLabel('玩家昵称', { exact: true }).fill('someone');
  await page.getByRole('button', { name: '使用绑定昵称 Other_Player' }).click();
  await expect(page.getByLabel('玩家昵称', { exact: true })).toHaveValue('Other_Player');
  await page.goto('/replays/?nickname=Third');
  await expect(page.getByLabel('玩家昵称', { exact: true })).toHaveValue('Third');
  await page.route('**/api/replays?**', (route) => route.fulfill({ json: { nickname: 'x', total: 0, since: null, battles: [] } }));
  await page.goto('/player/');
  await expect(page.getByLabel('玩家昵称')).toHaveValue('Other_Player');

  // Remove it.
  await page.goto('/account/');
  await panel.getByRole('button', { name: '解绑' }).click();
  await expect(panel.getByLabel('游戏昵称')).toBeVisible();
  expect(writes.at(-1)?.method).toBe('DELETE');
});

test('signed out, the replay page does not depend on a binding', async ({ page }) => {
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
  await page.route('**/api/binding', (route) => route.fulfill({ json: { nickname: null, boundAt: null } }));
  await page.goto('/replays/');
  await expect(page.getByLabel('玩家昵称', { exact: true })).toHaveValue('');
  await expect(page.getByRole('button', { name: /使用绑定昵称/ })).toHaveCount(0);
});
