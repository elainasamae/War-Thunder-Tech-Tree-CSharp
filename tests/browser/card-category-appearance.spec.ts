import { expect, test } from '@playwright/test';

const cards = [
  { id: 'kfir_canard', kind: 'premium', category: '★ 金币', name: '幼狮 (鸭翼)', br: '11.3' },
  { id: 'kfir_c2', kind: 'special', category: '活动', name: '幼狮 C.2', br: '11.7' },
  { id: 'mig_21_2000_iaf', kind: 'squadron', category: '联队', name: '\uf059米格-21 2000', br: '11.7' },
];
const palettes = {
  light: {
    special: ['rgb(243, 234, 250)', 'rgb(225, 206, 241)'],
    squadron: ['rgb(237, 246, 229)', 'rgb(215, 232, 198)'],
  },
  dark: {
    special: ['rgb(41, 34, 52)', 'rgb(59, 43, 75)'],
    squadron: ['rgb(32, 46, 34)', 'rgb(47, 68, 46)'],
  },
};

for (const width of [1440, 390]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`special card labels and colors (${width}px, ${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
      await page.route(
        /https:\/\/(?:static\.encyclopedia\.warthunder\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//,
        (route) => route.abort(),
      );
      await page.route('**/api/**', (route) => route.fulfill({ status: 503, body: '{}' }));
      await page.addInitScript((theme) => {
        localStorage.setItem(
          'wt-settings',
          JSON.stringify({ country: 'israel', type: 'aviation', mode: 'rb', chinese: true }),
        );
        localStorage.setItem('wt-theme', theme);
      }, theme);
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/tree/', { waitUntil: 'domcontentloaded' });
      for (const data of cards) {
        await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill(data.id);
        const card = page.locator(`[data-vehicle-id="${data.id}"]`);
        await expect(card).toBeVisible();
        const category = card.locator('.card-classification');
        expect(await category.innerText()).toBe('');
        await expect(category.locator('.vehicle-class-icon')).toBeVisible();
        await expect(category).toHaveAttribute(
          'title',
          new RegExp(data.category.replace('★ ', '')),
        );
        await expect(card.locator('.vehicle-name')).toHaveText(data.name);
        await expect(card.locator('.card-top b')).toHaveText(data.br);
        if (data.kind === 'special') {
          await expect(card.locator('.card-cost')).toHaveCount(0);
        } else {
          await expect(card.locator('.wt-card-sl [aria-label="SL"]')).toBeVisible();
          await expect(card.locator('.wt-card-rp')).toHaveCount(data.kind === 'squadron' ? 0 : 1);
        }
        expect(await card.evaluate((el) => (el as HTMLElement).offsetHeight)).toBe(76);
        const background = await card.evaluate((el) => getComputedStyle(el).backgroundImage);
        if (data.kind === 'special' || data.kind === 'squadron') {
          for (const color of palettes[theme][data.kind]) expect(background).toContain(color);
        }
        if (data.kind === 'squadron') {
          await expect(card.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '550000');
          await expect(card.locator('.squadron-progress-labels span')).toHaveText(['0', '550,000']);
        }
        const iconBounds = await category.locator('svg').boundingBox();
        const brBounds = await card.locator('.card-top b').boundingBox();
        expect(iconBounds!.x + iconBounds!.width).toBeLessThan(brBounds!.x);
        await card.screenshot({
          path: `artifacts/card-colors-20261111/${data.kind}-${width}-${theme}.png`,
        });
        await card.locator('.vehicle-select').click();
        await expect(card.locator('.vehicle-select')).toHaveAttribute('aria-pressed', 'true');
        if (data.kind === 'squadron') {
          await expect(page.locator('.wt-squad-stat strong')).toHaveText('550,000');
          await expect(page.locator('.rp-total')).toHaveText('0');
        }
        await card.locator('.vehicle-select').click();
        await expect(page.locator('.wt-squad-stat')).toHaveCount(0);
        await expect(card.locator('.vehicle-select')).toHaveAttribute('aria-pressed', 'false');
        expect(await card.evaluate((el) => getComputedStyle(el).backgroundImage)).toBe(background);
        await card.locator('.card-info').click();
        await expect(page.locator('dialog.vehicle-dialog')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.locator('dialog.vehicle-dialog')).not.toBeVisible();
        await expect(category).toHaveText('');
      }
      expect(errors).toEqual([]);
    });
  }
}
