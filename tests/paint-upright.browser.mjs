// Run alongside npm run preview:paint. Wherever a picture is placed, it stands upright and not reversed for whoever looks at
// it, here and, where the workshop says so, on the other side. The picture tells for every pixel which place of it shows, so
// that its directions can be measured on the screen.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { fixStage, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const VEHICLES = (
  process.env.PAINT_ONLY ||
  'ussr_2s38,germ_leopard_2a6,ussr_t_35,us_m4_sherman,it_b1_centauro,it_ab_41,cn_ztz_99a,germ_pzkpfw_vi_ausf_h1_tiger'
).split(',');
const W = 820,
  H = 480,
  SCALE = 2,
  clip = { x: 0, y: 130, width: W, height: H },
  sheet = [480, 160];
const encode = (l) =>
    Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055)),
  light = Float32Array.from({ length: 256 }, (_, i) => {
    const c = i / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
/** Red against green says how far along the picture, blue against both how far down. */
function chart() {
  const canvas = createCanvas(...sheet),
    ctx = canvas.getContext('2d'),
    image = ctx.createImageData(...sheet);
  for (let y = 0; y < sheet[1]; y++)
    for (let x = 0; x < sheet[0]; x++) {
      const u = 0.1 + (0.8 * x) / (sheet[0] - 1),
        v = 0.1 + (0.8 * y) / (sheet[1] - 1);
      image.data.set([encode(u), encode(1 - u), encode(v), 255], (y * sheet[0] + x) * 4);
    }
  ctx.putImageData(image, 0, 0);
  return canvas.toBuffer('image/png');
}
/** The mean change of the picture's place to the right and downwards on the screen. */
function directions(bare, seen) {
  const width = W * SCALE,
    count = seen.length / 4,
    u = new Float32Array(count).fill(-1),
    v = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const k = i * 4;
    let change = 0;
    for (let c = 0; c < 3; c++) change += Math.abs(seen[k + c] - bare[k + c]);
    const [r, g, b] = [light[seen[k]], light[seen[k + 1]], light[seen[k + 2]]];
    if (change < 24 || r + g < 0.01) continue;
    u[i] = r / (r + g);
    v[i] = b / (r + g);
  }
  const step = 3,
    sum = [0, 0, 0, 0];
  let pixels = 0;
  for (let i = step * width + step; i < count - step * width - step; i++) {
    const at = [i - step, i + step, i - step * width, i + step * width];
    if (u[i] < 0 || at.some((k) => u[k] < 0)) continue;
    const [left, right, above, below] = at,
      d = [u[right] - u[left], u[below] - u[above], v[right] - v[left], v[below] - v[above]];
    // The next piece of the surface, or a shine on it.
    if (Math.abs(d[0]) + Math.abs(d[1]) > 0.15 || Math.abs(d[2]) + Math.abs(d[3]) > 0.45) continue;
    d.forEach((change, k) => (sum[k] += change));
    pixels++;
  }
  const [ux, uy, vx, vy] = sum.map((s) => s / (pixels || 1));
  return { pixels, ux, vy, turn: ux * vy - uy * vx, squeezed: vy / ux / (sheet[0] / sheet[1]) };
}

const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const wrong = [];
let next = 0;
async function run() {
  while (next < VEHICLES.length) {
    const id = VEHICLES[next++],
      page = await browser.newPage({ viewport, deviceScaleFactor: SCALE });
    page.on('pageerror', (e) => wrong.push(id + ': ' + e.message));
    page.on('dialog', (d) => d.accept());
    await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
    await page.waitForFunction(
      () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
      null,
      { timeout: 60000, polling: 200 },
    );
    await fixStage(page);
    await page.uncheck('#preview');
    await page.check('#both');
    async function view(name) {
      await page.getByText(name, { exact: true }).first().click();
      await page.mouse.move(1000, 4);
      await page.waitForTimeout(150);
    }
    async function picture() {
      await page.mouse.move(1000, 4);
      await page.waitForTimeout(60);
      const canvas = createCanvas(W * SCALE, H * SCALE),
        ctx = canvas.getContext('2d');
      ctx.drawImage(await loadImage(await page.screenshot({ clip })), 0, 0);
      return ctx.getImageData(0, 0, W * SCALE, H * SCALE).data;
    }
    const views = ['左侧', '右侧', '斜侧'],
      bare = {};
    for (const name of views) {
      await view(name);
      bare[name] = await picture();
    }
    await page.setInputFiles('#file', {
      name: 'chart.png',
      mimeType: 'image/png',
      buffer: chart(),
    });
    await page.waitForFunction(() => /就绪/.test(document.querySelector('#status').textContent));
    let reading = false;
    let placed = 0,
      copies = 0;
    function judge(name, where) {
      return picture().then((seen) => {
        const { pixels, ux, vy, turn, squeezed } = directions(bare[name], seen);
        // Too little of it shows, or it is too narrow, to tell anything.
        if (pixels < 400) return;
        if (!(ux > 0 && vy > 0 && turn > 0))
          wrong.push(`${id} ${where}: ${ux.toFixed(4)} ${vy.toFixed(4)} of ${pixels} pixels`);
        return squeezed;
      });
    }
    for (const name of views) {
      await view(name);
      for (let row = 0; row < 7; row++)
        for (let column = 0; column < 7; column++) {
          const x = 110 + column * 98 + (row % 2) * 40,
            y = 300 + row * 32;
          await page.mouse.click(x, y);
          const said = await page.innerText('#status');
          if (!/已放置/.test(said)) continue;
          placed++;
          // The chart, like a number, is intended to be read from both sides.
          if (!reading && (await page.isVisible('#flipRow'))) {
            await page.uncheck('#flip', { force: true });
            reading = true;
          }
          const squeezed = await judge(name, `${name} ${x},${y} (${said})`);
          if (squeezed > 3.4 && !/很扁|很窄|切掉|不显示/.test(said))
            wrong.push(`${id} ${name} ${x},${y}: too flat to be read, but “${said}”`);
          if (!/两侧都是正的/.test(said) || name === '斜侧') continue;
          copies++;
          const other = views[1 - views.indexOf(name)];
          await view(other);
          await judge(other, `other side of ${name} ${x},${y} (${said})`);
          await view(name);
        }
    }
    if (id === 'ussr_2s38') {
      // The bevel above the turret's side: nobody could read a picture there from beside the vehicle.
      await view('左侧');
      await page.mouse.click(470, 344);
      assert.match(await page.innerText('#status'), /旁边的立面/);
      assert((await judge('左侧', 'below the bevel')) < 1.4);
      // The other side of the turret has less room. It finds some there, not at the vehicle's rear.
      await page.click('#pair');
      const said = await page.innerText('#status');
      assert.match(said, /双侧正向/);
      assert.doesNotMatch(said, /车体后侧/);
      const width = Number(await page.inputValue('#scale'));
      assert(width >= 48 && width <= 80, String(width));
      for (const name of ['左侧', '右侧']) {
        await view(name);
        const seen = await picture(),
          { pixels, squeezed } = directions(bare[name], seen);
        assert(pixels > 1500 && squeezed > 0.7 && squeezed < 1.4, name + pixels + ' ' + squeezed);
        await judge(name, 'both sides upright');
      }
      await page.click('#undo');
    }
    console.log(`${id}: ${placed} places, ${copies} of them on both sides`);
    assert(placed > 25 && copies > 2, id + ': too few places');
    await page.close();
  }
}
await Promise.all([run(), run()]);
await browser.close();
assert.deepEqual(wrong, []);
