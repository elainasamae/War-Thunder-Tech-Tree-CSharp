import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Never contact the public feeds, mail provider or account services.
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.route('**/api/**', (route) => route.fulfill({ status: 503, json: {} }));
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
  page.on('pageerror', (error) => {
    throw error;
  });
});

test('market retries incomplete samples without marking them current', async ({ page }) => {
  let stage = 0;
  await page.route('**/api/market/overview', (route) =>
    route.fulfill({
      json: { status: stage === 0 ? {} : { lastRun: null, updating: false }, index: [] },
    }),
  );
  await page.route('**/api/market/items', (route) =>
    route.fulfill({ json: { items: stage === 1 ? [null] : [] } }),
  );
  await page.goto('/market/');
  const alert = page.getByRole('alert').filter({ hasText: '行情数据加载失败' });
  await expect(alert).toBeVisible();
  stage++;
  const request = page.waitForResponse('**/api/market/items');
  await alert.getByText('重新加载').click();
  await request;
  await expect(alert).toBeVisible();
  stage++;
  await alert.getByText('重新加载').click();
  await expect(alert).toHaveCount(0);
  await expect(page.locator('.market-table')).toBeVisible();
});

test('maps recover from empty data and normalize an unknown difficulty', async ({ page }) => {
  let ready = false;
  await page.route('**/maps/ground.json', (route) =>
    ready ? route.continue() : route.fulfill({ json: { maps: [] } }),
  );
  await page.goto('/map/?map=poland&mission=poland_dom&d=constructor');
  const error = page.locator('.maps-empty[role=alert]');
  await expect(error).toContainText('地图数据加载失败');
  ready = true;
  await error.getByRole('button').click();
  await expect(page.locator('.maps-capture')).toHaveCount(3);
  await expect(page).toHaveURL(/d=arcade/);
  ready = false;
  await page.route('**/maps/air-sim.json', (route) =>
    ready ? route.continue() : route.fulfill({ status: 503 }),
  );
  const air = page.getByRole('button', { name: '全真空战', exact: true });
  await air.click();
  await expect(error).toContainText('全真空战地图数据加载失败');
  ready = true;
  await page.getByRole('button', { name: '陆战', exact: true }).click();
  await air.click();
  await expect(page).toHaveURL(/type=air/);
  await expect(error).toHaveCount(0);
});

test('a pending replay cannot change the map after switching modes', async ({ page }) => {
  // Even if the network has already delivered the response, a late stream must not restore the old mode.
  let release!: () => void;
  const wait = new Promise<void>((done) => {
    release = done;
  });
  await page.route('**/api/replays/track?*', async (route) => {
    await wait;
    await route.fulfill({
      contentType: 'application/x-ndjson',
      body:
        JSON.stringify({
          result: {
            replayId: '123',
            mission: 'poland_dom',
            durationMs: 1,
            battleKind: 'ground',
            players: [{ name: 'Driver', slot: 1, lives: [] }],
          },
        }) + '\n',
    });
  });
  await page.goto('/map/?map=poland');
  await page.getByLabel('回放链接').fill('123');
  const started = page.waitForRequest('**/api/replays/track?*');
  await page.getByRole('button', { name: '查看走线' }).click();
  const request = await started;
  const finished = Promise.race([
    page.waitForEvent('requestfailed', (r) => r === request),
    page.waitForEvent('requestfinished', (r) => r === request),
  ]);
  await page.getByRole('button', { name: '全真空战', exact: true }).click();
  await expect(page).toHaveURL(/type=air/);
  release();
  await finished;
  await page.getByRole('button', { name: '陆战', exact: true }).click();
  await expect(page.getByRole('button', { name: '查看走线' })).toBeEnabled();
  await expect(page.getByLabel('选择玩家')).toHaveCount(0);
  await expect(page).not.toHaveURL(/replay=123/);
});

test('a malformed missile row is retryable and switching type preserves the rest of the URL', async ({
  page,
}) => {
  let ready = false;
  await page.route('**/air-to-air-ballistics.json', (route) =>
    ready
      ? route.continue()
      : route.fulfill({ json: { missiles: [{ id: 'broken', name: 'Incomplete' }] } }),
  );
  await page.goto('/missiles/?lang=zh#keep');
  const retry = page.locator('.load-error button');
  await expect(retry).toBeVisible();
  ready = true;
  await retry.click();
  await expect(page.getByRole('textbox', { name: '搜索导弹' })).toBeVisible();
  await page.locator('.category-tabs').getByText('地对空导弹').click();
  await expect(page).toHaveURL(/lang=zh&type=sam#keep/);
  await expect(page.getByRole('textbox', { name: '搜索导弹' })).toBeVisible();
});

test('3D chooses an available model and reset clears the aircraft and direction locks', async ({
  page,
}) => {
  await page.route('**/air-to-air-ballistics.json', async (route) => {
    const data = await (await route.fetch()).json();
    data.missiles = data.missiles
      .filter((m: { id: string }) => !['us_aim_120a', 'su_r_27er'].includes(m.id))
      .slice(0, 2);
    await route.fulfill({ json: data });
  });
  await page.route('**/aircraft-radars.json', (route) =>
    route.fulfill({
      json: {
        aircraft: [
          null,
          { id: 'broken' },
          {
            id: 'test',
            name: 'Test',
            radar: { name: 'Test', range: 10000, elevation: [-5, 5], azimuth: [-30, 30] },
          },
        ],
      },
    }),
  );
  await page.goto('/missiles/3d/');
  const missile = page.locator('#missile');
  await expect(missile.locator('optgroup').first().locator('option')).toHaveCount(2);
  // The selected value must be in the catalogue even after filtering out every name.
  await page.getByLabel('搜索三维导弹型号').fill('no-matching-model-12345');
  await expect(missile.locator('option')).toHaveCount(1);
  const initial = await missile.inputValue();
  await page.locator('#launch-aircraft').selectOption('test');
  await page.locator('.aim-axis.x').click();
  await page.locator('button.reset').click();
  await expect(page.locator('#launch-aircraft')).toHaveValue('');
  await expect(page.locator('.aim-axis.x')).toHaveAttribute('aria-pressed', 'false');
  await expect(missile).toHaveValue(initial);
});

test('shot page keeps the requested ammunition through a failed catalogue and retries the geometry index', async ({
  page,
}) => {
  let ready = false;
  await page.route('**/shot/targets.json', (route) =>
    ready ? route.continue() : route.fulfill({ json: { targets: [] } }),
  );
  await page.route('**/shot/geometry/index.json', (route) => route.fulfill({ json: {} }));
  await page.goto('/models/?r=Infinity&s=TestRound&groundView=armor');
  const failure = page.locator('.shot-empty[role=alert]');
  await expect(failure).toContainText('模拟数据加载失败');
  const params = new URL(page.url()).searchParams;
  expect(params.get('s')).toBe('TestRound');
  expect(params.get('r')).toBe('1000');
  ready = true;
  await failure.getByRole('button').click();
  const inspection = page.locator('.shot-scene-error');
  await expect(inspection).toContainText('分件数据加载失败');
  await page.route('**/shot/geometry/index.json', (route) =>
    route.fulfill({ json: { vehicles: [] } }),
  );
  await inspection.getByText('重试').click();
  await expect(inspection).toContainText('暂无可查看');
  await page.route('**/shot/geometry/index.json', route =>
    route.fulfill({ json: { vehicles: ['sw_leopard_2a6nl'] } }),
  );
  await page.route('**/shot/geometry/sw_leopard_2a6nl.json', route => route.fulfill({ json: {} }));
  await page.route('**/shot/mesh/sw_leopard_2a6nl.json', route => route.fulfill({ json: {} }));
  await page.goto('/models/?groundView=armor&t=sw_leopard_2a6nl');
  await expect(inspection).toContainText('分件数据加载失败');
  await page.goto('/models/?r=99999');
  await expect(page.locator('.shot-field input[type=range]')).toHaveValue('2500');
  await expect(page).toHaveURL(/r=2500/);
});

test('datamine rejects a broken index, retries and removes unknown group filters', async ({
  page,
}) => {
  let ready = false;
  await page.route('**/datamine/ammunition/index.json', (route) =>
    ready ? route.continue() : route.fulfill({ json: { entries: [null] } }),
  );
  await page.goto('/gamedata/?group=retired');
  const failure = page.locator('.datamine-empty[role=alert]');
  await expect(failure).toContainText('索引加载失败');
  ready = true;
  await failure.getByText('重试').click();
  await expect(page.locator('.datamine-list tbody tr').first()).toBeVisible();
  await expect(page).not.toHaveURL(/group=/);
});

test('winrates recovers from malformed and failed data without losing the cached tab', async ({
  page,
}) => {
  const data = {
    month: '2026-10',
    months: ['2026-10'],
    from: '2026-10-01',
    to: '2026-10-31',
    brackets: [{ id: 'all', label: '全部', battles: 0, nations: [] }],
  };
  let ground = 0,
    air = 0;
  await page.route('**/api/stats/nation-winrates*', (route) => {
    const query = new URL(route.request().url()).searchParams;
    if (query.has('mode') && ++air === 1) return route.fulfill({ status: 503 });
    if (!query.has('mode') && ++ground === 1)
      return route.fulfill({ json: { ...data, brackets: [] } });
    return route.fulfill({ json: data });
  });
  await page.goto('/winrates/?month=2026-19');
  const retry = page.locator('.winrate-status[role=alert] button');
  await expect(retry).toBeVisible();
  await expect(page).not.toHaveURL(/month=/);
  await retry.click();
  await expect(page.locator('.winrate-month select')).toBeVisible();
  await page.getByText('空战系别', { exact: true }).click();
  await expect(retry).toBeVisible();
  await page.getByText('陆战系别', { exact: true }).click();
  await expect(page.locator('.winrate-month select')).toBeVisible();
  expect(ground).toBe(2);
  await page.getByText('空战系别', { exact: true }).click();
  await expect(page.locator('.winrate-month select')).toBeVisible();
  expect(air).toBe(2);
});

const battle = (id: string, time: string) => ({
  replayId: id,
  startTime: Date.parse(time) / 1000,
  status: 'available',
  vehicleType: 'tank',
  sortieVehiclesComplete: true,
  sortieVehicles: [{ id: 'f_15a', name: 'F-15A' }],
  outcome: 'victory',
  kills: 1,
  airKills: 1,
  groundKills: 0,
  navalKills: 0,
  aiKills: 0,
  assists: 0,
  deaths: 0,
  score: 100,
});

test('aborting the second history read cannot put the old battles under a new nickname', async ({
  page,
}) => {
  let reads = 0;
  let release!: () => void;
  const hold = new Promise<void>((done) => {
    release = done;
  });
  await page.route('**/api/replays?*', async (route) => {
    const query = new URL(route.request().url()).searchParams;
    if (query.get('nickname') === 'New')
      return route.fulfill({ status: 503, json: { error: 'New offline' } });
    if (!query.has('history')) return route.fulfill({ json: { nickname: 'Old', items: [] } });
    if (++reads === 2) await hold;
    return route.fulfill({
      json: { nickname: 'Old', battles: [battle('1', '2026-03-29T01:00Z')] },
    });
  });
  await page.goto('/player/?nickname=Old');
  await expect.poll(() => reads).toBe(2);
  await expect(page.locator('.player-data h2')).toContainText('本站保存 1 局');
  await page.getByLabel('玩家昵称', { exact: true }).fill('New');
  await page.locator('.player-search button[type=submit]').click();
  await expect(page.locator('.replay-error')).toContainText('New offline');
  release();
  await expect(page.locator('.player-data h2')).toHaveText('New');
  await expect(page.locator('.player-data tbody tr')).toHaveCount(0);
});

test.describe('local battle dates', () => {
  test.use({ timezoneId: 'Europe/Paris' });
  test('invalid start is removed and the end day stops at the next local midnight', async ({
    page,
  }) => {
    const battles = [
      battle('1', '2026-02-28T10:00Z'),
      battle('2', '2026-03-29T22:15Z'),
      battle('3', '2026-10-25T22:30Z'),
    ];
    await page.route('**/api/replays?*', (route) =>
      route.fulfill({
        json: route.request().url().includes('history=1') ? { battles } : { items: [] },
      }),
    );
    await page.route('**/api/player-profile?*', (route) =>
      route.fulfill({
        json: {
          status: 'available',
          profile: { nickname: 'A', level: 1, squadron: { tag: { broken: true } } },
        },
      }),
    );
    await page.goto('/player/?nickname=A&from=2026-02-30&to=2026-03-29&lang=zh#keep');
    await expect(page.locator('.official-profile-details')).toContainText('未公开');
    await expect(page).not.toHaveURL(/from=/);
    expect(new URL(page.url()).searchParams.get('lang')).toBe('zh');
    expect(new URL(page.url()).hash).toBe('#keep');
    await expect(page.locator('.player-range-count')).toContainText('1 局');
    await page.getByLabel('结束日期').fill('2026-10-25');
    await expect(page.locator('.player-range-count')).toContainText('3 局');
  });
});

test('a public feed outage keeps site records visible and an HTML mail error preserves the form', async ({
  page,
}) => {
  await page.route('**/uid-blacklist.json', (route) => route.fulfill({ status: 503 }));
  await page.route('**/api/uid/blacklist', (route) =>
    route.fulfill({
      json: { Players: [{ Uid: '12345', Aliases: ['LocalOnly'], Note: 'test' }] },
    }),
  );
  await page.route('https://formsubmit.co/**', (route) =>
    route.fulfill({
      status: 502,
      contentType: 'text/html',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: '<html>Gateway</html>',
    }),
  );
  await page.goto('/blacklist/');
  await expect(page.locator('.uid-empty[role=alert]')).toBeVisible();
  await expect(page.locator('.uid-record h3')).toHaveText('LocalOnly');
  await page.fill('#apply-uid', '54321');
  await page.fill('#apply-nickname', 'Test');
  await page.fill('#apply-reason', 'Example only');
  await page.locator('#apply button[type=submit]').click();
  await expect(page.locator('#apply [role=alert]')).toContainText('邮件服务未确认接收');
  await expect(page.locator('#apply-reason')).toHaveValue('Example only');
});

test('UID manager does not confirm a save for a different UID', async ({ page }) => {
  await page.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({ json: { Players: [] } }),
  );
  await page.route('**/api/uid/admin', (route) =>
    route.fulfill({ json: { signedIn: true, canManage: true, canEdit: true } }),
  );
  await page.route('**/api/uid/blacklist', (route) =>
    route.fulfill({
      json:
        route.request().method() === 'GET'
          ? { Players: [] }
          : { player: { Uid: '98765', Aliases: ['Other'], Note: 'different' } },
    }),
  );
  await page.goto('/blacklist/?manage=1');
  await page.fill('#admin-uid', '12345');
  await page.fill('#admin-nickname', 'Test');
  await page.fill('#admin-reason', 'Example only');
  await page.locator('.uid-admin-form button[type=submit]').click();
  await expect(page.locator('.uid-admin-panel [role=alert]')).toContainText('保存结果尚未确认');
  await expect(page.locator('#admin-uid')).toHaveValue('12345');
  await expect(page.locator('.uid-record')).toHaveCount(0);
});

test('UID management requires a consistent second permission check', async ({ page }) => {
  await page.route('https://raw.githubusercontent.com/**', route =>
    route.fulfill({ json: { Players: [] } }),
  );
  await page.route('**/api/uid/blacklist', route =>
    route.fulfill({ json: { Players: [{ Uid: '12345', Aliases: ['Sample'], Note: 'test' }] } }),
  );
  for (const signedIn of [false, true]) {
    let reads = 0;
    await page.route('**/api/uid/admin', route =>
      route.fulfill({
        json: ++reads === 1
          ? { signedIn: true, canManage: true, canEdit: true }
          : { signedIn, canManage: !signedIn, canEdit: true },
      }),
    );
    await page.goto('/blacklist/?manage=1');
    await expect(page.locator('.uid-admin-panel')).toContainText(signedIn ? '没有直接添加权限' : '请先登录');
    await expect(page.locator('.uid-admin-form, .uid-admin-records')).toHaveCount(0);
  }
});

test('player rejects another nickname’s history and malformed rows before rendering', async ({ page }) => {
  const valid = battle('1', '2026-03-29T01:00Z');
  let stage = 0;
  await page.route('**/api/replays?*', route => {
    const history = new URL(route.request().url()).searchParams.has('history');
    return route.fulfill({ json: history
      ? { nickname: stage === 0 ? 'Other' : 'Pilot', battles: stage === 1 ? [null] : [valid] }
      : { nickname: 'Pilot', items: [] },
    });
  });
  await page.goto('/player/?nickname=Pilot');
  while (stage < 2) {
    await expect(page.locator('.replay-error')).toContainText('读取本站保存的战绩失败');
    await expect(page.locator('.player-data tbody tr')).toHaveCount(0);
    stage++;
    const loaded = page.waitForResponse('**/api/replays?*');
    await page.locator('.player-search button[type=submit]').click();
    await loaded;
  }
  await expect(page.locator('.player-data h2')).toContainText('本站保存 1 局');
});

test('player keeps saved battles when recent sorties are malformed', async ({ page }) => {
  const saved = battle('1', '2026-03-29T01:00Z');
  const recent = battle('2', '2026-03-30T01:00Z');
  await page.route('**/api/replays?*', route => route.fulfill({
    json: new URL(route.request().url()).searchParams.has('history')
      ? { nickname: 'Pilot', battles: [saved] }
      : {
          nickname: 'Pilot',
          items: [{ id: recent.replayId, startTime: recent.startTime }],
          battlePerformances: [{ ...recent, sortieVehicles: [null] }],
        },
  }));
  await page.goto('/player/?nickname=Pilot');
  await expect(page.locator('.replay-error')).toContainText('查询服务未返回有效回放数据');
  await expect(page.locator('.player-data h2')).toContainText('本站保存 1 局');
  await expect(page.locator('.player-data tbody')).toContainText('F-15A');
});

test('map rejects incomplete track lives without replacing a good replay', async ({ page }) => {
  let invalid = false;
  await page.route('**/api/replays/track?*', route => route.fulfill({
    contentType: 'application/x-ndjson',
    body: JSON.stringify({ result: {
      replayId: invalid ? '222' : '111', mission: 'poland_dom', durationMs: 2000,
      battleKind: 'ground', players: [{ name: 'Driver', slot: 1, lives: invalid ? null : [] }],
    } }) + '\n',
  }));
  await page.goto('/map/?map=poland&replay=111');
  await expect(page.getByLabel('选择玩家')).toBeVisible();
  invalid = true;
  await page.getByLabel('回放链接').fill('222');
  await page.getByRole('button', { name: '查看走线' }).click();
  await expect(page.locator('.maps-replay-note[role=alert]')).toBeVisible();
  await expect(page).toHaveURL(/replay=111/);
  await expect(page.getByLabel('选择玩家')).toBeVisible();
});

test('a missing crew list is retryable on the shot page', async ({ page }) => {
  await page.route('**/shot/targets.json', async route => {
    const data = await (await route.fetch()).json();
    const vehicle = data.targets.find((t: { rank: number }) => t.rank >= 7);
    delete vehicle.crew;
    await route.fulfill({ json: { targets: [vehicle] } });
  }, { times: 1 });
  await page.goto('/models/');
  await page.locator('.shot-empty[role=alert] button').click({ timeout: 5000 });
  await expect(page.locator('.shot-crew-line')).toContainText('乘员');
});

test('tank rankings reject a missing rate instead of rendering NaN and still accept zero', async ({ page }) => {
  let ready = false;
  await page.route('**/api/stats/nation-winrates*', route => route.fulfill({ json: {
    month: '2026-10', months: ['2026-10'], from: '2026-10-01', to: '2026-10-31',
    brackets: [{ id: 'all', label: '全部', battles: 30, nations: [] }],
    tanks: { battles: 30, vehicles: [{
      id: 'test', name: 'Sample', br: 12.0, games: 30, wins: 0, winRate: ready ? 0 : undefined,
    }] },
  } }));
  await page.goto('/winrates/?view=tanks');
  const retry = page.locator('.winrate-status[role=alert] button');
  await expect(retry).toBeVisible();
  ready = true;
  await retry.click();
  await expect(page.locator('.winrate-tanks strong')).toHaveText('0.0%');
});

test('datamine rejects a related file with a missing ammunition path', async ({ page }) => {
  await page.route('**/datamine/ammunition/index.json', async route => {
    const data = await (await route.fetch()).json();
    data.entries = [{ ...data.entries[0], usedBy: [{ weapon: 'Test', file: 'test.blkx' }] }];
    await route.fulfill({ json: data });
  }, { times: 1 });
  await page.goto('/gamedata/');
  const failure = page.locator('.datamine-empty[role=alert]');
  await expect(failure).toContainText('索引加载失败');
  await failure.getByText('重试').click();
  await expect(page.locator('.datamine-list tbody tr').first()).toBeVisible();
});

test('3D retries an invalid seeker type before calculating a flight', async ({ page }) => {
  await page.route('**/air-to-air-ballistics.json', async route => {
    const data = await (await route.fetch()).json();
    data.missiles = data.missiles.slice(0, 1);
    data.missiles[0].rocket.guidance = { opticalSeeker: { targetSignatureType: {} } };
    await route.fulfill({ json: data });
  }, { times: 1 });
  await page.goto('/missiles/3d/');
  const failure = page.locator('.catalog-error[role=alert]');
  await expect(failure).toContainText('导弹参数加载失败');
  await failure.getByText('重新加载').click();
  await expect(page.locator('#missile')).toHaveValue('us_aim_120a');
  await expect(page.locator('#missile optgroup option').first()).toBeAttached();
});
