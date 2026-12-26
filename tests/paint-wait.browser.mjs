// Run alongside npm run preview:paint. Without a graphics card the check of a tank with many small parts takes a while: it
// says how far it is, the page answers meanwhile, and nothing of the painting changes. A wide stroke for both sides keeps up.
// The limits are far above what a quiet computer needs; PAINT_LOOSE=3 makes them three times as wide.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { fixStage, forget, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/',
  loose = Number(process.env.PAINT_LOOSE) || 1;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport }),
    errors = [];
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => errors.push(e.message));
  await forget(page);
  await page.goto(url + '?vehicle=ussr_t_34_85_zis_53', { waitUntil: 'commit' });
  await page.waitForFunction(() =>
    /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
  );
  await fixStage(page);
  await page.locator('#views').getByText('右侧', { exact: true }).click();
  await page.check('#both', { force: true });
  await page.evaluate(() => {
    const size = document.querySelector('#size');
    size.value = '80';
    size.dispatchEvent(new Event('input'));
  });
  const status = () => page.innerText('#status');
  const start = Date.now();
  await page.mouse.move(210, 68 + 310);
  await page.mouse.down();
  for (const [x, y] of [
    [280, 385],
    [345, 310],
    [410, 385],
    [470, 310],
    [540, 385],
  ])
    await page.mouse.move(x, 68 + y, { steps: 20 });
  await page.mouse.up();
  assert.match(await status(), /已绘制 · 另一侧/);
  const stroke = Date.now() - start;
  assert(stroke < 12000 * loose, 'the stroke took ' + stroke);
  await page.evaluate(() => {
    /** What the stage says, and the longest time without an answer. */
    const seen = (window.seen = { said: new Set(), longest: 0 });
    let last = performance.now();
    seen.timer = setInterval(() => {
      const now = performance.now();
      seen.longest = Math.max(seen.longest, now - last);
      last = now;
      seen.said.add(document.querySelector('#notice').textContent);
    }, 15);
  });
  const begin = Date.now();
  await page.click('#inspect');
  await page.waitForFunction(() =>
    /^正在检查 \d+% · \S+/.test(document.querySelector('#notice').textContent),
  );
  // Neither the keyboard nor the mouse gets at the painting.
  await page.keyboard.press('Control+z');
  assert.equal(await page.evaluate(() => document.querySelector('.paint-app').inert), true);
  await page.waitForFunction(() => /^检查完成/.test(document.querySelector('#status').textContent));
  const check = Date.now() - begin,
    { steps, longest, notices } = await page.evaluate(() => {
      clearInterval(window.seen.timer);
      return {
        steps: [...window.seen.said].filter((x) => /^正在检查 \d+% · \S+/.test(x)).length,
        longest: Math.round(window.seen.longest),
        notices: [...window.seen.said],
      };
    });
  assert(check < 45000 * loose, 'the check took ' + check);
  assert(steps > 8, 'only ' + steps + ' steps');
  assert(longest < 8000 * loose, 'no answer for ' + longest);
  const views = notices.flatMap((s) => s.match(/对比各视角 (\d+)\/33/)?.slice(1).map(Number) ?? []);
  assert(views.length > 1 && views.every((n, i) => !i || n > views[i - 1]), 'view counter advances');
  assert(notices.some((s) => /避让第 \d+ 轮 · 部件 \d+\/\d+/.test(s)), 'correction reports its part');
  assert(await page.isEnabled('#undo'), 'the stroke is still there');
  assert.equal(await page.evaluate(() => document.querySelector('.paint-app').inert), false);
  assert.equal(await page.getAttribute('#stage', 'data-state'), 'ready');
  assert.deepEqual(errors, []);
  console.log('Without a graphics card', { stroke, check, steps, longest });
} finally {
  await browser.close();
}
