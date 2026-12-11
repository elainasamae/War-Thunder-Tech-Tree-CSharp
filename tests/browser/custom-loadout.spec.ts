import { expect, test, type Page } from '@playwright/test';
import type { CustomLoadoutData, CustomLoadoutOption, CustomLoadoutSlot } from '../../src/tree/customLoadoutTypes';

test.beforeEach(async ({ page }) => {
  // Remote pictures are optional; configuration and warnings must work offline too.
  await page.route(/https:\/\/(?:static\.encyclopedia\.warthunder\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//,
    (route) => route.abort());
});

type Choice = { slot: CustomLoadoutSlot; option: CustomLoadoutOption };
const nameOf = ({ option }: Choice) => option.name_zh || option.name;
const editor = (page: Page) => page.getByRole('region', { name: '自定义挂载编辑器' });
const confirmation = (page: Page) => page.getByRole('dialog', { name: '调整挂载', exact: true });
const pylon = (page: Page, choice: Choice) => editor(page).getByRole('button', {
  name: new RegExp(`^挂点 ${choice.slot.tier + 1}：`),
});

function choice(data: CustomLoadoutData, slotId: number, optionId: string): Choice {
  const slot = data.slots.find((item) => item.id === slotId);
  const option = slot?.options.find((item) => item.id === optionId);
  if (!slot || !option) throw new Error(`Missing real game fixture: ${data.unit_id}/${slotId}/${optionId}`);
  return { slot, option };
}

async function readRules(page: Page, id: string): Promise<CustomLoadoutData> {
  const indexResponse = await page.request.get('/custom-loadouts/index.json');
  expect(indexResponse.ok()).toBe(true);
  const index = await indexResponse.json();
  expect(index.vehicles[id]?.url).toMatch(/^\/custom-loadouts\//);
  const response = await page.request.get(index.vehicles[id].url);
  expect(response.ok()).toBe(true);
  const data: CustomLoadoutData = await response.json();
  expect(data.unit_id).toBe(id);
  expect(data.schema).toBe(1);
  return data;
}

async function openEditor(page: Page, id: string, chinese = false) {
  await page.goto('/tree/');
  await page.getByRole('button', { name: chinese ? /中国/ : /美国 USA/ }).click();
  await page.getByRole('button', { name: '空军', exact: true }).click();
  await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill(id);
  const card = page.locator(`[data-vehicle-id="${id}"]`);
  if (await card.count() === 0) {
    const group = page.getByRole('button', { name: /展开 .*载具组/ }).first();
    if (await group.count()) await group.click();
  }
  await card.getByRole('button', { name: /查看 .* 详情/ }).click();
  await page.getByRole('tab', { name: '挂载数据', exact: true }).click();
  await expect(page.locator('.loadout-table')).toBeVisible();
  await expect(page.getByRole('button', { name: '挂载资料', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '自定义挂载', exact: true }).click();
  await expect(editor(page)).toBeVisible();
}

async function choose(page: Page, value: Choice, keyboard = false) {
  const mount = pylon(page, value);
  if (await mount.getAttribute('aria-pressed') !== 'true') {
    if (keyboard) await mount.press('Enter');
    else await mount.click();
  }
  const option = editor(page).getByRole('button', { name: `选择 ${nameOf(value)}`, exact: true });
  if (keyboard) await option.press('Enter');
  else await option.click();
}

async function expectSelection(page: Page, value: Choice, selected = true) {
  await expect(pylon(page, value)).toHaveAttribute('aria-label',
    `挂点 ${value.slot.tier + 1}：${selected ? nameOf(value) : '不挂载'}`);
}

test('switching to an occupied pylon preserves the store until the active pylon is clicked again', async ({ page }) => {
  const data = await readRules(page, 'f_15e');
  const missile = choice(data, 11, 'aim_9l_slot11');
  const other = choice(data, 12, 'us_gbu_12_slot12');
  await openEditor(page, data.unit_id);
  await choose(page, missile);
  await pylon(page, other).click();
  const mount = pylon(page, missile);
  await mount.click();
  await expect(mount).toHaveAttribute('aria-pressed', 'true');
  await expectSelection(page, missile);
  await expect(confirmation(page)).not.toBeVisible();
  await mount.click();
  await expectSelection(page, missile, false);
});

test('custom loadout confirms real F-15E conflicts, cancels without changes, and restores a saved plan', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const data = await readRules(page, 'f_15e');
  const missile = choice(data, 11, 'aim_9l_slot11');
  const bomb = choice(data, 12, 'us_gbu_12_slot12');
  const pod = choice(data, 6, 'sniper');
  // These are actual game restrictions, not fabricated response fixtures.
  expect(bomb.option.excludes).toContainEqual({ slot: missile.slot.id, option: missile.option.id });
  expect(bomb.option.requires).toContainEqual({ slot: pod.slot.id, option: pod.option.id });
  await openEditor(page, data.unit_id);
  await expect(editor(page).locator('.custom-pylon')).toHaveCount(data.slot_count);
  await expect(editor(page).getByRole('button', { name: /^挂点 6：/ })).toBeDisabled();

  await choose(page, missile);
  await choose(page, bomb);
  await expect(confirmation(page)).toBeVisible();
  await expect(confirmation(page)).toContainText('调整前');
  await expect(confirmation(page)).toContainText('调整后');
  await expect(confirmation(page)).toContainText(nameOf(missile));
  await expect(confirmation(page)).toContainText(nameOf(bomb));
  await expectSelection(page, missile);
  await expectSelection(page, bomb, false);
  await confirmation(page).getByRole('button', { name: '取消', exact: true }).click();
  await expect(confirmation(page)).not.toBeVisible();
  await expectSelection(page, missile);
  await expectSelection(page, pod, false);

  await choose(page, bomb);
  await confirmation(page).getByRole('button', { name: '确认调整', exact: true }).click();
  await expectSelection(page, missile, false);
  await expectSelection(page, bomb);
  await expectSelection(page, pod);
  await expect(editor(page).getByRole('alert')).toHaveCount(0);
  await editor(page).getByRole('textbox', { name: '自定义挂载方案名称' }).fill('F-15E 浏览器验证');
  await editor(page).getByRole('button', { name: '保存方案', exact: true }).click();
  await expect(editor(page).getByRole('status')).toContainText('已保存');

  await page.reload();
  await openEditor(page, data.unit_id);
  await editor(page).getByRole('combobox', { name: '已保存的自定义挂载' }).selectOption('F-15E 浏览器验证');
  await expectSelection(page, missile, false);
  await expectSelection(page, bomb);
  await expectSelection(page, pod);
  await expect(editor(page).getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: '挂载资料', exact: true }).click();
  await expect(page.locator('.loadout-table')).toBeVisible();
  expect(errors).toEqual([]);
});

test('custom loadout uses real JH-7A side, total and imbalance limits and clears dependent stores', async ({ page }) => {
  const data = await readRules(page, 'jh_7a');
  const heavy = choice(data, 4, '250_4_x6');
  const guided = choice(data, 3, 'ls1000');
  const small = choice(data, 2, 'ls250');
  const pod = choice(data, 5, 'k_adc03a');
  expect(data.limits).toEqual({ max_mass_kg: 5285, max_left_mass_kg: 2700, max_right_mass_kg: 2700, max_imbalance_kg: 1500 });
  await openEditor(page, data.unit_id, true);
  await expect(editor(page).locator('.custom-pylon')).toHaveCount(13);
  await editor(page).getByRole('textbox', { name: '自定义挂载方案名称' }).fill('重量检查');
  await choose(page, heavy);
  await expect(editor(page).getByRole('alert')).toHaveCount(0);
  await choose(page, guided);
  await expect(confirmation(page)).not.toBeVisible();
  await expectSelection(page, pod);
  await expect(editor(page).getByRole('alert')).toContainText('左右挂载重量差为 2530 kg');
  await expect(editor(page).getByRole('button', { name: '保存方案', exact: true })).toBeDisabled();
  await choose(page, small);
  await expect(editor(page).getByRole('alert')).toContainText('右侧机翼挂载重量为 2790 kg');
  for (const [slotId, optionId] of [[7, '250_4_x6'], [8, 'ls1000'], [9, 'ls250']] as const) {
    await choose(page, choice(data, slotId, optionId));
  }
  await expect(editor(page).getByRole('alert')).toContainText('总挂载重量为 5807 kg');
  await expect(editor(page).getByRole('alert')).toContainText('左侧机翼挂载重量为 2790 kg');
  await expect(editor(page).getByRole('alert')).not.toContainText('左右挂载重量差');
  await expect(editor(page).locator('.custom-loadout-metrics')).toHaveCount(0);

  await pylon(page, pod).click();
  await expectSelection(page, pod);
  await expect(confirmation(page)).not.toBeVisible();
  await editor(page).getByRole('button', { name: /不挂载.*清除此挂点/ }).click();
  await expect(confirmation(page)).toBeVisible();
  await confirmation(page).getByRole('button', { name: '确认调整', exact: true }).click();
  for (const value of [pod, guided, small, choice(data, 8, 'ls1000'), choice(data, 9, 'ls250')]) {
    await expectSelection(page, value, false);
  }
  await expectSelection(page, heavy);
  await expectSelection(page, choice(data, 7, '250_4_x6'));
  await expect(editor(page).getByRole('alert')).toHaveCount(0);
  await expect(editor(page).getByRole('button', { name: '保存方案', exact: true })).toBeEnabled();
});

test('custom loadout phone keyboard handles paired tanks and Escape cancels only the pending adjustment', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const data = await readRules(page, 'jh_7a');
  const rightTank = choice(data, 3, 'ptb_slot3');
  const leftTank = choice(data, 8, 'ptb_slot8');
  await openEditor(page, data.unit_id, true);
  await choose(page, rightTank, true);
  await expectSelection(page, rightTank);
  await expectSelection(page, leftTank);
  await expect(confirmation(page)).not.toBeVisible();
  await pylon(page, leftTank).press('Enter');
  await pylon(page, rightTank).press('Enter');
  await expectSelection(page, rightTank);
  await expect(confirmation(page)).not.toBeVisible();
  await pylon(page, rightTank).press('Enter');
  await expect(confirmation(page)).toBeVisible();
  await expect(confirmation(page).getByRole('button', { name: '取消', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(confirmation(page)).not.toBeVisible();
  await expect(page.locator('dialog.vehicle-dialog')).toBeVisible();
  await expectSelection(page, rightTank);
  await expectSelection(page, leftTank);

  await pylon(page, rightTank).press('Enter');
  await confirmation(page).getByRole('button', { name: '确认调整', exact: true }).press('Enter');
  await expectSelection(page, rightTank, false);
  await expectSelection(page, leftTank, false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const bounds = await editor(page).boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(391);
  await page.screenshot({ path: testInfo.outputPath('custom-loadout-phone.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.vehicle-dialog')).not.toBeVisible();
});
