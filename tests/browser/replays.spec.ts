import { expect, test, type Route } from '@playwright/test';

// The overall vehicle statistics also request the site's stored history for the
// same player; answer it separately so it cannot overwrite the main query.
const fulfillHistory = (route: Route, params: URLSearchParams) =>
  params.get('history') === '1' &&
  route.fulfill({
    json: { nickname: params.get('nickname'), total: 0, since: null, battles: [] },
  });

for (const mobile of [false, true])
  test(`Assault AI aircraft are separate from player kills on ${mobile ? 'mobile' : 'desktop'}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: 900 });
    await page.route('**/api/replays?**', (route) =>
      route.fulfill({
        json: {
          nickname: 'popPower',
          fetchedAt: '2026-10-05T09:00:00Z',
          items: [
            {
              id: '8278619900506066876',
              mission: '[Tank Assault] Maginot Line',
              startTime: 1791182482,
              duration: 1106,
              mode: 'arcade',
              vehicleType: '',
              url: 'https://warthunder.com/en/tournament/replay/8278619900506066876',
            },
          ],
          battlePerformances: [
            {
              status: 'available',
              replayId: '8278619900506066876',
              kills: 0,
              airKills: 0,
              groundKills: 0,
              navalKills: 0,
              aiKills: 18,
              aiAirKills: 18,
              aiGroundKills: 0,
              aiNavalKills: 0,
              assists: 0,
              score: 656,
              deaths: 2,
              captures: 0,
              teamRank: 10,
              teamPlayers: 10,
              outcome: 'victory',
              // Worked out by the server.
              pr: { value: 1620, byVehicle: {} },
            },
          ],
        },
      }),
    );
    await page.goto('/replays/?nickname=popPower');
    await page.getByRole('button', { name: '查询战绩', exact: true }).click();
    await expect(
      page
        .locator('.replay-stats > div')
        .filter({ has: page.getByText('玩家击杀', { exact: true }) })
        .locator('dd'),
    ).toHaveText('0');
    await expect(page.locator('.replay-stats-detail')).toContainText('AI 击杀 18');
    await expect(page.locator('.replay-stats-detail')).toContainText('其中空中 AI 18');
    // The PR the server sent.
    await expect(page.locator('.replay-pr dd')).toHaveText('1620');
    // Only the result is shown, not how it is counted.
    await expect(page.locator('.replay-pr')).not.toHaveAttribute('title', /.+/);
    await expect(page.getByText('击杀 AI ×18')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });

for (const count of [1, 5, 10, 20, 50, 100]) {
  test(`available-only checkbox honors ${count} battles and can be turned off`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: count === 20 ? 390 : 1440, height: 900 });
    let lastParams: URLSearchParams;
    await page.route('**/api/replays?**', (route) => {
      const params = new URL(route.request().url()).searchParams;
      const history = fulfillHistory(route, params);
      if (history) return history;
      lastParams = params;
      const filtered = params.get('onlyWithPerformance') === '1';
      const items = Array.from({ length: count }, (_, i) => ({
        id: String(i + 1),
        mission: '[Operation] Denmark',
        startTime: 1790928840 - i,
        duration: 60,
        mode: 'realistic',
        vehicleType: 'aircraft',
        roomBattleRating: 13,
        playerCountries: ['usa'],
        url: `https://warthunder.com/en/tournament/replay/${i + 1}`,
      }));
      return route.fulfill({
        json: {
          nickname: 'popPower',
          fetchedAt: '2026-10-04T09:00:00Z',
          items,
          ...(filtered
            ? {
                performanceFilter: { requested: count, scanned: count + 2, stopped: 'enough' },
                battlePerformances: items.map((item) => ({
                  status: 'available',
                  replayId: item.id,
                  score: 0,
                  kills: 0,
                  assists: 0,
                  deaths: 0,
                  captures: 0,
                  teamRank: 1,
                  teamPlayers: 16,
                  airKills: 0,
                  groundKills: 0,
                  navalKills: 0,
                  aiKills: 0,
                })),
              }
            : {}),
        },
      });
    });
    await page.goto('/replays/');
    const checkbox = page.getByRole('checkbox', { name: '只查看有战绩的对局' });
    await expect(checkbox).not.toBeChecked();
    await page.getByLabel('玩家昵称', { exact: true }).fill('popPower');
    await page.getByLabel('最近场数').selectOption(String(count));
    await checkbox.check();
    await page.getByRole('button', { name: '查询回放', exact: true }).click();
    await expect(page.locator('.replay-stats')).toHaveCount(count);
    await expect(page.locator('.replay-card')).toHaveCount(count);
    expect(lastParams!.get('onlyWithPerformance')).toBe('1');
    expect(lastParams!.get('limit')).toBe(String(count));
    if (count === 1 || count === 20)
      await page.screenshot({
        path: `artifacts/replays/filter-${count === 20 ? 'mobile' : 'desktop'}.png`,
        fullPage: true,
      });
    await checkbox.uncheck();
    await page.getByRole('button', { name: '查询回放', exact: true }).click();
    await expect(page.locator('.replay-stats')).toHaveCount(0);
    expect(lastParams!.get('onlyWithPerformance')).toBeNull();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('available-only query shows actual shortfall rather than claiming the requested count', async ({
  page,
}) => {
  await page.route('**/api/replays?**', (route) =>
    route.fulfill({
      json: {
        nickname: 'popPower',
        fetchedAt: '2026-10-04T09:00:00Z',
        items: [],
        performanceFilter: { requested: 10, scanned: 100, stopped: 'scan_limit' },
      },
    }),
  );
  await page.goto('/replays/');
  await page.getByLabel('玩家昵称', { exact: true }).fill('popPower');
  await page.getByRole('checkbox', { name: '只查看有战绩的对局' }).check();
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('找到 0 局');
  await expect(page.getByRole('status')).toContainText('未补足所选的 10 局');
  await expect(page.getByText('暂未找到有战绩的对局，可取消勾选查看回放。')).toBeVisible();
});

test('replay form displays query results and exact official link', async ({ page }) => {
  let params: URLSearchParams | undefined;
  await page.route('**/api/replays?**', async (route) => {
    const query = new URL(route.request().url()).searchParams;
    const history = fulfillHistory(route, query);
    if (history) return history;
    params = query;
    await route.fulfill({
      json: {
        nickname: 'popPower',
        fetchedAt: '2026-10-02T09:00:00Z',
        items: [
          {
            id: '18446744073709551614',
            mission: '[Operation] Denmark',
            roomBattleRating: 13,
            playerCountries: ['usa'],
            startTime: 1790928840,
            duration: 1356,
            mode: 'arcade',
            vehicleType: 'tank',
            url: 'https://warthunder.com/en/tournament/replay/18446744073709551614',
          },
        ],
      },
    });
  });
  await page.goto('/replays/');
  await page.getByLabel('玩家昵称', { exact: true }).fill('popPower');
  await page.getByLabel('最近场数').selectOption('5');
  await page.getByRole('button', { name: '查询回放' }).click();
  await expect(page.getByRole('heading', { name: '【军事行动】丹麦', exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: '【军事行动】丹麦', exact: true }),
  ).toHaveAttribute('title', '[Operation] Denmark');
  await expect(page.locator('.replay-card')).toContainText('00:22:36');
  await expect(page.locator('.replay-card')).toContainText('陆战');
  await expect(page.locator('.replay-room-rating')).toHaveText('分房权重 13.0');
  await expect(page.locator('.replay-country')).toHaveText('美国');
  await expect(page.locator('.replay-country img')).toBeVisible();
  const sizes = await page
    .locator('.replay-mission-row')
    .evaluate((row) => [
      getComputedStyle(row.querySelector('h3')!).fontSize,
      getComputedStyle(row.querySelector('small')!).fontSize,
    ]);
  expect(parseFloat(sizes[1])).toBeLessThan(parseFloat(sizes[0]));
  await expect(page.getByRole('link', { name: '打开回放' })).toHaveAttribute(
    'href',
    'https://warthunder.com/en/tournament/replay/18446744073709551614',
  );
  expect(params!.get('limit')).toBe('5');
  expect(params!.get('nickname')).toBe('popPower');
  expect(params!.get('details')).toBe('1');
  await page.screenshot({ path: 'artifacts/replays/results-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.replay-country img')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/replays/metadata-mobile.png', fullPage: true });
});
test('failed login shows an error rather than claiming the player has no replays', async ({
  page,
}) => {
  await page.route('**/api/replays?**', (route) =>
    route.fulfill({
      status: 503,
      json: { error: '官网登录态已过期，请维护者重新登录并更新配置。' },
    }),
  );
  await page.goto('/replays/?nickname=popPower');
  await expect(page.getByLabel('玩家昵称', { exact: true })).toHaveValue('popPower');
  await page.getByRole('button', { name: '查询回放' }).click();
  await expect(page.getByRole('alert')).toContainText('官网登录态已过期');
  await expect(page.getByText('暂未找到该昵称的回放', { exact: false })).not.toBeVisible();
});

for (const mobile of [false, true])
  test(`latest battle scoreboard and separate AI kills (${mobile ? 'mobile dark' : 'desktop'})`, async ({
    page,
  }) => {
    if (mobile) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ colorScheme: 'dark' });
    }
    let params: URLSearchParams | undefined;
    await page.route('**/api/replays?**', (route) => {
      const query = new URL(route.request().url()).searchParams;
      const history = fulfillHistory(route, query);
      if (history) return history;
      params = query;
      return route.fulfill({
        json: {
          nickname: 'popPower',
          fetchedAt: '2026-10-04T09:00:00Z',
          items: [
            {
              id: '8278619900505222289',
              mission: '[Domination] Normandy',
              startTime: 1791038071,
              duration: 439,
              mode: 'realistic',
              vehicleType: 'tank',
              url: 'https://warthunder.com/en/tournament/replay/8278619900505222289',
            },
          ],
          latestBattle: {
            status: 'available',
            replayId: '8278619900505222289',
            userId: '206671514',
            gameVersion: '2.59.0.44',
            kills: 2,
            assists: 1,
            score: 1116,
            deaths: 4,
            captures: null,
            teamRank: 6,
            teamPlayers: 16,
            airKills: 0,
            groundKills: 2,
            navalKills: 0,
            aiKills: 0,
            team: 1,
          },
        },
      });
    });
    await page.goto('/replays/');
    await page.getByLabel('玩家昵称', { exact: true }).fill('popPower');
    await page.getByRole('button', { name: '查询战绩' }).click();
    const stats = page.getByRole('region', { name: '本局战绩' });
    await expect(stats).toBeVisible();
    await expect(
      stats
        .locator('div')
        .filter({ has: page.getByText('分数', { exact: true }) })
        .last(),
    ).toContainText('1116');
    await expect(stats).toContainText('6 / 16');
    await expect(stats).toContainText('AI 击杀 0');
    await expect(
      stats
        .locator('div')
        .filter({ has: page.getByText('占领', { exact: true }) })
        .last(),
    ).toContainText('未提供');
    expect(params!.get('performance')).toBe('all');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `artifacts/replays/performance-${mobile ? 'mobile-dark' : 'desktop'}.png`,
      fullPage: true,
    });
  });

test('unavailable results preserve replay link without inventing a scoreboard', async ({
  page,
}) => {
  await page.route('**/api/replays?**', (route) =>
    route.fulfill({
      json: {
        nickname: 'popPower',
        fetchedAt: '2026-10-04T09:00:00Z',
        items: [
          {
            id: '1',
            mission: 'Normandy',
            startTime: 1791038071,
            duration: 439,
            mode: 'realistic',
            vehicleType: 'tank',
            url: 'https://warthunder.com/en/tournament/replay/1',
          },
        ],
        latestBattle: {
          status: 'unavailable',
          replayId: '1',
          reason: '此回放的结算格式暂不支持。',
        },
      },
    }),
  );
  await page.goto('/replays/?nickname=popPower');
  await page.getByRole('button', { name: '查询战绩' }).click();
  await expect(page.getByRole('status')).toContainText('结算格式暂不支持');
  await expect(page.getByRole('link', { name: '打开回放' })).toBeVisible();
  await expect(page.locator('.replay-stats')).toHaveCount(0);
});

for (const count of [1, 5, 10, 20])
  test(`battle count ${count} is shared with replay selection and each card shows its own result`, async ({
    page,
  }) => {
    let requested = 0;
    await page.route('**/api/replays?**', (route) => {
      const params = new URL(route.request().url()).searchParams;
      const history = fulfillHistory(route, params);
      if (history) return history;
      requested = Number(params.get('limit'));
      expect(params.get('performance')).toBe('all');
      const items = Array.from({ length: requested }, (_, index) => ({
        id: String(index + 1),
        mission: `Map ${index + 1}`,
        startTime: 1791038071 - index * 1000,
        duration: 439,
        mode: 'realistic',
        vehicleType: 'tank',
        url: `https://warthunder.com/en/tournament/replay/${index + 1}`,
      }));
      return route.fulfill({
        json: {
          nickname: 'popPower',
          fetchedAt: '2026-10-04T09:00:00Z',
          items,
          battlePerformances: items.map((item, index) =>
            index === 1
              ? { status: 'unavailable', replayId: item.id, reason: '本局结算暂未提供。' }
              : {
                  status: 'available',
                  replayId: item.id,
                  kills: index + 1,
                  assists: 1,
                  score: 1000 + index,
                  deaths: 2,
                  captures: 0,
                  teamRank: 6,
                  teamPlayers: 16,
                  airKills: 0,
                  groundKills: index + 1,
                  navalKills: 0,
                  aiKills: 0,
                },
          ),
        },
      });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/replays/?nickname=popPower');
    await page.getByLabel('最近场数').selectOption(String(count));
    await page.getByRole('button', { name: '查询战绩', exact: true }).click();
    await expect(page.locator('.replay-card')).toHaveCount(count);
    await expect(page.getByRole('region', { name: '本局战绩' })).toHaveCount(count);
    expect(requested).toBe(count);
    await expect(page.locator('.replay-card').first()).toContainText('1000');
    if (count > 1)
      await expect(page.locator('.replay-card').nth(1)).toContainText('本局结算暂未提供');
    if (count > 2) await expect(page.locator('.replay-card').nth(2)).toContainText('1002');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });

test('lineup-based room estimates remain distinct from confirmed weights beside the map title', async ({
  page,
}) => {
  await page.route('**/api/replays?**', (route) =>
    route.fulfill({
      json: {
        nickname: 'popPower',
        fetchedAt: '2026-10-04T09:00:00Z',
        items: [
          {
            id: '1',
            mission: '[Domination #1] Mozdok',
            startTime: 1791028191,
            duration: 577,
            mode: 'realistic',
            vehicleType: 'tank',
            url: 'https://warthunder.com/en/tournament/replay/1',
            roomBattleRating: 13,
            roomBattleRatingEstimated: true,
            playerCountries: ['usa'],
          },
        ],
      },
    }),
  );
  await page.goto('/replays/');
  await page.getByLabel('玩家昵称', { exact: true }).fill('popPower');
  await page.getByRole('button', { name: '查询回放', exact: true }).click();
  await expect(page.locator('.replay-room-rating')).toHaveText('分房权重约 13.0');
  await expect(page.locator('.replay-room-rating')).toHaveAttribute('title', /阵容调整差异/);
  await expect(page.locator('.replay-country')).toContainText('美国');
});

for (const dark of [false, true]) {
  test(`outcome badges distinguish victory, defeat and unknown on ${dark ? 'dark mobile' : 'light desktop'}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: dark ? 390 : 1440, height: 900 });
    await page.addInitScript((dark) => {
      localStorage.setItem('wt-theme', dark ? 'dark' : 'light');
    }, dark);
    await page.route('**/api/replays?**', (route) =>
      route.fulfill({
        json: {
          nickname: 'popPower',
          fetchedAt: '2026-10-04T09:00:00Z',
          items: [1, 2, 3].map((n) => ({
            id: String(n),
            mission: '[Domination #1] Mozdok',
            startTime: 1791028191,
            duration: 577,
            mode: 'realistic',
            vehicleType: 'tank',
            url: `https://warthunder.com/en/tournament/replay/${n}`,
          })),
          battlePerformances: ['victory', 'defeat', 'unknown'].map((outcome, i) => ({
            status: 'available',
            replayId: String(i + 1),
            outcome,
            sortieVehicles:
              i === 0
                ? [
                    { id: 'av_8a', name: 'AV-8A' },
                    { id: 'jp_type_10', name: '10 式战车' },
                  ]
                : i === 1
                  ? [{ id: 'jp_leopard_2ri', name: '豹 2RI' }]
                  : [],
            sortieVehiclesComplete: i === 0,
            ...(i === 0
              ? { outcomeReason: '达到回放记录的 25 分钟限时，本队 5988，对方 2404。' }
              : {}),
            kills: 8,
            score: 3268,
            assists: 1,
            deaths: 5,
            captures: 1,
            teamRank: 1,
            teamPlayers: 15,
            airKills: 0,
            groundKills: 8,
            navalKills: 0,
            aiKills: 0,
          })),
        },
      }),
    );
    await page.goto('/replays/');
    await page.getByLabel('玩家昵称', { exact: true }).fill('popPower');
    await page.getByRole('button', { name: '查询战绩', exact: true }).click();
    await expect(page.locator('.replay-outcome')).toHaveText(['胜利', '失败', '胜负无法确认']);
    await expect(page.locator('.replay-sorties').first()).toContainText('AV-8A');
    await expect(page.locator('.replay-sorties').first()).toContainText('10 式战车');
    await expect(page.locator('.replay-sorties').nth(1)).toContainText('已确认部分');
    await expect(page.locator('.replay-sorties').nth(2)).toContainText('暂无法确认');
    await expect(page.locator('.replay-outcome-victory')).toHaveAttribute(
      'title',
      /25 分钟.*5988.*2404/,
    );
    await expect(page.locator('.replay-outcome-unknown')).toHaveAttribute(
      'title',
      /不足以确认胜负/,
    );
    await expect(page.locator('.replay-room-rating').first()).toHaveAttribute(
      'title',
      /缺少可验证/,
    );
    const colors = await page
      .locator('.replay-outcome')
      .evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).backgroundColor));
    expect(new Set(colors).size).toBe(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `artifacts/replays/v53-sorties-${dark ? 'dark-mobile' : 'light-desktop'}.png`,
      fullPage: true,
    });
  });
}

for (const mobile of [false, true])
  test(`arcade death notifications and both-zero explanation on ${mobile ? 'mobile' : 'desktop'}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: 900 });
    const id = '8278619900505433981';
    await page.route('**/api/replays?**', (route) => {
      const params = new URL(route.request().url()).searchParams;
      return route.fulfill({
        json: params.has('timeline')
          ? {
              replayId: id,
              status: 'available',
              scannedParts: 12,
              totalParts: 12,
              events: [
                {
                  timeMs: 172696,
                  kind: 'death',
                  label: '载具损失通知',
                  vehicle: { id: 'ef_2000_block_10', name: 'EF-2000' },
                  attackerVehicle: { id: 'su_25_558arz', name: '苏-25BM' },
                  attackerPlayer: 'recorded attacker',
                },
              ],
            }
          : {
              nickname: 'MarcusLavoie',
              fetchedAt: '2026-10-05T09:00:00Z',
              items: [
                {
                  id,
                  mission: '[Ground Strike ⋩] African Island, Crater',
                  startTime: 1791066403,
                  duration: 1041,
                  mode: 'arcade',
                  vehicleType: 'aircraft',
                  roomBattleRating: 14.3,
                  playerCountries: ['germany'],
                  url: `https://warthunder.com/en/tournament/replay/${id}`,
                },
              ],
              battlePerformances: [
                {
                  status: 'available',
                  replayId: id,
                  kills: 0,
                  airKills: 0,
                  groundKills: 0,
                  navalKills: 0,
                  aiKills: 0,
                  assists: 0,
                  deaths: 60,
                  score: 3024,
                  captures: 0,
                  teamRank: 3,
                  teamPlayers: 4,
                  outcome: 'defeat',
                  outcomeReason: '回放结束时双方票数均为 0，按双零失败规则显示。',
                  sortieVehicles: [],
                  sortieVehiclesComplete: false,
                },
              ],
            },
      });
    });
    await page.goto('/replays/?nickname=MarcusLavoie');
    await page.getByRole('button', { name: '查询战绩', exact: true }).click();
    await expect(page.locator('.replay-room-rating')).toHaveText('分房权重 14.3');
    await expect(page.locator('.replay-outcome')).toHaveText('失败');
    await expect(page.locator('.replay-outcome')).toHaveClass(/replay-outcome-defeat/);
    await expect(page.locator('.replay-outcome')).toHaveAttribute('title', /双方票数均为 0/);
    await expect(page.locator('.replay-stats')).toContainText('3 / 4');
    await expect(page.locator('.replay-stats')).toContainText('60');
    await expect(page.locator('.replay-sorties')).toContainText('暂无法确认');
    await page.getByRole('button', { name: '详细战绩', exact: true }).click();
    await expect(page.locator('.replay-sorties')).toContainText('EF-2000');
    await expect(page.locator('.replay-sorties')).not.toContainText('苏-25BM');
    await expect(page.getByText('载具损失通知', { exact: true })).toBeVisible();
    await expect(page.getByText('2 分 52 秒', { exact: true })).toBeVisible();
    await expect(page.locator('.replay-timeline-panel')).toContainText('死亡总数以结算为准');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `artifacts/replay-marcus/fixed-${mobile ? 'mobile' : 'desktop'}.png`,
      fullPage: true,
    });
  });

test('missing own vehicle stays unconfirmed despite score and opponent equipment; another player cannot inherit a prior sortie', async ({
  page,
}) => {
  await page.route('**/api/replays?**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    const nickname = params.get('nickname')!;
    return route.fulfill({
      json: params.has('timeline')
        ? {
            replayId: '1',
            status: 'available',
            scannedParts: 1,
            totalParts: 1,
            events: [
              {
                timeMs: 1000,
                kind: 'death',
                label: '载具损失通知',
                ...(nickname === 'first'
                  ? { vehicle: { id: 'ef_2000_block_10', name: 'EF-2000' } }
                  : {}),
                attackerVehicle: { id: 'su_25_558arz', name: '苏-25BM' },
                targetVehicle: { id: 'unrelated', name: '另一辆载具' },
              },
            ],
          }
        : {
            nickname,
            fetchedAt: '2026-10-05T09:00:00Z',
            items: [
              {
                id: '1',
                mission: 'Map',
                startTime: 1791066403,
                duration: 100,
                mode: 'arcade',
                vehicleType: 'aircraft',
                url: 'https://warthunder.com/en/tournament/replay/1',
              },
            ],
            battlePerformances: [
              {
                status: 'available',
                replayId: '1',
                kills: 0,
                airKills: 0,
                groundKills: 0,
                navalKills: 0,
                aiKills: 0,
                assists: 0,
                deaths: 1,
                score: 1000,
                captures: 0,
                teamRank: 1,
                teamPlayers: 4,
                outcome: 'defeat',
                sortieVehicles: [],
                sortieVehiclesComplete: false,
              },
            ],
          },
    });
  });
  await page.goto('/replays/?nickname=first');
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  await page.getByRole('button', { name: '详细战绩', exact: true }).click();
  await expect(page.locator('.replay-sorties')).toContainText('EF-2000');
  await page.getByLabel('玩家昵称', { exact: true }).fill('second');
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  await expect(page.locator('.replay-sorties')).toContainText('暂无法确认');
  await page.getByRole('button', { name: '详细战绩', exact: true }).click();
  await expect(page.locator('.replay-timeline-panel')).toContainText('载具损失通知');
  await expect(page.locator('.replay-sorties')).not.toContainText('EF-2000');
  await expect(page.locator('.replay-sorties')).not.toContainText('苏-25BM');
  await expect(page.locator('.replay-sorties')).not.toContainText('另一辆载具');
  await expect(page.locator('.replay-sorties')).toContainText('暂无法确认');
  await expect(page.locator('.replay-stats')).toContainText('1000');
});
