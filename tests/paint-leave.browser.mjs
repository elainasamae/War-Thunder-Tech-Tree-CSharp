// Run alongside npm run preview:paint. A page that is left for another vehicle gives its memory back at once, and “back”
// after that opens the vehicle anew.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { fixStage, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
  // Real browsers keep the last pages for “back”.
  ignoreDefaultArgs: ['--disable-back-forward-cache'],
});
const page = await browser.newPage({ viewport }),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
// Remembers the large arrays, to see what is left of them when the page is gone.
await page.addInitScript(() => {
  const large = (window.large = []);
  for (const name of ['Uint8Array', 'Uint8ClampedArray'])
    window[name] = new Proxy(window[name], {
      construct(target, args, as) {
        const made = Reflect.construct(target, args, as === window[name] ? target : as);
        if (made.byteLength > 1e6) large.push(new WeakRef(made));
        return made;
      },
    });
  window.held = () => large.reduce((sum, array) => sum + (array.deref()?.byteLength ?? 0), 0) / 1e6;
});
async function ready(id) {
  await page.waitForURL(new RegExp('vehicle=' + id + '$'));
  await page.waitForFunction(
    () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
    null,
    { timeout: 60000 },
  );
  await fixStage(page);
}
async function paint() {
  await page.getByText('右侧', { exact: true }).click();
  await page.waitForTimeout(300);
  const box = await page.locator('#stage canvas').boundingBox();
  await page.mouse.move(box.x + 16, box.y + box.height * 0.58);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.58, { steps: 10 });
  await page.mouse.up();
  assert(await page.isEnabled('#save'), 'takes paint');
}
async function change(id) {
  await page.click('#vehicle');
  await page.fill('#fleet input', id);
  await page.click(`#matches button[value="${id}"]`);
  // Nobody asks: the painting stays as a draft.
  await ready(id);
}
const ids = ['ussr_t_35', 'it_ab_41', 'ussr_2s38'];
await page.goto(url + '?vehicle=' + ids[0], { waitUntil: 'commit' });
await ready(ids[0]);
await paint();
for (const id of [ids[1], ids[2], ids[0], ids[1]]) {
  // Heard after the page's own listener.
  const before = await page.evaluate(() => {
    window.addEventListener('pagehide', () => (sessionStorage.left = window.held()));
    return window.held();
  });
  await change(id);
  const left = Number(await page.evaluate(() => sessionStorage.left));
  console.log(`Left for ${id}: ${Math.round(before)} MB before, ${Math.round(left)} MB after`);
  assert(before > 150 && left < before * 0.35, 'gives its memory back');
  await paint();
}
// Back to the vehicle before: a fresh page that works.
const before = page.url();
await page.goBack({ waitUntil: 'commit' });
await page.waitForFunction((old) => location.href !== old, before);
await page.waitForTimeout(500);
await ready(new URL(page.url()).searchParams.get('vehicle'));
await paint();
// The painting is still there after a look at another page, if the browser kept it.
await page.evaluate(() => (window.kept = true));
await page.goto('about:blank');
await page.goBack({ waitUntil: 'commit' });
await page.waitForFunction(
  () => /就绪|绘制/.test(document.querySelector('#status')?.textContent ?? ''),
  null,
  { timeout: 60000 },
);
if (await page.evaluate(() => window.kept)) {
  assert(await page.isEnabled('#undo'), 'the painting was kept');
  await paint();
  console.log('Back from another page: the painting is still there');
} else console.log('Back from another page: opened anew');
await browser.close();
assert.deepEqual(errors, []);
