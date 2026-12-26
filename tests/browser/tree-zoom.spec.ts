import { test, expect, type CDPSession } from '@playwright/test';

async function touch(
  cdp: CDPSession,
  type: 'touchStart' | 'touchEnd' | 'touchMove' | 'touchCancel',
  points: { x: number; y: number; id: number }[],
) {
  await cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map((point) => ({ ...point, radiusX: 3, radiusY: 3, force: 1 })),
  });
}

test('real two-finger touch zooms only the tree, anchors the midpoint and preserves scrolling and selection', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  try {
    await page.route(/^https:\/\//, (route) => route.abort());
    await page.goto(baseURL + '/tree/');
    await expect(page.locator('.vehicle-card').first()).toBeVisible();
    const viewport = page.locator('.tree-viewport');
    const zoom = page.locator('.zoom-controls span');
    await viewport.evaluate((el) => {
      el.scrollLeft = 180;
      el.scrollTop = 260;
    });
    const rect = (await viewport.boundingBox())!;
    const x = rect.x + rect.width / 2,
      y = rect.y + Math.min(110, rect.height / 2);
    const before = await viewport.evaluate((el) => ({ top: el.scrollTop, left: el.scrollLeft }));
    const cdp = await context.newCDPSession(page);
    await touch(cdp, 'touchStart', [{ x: x - 50, y, id: 0 }]);
    await touch(cdp, 'touchStart', [
      { x: x - 50, y, id: 0 },
      { x: x + 50, y, id: 1 },
    ]);
    for (let distance = 52; distance <= 65; distance++)
      await touch(cdp, 'touchMove', [
        { x: x - distance, y, id: 0 },
        { x: x + distance, y, id: 1 },
      ]);
    await expect(zoom).toHaveText('130%');
    const after = await viewport.evaluate((el) => ({ top: el.scrollTop, left: el.scrollLeft }));
    expect(Math.abs(after.top - ((before.top + y - rect.y) * 1.3 - (y - rect.y)))).toBeLessThan(3);
    expect(Math.abs(after.left - ((before.left + x - rect.x) * 1.3 - (x - rect.x)))).toBeLessThan(
      3,
    );
    expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);
    await touch(cdp, 'touchEnd', []);
    await page.locator('.vehicle-select').first().dispatchEvent('click');
    await expect(page.locator('.vehicle-select[aria-pressed="true"]')).toHaveCount(0);

    // A new single-finger gesture remains a native scroll after the pinch ends.
    await touch(cdp, 'touchStart', [{ x, y: y + 70, id: 0 }]);
    for (let step = 1; step <= 8; step++)
      await touch(cdp, 'touchMove', [{ x, y: y + 70 - step * 14, id: 0 }]);
    // Pause with the finger down so the following tap is not consumed by fling cancellation.
    await page.waitForTimeout(200);
    await touch(cdp, 'touchEnd', []);
    await expect
      .poll(() => viewport.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(after.top + 30);
    await expect(zoom).toHaveText('130%');

    // The compact phone toolbar omits reset. Use the visible zoom control.
    await expect(page.getByRole('button', { name: '重置缩放', exact: true })).toBeHidden();
    const smaller = page.getByRole('button', { name: '缩小科技树', exact: true });
    for (const level of ['120%', '110%', '100%']) {
      await smaller.tap();
      await expect(zoom).toHaveText(level);
    }
    await viewport.evaluate((el) => {
      el.scrollLeft = 0;
      el.scrollTop = 0;
    });
    await page
      .locator('.vehicle-select')
      .first()
      .tap({ position: { x: 15, y: 65 } });
    await expect(page.locator('.vehicle-select[aria-pressed="true"]')).toHaveCount(1);

    const freshRect = (await viewport.boundingBox())!;
    const bx = freshRect.x + freshRect.width / 2,
      by = freshRect.y + Math.min(110, freshRect.height / 2);
    await touch(cdp, 'touchStart', [
      { x: bx - 30, y: by, id: 0 },
      { x: bx + 30, y: by, id: 1 },
    ]);
    await touch(cdp, 'touchMove', [
      { x: bx - 100, y: by, id: 0 },
      { x: bx + 100, y: by, id: 1 },
    ]);
    await expect(zoom).toHaveText('140%');
    await touch(cdp, 'touchCancel', []);
    await touch(cdp, 'touchStart', [
      { x: bx - 80, y: by, id: 0 },
      { x: bx + 80, y: by, id: 1 },
    ]);
    await touch(cdp, 'touchMove', [
      { x: bx - 10, y: by, id: 0 },
      { x: bx + 10, y: by, id: 1 },
    ]);
    await expect(zoom).toHaveText('30%');
    await touch(cdp, 'touchEnd', []);
    await expect(smaller).toBeDisabled();
  } finally {
    await context.close();
  }
});

test('trackpad pinch updates tree zoom while ordinary wheel and zoom buttons keep working', async ({
  page,
  context,
}) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.goto('/tree/');
  await expect(page.locator('.vehicle-card').first()).toBeVisible();
  const viewport = page.locator('.tree-viewport');
  const zoom = page.locator('.zoom-controls span');
  const rect = (await viewport.boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const wheel = (deltaY: number, modifiers: number) =>
    cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: rect.x + 200,
      y: rect.y + 180,
      deltaX: 0,
      deltaY,
      modifiers,
    });
  await wheel(-100, 2);
  await expect(zoom).toHaveText('122%');
  expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);
  const top = await viewport.evaluate((el) => el.scrollTop);
  await wheel(200, 0);
  await expect.poll(() => viewport.evaluate((el) => el.scrollTop)).toBeGreaterThan(top + 100);
  await expect(zoom).toHaveText('122%');
  await wheel(-500, 2);
  await expect(zoom).toHaveText('140%');
  await expect(page.getByRole('button', { name: '放大科技树', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '重置缩放', exact: true }).click();
  await page.getByRole('button', { name: '缩小科技树', exact: true }).click();
  await expect(zoom).toHaveText('90%');
});
