// Run alongside npm run preview:paint
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { unzipSync } from 'fflate';
import { clear, fixStage, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
try {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(url);
  await page.waitForFunction(() => !document.querySelector('#upload').disabled);
  await fixStage(page);
  await page.getByText('右侧', { exact: true }).click();
  async function upload(color, name) {
    const image = createCanvas(100, 60),
      ctx = image.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 100, 20);
    ctx.fillRect(0, 20, 20, 40);
    await page.setInputFiles('#file', {
      name,
      mimeType: 'image/png',
      buffer: image.toBuffer('image/png'),
    });
    await page.waitForFunction(
      (n) => document.querySelector('#layers [aria-selected=true]')?.textContent.includes(n),
      name,
    );
  }
  async function exportBody() {
    const pending = page.waitForEvent('download');
    await page.click('#save');
    const zip = unzipSync(await readFile(await (await pending).path()));
    const body = zip['WTWIKI_2S38/2s38_body.tga'];
    assert.equal(body.length, 2048 * 2048 * 4 + 18);
    return body;
  }
  await page.waitForTimeout(900);
  await page.mouse.click(190, 550);
  // One wheel alone takes paint; the rest of this test looks at the parts' own textures.
  assert(await page.isEnabled('#save'));
  await page.click('#undo');
  assert(await page.isDisabled('#save'));
  await page.check('#linked');
  await page.mouse.move(265, 430);
  await page.mouse.down();
  for (const [x, y] of [
    [299, 430],
    [309, 443],
    [282, 456],
    [308, 461],
    [310, 478],
    [298, 486],
    [264, 486],
  ])
    await page.mouse.move(x, y, { steps: 3 });
  await page.mouse.up();
  // The side is mirrored: the drawing stays under the pointer and nothing appears at the rear.
  assert.match(await page.innerText('#status'), /已绘制/);
  assert.equal(await page.locator('#layers button').count(), 0);
  async function pixel(x, y) {
    await page.mouse.move(600, 640);
    await page.waitForTimeout(150);
    const image = await loadImage(await page.screenshot({ clip: { x, y, width: 1, height: 1 } }));
    const ctx = createCanvas(1, 1).getContext('2d');
    ctx.drawImage(image, 0, 0);
    return ctx.getImageData(0, 0, 1, 1).data;
  }
  const isRed = ([r, g, b]) => r > g * 1.6 && r > b * 1.6;
  assert(isRed(await pixel(290, 430)), 'the stroke is where it was drawn');
  const hand = await exportBody();
  await page.locator('#tools button').nth(1).click();
  await page.mouse.move(280, 430);
  await page.mouse.down();
  await page.mouse.move(298, 430, { steps: 4 });
  await page.mouse.up();
  assert(!isRed(await pixel(290, 430)), 'the eraser works there as well');
  await page.click('#undo');
  assert(isRed(await pixel(290, 430)));
  await page.locator('#tools button').nth(0).click();
  await page.click('#undo');
  assert(await page.isDisabled('#save'));
  await page.click('#redo');
  assert(Buffer.from(hand).equals(await exportBody()));
  await clear(page);
  await page.click('#addText');
  await page.mouse.click(290, 451);
  assert.match(await page.innerText('#status'), /另一侧文字会反向/);
  await exportBody();
  await clear(page);
  await upload('#ff0000', 'red.png');
  await page.mouse.click(380, 378);
  await page.mouse.down();
  await page.mouse.move(288, 453, { steps: 3 });
  await page.mouse.up();
  await page.locator('#scale').fill('108');
  await page.locator('#rotation').fill('20');
  const first = await exportBody();
  let red = 0;
  for (let i = 18; i < first.length; i += 4) if (first[i + 3] > 128 && first[i + 2] > 200) red++;
  assert(red > 3000 && red < 20000);
  await upload('#00ff00', 'green.png');
  await page.mouse.click(288, 453);
  const second = await exportBody();
  let green = 0;
  for (let i = 18; i < second.length; i += 4)
    if (second[i + 3] > 128 && second[i + 1] > 200) green++;
  assert(green > 1000);
  await page.click('#removeImage');
  assert(Buffer.from(first).equals(await exportBody()));
  await page.click('#undo');
  assert(Buffer.from(second).equals(await exportBody()));
  await clear(page);
  assert(await page.locator('#save').isDisabled());
  await page.click('#undo');
  assert(Buffer.from(second).equals(await exportBody()));
  await clear(page);
  await page.click('#addText');
  await page.fill('#words', '先锋 38');
  await page.press('#words', 'Enter');
  await page.selectOption('#family', { label: '黑体' });
  await page.fill('#fill', '#ff0000');
  await page.fill('#outline', '#0000ff');
  await page.fill('#thickness', '6');
  await page.mouse.click(380, 378);
  await page.mouse.down();
  await page.mouse.move(288, 455, { steps: 3 });
  await page.mouse.up();
  await page.fill('#scale', '122');
  await page.fill('#rotation', '-7');
  const text = await exportBody();
  function colors(data) {
    let fill = 0,
      border = 0;
    for (let i = 18; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      if (data[i] > 200) border++;
      if (data[i + 2] > 200) fill++;
    }
    return { fill, border };
  }
  assert(colors(text).fill > 500 && colors(text).border > 500);
  await page.fill('#thickness', '0');
  assert.equal(colors(await exportBody()).border, 0);
  await page.click('#undo');
  assert(Buffer.from(text).equals(await exportBody()));
  await page.fill('#words', 'WT 2026');
  await page.press('#words', 'Enter');
  assert(!Buffer.from(text).equals(await exportBody()));
  await page.click('#undo');
  assert.equal(await page.inputValue('#words'), '先锋 38');
  assert(Buffer.from(text).equals(await exportBody()));
  await page.click('#addText');
  await page.fill('#words', '第二层');
  await page.press('#words', 'Enter');
  // The newest layer is the first row.
  assert.deepEqual(await page.locator('#layers button span').allInnerTexts(), [
    '第二层',
    '先锋 38',
  ]);
  await page.locator('#layers button').last().click();
  assert.equal(await page.inputValue('#words'), '先锋 38');
  assert.equal(await page.inputValue('#rotation'), '-7');
  assert.equal(await page.inputValue('#scale'), '122');
  assert.deepEqual(errors, []);
  console.log('Decal move, scale, rotation, compositing, deletion, clear and undo passed', {
    red,
    green,
  });
} finally {
  await browser.close();
}
