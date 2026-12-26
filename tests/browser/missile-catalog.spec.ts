import { expect, test } from '@playwright/test';
import fs from 'node:fs';
const count = ['air-to-air', 'air-to-ground', 'surface-to-air'].reduce(
  (total, type) =>
    total + JSON.parse(fs.readFileSync(`Data/${type}-ballistics.json`, 'utf8')).missiles.length,
  0,
);
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });
test('new missiles support Chinese and English searches, comparison and persistent names in both views', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem('wt-settings'))
      localStorage.setItem(
        'wt-settings',
        JSON.stringify({ country: 'china', type: 'aviation', chinese: false }),
      );
  });
  await page.goto('/missiles/');
  const search = page.getByRole('textbox', { name: '搜索导弹' });
  const list = page.locator('.missile-list');
  const selected = page.getByRole('region', { name: '已选导弹' });
  await search.fill('pl5b');
  const pl = list.getByRole('button').filter({ hasText: /霹雳-\u2060?5B/ });
  await expect(pl).toHaveCount(1);
  const copied = await pl.locator('strong').innerText();
  await search.fill(copied);
  await expect(pl).toHaveCount(1);
  await pl.click();
  await expect(selected).toContainText(copied);
  await search.fill('霹雳5b');
  await expect(pl).toBeDisabled();
  // Names follow the site language and do not overwrite old tree preferences.
  await page.locator('.site-language-button').click();
  await page.getByRole('option', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/missiles\//);
  await page.locator('.search input').fill('霹雳5b');
  await expect(list).toContainText(/PL-\u2060?5B/);
  const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('wt-settings')!));
  expect(settings).toMatchObject({ country: 'china', type: 'aviation' });
  expect(settings).not.toHaveProperty('chinese');
  await page.locator('.site-language-button').click();
  await page.getByRole('option', { name: '简体中文' }).click();
  await expect(page).toHaveURL(/\/missiles\/$/);
  await search.fill('Fakour');
  await expect(list).toContainText(/思想-\u2060?90/);
  await page.getByRole('button', { name: '空对地导弹', exact: true }).click();
  await search.fill('小牛');
  await expect(list).toContainText(/AGM-\u2060?65D 小牛/);
  await search.fill('Kh31A');
  await list
    .getByRole('button')
    .filter({ has: page.getByText(/^Kh-\u2060?31A$/) })
    .click();
  await expect(selected).toContainText(/Kh-\u2060?31A/);
  await page.goto('/missiles/3d/');
  const picker = page.locator('#missile');
  await expect(picker.locator('option')).toHaveCount(count);
  await page.getByRole('searchbox').fill('霹雳5b');
  await picker.selectOption('su_pl5b');
  await expect(picker.locator('option:checked')).toHaveText('霹雳-5B');
  await page.locator('.site-language-button').click();
  await page.getByRole('option', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/missiles\/3d\//);
  await picker.selectOption('su_pl5b');
  await expect(picker.locator('option:checked')).toHaveText('PL-5B');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('searchbox').fill('Sidewinder');
  await expect(picker.locator('option[value="us_aim9l_sidewinder"]')).toHaveText('AIM-9L');
  const sizes = await page.evaluate(() => ({
    w: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(sizes.scroll).toBeLessThanOrEqual(sizes.w);
  await page.screenshot({ path: 'artifacts/missiles/catalog-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('the boxes of the launch conditions stand in line at every width', async ({ page }) => {
  await page.goto('/missiles/');
  await expect(page.locator('.missile-option').first()).toBeVisible();
  await page.locator('.category-tabs > *').nth(2).click();
  const fields = page.locator('.conditions-grid label');
  await expect(fields.filter({ hasText: '发射平台速度' })).toBeVisible();
  for (const width of [1700, 1440, 1288, 1101, 1000, 390, 360]) {
    await page.setViewportSize({ width, height: 850 });
    const found = await fields.evaluateAll((labels) => {
      const boxes = labels.map((label) => {
        const caption = label.querySelector('span')!.getBoundingClientRect(), input = label.querySelector('input')!, box = input.getBoundingClientRect();
        return { top: Math.round(box.top), caption: caption.height, right: box.right, cut: input.scrollWidth > input.clientWidth + 1 };
      });
      const grid = labels[0].parentElement!.getBoundingClientRect(), rows = [...new Set(boxes.map((box) => box.top))].sort((a, b) => a - b);
      return {
        crooked: rows.some((top, at) => at > 0 && top - rows[at - 1] < 40),
        broken: boxes.some((box) => box.caption > 26),
        outside: boxes.some((box) => box.right > grid.right + 1 || box.cut),
      };
    });
    expect(found, `${width}px`).toEqual({ crooked: false, broken: false, outside: false });
  }
});

test('ten missiles can be compared, each with a colour of its own that it keeps', async ({ page }) => {
  await page.goto('/missiles/');
  const chosen = page.locator('.selected-missile'), lines = page.locator('.flight-line'), options = page.locator('.missile-option:not(:disabled)');
  await expect(chosen).toHaveCount(2);
  for (let count = 3; count <= 10; count++) {
    await options.first().click();
    await expect(chosen).toHaveCount(count);
  }
  await expect(page.locator('.selected-heading')).toContainText('10 / 10');
  await expect(options).toHaveCount(0);
  const strokes = () => lines.evaluateAll((all) => all.map((line) => getComputedStyle(line).stroke));
  const before = await strokes();
  expect(new Set(before).size).toBe(10);
  await chosen.nth(4).hover();
  await expect(lines.nth(4)).not.toHaveAttribute('style', /opacity/);
  await expect(lines.nth(5)).toHaveAttribute('style', /opacity/);
  await chosen.nth(4).getByRole('button').click();
  await expect(chosen).toHaveCount(9);
  expect(await strokes()).toEqual(before.filter((_, index) => index !== 4));
});
