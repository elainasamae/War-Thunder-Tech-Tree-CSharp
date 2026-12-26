// Run alongside npm run preview:paint.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { fixStage, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
try {
  for (const [id, x, y, stock, kit, refit] of [
    [
      'ussr_t_80bvm',
      422,
      512,
      't_80bvm_armor',
      't_80bvm_armor_mod',
      't_80bvm_protection_improvement',
    ],
    ['us_m1a2_sep2_abrams', 330, 482, 'm1a2_sep', 'm1a2_sep2', 'abrams_protection_improvement'],
  ]) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url + '?vehicle=' + id);
    await page.waitForFunction(() => !document.querySelector('#addText').disabled);
    await fixStage(page);
    await page.getByText('右侧', { exact: true }).click();
    const tank = id === 'ussr_t_80bvm';
    const side = `[data-refit=${refit}] input`,
      mine = '[data-refit=mine_protection_improvement] input';
    assert.equal(await page.locator(mine).count(), tank ? 0 : 1);
    if (!tank) await page.uncheck(mine);
    await page.uncheck(side);
    // Into the parts' own textures, which this test reads.
    await page.check('#linked');
    await page.click('#addText');
    await page.fill('#words', '38');
    await page.press('#words', 'Enter');
    await page.fill('#scale', '24');
    await page.mouse.click(x, y);
    assert.equal(await page.getAttribute('#zone', 'title'), stock + '_c');
    await page.check(side);
    assert.match(await page.innerText('#warnings'), tank ? /替换/ : /遮挡/);
    await tool(page, 0);
    // Paint a repeating symbol on a shared armor tile.
    await page.mouse.click(x, y);
    assert.equal(await page.getAttribute('#zone', 'title'), kit + '_c');
    async function files() {
      const pending = page.waitForEvent('download');
      await page.click('#save');
      const zip = unzipSync(await readFile(await (await pending).path()));
      const result = {};
      // The painting beside the skin also tells which modifications were fitted (paint-project.browser.mjs).
      for (const [name, data] of Object.entries(zip))
        if (data.length && !name.endsWith('.wtpaint')) result[name.split('/').pop()] = data;
      return result;
    }
    const installed = await files();
    assert.deepEqual(
      Object.keys(installed).sort(),
      [stock + '.tga', kit + '.tga', id + '.blk'].sort(),
    );
    if (!tank) await page.check(mine);
    await page.uncheck(side);
    const bare = await files();
    for (const [name, data] of Object.entries(installed))
      assert(Buffer.from(data).equals(bare[name]));
    assert.deepEqual(errors, []);
    await page.close();
    console.log(id, 'passed');
  }
} finally {
  await browser.close();
}
