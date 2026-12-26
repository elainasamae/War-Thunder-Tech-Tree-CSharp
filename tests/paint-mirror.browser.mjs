// Run alongside npm run preview:paint. Both sides at once: broad strokes are reflected place by place, thin ones can be read on
// either side, and barrels, roofs and wings take part. A stroke along a hull leaves no spots on the deck behind its edge.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { clear, fixStage, forget, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [];
async function open(id) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(e.message));
  await forget(page);
  await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
  await page.waitForFunction(
    () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
    null,
    { timeout: 60000 },
  );
  await fixStage(page);
  await page.uncheck('#preview', { force: true });
  await set(page, 'color', '#ff0000');
  return page;
}
const set = (page, id, value) =>
  page.evaluate(
    ([id, value]) => {
      const input = document.getElementById(id);
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('change'));
    },
    [id, value],
  );
const view = (page, name) => page.locator('#views').getByText(name, { exact: true }).click();
async function line(page, ...places) {
  const [[x, y], ...rest] = places;
  await page.mouse.move(x, 68 + y);
  await page.mouse.down();
  for (const [x, y] of rest) await page.mouse.move(x, 68 + y, { steps: 12 });
  await page.mouse.up();
  return page.innerText('#status');
}
/** Where the stage is red: 1 for each pixel. */
async function red(page) {
  await page.waitForTimeout(500);
  const image = await loadImage(await page.locator('#stage canvas').screenshot()),
    { width, height } = image,
    ctx = createCanvas(width, height).getContext('2d');
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, width, height);
  const found = new Uint8Array(width * height);
  for (let i = 0; i < found.length; i++)
    found[i] = +(data[i * 4] > 110 && data[i * 4 + 1] * 2.2 < data[i * 4]);
  return { found, width, height, count: found.reduce((sum, n) => sum + n, 0) };
}
/** The share of red pixels that both pictures have, with the second one reversed along `flip`. */
function alike(a, b, flip) {
  const { width, height } = a;
  let both = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (a.found[y * width + x])
        both +=
          b.found[(flip === 'y' ? height - 1 - y : y) * width + (flip === 'x' ? width - 1 - x : x)];
  return (2 * both) / (a.count + b.count);
}
try {
  await Promise.all([
    (async () => {
      const page = await open('ussr_2s38');
      // From the turret down along the barrel: turned about its middle this would pass above the muzzle.
      await page.check('#both', { force: true });
      assert(await page.isVisible('#way'));
      await view(page, '右侧');
      await set(page, 'size', '14');
      assert.match(await line(page, [330, 268], [560, 306], [735, 305]), /另一侧(已|部分)同步/);
      const right = await red(page);
      await view(page, '左侧');
      const left = await red(page);
      assert(right.count > 1500, String(right.count));
      assert(alike(right, left, 'x') > 0.8, 'barrel ' + alike(right, left, 'x'));
      // Two broad blots, one above the other further on: each stays at its own end of the vehicle.
      await clear(page);
      await view(page, '右侧');
      await set(page, 'size', '40');
      await line(page, [180, 370], [230, 370]);
      await line(page, [420, 400], [440, 400]);
      const blots = await red(page);
      await view(page, '左侧');
      const across = await red(page);
      assert(alike(blots, across, 'x') > 0.85, 'blots ' + alike(blots, across, 'x'));
      // Taking the last step back takes it from both sides.
      await page.click('#undo');
      const one = await red(page);
      assert(one.count < across.count * 0.85 && one.count > across.count * 0.2);
      // The rubber follows the drawing, whatever its own width.
      await set(page, 'size', '12');
      await page.locator('#tools button').nth(1).click();
      await set(page, 'size', '80');
      await line(page, [820 - 170, 370], [820 - 240, 370]);
      assert((await red(page)).count < 60, 'rubbed out here');
      await view(page, '右侧');
      assert((await red(page)).count < 60, 'and there');
      // Written words can be read on both sides.
      await page.locator('#tools button').nth(0).click();
      if (await page.isEnabled('#clear')) await clear(page);
      await page.selectOption('#way', 'upright', { force: true });
      await set(page, 'size', '8');
      await line(page, [180, 350], [180, 400]);
      await line(page, [180, 400], [215, 400]);
      const word = await red(page);
      await view(page, '左侧');
      const there = await red(page);
      // Where the middle of the red lies between its ends, but for a lamp of the vehicle's own.
      const middle = ({ found, width }) => {
        const at = [...found.keys()].filter((i) => found[i]).map((i) => i % width);
        at.sort((a, b) => a - b);
        const [least, most] = [0.03, 0.97].map((share) => at[Math.floor(at.length * share)]);
        return (at.reduce((sum, x) => sum + x, 0) / at.length - least) / (most - least);
      };
      assert(middle(word) < 0.42 && middle(there) < 0.42, 'the L stands upright on both sides');
      // A directional image points to the same end by default. The switch
      // also supports an image containing lettering.
      await clear(page);
      const canvas = createCanvas(400, 200),
        ctx = canvas.getContext('2d');
      ctx.fillStyle = '#101010';
      ctx.fillRect(0, 0, 400, 200);
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(200, 0, 200, 200);
      await page.setInputFiles('#file', {
        name: 'red-right.png',
        mimeType: 'image/png',
        buffer: canvas.toBuffer('image/png'),
      });
      await page.waitForSelector('#layers button');
      await view(page, '右侧');
      await page.mouse.click(300, 68 + 375);
      assert.match(await page.innerText('#status'), /另一侧镜像同步/);
      assert(await page.isVisible('#flipRow'));
      assert(await page.isChecked('#flip'));
      const picture = await red(page);
      await view(page, '左侧');
      const turned = await red(page);
      assert(alike(picture, turned, 'x') > 0.85, 'in a mirror ' + alike(picture, turned, 'x'));
      await page.uncheck('#flip', { force: true });
      const same = await red(page);
      assert(alike(picture, same, 'x') < 0.3, 'read the same way ' + alike(picture, same, 'x'));
      await view(page, '右侧');
      assert(alike(picture, await red(page)) > 0.95, 'this side stays');
      // A text is there to be read.
      await page.click('#addText');
      assert(await page.isHidden('#flipRow'));
      await page.uncheck('#both', { force: true });
      await page.fill('#words', '287');
      await page.press('#words', 'Enter');
      await page.fill('#scale', '80');
      await page.mouse.click(630, 68 + 305);
      assert.match(await page.innerText('#status'), /主炮/);
      await page.click('#fit');
      assert.match(await page.innerText('#status'), /炮管太窄.*保留原位置和尺寸/);
      assert.equal(await page.inputValue('#scale'), '80');
      console.log('Tank: barrel, blots, rubber, a written letter and a picture on both sides');
    })(),
    (async () => {
      const page = await open('f_16c_block_50');
      await page.check('#both', { force: true });
      await view(page, '俯视');
      await set(page, 'size', '40');
      assert.match(await line(page, [300, 400], [400, 385]), /另一侧已同步/);
      const wings = await red(page);
      assert(wings.count > 1000);
      assert(alike(wings, wings, 'y') > 0.85, 'wings ' + alike(wings, wings, 'y'));
      await clear(page);
      // A text on one wing: the other one has it the same way round.
      await page.click('#addText');
      await page.fill('#words', 'ABC');
      await set(page, 'fill', '#ff0000');
      await set(page, 'thickness', '0');
      await page.press('#words', 'Enter');
      await page.mouse.click(340, 68 + 400);
      assert.match(await page.innerText('#status'), /另一侧同步，方向一致/);
      const texts = await red(page),
        half = texts.width * Math.floor(texts.height / 2),
        upper = texts.found.subarray(0, half).reduce((sum, n) => sum + n, 0);
      assert(Math.abs(upper / texts.count - 0.5) < 0.1, 'one on each wing');
      // On the middle line there is no other side.
      await page.click('#resetImage');
      await page.mouse.click(330, 68 + 311);
      assert.match(await page.innerText('#status'), /压在中线上/);
      console.log('Aircraft: strokes and texts on both wings');
    })(),
    (async () => {
      const page = await open('it_b1_centauro');
      await view(page, '右侧');
      await set(page, 'size', '60');
      await line(page, [170, 350], [610, 350]);
      const side = await red(page);
      assert(side.count > 8000, String(side.count));
      await view(page, '俯视');
      const top = await red(page);
      // Beyond the middle line lies what the painter hardly saw.
      let far = 0;
      for (let i = 0; i < top.width * Math.floor(top.height / 2 - 12); i++) far += top.found[i];
      assert(far < 60, 'spots on the far half of the deck: ' + far);
      console.log('No spots on the deck behind a stroke along the hull', far);
    })(),
  ]);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
