import { expect, test } from '@playwright/test';

for (const width of [1440, 390]) {
  for (const theme of ['light', 'dark']) {
    test(`F-15I detail classification is shown beside its icon (${width}px, ${theme})`, async ({
      page,
    }) => {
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
      await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill('f_15i_raam');
      const card = page.locator('[data-vehicle-id="f_15i_raam"]');
      await expect(card).toBeVisible();
      await expect(card.locator('.card-classification')).toHaveText('');
      for (const [language, label] of [
        ['zh', '攻击机'],
        ['en', 'Attacker'],
      ]) {
        if (language === 'en')
          await page.getByRole('button', { name: '中文名称', exact: true }).click();
        await card.locator('.card-info').click();
        const dialog = page.locator('dialog.vehicle-dialog');
        const badge = dialog.locator('.vehicle-class-badge');
        await expect(dialog).toBeVisible();
        await expect(badge).toHaveText(label);
        await expect(badge).toHaveAttribute('title', label);
        await expect(badge).toHaveAttribute('aria-label', `载具类型：${label}`);
        await expect(badge.locator('.vehicle-class-icon')).toBeVisible();
        await expect(badge.locator('use')).toHaveAttribute(
          'href',
          '/vehicle-class-icons/assault.svg#icon',
        );
        // The game's pale #bde9b5 as is on the dark theme; darkened toward the text on the light one.
        const iconColor = await page.evaluate((light) => {
          const probe = document.createElement('span');
          probe.style.color = light ? 'color-mix(in oklab, #bde9b5 45%, #1d2630)' : '#bde9b5';
          document.body.append(probe);
          const computed = getComputedStyle(probe).color;
          probe.remove();
          return computed;
        }, theme === 'light');
        await expect(badge.locator('.vehicle-class-icon')).toHaveCSS('color', iconColor);
        const geometry = await badge.evaluate((element) => {
          const badge = element.getBoundingClientRect();
          const icon = element.querySelector('svg')!.getBoundingClientRect();
          const text = element.querySelector('.vehicle-class-label')!.getBoundingClientRect();
          const title = document.querySelector('#vehicle-dialog-title')!.getBoundingClientRect();
          const rating = element.previousElementSibling!.getBoundingClientRect();
          return {
            iconBeforeText: icon.right < text.left,
            textWithinBadge: text.left >= badge.left && text.right <= badge.right,
            badgeWithinScreen: badge.left >= 0 && badge.right <= innerWidth,
            belowTitle: badge.top >= title.bottom,
            clearOfRating: rating.right <= badge.left || rating.bottom <= badge.top,
          };
        });
        expect(geometry).toEqual({
          iconBeforeText: true,
          textWithinBadge: true,
          badgeWithinScreen: true,
          belowTitle: true,
          clearOfRating: true,
        });
        await dialog
          .locator('.dialog-header')
          .screenshot({
            path: `artifacts/detail-class-label-20261111/header-${width}-${theme}-${language}.png`,
          });
        await page.keyboard.press('Escape');
        await expect(dialog).not.toBeVisible();
        await expect(card.locator('.card-classification')).toHaveText('');
        await card.locator('.card-info').click();
        await expect(dialog.locator('.vehicle-class-badge')).toHaveText(label);
        await page.getByRole('button', { name: '关闭载具详情', exact: true }).click();
        await expect(dialog).not.toBeVisible();
      }
      expect(errors).toEqual([]);
    });
  }
}
