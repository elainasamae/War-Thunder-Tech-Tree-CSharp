import { expect, test } from '@playwright/test';

// Nation, vehicle and date filters go to the query, survive in the address, and narrow the
// overall statistics drawn from the site's stored battles too.
test('nation / vehicle / date filters are sent, kept in the address and narrow stored statistics', async ({ page }) => {
  let query: URLSearchParams | null = null;
  const battle = (id: string, startTime: number, countries: string[], vehicles: string[]) => ({
    status: 'available',
    replayId: id,
    startTime,
    kills: 2,
    airKills: 2,
    groundKills: 0,
    navalKills: 0,
    aiKills: 0,
    assists: 0,
    score: 500,
    deaths: 1,
    captures: 0,
    teamRank: 1,
    teamPlayers: 16,
    playerCountries: countries,
    usedVehicles: vehicles.map((v) => ({ id: v, name: v })),
    sortieVehicles: vehicles.map((v) => ({ id: v, name: v })),
    sortieVehiclesComplete: true,
  });
  const now = Math.floor(Date.now() / 1000);
  await page.route('**/api/replays?**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get('history') === '1')
      return route.fulfill({
        json: {
          nickname: 'popPower',
          total: 3,
          since: now - 40 * 86400,
          battles: [
            battle('1', now - 3600, ['ussr'], ['su_30sm2']),
            battle('2', now - 7200, ['usa'], ['f_15c_msip2']),
            battle('3', now - 30 * 86400, ['ussr'], ['su_30sm2']),
          ],
        },
      });
    query = params;
    return route.fulfill({
      json: {
        nickname: 'popPower',
        fetchedAt: new Date().toISOString(),
        items: [
          {
            id: '1',
            mission: '[Domination] Sinai',
            startTime: now - 3600,
            duration: 900,
            mode: 'aircraft_realistic',
            vehicleType: 'aircraft',
            url: 'https://warthunder.com/en/tournament/replay/1',
          },
        ],
        battlePerformances: [battle('1', now - 3600, ['ussr'], ['su_30sm2'])],
      },
    });
  });
  await page.goto('/replays/?nickname=popPower');
  await page.getByRole('button', { name: '苏联' }).click();
  await page.getByLabel('按载具筛选').fill('su_30');
  await page.getByRole('button', { name: '近 7 天' }).click();
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  await expect(page.locator('.replay-card')).toHaveCount(1);
  expect(query!.get('country')).toBe('ussr');
  expect(query!.get('vehicle')).toBe('su_30');
  const from = Number(query!.get('from')),
    to = Number(query!.get('to'));
  expect(to - from).toBeGreaterThan(6 * 86400);
  // A week across a daylight-saving change (late October) is an hour longer.
  expect(to - from).toBeLessThan(7 * 86400 + 3600);
  await expect(page).toHaveURL(/country=ussr/);
  await expect(page).toHaveURL(/vehicle=su_30/);
  // The stored F-15C battle and the month-old one are outside the filter.
  const aggregate = page.getByRole('region', { name: '整体载具统计' });
  await expect(aggregate).toContainText('按筛选：苏联');
  await expect(aggregate).toContainText('本站累计 1 局符合条件的战绩');
  // Clearing resets every filter.
  await page.getByRole('button', { name: '清除筛选' }).click();
  await expect(page.getByRole('button', { name: '全部', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('按载具筛选')).toHaveValue('');
});
