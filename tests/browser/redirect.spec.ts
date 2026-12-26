import { expect, test } from '@playwright/test';

test('legacy static pages redirect before account requests and preserve the full location', async ({
  page,
  baseURL,
}) => {
  const accountRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/accounts/')) accountRequests.push(request.url());
  });
  await page.route('https://wt.goceu.chatgpt.site/**', async (route) => {
    const url = new URL(route.request().url());
    const response = await route.fetch({ url: baseURL + url.pathname + url.search });
    await route.fulfill({ response });
  });
  await page.route('https://wtwikiapp.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: '<h1>服务器入口</h1>',
    }),
  );
  for (const path of [
    '/',
    '/tree/',
    '/tree/index.html?country=china',
    '/account/?returnTo=%2Fblacklist%2F#login',
    '/blacklist/?manage=1#manage',
    '/replays/',
    '/missiles/',
    '/missiles/3d/',
  ]) {
    await page.goto('https://wt.goceu.chatgpt.site' + path, { waitUntil: 'commit' });
    await expect(page).toHaveURL('https://wtwikiapp.com' + path);
    await expect(page.getByRole('heading', { name: '服务器入口' })).toBeVisible();
  }
  expect(accountRequests).toEqual([]);
});

test('the old one-letter addresses forward to the new pages with their query and hash', async ({
  page,
  baseURL,
}) => {
  for (const [from, to] of [
    ['/t/?country=china', '/tree/?country=china'],
    ['/r/?nickname=popPower', '/replays/?nickname=popPower'],
    ['/u/?manage=1#manage', '/blacklist/?manage=1#manage'],
    ['/m/3d/?type=sam', '/missiles/3d/?type=sam'],
    ['/a/index.html#replay-session', '/account/#replay-session'],
  ]) {
    await page.goto(from, { waitUntil: 'commit' });
    await expect(page).toHaveURL(new URL(to, baseURL).href);
  }
});

test('vehicle model bookmarks permanently redirect in one hop and retain the selection and fragment', async ({
  page, request, baseURL,
}) => {
  const query = '?kind=aviation&aircraft=f_15ex';
  // Isolate navigation from the viewer adding its default nation after loading.
  await page.route('**/models/?*', route => route.fulfill({ contentType: 'text/html', body: '<main></main>' }));
  for (const old of ['/penetration', '/penetration/', '/penetration/index.html', '/s/']) {
    const response = await request.get(old + query, { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(new URL(response.headers().location, baseURL).href).toBe(new URL('/models/' + query, baseURL).href);
    await page.goto(old + query + '#viewer');
    await expect(page).toHaveURL(new URL('/models/' + query + '#viewer', baseURL).href);
  }
});

test('the standalone account page does not redirect to itself', async ({ page, baseURL }) => {
  await page.route('https://wtwiki.pw/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/accounts/session') {
      await route.fulfill({ json: { user: null } });
      return;
    }
    const response = await route.fetch({ url: baseURL + url.pathname + url.search });
    await route.fulfill({ response });
  });
  await page.goto('https://wtwiki.pw/account/');
  await expect(page.getByRole('heading', { name: '登录 / 注册' })).toBeVisible();
  await expect(page.getByRole('button', { name: '登录账户', exact: true })).toBeVisible();
  await expect(page).toHaveURL('https://wtwiki.pw/account/');
});
