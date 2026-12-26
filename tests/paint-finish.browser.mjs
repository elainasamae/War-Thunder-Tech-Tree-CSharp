// Run alongside npm run preview:paint. What a finished skin needs: colours that can be typed, one colour below all paint, soft
// and ragged edges, a number that fits, and drafts that survive a browser which fails to store them for a while.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { fixStage, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [];
async function open(id, prepare) {
  const context = await browser.newContext({ viewport, acceptDownloads: true }),
    page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await prepare?.(page);
  await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
  await ready(page);
  await fixStage(page);
  return page;
}
const ready = (page) =>
    page.waitForFunction(
      () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
      null,
      { timeout: 60000 },
    ),
  status = (page) => page.innerText('#status'),
  view = (page, name) => page.locator('#views').getByText(name, { exact: true }).click(),
  set = (page, id, value) =>
    page.evaluate(
      ([id, value]) => {
        const input = document.getElementById(id);
        input.value = value;
        input.dispatchEvent(new Event('input'));
        input.dispatchEvent(new Event('change'));
      },
      [id, value],
    );
async function line(page, ...places) {
  const [[x, y], ...rest] = places;
  await page.mouse.move(x, 68 + y);
  await page.mouse.down();
  for (const [x, y] of rest) await page.mouse.move(x, 68 + y, { steps: 10 });
  await page.mouse.up();
}
async function saved(page) {
  const file = page.waitForEvent('download');
  await page.click('#save');
  return unzipSync(await readFile(await (await file).path()));
}
async function colours() {
  const page = await open('germ_leopard_2a6');
  // Typed in the panel, in both ways.
  await page.fill('#hex', '91, 98, 54');
  await page.press('#hex', 'Enter');
  assert.equal(await page.inputValue('#color'), '#5b6236');
  assert.equal(await page.inputValue('#hex'), '#5B6236');
  await page.fill('#hex', 'nothing');
  await page.press('#hex', 'Enter');
  assert.equal(await page.inputValue('#hex'), '#5B6236');
  // The window stays open while one looks for a colour, and closing it keeps what was found.
  await page.click('#color');
  const field = await page.locator('.ink-field').boundingBox();
  await page.mouse.move(field.x + 20, field.y + 20);
  await page.mouse.down();
  await page.mouse.move(field.x + field.width + 40, field.y - 30, { steps: 5 });
  await page.mouse.up();
  assert(await page.isVisible('#ink'));
  const strong = await page.inputValue('#color');
  assert(strong.includes('ff'), 'the corner has the full colour: ' + strong);
  await page.fill('.ink-hex', '#5b6236');
  await page.locator('.ink-rgb input').first().fill('92');
  assert.equal(await page.inputValue('#color'), '#5c6236');
  await page.keyboard.press('Escape');
  assert(await page.isHidden('#ink'));
  assert.equal(await page.inputValue('#color'), '#5c6236');
  await page.click('#color');
  assert(await page.isVisible('#ink'));
  await page.keyboard.press('Escape');
  assert(await page.isHidden('#ink'), 'also right after it was opened');
  await page.click('#color');
  await page.click('.ink-hue', { position: { x: 100, y: 6 } });
  await page.click('.ink-field', { position: { x: 165, y: 54 } });
  const picked = await page.inputValue('#color');
  assert.notEqual(picked, '#5c6236');
  await page.keyboard.press('Escape');
  assert.equal(await page.inputValue('#color'), picked);
  await page.click('#color');
  for (const [i, n] of ['92', '98', '54'].entries()) {
    const input = page.locator('.ink-rgb input').nth(i);
    await input.click();
    await page.setViewportSize({ ...viewport, height: viewport.height - 20 * (i + 1) });
    await input.pressSequentially(n);
    assert.equal(await input.inputValue(), n);
  }
  await page.keyboard.press('Escape');
  assert.equal(await page.inputValue('#color'), '#5c6236');
  await page.setViewportSize(viewport);
  // One colour for all of the vehicle, in the skin as well.
  await page.click('#baseFill');
  assert.match(await status(page), /整车底色已换成 #5C6236/);
  assert(await page.isEnabled('#save'));
  let files = await saved(page);
  const camouflage = (files) =>
    Object.entries(files).find(([name, bytes]) => name.endsWith('.tga') && bytes.length > 6e7);
  const [name, plain] = camouflage(files);
  for (const at of [18, 18 + 4 * 5000000, plain.length - 4])
    assert.deepEqual([...plain.subarray(at, at + 3)], [0x36, 0x62, 0x5c]);
  const config = strFromU8(Object.entries(files).find(([name]) => name.endsWith('.blk'))[1]);
  assert.match(config, /scale:r=2\.0/);
  assert(config.includes('to:t="' + name.split('/').at(-1) + '"'));
  // Nothing of it stands beside the preview.
  await page.click('#inspect');
  await page.waitForFunction(() => /^检查完成/.test(document.querySelector('#status').textContent));
  assert.match(await page.innerText('#riskReport'), /未检出导出冲突/);
  await page.click('#inspect');
  // A soft stroke upon it has colours between both.
  await view(page, '右侧');
  await set(page, 'color', '#c81010');
  await set(page, 'size', '70');
  await set(page, 'soft', '80');
  await line(page, [250, 330], [420, 335]);
  files = await saved(page);
  const between = new Set();
  for (const [file, bytes] of Object.entries(files)) {
    if (!file.endsWith('.tga')) continue;
    for (let i = 18; i < bytes.length; i += 4)
      if (bytes[i + 2] > 110 && bytes[i + 2] < 185 && bytes[i + 1] < 90 && bytes[i + 3] > 100)
        between.add((bytes[i + 2] << 8) | bytes[i + 1]);
  }
  assert(between.size > 40, 'only ' + between.size + ' colours between');
  // Undone, done again, and there after a reload.
  await page.click('#undo');
  await page.click('#undo');
  assert(await page.isHidden('#baseBack'));
  await page.click('#redo');
  assert(await page.isVisible('#baseBack'));
  await page.waitForTimeout(1500);
  await page.reload({ waitUntil: 'commit' });
  await ready(page);
  assert(await page.isVisible('#baseBack'), 'the colour is part of the draft');
  await page.click('#baseBack');
  assert.match(await status(page), /恢复原来的迷彩/);
  assert(await page.isDisabled('#save'));
  await page.context().close();
  console.log('Colours: typed, chosen, below all paint, soft; in the skin and in the draft');
}
async function numbers() {
  const page = await open('ussr_t_72b');
  await view(page, '右侧');
  const text = async () => {
    await page.click('#addText');
    await page.fill('#words', '221');
    await page.press('#words', 'Enter');
  };
  // Between blocks of armour there is room for it on one box of the turret only.
  await text();
  await page.click('#pair');
  assert.match(await status(page), /已放置 · 双侧正向/);
  const width = parseInt(await page.inputValue('#widthText'));
  assert(width > 35 && width < 60, String(width));
  assert(await page.isHidden('#fit'), 'all of it shows on both sides');
  // Typed instead of dragged.
  await page.fill('#widthText', '33');
  await page.press('#widthText', 'Enter');
  assert.equal(await page.inputValue('#scale'), '33');
  assert.equal(await page.inputValue('#widthText'), '33 cm');
  await page.fill('#angleText', '-7°');
  await page.press('#angleText', 'Enter');
  assert.equal(await page.inputValue('#rotation'), '-7');
  await page.click('#undo');
  await page.click('#undo');
  assert.equal(parseInt(await page.inputValue('#widthText')), width);
  await page.context().close();
  console.log('Numbers: upright on both sides of a turret full of blocks', width);
}
async function drafts() {
  // The store breaks down for a while: nothing is lost once it is back.
  const page = await open('ussr_2s38', (page) =>
    page.addInitScript(() => {
      const { setItem } = Storage.prototype;
      Storage.prototype.setItem = function (key, value) {
        if (window.broken && key.startsWith('wtwiki-paint:backup:'))
          throw new DOMException('No space', 'QuotaExceededError');
        return setItem.call(this, key, value);
      };
      const { put } = IDBObjectStore.prototype;
      IDBObjectStore.prototype.put = function (...all) {
        if (window.broken) throw new DOMException('Internal error.', 'UnknownError');
        return put.apply(this, all);
      };
    }),
  );
  await view(page, '右侧');
  await page.evaluate(() => (window.broken = true));
  await line(page, [200, 370], [300, 370]);
  assert.match(await status(page), /已绘制/);
  await page.waitForFunction(
    () => /草稿未保存/.test(document.querySelector('#status').textContent),
    null,
    { timeout: 15000 },
  );
  // Leaving now is asked about, and a file is offered.
  const another = async () => {
    await page.click('#vehicle');
    await page.fill('#fleet input', '米-24V');
    await page.locator('#matches button').first().click();
  };
  await another();
  await page.waitForSelector('#leave[open]');
  await page.click('#leave button[value=stay]');
  await another();
  await page.waitForSelector('#leave[open]');
  const file = page.waitForEvent('download');
  await page.click('#leave button[value=file]');
  const project = await (await file).path();
  assert.match((await file).suggestedFilename(), /^WTWIKI_2S38\.wtpaint$/);
  await page.waitForURL(/mi_24v/, { waitUntil: 'commit' });
  await ready(page);
  // The file opens the painting again.
  await page.goto(url + '?vehicle=ussr_2s38', { waitUntil: 'commit' });
  await ready(page);
  assert(await page.isDisabled('#save'), 'the browser has nothing');
  await page.setInputFiles('#importFile', {
    name: 'WTWIKI_2S38.wtpaint',
    mimeType: 'application/octet-stream',
    buffer: await readFile(project),
  });
  await page.waitForFunction(() => /已导入/.test(document.querySelector('#status').textContent));
  assert(await page.isEnabled('#save'));
  // Broken again, and well by the time of leaving: no question.
  await page.evaluate(() => (window.broken = true));
  await fixStage(page);
  await view(page, '右侧');
  await line(page, [380, 370], [450, 370]);
  assert.match(await status(page), /已绘制/);
  await page.waitForTimeout(1200);
  await page.evaluate(() => (window.broken = false));
  await another();
  await page.waitForURL(/mi_24v/, { waitUntil: 'commit' });
  await page.goto(url + '?vehicle=ussr_2s38', { waitUntil: 'commit' });
  await ready(page);
  assert.match(await status(page), /已恢复上次的涂装/);
  await page.context().close();
  console.log('Drafts: a broken store, the file instead, and one that works again');
}
try {
  await Promise.all([colours(), numbers(), drafts()]);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
