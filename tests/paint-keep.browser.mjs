// Run alongside npm run preview:paint. Clearing asks first, opening another vehicle keeps the tools and leaves the painting
// behind as a draft, a gap that was rubbed out stays, and the list of vehicles shows its pictures.
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import assert from 'node:assert/strict';
import { clear, fixStage, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [];
async function ready(page) {
  await page.waitForFunction(
    () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
    null,
    { timeout: 60000 },
  );
  await fixStage(page);
  await page.getByText('左侧', { exact: true }).click();
  await page.waitForTimeout(350);
}
async function open() {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '?vehicle=ussr_2s38', { waitUntil: 'commit' });
  await ready(page);
  return page;
}
async function line(page, y, from, to) {
  const box = await page.locator('#stage canvas').boundingBox();
  await page.mouse.move(box.x + box.width * from, box.y + box.height * y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * to, box.y + box.height * y, { steps: 20 });
  await page.mouse.up();
  await page.waitForTimeout(120);
}
const set = (page, id, value) =>
  page.evaluate(
    ([id, value]) => {
      const input = document.getElementById(id);
      input.value = value;
      input.dispatchEvent(new Event('input'));
    },
    [id, value],
  );
await Promise.all([
  (async () => {
    const page = await open();
    await line(page, 0.62, 0.35, 0.75);
    await page.click('#clear');
    await page.click('#empty button[value=stay]');
    assert(await page.isEnabled('#save'), 'staying keeps the paint');
    await clear(page);
    assert(await page.isDisabled('#save'));
    await page.click('#undo');
    assert(await page.isEnabled('#save'), 'clearing can be taken back');

    await page.check('#both', { force: true });
    await set(page, 'color', '#2060d0');
    await set(page, 'size', '23');
    await set(page, 'opacity', '35');
    const choose = async (name) => {
      await page.click('#vehicle');
      await page.fill('#fleet input', name);
      await page.locator('#matches button').first().click();
    };
    // The painting stays there as a draft (paint-project.browser.mjs), so nobody has to ask.
    await choose('ussr_t_35');
    await page.waitForURL(/ussr_t_35/);
    await ready(page);
    assert.match(await page.innerText('#status'), /2S38 的涂装已保留/);
    assert.equal(await page.isChecked('#both'), true);
    assert.equal(await page.isChecked('#linked'), false);
    assert.equal(await page.inputValue('#color'), '#2060d0');
    assert.equal(await page.innerText('#value'), '23 cm');
    assert.equal(await page.inputValue('#opacity'), '35');
    assert.equal(await page.innerText('#opacityText'), '35%');
    await choose('ussr_2s38');
    await page.waitForURL(/ussr_2s38/);
    await ready(page);
    assert.match(await page.innerText('#status'), /已恢复上次的涂装/);
    assert(await page.isEnabled('#save'), 'the painting is there again');
    await page.close();
    console.log(
      'Clearing asks first, a painting waits for its vehicle, the tools stay as they were',
    );
  })(),
  (async () => {
    const page = await open(),
      box = await page.locator('#stage canvas').boundingBox();
    /** Columns without red between the ends of the red stroke. */
    async function gap(view) {
      await page.getByText(view, { exact: true }).click();
      await page.waitForTimeout(350);
      const image = await loadImage(await page.screenshot({ clip: box })),
        { width, height } = image,
        context = createCanvas(width, height).getContext('2d');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, width, height),
        red = [];
      for (let x = Math.round(width * 0.2); x < width * 0.8; x++) {
        let count = 0;
        for (let y = Math.round(height * 0.54); y < height * 0.7; y++) {
          const i = (y * width + x) * 4;
          count += data[i] > 90 && data[i] > 2.2 * data[i + 1];
        }
        red.push(count > 1);
      }
      const [first, last] = [red.indexOf(true), red.lastIndexOf(true)];
      return first < 0 ? 0 : red.slice(first, last).filter((is) => !is).length;
    }
    await set(page, 'color', '#e03030');
    await line(page, 0.62, 0.35, 0.75);
    await tool(page, 1);
    await line(page, 0.62, 0.5, 0.58);
    const before = await gap('左侧');
    assert(before > 40, 'the gap: ' + before);
    await page.check('#both', { force: true });
    await tool(page, 0);
    await set(page, 'color', '#f0d020');
    await line(page, 0.67, 0.4, 0.7);
    assert.equal(await gap('左侧'), before);
    await page.click('#undo');
    await page.click('#redo');
    assert.equal(await gap('左侧'), before);
    await page.close();
    console.log('A gap stays when a stroke for both sides follows');
  })(),
  (async () => {
    const page = await open();
    await page.hover('#vehicle');
    await page.click('#vehicle');
    await page.waitForFunction(
      () => {
        const edge = document.querySelector('#matches').getBoundingClientRect().bottom;
        const seen = [...document.querySelectorAll('#matches button > img')].filter(
          (img) => img.getBoundingClientRect().top < edge,
        );
        return seen.length > 11 && seen.every((img) => img.complete && !img.className);
      },
      null,
      { timeout: 15000 },
    );
    const sizes = await page.evaluate(() =>
      [...document.querySelectorAll('#matches button > img')]
        .filter((img) => img.naturalWidth)
        .map((img) => [img.clientWidth, img.clientHeight].join()),
    );
    assert.deepEqual([...new Set(sizes)], ['74,52']);
    await page.close();
    console.log('The list shows its pictures');
  })(),
]);
await browser.close();
assert.deepEqual(errors, []);
