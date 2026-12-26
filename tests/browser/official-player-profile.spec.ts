import { expect, test, type Page } from '@playwright/test';

const profile = (nickname: string) => ({ status: 'available', profile: {
  nickname, avatarUrl: 'https://avatars.warthunder.com/img/cardicon_24.png', level: 100,
  squadron: { tag: 'TEST', name: 'Test Squadron', url: 'https://warthunder.com/zh/community/claninfo/TEST' },
  sourceUrl: `https://warthunder.com/zh/community/userinfo/?nick=${encodeURIComponent(nickname)}`, fetchedAt: '2026-11-11T10:00:00Z',
} });
async function battles(page: Page, withHistory = false) {
  // With no battles and no public profile the page deliberately shows a single empty state.
  const records = withHistory ? [{
    replayId: '1', startTime: 1790000000, status: 'available', outcome: 'victory',
    sortieVehiclesComplete: true, sortieVehicles: [{ id: 'f_15a', name: 'F-15A' }],
    kills: 1, airKills: 1, groundKills: 0, navalKills: 0, aiKills: 0, assists: 0, deaths: 0, score: 100,
  }] : [];
  await page.route('**/api/replays?**', route => {
    const params = new URL(route.request().url()).searchParams;
    return route.fulfill({ json: params.get('history') === '1'
      ? { nickname: params.get('nickname'), total: records.length, since: records[0]?.startTime ?? null, battles: records }
      : { nickname: params.get('nickname'), fetchedAt: '2026-11-11T10:00:00Z', items: [] } });
  });
}
async function query(page: Page, nickname: string) {
  await page.getByLabel('玩家昵称', { exact: true }).fill(nickname);
  await page.getByRole('button', { name: /^查询(?:战绩)?$/ }).click();
}

for (const path of ['/player/', '/replays/']) {
  for (const width of [390, 1440]) {
    test(`official profile appears independently on ${path} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await battles(page);
      await page.route('**/api/player-profile?**', route => route.fulfill({ json: profile('Pilot@live') }));
      await page.route('https://avatars.warthunder.com/**', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="gray"/></svg>' }));
      await page.goto(path);
      await query(page, 'Pilot@live');
      const card = page.getByRole('region', { name: '官网公开资料' });
      await expect(card).toContainText('等级 100');
      await expect(card).toContainText('TEST · Test Squadron');
      await expect(card).toContainText('官网资料与本站保存的战绩口径不同');
      await expect(card.locator('time')).toHaveAttribute('datetime', '2026-11-11T10:00:00Z');
      await expect(card.getByRole('img')).toHaveAttribute('referrerpolicy', 'no-referrer');
      await expect(card.getByRole('link', { name: '查看官网' })).toHaveAttribute('href', /nick=Pilot%40live/);
      expect(await card.evaluate(el => el.getBoundingClientRect().right <= innerWidth)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (path === '/player/') await card.screenshot({ path: `artifacts/player-profile-sync-20261111/profile-${width === 390 ? 'mobile' : 'desktop'}.png` });
    });
  }
}

test('slow old identity cannot replace the next profile and image failures are harmless', async ({ page }) => {
  await battles(page);
  let release!: () => void;
  let started!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { started = resolve; });
  await page.route('**/api/player-profile?**', async route => {
    const name = new URL(route.request().url()).searchParams.get('nickname')!;
    if (name === 'OldPilot') { started(); await pending; }
    await route.fulfill({ json: profile(name) }).catch(() => undefined);
  });
  await page.route('https://avatars.warthunder.com/**', route => route.abort());
  await page.goto('/player/');
  await query(page, 'OldPilot');
  await requested;
  await expect(page.getByRole('region', { name: '玩家数据' })).toBeVisible();
  await query(page, 'NewPilot');
  const card = page.getByRole('region', { name: '官网公开资料' });
  await expect(card).toContainText('NewPilot');
  release();
  await expect(card).toContainText('等级 100');
  await expect(card).not.toContainText('OldPilot');
  await expect(card.locator('img')).toHaveCount(0);
  await expect(card.locator('[aria-label="默认玩家头像"]')).toBeVisible();
});

for (const failure of ['unavailable', 'case-mismatch', 'empty']) {
  test(`profile ${failure} does not claim a missing player or block battle results`, async ({ page }) => {
    await battles(page, true);
    await page.route('**/api/player-profile?**', route => route.fulfill({
      status: failure === 'unavailable' ? 503 : 200,
      json: failure === 'case-mismatch' ? profile('pilot') : { status: failure === 'empty' ? 'available' : 'unavailable', profile: null, error: 'temporary' },
    }));
    await page.goto('/player/?nickname=Pilot');
    const card = page.getByRole('region', { name: '官网公开资料' });
    await expect(card).toContainText('官网资料暂不可用');
    await expect(card).not.toContainText('不存在');
    await expect(card.getByRole('link', { name: '查看官网' })).toBeVisible();
    await expect(page.getByRole('region', { name: '玩家数据' })).toContainText('本站保存 1 局');
    await expect(page.locator('.player-data tbody tr')).toContainText('F-15A');
  });
}

test('missing public fields stay unknown and untrusted links are not rendered', async ({ page }) => {
  await battles(page);
  const value = profile('Pilot');
  await page.route('**/api/player-profile?**', route => route.fulfill({ json: {
    ...value, profile: { ...value.profile, level: null, avatarUrl: 'https://example.com/avatar.png', squadron: null, sourceUrl: 'javascript:alert(1)' },
  } }));
  await page.goto('/player/?nickname=Pilot');
  const card = page.getByRole('region', { name: '官网公开资料' });
  await expect(card).toContainText('等级 未公开');
  await expect(card).toContainText('联队 未公开');
  await expect(card.locator('img')).toHaveCount(0);
  await expect(card.getByRole('link', { name: '查看官网' })).toHaveAttribute('href', 'https://warthunder.com/zh/community/userinfo/?nick=Pilot');
});

for (const level of [0, 101]) {
  test(`rejects invalid level ${level} and private query parameters on official links`, async ({ page }) => {
    await battles(page);
    const value = profile('Pilot');
    await page.route('**/api/player-profile?**', route => route.fulfill({ json: {
      ...value, profile: { ...value.profile, level,
        avatarUrl: 'https://avatars.warthunder.com/img/cardicon_24.png?token=private',
        sourceUrl: 'https://warthunder.com/zh/community/userinfo/?nick=Pilot&token=private',
        squadron: { ...value.profile.squadron, url: 'https://warthunder.com/zh/community/claninfo/TEST?token=private' },
      },
    } }));
    await page.goto('/player/?nickname=Pilot');
    const card = page.getByRole('region', { name: '官网公开资料' });
    await expect(card).toContainText('等级 未公开');
    await expect(card).toContainText('TEST');
    await expect(card.locator('img')).toHaveCount(0);
    await expect(card.locator('a')).toHaveCount(1);
    await expect(card.getByRole('link', { name: '查看官网' })).toHaveAttribute('href', 'https://warthunder.com/zh/community/userinfo/?nick=Pilot');
  });
}
