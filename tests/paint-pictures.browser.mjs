// Run alongside npm run preview:paint. Pictures from files: transparency, colours, direction, moiré and files that cannot be used.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { fixStage, inspect, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const png = (name, canvas) => ({
  name,
  mimeType: 'image/png',
  buffer: canvas.toBuffer('image/png'),
});
/** An ellipse, blue on its left and red on its right, with squares from faint to full in green below. */
function ellipse() {
  const canvas = createCanvas(768, 512),
    ctx = canvas.getContext('2d');
  ctx.beginPath();
  ctx.ellipse(384, 190, 360, 180, 0, 0, 7);
  ctx.clip();
  ctx.fillStyle = '#1040ff';
  ctx.fillRect(0, 0, 384, 400);
  ctx.fillStyle = '#ff2010';
  ctx.fillRect(384, 0, 384, 400);
  const whole = createCanvas(768, 512),
    out = whole.getContext('2d');
  out.drawImage(canvas, 0, 0);
  for (let k = 0; k < 4; k++) {
    out.fillStyle = `rgba(0, 255, 60, ${(k + 1) / 4})`;
    out.fillRect(60 + k * 170, 400, 140, 100);
  }
  return png('ellipse.png', whole);
}
/** Lines that lie closer together than the points of the screen. */
function lines() {
  const canvas = createCanvas(2048, 1024),
    ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 2048, 1024);
  ctx.fillStyle = '#000';
  for (let x = 0; x < 2048; x += 20) ctx.fillRect(x, 0, 10, 1024);
  return png('lines.png', canvas);
}
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [];
async function open(id) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
  await page.waitForFunction(
    () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
    null,
    { timeout: 60000 },
  );
  await fixStage(page);
  await page.uncheck('#preview');
  return page;
}
const status = (page) => page.innerText('#status');
async function bring(page, file) {
  await page.setInputFiles('#file', file);
  await page.waitForTimeout(100);
  await page.waitForFunction(() => !document.querySelector('#upload').disabled);
  return status(page);
}
const set = (page, id, value) =>
  page.evaluate(
    ([id, value]) => {
      const input = document.getElementById(id);
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('change'));
    },
    [id, String(value)],
  );
async function view(page, n) {
  await page.click(`#views button:nth-child(${n})`);
  await page.mouse.move(1300, 740);
  await page.waitForTimeout(400);
}
async function picture(page) {
  await page.mouse.move(1300, 740);
  await page.waitForTimeout(250);
  const image = await loadImage(await page.locator('#stage canvas').screenshot()),
    ctx = createCanvas(image.width, image.height).getContext('2d');
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, image.width, image.height);
}
/** The middle and the extent of the places where one colour stands out from what was there before. */
function find({ data, width }, before, colour) {
  let n = 0,
    x = 0,
    y = 0;
  const xs = [];
  for (let i = 0; i < data.length; i += 4) {
    const gain = [0, 1, 2].map((k) => data[i + k] - before.data[i + k]),
      others = Math.max(...gain.filter((_, k) => k !== colour));
    if (gain[colour] - others < 40) continue;
    n++;
    x += (i / 4) % width;
    y += Math.floor(i / 4 / width);
    xs.push((i / 4) % width);
  }
  xs.sort((a, b) => a - b);
  return { n, x: x / n, y: y / n, left: xs[0], right: xs.at(-1) };
}
const same = (a, b) => {
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4)
    if ([0, 1, 2].some((k) => Math.abs(a.data[i + k] - b.data[i + k]) > 10)) n++;
  return n < 12;
};
async function saved(page) {
  const pending = page.waitForEvent('download', { timeout: 60000 });
  await page.click('#save');
  return unzipSync(await readFile(await (await pending).path()));
}
/** How many pixels of a TGA come close to a colour. */
function count(bytes, [r, g, b]) {
  let n = 0;
  for (let i = 18; i < bytes.length; i += 4)
    n +=
      Math.abs(bytes[i + 2] - r) + Math.abs(bytes[i + 1] - g) + Math.abs(bytes[i] - b) < 40 ? 1 : 0;
  return n;
}
const BLUE = 2,
  RED = 0,
  GREEN = 1;

async function tank() {
  const page = await open('ussr_t_35');
  await view(page, 2);
  const other = await picture(page);
  await view(page, 3);
  const bare = await picture(page);
  // Files that are no use leave everything as it is.
  const good = ellipse();
  assert.match(
    await bring(page, { ...good, buffer: good.buffer.subarray(0, good.buffer.length / 2) }),
    /不完整/,
  );
  assert.match(await bring(page, { ...good, buffer: Buffer.from('hello') }), /无法读取图片/);
  assert.match(await bring(page, png('empty.png', createCanvas(300, 200))), /全透明/);
  assert.equal(await page.locator('#layers button').count(), 0);
  // Both ways round where one looks at it, on both sides.
  await page.check('#both');
  assert.match(await bring(page, good), /已就绪/);
  await page.mouse.click(390, 440);
  assert.match(await status(page), /已放置/);
  await set(page, 'scale', 80);
  const small = await picture(page),
    [blue, red] = [find(small, bare, BLUE), find(small, bare, RED)];
  assert(blue.n > 100 && red.n > 100 && blue.x < red.x - 10, JSON.stringify([blue, red]));
  await view(page, 2);
  const far = await picture(page),
    [blue2, red2] = [find(far, other, BLUE), find(far, other, RED)];
  assert(blue2.n > 100 && blue2.x < red2.x - 10, JSON.stringify([blue2, red2]));
  await page.uncheck('#both');
  await view(page, 3);
  // Larger, turned and moved, and back.
  await set(page, 'scale', 140);
  const large = await picture(page),
    [blue3, red3] = [find(large, bare, BLUE), find(large, bare, RED)];
  const grown = (red3.right - blue3.left) / (red.right - blue.left);
  assert(Math.abs(grown - 1.75) < 0.12, 'grown ' + grown);
  await set(page, 'rotation', 30);
  const turned = await picture(page),
    [blue4, red4] = [find(turned, bare, BLUE), find(turned, bare, RED)];
  const angle = (Math.atan2(red4.y - blue4.y, red4.x - blue4.x) * 180) / Math.PI;
  assert(Math.abs(Math.abs(angle) - 30) < 6, 'angle ' + angle);
  await page.mouse.move((blue4.x + red4.x) / 2, 68 + (blue4.y + red4.y) / 2);
  await page.mouse.down();
  await page.mouse.move((blue4.x + red4.x) / 2 - 90, 68 + (blue4.y + red4.y) / 2, { steps: 8 });
  await page.mouse.up();
  const moved = await picture(page);
  assert(find(moved, bare, BLUE).x < blue4.x - 70);
  await page.click('#undo');
  assert(same(await picture(page), turned), 'undo of the move');
  await page.click('#undo');
  assert(same(await picture(page), large), 'undo of the turn');
  await page.click('#redo');
  await page.click('#redo');
  assert(same(await picture(page), moved), 'redo');
  // The skin has the full colours, and shows the same as the workshop.
  const skin = Object.entries(await saved(page)).filter(([name]) => name.endsWith('.tga')),
    most = (colour) => Math.max(...skin.map(([, bytes]) => count(bytes, colour)));
  assert(most([16, 64, 255]) > 2000 && most([255, 32, 16]) > 2000);
  await inspect(page);
  const report = await page.innerText('#riskReport'),
    areas = [...report.matchAll(/约 (\d+) cm²/g)].map(([, area]) => Number(area));
  assert(areas.reduce((sum, area) => sum + area, 0) < 60, report);
  await page.close();
  console.log(
    'A transparent picture on both sides of a tank, larger, turned, moved, and in the skin',
  );
}
async function aircraft() {
  const page = await open('po-2');
  await view(page, 5);
  const bare = await picture(page);
  await bring(page, ellipse());
  await page.mouse.click(492, 260);
  assert.match(await status(page), /已放置/);
  await set(page, 'scale', 120);
  const now = await picture(page),
    [blue, red, green] = [BLUE, RED, GREEN].map((colour) => find(now, bare, colour));
  assert(blue.n > 60 && red.n > 60 && green.n > 5, JSON.stringify([blue, red, green]));
  assert(blue.x < red.x - 5 && green.y > blue.y, JSON.stringify([blue, red, green]));
  const files = Object.entries(await saved(page)).filter(([name]) => name.endsWith('.tga'));
  assert(files.some(([, bytes]) => count(bytes, [16, 64, 255]) > 1000));
  await page.close();
  console.log('The same on an aircraft');
}
/** Fine lines become an even grey instead of broad stripes that are not in the picture. */
async function moire() {
  const page = await open('ussr_2s38');
  await view(page, 2);
  await bring(page, lines());
  await page.mouse.click(550, 473);
  await set(page, 'scale', 100);
  await set(page, 'rotation', 8);
  const { data, width } = await picture(page);
  const sums = [];
  for (let x = 525; x < 575; x++) {
    let sum = 0;
    for (let y = 397; y < 413; y++) sum += data[(y * width + x) * 4 + 1];
    sums.push(sum / 16);
  }
  const middle = sums.reduce((a, b) => a + b) / sums.length,
    waves = Math.sqrt(sums.reduce((sum, v) => sum + (v - middle) ** 2, 0) / sums.length) / middle;
  console.log('Fine lines: brightness ' + middle.toFixed(0) + ', waves ' + waves.toFixed(3));
  assert(middle > 60, 'the picture is there');
  assert(waves < 0.05, 'waves ' + waves);
  await page.close();
}
await Promise.all([tank(), aircraft().then(moire)]);
await browser.close();
assert.deepEqual(errors, []);
