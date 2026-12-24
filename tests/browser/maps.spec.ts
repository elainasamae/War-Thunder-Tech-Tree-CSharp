import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.route('**/api/accounts/session', (route) => route.fulfill({ json: { user: null } }));
});

test('ground maps: pick a map, mode and difficulty; the address keeps the selection', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/map/?map=poland&mission=poland_dom&d=arcade');
  await expect(page.getByRole('heading', { name: '战场地图', level: 1 })).toBeVisible();
  const panel = page.getByRole('region', { name: '地图信息' });
  await expect(panel.getByRole('heading', { level: 2 })).toHaveText('波兰 • 镜湖');
  await expect(panel).toContainText('1900 × 1900 米');
  await expect(page.locator('.maps-capture')).toHaveCount(3);
  await expect(page.locator('.maps-svg > image')).toHaveAttribute('href', '/maps/ground/avg_poland.webp');

  await page.getByRole('group', { name: '难度' }).getByRole('button', { name: '历史' }).click();
  await expect(panel).toContainText('2700 × 2700 米');
  await expect(page).toHaveURL(/d=realistic/);

  await page.getByRole('group', { name: '模式' }).getByRole('button', { name: '战区攻陷' }).click();
  await expect(page).toHaveURL(/mission=poland_bttl/);
  await expect(panel).toContainText('队伍 1 据点');

  await page.getByRole('searchbox', { name: '搜索地图' }).fill('富尔达');
  await page.getByRole('button', { name: /富尔达/ }).click();
  await expect(panel.getByRole('heading', { level: 2 })).toHaveText('富尔达');
  await expect(page.locator('.maps-svg > image')).toHaveAttribute('href', '/maps/ground/avg_fulda.webp');
  await page.getByRole('checkbox', { name: '底图' }).uncheck();
  await expect(page.locator('.maps-svg > image')).toHaveCount(0);
  await expect(page.locator('.maps-spawn').first()).toBeVisible();

  await page.getByRole('button', { name: '放大地图' }).click();
  await expect(page.locator('.maps-zoom span')).toHaveText('140%');
  await page.getByRole('button', { name: '重置视图' }).click();
  await expect(page.locator('.maps-zoom span')).toHaveText('100%');
});

test('ground briefing symbols stay centered and retain their size on zoom', async ({ page }) => {
  await page.goto('/map/?map=soviet_range&mission=soviet_range_dom&d=arcade');
  const zones = page.locator('.maps-zone-icon');
  const spawns = page.locator('.maps-spawn');
  await expect(zones).toHaveCount(3);
  await expect(spawns).toHaveCount(4);
  expect(new Set(await zones.evaluateAll(nodes => nodes.map(n => n.getAttribute('href')))).size).toBe(3);
  for (const team of [1, 2]) {
    const icons = page.locator(`.maps-spawn.team-${team} image[filter]`);
    await expect(icons).toHaveCount(2);
    await expect(icons.first()).toHaveAttribute('filter', `url(#ground-tint-${team})`);
  }
  const width = async () => (await zones.first().boundingBox())!.width;
  await expect.poll(width).toBeCloseTo(21, 0);
  const ring = page.locator('.maps-capture circle').first();
  const initial = (await ring.boundingBox())!.width;
  await page.getByRole('button', { name: '放大地图' }).click();
  await expect.poll(width).toBeCloseTo(21, 0);
  const area = (await ring.boundingBox())!;
  const icon = (await zones.first().boundingBox())!;
  expect(area.width).toBeGreaterThan(initial);
  expect(area.x + area.width / 2).toBeCloseTo(icon.x + icon.width / 2, 1);
  expect(area.y + area.height / 2).toBeCloseTo(icon.y + icon.height / 2, 1);
  await page.getByRole('checkbox', { name: '出生点' }).uncheck();
  await expect(spawns).toHaveCount(0);
  await expect(zones).toHaveCount(3);
  await page.getByRole('checkbox', { name: '据点' }).uncheck();
  await expect(zones).toHaveCount(0);
});

test('the whole-level view shows airfields and helipads instead of zones and spawns', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/map/?map=poland&mission=poland_dom&d=realistic');
  const panel = page.getByRole('region', { name: '地图信息' });
  await expect(page.locator('.maps-capture')).toHaveCount(3);
  const toggle = page.getByRole('button', { name: '完整地图' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.maps-airbase')).toHaveCount(8);
  await expect(page.locator('.maps-capture')).toHaveCount(0);
  await expect(page.locator('.maps-svg > image')).toHaveAttribute('href', '/maps/ground/avg_poland-full.webp');
  await expect(panel).toContainText('空军基地');
  await expect(panel).toContainText('队伍 1 直升机');
  await expect(page.getByRole('checkbox', { name: '网格' })).toBeDisabled();
  // Zoom out below the starting frame, towards the whole level.
  await page.getByRole('button', { name: '缩小地图' }).click();
  await expect(page.locator('.maps-zoom span')).not.toHaveText('100%');
  await toggle.click();
  await expect(page.locator('.maps-capture')).toHaveCount(3);
  await expect(page.locator('.maps-svg > image')).toHaveAttribute('href', '/maps/ground/avg_poland.webp');
  expect(errors).toEqual([]);
});

test('ground maps fit a phone screen with a map picker', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/map/?map=krymsk');
  await page.getByRole('combobox', { name: '选择地图' }).selectOption({ label: '库班' });
  await expect(page.getByRole('region', { name: '地图信息' }).getByRole('heading', { level: 2 })).toHaveText('库班');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('a replay link draws the chosen player’s lives on the replay’s map', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  const life = (vehicleName: string, start: number, died: boolean, points: number[]) => ({
    vehicle: vehicleName, vehicleName, startMs: start, endMs: start + 60000, died, points,
    killedBy: died ? { player: 'Enemy', vehicle: 'x', vehicleName: '敌方坦克' } : undefined,
  });
  const ndjson = (result: unknown) => [JSON.stringify({ progress: 1 }), JSON.stringify({ result })].join('\n') + '\n';
  await page.route('**/api/replays/track?**', (route) =>
    route.fulfill({
      contentType: 'application/x-ndjson; charset=utf-8',
      body: ndjson({
        replayId: '1331658428352038179', level: 'avg_karpaty_passage', mission: 'karpaty_dom', durationMs: 700000, complete: true,
        players: [
          { slot: 3, name: 'Driver', lives: [
            life('坦克甲', 30000, true, [300, 1530, 1350, 400, 1450, 1300, 500, 1300, 1250]),
            life('坦克乙', 200000, false, [2000, 1380, 1750, 2100, 1300, 1600]),
          ] },
          { slot: 4, name: 'Other', lives: [life('坦克丙', 30000, false, [300, 480, 590, 400, 520, 650])] },
          { slot: 5, name: 'Victim', lives: [{ ...life('坦克丁', 30000, true, [300, 860, 540, 600, 900, 900]), killedBy: { player: 'Driver', vehicle: 'x', vehicleName: '坦克甲' } }] },
        ],
      }),
    }),
  );
  await page.goto('/map/?map=poland');
  await page.getByRole('textbox', { name: '回放链接' }).fill('https://warthunder.com/en/tournament/replay/1331658428352038179');
  await page.getByRole('button', { name: '查看走线' }).click();
  const panel = page.getByRole('region', { name: '地图信息' });
  await expect(panel.getByRole('heading', { level: 2 })).toHaveText('喀尔巴阡山');
  await expect(page.locator('.maps-track')).toHaveCount(2);
  await expect(page.locator('.maps-track-death')).toHaveCount(1);
  await expect(page.locator('.maps-lives li')).toHaveCount(2);
  await expect(page.locator('.maps-lives li').first()).toContainText('被击毁：Enemy（敌方坦克）');
  await expect(page).toHaveURL(/mission=karpaty_dom.*replay=1331658428352038179&player=Driver/);

  // The timeline starts at the end; moving it back shows only what had happened by then.
  const clock = page.getByRole('slider', { name: '回放时间' });
  await expect(page.locator('.maps-timeline-clock')).toHaveText('11:40 / 11:40');
  await clock.fill('40000');
  await expect(page.locator('.maps-timeline-clock')).toHaveText('0:40 / 11:40');
  await expect(page.locator('.maps-track')).toHaveCount(1);
  await expect(page.locator('.maps-track-head')).toHaveCount(1);
  await expect(page.locator('.maps-track-death')).toHaveCount(0);
  await expect(page.locator('.maps-lives li.is-active')).toContainText('坦克甲');
  // Driver destroyed Victim at 1:30: marked on the map only once the timeline passes it.
  await expect(page.locator('.maps-kills li')).toHaveCount(1);
  await expect(page.locator('.maps-kills li')).toContainText('Victim（坦克丁）');
  await expect(page.locator('.maps-kill')).toHaveCount(0);
  await page.getByRole('button', { name: /第 2 条命出生/ }).click();
  await expect(page.locator('.maps-timeline-clock')).toHaveText('3:20 / 11:40');
  await expect(page.locator('.maps-track')).toHaveCount(2);
  await expect(page.locator('.maps-track-death')).toHaveCount(1);
  await expect(page.locator('.maps-kill')).toHaveCount(1);
  await clock.fill('700000');

  await page.getByRole('combobox', { name: '选择玩家' }).selectOption({ label: 'Other' });
  await expect(page.locator('.maps-track')).toHaveCount(1);
  await expect(page).toHaveURL(/player=Other/);

  // The replay sets map, mode and difficulty: no selectors while its tracks are shown.
  await expect(page.getByRole('group', { name: '模式' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: '难度' })).toHaveCount(0);
  // Other players: Other (now chosen) and Victim spawned on team 1's side, Driver on team 2's.
  await page.getByRole('checkbox', { name: '队友' }).check();
  await expect(page.locator('.maps-track.is-minor.team-1')).toHaveCount(1);
  await page.getByRole('checkbox', { name: '敌方' }).check();
  await expect(page.locator('.maps-track.is-minor.team-2')).toHaveCount(2);
  await page.getByRole('checkbox', { name: '队友' }).uncheck();
  await page.getByRole('checkbox', { name: '敌方' }).uncheck();
  await expect(page.locator('.maps-track.is-minor')).toHaveCount(0);

  // Another map hides the tracks and offers the way back to the replay's own.
  await page.getByRole('button', { name: /富尔达/ }).click();
  await expect(page.getByRole('group', { name: '模式' })).toBeVisible();
  await expect(page.locator('.maps-track')).toHaveCount(0);
  await page.getByRole('button', { name: '切换到回放的地图和模式' }).click();
  await expect(page.locator('.maps-track')).toHaveCount(1);

  await page.getByRole('button', { name: '清除走线' }).click();
  await expect(page.locator('.maps-track')).toHaveCount(0);
  await expect(page).not.toHaveURL(/replay=/);
  expect(errors).toEqual([]);
});

test('aircraft and helicopter lives are dashed and can be followed on the whole level', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  const life = (vehicleName: string, start: number, points: number[], kind?: string) => ({
    vehicle: vehicleName, vehicleName, startMs: start, endMs: start + 100000, died: false, points, ...(kind ? { kind } : {}),
  });
  await page.route('**/api/replays/track?**', (route) =>
    route.fulfill({
      contentType: 'application/x-ndjson; charset=utf-8',
      body: JSON.stringify({ result: {
        replayId: '1331658428352038179', level: 'avg_karpaty_passage', mission: 'karpaty_dom', durationMs: 700000, complete: true,
        players: [
          { slot: 3, name: 'Pilot', lives: [
            life('坦克甲', 30000, [300, 1530, 1350, 400, 1450, 1300]),
            life('直升机乙', 200000, [2000, 2432, -2985, 2600, 2000, -1500, 2900, 1500, -900], 'helicopter'),
            life('飞机丙', 400000, [4000, 14000, -13000, 4500, 9000, -8000, 4900, 3000, -2000], 'aircraft'),
          ] },
        ],
      } }) + '\n',
    }),
  );
  await page.goto('/map/?map=poland');
  await page.getByRole('textbox', { name: '回放链接' }).fill('1331658428352038179');
  await page.getByRole('button', { name: '查看走线' }).click();
  await expect(page.locator('.maps-lives li')).toHaveCount(3);
  await expect(page.locator('.maps-life-kind')).toHaveText(['直升机', '飞机']);
  // Flown lives are dashed; driven ones are not.
  const dashed = page.locator('.maps-track path[stroke-dasharray]');
  await expect(dashed).toHaveCount(2);
  await page.getByRole('button', { name: /在完整地图中查看/ }).click();
  await expect(page.getByRole('button', { name: '完整地图' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /在完整地图中查看/ })).toHaveCount(0);
  // Mid-flight, the aircraft shows where it is.
  await page.getByRole('slider', { name: '回放时间' }).fill('450000');
  await expect(page.locator('.maps-track-flyer')).toHaveCount(1);
  await expect(page.locator('.maps-track-flyer .maps-airbase-glyph')).toHaveCount(1);
  await page.getByRole('slider', { name: '回放时间' }).fill('250000');
  await expect(page.locator('.maps-track-flyer .maps-track-heli')).toHaveCount(1);
  // Driving again: back to the tank battle; flying again: the whole level by itself.
  const full = page.getByRole('button', { name: '完整地图', exact: true });
  await page.getByRole('slider', { name: '回放时间' }).fill('100000');
  await expect(full).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.maps-capture').first()).toBeVisible();
  await page.getByRole('slider', { name: '回放时间' }).fill('420000');
  await expect(full).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.maps-airbase').first()).toBeAttached();
  expect(errors).toEqual([]);
});

test('air maps use separate protection and attack glyphs and retain both sides on mobile', async ({ page }) => {
  await page.setViewportSize({width:390,height:900});
  await page.goto('/map/?type=air-replay&map=air_afghan');
  const map = page.locator('.maps-svg');
  await expect(map.locator('use[href="#air-symbol-protect"]')).toHaveCount(4);
  await expect(map.locator('use[href="#air-symbol-base"]')).toHaveCount(4);
  await expect(map.locator('.maps-runway-line').first()).toHaveAttribute('stroke-width','2');
  const marker = map.locator('.maps-ground-marker:not([data-kind="base"])').first();
  await marker.press('Enter');
  // Selection lifts the marker above the other symbols in SVG paint order.
  await expect(map.locator('.maps-ground-marker[aria-pressed="true"] .maps-target-highlight')).toHaveCount(1);
  await map.click({position:{x:20,y:20}});
  await expect(map.locator('.maps-target-highlight')).toHaveCount(0);
});

test('Denmark pillboxes keep a square glyph under the cursor on a wide map', async ({ page }) => {
  await page.setViewportSize({width:1640,height:920});
  await page.goto('/map/?type=air-replay&map=air_denmark');
  const map=page.locator('.maps-svg');
  const icon=(kind:string)=>map.locator('#air-symbol-'+kind+' image').getAttribute('href');
  const square=await icon('fort');
  expect(square).toBeTruthy();
  expect(await icon('lightPillbox')).toEqual(square);
  expect(await icon('howitzer')).not.toEqual(square);
  const point=map.locator('.maps-ground-marker[data-kind="lightPillbox"]').first();
  await expect(point).toBeVisible();
  await map.scrollIntoViewIfNeeded();
  const center=()=>point.evaluate(el=>{
    const {x,y}=new DOMPoint().matrixTransform((el as SVGGraphicsElement).getScreenCTM()!);
    return {x,y};
  });
  const start=await center();
  await map.dispatchEvent('wheel',{deltaY:-100,clientX:start.x,clientY:start.y});
  await expect(page.locator('.maps-zoom span')).toHaveText('120%');
  const end=await center();
  expect(Math.hypot(end.x-start.x,end.y-start.y)).toBeLessThan(1);
});

test('simulator map shows aircraft carriers and expands each airfield into four game module icons', async ({ page }) => {
  await page.setViewportSize({width:1440,height:920});
  await page.goto('/map/?type=air&map=air_denmark&br=12.0');
  const map=page.locator('.maps-svg');
  await expect(map.locator('.air-carrier image')).toHaveCount(2);
  await expect(map.locator('.air-airfield-mark')).toHaveCount(10);
  const top = (await map.boundingBox())!.y;
  for(const sel of ['.maps-corner','.maps-zoom']) {
    const box = (await page.locator(sel).boundingBox())!;
    expect(box.y+box.height).toBeLessThanOrEqual(top+1);
  }
  await page.getByRole('checkbox',{name:'航母'}).uncheck();
  await expect(map.locator('.air-carrier')).toHaveCount(0);
  const zoom=page.getByRole('button',{name:'放大地图'});
  for(let i=0;i<13;i++) await zoom.click();
  const points=map.locator('.air-airfield').first().locator('.air-ccrp image');
  await expect(points).toHaveCount(4);
  const images=await points.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
  expect(new Set(images).size).toBe(4);
  expect(images).toEqual(await page.locator('.air-ccrp-legend img').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('src'))));
  await page.getByRole('button',{name:'重置视图'}).click();
  await expect(map.locator('.air-airfield-mark')).toHaveCount(10);
});

test('air replay filters missile trails relative to the selected player and follows the clock', async ({ page }) => {
  const life = { vehicle: 'su_30mk2v_venezuela', vehicleName: '苏-30MK2 AMV', kind: 'aircraft', startMs: 1000, endMs: 9000, died: false, points: [10, 0, 0, 90, 2000, -850] };
  const result = {
    replayId: '12345678', level: 'unlisted_air_level', battleKind: 'air', durationMs: 10000, complete: true,
    groundUnits: [{ id: 1, kind: 'base', team: 2, points: [0, 500, 0] }],
    players: [{ slot: 0, name: 'Alpha', team: 2 }, { slot: 1, name: 'Bravo', team: 2 }, { slot: 2, name: 'Charlie', team: 1 }].map(p => ({ ...p, lives: [life] })),
    missiles: [0, 1, 2, undefined].map((slot, index) => ({ slot, points: [20 + index, 0, 0, 60, 1100, -200] })),
  };
  await page.route('**/api/replays/track?**', route => route.fulfill({ contentType: 'application/x-ndjson', body: JSON.stringify({ result }) + '\n' }));
  await page.goto('/map/?type=air-replay&replay=12345678&player=Alpha', { waitUntil: 'domcontentloaded' });
  const map = page.getByRole('group', { name: /空战回放俯视图/ });
  const track = map.locator('.maps-track:not(.is-minor)').first();
  await track.focus();
  await expect(page.getByRole('tooltip')).toContainText('▄苏-30MK2 AMV');
  await expect(page.getByRole('tooltip')).toHaveCSS('font-family', /wt_symbol/);
  await page.keyboard.press('Escape');
  await expect(map.locator('.maps-missile')).toHaveCount(4);
  await expect(map.locator('.is-unknown')).toHaveCount(1);
  await page.getByRole('button', { name: '队友导弹' }).click();
  await expect(map.locator('.maps-missile')).toHaveCount(1);
  await expect(map.locator('.is-ally')).toHaveAttribute('data-owner', '1');
  await page.getByRole('button', { name: '只看自己' }).click();
  await expect(map.locator('.is-self')).toHaveAttribute('data-owner', '0');
  await page.getByLabel('选择玩家').selectOption('2');
  await expect(map.locator('.is-self')).toHaveAttribute('data-owner', '2');
  await page.getByRole('button', { name: '全部导弹' }).click();
  await expect(map.locator('.is-enemy')).toHaveCount(2);
  await page.locator('.maps-launches button').first().click();
  await expect(map.locator('.air-player')).toHaveCount(1);
  await expect(map.locator('use[href="#air-symbol-base"]')).toHaveCount(1);
  await page.getByLabel('选择玩家').selectOption('0');
  await expect(map.locator('use[href="#air-symbol-protect"]')).toHaveCount(1);
  await expect(map.locator('.maps-missile')).toHaveCount(1);
  await expect(map.locator(':scope > image')).toHaveCount(0);
});
