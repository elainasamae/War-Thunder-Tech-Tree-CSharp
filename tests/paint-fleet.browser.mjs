import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { fixStage, viewport } from './paint-stage.mjs';
const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
try {
  const p = await browser.newPage({ viewport });
  const errors = [];
  // Leaving with a painted vehicle asks first.
  p.on('dialog', (d) => d.accept());
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && !m.location().url.includes('/slots/'))
      errors.push(m.text().slice(0, 180));
  });
  await p.goto(url);
  await p.click('#vehicle');
  const found = () => p.innerText('#fleet output');
  assert.equal(await found(), '1287 辆');
  // Only what is in sight is built, the rest while scrolling.
  assert((await p.locator('#matches button').count()) < 200);
  await p.click('#nations [value=cn]');
  assert.equal(await found(), '105 辆');
  // Rank and kind narrow it further; a row says its rank.
  await p.click('#ranks [value="8"]');
  const eighth = parseInt(await found());
  assert(eighth > 2 && eighth < 60, await found());
  for (const text of await p.locator('#matches small').allInnerTexts())
    assert.equal(text, '中国 · VIII 级');
  await p.click('#kinds [value=heli]');
  assert.equal(await found(), '113 架');
  // Helicopters begin with rank V.
  assert.equal(await p.isVisible('#ranks [value="4"]'), false);
  await p.click('#kinds [value=air]');
  assert.match(await found(), /^13\d\d 架$/);
  await p.click('#nations [value=jp]');
  await p.click('#ranks [value="1"]');
  assert(parseInt(await found()) > 10);
  // Scrolled down, more follow.
  await p.click('#nations [value=""]');
  await p.locator('#matches').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await p.waitForFunction(() => document.querySelectorAll('#matches button').length > 120);
  // A name is found wherever it belongs.
  await p.fill('#fleet input', 'ZTZ-99A');
  await p.click('#matches [value="cn_ztz_99a"]');
  for (const id of [
    'cn_ztz_99a',
    'germ_pzkpfw_vi_ausf_h1_tiger',
    'us_m2a4',
    'uk_centurion_mk_1',
    'jp_type_10',
    'it_c1_ariete_pso',
    'fr_leclerc_s1',
    'il_merkava_mk_2d',
    'sw_leopard_2a6nl',
    'ussr_t_90a',
  ].slice(0, Number(process.env.PAINT_LIMIT || 10))) {
    if (id !== 'cn_ztz_99a') await p.goto(url + (url.includes('?') ? '&' : '?') + 'vehicle=' + id);
    await p.waitForFunction(
      () => /就绪|失败/.test(document.querySelector('#status')?.textContent ?? ''),
      null,
      { timeout: 60000 },
    );
    assert.match(await p.innerText('#status'), /就绪/);
    assert((await p.getAttribute('#live', 'href')).endsWith('=' + id));
    await fixStage(p);
    await p.getByText('右侧', { exact: true }).click();
    await p.waitForTimeout(500);
    await p.check('#linked');
    for (const y of [435, 395, 470, 355, 315, 505, 385, 345, 290, 250, 225]) {
      await p.mouse.click(345, y);
      if (await p.isEnabled('#save')) break;
    }
    assert(await p.isEnabled('#save'), id);
    const dl = p.waitForEvent('download');
    await p.click('#save');
    const zip = unzipSync(await readFile(await (await dl).path()));
    assert(zip['WTWIKI_' + id + '/' + id + '.blk']);
    assert(Object.keys(zip).some((k) => k.endsWith('.tga')));
    console.log(id, Object.keys(zip).at(1));
    assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
}
