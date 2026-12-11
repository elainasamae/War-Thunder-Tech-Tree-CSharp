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
  await page.getByRole('button', { name: id === 'f_15i_raam' ? /以色列/ : chinese ? /中国/ : /美国 USA/ }).click();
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
  if (keyboard) await mount.press('Enter');
  else await mount.click();
  const option = editor(page).getByRole('button', { name: `选择 ${nameOf(value)}`, exact: true }).filter({ has: page.locator(`img[src="${value.option.icon_url}"]`) });
  if (keyboard) await option.press('Enter');
  else await option.click();
}

async function expectSelection(page: Page, value: Choice, selected = true) {
  await expect(pylon(page, value)).toHaveAttribute('aria-label',
    `挂点 ${value.slot.tier + 1}：${selected ? nameOf(value) : '不挂载'}`);
}


for (const scenario of [
  { name: 'desktop-dark', width: 1440, theme: 'dark' },
  { name: 'mobile-light', width: 390, theme: 'light' },
]) {
  test(`F-15I conflict icons match the actual game pair, ${scenario.name}`, async ({ page }) => {
    await page.setViewportSize({ width: scenario.width, height: 960 });
    await page.addInitScript((theme) => localStorage.setItem('wt-theme', theme), scenario.theme);
    const data = await readRules(page, 'f_15i_raam');
    const bomb = choice(data, 9, 'us_mk82_x6_tank_slot9');
    const missile = choice(data, 10, 'aim_7m_slot10');
    expect(bomb.slot.tier).toBe(4);
    expect(missile.slot.tier).toBe(3);
    expect(bomb.option.excludes).toContainEqual({ slot: missile.slot.id, option: missile.option.id });
    expect(bomb.option.icon).toBe('bombs_middle_group_x6');
    expect(missile.option.icon).toBe('missile_air_to_air_midrange_special_group');
    await openEditor(page, data.unit_id);
    await choose(page, bomb);
    await choose(page, missile);
    const modal = confirmation(page);
    await expect(modal).toBeVisible();
    const pair = modal.locator('.loadout-conflict-pair');
    await expect(pair).toHaveCount(1);
    await expect(pair).toHaveAttribute('aria-label', /禁止安装/);
    await expect(pair).toContainText('挂点 5');
    await expect(pair).toContainText('挂点 4');
    await expect(pair.locator('.loadout-conflict-marker')).toHaveText('冲突');
    for (const value of [bomb, missile]) {
      const icon = pair.locator(`img[src="${value.option.icon_url}"]`);
      await expect(icon).toBeVisible();
      await expect.poll(() => icon.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
      await expect(pair).toContainText(nameOf(value));
    }
    const layouts = await modal.locator('.loadout-change-store:has(img)').evaluateAll((stores) => stores.map((store) => ({
      iconBottom: store.querySelector('img')!.getBoundingClientRect().bottom,
      labelTop: store.lastElementChild!.getBoundingClientRect().top,
    })));
    expect(layouts.every(({ iconBottom, labelTop }) => iconBottom <= labelTop)).toBe(true);
    await expect(modal.locator('.loadout-change-reasons')).toHaveCount(0);
    await expect(modal.locator('.loadout-change-row')).toHaveCount(2);
    await expect(modal.locator('.loadout-change-table img')).toHaveCount(2);
    await expect(modal.getByRole('button', { name: '取消', exact: true })).toBeFocused();
    expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await modal.screenshot({ path: `artifacts/loadout-conflict-icons-20261111/${scenario.name}.png` });
    await expectSelection(page, bomb);
    await expectSelection(page, missile, false);
    await page.keyboard.press('Escape');
    await expect(modal).not.toBeVisible();
    await expectSelection(page, bomb);
    await choose(page, missile);
    await modal.getByRole('button', { name: '确认调整', exact: true }).click();
    await expect(modal).not.toBeVisible();
    await expectSelection(page, bomb, false);
    await expectSelection(page, missile);
    // Forward rule must show the same pair when the bomb is selected after the missile.
    await choose(page, bomb);
    await expect(modal.locator('.loadout-conflict-pair')).toHaveCount(1);
    await expect(modal.locator('.loadout-conflict-pair')).toHaveAttribute('aria-label', /互斥/);
    // A missing icon must not hide the weapon identity or prevent cancellation.
    await modal.locator('.loadout-conflict-pair img').first().evaluate((image: HTMLImageElement) => image.dispatchEvent(new Event('error')));
    await expect(modal.locator('.loadout-conflict-pair')).toContainText(nameOf(bomb));
    await modal.getByRole('button', { name: '取消', exact: true }).click();
    await expectSelection(page, missile);
  });
}
