// Run alongside npm run preview:paint. 同款部件一起涂: a stroke on one wheel shows on all wheels of its kind, on both sides,
// although the game gives them different textures; without the switch it stays on the one.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { fixStage, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
/** The wheels in the left view: the height and radius on the stage, and how far along it each one stands. */
const VEHICLES = {
  it_b1_centauro: [508, 52, [269, 404, 526, 648]],
  it_ab_41: [479, 73, [174, 598]],
  ussr_2s38: [544, 24, [287, 353, 433, 500, 561, 636]],
  ussr_btr_80a: [551, 51, [221, 352, 505, 632]],
  germ_leopard_2a6: [488, 22, [356, 410, 459, 507, 561, 613, 666]],
  ussr_t_35: [485, 22, [173, 240, 302, 370, 428, 498, 556, 628]],
  cn_ztl_11: [542, 45, [306, 409, 550, 653]],
  cn_ztz_99a: [506, 24, [306, 361, 423, 489, 553, 610]],
  germ_sdkfz_234_2: [539, 50, [242, 366, 502, 626]],
  jp_type_16: [497, 51, [255, 397, 535, 660]],
};
const only = process.env.PAINT_ONLY?.split(',');
const list = Object.entries(VEHICLES).filter(([id]) => !only || only.includes(id));

const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const wrong = [];
async function run() {
  for (let job = list.shift(); job; job = list.shift()) {
    const [id, [y, r, row]] = job,
      page = await browser.newPage({ viewport });
    page.on('pageerror', (e) => wrong.push(id + ': ' + e.message));
    await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
    await page.waitForFunction(
      () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
      null,
      { timeout: 60000, polling: 200 },
    );
    await fixStage(page);
    await page.uncheck('#preview');
    async function view(name) {
      await page.getByText(name, { exact: true }).first().click();
      await page.mouse.move(1000, 4);
      await page.waitForTimeout(250);
    }
    /** The red pixels on each wheel. */
    async function red(wheels) {
      const image = await loadImage(await page.screenshot()),
        canvas = createCanvas(image.width, image.height),
        ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      return wheels.map((x) => {
        const { data } = ctx.getImageData(x - r, y - r, 2 * r, 2 * r);
        let found = 0;
        for (let i = 0; i < data.length; i += 4)
          found += data[i] > 90 && data[i] > data[i + 1] * 2 && data[i] > data[i + 2] * 2;
        return found;
      });
    }
    async function stroke(x) {
      await page.fill('#size', '12');
      await page.mouse.move(x - r * 0.8, y - r * 0.2);
      await page.mouse.down();
      await page.mouse.move(x - r * 0.1, y + r * 0.4, { steps: 6 });
      await page.mouse.move(x + r * 0.8, y - r * 0.3, { steps: 6 });
      await page.mouse.up();
    }
    const far = row.map((x) => 820 - x),
      touched = 1 % row.length;
    await view('左侧');
    const bare = await red(row);
    // One wheel alone, where it takes a colour of its own at all.
    await stroke(row[touched]);
    await page.mouse.move(1000, 4);
    let seen = (await red(row)).map((n, i) => n - bare[i]);
    if (seen.some((n, i) => i !== touched && n > 6)) wrong.push(`${id}: alone ${seen}`);
    if (await page.isEnabled('#undo')) await page.click('#undo');
    await page.check('#linked');
    await stroke(row[touched]);
    const said = await page.innerText('#status');
    if (!/^已绘制 · \d+ 个同款车轮一起上色$/.test(said)) wrong.push(`${id}: ${said}`);
    await view('左侧');
    seen = await red(row);
    await view('右侧');
    seen.push(...(await red(far)));
    const own = seen[touched];
    // Skirts cover some wheels more than others.
    if (own < r * 3 || seen.some((n) => n < own * 0.4 || n > own * 1.7))
      wrong.push(
        `${id}: ${seen.map((n) => Math.round((n / own) * 100) + ' %').join(' ')} of ${own}`,
      );
    // One step back takes it from all of them.
    await page.click('#undo');
    await page.waitForTimeout(200);
    seen = await red(far);
    if (seen.some((n) => n > 6)) wrong.push(`${id}: undo leaves ${seen}`);
    console.log(id + ': ' + said);
    await page.close();
  }
}
await Promise.all([run(), run()]);
await browser.close();
assert.deepEqual(wrong, []);
