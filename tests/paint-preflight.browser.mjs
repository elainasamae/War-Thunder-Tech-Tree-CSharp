import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { chromium } from '@playwright/test';
import { fixStage, inspect, viewport } from './paint-stage.mjs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
try {
  const p = await browser.newPage({ viewport }),
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /GL_INVALID|Shader Error|WebGL:/.test(m.text()))
      errors.push(m.text());
  });
  p.on('dialog', (d) => d.accept());
  await p.goto(process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/');
  await p.waitForFunction(() => !document.querySelector('#upload').disabled);
  await fixStage(p);
  await p.getByText('右侧', { exact: true }).click();
  await p.waitForTimeout(700);
  assert(await p.isDisabled('#inspect'));
  await p.fill('#size', '10');
  async function draw() {
    await p.mouse.move(280, 430);
    await p.mouse.down();
    for (const [x, y] of [
      [320, 430],
      [292, 448],
      [320, 455],
      [280, 469],
    ])
      await p.mouse.move(x, y, { steps: 4 });
    await p.mouse.up();
  }
  async function save() {
    const pending = p.waitForEvent('download', { timeout: 60000 });
    await p.click('#save');
    return unzipSync(await readFile(await (await pending).path()));
  }
  await draw();
  const a = await save();
  console.log(Object.keys(a));
  assert(a['WTWIKI_2S38/ussr_camo_green.tga']);
  await p.evaluate(() => {
    window.steps = [];
    const notice = document.querySelector('#notice');
    new MutationObserver(() => window.steps.push(notice.textContent)).observe(notice, {
      childList: true,
    });
  });
  const report = await inspect(p);
  await p.waitForSelector('#riskReport:visible');
  console.log(report);
  assert.match(report, /200%/);
  const steps = await p.evaluate(() => window.steps);
  assert.match(steps[0], /正在检查 0%/);
  assert(steps.some((step) => /对比各视角/.test(step)));
  assert.match(steps.at(-1), /核对差异/);
  await p.click('#inspect');
  assert.equal(await inspect(p), report, 'same painting reopens its report');
  assert.deepEqual(await p.evaluate(() => window.steps), steps, 'no repeated scan');
  const b = await save();
  assert.deepEqual(Object.keys(a), Object.keys(b));
  for (const k in a) assert(Buffer.from(a[k]).equals(b[k]), k);
  await p.click('#undo');
  assert(await p.isHidden('#riskReport'));
  await p.check('#linked');
  await draw();
  await inspect(p);
  await p.waitForSelector('#riskReport:visible');
  console.log(await p.innerText('#riskReport'));
  assert.match(await p.innerText('#riskReport'), /主动联动 · 共用 \d+/);
  assert.doesNotMatch(await p.innerText('#riskReport'), /紫色|和预览一致/);
  await p.waitForTimeout(350);
  const ctx = createCanvas(1500, 760).getContext('2d');
  ctx.drawImage(await loadImage(await p.screenshot()), 0, 0);
  const [r, g, blue] = ctx.getImageData(301, 430, 1, 1).data;
  console.log({ r, g, blue });
  assert(r > g * 1.25 && r > blue * 1.25, 'intentional red remains visible');
  await p.click('#inspect');
  assert(await p.isHidden('#riskReport'));
  assert.deepEqual(errors, []);
  console.log('Preflight: 2S38 read-only checks passed');
} finally {
  await browser.close();
}
