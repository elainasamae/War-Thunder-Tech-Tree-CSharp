chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (
    sender.id !== chrome.runtime.id ||
    message?.action !== 'pair-replay-sync' ||
    location.origin !== 'https://wtwiki.pw' ||
    !/^\/(account|a)\//.test(location.pathname) ||
    window !== window.top
  )
    return;
  (async () => {
    const identity = await fetch('/api/accounts/session', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const { user } = await identity.json();
    if (!identity.ok || user?.username?.toLowerCase() !== 'admin' || user?.role !== 'admin')
      return { error: '请先登录网站固定管理员 admin。' };
    const response = await fetch('/api/replays/admin/session', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'pair', extensionId: chrome.runtime.id }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json();
    return response.ok ? { token: data.token } : { error: data.error || '连接失败，请重试。' };
  })()
    .then(sendResponse)
    .catch(() => sendResponse({ error: '请刷新账户页再连接。' }));
  return true;
});
