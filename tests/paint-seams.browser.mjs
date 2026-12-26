// Run alongside npm run preview:paint. Aircraft: strokes across wings and fuselage, and what is said about the rest.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { unzipSync } from 'fflate';
import { fixStage, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [];
let shots = 0;
async function open(id) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(id + ' ' + e.message));
  await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
  await page.waitForFunction(
    () => /就绪|失败/.test(document.querySelector('#status')?.textContent ?? ''),
    null,
    { timeout: 60000 },
  );
  await fixStage(page);
  await page.uncheck('#preview');
  // The full textures replace the small ones a moment later.
  await page.waitForLoadState('networkidle');
  const box = await page.locator('#stage canvas').boundingBox();
  const at = (x, y) => [box.x + box.width * x, box.y + box.height * y];
  return {
    page,
    at,
    status: () => page.innerText('#status'),
    async view(name) {
      await page.getByText(name, { exact: true }).click();
      await page.waitForTimeout(200);
    },
    async picture() {
      await page.mouse.move(5, 5);
      await page.waitForTimeout(150);
      const path =
        process.env.PAINT_SHOTS && `${process.env.PAINT_SHOTS}/seams-${id}-${shots++}.png`;
      const image = await loadImage(await page.screenshot({ clip: box, ...(path && { path }) })),
        ctx = createCanvas(image.width, image.height).getContext('2d');
      ctx.drawImage(image, 0, 0);
      return ctx.getImageData(0, 0, image.width, image.height);
    },
    async stroke(from, to) {
      await page.mouse.move(...at(...from));
      await page.mouse.down();
      await page.mouse.move(...at(...to), { steps: 60 });
      await page.mouse.up();
    },
  };
}
/** Also below a glare. */
const red = ({ data }, i) => data[i] > 150 && data[i] - data[i + 1] > 45;
/** The unpainted pixels between the first and the last painted one of a column. */
function gaps(picture, share) {
  const { width, height } = picture,
    x = Math.round(width * share),
    painted = [];
  for (let y = 0; y < height; y++) if (red(picture, (y * width + x) * 4)) painted.push(y);
  assert(painted.length > 40, 'a stroke at ' + share + ': ' + painted.length);
  return painted.at(-1) - painted[0] + 1 - painted.length;
}
await Promise.all([
  // The back of the F-16A shares its texture with the walls of the cockpit, which nobody sees from outside.
  (async () => {
    const { page, view, stroke, picture, status } = await open('f_16a_block_10');
    await view('俯视');
    const columns = [0.4, 0.44, 0.47, 0.5, 0.53];
    const before = await picture();
    for (const x of columns) await stroke([x, 0.27], [x, 0.76]);
    assert.match(await status(), /已绘制/);
    const drawn = await picture(),
      left = columns.map((x) => gaps(drawn, x));
    assert(Math.max(...left) <= 3, 'gaps across the F-16A: ' + left);
    // Nothing shows anywhere else, but for a trace on those walls behind the canopy.
    let astray = 0;
    for (let i = 0; i < drawn.data.length; i += 4) {
      const x = (i / 4) % drawn.width;
      if (columns.some((c) => Math.abs(c * drawn.width - x) < 12)) continue;
      astray += +(Math.abs(drawn.data[i + 1] - before.data[i + 1]) > 40);
    }
    assert(astray < 60, astray + ' pixels beside the strokes');
    // The skin has the very same strokes: nothing is painted twice, nothing is left out.
    const pending = page.waitForEvent('download');
    await page.click('#save');
    const files = unzipSync(await readFile(await (await pending).path())),
      folder = 'WTWIKI_f_16a_block_10/',
      tga = files[folder + 'f_16a_block_10_c.tga'];
    assert.match(
      new TextDecoder().decode(files[folder + 'f_16a_block_10.blk']),
      /from:t="f_16a_block_10_c\*"\r\n {2}to:t="f_16a_block_10_c\.tga"/,
    );
    let texels = 0;
    for (let k = 18; k < tga.length; k += 4)
      texels += +(Math.abs(tga[k + 2] - 255) + Math.abs(tga[k + 1] - 80) < 12);
    assert(texels > 20000, 'painted texels of the skin: ' + texels);
    await page.close();
    console.log(
      'F-16A: unpainted pixels within five strokes ' +
        left +
        ' · beside them ' +
        astray +
        ' · ' +
        texels +
        ' texels',
    );
  })(),
  // Parts that only take paint together with others, and panes, are named.
  (async () => {
    const { page, at, view, stroke, status } = await open('ka_29'),
      zone = () => page.innerText('#zone');
    await view('左侧');
    await stroke([0.3, 0.6], [0.95, 0.6]);
    assert.match(await status(), /已绘制 .*没有上色：共用贴图的.*零件.*同款部件一起涂/);
    const found = new Set();
    for (let x = 0.2; x < 0.5; x += 0.012)
      for (const y of [0.5, 0.54, 0.58]) {
        await page.mouse.move(...at(x, y));
        await page.waitForTimeout(20);
        found.add(await zone());
      }
    assert(found.has('玻璃不可绘制'), [...found].join(' / '));
    assert(![...found].some((text) => /该零件/.test(text)));
    await page.close();
    console.log('Ka-29: says what takes no paint');
  })(),
]);
await browser.close();
assert.deepEqual(errors, []);
