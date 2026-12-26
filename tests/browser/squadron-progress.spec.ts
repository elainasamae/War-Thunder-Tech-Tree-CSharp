import { expect, test } from '@playwright/test';

const unitId = 'mig_21_2000_iaf';
const storageKey = `wt-squadron-progress:${unitId}`;

for (const viewport of [
  { width: 1440, height: 960 },
  { width: 390, height: 844 },
]) {
  for (const theme of ['light', 'dark']) {
    test(`squadron progress is read-only with endpoint labels (${viewport.width}px, ${theme})`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.route(/^https:\/\//, (route) => route.abort());
      await page.route('**/api/**', (route) => route.fulfill({ status: 503, body: '{}' }));
      await page.addInitScript(
        ({ storageKey, theme }) => {
          localStorage.setItem(
            'wt-settings',
            JSON.stringify({ country: 'israel', type: 'aviation', chinese: true }),
          );
          localStorage.setItem(storageKey, '275000');
          localStorage.setItem('wt-theme', theme);
        },
        { storageKey, theme },
      );
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/tree/');
      await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill(unitId);
      await page.evaluate(
        (theme) => document.documentElement.setAttribute('data-theme', theme),
        theme,
      );
      const card = page.locator(`[data-vehicle-id="${unitId}"]`);
      const progress = card.getByRole('progressbar');
      await expect(progress).toBeVisible();
      await expect(progress).toHaveAttribute('aria-valuemin', '0');
      await expect(progress).toHaveAttribute('aria-valuemax', '550000');
      await expect(progress).toHaveAttribute('aria-valuenow', '275000');
      await expect(progress).toHaveAttribute('aria-valuetext', '275,000 / 550,000 研发点');
      await expect(card.locator('.squadron-progress-labels span')).toHaveText(['275,000', '550,000']);
      await expect(card.locator('input[type="range"]')).toHaveCount(0);
      expect(
        await progress.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--progress')),
      ).toBe('50%');
      expect(await progress.evaluate((el) => (el as HTMLElement).tabIndex)).toBe(-1);
      expect(await progress.getAttribute('title')).not.toContain('拖动');

      // Mouse clicks and drags, and keyboard events, cannot change the displayed or saved progress.
      await progress.click();
      const box = (await progress.boundingBox())!;
      await page.mouse.move(box.x + 2, box.y + box.height - 3);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width - 2, box.y + box.height - 3, { steps: 8 });
      await page.mouse.up();
      await progress.dispatchEvent('keydown', { key: 'ArrowRight' });
      await progress.dispatchEvent('keydown', { key: 'End' });
      await expect(progress).toHaveAttribute('aria-valuenow', '275000');
      expect(await page.evaluate((key) => localStorage.getItem(key), storageKey)).toBe('275000');
      const bounds = await card.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const labels = [...element.querySelectorAll('.squadron-progress-labels span')].map(
          (label) => label.getBoundingClientRect(),
        );
        const cost = element.querySelector('.card-cost > span:last-child')!.getBoundingClientRect();
        return {
          labelsInside: labels.every(
            (label) =>
              label.x >= rect.x &&
              label.right <= rect.right &&
              label.y >= rect.y &&
              label.bottom <= rect.bottom,
          ),
          labelsDoNotOverlap: labels[0].right < labels[1].left,
          doesNotOverlapCost: labels[1].right < cost.left,
        };
      });
      expect(bounds).toEqual({
        labelsInside: true,
        labelsDoNotOverlap: true,
        doesNotOverlapCost: true,
      });
      await card.locator('.vehicle-select').click();
      await expect(card.locator('.vehicle-select')).toHaveAttribute('aria-pressed', 'true');
      for (let i = 0; i < 2; i++) {
        await card.locator('.card-info').click();
        await expect(page.locator('dialog.vehicle-dialog')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.locator('dialog.vehicle-dialog')).not.toBeVisible();
      }
      await expect(progress).toHaveAttribute('aria-valuenow', '275000');
      await card.screenshot({
        path: `artifacts/verification/squadron-progress-${viewport.width}-${theme}.png`,
      });
      expect(errors).toEqual([]);
    });
  }
}
