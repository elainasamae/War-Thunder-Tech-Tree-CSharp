// Run against a full workshop page. Preserve the normal layout and the live
// assistant so a coordinate tap cannot silently be redirected or auto-scrolled.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
try {
  for (const mobile of [true, false]) {
    const p = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 },
      isMobile: mobile,
      hasTouch: mobile,
      locale: 'zh-CN',
    });
    p.setDefaultTimeout(45000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const click = (x, y) => (mobile ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    const tap = async (l) => (mobile ? l.tap() : l.click());
    await p.goto(url, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => /就绪/.test(document.querySelector('#status')?.textContent));
    const injected = await p.locator('script[src*="widget.js"]').count();
    if (injected) await p.locator('#wtwiki-chat').waitFor({ state: 'attached' });
    await tap(p.getByText('右侧', { exact: true }));
    await p.waitForTimeout(520);
    await tap(p.locator('#addText'));
    await p.fill('#words', '先锋38');
    await p.press('#words', 'Enter');
    const box = await p.locator('#stage canvas').boundingBox();
    await click(box.x + box.width * 0.36, box.y + box.height * 0.61);
    await p.waitForTimeout(650);
    assert.match(await p.innerText('#status'), /已放置/);
    const id = mobile ? '#bold' : '#preview',
      r = await p.locator(id).boundingBox();
    assert(await p.isChecked(id));
    await click(r.x + r.width / 2, r.y + r.height / 2);
    assert.equal(await p.isChecked(id), false, id);
    if (injected) {
      if (mobile) await tap(p.locator('.site-menu-button:visible'));
      await tap(p.getByText('AI 助手', { exact: true }).filter({ visible: true }).first());
      await p.locator('#wtwiki-chat[data-open] .panel').waitFor({ state: 'visible' });
      await tap(p.locator('#wtwiki-chat button.close'));
      await p.locator('#wtwiki-chat .panel').waitFor({ state: 'hidden' });
    }
    console.log(
      mobile ? 'phone' : 'desktop',
      id,
      'switched',
      injected ? 'assistant opened and closed' : 'no widget on preview',
    );
    if (mobile)
      for (const [width, height] of [
        [740, 360],
        [667, 375],
        [761, 375],
        [568, 320],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(420);
        const stage = await p.locator('#stage canvas').boundingBox();
        console.log(width, height, stage.height);
        assert(stage.height >= height * 0.5);
        assert(await p.locator('.paint-panel').evaluate((el) => el.scrollWidth <= el.clientWidth));
      }
    await tap(p.locator('#vehicle'));
    await p.fill('#fleet input', '挑战者 2');
    const cup = p.locator('#matches [value="uk_challenger_ii_yt_cup_2019"]'),
      standard = p.locator('#matches [value="uk_challenger_ii"]');
    // The result cards use content-visibility:auto. Wait for the names to
    // actually be laid out after the filter has replaced the previous list.
    await cup.locator('b').waitFor({ state: 'visible' });
    await standard.locator('b').waitFor({ state: 'visible' });
    assert.match(await cup.innerText(), /2019/);
    assert.match(await standard.innerText(), /标准版/);
    assert((await p.locator('#matches').boundingBox()).height >= 116);
    const icon = cup.locator('img').first();
    assert.equal(
      await icon.getAttribute('src'),
      await standard.locator('img').first().getAttribute('src'),
    );
    if (injected)
      await p.waitForFunction(() => {
        const img = document.querySelector('#matches [value="uk_challenger_ii_yt_cup_2019"] img');
        return img.naturalWidth > 0 && img.src.includes('/uk_challenger_ii.png');
      });
    console.log('Challenger', await icon.getAttribute('src'));
    if (mobile) {
      await tap(cup);
      await p.waitForURL(/vehicle=uk_challenger_ii_yt_cup_2019/);
      await p.waitForFunction(() => /就绪/.test(document.querySelector('#status')?.textContent));
      assert.match(await p.title(), /2019/);
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
