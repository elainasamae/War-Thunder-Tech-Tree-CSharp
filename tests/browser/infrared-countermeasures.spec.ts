import { expect, test } from '@playwright/test';

const cases = [
  ['usa', 'ah_1f', 'ircm', '普通红外对抗系统（IRCM）'],
  ['ussr', 'ka_52', 'dircm', '定向红外对抗系统（DIRCM）'],
  ['ussr', 'mi_28nm', 'ldircm', '激光定向红外对抗系统（LDIRCM）'],
  ['usa', 'ah_64e', 'ldircm', '激光定向红外对抗系统（LDIRCM）'],
  ['china', 'z_10me', 'ldircm', '激光定向红外对抗系统（LDIRCM）'],
] as const;

for (const width of [1440, 390]) {
  for (const [country, id, type, label] of cases) {
    test(`${id} shows its actual infrared countermeasure class at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.route(/^https:\/\//, route => route.abort());
      await page.addInitScript(({ country }) => localStorage.setItem('wt-settings', JSON.stringify({ country, type: 'helicopter', mode: 'rb', chinese: true })), { country });
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('/tree/');
      await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill(id);
      const open = () => page.locator(`[data-vehicle-id="${id}"] .card-info`).click();
      await open();
      const dialog = page.locator('dialog.vehicle-dialog');
      const tab = page.getByRole('tab', { name: '辅助设备', exact: true });
      await tab.click();
      const card = dialog.locator(`[data-equipment-id="${type}"]`);
      await expect(card).toHaveCount(1);
      await expect(card).toContainText(label);
      await expect(card).not.toContainText('可干扰目标');
      await expect(card).not.toContainText('能力限制');
      await expect(card).not.toContainText('作用条件');
      if (type === 'ircm') await expect(card).toContainText('照射扇区');
      else {
        await expect(card).toContainText('同时干扰目标');
        await expect(card).toContainText(id === 'mi_28nm' ? '最多 1 个' : '最多 2 个');
        await expect(card).toContainText('反应时间');
        await expect(card).toContainText('0.3 秒');
        await expect(card).toContainText('目标保持时间');
        await expect(card).toContainText('1.5 秒');
        await expect(card).not.toContainText('冷却时间');
      }
      await expect(dialog).toContainText('IRCCM 是导弹的抗干扰能力');
      for (const other of ['ircm', 'dircm', 'ldircm'].filter(value => value !== type)) {
        await expect(dialog.locator(`[data-equipment-id="${other}"]`)).toHaveCount(0);
      }
      await tab.click();
      await page.getByRole('tab', { name: '载具性能', exact: true }).click();
      await tab.click();
      await expect(card).toContainText(label);
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await open();
      await tab.click();
      await expect(card).toHaveCount(1);
      await card.scrollIntoViewIfNeeded();
      expect(await card.evaluate(element => {
        const box = element.getBoundingClientRect();
        return box.left >= 0 && box.right <= innerWidth && element.scrollWidth <= element.clientWidth;
      })).toBe(true);
      await page.screenshot({ path: `artifacts/infrared-countermeasures-20261111/${id}-${width}.png` });
      await page.getByRole('button', { name: '关闭载具详情', exact: true }).click();
      await page.getByRole('combobox', { name: '页面主题' }).selectOption('light');
      await open();
      await tab.click();
      await expect(card).toContainText(label);
      expect(errors).toEqual([]);
    });
  }
}
