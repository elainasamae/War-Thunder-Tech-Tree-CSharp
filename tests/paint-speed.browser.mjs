// Run alongside npm run preview:paint. Dragging a decal over a painted vehicle and strokes of the widest brush keep up with
// the pointer, with and without a graphics card, and in the end everything is as exact as if nobody had been in a hurry.
// The limits are far above what a quiet computer needs; PAINT_LOOSE=3 makes them three times as wide. Without a card the
// skins take their time: three minutes in all.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { unzipSync } from 'fflate';
import { clear, fixStage, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/',
  loose = Number(process.env.PAINT_LOOSE) || 1;
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
try {
  const page = await browser.newPage({ viewport }),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300));
  });
  page.on('dialog', (d) => d.accept());
  await page.addInitScript(() => {
    /** How long the page works for each picture, and what it asks of the graphics card. */
    const seen = (window.seen = { work: [], drawn: 0, told: 0 });
    let picture = 0,
      sum = 0;
    const add = (time) => (sum += time);
    const ask = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (call) =>
      ask((now) => {
        const start = performance.now();
        call(now);
        add(performance.now() - start);
      });
    (function next() {
      ask(() => {
        if (sum > 0.3) seen.work.push(sum);
        sum = 0;
        picture++;
        next();
      });
    })();
    const listen = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, call, more) {
      if (!(this instanceof HTMLCanvasElement) || type !== 'pointermove')
        return listen.call(this, type, call, more);
      return listen.call(
        this,
        type,
        function (e) {
          const start = performance.now();
          call.call(this, e);
          add(performance.now() - start);
        },
        more,
      );
    };
    const draw = WebGL2RenderingContext.prototype.drawArrays;
    WebGL2RenderingContext.prototype.drawArrays = function (...args) {
      seen.drawn++;
      return draw.apply(this, args);
    };
  });
  await page.goto(url + '?vehicle=ussr_2s38');
  await page.waitForFunction(() => !document.querySelector('#upload').disabled);
  await fixStage(page);
  await page.getByText('右侧', { exact: true }).click();
  await page.waitForTimeout(1200);
  const middle = (all) => [...all].sort((a, b) => a - b)[all.length >> 1] ?? 0;
  /** Runs something and says how long it took and what the page did for each picture meanwhile. */
  async function watch(act) {
    await page.evaluate(() => (window.seen.work.length = 0));
    const start = performance.now();
    await act();
    const time = performance.now() - start,
      work = await page.evaluate(() => window.seen.work);
    return { time, middle: middle(work), most: Math.max(0, ...work) };
  }
  async function line(from, to, steps) {
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps });
    await page.mouse.up();
  }
  const told = {},
    limit = (name, { time, middle, most }, limits) => {
      told[name] = [time, middle, most].map(Math.round).join(' / ') + ' ms';
      assert(time < limits.time * loose, name + ' took ' + Math.round(time) + ' ms');
      assert(middle < limits.middle * loose, name + ': ' + Math.round(middle) + ' ms per picture');
    };

  // A painted vehicle: eight strokes and three texts, the last one on both sides.
  await page.fill('#size', '12');
  for (let k = 0; k < 8; k++)
    await line([130 + k * 8, 484 + k * 9], [420 + k * 8, 480 + k * 9], 12);
  await page.fill('#size', '80');
  await page.fill('#color', '#488df6');
  limit('80 cm', await watch(() => line([150, 520], [450, 510], 20)), { time: 3500, middle: 90 });
  for (const [k, words] of ['先锋 38', 'WT 2026', '第三队'].entries()) {
    await page.click('#addText');
    await page.fill('#words', words);
    await page.press('#words', 'Enter');
    await page.fill('#scale', '70');
    if (k === 2) await page.check('#both');
    await page.mouse.click(180 + k * 120, 505);
    assert.match(await page.innerText('#status'), /已放置/);
  }
  assert.match(await page.innerText('#status'), /另一侧同步/);

  const drag = await watch(() => line([420, 505], [220, 495], 30));
  limit('drag', drag, { time: 5000, middle: 60 });
  assert.match(await page.innerText('#status'), /已放置/);

  async function picture(away = true) {
    if (away) await page.mouse.move(1450, 755);
    await page.waitForTimeout(1500);
    const image = await loadImage(
      await page.screenshot({ clip: { x: 0, y: 68, width: 820, height: 622 } }),
    );
    const ctx = createCanvas(820, 622).getContext('2d');
    ctx.drawImage(image, 0, 0);
    return ctx.getImageData(0, 0, 820, 622).data;
  }
  /** How many pixels differ visibly. */
  function different(a, b) {
    let count = 0;
    for (let i = 0; i < a.length; i += 4)
      count += +(Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k]))) > 6);
    return count;
  }
  // What was drawn in a hurry is no other than what one click at the same place gives.
  const dragged = await picture();
  await page.click('#undo');
  assert(different(dragged, await picture()) > 200, 'the decal has moved');
  await page.locator('#layers button').first().click();
  await page.mouse.click(220, 495);
  const placed = await picture();
  assert.equal(different(dragged, placed), 0, 'a dragged decal is as exact as a placed one');
  // Nor was anything left over beside what was drawn anew.
  await page.check('#highlight');
  await page.uncheck('#highlight');
  assert.equal(different(placed, await picture()), 0, 'nothing was left out of the picture');

  // Sheer paint takes the same quick ways. Cleared and taken back, all of it is drawn at one go: that gives the same skin.
  const skin = async () => {
    const pending = page.waitForEvent('download', { timeout: 90000 });
    await page.click('#save');
    return unzipSync(await readFile(await (await pending).path()));
  };
  const same = (a, b) =>
    Object.keys(a).join() === Object.keys(b).join() &&
    Object.keys(a).every((name) => Buffer.from(a[name]).equals(b[name]));
  await page.fill('#clarity', '50');
  await line([220, 495], [330, 500], 12);
  await tool(page, 0);
  await page.fill('#opacity', '50');
  await page.fill('#size', '60');
  await page.fill('#color', '#ffffff');
  // The first dab already shows as it will stay.
  await page.uncheck('#both');
  await page.mouse.move(180, 470);
  await page.mouse.down();
  await page.mouse.move(183, 470);
  const begun = await picture(false);
  await page.mouse.up();
  assert.equal(
    different(begun, await picture()),
    0,
    'sheer paint does not change its colour later',
  );
  // To and fro at one stroke, on both sides, then one more over it.
  await page.check('#both');
  await page.mouse.move(180, 470);
  await page.mouse.down();
  for (const x of [400, 200, 380]) await page.mouse.move(x, 474, { steps: 10 });
  await page.mouse.up();
  assert.match(await page.innerText('#status'), /另一侧已同步/);
  await page.uncheck('#both');
  await line([250, 440], [300, 540], 10);
  const live = await skin();
  await clear(page);
  await page.click('#undo');
  assert(same(live, await skin()), 'drawn again at one go it is the same to the last byte');

  // However many events come before the next picture, only the last one counts.
  await tool(page, 3);
  const many = await page.evaluate(async () => {
    const canvas = document.querySelector('#stage canvas'),
      status = document.querySelector('#status'),
      picture = () => new Promise(requestAnimationFrame),
      send = (type, x) =>
        canvas.dispatchEvent(
          new PointerEvent(type, {
            clientX: x,
            clientY: 495,
            bubbles: true,
            pointerId: 9,
            isPrimary: true,
            pointerType: 'mouse',
            buttons: 1,
          }),
        );
    canvas.setPointerCapture = () => {};
    let placed = 0;
    const watch = new MutationObserver((all) => (placed += all.length));
    async function settled() {
      for (let k = 0; k < 30; k++) await picture();
    }
    send('pointerdown', 220);
    await settled();
    watch.observe(status, { childList: true });
    for (let k = 1; k <= 12; k++) send('pointermove', 220 + k * 5);
    await settled();
    watch.disconnect();
    send('lostpointercapture', 280);
    await settled();
    /** Draws for so many changes of the slider at once. */
    const slider = document.querySelector('#scale');
    async function slide(changes) {
      const before = window.seen.drawn;
      for (let k = 0; k < changes; k++) {
        slider.value = String(+slider.value + (k % 2 ? -1 : 1));
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      }
      await settled();
      return window.seen.drawn - before;
    }
    return { placed, once: await slide(1), often: await slide(11) };
  });
  assert.equal(many.placed, 1, 'twelve events before a picture place the decal once');
  assert(many.often <= many.once * 1.5, 'eleven changes of a slider are drawn once');
  await page.waitForTimeout(500);
  assert.deepEqual(errors, []);
  console.log('Decals and wide strokes keep up with the pointer', told, many);
} finally {
  await browser.close();
}
