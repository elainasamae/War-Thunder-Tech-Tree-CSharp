// Run alongside npm run preview:paint, or with PAINT_URL of the live site. On the T-35 one triangle of a road wheel reaches
// from its hub over worn paint into the rubber, and the arm of the bogie stands four centimetres before it. Each wheel must
// take a colour of its own all the same, and nothing else may show it, here and in the exported skin.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { unzipSync } from 'fflate';
import { clear, fixStage, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
try {
  const page = await browser.newPage({ viewport }),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto(url + '?vehicle=ussr_t_35');
  await page.waitForFunction(() => !document.querySelector('#upload').disabled);
  await fixStage(page);
  await page.uncheck('#preview');
  const view = async (name) => {
    await page.getByText(name, { exact: true }).click();
    await page.waitForTimeout(500);
  };
  async function picture() {
    await page.mouse.move(1400, 740);
    await page.waitForTimeout(250);
    const image = await loadImage(await page.screenshot()),
      canvas = createCanvas(image.width, image.height),
      ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    return ctx;
  }
  /** How many pixels of a square around each point pass. */
  const count = (ctx, points, pass, reach = 19) =>
    points.map(([x, y]) => {
      const { data } = ctx.getImageData(x - reach, y - reach, reach * 2, reach * 2);
      let found = 0;
      for (let i = 0; i < data.length; i += 4) found += pass(data[i], data[i + 1], data[i + 2]);
      return found;
    });
  const magenta = (r, g, b) => r > g * 1.6 && b > g * 1.6,
    blue = (r, g, b) => b > r * 1.4 && b > g * 1.2,
    yellow = (r, g, b) => r > b * 2.6 && g > b * 1.9 && r > 110;
  async function paint([x, y], color, size = 30) {
    await page.fill('#color', color);
    await page.fill('#size', String(size));
    await page.mouse.move(x - 5, y);
    await page.mouse.down();
    await page.mouse.move(x + 5, y, { steps: 4 });
    await page.mouse.up();
  }
  await view('右侧');
  // The eight road wheels of this side.
  const row = [192, 262, 322, 392, 450, 519, 580, 649].map((x) => [x, 488]),
    others = (own) => (n, i) => own.includes(i) || n < 3;
  await paint(row[3], '#ff00ff');
  assert.match(await page.innerText('#status'), /已绘制/);
  let seen = count(await picture(), row, magenta);
  // 135 where only the arm before the wheel took it.
  assert(seen[3] > 260, 'the wheel takes colour: ' + seen);
  assert(seen.every(others([3])), 'and no other one does: ' + seen);
  // Its neighbours take others.
  await paint(row[2], '#0040ff');
  await paint(row[4], '#ffd000');
  let shot = await picture();
  assert(count(shot, row, blue)[2] > 260, 'blue');
  assert(count(shot, row, yellow)[4] > 140, 'yellow');
  seen = count(shot, row, magenta);
  assert(seen[3] > 260 && seen.every(others([3])), 'the first one keeps its own: ' + seen);
  await view('左侧');
  shot = await picture();
  for (const pass of [magenta, blue])
    assert(
      count(shot, [...row, ...row.map(([x, y]) => [820 - x, y])], pass).every((n) => n < 3),
      'nothing on the other side',
    );
  await view('右侧');
  await page.click('#undo');
  await page.click('#undo');
  // The rubber says why it stays as it is.
  await page.fill('#size', '1');
  await page.mouse.move(row[6][0], 507);
  await page.waitForTimeout(150);
  assert.match(await page.innerText('#zone'), /橡胶/);
  await page.mouse.click(row[6][0], 507);
  assert.match(await page.innerText('#status'), /橡胶/);

  // The skin: one spot of the camouflage, and none of the colour in the textures that all wheels share.
  await clear(page);
  await paint(row[3], '#ff00ff');
  const pending = page.waitForEvent('download');
  await page.click('#save');
  const zip = unzipSync(await readFile(await (await pending).path())),
    folder = 'WTWIKI_ussr_t_35/';
  const spots = (name) => {
    const data = zip[folder + name],
      width = data[12] | (data[13] << 8),
      box = [Infinity, Infinity, -Infinity, -Infinity];
    let found = 0;
    for (let i = 18, k = 0; i < data.length; i += 4, k++) {
      if (!data[i + 3] || data[i] < 200 || data[i + 1] > 60 || data[i + 2] < 200) continue;
      const x = k % width,
        y = Math.floor(k / width);
      found++;
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    }
    return { found, wide: Math.max(box[2] - box[0], box[3] - box[1]) / width };
  };
  const cloth = spots('ussr_camo_green.tga');
  assert(cloth.found > 800, 'the wheel is in the camouflage: ' + cloth.found);
  assert(cloth.wide < 0.12, 'as one spot: ' + cloth.wide);
  for (const name of Object.keys(zip))
    // The brush also meets the lower edge of the skirt, which has a texture of its own: 141.
    if (/_(body|turret|gun|dt)\.tga$/.test(name))
      assert(spots(name.slice(folder.length)).found < (name.includes('_body') ? 300 : 1), name);
  assert.deepEqual(errors, []);
  console.log('T-35: every road wheel takes a colour of its own, in the skin as well');
} finally {
  await browser.close();
}
