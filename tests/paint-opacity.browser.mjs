// Run alongside npm run preview:paint. Sheer strokes and pictures: one stroke covers a place once however often it passes,
// two of them add up, undo and redo give the same again, and the skin holds the colours that the workshop shows.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { unzipSync } from 'fflate';
import { clear, fixStage, inspect, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [];
async function open(id) {
  const page = await browser.newPage({ viewport });
  // An export takes a while where the graphics card is busy.
  page.setDefaultTimeout(90000);
  page.on('dialog', (d) => d.accept());
  page.on('pageerror', (e) => errors.push(id + ' ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /GL_INVALID|Shader Error|WebGL:/.test(m.text()))
      errors.push(id + ' ' + m.text().slice(0, 300));
  });
  await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
  await page.waitForFunction(
    () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
    null,
    { timeout: 60000 },
  );
  await fixStage(page);
  await page.uncheck('#preview');
  await page.getByText('右侧', { exact: true }).click();
  await page.waitForTimeout(300);
  const box = await page.locator('#stage canvas').boundingBox();
  const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
  return {
    page,
    set: (id, value) =>
      page.evaluate(
        ([id, value]) => {
          const input = document.getElementById(id);
          input.value = value;
          input.dispatchEvent(new Event('input'));
          input.dispatchEvent(new Event('change'));
        },
        [id, String(value)],
      ),
    /** Draws over these places, in parts of the stage, at one stroke. */
    async draw(...way) {
      await page.mouse.move(...at(way[0]));
      await page.mouse.down();
      for (const place of way.slice(1)) await page.mouse.move(...at(place), { steps: 25 });
      await page.mouse.up();
      assert.match(await page.innerText('#status'), /已绘制|已擦除/);
    },
    put: (place) => page.mouse.click(...at(place)),
    /** The mean colour of a few pixels around a place. */
    async colour(place) {
      const [x, y] = at(place);
      await page.mouse.move(1450, 755);
      await page.waitForTimeout(200);
      const image = await loadImage(
          await page.screenshot({ clip: { x: x - 2, y: y - 2, width: 5, height: 5 } }),
        ),
        ctx = createCanvas(5, 5).getContext('2d');
      ctx.drawImage(image, 0, 0);
      const { data } = ctx.getImageData(0, 0, 5, 5);
      return [0, 1, 2].map((k) => {
        let sum = 0;
        for (let i = k; i < data.length; i += 4) sum += data[i];
        return sum / 25;
      });
    },
    async save() {
      const pending = page.waitForEvent('download');
      await page.click('#save');
      return unzipSync(await readFile(await (await pending).path()));
    },
    async upload(color) {
      const image = createCanvas(120, 60),
        ctx = image.getContext('2d');
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 120, 60);
      await page.setInputFiles('#file', {
        name: color.slice(1) + '.png',
        mimeType: 'image/png',
        buffer: image.toBuffer('image/png'),
      });
      await page.waitForFunction(
        (n) => document.querySelector('#layers [aria-selected=true]')?.textContent.includes(n),
        color.slice(1),
      );
    },
  };
}
const apart = (a, b) => Math.max(...a.map((x, k) => Math.abs(x - b[k])));
const same = (a, b) =>
  Object.keys(a).join() === Object.keys(b).join() &&
  Object.keys(a).every((name) => name.endsWith('.blk') || Buffer.from(a[name]).equals(b[name]));

async function strokes() {
  const { page, set, draw, colour, save, put, upload } = await open('ussr_t_35');
  const place = [0.45, 0.6],
    there = [0.3, 0.6],
    back = [0.6, 0.6];
  assert.equal(await page.inputValue('#opacity'), '100');
  assert.equal(await page.innerText('#opacityText'), '100%');
  assert.equal(await page.getByLabel('不透明度').first().getAttribute('id'), 'opacity');
  await set('size', 24);
  await set('color', '#ffffff');
  const bare = await colour(place);
  await draw(there, back);
  const full = await colour(place);
  await page.click('#undo');
  await set('opacity', 40);
  assert.equal(await page.innerText('#opacityText'), '40%');
  await draw(there, back);
  const once = await colour(place);
  // Light falls on it, so the share is not exactly that; it lies well between the two.
  const share = (once[1] - bare[1]) / (full[1] - bare[1]);
  assert(share > 0.3 && share < 0.5, 'a share of ' + share);
  await page.click('#undo');
  await draw(there, back, there, back, there);
  const often = await colour(place);
  assert(apart(once, often) < 2, `${once} once, ${often} often`);
  await draw(there, back);
  const twice = await colour(place);
  assert(twice[1] > once[1] + 15, `${once} once, ${twice} two strokes`);
  // The rubber takes a share away.
  // It has a slider of its own, which begins at all.
  await tool(page, 1);
  assert(await page.isHidden('#opacity'));
  assert.equal(await page.inputValue('#rub'), '100');
  await set('rub', 50);
  await draw(there, back, there);
  const rubbed = await colour(place);
  assert(rubbed[1] < twice[1] - 10 && rubbed[1] > bare[1] + 10, `${twice} rubbed ${rubbed}`);
  await tool(page, 0);
  assert(await page.isHidden('#rub'));
  assert.equal(await page.innerText('#opacityText'), '40%');

  // A picture and a text, each with a slider of its own.
  await upload('#202020');
  assert.equal(await page.inputValue('#clarity'), '100');
  await put(place);
  const covered = await colour(place);
  await set('clarity', 50);
  assert.equal(await page.innerText('#clarityText'), '50%');
  const half = await colour(place);
  assert(half[1] > covered[1] + 10 && half[1] < rubbed[1] - 10, `${covered} ${half} ${rubbed}`);
  await page.click('#undo');
  assert.equal(await page.inputValue('#clarity'), '100');
  assert(apart(await colour(place), covered) < 1);
  await page.click('#redo');
  assert(apart(await colour(place), half) < 1);
  await page.click('#addText');
  await page.press('#words', 'Enter');
  assert.equal(await page.inputValue('#clarity'), '100', 'a new decal covers all');
  await put([0.6, 0.6]);
  await set('clarity', 30);
  await page.locator('#layers button').last().click();
  assert.equal(await page.inputValue('#clarity'), '50');

  // Both sides, whole kinds and a lock take part; drawn again it is the same to the last byte.
  await tool(page, 0);
  await page.check('#both', { force: true });
  await set('color', '#a03020');
  await draw([0.35, 0.55], [0.5, 0.65], [0.4, 0.52]);
  await page.uncheck('#both', { force: true });
  await page.check('#linked', { force: true });
  await draw([0.4, 0.66], [0.6, 0.66], [0.4, 0.65]);
  await page.uncheck('#linked', { force: true });
  const live = await save();
  for (let n = 0; n < 6; n++) await page.click('#undo');
  assert(!same(live, await save()));
  for (let n = 0; n < 6; n++) await page.click('#redo');
  assert(same(live, await save()), 'undo and redo give the same skin');
  await clear(page);
  await page.click('#undo');
  assert(same(live, await save()), 'and so does taking back the clearing');
  await page.close();
  console.log('Strokes, the rubber and decals let through what lies below');
}

/** The skin of one drawing in a certain colour and opacity, on a tank. */
async function exported() {
  const { page, set, draw, save, put, upload } = await open('it_ab_41');
  await set('size', 24);
  async function skin(color, share) {
    await set('color', color);
    await set('opacity', share);
    await draw([0.15, 0.48], [0.46, 0.5], [0.2, 0.48]);
    await draw([0.53, 0.34], [0.65, 0.34], [0.55, 0.34]);
    await page.check('#linked', { force: true });
    await draw([0.2, 0.7], [0.35, 0.7], [0.2, 0.7]);
    await page.uncheck('#linked', { force: true });
    await upload(color);
    await set('scale', 40);
    await set('clarity', share);
    await put([0.43, 0.59]);
    await tool(page, 0);
    const files = await save(),
      report = color === '#ffffff' ? await inspect(page) : '';
    if (report) await page.click('#inspect');
    await clear(page);
    const areas = [...report.matchAll(/预计差异约 (\d+) cm²/g)].map(([, area]) => +area);
    return { files, area: areas.reduce((sum, area) => sum + area, 0) };
  }
  const [white, black] = [await skin('#ffffff', 100), await skin('#000000', 100)],
    [pale, dim] = [await skin('#ffffff', 50), await skin('#000000', 50)];
  console.log('Differences to the workshop in cm²', white.area, 'and at 50 %', pale.area);
  assert(pale.area <= white.area + 60);
  const names = Object.keys(white.files).filter((name) => name.endsWith('.tga'));
  assert.deepEqual(Object.keys(pale.files), Object.keys(white.files));
  // No two of them lie one over the other. So half of the difference between white and black is left, whatever lies below;
  // it would be more where a stroke counts twice.
  let compared = 0,
    off = 0,
    sheer = 0;
  for (const name of names) {
    const [w, b, p, d] = [white, black, pale, dim].map(({ files }) => files[name]);
    for (let i = 18; i < w.length; i += 4) {
      if (w[i + 3] !== b[i + 3] || w[i + 3] < 160 || w[i + 1] - b[i + 1] < 60) continue;
      compared++;
      if (p[i + 3] !== w[i + 3]) sheer++;
      else if (Math.abs(p[i + 1] - d[i + 1] - (w[i + 1] - b[i + 1]) / 2) > 6) off++;
    }
  }
  console.log('Texels of the skins', { compared, off, sheer });
  assert(compared > 100000);
  assert(off < compared * 0.02, off + ' of ' + compared);
  assert(sheer < compared * 0.02, sheer + ' texels let the game mix the colours');
  await page.close();
}

/** On an aircraft the original is known: half black leaves half of it. */
async function aircraft() {
  const { page, set, draw, save } = await open('f_15a');
  const { images } = JSON.parse(await readFile('src/paint/aircraft.json', 'utf8'));
  await set('size', 80);
  await set('color', '#000000');
  await set('opacity', 50);
  /** How many texels hold the original, half of it, and less than that. */
  async function shares() {
    const files = await save(),
      name = Object.keys(files).find((n) => n.endsWith('f_15a_c.tga')),
      [file, width, height] = images.f_15a_c,
      answer = await fetch(new URL('/shot/aircraft/textures/' + file, url)),
      original = await loadImage(Buffer.from(await answer.arrayBuffer())),
      ctx = createCanvas(width, height).getContext('2d');
    ctx.drawImage(original, 0, 0);
    const { data } = ctx.getImageData(0, 0, width, height),
      found = { all: 0, half: 0, less: 0 };
    for (let y = 0; y < height; y += 2)
      for (let x = 0; x < width; x += 2) {
        const was = data[(y * width + x) * 4 + 1],
          now = files[name][18 + ((height - 1 - y) * width + x) * 4 + 1];
        if (was < 80) continue;
        if (now > was * 0.9) found.all++;
        else if (Math.abs(now - was / 2) < 5) found.half++;
        else if (now < was / 2) found.less++;
      }
    return found;
  }
  await page.check('#both', { force: true });
  // Along the nose, whose sides meet above and below.
  await draw([0.55, 0.5], [0.93, 0.55], [0.55, 0.52], [0.9, 0.5]);
  const one = await shares();
  assert(one.half > 5000 && one.less < one.half * 0.002, JSON.stringify(one));
  await draw([0.55, 0.5], [0.93, 0.55]);
  const two = await shares();
  assert(two.less > 3000, JSON.stringify(two));
  await page.close();
  console.log('On an aircraft one stroke leaves half, on both sides', one, 'two of them less', two);
}
await Promise.all([strokes(), exported().then(aircraft)]);
await browser.close();
assert.deepEqual(errors, []);
