import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const frontend = process.env.WTWIKI_FRONTEND;
  if (frontend) await page.route('https://wtwiki.pw/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/tree/' || path.startsWith('/assets/')) {
      const file = resolve(frontend, path === '/tree/' ? 'tree/index.html' : path.slice(1));
      return route.fulfill({
        body: await readFile(file),
        contentType: path.endsWith('.js') ? 'application/javascript' : path.endsWith('.css') ? 'text/css' : 'text/html',
      });
    }
    return route.continue();
  });
  await page.route(/https:\/\/static\.encyclopedia\.warthunder\.com\//, (route) => route.abort());
});

for (const viewport of [{ width: 1440, height: 960 }, { width: 390, height: 844 }]) {
  test(`countermeasure cards stay merged with complete counts at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/tree/');
    await page.getByRole('button', { name: '空军', exact: true }).click();
    await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill('f_16c_block_52_aesa');
    const open = () => page.getByRole('button', { name: /查看 .* 详情/ }).click();
    await open();
    const dialog = page.locator('dialog.vehicle-dialog');
    const equipment = page.getByRole('tab', { name: '辅助设备', exact: true });
    await equipment.click();
    const card = dialog.locator('[data-equipment-id="countermeasure-dispenser"]');
    const verify = async () => {
      await expect(card).toHaveCount(1);
      await expect(dialog.locator('[data-equipment-id="countermeasures"]')).toHaveCount(0);
      await expect(card).toContainText('红外干扰弹/箔条');
      await expect(card).toContainText('干扰弹投放器（共 270）');
      await expect(card).toContainText('机载投放器');
      await expect(card).toContainText('大口径30 发');
      await expect(card).toContainText('小口径60 发');
      await expect(card).toContainText('可选挂舱 / 挂架');
      await expect(card).toContainText('小口径180 发');
      await expect(dialog.locator('.equipment-item')).toHaveCount(9);
      await expect(dialog.locator('[data-equipment-id="missile-approach-warning"]')).toContainText('5 公里');
      await expect(dialog.locator('[data-equipment-id="radar-warning-receiver"]')).toContainText('70 公里');
      await expect(dialog.locator('[data-equipment-id="night-vision"]')).toContainText('1200×800');
    };
    await verify();
    await equipment.click();
    await verify();
    await page.getByRole('tab', { name: '载具性能', exact: true }).click();
    await equipment.click();
    await verify();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await open();
    await equipment.click();
    await verify();
    await card.scrollIntoViewIfNeeded();
    expect(await card.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth && element.scrollWidth <= element.clientWidth;
    })).toBe(true);
    await page.screenshot({ path: `artifacts/merge-countermeasures-${viewport.width}.png` });
    expect(errors).toEqual([]);
  });
}

test('ground equipment remains separate and unchanged', async ({ page }) => {
  await page.goto('/tree/');
  await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill('us_m1a2_sep3_abrams');
  await page.getByRole('button', { name: /查看 .* 详情/ }).click();
  await page.getByRole('tab', { name: '辅助设备', exact: true }).click();
  const dialog = page.locator('dialog.vehicle-dialog');
  await expect(dialog).toContainText('双向稳定器');
  await expect(dialog).toContainText('激光测距仪');
  await expect(dialog).toContainText('热成像仪');
  await expect(dialog.locator('[data-equipment-id="countermeasure-dispenser"]')).toHaveCount(0);
});
