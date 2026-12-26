// Normal click / touch regression checks for the production UI. QA_STAGE is optional.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
const base = process.env.QA_URL || 'https://wtwikiapp.com/';
const stage = process.env.QA_STAGE;
const folder = process.env.QA_OUTPUT || 'artifacts/pages-qa';
const run = process.argv[2] || 'all';
if (run === 'all') {
  const { execFileSync } = await import('node:child_process');
  for (const scenario of ['desktop', 'phone', 'landscape', 'history', 'views']) {
    execFileSync(process.execPath, [process.argv[1], scenario], { stdio: 'inherit' });
  }
  process.exit(0);
}
const mobile = run !== 'desktop';
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({
  args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
const ctx = await browser.newContext({
  locale: 'zh-CN',
  viewport: { width: 1366, height: 768 },
  ...(mobile
    ? {
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',
      }
    : {}),
});
if (stage) {
  const files = JSON.parse(readFileSync(stage + '/manifest.json', 'utf8'));
  const map = new Map(
    Object.entries(files).flatMap(([name, { next }]) => [
      [name, next],
      [next, next],
    ]),
  );
  await ctx.route('**/assets/*', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const next = map.get(path.split('/').pop());
    if (!next) return route.continue();
    return route.fulfill({ path: stage + '/stage/assets/' + next });
  });
}
const p = await ctx.newPage(),
  errors = [];
p.setDefaultTimeout(12000);
p.on('pageerror', (e) => {
  console.log('PAGEERROR', e.message);
  errors.push(e.message);
});
const size = (width, height) => p.setViewportSize({ width, height });
const by = (s) => p.locator(s),
  wait = (ms) => p.waitForTimeout(ms);
const button = (name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first();
const click = (l) => (mobile ? l.tap() : l.click());
const shot = async (tag) =>
  p.screenshot({ path: folder + '/' + run + '-' + tag + '.png', scale: 'css' });
const go = async (path, widget = false) => {
  await p.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded', timeout: 35000 });
  if (widget) await by('#wtwiki-chat .fab').waitFor({ state: 'attached' });
  await wait(920);
};
const hit = async (l, tag, checkOnly = false) => {
  await l.waitFor();
  await wait(420);
  const [x, y, ok, blocker] = await l.evaluate((el) => {
    const r = el.getBoundingClientRect(),
      x = r.x + r.width / 2,
      y = r.y + r.height / 2,
      top = document.elementFromPoint(x, y);
    return [x, y, el.contains(top), top?.id || top?.className || top?.tagName];
  });
  console.log(
    tag,
    Math.round(x),
    Math.round(y),
    ok,
    blocker,
    'yield',
    (await by('#wtwiki-chat').getAttribute('data-yield')) !== null,
  );
  if (tag !== 'uid') await shot(tag);
  assert.ok(ok, tag + ' covered by ' + blocker);
  if (checkOnly) return;
  if (mobile) await p.touchscreen.tap(x, y);
  else await p.mouse.click(x, y);
  await wait(410);
  assert.equal(await by('#wtwiki-chat .panel').isVisible(), false);
};
const chat = async () => {
  if (mobile) await click(by('header .site-menu-button:visible').first());
  await click(
    by(mobile ? '.site-assistant-link:visible' : '.site-assistant-button:visible').first(),
  );
  await by('#wtwiki-chat .panel:visible').waitFor();
  await click(by('#wtwiki-chat .close'));
  await by('#wtwiki-chat .panel').waitFor({ state: 'hidden' });
  console.log('assistant open/close ok');
};
const dialog = by('dialog[open]').first(),
  search = p.getByRole('textbox', { name: '搜索载具', exact: true });
const openSearch = async () => {
  await click(button('搜索载具'));
  await search.fill('2S38');
  await wait(520);
};
const found = p.getByText('2S38', { exact: true }).filter({ visible: true }).first();
const back = async () => {
  await p.goBack({ waitUntil: 'domcontentloaded' });
  await wait(550);
};
const reload = async () => {
  await p.reload({ waitUntil: 'domcontentloaded' });
  await wait(900);
};
const market = async () => {
  await go('/market/');
  const rows = by('.market-name'),
    query = p.getByPlaceholder('搜索商品…'),
    fav = button('自选 ★');
  await rows.first().waitFor();
  await query.fill('T-72');
  await wait(400);
  await click(button('加入自选'));
  await click(fav);
  await wait(350);
  const title = await rows.first().innerText();
  for (const refresh of [false, true]) {
    await click(rows.first());
    await p.waitForURL(/item=/);
    await wait(510);
    if (refresh) {
      await reload();
      await rows.first().waitFor();
    }
    await back();
    await rows.first().waitFor();
    assert.equal(await query.inputValue(), 'T-72');
    assert.equal(await fav.getAttribute('aria-pressed'), 'true');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().innerText(), title);
    console.log('market', refresh ? 'reload-back' : 'back', 'ok');
  }
  await shot('watch');
  const fresh = await ctx.newPage();
  try {
    await fresh.goto(new URL('/market/', base).href, { waitUntil: 'domcontentloaded' });
    await fresh.locator('.market-name').first().waitFor();
    assert.equal(await fresh.getByPlaceholder('搜索商品…').inputValue(), '');
    assert.equal(
      await fresh.getByRole('button', { name: '自选 ★', exact: true }).getAttribute('aria-pressed'),
      'false',
    );
  } finally {
    await fresh.close();
  }
  console.log('fresh tab independent');
};
async function desktop() {
  await size(1366, 768);
  await go('/tree/', true);
  await hit(button(/选择 .*LVT\(A\)-4\/ZiS-2/), 'tree');
  await chat();
  await go('/gamedata/', true);
  await hit(button('查看 3BK4 的拆包数据'), 'round');
  await p.waitForURL(/id=/);
  await go('/gamedata/', true);
  await button('下一页').waitFor();
  await p.mouse.move(680, 525);
  await p.mouse.wheel(0, 12000);
  await wait(580);
  await hit(button('下一页'), 'next');
  await p.waitForURL(/page=2/);
  await market();
}
async function phone() {
  await size(390, 844);
  await go('/tree/', true);
  await hit(button(/查看 M3 中型坦克 详情/), 'M3');
  await dialog.waitFor();
  await back();
  await dialog.waitFor({ state: 'hidden' });
  await chat();
  await size(360, 740);
  await go('/blacklist/', true);
  await hit(by('[aria-label*="官方查询"]').nth(1), 'uid', true);
  await go('/gamedata/', true);
  await hit(button('查看 3BK2 的拆包数据'), 'round');
  await p.waitForURL(/id=/);
  await size(667, 375);
  await go('/market/', true);
  await hit(button('红涨绿跌'), 'color');
  await go('/', true);
  await hit(by('[aria-label="美国 · 近海舰队"],[title="美国 · 近海舰队"]').first(), 'fleet');
  await p.waitForURL(/type=boat/);
}

async function landscape() {
  await size(667, 375);
  await go('/tree/', true);
  await openSearch();
  await hit(button('清空搜索'), 'clear');
  assert.equal(await search.inputValue(), '');
  await search.fill('2S38');
  await found.waitFor();
  for (const [w, h] of [
    [667, 375],
    [640, 360],
    [568, 320],
    [740, 360],
    [844, 390],
    [390, 844],
    [568, 320],
  ]) {
    await size(w, h);
    await wait(380);
    const inside = await found.evaluate((el) => {
      const b = el.getBoundingClientRect(),
        v = el.closest('.tree-viewport').getBoundingClientRect();
      return [b.top >= v.top && b.bottom <= v.bottom, Math.round(v.height)];
    });
    console.log('visible', w, h, inside);
    await shot('search-' + w);
    assert.ok(inside[0]);
  }
  await hit(found, 'compact-result');
  await dialog.waitFor();
  await back();
  await dialog.waitFor({ state: 'hidden' });
  await by('.plan-bar:visible').waitFor();
}
async function history() {
  await size(390, 844);
  await go('/feedback/');
  await click(by('.site-menu-button:visible').first());
  await click(by('header a[href="/tree/"]:visible').first());
  await openSearch();
  await click(found);
  await dialog.waitFor();
  await p.waitForURL(/vehicle=ussr_2s38/);
  await back();
  assert.equal(new URL(p.url()).pathname, '/tree/');
  assert.ok(!p.url().includes('vehicle=') && p.url().includes('country=ussr'));
  await dialog.waitFor({ state: 'hidden' });
  await p.goForward();
  await dialog.waitFor();
  await reload();
  await dialog.waitFor();
  await click(dialog.locator('button:visible').first());
  await wait(480);
  assert.equal(new URL(p.url()).pathname, '/tree/');
  assert.ok(!p.url().includes('vehicle='));
  await back();
  assert.equal(new URL(p.url()).pathname, '/feedback/');
  console.log('tree back / forward / refresh / close / back ok');
  await go('/tree/?country=ussr&type=ground&vehicle=ussr_2s38');
  await dialog.waitFor();
  await p.keyboard.press('Escape');
  await wait(500);
  assert.ok(p.url().includes('/tree/') && !p.url().includes('vehicle='));
  console.log('tree direct link + Escape ok');
  await market();
}
async function views() {
  await size(390, 844);
  await go('/models/?t=ussr_2s38&tNation=all');
  const modes = by('.inspection-modes button');
  for (const [i, mode] of [
    [1, 'armor'],
    [2, 'interior'],
    [0, null],
  ]) {
    await click(modes.nth(i));
    await wait(600);
    assert.equal(new URL(p.url()).searchParams.get('groundView'), mode);
    await reload();
    await modes.first().waitFor();
    await by('canvas:visible').first().waitFor();
    assert.equal(await modes.nth(i).getAttribute('aria-pressed'), 'true');
    assert.equal(
      await p.getByRole('combobox', { name: '目标车辆', exact: true }).inputValue(),
      '2S38',
    );
    await shot(mode || 'exterior');
    console.log('reload', i, p.url());
  }
  await go('/en/models/?t=ussr_2s38&groundView=interior');
  await modes.nth(2).waitFor();
  await by('canvas:visible').first().waitFor();
  assert.equal(await modes.nth(2).getAttribute('aria-pressed'), 'true');
  console.log('en models ok');
}
try {
  const tests = { desktop, phone, history, landscape, views };
  await tests[run]();
  assert.deepEqual(errors, []);
  console.log('PASS', run);
} catch (e) {
  console.log('FAIL', p.url(), e.message.slice(0, 750), e.stack?.split('\n').slice(-3));
  await shot('failed').catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
