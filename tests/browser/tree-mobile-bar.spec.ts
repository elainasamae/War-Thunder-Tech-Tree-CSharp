import { test, expect } from '@playwright/test';

test('button zoom reaches 30%', async ({
  page,
}) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.goto('/tree/');
  await expect(page.locator('.vehicle-card').first()).toBeVisible();
  const smaller = page.getByRole('button', { name: '缩小科技树', exact: true });
  for (let step = 0; step < 7; step++) await smaller.click();
  await expect(page.locator('.zoom-controls span')).toHaveText('30%');
  await expect(smaller).toBeDisabled();
  await page.getByRole('button', { name: '重置缩放', exact: true }).click();
  await expect(page.locator('.zoom-controls span')).toHaveText('100%');
});
