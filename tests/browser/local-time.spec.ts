import { test, expect } from '@playwright/test';

const cases = [
  {
    zone: 'Asia/Shanghai',
    date: '2026/10/06',
    time: '07:30:00',
    query: '07:35:00',
    winter: '20:00:00',
    summer: '20:00:00',
  },
  {
    zone: 'Europe/Paris',
    date: '2026/10/06',
    time: '01:30:00',
    query: '01:35:00',
    winter: '13:00:00',
    summer: '14:00:00',
  },
  {
    zone: 'America/New_York',
    date: '2026/10/05',
    time: '19:30:00',
    query: '19:35:00',
    winter: '07:00:00',
    summer: '08:00:00',
  },
];
for (const sample of cases)
  test(`visitor timezone ${sample.zone} converts timestamps, midnight and seasonal DST`, async ({
    browser,
  }, testInfo) => {
    const context = await browser.newContext({
      baseURL: testInfo.project.use.baseURL,
      timezoneId: sample.zone,
      viewport: { width: 390, height: 844 },
    });
    try {
      const page = await context.newPage();
      const moments = ['2026-10-05T23:30:00Z', '2026-01-05T12:00:00Z', '2026-07-05T12:00:00Z'];
      await page.route('**/api/replays?**', (route) =>
        route.fulfill({
          json: {
            nickname: 'timezone-test',
            fetchedAt: '2026-10-05T23:35:00Z',
            items: moments.map((stamp, i) => ({
              id: String(i + 1),
              mission: '[Operation] Denmark',
              startTime: Date.parse(stamp) / 1000,
              duration: 60,
              mode: 'realistic',
              vehicleType: 'aircraft',
              url: `https://warthunder.com/en/tournament/replay/${i + 1}`,
            })),
          },
        }),
      );
      await page.goto('/replays/?nickname=timezone-test');
      await page.getByRole('button', { name: '查询回放', exact: true }).click();
      const times = page.locator('.replay-card time');
      await expect(times.nth(0)).toHaveText(`${sample.date} ${sample.time}`);
      await expect(times.nth(0)).toHaveAttribute('datetime', moments[0].replace('Z', '.000Z'));
      await expect(times.nth(1)).toContainText(sample.winter);
      await expect(times.nth(2)).toContainText(sample.summer);
      await expect(page.locator('.replay-summary')).toContainText(`查询于 ${sample.query}`);
      await expect(page.locator('.replay-summary')).toContainText(`设备时区 ${sample.zone}`);
      await expect(page.locator('.replay-card-meta').first()).toContainText('00:01:00');
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(1);
      await page.screenshot({
        path: `artifacts/local-time/${sample.zone.replace('/', '-')}.png`,
        fullPage: true,
      });
      await page.route('https://raw.githubusercontent.com/**', (route) =>
        route.fulfill({ json: { Players: [] } }),
      );
      await page.route('**/api/uid/admin', (route) =>
        route.fulfill({ json: { signedIn: false, canManage: false, canEdit: false } }),
      );
      await page.route('**/api/uid/blacklist', (route) =>
        route.fulfill({
          json: {
            Players: [
              {
                Uid: '123456789',
                Aliases: ['timezone-test'],
                Note: '时区测试记录',
                UpdatedAt: moments[0],
              },
            ],
            DeletedUids: [],
          },
        }),
      );
      await page.goto('/blacklist/');
      await expect(page.locator('.uid-record-date')).toHaveText(`更新于 ${sample.date}`);
    } finally {
      await context.close();
    }
  });
