import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

await mkdir('artifacts', { recursive: true });
const origin = process.env.PREVIEW_URL || 'http://127.0.0.1:5173';
const catalogCount = (await Promise.all(['air-to-air','air-to-ground','surface-to-air'].map(async type =>
  JSON.parse(await readFile(`Data/${type}-ballistics.json`, 'utf8')).missiles.length))).reduce((a,b) => a+b, 0);
const englishNames = () => localStorage.setItem('wt-settings', JSON.stringify({chinese:false}));
const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const errors = [],
  checks = [];
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.addInitScript(englishNames);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(`${origin}/missiles/?type=agm`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '移除 AGM-65D', exact: true }).waitFor();
  assert.equal(
    await page.getByRole('spinbutton', { name: '目标高度', exact: true }).inputValue(),
    '0',
  );
  assert.equal(await page.getByRole('button', { name: '计算弹道', exact: true }).count(), 1);
  checks.push('direct air-to-ground links start with matching applied launch conditions');
  await page.goto(`${origin}/missiles/`, { waitUntil: 'domcontentloaded' });
  const selected = page.getByRole('region', { name: '已选导弹', exact: true });
  const catalog = page.locator('.missile-list');
  await selected.getByRole('button', { name: '移除 AIM-120A', exact: true }).waitFor();
  assert.equal(await selected.locator('.selected-missile').count(), 2);
  const aimOption = catalog
    .locator('button')
    .filter({ has: page.getByText('AIM-120A', { exact: true }) });
  assert.equal(await aimOption.isDisabled(), true);
  const tooltip = page.getByRole('tooltip');
  // Move the real pointer to the marker's screen position. Overlapping SVG circles
  // are resolved by proximity, even when another circle occupies the same hit area.
  const hoverMarker = async (marker) => {
    await marker.scrollIntoViewIfNeeded();
    const rect = await marker.boundingBox();
    assert.ok(rect);
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  };
  const inViewport = async () => {
    const rect = await tooltip.boundingBox();
    const viewport = page.viewportSize();
    assert.ok(rect && rect.x >= 0 && rect.y >= 0);
    assert.ok(rect.x + rect.width <= viewport.width && rect.y + rect.height <= viewport.height);
  };
  const metric = (label) =>
    tooltip
      .locator('dl > div')
      .filter({ has: page.getByText(label, { exact: true }) })
      .locator('dd');
  const replayTime = page.getByRole('slider', { name: '回放时间' });
  await replayTime.press('Home');
  for (let i = 0; i < 30; i++) await replayTime.press('ArrowRight');
  const aimMarker = page.getByRole('button', { name: '查看 AIM-120A 当前参数', exact: true });
  for (const view of ['侧视弹道', '俯视弹道', '空间投影', '速度曲线']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    await hoverMarker(aimMarker);
    await tooltip.waitFor({ state: 'visible' });
    assert.equal(await tooltip.locator('strong').innerText(), 'AIM-120A');
    assert.equal(await tooltip.locator('time').innerText(), '3 s');
    assert.equal(await metric('锁定模式（参数）').innerText(), '主动雷达');
    assert.match(await metric('攻角').innerText(), /^-?\d+(\.\d+)?°$/);
    assert.ok(Math.abs(parseFloat(await metric('攻角').innerText())) > 0.1);
    const bodyPitch = parseFloat(await metric('弹体俯仰').innerText());
    const flightPitch = parseFloat(await metric('弹道倾角').innerText());
    assert.ok(
      Math.abs(parseFloat(await metric('攻角').innerText()) - (bodyPitch - flightPitch)) < 0.2,
    );
    assert.equal(
      await metric('速度').innerText(),
      await page.locator('.telemetry tbody tr').first().locator('td').first().innerText(),
    );
    await inViewport();
    await page.mouse.move(0, 0);
    await tooltip.waitFor({ state: 'hidden' });
  }
  await page.getByRole('button', { name: '侧视弹道', exact: true }).click();
  const rMarker = page.getByRole('button', { name: '查看 R-27ER 当前参数', exact: true });
  await hoverMarker(rMarker);
  await tooltip.waitFor({ state: 'visible' });
  assert.equal(await metric('锁定模式（参数）').innerText(), '半主动雷达');
  await aimMarker.focus();
  assert.equal(await tooltip.locator('strong').innerText(), 'AIM-120A');
  await aimMarker.press('Escape');
  await tooltip.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: '播放弹道', exact: true }).click();
  await aimMarker.focus();
  const oldTime = await tooltip.locator('time').innerText();
  const oldAoA = await metric('攻角').innerText();
  await page.waitForFunction(
    (old) => document.querySelector('[role="tooltip"] time')?.textContent !== old,
    oldTime,
  );
  await page.waitForFunction(
    (old) =>
      [...document.querySelectorAll('[role="tooltip"] dl > div')]
        .find((row) => row.querySelector('dt')?.textContent === '攻角')
        ?.querySelector('dd')?.textContent !== old,
    oldAoA,
  );
  await page.getByRole('button', { name: '暂停回放', exact: true }).click();
  await hoverMarker(aimMarker);
  await tooltip.waitFor({ state: 'visible' });
  await page.screenshot({ path: 'artifacts/missile-telemetry-desktop.png' });
  await page.mouse.move(0, 0);
  checks.push(
    '2D hover shows simulated AoA, body pitch and sideslip in all four views and follows playback; radar modes, keyboard focus and Escape work',
  );
  await page.getByRole('textbox', { name: '搜索导弹' }).fill('no-such-missile');
  assert.equal(await selected.locator('.selected-missile').count(), 2);
  await selected.getByRole('button', { name: '移除 AIM-120A', exact: true }).click();
  assert.equal(await selected.locator('.selected-missile').count(), 1);
  await page.getByRole('textbox', { name: '搜索导弹' }).fill('');
  await aimOption.click();
  assert.equal(await selected.locator('.selected-missile').count(), 2);
  assert.equal(await aimOption.isDisabled(), true);
  await catalog.locator('button:not(:disabled)').first().click();
  await catalog.locator('button:not(:disabled)').first().click();
  assert.equal(await selected.locator('.selected-missile').count(), 4);
  assert.equal(await catalog.locator('button:not(:disabled)').count(), 0);
  await selected.locator('button').first().click();
  assert.equal(await selected.locator('.selected-missile').count(), 3);
  assert.ok((await catalog.locator('button:not(:disabled)').count()) > 0);
  await page.getByRole('combobox', { name: '制导类型' }).selectOption('红外');
  assert.equal(await selected.locator('.selected-missile').count(), 3);
  checks.push(
    'selected missiles remain independently visible through search and filters; the catalog only adds and the four-missile limit holds',
  );
  while (await selected.locator('button').count()) await selected.locator('button').first().click();
  assert.match(await selected.innerText(), /还未选择/);
  await page.getByRole('button', { name: '空对地导弹', exact: true }).click();
  await selected.getByRole('button', { name: '移除 AGM-65D', exact: true }).waitFor();
  await page.getByRole('textbox', { name: '搜索导弹' }).fill('not-found');
  await selected.getByRole('button', { name: '移除 AGM-65D', exact: true }).click();
  assert.equal(await selected.locator('.selected-missile').count(), 1);
  await page.getByRole('textbox', { name: '搜索导弹' }).fill('');
  await page.screenshot({ path: 'artifacts/missile-selection.png' });
  checks.push('empty selection and air-to-ground independent removal work');
  await page.goto(`${origin}/missiles/3d/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#missile option', { state: 'attached' });
  await page.waitForSelector('canvas');
  await page.waitForFunction(
    () => !document.querySelector('.result')?.textContent.includes('等待'),
  );
  const values = (id) =>
    Promise.all(
      ['X', 'Y', 'Z'].map((axis) => page.locator(`#${id}-${axis}`).inputValue().then(Number)),
    );
  const dist = async () => {
    const a = await values('launcher'),
      b = await values('target');
    return Math.hypot(...a.map((v, i) => v - b[i]));
  };
  const dragX = async (id, delta = 100) => {
    await page.getByRole('button', { name: '正视', exact: true }).click();
    await page.waitForTimeout(250);
    const label = await page.locator(`.scene-label.${id}`).boundingBox();
    const canvas = await page.locator('canvas').boundingBox();
    const origin = { x: label.x + label.width / 2, y: label.y + label.height + 22 };
    const start = origin.x + canvas.height * 0.105;
    await page.mouse.move(start, origin.y);
    await page.mouse.down();
    await page.mouse.move(start + delta, origin.y, { steps: 18 });
    await page.mouse.up();
    await page.waitForTimeout(150);
  };
  const reset = async () => {
    await page.getByRole('button', { name: '重置场景' }).click();
    await page.waitForTimeout(200);
  };

  assert.equal(await page.locator('#missile option').count(), catalogCount);
  await page.getByRole('searchbox', { name: '搜索三维导弹型号' }).fill('Kh-29T');
  assert.equal(await page.locator('#missile').inputValue(), 'us_aim_120a');
  await page.locator('#missile').selectOption('su_kh_29t');
  assert.equal(await page.locator('#missile').inputValue(), 'su_kh_29t');
  await reset();
  await page.screenshot({ path: 'artifacts/missiles3d-desktop.png' });
  checks.push(`WebGL canvas and all ${catalogCount} catalog missiles load without browser errors`);
  const sceneTime = page.getByRole('slider', { name: '弹道时间' });
  await sceneTime.press('Home');
  for (let i = 0; i < 60; i++) await sceneTime.press('ArrowRight');
  const projectile = page.locator('.scene-missile-hotspot');
  await projectile.hover();
  await tooltip.waitFor({ state: 'visible' });
  assert.equal(await tooltip.locator('strong').innerText(), 'AIM-120A');
  assert.equal(await tooltip.locator('time').innerText(), '3 s');
  assert.match(await metric('攻角').innerText(), /^-?\d+(\.\d+)?°$/);
  assert.ok(Math.abs(parseFloat(await metric('攻角').innerText())) > 0.1);
  await inViewport();
  await page.screenshot({ path: 'artifacts/missile-telemetry-3d.png' });
  await page.mouse.move(0, 0);
  await tooltip.waitFor({ state: 'hidden' });
  await projectile.focus();
  await projectile.press('Escape');
  await tooltip.waitFor({ state: 'hidden' });
  await reset();
  checks.push(
    '3D projectile hover and keyboard access show current simulated AoA without interfering with point dragging',
  );

  await page.locator('#drag-mode').selectOption('X');
  const before = await values('launcher');
  await dragX('launcher');
  const after = await values('launcher');
  assert.ok(Math.abs(after[0] - before[0]) > 100, 'real X-arrow dragging must move X');
  assert.equal(after[1], before[1]);
  assert.equal(after[2], before[2]);
  checks.push('real mouse dragging in X-only mode changes only X');

  await reset();
  await page.getByRole('button', { name: '固定 发射点 Y 坐标', exact: true }).click();
  assert.equal(await page.locator('#launcher-Y').isDisabled(), true);
  await page.getByTestId('distance-lock').check();
  const locked = await dist();
  await dragX('launcher', 80);
  const moved = await values('launcher');
  assert.ok(
    Math.abs(moved[0]) > 10 || Math.abs(moved[2]) > 10,
    'distance-constrained dragging must still move the point',
  );
  assert.equal(moved[1], 5000);
  assert.ok(Math.abs((await dist()) - locked) < 0.2);
  checks.push('real dragging preserves frozen Y and the 3D distance simultaneously');

  await page.locator('.point-card.target .point-heading').click();
  await page.locator('#target-X').fill('11000');
  await page.locator('#target-X').press('Enter');
  await page.waitForFunction(() => document.querySelector('#target-X').value === '11000');
  assert.ok(Math.abs((await dist()) - locked) < 0.2);
  checks.push('editing the other point also preserves the locked pair distance');
  for (const axis of ['X', 'Y', 'Z'])
    await page.getByRole('button', { name: `固定 目标点 ${axis} 坐标`, exact: true }).click();
  const frozen = await values('target');
  await page.getByRole('spinbutton', { name: '锁定距离', exact: true }).fill('3000');
  await page.getByRole('button', { name: '应用', exact: true }).click();
  assert.match(await page.locator('.message-area').innerText(), /距离太短|所有坐标/);
  assert.deepEqual(await values('target'), frozen);
  assert.ok(Math.abs((await dist()) - locked) < 0.2);
  checks.push('infeasible constraints show feedback and preserve both positions');

  await reset();
  await page.locator('#missile').selectOption('us_agm_65d');
  await page.getByRole('button', { name: /将目标点放至地面/ }).click();
  await page.waitForFunction(() => document.querySelector('#target-Y').value === '0');
  assert.equal((await values('target'))[1], 0);
  assert.equal(await page.locator('.scene-error').count(), 0);
  await page.getByRole('button', { name: '播放弹道', exact: true }).click();
  await page.waitForTimeout(500);
  assert.ok(Number(await page.getByRole('slider', { name: '弹道时间' }).inputValue()) > 0);
  await page.getByRole('button', { name: '暂停弹道', exact: true }).click();
  await page.getByRole('button', { name: '回到发射时刻', exact: true }).click();
  assert.equal(Number(await page.getByRole('slider', { name: '弹道时间' }).inputValue()), 0);
  checks.push('air-to-ground placement, playback, pause and rewind work');

  await reset();
  for (const view of ['俯视', '正视', '侧视', '透视'])
    await page.getByRole('button', { name: view, exact: true }).click();
  for (const width of [2000, 1440, 768, 360]) {
    await page.setViewportSize({ width, height: width === 360 ? 800 : 960 });
    await page.waitForTimeout(200);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
      `horizontal overflow at ${width}px`,
    );
    const rect = await page.locator('canvas').boundingBox();
    assert.ok(rect.width > 0 && rect.height > 300);
  }
  await page.screenshot({ path: 'artifacts/missiles3d-mobile.png', fullPage: true });
  checks.push('all four views and responsive layouts at 360, 768, 1440 and 2000 pixels work');
  await page.goto(`${origin}/missiles/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '移除 AIM-120A', exact: true }).waitFor();
  await aimMarker.focus();
  await tooltip.waitFor({ state: 'visible' });
  await inViewport();
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    true,
  );
  await page.screenshot({ path: 'artifacts/missile-telemetry-mobile.png' });
  const mobile = await browser.newPage({
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  mobile.on('pageerror', (error) => errors.push(error.message));
  await mobile.addInitScript(englishNames);
  await mobile.goto(`${origin}/missiles/?type=agm`, { waitUntil: 'domcontentloaded' });
  await mobile.getByRole('button', { name: '移除 AGM-65D', exact: true }).click();
  await mobile.getByRole('button', { name: '查看 Kh-29T 当前参数', exact: true }).tap();
  await mobile.getByRole('tooltip').waitFor({ state: 'visible' });
  assert.equal(await mobile.getByRole('tooltip').locator('strong').innerText(), 'Kh-29T');
  const mobileCard = await mobile.getByRole('tooltip').boundingBox();
  assert.ok(mobileCard.x >= 0 && mobileCard.x + mobileCard.width <= 360);
  assert.ok(mobileCard.y >= 0 && mobileCard.y + mobileCard.height <= 800);
  await mobile.close();
  checks.push(
    'narrow-screen tooltip stays inside the viewport and touching an air-to-ground marker opens its card',
  );
  assert.deepEqual(errors, []);
  await writeFile(
    'artifacts/missile-pages-results.json',
    JSON.stringify({ checks, errors }, null, 2),
  );
  console.log(JSON.stringify({ checks, errors }, null, 2));
} finally {
  await browser.close();
}
