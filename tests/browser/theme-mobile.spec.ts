import { expect, test, type Page } from '@playwright/test';

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });
const routes = ['/', '/tree/', '/blacklist/', '/missiles/', '/missiles/3d/', '/replays/'];
async function offline(page: Page) {
  await page.route(/^https:\/\//, (route) => route.abort());
}

test('the theme icon is inside the native select hit area and its focus ring', async ({ page }) => {
  await offline(page);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const control = page.locator('.site-header .theme-control');
    const select = control.getByRole('combobox');
    await select.focus();
    await expect(control).toHaveCSS('outline-style', 'solid');
    await expect(select).toHaveCSS('outline-style', 'none');
    const hitsSelect = await control.locator('svg').evaluate(icon => {
      const rect = icon.getBoundingClientRect();
      return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === icon.parentElement?.querySelector('select');
    });
    expect(hitsSelect).toBe(true);
  }
});
async function fits(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  const theme = page.getByRole('combobox', { name: '页面主题' });
  await expect(theme).toBeVisible();
  const box = await theme.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
}

test('theme switch sits at the same spot in the shared header on every page', async ({ page }) => {
  await offline(page);
  for (const width of [320, 390, 768, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    let reference: { x: number; y: number; width: number; height: number } | null = null;
    for (const path of routes) {
      await page.goto(path);
      const control = page.locator('.site-header .theme-control');
      await expect(control).toBeVisible();
      for (const preference of ['system', 'dark', 'light']) {
        await page.getByRole('combobox', { name: '页面主题' }).selectOption(preference);
        const rect = (await control.boundingBox())!;
        if (!reference) reference = rect;
        for (const key of ['x', 'y', 'width', 'height'] as const)
          expect(Math.abs(rect[key] - reference[key])).toBeLessThanOrEqual(1);
        const overlaps = await page
          .locator('header a, header button, .nation-list button')
          .evaluateAll(
            (nodes, corner) =>
              nodes
                .filter((node) => {
                  const box = node.getBoundingClientRect();
                  return (
                    box.width &&
                    box.height &&
                    box.left < corner.x + corner.width &&
                    box.right > corner.x &&
                    box.top < corner.y + corner.height &&
                    box.bottom > corner.y
                  );
                })
                .map((node) => node.textContent?.trim()),
            rect,
          );
        expect(overlaps).toEqual([]);
      }
      await fits(page);
      if (width === 1440 && path === '/missiles/')
        await page.screenshot({ path: 'artifacts/aligned-theme-desktop.png' });
      if (width === 390 && path === '/missiles/3d/')
        await page.screenshot({ path: 'artifacts/aligned-theme-mobile.png', fullPage: true });
    }
  }
});

test('system theme follows changes; manual preference persists across every page and reload', async ({
  page,
}) => {
  await offline(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // A first visit opens in the dark tactical theme; following the system is an explicit choice.
  await expect(page.getByRole('combobox', { name: '页面主题' })).toHaveValue('dark');
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('system');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('dark');
  await page.emulateMedia({ colorScheme: 'light' });
  for (const path of routes) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('combobox', { name: '页面主题' })).toHaveValue('dark');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(
      'dark',
    );
    expect(await page.locator('meta[name="theme-color"]').getAttribute('content')).toBe('#0f1318');
  }
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('system');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('theme synchronizes between tabs and survives unavailable local storage', async ({
  context,
  page,
}) => {
  await offline(page);
  await page.goto('/missiles/');
  const other = await context.newPage();
  await offline(other);
  await other.goto('/blacklist/');
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('dark');
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(other.getByRole('combobox', { name: '页面主题' })).toHaveValue('dark');
  await other.close();
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('unavailable');
      },
    }),
  );
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await expect(page.getByRole('combobox', { name: '页面主题' })).toHaveValue('system');
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

for (const width of [320, 390, 768]) {
  test(`all pages fit ${width}px touch screens in both themes`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width, height: 844 },
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
      baseURL: 'http://127.0.0.1:4173',
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await offline(page);
    for (const path of routes) {
      await page.goto(path);
      await fits(page);
      const inputs = page.locator(
        'input:not([type="checkbox"]):not([type="range"]), textarea, select',
      );
      expect(
        await inputs.evaluateAll((nodes) =>
          nodes.every((node) => parseFloat(getComputedStyle(node).fontSize) >= 16),
        ),
      ).toBe(true);
      await page.getByRole('combobox', { name: '页面主题' }).selectOption('light');
      await fits(page);
      await page.getByRole('combobox', { name: '页面主题' }).selectOption('dark');
      await fits(page);
      if (width === 390)
        await page.screenshot({
          path: `artifacts/theme-${path === '/' ? 'tree' : path.replaceAll('/', '-')}-mobile.png`,
          fullPage: true,
        });
    }
    expect(errors).toEqual([]);
    await context.close();
  });
}

test('phone tree details, modification selection and long press work without shifting the page', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    colorScheme: 'dark',
    baseURL: 'http://127.0.0.1:4173',
  });
  const page = await context.newPage();
  await offline(page);
  await page.goto('/tree/');
  await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill('us_m2a4');
  const info = page.getByRole('button', { name: '查看 M2A4 详情', exact: true });
  await info.tap();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('tab', { name: '改装件', exact: true }).tap();
  const mod = page.locator('[data-mod-id]').first();
  await expect(mod).toBeVisible();
  await mod.tap();
  await expect(page.locator('.mod-resource-summary')).toBeVisible();
  await expect(page.locator('.mod-detail-popover')).not.toBeVisible();
  const resourceText = await page.locator('.mod-resource-summary').textContent();
  // Real touch pointer events exercise the same path as a sustained phone press.
  await mod.dispatchEvent('pointerdown', {
    pointerType: 'touch',
    isPrimary: true,
    clientX: 220,
    clientY: 300,
  });
  await expect(page.locator('.mod-detail-popover')).toBeVisible();
  await mod.dispatchEvent('pointerup', { pointerType: 'touch', isPrimary: true });
  await mod.dispatchEvent('click');
  expect(await page.locator('.mod-resource-summary').textContent()).toBe(resourceText);
  const popover = await page.locator('.mod-detail-popover').boundingBox();
  expect(popover!.x).toBeGreaterThanOrEqual(0);
  expect(popover!.x + popover!.width).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: '关闭改装件详情' }).tap();
  await fits(page);
  await page.screenshot({ path: 'artifacts/theme-modifications-mobile.png' });
  await page.getByRole('button', { name: '关闭载具详情' }).tap();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await context.close();
});

test('3D theme changes without resetting coordinates or playback', async ({ page }) => {
  await offline(page);
  await page.goto('/missiles/3d/');
  const x = page.getByLabel('发射点 X 坐标', { exact: true });
  await x.fill('1234');
  await x.press('Enter');
  await expect(page.getByTestId('scene-canvas')).toBeVisible();
  const timeline = page.getByRole('slider', { name: '弹道时间' });
  await timeline.focus();
  await timeline.press('ArrowRight');
  const time = await timeline.inputValue();
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('dark');
  await expect(x).toHaveValue('1234');
  await expect(timeline).toHaveValue(time);
  await page.screenshot({ path: 'artifacts/theme-3d-desktop.png' });
  await page.getByRole('combobox', { name: '页面主题' }).selectOption('light');
  await expect(x).toHaveValue('1234');
  await expect(timeline).toHaveValue(time);
});

test('a finger tap near the 2D missile opens readable night telemetry', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    colorScheme: 'dark',
    baseURL: 'http://127.0.0.1:4173',
  });
  const page = await context.newPage();
  await offline(page);
  await page.goto('/missiles/');
  await page.getByRole('button', { name: '移除 R-27ER', exact: true }).tap();
  const marker = page.getByRole('button', {
    name: '查看 AIM-120A AMRAAM 当前参数',
    exact: true,
  });
  await marker.scrollIntoViewIfNeeded();
  const box = (await marker.boundingBox())!;
  // Deliberately miss the 5px dot; the phone hit area should still find it.
  await page.touchscreen.tap(box.x + box.width / 2 + 18, box.y + box.height / 2);
  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText('攻角');
  const card = (await tooltip.boundingBox())!;
  expect(card.x).toBeGreaterThanOrEqual(0);
  expect(card.x + card.width).toBeLessThanOrEqual(390);
  expect(card.y + card.height).toBeLessThanOrEqual(844);
  expect(
    await tooltip
      .locator('dt')
      .first()
      .evaluate((node) => parseFloat(getComputedStyle(node).fontSize)),
  ).toBeGreaterThanOrEqual(12);
  await page.screenshot({ path: 'artifacts/theme-telemetry-mobile.png' });
  await page.locator('.playback button').first().tap();
  await expect(tooltip).not.toBeVisible();
  await context.close();
});
