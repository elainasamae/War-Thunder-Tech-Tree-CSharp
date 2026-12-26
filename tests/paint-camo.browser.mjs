// Run alongside npm run preview:paint. Camouflage for the whole vehicle: it covers all of it at one click, is what the skin
// gets, can be taken back, painted on and stored, and goes along to another vehicle.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { unzipSync } from 'fflate';
import { fixStage, inspect, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [],
  trash = [];
async function open(id, context) {
  const page = await context.newPage();
  page.on('pageerror', (e) => e.message !== 'Internal error.' && errors.push(e.message));
  await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
  await ready(page);
  await fixStage(page);
  // Every pattern is laid out by chance; here by the same one each time.
  await page.evaluate(() => {
    let n = 7;
    Math.random = () => (n = (n * 48271) % 2147483647) / 2147483647;
  });
  return page;
}
const fresh = () => browser.newContext({ viewport, acceptDownloads: true }),
  ready = (page) =>
    page.waitForFunction(
      () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
      null,
      { timeout: 60000 },
    ),
  status = (page) => page.innerText('#status'),
  kind = (page, name) =>
    page.locator('#camoKinds').getByRole('button', { name, exact: true }).click(),
  done = (page) =>
    page.waitForFunction(() => document.querySelector('#stage').dataset.camo === 'done', null, {
      timeout: 60000,
    }),
  set = (page, id, value) =>
    page.evaluate(
      ([id, value]) => {
        const input = document.getElementById(id);
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      },
      [id, value],
    );
async function saved(page) {
  const file = page.waitForEvent('download');
  await page.click('#save');
  const path = await (await file).path(),
    bytes = await readFile(path);
  return { bytes, files: unzipSync(bytes) };
}
/** The pictures that a skin has for the camouflage of the whole vehicle. */
const cloths = (files) =>
  Object.entries(files).filter(([name, { length }]) => /\.tga$/.test(name) && length > 6e7);
const mark = (files) =>
  cloths(files)
    .map(([name, data]) => name + createHash('sha1').update(data).digest('hex'))
    .join();
/** The share of each colour among the texels, within a few steps of brightness. */
function shares([, data], colours) {
  const from = 18 + data[0],
    counts = colours.map(() => 0);
  let all = 0;
  for (let i = from; i + 3 < data.length; i += 4 * 97) {
    all++;
    colours.forEach((hex, k) => {
      const [r, g, b] = [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
      if (Math.abs(data[i] - b) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - r) < 7)
        counts[k]++;
    });
  }
  return counts.map((n) => n / all);
}
const NATO = ['#4a5a3c', '#6f4d35', '#23252a'];

async function whole() {
  const context = await fresh(),
    page = await open('germ_leopard_2a6', context);
  assert.equal(await page.isVisible('#camoTune'), false);
  assert.equal(await page.locator('#camoKinds button').count(), 10);
  assert.equal(await page.isDisabled('#save'), true);
  await kind(page, '北约三色');
  assert.match(await status(page), /已铺上“北约三色”/);
  assert.equal(await page.isVisible('#camoTune'), true);
  // An export at once waits for the finished picture.
  const first = await saved(page),
    [cloth] = cloths(first.files),
    [green, brown, black] = shares(cloth, NATO);
  assert.ok(green > 0.25 && brown > 0.12 && black > 0.05, [green, brown, black].join());
  assert.ok(green + brown + black > 0.93, 'edges only: ' + (green + brown + black));
  const report = await inspect(page);
  assert.doesNotMatch(report, /不同|串/, report);

  // Fewer colours, larger patches; each is one step back.
  await page.click('#camoLess');
  await set(page, 'camoSize', '3');
  await done(page);
  const second = await saved(page);
  assert.equal(shares(cloths(second.files)[0], NATO)[2], 0);
  assert.notEqual(mark(second.files), mark(first.files));
  await page.click('#undo');
  assert.equal(await page.inputValue('#camoSize'), '1.5');
  await page.click('#undo');
  assert.equal(await page.locator('#camoInks label:visible').count(), 3);
  assert.equal(mark((await saved(page)).files), mark(first.files));

  // It is still there when the page is opened again, to the last texel.
  await page.waitForTimeout(1500);
  await page.reload({ waitUntil: 'commit' });
  await ready(page);
  await fixStage(page);
  assert.match(await status(page), /已恢复上次的涂装/);
  assert.equal(await page.isVisible('#camoTune'), true);
  assert.equal(mark((await saved(page)).files), mark(first.files));

  // Another arrangement of the same colours, then the vehicle's own camouflage.
  await page.click('#camoAgain');
  assert.notEqual(mark((await saved(page)).files), mark(first.files));
  await page.click('#camoOff');
  assert.equal(await page.isVisible('#camoTune'), false);
  assert.equal(await page.isDisabled('#save'), true);
  await context.close();

  // The skin brings its pattern along when it is opened somewhere else.
  const file = join(tmpdir(), 'paint-camo-' + process.pid + '.zip');
  trash.push(file);
  await writeFile(file, first.bytes);
  const other = await fresh(),
    tank = await open('germ_leopard_2a6', other);
  await tank.setInputFiles('#importFile', file);
  await done(tank);
  assert.equal(await tank.inputValue('#camoSize'), '1.5');
  assert.equal(mark((await saved(tank)).files), mark(first.files));
  await other.close();
}
async function painted() {
  const context = await fresh(),
    page = await open('ussr_2s38', context);
  await kind(page, '沙地数码');
  await done(page);
  const bare = await saved(page);
  // A stroke lies above it, and one step back it is as before.
  await page.locator('#views').getByText('左侧', { exact: true }).click();
  await page.waitForTimeout(600);
  await page.mouse.move(330, 68 + 350);
  await page.mouse.down();
  await page.mouse.move(480, 68 + 350, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  // Small fittings that share one texture can only have the pattern of one place each.
  const [, apart = 0] = /差异约 (\d+)/.exec(await inspect(page)) ?? [];
  assert.ok(apart < 150, apart + ' cm²');
  const drawn = await saved(page);
  assert.notEqual(mark(drawn.files), mark(bare.files));
  await page.click('#undo');
  assert.equal(mark((await saved(page)).files), mark(bare.files));
  await context.close();
}
async function kinds() {
  const context = await fresh(),
    // Both sides of this one are on the same spot of the camouflage.
    old = await open('ussr_t_28_1938', context);
  await old.waitForFunction(() => document.querySelector('#camoMirror').disabled, null, {
    timeout: 30000,
  });
  await kind(old, '伏击斑点');
  assert.equal(await old.isChecked('#camoMirror'), true);
  await done(old);
  await old.close();
  // Aircraft have no camouflage of that kind; the rubber does not need it either.
  const plane = await open('f_16c_block_50', context);
  assert.equal(await plane.isVisible('#camoBox'), false);
  await plane.close();
  const tank = await open('ussr_2s38', context);
  assert.equal(await tank.isVisible('#camoBox'), true);
  await tool(tank, 1);
  assert.equal(await tank.isVisible('#camoBox'), false);
  await context.close();
}
try {
  for (const part of [whole, painted, kinds]) {
    if (process.argv[2] && part.name !== process.argv[2]) continue;
    const start = Date.now();
    await part();
    console.log(part.name, ((Date.now() - start) / 1000).toFixed(1) + ' s');
  }
  assert.deepEqual(errors, []);
  console.log('Camouflage: whole vehicle, skin, steps back, drafts and paint above it checked');
} finally {
  await browser.close();
  for (const file of trash) await rm(file, { force: true });
}
