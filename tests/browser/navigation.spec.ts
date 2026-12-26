import { expect, test } from '@playwright/test';

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

test('the single missile entry contains both views and keeps the selected view clear', async ({ page }) => {
  await page.route(/^https:\/\//, route => route.abort());
  await page.goto('/');
  await expect(page.locator('.home-tile, .home-tools a')).toHaveCount(13);
  await expect(page.locator('.home-main a[href^="/missiles/"]')).toHaveCount(1);
  const entry = page.getByRole('navigation', { name: '功能入口' }).getByRole('link', { name: '导弹弹道', exact: true });
  await expect(entry).toHaveAttribute('href', '/missiles/');
  await entry.click();
  const views = page.getByRole('navigation', { name: '弹道视图' });
  await expect(views.getByRole('link', { name: '二维弹道', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('header a[href="/missiles/3d/"]')).toHaveCount(0);
  await views.getByRole('link', { name: '三维弹道', exact: true }).click();
  await expect(page).toHaveURL(/\/missiles\/3d\/$/);
  await expect(page.getByRole('heading', { name: '三维弹道', exact: true })).toBeVisible();
  await expect(views.getByRole('link', { name: '三维弹道', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('scene-canvas')).toBeVisible();
  await views.getByRole('link', { name: '二维弹道', exact: true }).click();
  await expect(page).toHaveURL(/\/missiles\/$/);
  await expect(page.getByRole('group', { name: '导弹类型' })).toBeVisible();
});
