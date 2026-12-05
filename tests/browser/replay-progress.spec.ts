import { expect, test } from '@playwright/test';

for (const mobile of [false, true])
  test(`score cards display before slower details (${mobile ? 'mobile' : 'desktop'})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: 900 });
    await page.addInitScript(() => {
      const original = window.fetch;
      window.fetch = async (input, init) => {
        if (!String(input).startsWith('/api/replays?')) return original(input, init);
        const params = new URL(String(input), location.origin).searchParams;
        // The overall statistics also load stored history; it must not open a
        // second stream and replace the main query's finishReplay hook.
        if (params.get('history') === '1')
          return Response.json({
            nickname: params.get('nickname'),
            total: 0,
            since: null,
            battles: [],
          });
        const items = Array.from({ length: 100 }, (_, i) => 100 - i).map((id) => ({
          id: String(id),
          mission: '[Operation] Denmark',
          startTime: 1791125993 - id,
          duration: 60,
          mode: 'realistic',
          vehicleType: 'aircraft',
          roomBattleRating: 10,
          url: 'https://warthunder.com/en/tournament/replay/' + id,
        }));
        const scores = items.map((item) => ({
          status: 'available',
          replayId: item.id,
          score: 183,
          pr: { value: 300, byVehicle: {} },
          kills: 1,
          assists: 0,
          deaths: 1,
          captures: 0,
          teamRank: 2,
          teamPlayers: 16,
          airKills: 1,
          groundKills: 0,
          navalKills: 0,
          aiKills: 0,
          outcome: 'unknown',
          detailsPending: true,
        }));
        const value = {
          nickname: params.get('nickname'),
          fetchedAt: new Date().toISOString(),
          items,
          battlePerformances: scores,
        };
        let closed = false;
        const body = new ReadableStream({
          start(c) {
            const send = (data: unknown) => {
              if (!closed) c.enqueue(new TextEncoder().encode(JSON.stringify(data) + '\n'));
            };
            send({ type: 'result', phase: 'stats', loaded: 100, total: 100, value });
            send({ type: 'result', phase: 'details', loaded: 0, total: 100, value });
            (window as unknown as { finishReplay: () => void }).finishReplay = () => {
              scores.forEach((s) => {
                s.outcome = 'victory';
                s.detailsPending = false;
                Object.assign(s, {
                  sortieVehicles: [
                    { id: 'us_m1a2_sep3_abrams', name: 'M1A2 SEPv3' },
                    { id: 'us_m1a2_sep2_abrams_trophy', name: 'M1A2/战利品-HV' },
                    { id: 'us_m1a2_sep_abrams', name: 'M1A2 SEP' },
                  ],
                });
              });
              send({
                type: 'patch',
                phase: 'details',
                loaded: 1,
                total: 100,
                item: items[0],
                performance: scores[0],
              });
              send({ type: 'result', phase: 'details', loaded: 100, total: 100, value });
              send({ type: 'done', value });
              if (!closed) {
                closed = true;
                c.close();
              }
            };
            init?.signal?.addEventListener(
              'abort',
              () => {
                if (!closed) {
                  closed = true;
                  c.close();
                }
              },
              { once: true },
            );
          },
          cancel() {
            closed = true;
          },
        });
        return new Response(body, { headers: { 'Content-Type': 'application/x-ndjson' } });
      };
    });
    await page.goto('/replays/');
    await page.getByLabel('玩家昵称', { exact: true }).fill('popPower');
    await page.getByLabel('最近场数').selectOption('100');
    await page.getByRole('button', { name: '查询战绩', exact: true }).click();
    await expect(page.locator('.replay-stats')).toHaveCount(100);
    // After the PR, the kills and the assists.
    await expect(page.locator('.replay-stats dd').nth(3)).toHaveText('183');
    await expect(page.locator('.replay-outcome').first()).toHaveText('胜负读取中…');
    await expect(page.getByRole('button', { name: '查询战绩', exact: true })).toBeEnabled();
    await expect(page.getByRole('status')).toContainText('战绩已显示');
    await page.screenshot({
      path: `artifacts/replays/v57-progress-${mobile ? 'mobile' : 'desktop'}.png`,
    });
    await page.getByRole('button', { name: '停止加载', exact: true }).click();
    await expect(page.locator('.replay-stats')).toHaveCount(100);
    await expect(page.locator('.replay-outcome').first()).toHaveText('胜负无法确认');
    await expect(page.getByRole('button', { name: '停止加载', exact: true })).toHaveCount(0);
    // A new query can replace the still-enriching one without stale updates.
    await page.getByLabel('玩家昵称', { exact: true }).fill('newPlayer');
    await page.getByRole('button', { name: '查询战绩', exact: true }).click();
    await expect(page.locator('.replay-summary')).toContainText('newPlayer');
    await page.evaluate(() => (window as unknown as { finishReplay: () => void }).finishReplay());
    await expect(page.locator('.replay-outcome').first()).toHaveText('胜利');
    // Automatic stream updates populate all confirmed respawns while details remain closed.
    const firstCard = page.locator('.replay-card').first();
    await expect(firstCard.locator('.replay-sortie-vehicle')).toHaveText([
      'M1A2 SEPv3',
      'M1A2/战利品-HV',
      'M1A2 SEP',
    ]);
    await expect(firstCard.getByRole('region', { name: '战绩时间线' })).toHaveCount(0);
    await expect(page.getByText('战绩已显示，正在补充胜负与载具', { exact: false })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
