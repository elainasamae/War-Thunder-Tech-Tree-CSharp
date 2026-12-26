// Run alongside npm run preview:paint, or with PAINT_URL of the live site. A stroke colours nothing but the place below
// it (and its mirror image, where the game shares the texture); a picture covers all of the surface below it.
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
const errors = [];
async function open(id) {
  const page = await browser.newPage({ viewport });
  page.on('dialog', (d) => d.accept());
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/\/slots\/|cdn-cgi/.test(m.location().url)) errors.push(m.text());
  });
  await page.goto(url + '?vehicle=' + id);
  await page.waitForFunction(() => !document.querySelector('#upload').disabled);
  await fixStage(page);
  await page.uncheck('#preview');
  const view = async (name) => {
    await page.getByText(name, { exact: true }).first().click();
    await page.waitForTimeout(400);
  };
  /** The stage, without the pointer and the page's own things over it. */
  async function picture() {
    await page.mouse.move(1400, 740);
    await page.waitForTimeout(250);
    const image = await loadImage(
      await page.screenshot({ clip: { x: 0, y: 120, width: 820, height: 570 } }),
    );
    const canvas = createCanvas(820, 570),
      ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, 820, 570);
    return (x, y) => data.subarray(((y - 120) * 820 + x) * 4, ((y - 120) * 820 + x) * 4 + 3);
  }
  async function skin() {
    const pending = page.waitForEvent('download');
    await page.click('#save');
    return unzipSync(await readFile(await (await pending).path()));
  }
  return { page, view, picture, skin };
}
const same = (a, b) => {
  assert.deepEqual(Object.keys(a), Object.keys(b));
  for (const name of Object.keys(a)) assert(Buffer.from(a[name]).equals(b[name]), name);
};
const magenta = ([r, g, b]) => r > g * 1.8 && b > g * 1.8;
try {
  {
    // On the ZTZ-99A a broad stroke on the hull used to colour more than forty other places.
    const { page, view, picture } = await open('cn_ztz_99a');
    const views = ['右侧', '左侧', '俯视', '正面', '斜侧'];
    const before = {};
    for (const name of views) {
      await view(name);
      before[name] = await picture();
    }
    await view('右侧');
    await page.fill('#color', '#ff00ff');
    await page.fill('#size', '60');
    await page.mouse.move(360, 435);
    await page.mouse.down();
    await page.mouse.move(385, 435, { steps: 4 });
    await page.mouse.up();
    assert(await page.isEnabled('#save'));
    let apart = 0;
    for (const name of views) {
      await view(name);
      const after = await picture();
      const spots = [];
      for (let y = 140; y < 690; y++)
        for (let x = 110; x < 820; x++)
          if (magenta(after(x, y)) && !magenta(before[name](x, y))) spots.push([x, y]);
      // The stroke is one spot in every view; count what lies apart from its middle.
      spots.sort((a, b) => a[0] - b[0]);
      const x = spots[spots.length >> 1]?.[0] ?? 0,
        y = spots.map((p) => p[1]).sort((a, b) => a - b)[spots.length >> 1] ?? 0;
      apart += spots.filter((p) => Math.hypot(p[0] - x, p[1] - y) > 95).length;
      if (name === '右侧') assert(spots.length > 200, 'the stroke itself is there');
    }
    // Lines a pixel wide remain where the mirrored side ends; the old version had 143 here.
    assert(apart < 60, apart + ' coloured pixels away from the stroke');
    await page.close();
    console.log('ZTZ-99A: a broad stroke stays at its place');
  }
  {
    // The AB 41's sides share one texture: with both sides off, a picture used to stand on the other one as well, reversed,
    // and its small fittings took colour there.
    const { page, view, picture } = await open('it_ab_41');
    const count = (at) => {
      let found = 0;
      for (let y = 190; y < 690; y++) for (let x = 0; x < 820; x++) if (magenta(at(x, y))) found++;
      return found;
    };
    await view('左侧');
    const usual = count(await picture());
    await view('右侧');
    const solid = createCanvas(300, 200),
      ctx = solid.getContext('2d');
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(0, 0, 300, 200);
    await page.setInputFiles('#file', {
      name: 'solid.png',
      mimeType: 'image/png',
      buffer: solid.toBuffer('image/png'),
    });
    await page.waitForFunction(() => document.querySelector('#layers [aria-selected=true]'));
    await page.fill('#scale', '100');
    await page.mouse.click(370, 440);
    assert.match(await page.innerText('#status'), /已放置/);
    assert(count(await picture()) > 1500, 'the picture is there');
    await view('左侧');
    assert(count(await picture()) - usual < 12, 'nothing on the other side');
    await page.close();
    console.log('AB 41: a picture stays on its side');
  }
  const { page, view, picture, skin } = await open('ussr_2s38');
  const solid = createCanvas(300, 200),
    ctx = solid.getContext('2d');
  ctx.fillStyle = '#ff00ff';
  ctx.fillRect(0, 0, 300, 200);
  async function place(x, y, width) {
    await page.setInputFiles('#file', {
      name: 'solid.png',
      mimeType: 'image/png',
      buffer: solid.toBuffer('image/png'),
    });
    await page.waitForFunction(() => document.querySelector('#layers [aria-selected=true]'));
    await page.fill('#scale', String(width));
    await page.mouse.click(x, y);
    assert.match(await page.innerText('#status'), /已放置/);
  }
  /** How much of a field of the screen is bare. */
  const bare = (at, x0, y0, x1, y1) => {
    let count = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!magenta(at(x, y))) count++;
    return count / ((x1 - x0) * (y1 - y0));
  };
  await view('右侧');
  // The covers in the side of the hull are used at three places of each side.
  await place(410, 430, 200);
  const hull = [325, 432, 495, 484];
  assert(bare(await picture(), ...hull) < 0.01, 'the picture on the hull is whole');
  const whole = await skin();
  assert(await page.isHidden('#coverRow'), 'no fitting below it is shared');
  await page.fill('#rotation', '10');
  await page.click('#undo');
  same(whole, await skin());
  await page.click('#undo');
  await page.click('#redo');
  same(whole, await skin());
  await clear(page);
  // The turret: its side, the plate before it and the gun's housing have three textures and lie at three depths.
  await place(410, 350, 200);
  const turret = await picture();
  assert(bare(turret, 365, 350, 420, 385) < 0.05, 'the picture on the turret is whole');
  assert(magenta(turret(460, 360)), 'and goes on over the gun');
  assert(!magenta(turret(347, 365)), 'the launchers before it stay as they are');
  assert(Object.keys(await skin()).some((name) => name.endsWith('_gun.tga')));
  // Drawing beside a picture changes the drawing's own layer only.
  await tool(page, 0);
  await page.mouse.move(150, 440);
  await page.mouse.down();
  await page.mouse.move(180, 440, { steps: 3 });
  await page.mouse.up();
  await page.click('#undo');
  assert(bare(await picture(), 365, 350, 420, 385) < 0.05);
  assert.deepEqual(errors, []);
  console.log('2S38: pictures are whole; undo, redo and the exported skin agree');
} finally {
  await browser.close();
}
