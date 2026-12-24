import { expect, test } from '@playwright/test';

const battle = (replayId: string, startTime: number, outcome: string, used: [string, string][], kills: number, aiKills: number, deaths: number) => ({
  status: 'available', replayId, userId: '1', gameVersion: '2.59', startTime, mission: '[Domination] Poland', mode: 'realistic', vehicleType: 'tank',
  outcome, kills, airKills: 0, groundKills: kills, navalKills: 0, aiKills, assists: 1, deaths, score: 1000, captures: 0, team: 1, teamRank: 1, teamPlayers: 16,
  sortieVehicles: used.map(([id, name]) => ({ id, name })),
  sortieVehiclesComplete: true,
  // The server's PR (250 per ground kill, 90 per AI kill, 100 per assist without kill targets).
  pr: { value: kills * 250 + aiKills * 90 + 100, byVehicle: Object.fromEntries(used.map(([id]) => [id, kills * 250 + aiKills * 90 + 100])) },
});
const stored = [
  battle('1', 1790000000, 'victory', [['f_15a', 'F-15A']], 3, 2, 1),
  battle('2', 1790100000, 'defeat', [['f_15a', 'F-15A']], 1, 0, 1),
  battle('3', 1790200000, 'victory', [['us_m1a2_sep2_abrams', 'M1A2 SEP V2']], 5, 0, 0),
];
const recent = battle('4', 1790300000, 'victory', [['ah_64d', 'AH-64D']], 2, 1, 1);

for (const mobile of [false, true])
  test(`player data lists every vehicle with its battles, wins and kills (${mobile ? 'mobile' : 'desktop'})`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: 900 });
    let synced = false,
      parsed = 0;
    await page.route('**/api/replays?**', (route) => {
      const params = new URL(route.request().url()).searchParams;
      if (params.has('timeline')) parsed++;
      if (params.get('history') === '1')
        return route.fulfill({ json: { nickname: 'popPower', total: 3, since: 1790000000, battles: synced ? [...stored, recent] : stored } });
      if (params.get('stream') === '1') {
        synced = true;
        return route.fulfill({
          json: {
            nickname: 'popPower', fetchedAt: '2026-10-11T00:00:00Z',
            items: [{ id: '4', mission: '[Domination] Poland', startTime: 1790300000, duration: 600, mode: 'realistic', vehicleType: 'tank', url: 'https://warthunder.com/en/tournament/replay/4' }],
            battlePerformances: [recent],
          },
        });
      }
      return route.fulfill({ status: 404, json: { error: 'none' } });
    });
    await page.goto('/player/');
    // Phones keep the site links in the collapsed menu.
    if (!mobile) await expect(page.getByRole('link', { name: '玩家数据' }).first()).toHaveAttribute('aria-current', 'page');
    await page.getByLabel('玩家昵称').fill('popPower');
    await page.getByRole('button', { name: '查询', exact: true }).click();
    await expect(page).toHaveURL(/\/player\/\?nickname=popPower/);
    const data = page.getByRole('region', { name: '玩家数据' });
    // The newest battle arrives with the sync.
    await expect(data.locator('h2')).toContainText('本站保存 4 局');
    await expect(page.locator('.player-status')).toContainText('已同步最近 1 局');
    await expect(data.locator('.player-totals')).toContainText('75.0%');
    await expect(data.locator('.player-totals')).toContainText('3 胜 / 1 负');
    const rows = data.locator('tbody tr');
    await expect(rows).toHaveCount(3);
    // Most battles first: the F-15A (2 battles, 1 win, 4 kills, 2 AI kills, 2 deaths), as in the game.
    await expect(data.locator('thead th')).toHaveText(['#', '国家', '等级', '载具', '胜利', '对局', '胜率', '场均 PR', '死亡', '空中击杀', '地面击杀', '海上击杀', '击杀 AI']);
    // Rank from the tech tree file; the scoreboard puts these kills on the ground.
    // The F-15A's PR from the server, (1030 + 350) / 2 battles.
    await expect(rows.first().locator('td')).toHaveText(['1', '', '8', 'F-15A', '1', '2', '50%', '690', '2', '0', '4', '0', '2']);
    await expect(data.locator('.player-totals')).toContainText('场均 PR855');
    await expect(rows.first().locator('img.player-flag')).toHaveAttribute('alt', '美国');
    // Sorting by kills puts the M1A2 first; the helicopter filter shows the AH-64D only.
    await data.getByRole('button', { name: '地面击杀' }).click();
    await expect(rows.first()).toContainText('M1A2 SEP V2');
    await data.getByRole('group', { name: '载具类型' }).getByRole('button', { name: '直升机' }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('AH-64D');
    await data.getByRole('group', { name: '载具类型' }).getByRole('button', { name: '全部' }).click();
    await data.getByLabel('筛选载具').fill('f15');
    await expect(rows).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // The page never parses replays.
    expect(parsed).toBe(0);
    expect(errors).toEqual([]);
  });

test('an unknown player shows that the site has no battles yet', async ({ page }) => {
  await page.route('**/api/replays?**', (route) =>
    new URL(route.request().url()).searchParams.get('history') === '1'
      ? route.fulfill({ json: { nickname: 'nobody', total: 0, since: null, battles: [] } })
      : route.fulfill({ json: { nickname: 'nobody', fetchedAt: '2026-10-11T00:00:00Z', items: [] } }),
  );
  await page.goto('/player/?nickname=nobody');
  await expect(page.getByRole('region', { name: '玩家数据' })).toContainText('未找到该昵称的对局记录');
  await expect(page.locator('.player-status')).toHaveCount(0);
});

test.describe('time range', () => {
  test.use({ timezoneId: 'UTC' });
  test('the time range narrows totals and vehicles and stays in the address', async ({ page }) => {
    await page.clock.setFixedTime(new Date((1790300000 + 3600) * 1000));
    await page.route('**/api/replays?**', (route) =>
      new URL(route.request().url()).searchParams.get('history') === '1'
        ? route.fulfill({ json: { nickname: 'popPower', total: 4, since: 1790000000, battles: [...stored, recent] } })
        : route.fulfill({ json: { nickname: 'popPower', fetchedAt: '2026-10-11T00:00:00Z', items: [] } }),
    );
    await page.goto('/player/?nickname=popPower');
    const data = page.getByRole('region', { name: '玩家数据' });
    const ranges = data.getByRole('group', { name: '时间范围' });
    const rows = data.locator('tbody tr');
    await expect(rows).toHaveCount(3);
    // The last day holds only the AH-64D battle; the header still counts every stored battle.
    await ranges.getByRole('button', { name: '近 1 天' }).click();
    await expect(page).toHaveURL(/days=1/);
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('AH-64D');
    await expect(data.locator('.player-range-count')).toHaveText('所选时间内 1 局');
    await expect(data.locator('h2')).toContainText('本站保存 4 局');
    await ranges.getByRole('button', { name: '近 3 天' }).click();
    await expect(data.locator('.player-totals')).toContainText('2 胜 / 1 负');
    // Custom dates are whole days: Sep 21–22 holds both F-15A battles.
    await ranges.getByRole('button', { name: '自定义' }).click();
    await data.getByLabel('开始日期').fill('2026-09-21');
    await data.getByLabel('结束日期').fill('2026-09-22');
    await expect(page).toHaveURL(/from=2026-09-21&to=2026-09-22/);
    await expect(rows).toHaveCount(1);
    await expect(rows.first().locator('td').nth(5)).toHaveText('2');
    await data.getByLabel('开始日期').fill('2026-09-26');
    await data.getByLabel('结束日期').fill('2026-09-27');
    await expect(data).toContainText('所选时间内没有对局');
    // The address restores the range.
    await page.goto('/player/?nickname=popPower&days=3');
    await expect(ranges.getByRole('button', { name: '近 3 天' })).toHaveAttribute('aria-pressed', 'true');
    await expect(rows).toHaveCount(3);
    await expect(data.locator('.player-range-count')).toHaveText('所选时间内 3 局');
  });
});
