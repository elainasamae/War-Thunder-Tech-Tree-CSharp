import { expect, test } from '@playwright/test';
import fs from 'node:fs';
const count = JSON.parse(fs.readFileSync('Data/surface-to-air-ballistics.json', 'utf8')).missiles
  .length;
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

test('SAM comparison, ground launch conditions and Chinese searches work in both views on mobile', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/missiles/?type=sam');
  await expect(page.getByRole('heading', { name: '地对空导弹 弹道' })).toBeVisible();
  await expect(page.locator('.missile-list button')).toHaveCount(count);
  await expect(page.getByRole('spinbutton', { name: '发射平台速度' })).toHaveValue('0');
  await expect(page.getByRole('spinbutton', { name: '发射高度' })).toHaveValue('0');
  await expect(page.getByRole('spinbutton', { name: '目标高度' })).toHaveValue('3000');
  await page.getByRole('textbox', { name: '搜索导弹' }).fill('红缨');
  await page.locator('.missile-list button').filter({ hasText: /红缨-\u2060?6/ }).click();
  await expect(page.getByRole('region', { name: '已选导弹' })).toContainText(/红缨-\u2060?6/);
  await page.getByRole('textbox', { name: '搜索导弹' }).fill('HN6');
  await expect(page.locator('.missile-list button')).toHaveCount(1);
  await page.getByRole('spinbutton', { name: '发射仰角' }).fill('90');
  await page.getByRole('button', { name: /^计算弹道/ }).click();
  await expect(page.locator('.input-error')).toHaveCount(0);
  await expect(page.locator('.missile-marker')).toHaveCount(3);
  await page.getByRole('link', { name: '三维弹道', exact: true }).click();
  await expect(page).toHaveURL(/\/missiles\/3d\/\?type=sam$/);
  const picker = page.locator('#missile');
  await expect(picker.locator('optgroup[label="地对空导弹"] option')).toHaveCount(count);
  await expect(picker).toHaveValue('sam_152mm_mim146');
  await expect(page.getByRole('spinbutton', { name: '发射平台速度' })).toHaveValue('0');
  // The Y coordinate is the actual ground-launch placement, not only a changed label.
  await expect(page.getByRole('spinbutton', { name: '发射点 Y 坐标' })).toHaveValue('0');
  await expect(page.getByRole('spinbutton', { name: '目标点 Y 坐标' })).toHaveValue('3000');
  await page.getByRole('searchbox').fill('红旗');
  await picker.selectOption('sam_239mm_hq17');
  await expect(picker.locator('option:checked')).toHaveText('红旗-17');
  await page.goto('/en/missiles/3d/?type=sam');
  await picker.selectOption('sam_239mm_hq17');
  await expect(picker.locator('option:checked')).toHaveText('HQ17');
  await page.goto('/missiles/3d/?type=sam');
  await expect(picker).toHaveValue('sam_152mm_mim146');
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(page.getByRole('button', { name: /将发射点放至地面/ })).toBeVisible();
  const size = await page.evaluate(() => [
    document.documentElement.clientWidth,
    document.documentElement.scrollWidth,
  ]);
  expect(size[1]).toBeLessThanOrEqual(size[0]);
  await page.screenshot({ path: 'artifacts/missiles/sam-mobile.png', fullPage: true });
  await page.getByRole('link', { name: '二维弹道', exact: true }).click();
  await expect(page).toHaveURL(/\/missiles\/\?type=sam$/);
  await page.getByRole('button', { name: '空空导弹', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: '发射速度' })).toHaveValue('1200');
  await page.getByRole('button', { name: '空对地导弹', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: '目标高度' })).toHaveValue('0');
  await page.getByRole('button', { name: '地对空导弹', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: '发射平台速度' })).toHaveValue('0');
  await expect(page.getByRole('region', { name: '已选导弹' })).toContainText(/MIM-\u2060?146/);
  await page.screenshot({ path: 'artifacts/missiles/sam-2d-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});
