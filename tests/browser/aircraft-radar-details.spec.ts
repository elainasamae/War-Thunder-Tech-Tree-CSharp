import { expect, test, type Page } from '@playwright/test';

// Deliberately synthetic UI fixture: extraction accuracy is tested separately against game files.
const id = 'f_16c_block_52_aesa';
const source = 'https://github.com/gszabi99/War-Thunder-Datamine/blob/0123456789abcdef/radar.blkx';
const fixture = { version: 'test-version', commit: '0123456789abcdef', radars: [{
  model: 'UI fixture radar', modelSource: source, modelSourceKey: 'sensors/fixture', configurations: ['base', 'fixture_mod'], sensorPath: 'radar.blkx', source, weaponTargetsMax: 4, trackingTargetsMax: 12,
  targetTypes: ['aircraft', 'missile'], capabilities: { iff: true, pd: true, tws: true }, modes: [{
    id: 'search', name: 'TWS GTM search', source: `${source}#/search`, kind: 'search', targetTypes: ['aircraft'],
    iff: true, pd: true, tws: true, trackingTargetsMax: 12, rangeScalesM: [20000, 80000, 160000],
    referenceDetection: { rangeM: 95000, rcsM2: 3 as number | null }, scanPatterns: [{ id: 'wide', type: 'raster',
      azimuthWidthDeg: 120, elevationHeightDeg: 12, azimuthLimitsDeg: [-60, 60], elevationLimitsDeg: [-30, 30],
      bars: 4, periodS: null, source: `${source}#/search/scan`,
    }],
  }, { id: 'track', name: 'TRK fixture', source, kind: 'track', targetTypes: ['aircraft'],
    iff: null, pd: false, tws: false, trackingTargetsMax: null, rangeScalesM: [], referenceDetection: null, scanPatterns: [],
  }],
}] };
async function radarRoutes(page: Page, response: () => unknown = () => fixture) {
  await page.route('**/vehicle-details/index.json', (route) => route.fulfill({ json: { version: 1, tabs: { radars: '1234567890abcdef' } } }));
  await page.route('**/vehicle-details/radars-*/**.json', (route) => route.fulfill({ json: response() }));
  await page.route(/https:\/\/static\.encyclopedia\.warthunder\.com\//, (route) => route.abort());
}
async function open(page: Page, vehicle = id) {
  await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill(vehicle);
  await page.locator(`[data-vehicle-id="${vehicle}"]`).getByRole('button', { name: /查看 .* 详情/ }).click();
  await page.getByRole('tab', { name: '辅助设备', exact: true }).click();
}
for (const width of [1440, 390]) test(`radar modes and keyboard remain usable at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await radarRoutes(page);
  await page.goto('/tree/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '空军', exact: true }).click();
  await open(page);
  const radar = page.getByRole('region', { name: '机载雷达', exact: true });
  await expect(radar).toContainText('UI fixture radar');
  await expect(radar.locator('.radar-array-badge')).toHaveCount(0);
  await expect(radar.locator('.aircraft-radar-card > header a, .aircraft-radar-card > .radar-pointer, .aircraft-radar-card > .radar-source, .radar-configuration')).toHaveCount(0);
  await expect(radar.locator('.radar-modes summary').first()).toContainText('TWS GTM');
  await expect(radar.locator('.radar-modes summary').first()).not.toContainText('search');
  await expect(page.locator('.equipment-grid')).toBeVisible();
  expect(await radar.evaluate((element) => {
    const equipment = document.querySelector('.equipment-grid');
    return !!equipment && !!(equipment.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING)
      && equipment.getBoundingClientRect().bottom <= element.getBoundingClientRect().top;
  })).toBe(true);
  await expect(radar.locator('.radar-overview')).toContainText('120°');
  await expect(radar.locator('.radar-overview')).toContainText('水平可转动总角度');
  await expect(radar).toContainText('12 个');
  await expect(radar.locator('.aircraft-radar-card > .radar-detail-rows')).toContainText('可选扫描范围');
  await expect(radar.locator('.aircraft-radar-card > .radar-detail-rows')).toContainText('120° × 12°');
  await expect(radar.locator('.aircraft-radar-card > .radar-detail-rows')).not.toContainText('120° × 60°');
  const search = radar.locator('details').first();
  await search.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(search).toHaveAttribute('open', '');
  await expect(search).toContainText('120° × 12°');
  await expect(radar.locator('.radar-modes summary')).toHaveCount(1);
  await expect(radar).not.toContainText('可探测目标类型');
  await expect(radar).not.toContainText('上方是各搜索模式');
  await expect(search).toContainText('95 km（目标 RCS 3 m²）');
  await expect(search).toContainText('20 km / 80 km / 160 km');
  await expect(search).toContainText('未提供');
  await expect(search).toContainText('多普勒处理');
  await expect(search).not.toContainText('脉冲多普勒');
  await expect(search.getByRole('link', { name: '模式原始配置' })).toHaveAttribute('href', `${source}#/search`);
  expect(await radar.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.keyboard.press('Space');
  await expect(search).not.toHaveAttribute('open', '');
  await page.getByRole('tab', { name: '载具性能', exact: true }).click();
  await expect(radar).toHaveCount(0);
  await page.getByRole('tab', { name: '辅助设备', exact: true }).click();
  await expect(radar).toBeVisible();
  await page.keyboard.press('Escape');
  await open(page);
  await expect(radar).toBeVisible();
  await page.screenshot({ path: `artifacts/aircraft-radar-${width}.png` });
  expect(errors).toEqual([]);
});

test('no radar data produces no empty radar section', async ({ page }) => {
  await radarRoutes(page, () => null);
  await page.goto('/tree/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '空军', exact: true }).click();
  await open(page);
  await expect(page.locator('.equipment-grid')).toBeVisible();
  await expect(page.locator('.radar-load-state')).toHaveCount(0);
  await expect(page.getByRole('region', { name: '机载雷达', exact: true })).toHaveCount(0);
});

test('radar errors retry independently while equipment remains usable', async ({ page }) => {
  await radarRoutes(page);
  let fail = true;
  await page.route('**/vehicle-details/radars-*/**.json', (route) => fail ? route.fulfill({ status: 503, body: 'unavailable' }) : route.fulfill({ json: fixture }));
  await page.route('**/aircraft-radar-details.json', (route) => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.goto('/tree/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '空军', exact: true }).click();
  await open(page);
  await expect(page.getByRole('button', { name: '重试雷达资料' })).toBeVisible();
  await expect(page.locator('.equipment-grid')).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: '重试雷达资料' }).click();
  await expect(page.getByRole('region', { name: '机载雷达', exact: true })).toBeVisible();
});

test('a late radar response cannot leak into another aircraft', async ({ page }) => {
  await radarRoutes(page);
  let resolveFirst!: () => void;
  const pending = new Promise<void>((resolve) => { resolveFirst = resolve; });
  let requested = false;
  await page.route(`**/vehicle-details/radars-*/${id}.json`, async (route) => { requested = true; await pending; await route.fulfill({ json: fixture }); });
  await page.route('**/vehicle-details/radars-*/p-26a_33.json', (route) => route.fulfill({ json: null }));
  await page.goto('/tree/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '空军', exact: true }).click();
  await open(page);
  await expect.poll(() => requested).toBe(true);
  await page.keyboard.press('Escape');
  await open(page, 'p-26a_33');
  resolveFirst();
  await expect(page.locator('.radar-load-state')).toHaveCount(0);
  await expect(page.getByRole('region', { name: '机载雷达', exact: true })).toHaveCount(0);
});

test('actual APG-83 radar data renders without treating unknown counts as zero', async ({ page }) => {
  await page.route(/https:\/\/static\.encyclopedia\.warthunder\.com\//, (route) => route.abort());
  await page.goto('/tree/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '空军', exact: true }).click();
  await open(page);
  const radar = page.getByRole('region', { name: '机载雷达', exact: true });
  await expect(radar).toContainText('AN/APG-83');
  await expect(radar.locator('h4 .radar-array-badge')).toHaveText('AESA');
  await expect(radar.locator('h4 .radar-array-badge')).toHaveCSS('color', 'rgb(185, 237, 255)');
  await expect(radar).toContainText(/游戏数据版本 \d+\.\d+\.\d+\.\d+/);
  await expect(radar.locator('.radar-configuration')).toHaveCount(0);
  await expect(radar).not.toContainText('完整参数尚未核实');
  await radar.locator('.radar-modes details').first().locator('summary').click();
  await expect(radar.locator('.radar-modes details').first()).toContainText('扫描宽度参数');
  expect(await radar.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/aircraft-radar-real-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await radar.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/aircraft-radar-real-mobile.png' });
  await radar.locator('.radar-modes details').first().locator('.radar-scan').first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/aircraft-radar-real-mobile-mode.png' });
});

test('optional configuration annotations and unresolved modes stay hidden', async ({ page }) => {
  await radarRoutes(page, () => ({ ...fixture, radars: [{ ...fixture.radars[0], configurations: ['WeaponSlots/WeaponSlot/6/WeaponPreset/1/sensors'], unresolvedModes: [{ id: 'unresolved', name: 'State-based mode', source, sourcePointer: '/fsms/main/actions' }] }] }));
  await page.goto('/tree/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '空军', exact: true }).click();
  await open(page);
  const radar = page.getByRole('region', { name: '机载雷达', exact: true });
  await expect(radar.locator('.radar-configuration')).toHaveCount(0);
  await expect(radar.locator('.radar-unresolved')).toHaveCount(0);
});

test('missing equipment data does not hide independent radar data; null RCS stays unknown', async ({ page }) => {
  const data = structuredClone(fixture);
  data.radars[0].modes[0].referenceDetection!.rcsM2 = null;
  await radarRoutes(page, () => data);
  await page.route('**/vehicle-auxiliary-equipment.json', (route) => route.fulfill({ json: { vehicles: {} } }));
  await page.goto('/tree/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '空军', exact: true }).click();
  await open(page);
  const radar = page.getByRole('region', { name: '机载雷达', exact: true });
  await expect(radar).toBeVisible();
  await radar.locator('.radar-modes summary').first().click();
  await expect(radar).toContainText('95 km（目标 RCS 未提供）');
  await expect(page.locator('.equipment-grid')).toHaveCount(0);
});

test('actual F-15E uses verified AN/APG-70 model naming', async ({ page }) => {
  await page.route(/https:\/\/static\.encyclopedia\.warthunder\.com\//, (route) => route.abort());
  await page.goto('/tree/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '空军', exact: true }).click();
  await open(page, 'f_15e');
  const radar = page.getByRole('region', { name: '机载雷达', exact: true });
  await expect(radar.getByRole('heading', { level: 4 })).toContainText('AN/APG-70');
  await expect(radar).toContainText('雷达型号');
  await expect(radar.getByRole('link', { name: '型号名称来源' })).toHaveCount(0);
  await expect(radar).not.toContainText('sensors/us_an_apg_70');
  await page.screenshot({ path: 'artifacts/aircraft-radar-real-f15e.png' });
});

test('actual Su-25TM Kopyo-25 model remains without configuration annotations', async ({ page }) => {
  await page.route(/https:\/\/static\.encyclopedia\.warthunder\.com\//, (route) => route.abort());
  await page.goto('/tree/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /苏联 USSR/ }).click();
  await page.getByRole('button', { name: '空军', exact: true }).click();
  await open(page, 'su_25tm');
  const radar = page.getByRole('region', { name: '机载雷达', exact: true });
  await expect(radar.getByRole('heading', { level: 4 })).toContainText('矛-25');
  await expect(radar.locator('.radar-configuration')).toHaveCount(0);
  await expect(radar.getByRole('link', { name: '型号名称来源' })).toHaveCount(0);
  await page.screenshot({ path: 'artifacts/aircraft-radar-real-su25tm.png' });
});

test('verified PESA sensor gets a compact label beside its model', async ({ page }) => {
 await radarRoutes(page, () => ({...fixture, radars:[{...fixture.radars[0],model:'N011R',modelZh:null,sensorPath:'gamedata/sensors/su_n_011r.blkx'}]}));
 await page.goto('/tree/', {waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'空军',exact:true}).click();await open(page);
 await expect(page.locator('.aircraft-radar-card h4 .radar-array-badge')).toHaveText('PESA');
 await expect(page.locator('.aircraft-radar-card h4 .radar-array-badge')).toHaveCSS('color', 'rgb(255, 225, 170)');
});
