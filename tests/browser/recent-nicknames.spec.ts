import { expect, test } from '@playwright/test';

const result = (nickname: string) => ({
  nickname,
  fetchedAt: '2026-10-11T00:00:00Z',
  items: [{ id: '1', mission: '[Domination] Poland', startTime: 1790928840, duration: 600, mode: 'realistic', vehicleType: 'tank', url: 'https://warthunder.com/en/tournament/replay/1' }],
});

test('the replay page remembers this browser’s last nickname, battle count and mode', async ({ page }) => {
  await page.route('**/api/replays?**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.has('timeline') || params.get('history') === '1') return route.fulfill({ status: 404, json: { error: 'none' } });
    return route.fulfill({ json: result(params.get('nickname') || '') });
  });
  await page.goto('/replays/');
  const name = page.getByLabel('玩家昵称', { exact: true });
  await expect(name).toHaveValue('');
  for (const nickname of ['popPower', 'Second_Player']) {
    await name.fill(nickname);
    await page.getByLabel('最近场数').selectOption('5');
    await page.getByLabel('战斗模式').selectOption('tank_realistic');
    await page.getByRole('button', { name: '查询回放', exact: true }).click();
    await expect(page.locator('.replay-card')).toHaveCount(1);
  }
  // A fresh visit without a nickname in the address starts where this browser left off.
  await page.goto('/replays/');
  await expect(name).toHaveValue('Second_Player');
  await expect(page.getByLabel('最近场数')).toHaveValue('5');
  await expect(page.getByLabel('战斗模式')).toHaveValue('tank_realistic');
  await expect(page.locator('#replay-recent-nicknames option')).toHaveCount(2);
  // The address still wins.
  await page.goto('/replays/?nickname=Other');
  await expect(name).toHaveValue('Other');
  // The player page offers the same nicknames.
  await page.goto('/player/');
  await expect(page.getByLabel('玩家昵称')).toHaveValue('Second_Player');
  await expect(page.locator('#player-recent-nicknames option')).toHaveCount(2);
});
