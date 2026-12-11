import { expect, test } from '@playwright/test';

test('specific battle modes submit the chosen filter on mobile and desktop', async ({ page }) => {
  const modes: string[] = [];
  await page.route('**/api/replays?**', route => {
    modes.push(new URL(route.request().url()).searchParams.get('mode') || '');
    return route.fulfill({json:{nickname:'popPower',fetchedAt:new Date().toISOString(),items:[]}});
  });
  await page.goto('/replays/');
  await page.getByRole('combobox',{name:'玩家昵称'}).fill('popPower');
  for (const width of [390,1440]) {
    await page.setViewportSize({width,height:900});
    const select=page.getByRole('combobox',{name:'战斗模式'});
    for(const mode of ['tank_arcade','tank_realistic','tank_simulation','aircraft_realistic','ship_arcade']) {
      await select.selectOption(mode);
      await page.getByRole('button',{name:'查询回放',exact:true}).click();
      await expect.poll(()=>modes.at(-1)).toBe(mode);
      await expect(page.getByRole('button',{name:'查询回放',exact:true})).toBeEnabled();
    }
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
});
