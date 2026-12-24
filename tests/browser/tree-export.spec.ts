import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** Width and height from a JPEG's start-of-frame marker. */
function jpegSize(bytes: Buffer) {
  for (let i = 2; i < bytes.length; ) {
    const marker = bytes[i + 1];
    const length = bytes.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { height: bytes.readUInt16BE(i + 5), width: bytes.readUInt16BE(i + 7) };
    i += 2 + length;
  }
  throw Error('no frame');
}

for (const offline of [false, true])
  test(`the tree downloads as an image like the screen${offline ? ' (pictures unavailable)' : ''}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // The encyclopedia pictures: a small valid PNG with CORS, or unreachable.
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    await page.route(/https:\/\/static\.encyclopedia\.warthunder\.com\//, (route) =>
      offline ? route.abort() : route.fulfill({ body: png, headers: { 'Content-Type': 'image/png', 'Access-Control-Allow-Origin': '*' } }),
    );
    await page.route(/https:\/\/fonts\./, (route) => route.abort());
    await page.addInitScript((theme) => localStorage.setItem('wt-theme', theme), offline ? 'dark' : 'light');
    await page.goto('/tree/');
    // A transparent body must not turn the theme's actual page colour black in the JPEG.
    await page.addStyleTag({ content: 'body { background: transparent !important; }' });
    const plan = page.getByRole('region', { name: '研发计划' });
    const exportButton = plan.getByRole('button', { name: '导出图片' });
    // The whole tree exports even before anything is chosen.
    await expect(exportButton).toBeEnabled();
    for (const id of ['us_m2a4', 'us_m3_stuart']) {
      const card = page.locator(`[data-vehicle-id="${id}"]`);
      await card.getByRole('button', { name: /^选择 / }).click();
    }
    await expect(plan).toContainText('2 辆');
    const [file] = await Promise.all([page.waitForEvent('download'), exportButton.click()]);
    expect(file.suggestedFilename()).toMatch(/^科技树-美国-陆军-\d{8}\.jpg$/);
    const bytes = readFileSync((await file.path())!);
    // A JPEG of the whole tree (title strip, every rank, totals), at up to twice the CSS size.
    expect([bytes[0], bytes[1]]).toEqual([0xff, 0xd8]);
    const tree = await page.locator('.tree-canvas').evaluate((el) => ({ w: (el as HTMLElement).offsetWidth, h: (el as HTMLElement).offsetHeight }));
    const size = jpegSize(bytes);
    expect(size.width).toBeGreaterThanOrEqual(tree.w);
    expect(size.height).toBeGreaterThan(tree.h);
    expect(bytes.length).toBeLessThan(8 * 1048576);
    const difference = await page.evaluate(async (jpeg) => {
      const image = new Image();
      image.src = 'data:image/jpeg;base64,' + jpeg;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = getComputedStyle(document.documentElement).backgroundColor;
      ctx.fillRect(0, 0, 1, 1);
      const expected = ctx.getImageData(0, 0, 1, 1).data;
      if (expected[3] !== 255) throw new Error('Expected an opaque theme background');
      const errors = [8, image.naturalHeight - 8].map((y) => {
        ctx.drawImage(image, 8, y, 1, 1, 0, 0, 1, 1);
        const actual = ctx.getImageData(0, 0, 1, 1).data;
        return Math.max(...[0, 1, 2].map((i) => Math.abs(actual[i] - expected[i])));
      });
      return Math.max(...errors);
    }, bytes.toString('base64'));
    expect(difference).toBeLessThan(6);
    // The live tree is left as it was (lazy pictures, stylesheet-coloured lines).
    await expect(page.locator('.tree-canvas')).toHaveCount(1);
    await expect(page.locator('.plan-bar')).toHaveCount(1);
    expect(await page.locator('.tree-lines > path[stroke]').count()).toBe(0);
    await expect(exportButton).toBeEnabled();
    expect(errors).toEqual([]);
  });
