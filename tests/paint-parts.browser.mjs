// Run alongside npm run preview:paint, or with PAINT_URL of the live site. Each wheel takes paint of its own, the lock keeps
// the brush on one part, and only the switch brings back painting all fittings of a kind together.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { unzipSync } from 'fflate';
import { clear, fixStage, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
try {
  const page = await browser.newPage({ viewport }),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto(url + '?vehicle=germ_leopard_2a6');
  await page.waitForFunction(() => !document.querySelector('#upload').disabled);
  await fixStage(page);
  await page.uncheck('#preview');
  await page.getByText('右侧', { exact: true }).click();
  await page.waitForTimeout(700);
  /** How many pixels are magenta in a square around each point. */
  async function magenta(points, reach = 14) {
    await page.mouse.move(1400, 740);
    await page.waitForTimeout(250);
    const image = await loadImage(await page.screenshot()),
      canvas = createCanvas(image.width, image.height),
      ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    return points.map(([x, y]) => {
      const { data } = ctx.getImageData(x - reach, y - reach, reach * 2, reach * 2);
      let count = 0;
      for (let i = 0; i < data.length; i += 4)
        if (data[i] > data[i + 1] * 1.8 && data[i + 2] > data[i + 1] * 1.8) count++;
      return count;
    });
  }
  // The seven road wheels stand in a row; look for their hubs from the first and the last one.
  const wheels = JSON.parse(process.env.PAINT_WHEELS || '[[170,486],[477,486]]'),
    row = Array.from({ length: 7 }, (_, i) =>
      [0, 1].map((k) => Math.round(wheels[0][k] + ((wheels[1][k] - wheels[0][k]) * i) / 6)),
    );
  const dab = async ([x, y], far = 4) => {
    await page.mouse.move(x - far, y);
    await page.mouse.down();
    await page.mouse.move(x + far, y, { steps: 4 });
    await page.mouse.up();
  };
  await page.fill('#color', '#ff00ff');
  await page.fill('#size', '30');
  await dab(row[3]);
  let seen = await magenta(row);
  assert(seen[3] > 100, 'the wheel takes colour: ' + seen);
  assert(
    seen.every((n, i) => i === 3 || n < 4),
    'and no other one does: ' + seen,
  );
  await page.getByText('左侧', { exact: true }).click();
  await page.waitForTimeout(400);
  seen = await magenta(row.map(([x, y]) => [820 - x, y]));
  assert(
    seen.every((n) => n < 4),
    'nor those of the other side: ' + seen,
  );
  await page.getByText('右侧', { exact: true }).click();
  await page.waitForTimeout(400);
  // The rubber works on that wheel, and undo brings its paint back.
  await tool(page, 1);
  await page.fill('#size', '60');
  await dab(row[3], 12);
  assert((await magenta([row[3]]))[0] < 20);
  await page.click('#undo');
  assert((await magenta([row[3]]))[0] > 100);
  // The skin replaces the camouflage of the whole vehicle and asks for the scale at which it lies there once.
  const pending = page.waitForEvent('download');
  await page.click('#save');
  const zip = unzipSync(await readFile(await (await pending).path())),
    folder = 'WTWIKI_germ_leopard_2a6/',
    config = Buffer.from(zip[folder + 'germ_leopard_2a6.blk']).toString();
  assert.match(config, /scale:r=2\.0/);
  assert.match(config, /from:t="ger_camo_bronzegruen\*"/);
  // At most the hull behind the wheel, which has a texture of its own, is painted in the parts' own files.
  let other = 0;
  for (const [name, data] of Object.entries(zip))
    if (/_(body|turret|gun)\.tga$/.test(name))
      for (let i = 18; i < data.length; i += 4)
        if (data[i + 3] && data[i] > 220 && data[i + 1] < 40 && data[i + 2] > 220) other++;
  assert(other < 300, 'the shared texture stays: ' + other);
  const tga = Buffer.from(zip[folder + 'ger_camo_bronzegruen.tga']),
    side = tga.readUInt16LE(12);
  let painted = 0;
  for (let i = 18; i < tga.length; i += 4)
    if (tga[i] > 220 && tga[i + 1] < 40 && tga[i + 2] > 220) painted++;
  assert(painted > 1000 && painted < (side * side) / 100, 'one wheel of the whole: ' + painted);
  assert.match(await page.innerText('#status'), /200%/);
  await clear(page);

  // Locked, a brush much larger than the wheel colours nothing else, and the stroke that chooses the wheel paints it.
  await tool(page, 0);
  await page.fill('#size', '80');
  await page.check('#lock');
  await dab(row[2]);
  assert.match(await page.innerText('#lockName'), /车轮/);
  assert.match(await page.innerText('#status'), /已绘制/);
  const skirt = [row[2][0], row[2][1] - 48];
  await dab(skirt);
  assert.match(await page.innerText('#status'), /不在锁定的部件上/);
  // From the piece to all of the hull and back.
  await page.click('#lockWide');
  assert.match(await page.innerText('#lockName'), /整个车体/);
  await page.click('#lockWide');
  assert.match(await page.innerText('#lockName'), /^车轮/);
  await page.click('#lockOff');
  assert(await page.isHidden('#lockChip'));
  assert(!(await page.isChecked('#lock')));
  seen = await magenta([...row, skirt]);
  assert(seen[2] > 300, 'the locked wheel is painted: ' + seen);
  assert(
    seen.every((n, i) => i === 2 || n < 12),
    'and nothing around it: ' + seen,
  );
  await clear(page);

  // All of a kind, when asked for.
  await page.check('#linked');
  await page.fill('#size', '30');
  await dab(row[3]);
  seen = await magenta(row);
  // The wheels stand turned in two ways, with a texture each.
  assert(seen.filter((n) => n > 100).length >= 3, 'the same wheels take colour together: ' + seen);
  await clear(page);
  await page.uncheck('#linked');

  // A small picture centred on the raised hub must still reach the disc around it.
  const square = createCanvas(128, 128),
    ink = square.getContext('2d');
  ink.fillStyle = '#ff00ff';
  ink.fillRect(0, 0, 128, 128);
  await page.setInputFiles('#file', {
    name: 'wheel.png',
    mimeType: 'image/png',
    buffer: square.toBuffer('image/png'),
  });
  await page.waitForSelector('#layers button');
  await page.uncheck('#both', { force: true });
  await page.fill('#scale', '42');
  const [x, y] = row[3];
  await page.mouse.click(x + 4, y - 1);
  seen = await magenta(row, 21);
  assert(seen[3] > 500, 'the picture covers both the hub and the wheel disc: ' + seen);
  assert(seen.every((n, i) => i === 3 || n < 4), 'no picture on neighbouring wheels: ' + seen);
  await page.click('#undo');
  assert((await magenta([row[3]], 21))[0] < 4, 'undo takes the whole picture off');
  // At 80 cm the square overhangs the wheel. The skirt above it is not a fit.
  await page.fill('#scale', '80');
  const [first, level] = row[0];
  await page.mouse.click(first, level - 1);
  assert(await page.isVisible('#fit'));
  const places = [row[0], [first, level - 38]];
  const beforeFit = await magenta(places);
  assert(beforeFit[0] > 400 && beforeFit[1] < 4, 'starts on the wheel: ' + beforeFit);
  await page.click('#fit');
  const afterFit = await magenta(places);
  assert(afterFit[0] > 200 && afterFit[1] < 4, 'fit stays on the same wheel: ' + afterFit);
  assert(Number(await page.inputValue('#scale')) >= 28);
  if (await page.isVisible('#fit')) {
    assert.equal(await page.inputValue('#scale'), '80');
    assert.deepEqual(afterFit, beforeFit);
  }
  // A small fitting above the 2S38 gun used to send a square behind the turret.
  await page.goto(url + '?vehicle=ussr_2s38');
  await page.waitForFunction(() => !document.querySelector('#upload').disabled);
  await fixStage(page);
  await page.uncheck('#preview');
  await page.getByText('右侧', { exact: true }).click();
  await page.setInputFiles('#file', {
    name: 'sight.png',
    mimeType: 'image/png',
    buffer: square.toBuffer('image/png'),
  });
  await page.waitForSelector('#layers button');
  await page.uncheck('#both', { force: true });
  await page.fill('#scale', '80');
  const sight = [420, 68 + 276];
  await page.mouse.click(...sight);
  assert.match(await page.innerText('#status'), /炮塔.*太窄/);
  const [visible] = await magenta([sight], 32);
  assert(visible > 50, 'the square starts in view');
  await page.click('#fit');
  const [remaining] = await magenta([sight], 32);
  assert(remaining > 50, 'fit must not hide the picture behind armour: ' + remaining);
  if (await page.isVisible('#fit')) {
    assert.equal(await page.inputValue('#scale'), '80');
    assert.equal(remaining, visible);
  }
  assert.deepEqual(errors, []);
  console.log('Leopard 2A6: single wheels, lock, export and all of a kind passed');
} finally {
  await browser.close();
}
