// Run alongside npm run preview:paint. Every modification takes colour by itself: nothing painted on it shows on the
// vehicle without it, and nothing painted on the bare vehicle shows on it.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { clear, fixStage, forget, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const all = Object.entries(JSON.parse(readFileSync('src/paint/armor.json', 'utf8'))).flatMap(
  ([id, { refits }]) => refits.map((refit) => [id, refit]),
);
// PAINT_PART=2/3: the second of three parts, for several runs at once.
const [part, parts] = (process.env.PAINT_PART || '1/1').split('/').map(Number);
const wanted = process.env.PAINT_ONLY?.split(',');
const queue = all
  .filter(([id], i) => (wanted ? wanted.includes(id) : i % parts === part - 1))
  .slice(0, Number(process.env.PAINT_LIMIT) || undefined);
/** Their modification puts the same mudguard, tool or cable elsewhere or in a shorter form; its colour goes with it. */
const same = ['jp_type_90', 'uk_chieftain_mk_3', 'it_c1_ariete', 'ussr_t_72a', 'ussr_bmp_2'];
const total = queue.length,
  failures = [],
  unseen = [],
  bare = [];
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
/** Whether two pixels differ visibly. */
const differs = (a, b, i) =>
  Math.abs(a.data[i] - b.data[i]) +
    Math.abs(a.data[i + 1] - b.data[i + 1]) +
    Math.abs(a.data[i + 2] - b.data[i + 2]) >
  24;
async function check(page, id, refit) {
  await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.querySelector('#addText')?.disabled === false, null, {
    timeout: 40000,
  });
  await fixStage(page);
  await page.uncheck('#preview');
  const row = `[data-refit="${refit.id}"]`,
    clip = await page.locator('#stage canvas').boundingBox();
  assert.equal(await page.innerText(row + ' span'), refit.name);
  // Nets of other modifications would cover the place.
  for (const input of await page.locator('.paint-refit input').all()) await input.uncheck();
  let shots = 0;
  async function look(fitted) {
    await page.setChecked(row + ' input', fitted);
    await page.mouse.move(2, 2);
    await page.waitForTimeout(120);
    const image = await loadImage(await page.screenshot({ clip })),
      ctx = createCanvas(image.width, image.height).getContext('2d');
    ctx.drawImage(image, 0, 0);
    if (process.env.PAINT_SHOTS)
      await page.screenshot({
        clip,
        path: `${process.env.PAINT_SHOTS}/${id}-${refit.id}-${++shots}.png`,
      });
    return ctx.getImageData(0, 0, image.width, image.height);
  }
  /** A zigzag over all of the vehicle. */
  async function sweep() {
    await tool(page, 0);
    await page.fill('#size', '30');
    for (const level of [0.42, 0.56, 0.7]) {
      await page.mouse.move(clip.x + clip.width * 0.12, clip.y + clip.height * level);
      await page.mouse.down();
      await page.mouse.move(clip.x + clip.width * 0.88, clip.y + clip.height * (level + 0.05), {
        steps: 30,
      });
      await page.mouse.up();
    }
  }
  const [without, fitted] = [await look(false), await look(true)];
  const own = [];
  for (let y = 2; y < fitted.height - 2; y++)
    for (let x = 2; x < fitted.width - 2; x++) {
      let inside = true;
      for (let v = -2; inside && v <= 2; v++)
        for (let u = -2; inside && u <= 2; u++)
          inside = differs(without, fitted, ((y + v) * fitted.width + x + u) * 4);
      if (inside) own.push((y * fitted.width + x) * 4);
    }
  // Only on the modification. Some, like spare tracks, take no colour at all.
  const takes = await page.isVisible(row + ' button');
  if (!takes) bare.push(id + ' ' + refit.name);
  if (takes) {
    await page.click(row + ' button');
    assert.equal(await page.innerText('#lockName'), '整个' + refit.name);
    // The vehicle may have turned towards something out of sight.
    await page.click('#views button:nth-child(1)');
    await sweep();
    // A lock on something that is no longer there goes as well.
    await page.uncheck(row + ' input');
    assert.equal(await page.isVisible('#lockChip'), false);
    await page.check(row + ' input');
  }
  const painted = await look(true),
    after = await look(false);
  let count = 0,
    spilled = 0;
  for (let i = 0; i < painted.data.length; i += 4) {
    count += differs(painted, fitted, i);
    spilled += differs(after, without, i);
  }
  if (await page.isEnabled('#clear')) await clear(page);
  // Only on the bare vehicle.
  await sweep();
  const again = await look(true);
  const crossed = own.filter((i) => differs(again, fitted, i)).length;
  if (takes && count < 30) unseen.push(id + ' ' + refit.name);
  if (spilled > 60 && !same.includes(id))
    failures.push(`${id} ${refit.name}: ${spilled} on the vehicle of ${count}`);
  if (crossed > Math.max(60, own.length * 0.02))
    failures.push(`${id} ${refit.name}: ${crossed} of ${own.length} on the modification`);
}
await Promise.all(
  Array.from({ length: Number(process.env.PAINT_PAGES) || 3 }, async () => {
    const page = await browser.newPage({ viewport });
    await forget(page);
    let now;
    page.on('pageerror', (e) => failures.push(now + ' ' + e.message));
    for (let next; (next = queue.shift());) {
      now = next[0];
      await check(page, ...next).catch((e) =>
        failures.push(`${now} ${next[1].name}: ${e.message.split('\n')[0]}`),
      );
    }
  }),
);
await browser.close();
if (unseen.length) console.log('Not in view from this side:', unseen.join(', '));
assert.deepEqual(failures, []);
if (bare.length) console.log('Take no colour:', bare.join(', '));
console.log(total, 'modifications take colour by themselves');
