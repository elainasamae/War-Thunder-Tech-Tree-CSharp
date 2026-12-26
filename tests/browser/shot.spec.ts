import { readFileSync } from 'node:fs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { expect, test, type Page } from '@playwright/test';

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

// WebGL compositing can shift channels by one on otherwise identical frames.
async function changedPixels(before: Buffer, after: Buffer) {
  const [a, b] = await Promise.all([loadImage(before), loadImage(after)]);
  expect([a.width, a.height]).toEqual([b.width, b.height]);
  const ctx = createCanvas(a.width, a.height).getContext('2d');
  const pixels = (image: typeof a) => {
    ctx.drawImage(image, 0, 0);
    return ctx.getImageData(0, 0, a.width, a.height).data;
  };
  const left = pixels(a), right = pixels(b);
  let changed = 0;
  for (let i = 0; i < left.length; i += 4) {
    if (Math.abs(left[i] - right[i]) > 2 || Math.abs(left[i+1] - right[i+1]) > 2 || Math.abs(left[i+2] - right[i+2]) > 2) changed++;
  }
  return changed;
}

// The published shot data may name a newer datamine snapshot than the local one: vehicle files keep their
// names across snapshots, so they are served from the local snapshot.
const localSnapshot: string = JSON.parse(readFileSync('Data/datamine/vehicles/index.json', 'utf8')).commit;
async function localVehicleFiles(page: Page) {
  await page.route(/\/datamine\/vehicles\/[0-9a-f]{40}\/[0-9a-f]+\.json$/, (route) => {
    const url = new URL(route.request().url());
    const local = url.pathname.replace(/\/datamine\/vehicles\/[0-9a-f]{40}\//, `/datamine/vehicles/${localSnapshot}/`);
    return local === url.pathname ? route.continue() : route.continue({ url: url.origin + local });
  });
}

test('changing attacker or target clears the previous exterior shot', async ({ page }) => {
  // These switches cross national trees. The picker defaults to one nation.
  await page.goto('/models/?t=us_m60_120s&aNation=all&tNation=all');
  const canvas = page.locator('wt-vehicle-exterior[data-ready="true"] > canvas');
  const shot = page.locator('.exterior-shot-result');
  for (const [label, id] of [['攻击车辆', 'us_m1a2_abrams'], ['目标车辆', 'germ_leopard_2a6']]) {
    await expect(canvas).toBeVisible({ timeout: 30000 });
    await canvas.click({ position: { x: 5, y: 5 } });
    await expect(shot).toContainText('第 1 发');
    const picker = page.getByRole('combobox', { name: label });
    await picker.fill(id);
    await picker.press('Enter');
    await expect(shot).toHaveCount(0);
    await expect(page.locator('.exterior-tracer, .exterior-flash')).toHaveCount(0);
  }
});

test('classic tracks play on the clicked model, stay when it rotates, replay and clear', async ({ page }) => {
  await localVehicleFiles(page);
  await page.goto('/models/?t=sw_leopard_2a6nl');
  const exterior = page.locator('wt-vehicle-exterior[data-ready="true"]');
  const canvas = exterior.locator('canvas');
  const replay = page.getByRole('button', { name: '重播', exact: true });
  const clear = page.getByRole('button', { name: '清除', exact: true });
  await expect(canvas).toBeVisible({ timeout: 45000 });
  const original = await canvas.elementHandle();
  await page.getByRole('button', { name: '侧面', exact: true }).click();
  const b = (await canvas.boundingBox())!;
  const position = { x: b.width * .52, y: b.height * .53 };
  await canvas.click({ position });
  await expect(exterior).toHaveAttribute('data-effect', 'done');
  await expect(page.getByRole('list', { name: '命中轨迹' })).toContainText('弹道');
  await expect(page.getByRole('button', { name: '透视', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('list', { name: '乘员情况' }).getByRole('listitem')).toHaveCount(4);
  await expect(page.locator('wt-hit-playback, .shot-scene[data-hit-inspection]')).toHaveCount(0);
  expect(await canvas.evaluate((node, ref) => node === ref, original)).toBe(true);
  const final = await canvas.screenshot();
  const now = Date.now();
  await page.clock.install({ time: new Date(now) });
  await page.clock.pauseAt(new Date(now + 1000));
  await replay.click();
  await expect(exterior).toHaveAttribute('data-effect', 'playing');
  // Verify the canvas keeps changing after contact, even if the status panel is updating.
  await page.clock.fastForward(650);
  const contact = await canvas.screenshot();
  await page.clock.fastForward(310);
  const continuation = await canvas.screenshot();
  expect(await changedPixels(contact, continuation)).toBeGreaterThan(50);
  expect(await changedPixels(continuation, final)).toBeGreaterThan(50);
  await page.clock.fastForward(700);
  await page.clock.resume();
  await expect(exterior).toHaveAttribute('data-effect', 'done');
  expect(await changedPixels(final, await canvas.screenshot())).toBe(0);
  await page.getByRole('button', { name: '正面', exact: true }).click();
  await expect.poll(async () => changedPixels(final, await canvas.screenshot())).toBeGreaterThan(50);
  await expect(exterior).toHaveAttribute('data-effect', 'done');
  await clear.click();
  await expect(exterior).not.toHaveAttribute('data-effect', /.+/);
  await expect(replay).toHaveCount(0);
  await expect(page.getByRole('list', { name: '乘员情况' })).toHaveCount(0);
  await page.getByRole('button', { name: '侧面', exact: true }).click();
  expect(await changedPixels(final, await canvas.screenshot())).toBeGreaterThan(50);
  await canvas.click({ position });
  await canvas.click({ position });
  await expect(page.locator('.exterior-shot-result')).toContainText('第 2 发');
  await canvas.click({ position: { x: 3, y: 3 } });
  await expect(page.locator('.exterior-shot-result')).toContainText('未命中');
  await expect(replay).toHaveCount(0);
  await expect(exterior).not.toHaveAttribute('data-effect', /.+/);
});

test('vehicles without interior data still show classic tracks and reduced motion opens the final frame', async ({ page }) => {
  // The catalogue now includes the Leopard 2A8 interior. Exercise the no-interior path explicitly.
  await page.route('**/shot/geometry/index.json', (route) =>
    route.fulfill({ json: { vehicles: ['sw_leopard_2a6nl'] } }),
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/models/?t=germ_leopard_2a8&tNation=all');
  const exterior = page.locator('wt-vehicle-exterior[data-ready="true"]');
  const canvas = exterior.locator('canvas');
  await expect(canvas).toBeVisible({ timeout: 45000 });
  await page.getByRole('button', { name: '侧面', exact: true }).click();
  const b = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: b.width * .5, y: b.height * .53 } });
  await expect(exterior).toHaveAttribute('data-effect', 'done');
  await expect(page.locator('.shot-hint')).toContainText('本车暂无游戏内构');
  await expect(page.getByRole('list', { name: '乘员情况' }).getByRole('listitem').first()).toContainText('暂无状态');
  await page.getByRole('button', { name: '重播', exact: true }).click();
  await expect(exterior).toHaveAttribute('data-effect', 'done');
  const picker = page.getByRole('combobox', { name: '目标车辆' });
  await picker.fill('sw_leopard_2a6nl');
  await picker.press('Enter');
  await expect(canvas).toBeVisible({ timeout: 45000 });
  await expect(page.getByRole('button', { name: '清除', exact: true })).toHaveCount(0);
  await expect(exterior).not.toHaveAttribute('data-effect', /.+/);
});


test('all selectable targets have an exterior', () => {
  const catalogue: Record<string, string> = JSON.parse(readFileSync('Data/shot/exterior/index.json', 'utf8'));
  const targets: { id: string; rank?: number }[] = JSON.parse(readFileSync('Data/shot/targets.json', 'utf8')).targets;
  expect(Object.keys(catalogue).sort()).toEqual(targets.filter(t => (t.rank ?? 0) >= 7).map(t => t.id).sort());
});

test('switching vehicles loads the matching asset', async ({ page }) => {
  const catalogue: Record<string, string> = JSON.parse(readFileSync('Data/shot/exterior/index.json', 'utf8'));
  await page.goto('/models/?t=us_m1a2_abrams&tNation=all');
  const exterior = page.locator('wt-vehicle-exterior[data-ready="true"]');
  await expect(exterior).toHaveAttribute('src', '/shot/exterior/' + catalogue.us_m1a2_abrams);
  const picker = page.getByRole('combobox', { name: '目标车辆' });
  await picker.fill('jp_type_03_chusam_launcher');
  await picker.press('Enter');
  await expect(exterior).toHaveAttribute('src', '/shot/exterior/' + catalogue.jp_type_03_chusam_launcher);
  await expect(page.locator('.shot-stage canvas')).toHaveCount(1);
});

test.describe('mobile interior inspection', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('tapping the interior only inspects the vehicle', async ({ page }) => {
    await page.goto('/models/?t=sw_leopard_2a6nl');
    const exterior = page.locator('wt-vehicle-exterior[data-ready="true"] > canvas');
    await expect(exterior).toBeVisible({ timeout: 30000 });
    await exterior.tap({ position: { x: 5, y: 5 } });
    await expect(page.locator('.exterior-shot-result')).toContainText('第 1 发');
    await page.getByRole('button', { name: '透视', exact: true }).tap();
    await expect(page.locator('.shot-scene[data-hit-inspection]')).toHaveCount(0);
    await expect(page.locator('.shot-legend')).toBeVisible();
    const interior = page.locator('.shot-scene:not(wt-vehicle-exterior) canvas');
    await expect(interior).toBeVisible();
    await interior.tap();
    await interior.tap();
    await expect(page.getByRole('region', { name: '车辆内构' })).toBeVisible();
    await expect(page.locator('.shot-verdict, .shot-stats, .exterior-shot-result')).toHaveCount(0);
    await expect(page.locator('.shot-legend .lg-shell')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.getByRole('button', { name: '外观', exact: true }).tap();
    await expect(exterior).toBeVisible({ timeout: 30000 });
    await expect(page.locator('.exterior-shot-result')).toContainText('第 1 发');
    await exterior.tap({ position: { x: 5, y: 5 } });
    await expect(page.locator('.exterior-shot-result')).toContainText('第 2 发');
  });
});

test('vehicle pickers list every vehicle when opened and filter as you type', async ({ page }) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.goto('/models/?a=ussr_t_90m_2020&t=germ_leopard_2a6&r=1000&tNation=all');
  const picker = page.getByRole('combobox', { name: '目标车辆' });
  await expect(picker).toHaveValue(/豹 2A6/);
  await picker.click();
  const options = page.getByRole('listbox').getByRole('option');
  expect(await options.count()).toBeGreaterThan(200);
  await expect(page.getByRole('option', { name: 'A7V', exact: true })).toHaveCount(0);
  await picker.fill('T-72B3');
  await expect(options.first()).toContainText('T-72B3');
  await picker.press('Enter');
  await expect(picker).toHaveValue(/T-72B3/);
  await expect(page.locator('.shot-crew-line')).toContainText('乘员 3 人');
  expect(page.url()).toContain('t=ussr_t_72b3');
});

test('protection keeps the exterior and the current view, and follows the selected vehicle', async ({ page }) => {
  await page.goto('/models/?t=sw_leopard_2a6nl&tNation=all');
  const exterior = page.locator('wt-vehicle-exterior[data-ready="true"]');
  const toggle = page.getByRole('button', { name: '保护分析' });
  const overview = page.getByRole('region', { name: '防护概览' });
  await expect(exterior).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: '侧面', exact: true }).click();
  const canvas = await exterior.locator(':scope > canvas').elementHandle();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(overview).toContainText('豹 2A6');
  expect(await exterior.locator(':scope > canvas').evaluate((node, original) => node === original, canvas)).toBe(true);
  await expect(page.locator('.shot-legend, [data-analysis], .shot-reticle')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '游戏外观', exact: true })).toHaveCount(0);
  const picker = page.getByRole('combobox', { name: '目标车辆' });
  await picker.fill('ussr_t_90m_2020');
  await picker.press('Enter');
  await expect(overview).toContainText('T-90M');
  await expect(exterior).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: '透视', exact: true }).click();
  await expect(overview).toHaveCount(0);
  await expect(exterior).toHaveCount(0);
  await toggle.click();
  await expect(overview).toBeVisible();
  await expect(exterior).toBeVisible({ timeout: 30000 });
  await toggle.click();
  await expect(overview).toHaveCount(0);
  await expect(exterior).toBeVisible();
});
