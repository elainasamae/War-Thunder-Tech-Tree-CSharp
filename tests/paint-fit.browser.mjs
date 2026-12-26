// Run alongside npm run preview:paint. Cut pictures, the review of the skin, and the panel in small windows.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { inspect, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [];
async function open(id) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() =>
    addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '#wtwiki-chat{display:none!important}';
      document.head.append(style);
    }),
  );
  await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
  await page.waitForFunction(
    () => /就绪/.test(document.querySelector('#status')?.textContent ?? ''),
    null,
    { timeout: 60000 },
  );
  await page.uncheck('#preview');
  await page.getByText('右侧', { exact: true }).click();
  return { page, box: await page.locator('#stage canvas').boundingBox() };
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
await Promise.all([
  // A text that is turned over the edge of the hull.
  (async () => {
    const { page, box } = await open('ussr_t_35');
    await page.click('#addText');
    await page.fill('#words', '虎式 385');
    await page.press('#words', 'Enter');
    await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.6);
    assert(await page.isHidden('#fit'), 'an ordinary text is whole');
    await set(page, 'scale', '300');
    await set(page, 'rotation', '20');
    assert.match(await page.innerText('#status'), /切掉/);
    assert(await page.isVisible('#fit'));
    await page.click('#fit');
    assert.match(await page.innerText('#status'), /已完整显示/);
    assert(await page.isHidden('#fit'));
    assert.equal(await page.inputValue('#rotation'), '20');
    const width = Number(await page.inputValue('#scale'));
    assert(width > 120 && width <= 300, String(width));
    await page.click('#undo');
    assert.equal(await page.inputValue('#scale'), '300');
    assert(await page.isVisible('#fit'));
    // A clean inspection is limited to the configuration checked here.
    await page.click('#redo');
    await inspect(page);
    assert.match(await page.innerText('#riskReport'), /当前配置未检出导出冲突/);
    assert.doesNotMatch(await page.innerText('#riskReport'), /和预览一致/);
    await page.click('#inspect');
    // As in the report: larger and turned beside the edge of the hull.
    await page.click('#removeImage');
    await page.click('#addText');
    await page.press('#words', 'Enter');
    await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.6);
    await set(page, 'scale', '80');
    assert(await page.isHidden('#fit'), 'all of it shows at 80 cm');
    await set(page, 'scale', '140');
    await set(page, 'rotation', '30');
    assert(await page.isVisible('#fit'), 'cut at 140 cm');
    await page.click('#fit');
    assert.match(await page.innerText('#status'), /已完整显示/);
    await page.close();
    console.log('A cut text finds the nearest place where all of it shows');
  })(),
  // Long strokes over small parts: the review counts what one can see, in square centimetres.
  (async () => {
    const { page, box } = await open('ussr_t_35');
    await page.fill('#size', '18');
    for (const level of [0.46, 0.56, 0.64]) {
      await page.mouse.move(box.x + 20, box.y + box.height * level);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width - 20, box.y + box.height * level, { steps: 40 });
      await page.mouse.up();
    }
    await inspect(page);
    const report = await page.innerText('#riskReport');
    const areas = [...report.matchAll(/约 (\d+) cm²/g)].map(([, area]) => Number(area));
    assert(areas.reduce((sum, area) => sum + area, 0) < 500, report);
    assert(!/串色风险/.test(report), report);
    await page.close();
    console.log('The review of long strokes: ' + (areas.join(' + ') || 0) + ' cm² differ');
  })(),
  // Everything of the panel can be reached in small windows, the controls of a text without scrolling.
  (async () => {
    const { page, box } = await open('us_m1a2_sep2_abrams');
    await page.click('#addText');
    await page.fill('#words', '385');
    await page.press('#words', 'Enter');
    await page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.62);
    for (const [width, height] of [
      [1280, 720],
      [1024, 640],
      [900, 620],
      [780, 620],
      [420, 720],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(250);
      const found = await page.evaluate(() => {
        const panel = document.querySelector('.paint-panel'),
          edge = panel.getBoundingClientRect(),
          beside = [...panel.querySelectorAll('*')].filter((e) => {
            const { left, right, width } = e.getBoundingClientRect();
            return width && (right > edge.right + 1 || left < edge.left - 1);
          }).length;
        const marked = panel.classList.contains('paint-more'),
          last =
            document.querySelector('#removeImage').getBoundingClientRect().bottom - edge.bottom;
        panel.scrollTop = panel.scrollHeight;
        const end = [...panel.children].filter((e) => e.offsetHeight).at(-1),
          reached = end.getBoundingClientRect().bottom <= edge.bottom + 1;
        panel.scrollTop = 0;
        return { beside, marked, last, reached, wide: document.documentElement.scrollWidth };
      });
      assert.equal(found.beside, 0, width + ' ' + JSON.stringify(found));
      assert(found.wide <= width && found.reached && found.marked, width + JSON.stringify(found));
      if (width > 760) assert(found.last <= 0, width + ' ' + JSON.stringify(found));
      const fits = await page.evaluate(() => {
        const key = document.querySelector('#key'),
          status = document.querySelector('#status');
        const hidden = key.hidden,
          old = status.textContent;
        key.hidden = false;
        status.textContent =
          '已绘制 · 另一侧部分同步，部分位置没有对应漆面 · 没有上色：玻璃，共用贴图的短翼、零件（打开“同款部件一起涂”可以画）';
        const bar = status.parentElement;
        const ok = bar.scrollWidth <= bar.clientWidth && status.scrollWidth <= status.clientWidth;
        key.hidden = hidden;
        status.textContent = old;
        return ok;
      });
      assert(fits, 'long sync feedback fits beside the key or below it at ' + width);
    }
    await page.close();
    console.log('The panel fits small windows');
  })(),
]);
await browser.close();
assert.deepEqual(errors, []);
