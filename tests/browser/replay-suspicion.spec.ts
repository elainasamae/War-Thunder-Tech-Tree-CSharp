import { expect, test } from '@playwright/test';

const fixture = {
  nickname: 'popPower',
  fetchedAt: '2026-10-07T09:00:00Z',
  items: [
    { id: '11', vehicleType: 'tank' },
    { id: '12', vehicleType: 'aircraft' },
  ].map(({ id, vehicleType }) => ({
    id,
    mission: '[Domination] Poland',
    startTime: 1790928840,
    duration: 600,
    mode: 'realistic',
    vehicleType,
    url: `https://warthunder.com/en/tournament/replay/${id}`,
  })),
};
const tracks = {
  replayId: '11',
  durationMs: 600000,
  complete: true,
  players: [],
  suspicion: [
    { slot: 3, name: 'popPower', team: 1, score: 72 },
    { slot: 4, name: 'teammate', team: 1, score: 0 },
    { slot: 9, name: 'enemy', team: 2 },
  ],
};

test('a ground replay card runs the experimental aim analysis for the searched player', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/replays?**', (route) =>
    new URL(route.request().url()).searchParams.has('timeline')
      ? route.fulfill({ status: 404, json: { error: 'none' } })
      : route.fulfill({ json: fixture }),
  );
  let asked = '';
  await page.route('**/api/replays/track?**', (route) => {
    asked = new URL(route.request().url()).searchParams.get('replay') || '';
    return route.fulfill({
      headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8' },
      body: `{"progress":1}\n{"progress":2}\n${JSON.stringify({ result: tracks })}\n`,
    });
  });
  await page.goto('/replays/?nickname=popPower');
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  const cards = page.locator('.replay-card');
  await expect(cards).toHaveCount(2);
  // Air battles have no tank data to analyse.
  await expect(cards.nth(1).getByRole('button', { name: /外挂可疑度/ })).toHaveCount(0);
  await cards.nth(0).getByRole('button', { name: /外挂可疑度/ }).click();
  const panel = page.getByRole('region', { name: '外挂可疑度分析' });
  await expect(panel.locator('.suspicion-head .suspicion-score')).toHaveText(/72\s*高/);
  expect(asked).toBe('11');
  // Only the outcome is shown, never how it is computed.
  await expect(panel.locator('.suspicion-indicators')).toHaveCount(0);
  await expect(panel).not.toContainText('炮');
  await expect(panel).toContainText('不能作为作弊证据');
  await panel.getByRole('button', { name: /查看同局全部玩家（3 人）/ }).click();
  const rows = panel.locator('tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('本人');
  await expect(rows.nth(1)).toContainText('队友');
  await expect(rows.nth(2)).toContainText('敌方');
  await expect(rows.nth(2)).toContainText('数据不足');
  await expect(panel.locator('thead th')).toHaveText(['玩家', '可疑度']);
  expect(errors).toEqual([]);
});

test('administrators also see the indicators the server names for them', async ({ page }) => {
  await page.route('**/api/replays?**', (route) =>
    new URL(route.request().url()).searchParams.has('timeline')
      ? route.fulfill({ status: 404, json: { error: 'none' } })
      : route.fulfill({ json: fixture }),
  );
  const details = (value: number) => ({
    aimSeconds: 600,
    shots: 20,
    indicators: [
      { key: 'a', name: '指标甲', unit: '%', help: '说明甲', value, median: 12, z: 6.1, samples: 600 },
      { key: 'b', name: '指标乙', unit: ' 次', help: '说明乙', value: 1, median: 0, samples: 3 },
    ],
  });
  const admin = {
    ...tracks,
    suspicion: [
      { ...tracks.suspicion[0], details: details(37.2) },
      { ...tracks.suspicion[1], details: details(10) },
      tracks.suspicion[2],
    ],
  };
  await page.route('**/api/replays/track?**', (route) =>
    route.fulfill({
      headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8' },
      body: `${JSON.stringify({ result: admin })}
`,
    }),
  );
  await page.goto('/replays/?nickname=popPower');
  await page.getByRole('button', { name: '查询战绩', exact: true }).click();
  await page.locator('.replay-card').nth(0).getByRole('button', { name: /外挂可疑度/ }).click();
  const panel = page.getByRole('region', { name: '外挂可疑度分析' });
  const cards = panel.getByRole('list', { name: '指标明细（管理员可见）' }).locator('li');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('指标甲');
  await expect(cards.first()).toContainText('37.2%');
  await expect(cards.first()).toContainText('偏离 +6.1');
  await expect(cards.nth(1)).toContainText('样本不足');
  await panel.getByRole('button', { name: /查看同局全部玩家/ }).click();
  await expect(panel.locator('thead th')).toHaveText(['玩家', '可疑度', '指标甲', '指标乙']);
  await expect(panel.locator('tbody tr').nth(2).locator('td').nth(2)).toHaveText('—');
});
