import { expect, test, type Locator, type Page } from '@playwright/test';
import { setTheme } from './theme-helper';

test.beforeEach(async ({ page }) => {
  await page.route(/https:\/\/(?:static\.encyclopedia\.warthunder\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//,
    (route) => route.abort());
});

async function findCard(page: Page, id: string) {
  await page.getByRole('textbox', { name: '搜索载具', exact: true }).fill(id);
  const card = page.locator(`[data-vehicle-id="${id}"]`);
  // A folder member can be hidden behind its lead card even when its ID matches.
  if (await card.count() === 0) {
    const folder = page.getByRole('button', { name: /展开 .*载具组/ }).first();
    if (await folder.count()) await folder.click();
  }
  await expect(card).toBeVisible();
  return card;
}

async function classColors(page: Page, file: string) {
  const response = await page.request.get(`/${file}`);
  expect(response.ok()).toBe(true);
  const tree: { vehicles: { unit_id: string; classification?: { color?: string } }[] } = await response.json();
  return new Map(tree.vehicles.map((vehicle) => [vehicle.unit_id, vehicle.classification?.color]));
}

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)).join(', ')})`;

// The game's class color as the icon shows it: as is on dark panels; on the light theme the pale
// tints are darkened toward the page text so they stay visible on light cards.
async function shownClassColor(page: Page, hex: string) {
  return page.evaluate((hex) => {
    const light = document.documentElement.dataset.theme === 'light';
    const probe = document.createElement('span');
    probe.style.color = light ? `color-mix(in oklab, ${hex} 45%, #1d2630)` : hex;
    document.body.append(probe);
    const computed = getComputedStyle(probe).color;
    probe.remove();
    return computed;
  }, hex);
}

async function expectClassIcon(page: Page, wrapper: Locator, name: string, icon: string, color: string | undefined, visibleText = '') {
  await expect(wrapper).toHaveAttribute('aria-label', `载具类型：${name}`);
  await expect(wrapper).toHaveAttribute('title', new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  expect(await wrapper.evaluate((element) => (element as HTMLElement).innerText.trim())).toBe(visibleText);
  const svg = wrapper.locator('svg.vehicle-class-icon');
  await expect(svg).toBeVisible();
  expect(color).toMatch(/^#[0-9a-f]{6}$/i);
  await expect(svg).toHaveCSS('color', await shownClassColor(page, color!));
  const use = svg.locator('use');
  const href = `/vehicle-class-icons/${icon}.svg#icon`;
  await expect(use).toHaveAttribute('href', href);
  // A CSS-sized empty SVG is still visible. Verify both the served resource and
  // the browser's loaded vector geometry rather than accepting a broken <use>.
  const resource = await page.request.get(href.split('#')[0]);
  expect(resource.ok()).toBe(true);
  expect(resource.headers()['content-type']).toContain('image/svg+xml');
  const body = await resource.text();
  expect(body).toMatch(/<svg\b/);
  expect(body).toMatch(/\bid=["']icon["']/);
  await expect.poll(() => use.evaluate((element) => {
    const bounds = (element as SVGGraphicsElement).getBBox();
    return bounds.width > 0 && bounds.height > 0;
  })).toBe(true);
}

async function expectDetailClass(page: Page, card: Locator, name: string, icon: string, color: string | undefined) {
  await card.getByRole('button', { name: /查看 .* 详情/ }).click();
  const badge = page.locator('.detail-heading .vehicle-class-badge');
  await expectClassIcon(page, badge, name, icon, color, name);
  expect(await badge.evaluate((element) => /^RB\s/.test(element.previousElementSibling?.textContent?.trim() ?? ''))).toBe(true);
  await page.getByRole('button', { name: '关闭载具详情', exact: true }).click();
}

test('ordinary vehicles use distinct loaded game icons with localized accessible names', async ({ page }) => {
  await page.goto('/tree/');
  const colors = await classColors(page, 'usa-ground.json');
  expect(colors.get('us_m2a4')).toBe('#ffeeee');
  expect(colors.get('us_m4_sherman')).toBe('#ffaaaa');
  const light = await findCard(page, 'us_m2a4');
  await expectClassIcon(page, light.locator('.card-classification'), '轻型坦克', 'light_tank', colors.get('us_m2a4'));
  const lightHref = await light.locator('.vehicle-class-icon use').getAttribute('href');
  expect(await light.evaluate((element) => (element as HTMLElement).offsetHeight)).toBe(76);
  await expectDetailClass(page, light, '轻型坦克', 'light_tank', colors.get('us_m2a4'));

  const medium = await findCard(page, 'us_m4_sherman');
  await expectClassIcon(page, medium.locator('.card-classification'), '中型坦克', 'medium_tank', colors.get('us_m4_sherman'));
  expect(await medium.locator('.vehicle-class-icon use').getAttribute('href')).not.toBe(lightHref);
  await expectDetailClass(page, medium, '中型坦克', 'medium_tank', colors.get('us_m4_sherman'));
  await page.getByRole('button', { name: '中文名称', exact: true }).click();
  await expectClassIcon(page, medium.locator('.card-classification'), 'Medium Tank', 'medium_tank', colors.get('us_m4_sherman'));
  await expectDetailClass(page, medium, 'Medium Tank', 'medium_tank', colors.get('us_m4_sherman'));
});

test('premium, squadron and event cards show only the game icon, with category in the tooltip', async ({ page }) => {
  await page.goto('/tree/');
  const colors = await classColors(page, 'usa-ground.json');
  for (const [id, identity, name, icon] of [
    ['us_m2a4_1st_armor_div', '★ 金币', '轻型坦克', 'light_tank'],
    ['us_m1a1_aim_abrams', '联队', '中型坦克', 'medium_tank'],
    ['us_lvt_a_1_trb', '活动', '轻型坦克', 'light_tank'],
  ]) {
    const card = await findCard(page, id);
    const label = card.locator('.card-classification');
    await expectClassIcon(page, label, name, icon, colors.get(id));
    await expect(label).toHaveAttribute('title', `${identity} · ${name}`);
    expect(await card.evaluate((element) => (element as HTMLElement).offsetHeight)).toBe(76);
  }
  const premium = await findCard(page, 'us_m2a4_1st_armor_div');
  const label = premium.locator('.card-classification');
  for (const theme of ['light', 'dark'] as const) {
    await setTheme(page, theme);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(label.locator('svg')).toHaveCSS('color', await shownClassColor(page, colors.get('us_m2a4_1st_armor_div')!));
    // Removing the visible category leaves both the game icon color and the
    // premium wrapper palette unchanged.
    const identityColor = await label.evaluate((element) => getComputedStyle(element).color);
    expect(identityColor).not.toBe(rgb(colors.get('us_m2a4_1st_armor_div')!));
    const originalPremiumColor = await page.evaluate((value) => {
      const probe = document.createElement('span');
      probe.style.color = value;
      document.body.append(probe);
      const computed = getComputedStyle(probe).color;
      probe.remove();
      return computed;
    }, theme === 'light' ? '#6f531a' : 'hsl(41 49% 72%)');
    expect(identityColor).toBe(originalPremiumColor);
    await expectDetailClass(page, premium, '轻型坦克', 'light_tank', colors.get('us_m2a4_1st_armor_div'));
  }
});

test('aircraft classes follow game roles instead of the flight model configuration', async ({ page }) => {
  await page.goto('/tree/');
  await page.getByRole('button', { name: '空军', exact: true }).click();
  const usaColors = await classColors(page, 'usa-aviation.json');
  expect(usaColors.get('p-26a_34_m2')).toBe('#ffac6f');
  expect(usaColors.get('f_15e')).toBe('#bde9b5');
  const fighter = await findCard(page, 'p-26a_34_m2');
  await expectClassIcon(page, fighter.locator('.card-classification'), '战斗机', 'fighter', usaColors.get('p-26a_34_m2'));
  const strikeEagle = await findCard(page, 'f_15e');
  await expectClassIcon(page, strikeEagle.locator('.card-classification'), '攻击机', 'assault', usaColors.get('f_15e'));
  await expectDetailClass(page, strikeEagle, '攻击机', 'assault', usaColors.get('f_15e'));
  await page.getByRole('button', { name: /中国/ }).click();
  const chinaColors = await classColors(page, 'china-aviation.json');
  expect(chinaColors.get('jh_7a')).toBe('#bde9b5');
  const attacker = await findCard(page, 'jh_7a');
  await expectClassIcon(page, attacker.locator('.card-classification'), '攻击机', 'assault', chinaColors.get('jh_7a'));
  await expectDetailClass(page, attacker, '攻击机', 'assault', chinaColors.get('jh_7a'));
});

test('phone game icons stay clear of BR and detail classification text fits the screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/tree/');
  const colors = await classColors(page, 'usa-ground.json');
  await page.getByRole('button', { name: '中文名称', exact: true }).click();
  const card = await findCard(page, 'us_m2a4_1st_armor_div');
  const label = card.locator('.card-classification');
  await expectClassIcon(page, label, 'Light Tank', 'light_tank', colors.get('us_m2a4_1st_armor_div'));
  const labelBounds = await label.boundingBox();
  const brBounds = await card.locator('.card-top b').boundingBox();
  expect(labelBounds!.x + labelBounds!.width).toBeLessThanOrEqual(brBounds!.x);
  await card.getByRole('button', { name: /查看 .* 详情/ }).click();
  const badge = page.locator('.detail-heading .vehicle-class-badge');
  await expectClassIcon(page, badge, 'Light Tank', 'light_tank', colors.get('us_m2a4_1st_armor_div'), 'Light Tank');
  const bounds = await badge.boundingBox();
  const title = await page.locator('#vehicle-dialog-title').boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  expect(bounds!.y).toBeGreaterThanOrEqual(title!.y + title!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
