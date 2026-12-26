// Run alongside npm run preview:paint. What the page says and does where it used to keep silent: texts without a place or
// without letters, wings and rotors, pictures that do not load, links to nothing, buttons that are off, a long report.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { fixStage, inspect, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [];
async function open(query, fixed = true) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + query, { waitUntil: 'commit' });
  await ready(page, fixed);
  return page;
}
async function ready(page, fixed = true) {
  await page.waitForFunction(
    () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
    null,
    { timeout: 60000 },
  );
  if (fixed) await fixStage(page);
}
const status = (page) => page.innerText('#status');
async function line(page, from, to) {
  const box = await page.locator('#stage canvas').boundingBox(),
    at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
  await page.mouse.move(...at(from));
  await page.waitForTimeout(60);
  await page.mouse.down();
  await page.mouse.move(...at(to), { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(120);
}
await Promise.all([
  // Texts, on a vehicle without a prepared place.
  (async () => {
    const page = await open('?vehicle=germ_pzkpfw_vi_ausf_h1_tiger');
    assert(await page.isDisabled('#save'));
    const grey = await page.evaluate(() => {
      const [r, g, b] = getComputedStyle(document.querySelector('#save'))
        .backgroundColor.match(/[\d.]+/g)
        .map(Number);
      return Math.max(r, g, b) - Math.min(r, g, b);
    });
    assert(grey < 25, 'the export looks as if it could be pressed: ' + grey);
    for (let n = 0; n < 3; n++) await page.click('#addText');
    assert.equal(await page.locator('#layers button').count(), 1);
    assert.match(await status(page), /还没放置/);
    await page.fill('#words', '   ');
    assert.match(await status(page), /不能为空/);
    await page.press('#words', 'Enter');
    assert.equal(await page.inputValue('#words'), '123');
    assert.match(await status(page), /已恢复为“123”/);
    const long = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789虎式坦克第五零五重装甲营测试文字';
    await page.click('#words');
    await page.press('#words', 'Control+a');
    await page.keyboard.insertText(long);
    assert.match(await status(page), /最多 48 个字/);
    assert.equal((await page.inputValue('#words')).length, 48);
    const wide = await page.evaluate(() => {
      const list = document.querySelector('#layers');
      return list.scrollWidth - list.clientWidth;
    });
    assert(wide <= 0, 'the list of pictures scrolls to the side');
    await page.fill('#words', '505');
    await page.press('#words', 'Enter');
    // Straight to both sides, without a click on the vehicle first.
    await page.click('#pair');
    assert.match(await status(page), /已放置 · 双侧正向/);
    assert(await page.isEnabled('#save'));
    assert.equal(await page.locator('#layers small:text("未放置")').count(), 0);
    await page.click('#undo');
    assert(await page.isDisabled('#save'));
    // Only made ready: nothing that would have to be asked about.
    await page.click('#clear');
    assert(await page.isHidden('#empty'));
    assert.equal(await page.locator('#layers button').count(), 0);
    await page.close();
    console.log('Texts: empty, too long, waiting, and straight to both sides');
  })(),
  // Names of an aircraft's parts.
  (async () => {
    const page = await open('?vehicle=bf-109b_2');
    await line(page, [0.42, 0.67], [0.5, 0.62]);
    assert.match(await status(page), /已绘制 · 机翼/);
    await line(page, [0.45, 0.41], [0.62, 0.5]);
    assert.match(await status(page), /已绘制 · 机身/);
    assert(!/车轮/.test(await page.locator('label:has(#linked)').getAttribute('title')));
    assert(!/车轮/.test(await page.textContent('#helpParts')));
    // The width is right while the next one loads.
    await page.evaluate(() => {
      const size = document.querySelector('#size');
      size.value = '1';
      size.dispatchEvent(new Event('input'));
    });
    let release;
    const held = new Promise((done) => (release = done));
    await page.route(/\.glb$/, async (route) => (await held, route.continue()));
    await page.click('#vehicle');
    await page.fill('#fleet input', 'ah_1g');
    await page.click('#matches button[value="ah_1g"]');
    if (await page.isVisible('#leave')) await page.click('#leave button[value=go]');
    await page.waitForURL(/ah_1g/);
    await page.waitForFunction(() =>
      /正在加载/.test(document.querySelector('#status')?.textContent),
    );
    await page.waitForTimeout(300);
    assert.equal(await page.innerText('#value'), '1 cm');
    assert.equal(await page.inputValue('#size'), '1');
    release();
    await ready(page);
    const box = await page.locator('#stage canvas').boundingBox();
    // Along the blade, wherever it is.
    let rotor = false;
    for (let y = 0.38; !rotor && y < 0.5; y += 0.004) {
      await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * y);
      await page.waitForTimeout(40);
      rotor = /旋翼/.test(await page.innerText('#zone'));
    }
    assert(rotor, 'the rotor has its name');
    await page.mouse.down();
    await page.mouse.up();
    assert.match(await status(page), /旋翼的?.*共用/);
    await page.close();
    console.log('Aircraft: wing, fuselage and rotor by name');
  })(),
  // Pictures in the list, and a link to nothing.
  (async () => {
    const page = await browser.newPage({ viewport }),
      asked = new Map();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/\/slots\/(us_xm246|ussr_2s3m|us_m24_chaffee)\.png/, async (route) => {
      const [name] = route
          .request()
          .url()
          .match(/[a-z0-9_]+\.png/),
        times = (asked.get(name) ?? 0) + 1;
      asked.set(name, times);
      // One comes at the second request, one never.
      if (name === 'ussr_2s3m.png' || times === 1) await route.abort();
      else await route.continue();
    });
    await page.goto(url + '?vehicle=' + encodeURIComponent('不存在<script>123'), {
      waitUntil: 'commit',
    });
    await ready(page, false);
    assert.match(await status(page), /没有找到链接里的载具，已打开 2S38/);
    assert.equal(new URL(page.url()).search, '');
    await page.click('#vehicle');
    const shown = (id) =>
      page.waitForFunction(
        (id) => {
          const img = document.querySelector(`#matches button[value="${id}"] > img`);
          return img?.complete && img.naturalWidth && !img.className && img.style.visibility === ''
            ? img.src
            : undefined;
        },
        id,
        { timeout: 15000 },
      );
    await page.fill('#fleet input', 'M24');
    assert.match(await (await shown('us_xm246')).jsonValue(), /us_xm246\.png\?1$/);
    await page.fill('#fleet input', '2S3');
    assert.match(await (await shown('ussr_2s3m')).jsonValue(), /^data:image\/svg/);
    await page.close();
    console.log('The list asks again for a picture and has a stand-in; a wrong link is told');
  })(),
  // The report of the check can be read in a low window.
  (async () => {
    const page = await open('?vehicle=ussr_2s38', false);
    await page.setViewportSize({ width: 1280, height: 640 });
    await page.waitForTimeout(300);
    await line(page, [0.35, 0.5], [0.6, 0.55]);
    await inspect(page);
    const hidden = await page.evaluate(() => {
      const side = document.querySelector('.paint-panel'),
        panel = side.getBoundingClientRect(),
        report = document.querySelector('#riskReport').getBoundingClientRect(),
        // The lower end fades while there is more below.
        faded = side.classList.contains('paint-more') ? 34 : 0;
      return Math.max(report.bottom + faded - panel.bottom, panel.top - report.top);
    });
    assert(hidden <= 1, `${Math.round(hidden)} pixels of the report are cut off`);
    await page.close();
    console.log('The report of the check is in sight');
  })(),
]);
await browser.close();
assert.deepEqual(errors, []);
