import { expect, test } from '@playwright/test';

// The detail card from the game files: every weapon of a ground vehicle, vehicles of a coming update,
// and a gift vehicle the official wiki has no page for.
test.beforeEach(async ({ page }) => {
  await page.route(/https:\/\/static\.encyclopedia\.warthunder\.com\//, (route) => route.abort());
});
async function open(page: import('@playwright/test').Page, country: RegExp, type: string | null, id: string) {
  await page.goto('/tree/');
  await page.getByRole('navigation', { name: '国家选择' }).getByRole('button', { name: country }).click();
  if (type) await page.getByRole('button', { name: type, exact: true }).click();
  await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill(id);
  await page.getByRole('button', { name: /查看 .* 详情/ }).click();
  return page.locator('dialog.vehicle-dialog');
}

test('the FK-2000 ammunition tab lists its cannons and its missiles', async ({ page }) => {
  const dialog = await open(page, /^中国 /, null, 'cn_fk_2000');
  await page.getByRole('tab', { name: '弹药数据', exact: true }).click();
  const weapons = dialog.locator('.ammo-weapon');
  await expect(weapons).toHaveCount(2);
  await expect(weapons.nth(0).locator('h3')).toContainText('主武器');
  await expect(weapons.nth(0).locator('h3')).toContainText('× 2');
  await expect(weapons.nth(1).locator('h3')).toContainText('特殊武器');
  await expect(weapons.nth(1).locator('.round-card summary .tag')).toHaveText('SAM');
  // The default belt lists its rounds in firing order.
  await expect(weapons.nth(0).locator('.round-card').first().locator('.belt-rounds li')).toHaveCount(2);
  await weapons.nth(1).locator('.round-card summary').click();
  await expect(weapons.nth(1).locator('.detail-rows')).toContainText('制导方式');
  await expect(dialog.locator('.ammo-source')).toContainText('数据来自游戏文件');
});

test('a vehicle of a coming update is marked and says why its data are missing', async ({ page }) => {
  const dialog = await open(page, /^美国 /, '空军', 'f_15ex');
  await expect(dialog.locator('.development-badge')).toHaveText('未上线');
  await expect(dialog.locator('.development-note')).toContainText('尚未在正式服上线');
});

test('a gift vehicle without a wiki page has specifications and modifications from the game files', async ({ page }) => {
  const dialog = await open(page, /^英国 /, null, 'uk_olifant_optimering');
  await page.getByRole('tab', { name: '载具性能', exact: true }).click();
  await expect(dialog).toContainText('62 t');
  await expect(dialog).toContainText('官方 Wiki 暂无该载具页面');
  await page.getByRole('tab', { name: '改装件', exact: true }).click();
  // The game's own Chinese names.
  await expect(dialog.getByRole('button', { name: /履带 改装件详情|履带/ }).first()).toBeVisible();
});
