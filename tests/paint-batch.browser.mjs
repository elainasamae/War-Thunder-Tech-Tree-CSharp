// Run alongside npm run preview:paint. Several pictures at once, what is not placed, barrels, and a page that is loaded anew
// right after the last step.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createCanvas } from '@napi-rs/canvas';
import { fixStage, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
/** A picture that takes a while to be written again. */
function picture(name, size) {
  const canvas = createCanvas(size, size / 2),
    ctx = canvas.getContext('2d'),
    image = ctx.createImageData(size, size / 2);
  for (let i = 0; i < image.data.length; i++) image.data[i] = i % 4 === 3 ? 200 : (i * 7919) % 253;
  ctx.putImageData(image, 0, 0);
  return { name, mimeType: 'image/png', buffer: canvas.toBuffer('image/png') };
}
try {
  const page = await browser.newPage({ viewport }),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // A question before the page goes would mean that something is lost.
  page.on('dialog', (d) => {
    errors.push(d.type());
    return d.accept();
  });
  const ready = () =>
      page.waitForFunction(
        () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
        null,
        { timeout: 60000 },
      ),
    status = () => page.innerText('#status'),
    said = (what) =>
      page.waitForFunction(
        (what) => document.querySelector('#status').textContent.includes(what),
        what,
      );
  await page.goto(url + '?vehicle=ussr_2s38', { waitUntil: 'commit' });
  await ready();
  await fixStage(page);
  await page.locator('#views').getByText('右侧', { exact: true }).click();
  await page.setInputFiles('#file', [
    picture('a.png', 1800),
    { name: 'no.txt', mimeType: 'text/plain', buffer: Buffer.from('no picture') },
    picture('b.png', 1700),
    picture('c.png', 1600),
  ]);
  await said('已加入 3 张图片');
  assert.match(await status(), /no\.txt：只支持 PNG/);
  assert.equal(await page.locator('#layers button').count(), 3);
  assert.match(await page.innerText('#layers [aria-selected=true]'), /a\.png/);
  // Right beside the barrel, which is only a few pixels high.
  await page.mouse.click(660, 68 + 296);
  assert.match(await status(), /已放置 · 主炮/);
  await page.mouse.click(660, 68 + 200);
  assert.match(await status(), /请将贴花移到/);
  assert.equal(await page.innerText('#tidy'), '移除 2 个未放置的');
  await page.click('#tidy');
  assert.equal(await page.locator('#layers button').count(), 1);
  assert(await page.isHidden('#tidy'));
  await page.click('#undo');
  assert.equal(await page.locator('#layers button').count(), 3);
  // Dropped on the stage.
  const { buffer } = picture('d.png', 1500);
  await page.evaluate(async (data) => {
    const files = new DataTransfer();
    files.items.add(
      new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], 'd.png', {
        type: 'image/png',
      }),
    );
    document
      .querySelector('#stage')
      .dispatchEvent(
        new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: files }),
      );
  }, buffer.toString('base64'));
  await said('图片已就绪');
  await page.mouse.click(300, 68 + 375);
  assert.match(await status(), /已放置/);
  // A picture that hangs over the edge is said before the export.
  await page.evaluate(() => {
    const input = document.querySelector('#scale');
    input.value = '400';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
  });
  await page.click('#inspect');
  await page.waitForFunction(() => /^检查完成/.test(document.querySelector('#status').textContent));
  assert.match(await page.innerText('#riskReport'), /贴花“d\.png” · 有 \d+% 被切掉/);
  assert.doesNotMatch(await page.innerText('#riskReport'), /未检出导出冲突/);
  await page.click('#inspect');
  // New pictures and a text, and the page is loaded anew at once.
  await page.check('#both', { force: true });
  await page.setInputFiles('#file', [picture('e.png', 2048), picture('f.png', 2000)]);
  await said('已加入 2 张图片');
  await page.mouse.click(420, 68 + 385);
  await page.click('#addText');
  await page.fill('#words', '最后');
  await page.press('#words', 'Enter');
  await page.mouse.click(200, 68 + 375);
  const names = () => page.locator('#layers span').allInnerTexts(),
    before = await names();
  assert.equal(before.length, 7);
  await page.reload({ waitUntil: 'commit' });
  await ready();
  assert.match(await status(), /已恢复上次的涂装/);
  assert.doesNotMatch(await status(), /没来得及/);
  assert.deepEqual(await names(), before);
  assert.equal(await page.locator('#layers small:text("未放置")').count(), 3);
  assert(await page.isChecked('#both'), 'the switches stay as well');
  assert.deepEqual(errors, []);
  console.log(
    'Several pictures, tidying, the barrel, the check, and a page loaded anew in a hurry',
  );
} finally {
  await browser.close();
}
