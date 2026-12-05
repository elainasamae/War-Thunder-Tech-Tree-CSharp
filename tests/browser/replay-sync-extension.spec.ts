import { test, expect, chromium } from '@playwright/test';
import { resolve } from 'node:path';
test('real extension reads an authorized HttpOnly fixture, pairs through the owner page and reports confirmed sync', async () => {
  const extension = resolve('extensions/replay-sync');
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  let syncs = 0;
  try {
    let [worker] = context.serviceWorkers();
    if (!worker) worker = await context.waitForEvent('serviceworker');
    const id = new URL(worker.url()).host;
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin === 'https://wtwiki.pw' && url.pathname === '/account/')
        return route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><h1>Owner pairing fixture</h1>',
        });
      if (url.pathname === '/api/accounts/session')
        return route.fulfill({ json: { user: { username: 'admin', role: 'admin' } } });
      if (url.pathname === '/api/replays/admin/session') {
        expect(route.request().headers().origin).toBe('https://wtwiki.pw');
        expect(route.request().headers().cookie).toContain(`__Host-wt_session=${'c'.repeat(64)}`);
        expect(route.request().postDataJSON()).toEqual({ action: 'pair', extensionId: id });
        return route.fulfill({ json: { token: 'b'.repeat(64) } });
      }
      if (url.pathname === '/api/replays/sync') {
        syncs++;
        expect(route.request().headers().authorization).toBe(`Bearer ${'b'.repeat(64)}`);
        expect(route.request().postDataJSON()).toEqual({
          cookie: 'identity_sid=http-only-fixture',
        });
        return route.fulfill({ json: { code: 'OK' } });
      }
      if (url.protocol === 'chrome-extension:') return route.continue();
      return route.abort(); // No real credentials, accounts or third-party requests in this test.
    });
    await context.addCookies([
      {
        name: '__Host-wt_session',
        value: 'c'.repeat(64),
        url: 'https://wtwiki.pw/',
        httpOnly: true,
        secure: true,
        sameSite: 'Lax',
      },
      {
        name: 'identity_sid',
        value: 'http-only-fixture',
        domain: '.warthunder.com',
        path: '/',
        httpOnly: true,
        secure: true,
        sameSite: 'Lax',
      },
    ]);
    const owner = await context.newPage();
    await owner.goto('https://wtwiki.pw/account/');
    await expect(owner.getByRole('heading', { name: 'Owner pairing fixture' })).toBeVisible();
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${id}/popup.html`);
    await popup.getByRole('button', { name: '连接网站并自动同步' }).click();
    await expect(popup.locator('#state')).toHaveText('授权已验证并同步');
    expect(syncs).toBe(1);
    const stored = await worker.evaluate(() =>
      (globalThis as any).chrome.storage.local.get('replaySync'),
    );
    expect(JSON.stringify(stored)).not.toContain('http-only-fixture');
    await popup.screenshot({ path: 'artifacts/replays/extension-fixture.png' });
    await popup.getByRole('button', { name: '断开连接' }).click();
    await expect(popup.locator('#state')).toHaveText('尚未连接网站');
    await expect(popup.getByRole('button', { name: '立即同步' })).toBeDisabled();
  } finally {
    await context.close();
  }
});
