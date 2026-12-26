// Run alongside npm run preview:paint. A stroke along the upper edge of a turret or a hull stays on that side: what the
// painter sees only as a line, a roof, is not coloured across the vehicle. And one stroke has one shade on all plates.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { unzipSync } from 'fflate';
import { fixStage, inspect, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/',
  W = 820,
  H = 622,
  TOP = 68;
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const page = await browser.newPage({ viewport }),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
// The camera, to find places of the vehicle in the picture.
await page.addInitScript(() => {
  window.__THREE_DEVTOOLS__ = new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
    if (!detail.render) return;
    const { render } = detail;
    detail.render = function (scene, camera) {
      if (camera.isPerspectiveCamera) window.eye = camera;
      return render.apply(this, arguments);
    };
  });
});
await page.goto(url + '?vehicle=ussr_2s38', { waitUntil: 'commit' });
await page.waitForFunction(() => /就绪/.test(document.querySelector('#status')?.textContent ?? ''));
await fixStage(page);
await page.uncheck('#preview');
const view = async (n) => {
  await page.click(`#views button:nth-child(${n})`);
  await page.waitForTimeout(400);
};
/** Where places of the vehicle are in the picture. */
const at = (...places) =>
  page.evaluate(
    ([places, w, h, top]) =>
      places.map((place) => {
        const { x, y } = window.eye.position
          .clone()
          .set(...place)
          .project(window.eye);
        return [((x + 1) / 2) * w, ((1 - y) / 2) * h + top];
      }),
    [places, W, H, TOP],
  );
async function picture() {
  await page.mouse.move(1450, 755);
  await page.waitForTimeout(250);
  const image = await loadImage(
      await page.screenshot({ clip: { x: 0, y: TOP, width: W, height: H } }),
    ),
    ctx = createCanvas(W, H).getContext('2d');
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, W, H).data;
}
async function stroke(size, ...places) {
  await page.fill('#size', String(size));
  const [[x0, y0], [x1, y1]] = await at(...places);
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x1, y1, { steps: Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8) });
  await page.mouse.up();
}
const changed = (a, b, k) =>
  Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]) > 60;
const bare = {};
for (const n of [2, 3, 5]) {
  await view(n);
  bare[n] = await picture();
}
/** The painted pixels of a view, all of them or below a row. */
async function painted(n, from = 0) {
  await view(n);
  const now = await picture();
  let count = 0;
  for (let k = Math.round(from) * W * 4; k < now.length; k += 4) count += changed(bare[n], now, k);
  return count;
}

// Along the line of the roof and of the deck, a little above the walls' edges.
for (const { name, way, own, inner, most } of [
  {
    name: 'turret',
    way: [
      [0.7, 2.74, -0.9],
      [-1.3, 2.74, -0.9],
    ],
    own: 300,
    inner: [0, 2.6, -0.5],
    most: 900,
  },
  {
    name: 'hull',
    way: [
      [1.8, 1.9, -1.6],
      [-2.6, 1.9, -1.6],
    ],
    own: 1800,
    inner: [0, 1.8, -1.2],
    most: 3000,
  },
]) {
  await view(2);
  await stroke(12, ...way);
  const here = await painted(2);
  await view(5);
  // Seen from above the left side is the upper half of the picture.
  const [[, row]] = await at(inner),
    across = await painted(5, row - TOP);
  console.log(`${name}: ${here} pixels painted, ${across} further in from above`);
  assert(here > own, name + ' takes the stroke');
  assert(across < most, `the ${name} stroke colours ${across} pixels of what is only a line there`);
  await page.click('#undo');
}
// Whoever begins on the roof itself means it.
await view(2);
await stroke(3, [-2.2, 1.86, -0.6], [-2.6, 1.86, -0.6]);
assert((await painted(5)) > 8, 'a stroke that begins on the deck paints the deck');
await page.click('#undo');

// Paint has the shade of what lies below it, on parts with a texture of their own as well as on the layer over the whole
// vehicle, or one stroke would change its brightness from plate to plate. The workshop shows what the skin has.
await view(3);
for (const y of [2.3, 1.7, 1.42]) await stroke(12, [-2.9, y, 1.75], [2.1, y, 1.75]);
await inspect(page);
const report = await page.innerText('#riskReport'),
  differs = [...report.matchAll(/约 (\d+) cm²/g)].reduce((sum, [, area]) => sum + Number(area), 0);
assert(differs < 150, report);
const pending = page.waitForEvent('download');
await page.click('#save');
const files = unzipSync(await readFile(await (await pending).path()));
let paint = 0,
  flat = 0;
for (const [name, file] of Object.entries(files)) {
  if (!name.endsWith('.tga') || name.includes('_camo_')) continue;
  for (let k = 18; k < file.length; k += 4) {
    // Blue, green, red: the brush's own colour is #ff5043. The usual look of what must not take paint is green.
    if (file[k + 3] < 255 || file[k + 2] < file[k + 1] * 1.8) continue;
    paint++;
    flat += +(file[k + 2] === 255 && file[k + 1] === 80 && file[k] === 67);
  }
}
console.log(`${paint} texels painted, ${flat} without any shade; ${differs} cm² differ`);
assert(paint > 20000);
assert(flat < paint * 0.2, 'paint has the shade of the plate');
await browser.close();
assert.deepEqual(errors, []);
