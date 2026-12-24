import { chromium, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const origin = process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173';
const path = '/shot/rollback-20261111';
const { targets } = JSON.parse(await readFile('Data' + path + '/targets.json', 'utf8'));
const fixture = targets.find(target => target.id === 'us_hstv_l');
const { DamageParts } = JSON.parse(await readFile('Data' + fixture.dm, 'utf8'));
const { parts: hstvParts } = JSON.parse(await readFile(`Data${path}/mesh/${fixture.id}.json`, 'utf8'));
const { classes } = JSON.parse(await readFile('Data' + path + '/damage-model.json', 'utf8'));
const t72 = 'ussr_t_72b3_2011';
const t72Mesh = JSON.parse(await readFile('Data' + path + '/mesh/' + t72 + '.json', 'utf8'));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: true });
  await page.goto(origin + '/models/?t=' + fixture.id);
  await button('装甲').click();
  const outside = page.getByRole('combobox', { name: '装甲与外部附件' });
  await expect(outside).toBeVisible({ timeout: 45000 });
  await expect(page.locator('.ground-inspection [data-exterior="' + fixture.id + '"]')).toBeVisible({ timeout: 45000 });
  await button('侧面').click();
  const canvas = page.locator('.ground-inspection canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  const details = page.locator('.inspection-details');
  async function expectProtectionRows(kinetic, cumulative) {
    for (const [label, text] of [['游戏内动能等效', kinetic], ['游戏内聚能等效', cumulative]]) {
      const row = details.locator('dl div').filter({ has: page.getByText(label, { exact: true }) });
      await expect(row.locator('dd')).toHaveText(text);
    }
  }
  async function expectProtection(part) {
    await expectProtectionRows(part.e[0] + ' 毫米', part.e[1] + ' 毫米');
  }
  await canvas.click({ position: { x: .40 * box.width, y: .53 * box.height } });
  await expect(details.locator('h3')).toHaveText('右侧裙板');
  const group = DamageParts.body_side_screens;
  const properties = { ...group, ...group.ex_armor_r_02_dm };
  await expect(details.locator('dl')).toContainText('橡胶织物');
  await expect(details.locator('dl')).toContainText(properties.armorThickness + ' 毫米');
  const skirtEquivalent = properties.armorThickness * classes[properties.armorClass].armorQuality + ' 毫米（标称）';
  await expectProtectionRows(skirtEquivalent, skirtEquivalent);
  await expect(page.getByRole('heading', { name: '模拟结果' })).toHaveCount(0);
  // A drag ending where it began must not turn into a click on the background.
  for (const btn of ['left', 'right']) {
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down({ button: btn });
    await page.mouse.move(box.x + 55, box.y + 35, { steps: 3 });
    await page.mouse.move(box.x + 20, box.y + 20, { steps: 3 });
    await page.mouse.up({ button: btn });
    await expect(details.locator('h3')).toHaveText('右侧裙板');
  }
  await canvas.click({ position: { x: 5, y: 5 } });
  await expect(outside).toHaveValue('');
  await outside.selectOption(String(hstvParts.findIndex(part => part.n === 'superstructure_front_dm')));
  await expectProtectionRows('随模型形状变化', '随模型形状变化');
  await button('内构').click();
  const inside = page.getByRole('combobox', { name: '内部部件' });
  const engine = inside.locator('option').filter({ hasText: '发动机' }).first();
  await inside.selectOption(await engine.getAttribute('value'));
  await expect(details.locator('h3')).toHaveText('发动机');
  await page.getByRole('combobox', { name: '目标车辆', exact: true }).fill('ADATS');
  await page.getByRole('option', { name: /ADATS/ }).first().click();
  await expect(inside).toHaveValue('');
  await expect(details.locator('h3')).toHaveCount(0);
  await button('外观与模拟').click();
  await expect(page.getByRole('heading', { name: '模拟结果' })).toBeVisible();
  await page.goto(origin + '/models/?t=germ_leopard_2a8');
  await button('装甲').click();
  await expect(page.getByText('这辆车暂无可查看的游戏分件模型。')).toBeVisible();
  await page.goto(origin + '/models/?t=' + t72);
  await button('装甲').click();
  await expect(page.locator('.ground-inspection [data-exterior="' + t72 + '"]')).toBeVisible({ timeout: 45000 });
  await button('侧面').click();
  await canvas.scrollIntoViewIfNeeded();
  const t72Box = await canvas.boundingBox();
  await canvas.click({ position: { x: .66 * t72Box.width, y: .59 * t72Box.height } });
  await expect(outside).toHaveValue(String(t72Mesh.parts.findIndex(part => part.n === 'ex_decor_r_21_dm')));
  await expect(details.locator('h3')).toHaveText('右侧爆反模块');
  await expect(details.locator('dl')).toContainText('“化石”爆炸反应装甲');
  await expectProtection(t72Mesh.parts.find(part => part.n === 'ex_era_hull_16_dm'));
  await expect(details.locator('dl')).not.toContainText('橡胶织物');
  await expect(details).not.toContainText(/_dm\b|\bERA_\w+|t_90_rubber_fabric_screens/);
  await outside.selectOption(String(t72Mesh.parts.findIndex(part => part.n === 'ex_era_hull_01_dm')));
  await expect(details.locator('dl')).toContainText('“接触”-5 嵌入式爆炸反应装甲');
  const t90 = 'ussr_t_90m_2020';
  await page.goto(origin + '/models/?t=' + t90);
  await button('装甲').click();
  const exterior = page.locator('.ground-inspection [data-exterior="' + t90 + '"]');
  await expect(exterior).toBeVisible({ timeout: 45000 });
  await button('正面').click();
  await canvas.scrollIntoViewIfNeeded();
  const t90Box = await canvas.boundingBox();
  const front = { x: .50 * t90Box.width, y: .54 * t90Box.height };
  await canvas.click({ position: front });
  await expect(details.locator('dl')).toContainText('游戏材质');
  await button('隐藏外罩').click();
  await expect(button('隐藏外罩')).toHaveAttribute('aria-pressed', 'true');
  await expect(exterior).toHaveCount(0);
  await canvas.click({ position: front });
  const modules = page.getByRole('combobox', { name: '爆反部件' });
  const moduleId = await modules.inputValue();
  const { parts: t90Parts } = JSON.parse(await readFile(`Data${path}/mesh/${t90}.json`, 'utf8'));
  await expect(modules).toHaveValue(String(t90Parts.findIndex(part => part.n === 'ex_era_hull_09_dm')));
  await expect(details.locator('dl')).toContainText('“化石”爆炸反应装甲');
  await expectProtection(t90Parts.find(part => part.n === 'ex_era_hull_09_dm'));
  await button('隐藏此部件').click();
  await expect(modules.locator('option[value="' + moduleId + '"]')).toHaveCount(0);
  await canvas.click({ position: front });
  await expect(modules).not.toHaveValue(moduleId);
  await button('恢复全部部件').click();
  await expect(button('隐藏外罩')).toHaveAttribute('aria-pressed', 'false');
  await expect(exterior).toBeVisible();
  await canvas.click({ position: front });
  await expect(details.locator('dl')).toContainText('游戏材质');
  await button('隐藏外罩').click();
  await button('内构').click();
  await button('装甲').click();
  await expect(button('隐藏外罩')).toHaveAttribute('aria-pressed', 'false');
  await expect(exterior).toBeVisible();
  for (const [vehicle, part, label] of [
    ['ussr_t_80bvm', 'ex_armor_turret_r_03_dm', '“化石”爆炸反应装甲'],
    ['cn_oplot_t', 'ex_armor_body_r_23_dm', 'Duplet 爆反'],
    ['us_m1a2_sep2_abrams', 'ex_decor_r_08_dm', 'ARAT 爆反'],
    ['uk_challenger_2_tes', 'ex_era_hull_34_dm', 'Armor Shield R'],
    ['germ_schutzenpanzer_puma', 'ex_era_hull_24_dm', '游戏未提供名称'],
  ]) {
    const { parts } = JSON.parse(await readFile(`Data${path}/mesh/${vehicle}.json`, 'utf8'));
    const index = parts.findIndex(item => item.n === part);
    expect(index, vehicle).toBeGreaterThanOrEqual(0);
    await page.goto(origin + '/models/?t=' + vehicle, { waitUntil: 'domcontentloaded' });
    await button('装甲').click();
    await outside.selectOption(String(index), { timeout: 45000 });
    await expect(details.locator('dl'), vehicle).toContainText(label);
    await expect(details, vehicle).not.toContainText(/_dm\b|\bERA_\w+|爆炸反应装甲（M60）/);
  }
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await phone.goto(origin + '/models/?t=' + fixture.id);
  await phone.getByRole('button', { name: '内构', exact: true }).tap();
  await expect(phone.getByRole('combobox', { name: '内部部件' })).toBeVisible({ timeout: 45000 });
  expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
  console.log('Verified T-90M ERA picks behind covers, part hiding and restoration, textured picking, ERA labels, interior and mobile layout.');
} finally {
  await browser.close();
}
