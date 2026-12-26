import type { Page } from '@playwright/test';

/** The header's theme switch is one button that flips between light and dark: click it until the
 *  page shows the wanted theme. */
export async function setTheme(page: Page, theme: 'light' | 'dark') {
  const button = page.locator('.site-header .theme-control');
  for (let i = 0; i < 2; i++) {
    if ((await page.locator('html').getAttribute('data-theme')) === theme) return;
    await button.click();
  }
}
