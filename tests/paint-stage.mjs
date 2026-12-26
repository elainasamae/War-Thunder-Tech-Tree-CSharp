// The browser tests of the workshop click at fixed points of the vehicle. The stage therefore keeps one size and place in
// them, whatever the page's layout is; the tools stand beside it.
export const viewport = { width: 1500, height: 760 };
export async function fixStage(page) {
  await page.addStyleTag({
    content: `#stage{position:fixed!important;left:0;top:68px;width:820px!important;height:622px!important;border-radius:0!important;z-index:99}
      .paint-dock{position:fixed;left:840px;top:640px;z-index:100}
      /* Their letters are not drawn the same way each time, and pictures of the stage are compared. */
      .paint-views{position:fixed!important;left:840px!important;top:590px!important;z-index:100}
      /* On the live site the assistant would stand on the stage. */
      #wtwiki-chat{display:none!important}`,
  });
}
/** Every vehicle opens bare, without the draft of an earlier visit of this page. */
export const forget = (page) =>
  page.addInitScript(() => void indexedDB.deleteDatabase('wtwiki-paint'));
/** 0 brush, 1 eraser, 2 turn, 3 decals */
export const tool = (page, index) => page.locator('#tools button').nth(index).click();
/** Takes everything off the vehicle; the page asks first. */
export async function clear(page) {
  await page.click('#clear');
  await page.click('#empty button[value=go]');
  await page.waitForFunction(() => document.querySelector('#clear').disabled);
}
/** Looks for what the game will show differently; gives the report. */
export async function inspect(page) {
  await page.click('#inspect');
  await page.waitForFunction(
    () => /^检查/.test(document.querySelector('#status').textContent),
    null,
    {
      timeout: 60000,
    },
  );
  return page.innerText('#riskReport');
}
