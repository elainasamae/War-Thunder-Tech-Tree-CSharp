// Run alongside npm run preview:paint. Both sides: what is drawn on one side stands upright on the other.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { clear, fixStage, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
try {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => !document.querySelector('#upload').disabled);
  await fixStage(page);
  const view = async (name) => {
    await page.getByText(name, { exact: true }).click();
    await page.waitForTimeout(700);
  };
  async function red(...points) {
    await page.mouse.move(600, 660);
    await page.waitForTimeout(200);
    const image = await loadImage(await page.screenshot());
    const canvas = createCanvas(image.width, image.height),
      ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    return points.map(([x, y]) => {
      const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
      return r > g * 1.6 && r > b * 1.6;
    });
  }
  async function line(...points) {
    await page.mouse.move(...points[0]);
    await page.mouse.down();
    for (const point of points.slice(1)) await page.mouse.move(...point, { steps: 6 });
    await page.mouse.up();
  }
  await page.check('#both');
  await page.fill('#size', '6');
  await view('右侧');
  // An L in two strokes on the rear panel, whose sides have textures of their own: 105 … 165 on the screen.
  await line([105, 424], [105, 450]);
  await line([105, 450], [165, 450]);
  assert.match(await page.innerText('#status'), /另一侧已同步/);
  assert.deepEqual(await red([105, 432], [150, 450], [165, 432]), [true, true, false]);
  await view('左侧');
  // The middle of the L, 135, stands at 820 - 135 there; its upright is again at the left.
  const upright = [685 - 30, 432],
    foot = [685 + 15, 450],
    mirrored = [685 + 30, 432];
  assert.deepEqual(
    await red(upright, foot, mirrored),
    [true, true, false],
    'upright on the other side',
  );
  // One step back takes a stroke from both sides.
  await page.click('#undo');
  assert.deepEqual(await red(foot), [false]);
  await page.click('#redo');
  assert.deepEqual(await red(upright, foot), [true, true]);
  // The rubber works on both sides as well, from either of them.
  await tool(page, 1);
  await page.fill('#size', '20');
  await line([650, 420], [650, 445], [662, 430]);
  assert.deepEqual(await red(upright), [false]);
  await view('右侧');
  assert.deepEqual(await red([105, 428]), [false]);
  await clear(page);
  assert.deepEqual(await red([150, 450]), [false]);
  // In the middle both sides share the part's texture. The layer over the whole vehicle has a place for each of them.
  await tool(page, 0);
  await page.fill('#size', '6');
  await line([280, 430], [280, 460]);
  await line([280, 460], [330, 460]);
  assert.match(await page.innerText('#status'), /另一侧已同步/);
  assert.deepEqual(await red([280, 440], [320, 460], [330, 440]), [true, true, false]);
  await view('左侧');
  assert.deepEqual(await red([490, 440], [525, 460], [540, 440]), [true, true, false]);
  await view('右侧');
  await clear(page);
  // Together with all fittings of the same kind it is drawn into the parts' texture, reversed on the other side.
  await page.check('#linked');
  await line([280, 430], [280, 460]);
  await line([280, 460], [330, 460]);
  await view('左侧');
  assert.deepEqual(await red([540, 440], [500, 460], [490, 440]), [true, true, false]);
  await view('右侧');
  await page.uncheck('#linked');
  await clear(page);
  // A text follows the switch.
  await page.click('#addText');
  await page.fill('#fill', '#ff0000');
  await page.fill('#thickness', '0');
  await page.mouse.click(135, 437);
  assert.match(await page.innerText('#status'), /两侧都是正的/);
  await page.uncheck('#both');
  assert.match(await page.innerText('#status'), /已取消另一侧/);
  await page.check('#both');
  assert.match(await page.innerText('#status'), /两侧都是正的/);
  assert.deepEqual(errors, []);
  console.log('Both sides: drawing, undo, rubber, shared places and text passed');
} finally {
  await browser.close();
}
