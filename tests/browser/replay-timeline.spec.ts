import { expect, test } from '@playwright/test';

for (const mobile of [false, true])
  test(`detail timeline loads on demand and preserves per-card identity (${mobile ? 'mobile dark' : 'desktop'})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: 900 });
    if (mobile) await page.emulateMedia({ colorScheme: 'dark' });
    let detailRequests = 0;
    await page.route('**/api/replays?**', async (route) => {
      const params = new URL(route.request().url()).searchParams;
      if (params.has('timeline')) {
        detailRequests++;
        expect(params.get('nickname')).toBe('popPower');
        return route.fulfill({
          json: {
            replayId: params.get('timeline'),
            status: 'available',
            scannedParts: 2,
            totalParts: 2,
            events:
              params.get('timeline') === '1'
                ? [
                    { timeMs: 60000, kind: 'capture', label: '占领一个据点' },
                    {
                      timeMs: 120000,
                      kind: 'kill',
                      label: '击毁一个目标',
                      vehicle: { id: 'jp_type_10', name: '10 式战车' },
                      weapon: { id: '120mm_type_10', name: '10 式' },
                      targetVehicle: { id: 'ussr_t_90m_2020', name: 'T-90M' },
                      targetPlayer: 'Mx_gricks',
                    },
                    { timeMs: 121000, kind: 'kill', label: '击毁一个目标' },
                  ]
                : [{ timeMs: 180000, kind: 'critical', label: '重创一个目标' }],
          },
        });
      }
      return route.fulfill({
        json: {
          nickname: 'popPower',
          fetchedAt: '2026-10-04T09:00:00Z',
          items: ['1', '2', '3'].map((id) => ({
            id,
            mission: '[Operation] Denmark',
            startTime: 1790928840,
            duration: 439,
            mode: 'realistic',
            vehicleType: 'tank',
            url: `https://warthunder.com/en/tournament/replay/${id}`,
          })),
          battlePerformances: ['1', '2', '3'].map((id) =>
            id === '3'
              ? { status: 'unavailable', replayId: id, reason: '此局结算暂不可用。' }
              : {
                  status: 'available',
                  replayId: id,
                  kills: 1,
                  assists: 0,
                  score: 500,
                  deaths: 1,
                  captures: 1,
                  teamRank: 1,
                  teamPlayers: 16,
                  airKills: 0,
                  groundKills: 1,
                  navalKills: 0,
                  aiKills: 0,
                },
          ),
        },
      });
    });
    await page.goto('/replays/');
    await page.getByLabel('玩家昵称', { exact: true }).fill('popPower');
    await page.getByRole('button', { name: '查询战绩', exact: true }).click();
    const cards = page.locator('.replay-card');
    await expect(page.getByRole('button', { name: '详细战绩', exact: true })).toHaveCount(2);
    expect(detailRequests).toBe(0);
    await cards.nth(0).getByRole('button', { name: '详细战绩', exact: true }).click();
    await expect(cards.nth(0).getByRole('region', { name: '战绩时间线' })).toContainText(
      '1 分 00 秒',
    );
    await expect(cards.nth(0)).toContainText('占领一个据点');
    await expect(cards.nth(0)).toContainText('2 分 00 秒');
    await expect(cards.nth(0)).toContainText('10 式战车');
    await expect(cards.nth(0)).toContainText('武器／弹药');
    await expect(cards.nth(0)).toContainText('T-90M');
    await expect(cards.nth(0)).toContainText('Mx_gricks');
    await expect(cards.nth(0)).toContainText('目标载具未确认');
    await expect(cards.nth(0)).toContainText('回放未提供');
    await expect(cards.nth(1).getByRole('region', { name: '战绩时间线' })).toHaveCount(0);
    await page.screenshot({
      path: `artifacts/replays/timeline-${mobile ? 'mobile-dark' : 'desktop'}.png`,
      fullPage: true,
    });
    await cards.nth(0).getByRole('button', { name: '收起详细战绩', exact: true }).click();
    await cards.nth(0).getByRole('button', { name: '详细战绩', exact: true }).click();
    expect(detailRequests).toBe(1);
    await cards.nth(1).getByRole('button', { name: '详细战绩', exact: true }).click();
    await expect(cards.nth(1)).toContainText('3 分 00 秒');
    expect(detailRequests).toBe(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });

test('failed timeline download preserves scoreboard and replay link, and can be retried', async ({
  page,
}) => {
  let requestCount = 0;
  await page.route('**/api/replays?**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.has('timeline')) {
      requestCount++;
      return route.fulfill({
        json: {
          replayId: '1',
          status: requestCount === 1 ? 'unavailable' : 'partial',
          scannedParts: 1,
          totalParts: 2,
          reason:
            requestCount === 1
              ? '回放分段暂不可用，请稍后重试。'
              : '读取事件超时，下面仅显示已读取的记录。',
          events:
            requestCount === 1 ? [] : [{ timeMs: 120000, kind: 'kill', label: '击毁一个目标' }],
        },
      });
    }
    return route.fulfill({
      json: {
        nickname: 'popPower',
        fetchedAt: '2026-10-04T09:00:00Z',
        items: [
          {
            id: '1',
            mission: 'Denmark',
            startTime: 1790928840,
            duration: 439,
            mode: 'realistic',
            vehicleType: 'tank',
            url: 'https://warthunder.com/en/tournament/replay/1',
          },
        ],
        battlePerformances: [{ status: 'available', replayId: '1', kills: 2, score: 1116 }],
      },
    });
  });
  await page.goto('/replays/');
  await page.getByLabel('玩家昵称', { exact: true }).fill('popPower');
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  await page.getByRole('button', { name: '详细战绩', exact: true }).click();
  await expect(page.getByRole('region', { name: '战绩时间线' })).toContainText('暂不可用');
  await expect(page.getByRole('region', { name: '本局战绩' })).toContainText('1116');
  await expect(page.getByRole('link', { name: '打开回放' })).toBeVisible();
  await page.getByRole('button', { name: '重新读取' }).click();
  await expect(page.getByRole('region', { name: '战绩时间线' })).toContainText('2 分 00 秒');
  await expect(page.getByRole('region', { name: '战绩时间线' })).toContainText(
    '仅显示已读取的记录',
  );
});

test('gateway HTML during both scoreboard query and detail loading shows Chinese errors and supports retry', async ({
  page,
}) => {
  let query = 0,
    detail = 0;
  await page.route('**/api/replays?**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.has('timeline')) {
      detail++;
      if (detail === 1)
        return route.fulfill({
          status: 504,
          contentType: 'text/html',
          body: '<html>Gateway Time-out</html>',
        });
      return route.fulfill({
        json: {
          replayId: '1',
          status: 'available',
          events: [{ timeMs: 120000, kind: 'kill', label: '击毁一个目标' }],
        },
      });
    }
    query++;
    if (query === 1)
      return route.fulfill({
        status: 504,
        contentType: 'text/html',
        body: '<html>Gateway Time-out</html>',
      });
    return route.fulfill({
      json: {
        nickname: 'popPower',
        fetchedAt: '2026-10-04T09:00:00Z',
        items: [
          {
            id: '1',
            mission: 'Denmark',
            startTime: 1790928840,
            duration: 439,
            mode: 'realistic',
            vehicleType: 'tank',
            url: 'https://warthunder.com/en/tournament/replay/1',
          },
        ],
        battlePerformances: [{ status: 'available', replayId: '1', kills: 2, score: 1116 }],
      },
    });
  });
  await page.goto('/replays/');
  await page.getByLabel('玩家昵称', { exact: true }).fill('popPower');
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('读取回放超时');
  await expect(page.locator('body')).not.toContainText('The string did not match');
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  await page.getByRole('button', { name: '详细战绩', exact: true }).click();
  await expect(page.getByRole('region', { name: '战绩时间线' })).toContainText('读取回放超时');
  await expect(page.getByRole('region', { name: '本局战绩' })).toContainText('1116');
  await page.getByRole('button', { name: '重新读取' }).click();
  await expect(page.getByRole('region', { name: '战绩时间线' })).toContainText('2 分 00 秒');
});
