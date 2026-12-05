import { expect, test } from '@playwright/test';

const targets = {
  fighter: 0,
  attacker: 0,
  bomber: 0,
  helicopter: 0,
  ground: 0,
  naval: 0,
  unknown: 0,
};
const vehicles = [
  { id: 'f_15a', name: 'F-15A' },
  { id: 'f_15c', name: 'F-15C' },
];
// Kill classes are only read for replays the official archive still keeps (about two weeks), so the
// fixture's battles must stay recent.
const fetchedAt = new Date();
const startTime = Math.floor(fetchedAt.getTime() / 1000) - 3600;
const fixture = (nickname = 'popPower') => ({
  nickname,
  fetchedAt: fetchedAt.toISOString(),
  items: ['1', '2'].map((id) => ({
    id,
    mission: '[Operation] Denmark',
    startTime,
    duration: 60,
    mode: 'realistic',
    vehicleType: 'aircraft',
    url: `https://warthunder.com/en/tournament/replay/${id}`,
  })),
  battlePerformances: ['1', '2'].map((id, i) => ({
    status: 'available',
    replayId: id,
    userId: '1',
    gameVersion: '2.59',
    kills: i ? 2 : 3,
    airKills: i ? 2 : 3,
    groundKills: 0,
    navalKills: 0,
    aiKills: i ? 0 : 1,
    assists: 0,
    deaths: 1,
    score: 100,
    captures: 0,
    teamRank: 1,
    teamPlayers: 16,
    sortieVehicles: i ? vehicles : [vehicles[0]],
    sortieVehiclesComplete: true,
  })),
});
const timeline = (id: string) => ({
  replayId: id,
  status: 'available',
  events: [],
  scannedParts: 1,
  totalParts: 1,
  vehicleStats: {
    complete: true,
    vehicles:
      id === '1'
        ? [
            {
              ...vehicles[0],
              targets: { ...targets, fighter: 1, attacker: 1, bomber: 1 },
              aiKills: 1,
              deaths: 1,
            },
          ]
        : vehicles.map((v, i) => ({
            ...v,
            targets: { ...targets, fighter: 1 },
            aiKills: 0,
            deaths: i,
          })),
  },
});

for (const mobile of [false, true])
  test(`aggregate separates target classes and deduplicates model games (${mobile ? 'mobile' : 'desktop'})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: 900 });
    let scans = 0;
    await page.route('**/api/replays?**', (route) => {
      const id = new URL(route.request().url()).searchParams.get('timeline');
      if (id) scans++;
      return route.fulfill({ json: id ? timeline(id) : fixture() });
    });
    await page.goto('/replays/?nickname=popPower');
    await page.getByRole('button', { name: '查询战绩', exact: true }).click();
    const section = page.getByRole('region', { name: '整体载具统计' });
    await expect(section).toContainText('其中本次查询 2 局');
    await expect(section.locator('.replay-aggregate-totals')).toContainText('阵亡 2');
    await expect(section.locator('.replay-aggregate-totals')).toContainText('KD 2.50');
    // The per-vehicle table is collapsed until asked for.
    await expect(section.locator('table')).toHaveCount(0);
    await section.getByRole('button', { name: /展开各载具明细/ }).click();
    // Columns: games, kills, kills per game, deaths, KD, seven target classes, AI kills.
    await expect(section.locator('tbody tr').filter({ hasText: 'F-15A' }).locator('td')).toHaveText(
      ['2', '3', '1.50', '1', '3.00', '0', '0', '0', '0', '0', '0', '3', '1'],
    );
    await expect(section.locator('tbody')).toContainText('载具未确认的对局（待补全）');
    // Classification starts by itself once the query is in, without a click.
    await expect(section.getByRole('button', { name: '分类解析已完成' })).toBeDisabled();
    expect(scans).toBe(2);
    await expect(section.locator('tbody tr').filter({ hasText: 'F-15A' }).locator('td')).toHaveText(
      ['2', '4', '2.00', '1', '4.00', '2', '1', '1', '0', '0', '0', '0', '1'],
    );
    await expect(section.locator('tbody tr').filter({ hasText: 'F-15C' }).locator('td')).toHaveText(
      ['1', '1', '1.00', '1', '1.00', '1', '0', '0', '0', '0', '0', '0', '0'],
    );
    await expect(section.locator('tbody')).not.toContainText('载具未确认的对局（待补全）');
    await section.getByLabel('筛选载具').fill('F15');
    await expect(section).toContainText('匹配载具合计：2 局，玩家击杀 5，AI 击杀 1');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });

test('failed classification can retry and new query clears prior model statistics', async ({
  page,
}) => {
  let failed = true;
  await page.route('**/api/replays?**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    const id = params.get('timeline');
    if (id && failed) return route.fulfill({ status: 503, json: { error: 'retry' } });
    const result = fixture(params.get('nickname') || 'popPower');
    if (result.nickname === 'otherPlayer')
      result.battlePerformances.forEach((v) => {
        v.sortieVehicles = [{ id: 'su_25', name: '苏-25' }];
      });
    return route.fulfill({ json: id ? timeline(id) : result });
  });
  await page.goto('/replays/?nickname=popPower');
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  const section = page.getByRole('region', { name: '整体载具统计' });
  // The automatic run fails; the button retries.
  await expect(section).toContainText('2 局回放未完整读取，可再次补全');
  failed = false;
  await section.getByRole('button', { name: '补全击杀分类' }).click();
  await expect(section.getByRole('button', { name: '分类解析已完成' })).toBeDisabled();
  // The fixture's timelines (same replay ids) always report F-15s; keep them out of the second query
  // so only a leftover of the first query's model statistics could show one.
  failed = true;
  await page.getByLabel('玩家昵称', { exact: true }).fill('otherPlayer');
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  // The new player's statistics replace the old ones; open the (collapsed) table once they show.
  await expect(async () => {
    const expand = section.getByRole('button', { name: /展开各载具明细/ });
    if (await expand.count()) await expand.click();
    await expect(section.locator('tbody')).toContainText('苏-25', { timeout: 1000 });
  }).toPass();
  await expect(section.locator('tbody')).not.toContainText('F-15');
});

test('classification waits for a busy API and runs at most two timelines at a time', async ({
  page,
}) => {
  let active = 0,
    maximum = 0,
    attempts = 0,
    release = () => {};
  // Hold successful reads until the throttled one is retried, so the wait notice stays visible.
  const retried = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/replays?**', async (route) => {
    const id = new URL(route.request().url()).searchParams.get('timeline');
    if (!id) return route.fulfill({ json: fixture() });
    active++;
    maximum = Math.max(maximum, active);
    const attempt = ++attempts;
    if (attempt === 3) release();
    if (attempt !== 1) await retried;
    await new Promise((resolve) => setTimeout(resolve, 20));
    active--;
    if (attempt === 1)
      return route.fulfill({
        status: 429,
        headers: { 'Retry-After': '1' },
        json: { error: 'busy' },
      });
    return route.fulfill({ json: timeline(id) });
  });
  await page.goto('/replays/?nickname=popPower');
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  const section = page.getByRole('region', { name: '整体载具统计' });
  await expect(section).toContainText('1 秒后自动继续');
  await expect(section.getByRole('button', { name: '分类解析已完成' })).toBeDisabled();
  expect(maximum).toBe(2);
  expect(attempts).toBe(3);
});

test('stopping during rate-limit wait prevents another timeline request', async ({ page }) => {
  let attempts = 0;
  await page.route('**/api/replays?**', (route) => {
    if (!new URL(route.request().url()).searchParams.has('timeline'))
      return route.fulfill({ json: fixture() });
    attempts++;
    return route.fulfill({ status: 429, headers: { 'Retry-After': '1' }, json: { error: 'busy' } });
  });
  await page.goto('/replays/?nickname=popPower');
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  const section = page.getByRole('region', { name: '整体载具统计' });
  await expect(section).toContainText('1 秒后自动继续');
  // Both parallel readers are throttled before the stop.
  await expect.poll(() => attempts).toBe(2);
  await section.getByRole('button', { name: '停止统计' }).click();
  await expect(section).toContainText('已停止解析');
  await page.waitForTimeout(1100);
  expect(attempts).toBe(2);
});
