import { expect, test } from '@playwright/test';
import fs from 'node:fs';
const count = ['air-to-air', 'air-to-ground', 'surface-to-air'].reduce(
  (total, type) =>
    total + JSON.parse(fs.readFileSync(`Data/${type}-ballistics.json`, 'utf8')).missiles.length,
  0,
);
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });
test('new missiles support Chinese and English searches, comparison and persistent names in both views', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem('wt-settings'))
      localStorage.setItem(
        'wt-settings',
        JSON.stringify({ country: 'china', type: 'aviation', chinese: true }),
      );
  });
  await page.goto('/missiles/');
  const search = page.getByRole('textbox', { name: '搜索导弹' });
  const list = page.locator('.missile-list');
  const selected = page.getByRole('region', { name: '已选导弹' });
  await search.fill('pl5b');
  const pl = list.getByRole('button').filter({ hasText: '霹雳-5B' });
  await expect(pl).toHaveCount(1);
  await pl.click();
  await expect(selected).toContainText('霹雳-5B');
  await search.fill('霹雳5b');
  await expect(pl).toBeDisabled();
  await page.getByRole('button', { name: '切换导弹名称语言' }).click();
  await expect(selected).toContainText('PL-5B');
  await expect(list).toContainText('PL-5B');
  const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('wt-settings')!));
  expect(settings).toMatchObject({ country: 'china', type: 'aviation', chinese: false });
  await page.getByRole('button', { name: '切换导弹名称语言' }).click();
  await search.fill('Fakour');
  await expect(list).toContainText('思想-90');
  await page.getByRole('button', { name: '空对地导弹', exact: true }).click();
  await search.fill('小牛');
  await expect(list).toContainText('AGM-65D 小牛');
  await search.fill('Kh31A');
  await list
    .getByRole('button')
    .filter({ has: page.getByText('Kh-31A', { exact: true }) })
    .click();
  await expect(selected).toContainText('Kh-31A');
  await page.goto('/missiles/3d/');
  const picker = page.locator('#missile');
  await expect(picker.locator('option')).toHaveCount(count);
  await page.getByRole('searchbox').fill('霹雳5b');
  await picker.selectOption('su_pl5b');
  await expect(picker.locator('option:checked')).toHaveText('霹雳-5B');
  await page.getByRole('button', { name: '切换导弹名称语言' }).click();
  await expect(picker.locator('option:checked')).toHaveText('PL-5B');
  await page.reload();
  await expect(page.getByRole('button', { name: '切换导弹名称语言' })).toHaveText('English names');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('searchbox').fill('Sidewinder');
  await expect(picker.locator('option[value="us_aim9l_sidewinder"]')).toHaveText('AIM-9L');
  const sizes = await page.evaluate(() => ({
    w: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(sizes.scroll).toBeLessThanOrEqual(sizes.w);
  await page.screenshot({ path: 'artifacts/missiles/catalog-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});
