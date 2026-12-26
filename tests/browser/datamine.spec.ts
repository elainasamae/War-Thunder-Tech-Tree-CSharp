import { test, expect } from '@playwright/test';
import { setTheme } from './theme-helper';

test('vehicle catalogue keeps independent details and exact raw/FМ downloads', async ({ page }) => {
  await page.goto('/gamedata/');
  await page.getByRole('link', { name: '载具数据', exact: true }).click();
  await expect(page.locator('.datamine-list-heading')).toContainText('3,742');
  await page.getByLabel('搜索载具', { exact: true }).fill('T90M');
  await page.getByLabel('载具分类').selectOption('ground');
  await page.getByRole('button', { name: '查看 T-90M 的拆包数据', exact: true }).click();
  await expect(page.getByRole('region', { name: '载具列表' })).toHaveCount(0);
  await expect(page.locator('.datamine-summary')).toContainText('49500 千克');
  await page.getByLabel('搜索原始字段').fill('发动机功率');
  await expect(page.locator('.datamine-fields')).toContainText('1130');
  await page.getByRole('tab', { name: '原始 JSON' }).click();
  const vehicle = JSON.parse(await page.getByLabel('原始 JSON', { exact: true }).innerText());
  expect(vehicle.VehiclePhys.engine.horsePowers).toBe(1130);
  await page.reload();
  await page.getByRole('button', { name: '返回载具目录' }).click();
  await expect(page.getByLabel('搜索载具', { exact: true })).toHaveValue('T90M');
  await page.getByLabel('载具分类').selectOption('aircraft');
  await page.getByLabel('搜索载具', { exact: true }).fill('f_16c_block_50');
  await page.getByRole('button', { name: '查看 F-16CM 的拆包数据', exact: true }).first().click();
  await page.getByRole('button', { name: '飞行模型', exact: true }).click();
  await expect(page.locator('.datamine-file')).toContainText('/fm/f_16c_block_50.blkx');
  await page.getByRole('tab', { name: '原始 JSON' }).click();
  const fm = JSON.parse(await page.getByLabel('原始 JSON', { exact: true }).innerText());
  expect(fm.Mass.EmptyMass).toBe(9031);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载 JSON' }).click();
  expect((await download).suggestedFilename()).toBe('f_16c_block_50-fm.json');
});

test('ERA position values, linked preset and Chinese search survive navigation', async ({
  page,
}) => {
  await page.goto('/gamedata/?dataset=era&q=T90M');
  await expect(page.locator('.datamine-list tbody tr')).toHaveCount(12);
  await page
    .getByRole('button', { name: '查看 T-90M · 爆反 · 炮塔 · 正面 的拆包数据', exact: true })
    .click();
  await expect(page.getByRole('region', { name: '爆反详情' })).toBeVisible();
  await expect(page.locator('.datamine-summary')).toContainText('250 毫米');
  await expect(page.locator('.datamine-summary')).toContainText('600 毫米');
  await page.getByRole('tab', { name: '原始 JSON' }).click();
  const module = JSON.parse(await page.getByLabel('原始 JSON', { exact: true }).innerText());
  expect(module.kineticProtectionEquivalent).toBe(250);
  expect(module.armorClass).toBe('ERA_Relict');
  await page.getByRole('link', { name: /查看 “化石”爆炸反应装甲 的材质预设/ }).click();
  await expect(page.locator('.datamine-summary')).toContainText('聚能装甲品质系数');
  await page.goBack();
  await expect(page.locator('.datamine-summary')).toContainText('250 毫米');
  await page.getByRole('button', { name: '返回爆反目录' }).click();
  await expect(page.getByLabel('搜索爆反', { exact: true })).toHaveValue('T90M');
  await page.getByLabel('搜索爆反', { exact: true }).fill('接触1');
  await page.getByLabel('爆反分类').selectOption('material');
  await expect(page.locator('.datamine-list tbody tr')).toHaveCount(1);
  await expect(page.locator('.datamine-list')).toContainText('“接触”-1 爆炸反应装甲');
});

test('new data categories stay usable on phone and report missing source model', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/gamedata/?dataset=vehicles&id=dji_mavic_2');
  await expect(page.getByRole('region', { name: '载具详情' })).toBeVisible();
  await expect(
    page.getByText('源快照中未包含此载具引用的飞行模型；载具配置仍可查看。'),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: '返回载具目录' }).click();
  await page.getByRole('link', { name: '爆反数据', exact: true }).click();
  await expect(page.getByLabel('搜索爆反', { exact: true })).toBeVisible();
  await page.getByLabel('爆反分类').selectOption('material');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('ammunition search, source detail, exact JSON, filters and download work', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto('/gamedata/');
  await expect(page.getByRole('heading', { name: '拆包数据', exact: true })).toBeVisible();
  await expect(page.locator('.datamine-meta')).toContainText('2.59.0.46');
  expect(requests.filter((url) => /\/ammunition\/[^/]+\/[^/]+\.json/.test(url))).toHaveLength(0);
  await page.getByLabel('搜索弹药', { exact: true }).fill('M829');
  await page.getByLabel('弹药分类').selectOption('ground');
  await page
    .getByRole('button', { name: /^查看 .+ 的拆包数据$/ })
    .first()
    .click();
  await expect(page.getByRole('region', { name: '弹药详情' })).toBeVisible();
  await expect(page).toHaveURL(/id=/);
  await expect(page.getByRole('region', { name: '弹药列表' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: '弹药筛选' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: '查看来源文件' })).toHaveAttribute(
    'href',
    /github.com\/gszabi99\/War-Thunder-Datamine\/blob\/277035/,
  );
  await page.getByLabel('搜索原始字段').fill('mass');
  await expect(page.locator('.datamine-fields tbody tr').first()).toBeVisible();
  await page.getByRole('tab', { name: '原始 JSON' }).click();
  const json = JSON.parse(await page.getByLabel('原始 JSON', { exact: true }).innerText());
  expect(json.mass ?? json.rocket?.mass).toBeGreaterThan(0);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载 JSON' }).click();
  expect((await downloadPromise).suggestedFilename()).toMatch(/\.json$/);
  await page.reload();
  await expect(page.getByRole('region', { name: '弹药详情' })).toBeVisible();
  await page.getByRole('button', { name: '返回弹药目录' }).click();
  await expect(page.getByLabel('搜索弹药', { exact: true })).toHaveValue('M829');
  await expect(page.getByLabel('弹药分类')).toHaveValue('ground');
  await page.getByLabel('搜索弹药', { exact: true }).fill('nonexistentammo987654');
  await expect(page.getByText('没有匹配的弹药，请调整名称或筛选条件。')).toBeVisible();
  await expect(
    page.locator('.site-header-nav').getByRole('link', { name: '拆包数据', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
});

test('phone layout keeps controls visible, supports night mode and contains wide tables', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/gamedata/');
  await expect(page.locator('.datamine-meta')).toContainText('2.59.0.46');
  await setTheme(page, 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByLabel('搜索弹药', { exact: true }).fill('FB-10A');
  await page
    .getByRole('button', { name: /^查看 .+ 的拆包数据$/ })
    .first()
    .click();
  await expect(page.getByRole('region', { name: '弹药列表' })).toHaveCount(0);
  await page.getByLabel('搜索原始字段').fill('锁定模式');
  await expect(page.locator('.datamine-fields')).toContainText('发射前 / 发射后锁定');
  await expect(page.locator('.datamine-fields')).toContainText('LOAL+LOBL');
  await page.getByRole('tab', { name: '原始 JSON' }).click();
  await expect(page.getByLabel('原始 JSON', { exact: true })).toContainText('guidance');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  const header = page.getByRole('button', { name: '页面导航', exact: true });
  await expect(header).toBeVisible();
});

test('detail navigation preserves page and filters through back, forward and direct links', async ({
  page,
}) => {
  await page.goto('/gamedata/?group=ground');
  await page.getByRole('button', { name: '下一页' }).click();
  await expect(page).toHaveURL(/[?&]page=2(?:&|$)/);
  await expect(page.locator('.datamine-list-heading')).toBeInViewport();
  await expect(page.locator('.datamine-pagination')).toContainText('第 2 /');
  const firstName = await page.locator('.datamine-list tbody tr').first().innerText();
  await page
    .getByRole('button', { name: /^查看 .+ 的拆包数据$/ })
    .first()
    .click();
  const detailUrl = page.url();
  await expect(page.getByRole('region', { name: '弹药详情' })).toBeVisible();
  await page.goBack();
  await expect(page.locator('.datamine-pagination')).toContainText('第 2 /');
  expect(await page.locator('.datamine-list tbody tr').first().innerText()).toBe(firstName);
  await page.goForward();
  await expect(page.getByRole('region', { name: '弹药详情' })).toBeVisible();
  await page.goto(detailUrl);
  await expect(page.getByRole('region', { name: '弹药详情' })).toBeVisible();
  await page.getByRole('button', { name: '返回弹药目录' }).click();
  await expect(page.locator('.datamine-pagination')).toContainText('第 2 /');
  await page.goto('/gamedata/?id=invalid-record');
  await expect(page.getByRole('alert')).toContainText('未找到这条弹药数据');
  await page.getByRole('button', { name: '返回弹药目录' }).click();
  await expect(page.getByRole('region', { name: '弹药列表' })).toBeVisible();
});

test('category changes keep filter widths and positions stable on desktop and phone', async ({
  page,
}) => {
  await page.goto('/gamedata/');
  await expect(page.locator('.datamine-meta')).toContainText('2.59.0.46');
  for (const width of [1755, 1024, 390]) {
    await page.setViewportSize({ width, height: 960 });
    const positions = async () =>
      page.locator('.datamine-filters > label').evaluateAll((labels) =>
        labels.map((label) => {
          const box = label.getBoundingClientRect();
          return { x: box.x, width: box.width };
        }),
      );
    const baseline = await positions();
    for (const category of ['bomb', 'ground', 'aircraft', 'naval', 'rocket', 'torpedo', 'all']) {
      await page.getByLabel('弹药分类').selectOption(category);
      expect(await positions()).toEqual(baseline);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
  }
});

test('name aliases find every Zuni variant and reveal matches hidden by filters', async ({
  page,
}) => {
  await page.goto('/gamedata/?group=rocket&type=aam');
  const search = page.getByLabel('搜索弹药', { exact: true });
  await search.fill('阻尼');
  await expect(page.getByText('有 9 条匹配记录被当前分类或类型筛选隐藏。')).toBeVisible();
  await page.getByRole('button', { name: '查看全部匹配' }).click();
  await expect(search).toHaveValue('阻尼');
  await expect(page.locator('.datamine-list-heading')).toContainText('找到 9 条记录');
  await expect(page.locator('.datamine-list tbody tr')).toHaveCount(9);
  await expect(page.locator('.datamine-list tbody')).toContainText('祖尼');
  await expect(page.locator('.datamine-list tbody')).toContainText('us_zuni_mk40_mod0');
  await search.fill('祖尼Mk32');
  await expect(page.locator('.datamine-list tbody tr')).toHaveCount(2);
  await search.fill('FB10A');
  await expect(page.locator('.datamine-list tbody')).toContainText('FB-10A');
  await page
    .getByRole('button', { name: /^查看 .+ 的拆包数据$/ })
    .first()
    .click();
  await expect(page.getByRole('region', { name: '弹药详情' })).toBeVisible();
});
