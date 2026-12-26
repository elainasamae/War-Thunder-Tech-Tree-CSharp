// Run alongside npm run preview:paint. Aircraft: painting, and skins that replace whole textures.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { unzipSync } from 'fflate';
import { fixStage, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const { images, aircraft } = JSON.parse(await readFile('src/paint/aircraft.json', 'utf8'));
const wanted = (
  process.env.PAINT_ONLY ||
  'f_15a,su_34,j_10a,fw-190a-5,p-51d-5,ah_64d_japan,mi_24v,gladiator_mk2_france,b-29'
)
  .split(',')
  .filter((id) => aircraft[id])
  .slice(0, Number(process.env.PAINT_LIMIT) || undefined);
assert(wanted.length);
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
async function check(page, id) {
  const [name, , , , , bindings, worn = {}] = aircraft[id];
  await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
  await page.waitForFunction(
    () => /就绪|失败/.test(document.querySelector('#status')?.textContent ?? ''),
    null,
    {
      timeout: 60000,
    },
  );
  assert.match(await page.innerText('#status'), /就绪/, id);
  assert.equal(await page.innerText('#vehicle span'), name);
  await fixStage(page);
  await page.uncheck('#preview');
  const box = await page.locator('#stage canvas').boundingBox();
  await page.fill('#size', '40');
  // Along the fuselage, across the wings from above and from below.
  let painted = 0;
  for (const view of ['右侧', '俯视', '仰视']) {
    await page.getByText(view, { exact: true }).click();
    await tool(page, 0);
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5, { steps: 25 });
    await page.mouse.up();
    painted += /已绘制/.test(await page.innerText('#status'));
    if (process.env.PAINT_SHOTS)
      await page.screenshot({ clip: box, path: `${process.env.PAINT_SHOTS}/${id}-${view}.png` });
  }
  assert(painted >= 2, id + ': ' + painted + ' of 3 strokes');
  const pending = page.waitForEvent('download');
  await page.click('#save');
  const files = unzipSync(await readFile(await (await pending).path())),
    folder = 'WTWIKI_' + id + '/',
    config = new TextDecoder().decode(files[folder + id + '.blk']);
  // The game lays such a texture over the aircraft as it is.
  assert(!/camo_skin_tex|scale|set_tex/.test(config), config);
  const parts = [...config.matchAll(/from:t="([^"]+)\*"\r\n {2}to:t="([^"]+)"/g)];
  assert(parts.length > 0);
  assert.equal(parts.length, Object.keys(files).filter((f) => f.endsWith('.tga')).length);
  for (const part of Object.keys(worn))
    assert(
      parts.some(([, from]) => from === part),
      part,
    );
  let red = 0;
  for (const [, from, to] of parts) {
    assert(Object.values(bindings).includes(from), from);
    const [file, width, height] = images[worn[from] ?? from],
      tga = files[folder + to],
      header = new DataView(tga.buffer, tga.byteOffset);
    assert.deepEqual([header.getUint16(12, true), header.getUint16(14, true)], [width, height]);
    // Beside the paint it is the game's own texture still.
    const original = await loadImage(
        Buffer.from(
          await (await fetch(new URL('/shot/aircraft/textures/' + file, url))).arrayBuffer(),
        ),
      ),
      ctx = createCanvas(width, height).getContext('2d');
    ctx.drawImage(original, 0, 0);
    const { data } = ctx.getImageData(0, 0, width, height);
    let same = 0,
      seen = 0;
    for (let y = 3; y < height; y += 7)
      for (let x = 3; x < width; x += 7) {
        const i = (y * width + x) * 4,
          k = 18 + ((height - 1 - y) * width + x) * 4;
        seen++;
        if (Math.abs(tga[k + 2] - 255) + Math.abs(tga[k + 1] - 80) + Math.abs(tga[k] - 67) < 12)
          red++;
        else
          same +=
            Math.abs(tga[k + 2] - data[i]) +
              Math.abs(tga[k + 1] - data[i + 1]) +
              Math.abs(tga[k] - data[i + 2]) <
            12;
      }
    assert(same > seen * 0.6, `${id} ${from}: ${same} of ${seen}`);
  }
  assert(red > 50, id + ': ' + red);
  console.log(id, name, parts.map(([, from]) => from).join(' '), red);
}
const failures = [];
await Promise.all(
  Array.from({ length: Number(process.env.PAINT_PAGES) || 2 }, async () => {
    const page = await browser.newPage({ viewport });
    let now;
    page.on('dialog', (d) => d.accept());
    page.on('pageerror', (e) => failures.push(now + ' ' + e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.location().url.includes('/slots/'))
        failures.push(now + ' ' + m.text().slice(0, 180));
    });
    while ((now = wanted.shift())) await check(page, now).catch((e) => failures.push(e.message));
  }),
);
await browser.close();
assert.deepEqual(failures, []);
console.log('Aircraft take paint and give whole textures');
