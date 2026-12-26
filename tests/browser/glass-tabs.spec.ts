import { expect, test, type Page } from '@playwright/test';

/** Notes where the mark, the battle modes and the tree are in every frame from now on. */
const watch = (page: Page) => page.evaluate(() => {
  const control = document.querySelector<HTMLElement>('.branch-tabs')!, seen = { mark: [] as number[], arcade: [] as number[], tree: [] as number[] };
  Object.assign(window, { seen });
  const note = () => {
    if (control.dataset.glide !== undefined) seen.mark.push(new DOMMatrix(getComputedStyle(control, '::before').transform).e);
    seen.arcade.push(document.querySelector('.mode-tabs button')!.getBoundingClientRect().left);
    seen.tree.push(document.querySelector('.tree-viewport')!.getBoundingClientRect().top);
    requestAnimationFrame(note);
  };
  note();
});
const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: { mark: number[]; arcade: number[]; tree: number[] } }).seen);

test('the mark slides to the clicked branch without going back and leaves nothing behind', async ({ page }) => {
  await page.goto('/tree/?country=usa&type=ground');
  const control = page.locator('.branch-tabs'), buttons = control.locator('button');
  await expect(buttons).toHaveCount(5);
  const rest = await buttons.first().evaluate((button) => getComputedStyle(button).backgroundColor);
  await watch(page);
  await buttons.nth(2).click();
  await expect(buttons.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(control).not.toHaveAttribute('data-glide', /.*/, { timeout: 5000 });
  const { mark } = await seen(page);
  // From the left (negative) to its place at 0, in several steps, always onwards.
  expect(new Set(mark.map(Math.round)).size).toBeGreaterThan(4);
  expect(mark[0]).toBeLessThan(-20);
  expect(mark.every((x, i) => x <= 0.01 && (i === 0 || x >= mark[i - 1] - 0.01))).toBe(true);
  await expect(page.locator('[data-glide-out],[data-glide-along]')).toHaveCount(0);
  expect((await control.getAttribute('style')) || '').toBe('');
  expect(await buttons.nth(2).evaluate((button) => getComputedStyle(button).backgroundColor)).toBe(rest);
});

test('the battle modes slide along when a branch has more of them', async ({ page }) => {
  await page.goto('/tree/?country=usa&type=ground');
  await expect(page.locator('.mode-tabs button')).toHaveCount(3);
  await watch(page);
  await page.locator('.branch-tabs button').nth(1).click();
  await expect(page.locator('.mode-tabs button')).toHaveCount(5);
  await expect(page.locator('.mode-tabs')).not.toHaveAttribute('data-glide-along', /.*/, { timeout: 5000 });
  const { arcade } = await seen(page), way = arcade[0] - arcade.at(-1)!;
  expect(way).toBeGreaterThan(100);
  expect(arcade.every((x, i) => i === 0 || x <= arcade[i - 1] + 0.5)).toBe(true);
  expect(new Set(arcade.map(Math.round)).size).toBeGreaterThan(5);
});

test('the battle modes switch like the branches: only the marked one shows its code, and it opens on the way', async ({ page }) => {
  await page.goto('/tree/?country=usa&type=aviation');
  const control = page.locator('.mode-tabs'), codes = control.locator('small');
  await expect(codes).toHaveCount(5);
  const shown = () => codes.evaluateAll((all) => all.filter((code) => code.getClientRects().length > 0).map((code) => code.textContent));
  expect(await shown()).toEqual(['RB']);
  const place = () => control.locator('button').nth(2).evaluate((button) => button.getBoundingClientRect().left);
  const before = await place();
  await control.locator('button').nth(3).click();
  await expect(control.locator('button').nth(3)).toHaveAttribute('aria-pressed', 'true');
  await expect(control).not.toHaveAttribute('data-glide', /.*/, { timeout: 5000 });
  expect(await shown()).toEqual(['SB']);
  // The neighbour in between has moved over: the code beside it has closed.
  expect(before - (await place())).toBeGreaterThan(12);
  await expect(page.locator('[data-glide-out]')).toHaveCount(0);
});

test.describe('at 125 %', () => {
  test.use({ deviceScaleFactor: 1.25 });
  test('the gap round the mark is equally wide on every side', async ({ page }) => {
    await page.goto('/tree/?country=usa&type=ground');
    const gaps = await page.locator('.branch-tabs').evaluate((control) => {
      const pixel = (x: number) => Math.round(x * devicePixelRatio), outer = control.getBoundingClientRect(), mark = control.firstElementChild!.getBoundingClientRect();
      return [pixel(mark.left) - pixel(outer.left), pixel(mark.top) - pixel(outer.top), pixel(outer.bottom) - pixel(mark.bottom)];
    });
    expect(gaps).toEqual([5, 5, 5]);
  });
});

for (const width of [1000, 1280, 1366, 1440]) test(`switching branches does not push the tree up or down at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  await page.goto('/de/tree/?country=britain&type=ground');
  await expect(page.locator('.vehicle-card').first()).toBeVisible();
  await watch(page);
  for (const branch of [1, 2, 3, 4, 0]) {
    await page.locator('.branch-tabs button').nth(branch).click();
    await expect(page.locator('.branch-tabs button').nth(branch)).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(300);
  }
  const { tree } = await seen(page);
  expect(Math.max(...tree) - Math.min(...tree)).toBeLessThan(1);
});

test('no sliding when the system asks for reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tree/?country=usa&type=ground');
  await watch(page);
  await page.locator('.branch-tabs button').nth(3).click();
  await expect(page.locator('.branch-tabs button').nth(3)).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(300);
  expect((await seen(page)).mark).toEqual([]);
});

/** Presses the marked button, moves to the middle of another one and lets go. */
async function drag(page: Page, control: string, to: number, back = false) {
  const marked = page.locator(`${control} > :is([aria-pressed=true],.active)`).first(), a = (await marked.boundingBox())!, z = (await page.locator(`${control} > button`).nth(to).boundingBox())!;
  const y = a.y + a.height / 2, x = a.x + a.width / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(z.x + z.width / 2, y, { steps: 8 });
  await expect(page.locator(control)).toHaveAttribute('data-glide-held', '');
  if (back) await page.mouse.move(x + 3, y, { steps: 8 });
  await page.mouse.up();
}

test('the mark can be dragged to another branch or battle mode', async ({ page }) => {
  await page.goto('/tree/?country=usa&type=ground');
  const control = page.locator('.branch-tabs'), buttons = control.locator('button');
  await expect(buttons).toHaveCount(5);
  await drag(page, '.branch-tabs', 2);
  await expect(buttons.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(control).not.toHaveAttribute('data-glide', /.*/, { timeout: 5000 });
  expect((await control.getAttribute('style')) || '').toBe('');
  await expect(page.locator('[data-glide-held],[data-glide-aim]')).toHaveCount(0);
  await drag(page, '.mode-tabs', 0);
  await expect(page.locator('.mode-tabs button').first()).toHaveAttribute('aria-pressed', 'true');
  // Put back where it was: nothing changes, and a click works as before.
  await drag(page, '.branch-tabs', 4, true);
  await expect(control).not.toHaveAttribute('data-glide', /.*/, { timeout: 5000 });
  await expect(buttons.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await buttons.nth(0).click();
  await expect(buttons.nth(0)).toHaveAttribute('aria-pressed', 'true');
});

test('a branch the nation does not have cannot be chosen by dragging', async ({ page }) => {
  await page.goto('/tree/?country=china&type=ground');
  const buttons = page.locator('.branch-tabs button');
  await expect(buttons.nth(4)).toBeDisabled();
  await drag(page, '.branch-tabs', 4);
  await expect(buttons.nth(2)).toHaveAttribute('aria-pressed', 'true');
});

test('vehicle names follow the language of the page, whatever was chosen before', async ({ page }) => {
  await page.goto('/tree/?country=usa&type=ground');
  await page.evaluate(() => localStorage.setItem('wt-vehicle-name-language', 'en'));
  await page.goto('/tree/?country=germany&type=ground');
  await expect(page.locator('.vehicle-card .vehicle-name', { hasText: '三号坦克' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /中文名称|English names/ })).toHaveCount(0);
});
