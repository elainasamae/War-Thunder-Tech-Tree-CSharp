import { expect, test, type Page } from '@playwright/test';

async function openJh7a(page: Page) {
  await page.goto('/tree/');
  await page.getByRole('button', { name: /中国/ }).click();
  await page.getByRole('button', { name: '空军', exact: true }).click();
  await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill('jh_7a');
  await page.locator('[data-vehicle-id="jh_7a"]').getByRole('button', { name: /查看 .* 详情/ }).click();
  await page.getByRole('tab', { name: '改装件', exact: true }).click();
  await expect(page.locator('.mod-grid [data-mod-id="cn_ls_laser"]')).toBeVisible();
}

// Official JH-7A modification table: cannon, guided bombs, air-to-air missiles, ASM/ARM.
const weaponColumns = [
  ['ns23_belt_pack', 'ns23_new_gun', 'tv_atgm'],
  ['cn_k_adc03a', 'cn_ls_laser', 'cn_glide_bomb', 'cn_glide_bomb_ir'],
  ['j_7_pl5b', 'cn_pl5c', 'cn_pl5e2'],
  ['asm', 'su_arm'],
];

for (const width of [1440, 390]) {
  test(`JH-7A modifications preserve game columns and prerequisites at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
    await openJh7a(page);
    const positions = await page.locator('.mod-grid button[data-mod-id]').evaluateAll((buttons) =>
      Object.fromEntries(buttons.map((button) => {
        const rect = button.getBoundingClientRect();
        return [button.getAttribute('data-mod-id')!, {
          left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
        }];
      })),
    );
    for (const column of weaponColumns) {
      for (const id of column) expect(positions[id].left).toBeCloseTo(positions[column[0]].left, 1);
      for (let i = 1; i < column.length; i++) {
        expect(positions[column[i]].top).toBeGreaterThan(positions[column[i - 1]].bottom);
      }
    }
    for (let i = 1; i < weaponColumns.length; i++) {
      expect(positions[weaponColumns[i][0]].left).toBeGreaterThan(positions[weaponColumns[i - 1][0]].right);
    }
    const rectangles = Object.values(positions);
    for (let i = 0; i < rectangles.length; i++) {
      for (let j = i + 1; j < rectangles.length; j++) {
        const a = rectangles[i], b = rectangles[j];
        expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true);
      }
    }

    const connection = page.locator('.mod-connection[data-from="cn_k_adc03a"][data-to="cn_ls_laser"]');
    await expect(connection).toHaveCount(1);
    await expect.poll(() => page.locator('.mod-grid').evaluate((grid) => {
      const from = grid.querySelector<HTMLButtonElement>('[data-mod-id="cn_k_adc03a"]')!;
      const to = grid.querySelector<HTMLButtonElement>('[data-mod-id="cn_ls_laser"]')!;
      const path = grid.querySelector('.mod-connection[data-from="cn_k_adc03a"][data-to="cn_ls_laser"]')!;
      const x = from.offsetLeft + from.offsetWidth / 2;
      return x === to.offsetLeft + to.offsetWidth / 2 &&
        path.getAttribute('d') === `M ${x} ${from.offsetTop + from.offsetHeight} L ${x} ${to.offsetTop}`;
    })).toBe(true);

    const gb = page.locator('.mod-grid [data-mod-id="cn_ls_laser"]');
    const pod = page.locator('.mod-grid [data-mod-id="cn_k_adc03a"]');
    await gb.click();
    await expect(gb).toHaveAttribute('aria-pressed', 'true');
    await expect(pod).toHaveClass(/chosen/);
    await expect(pod).toHaveAttribute('aria-pressed', 'false');

    if (width === 390) {
      const scroll = page.locator('.mod-scroll');
      expect(await scroll.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
      await scroll.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
      expect(await scroll.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
      const bounds = await scroll.boundingBox();
      const rightmost = await page.locator('.mod-grid [data-mod-id="asm"]').boundingBox();
      expect(rightmost!.x).toBeGreaterThanOrEqual(bounds!.x);
      expect(rightmost!.x + rightmost!.width).toBeLessThanOrEqual(bounds!.x + bounds!.width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });
}
