import { createClient } from './client.mjs';
const client = createClient(chrome);
// Pairing tokens are not readable by website content scripts.
void chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return;
  // The market page's token, read by market.js in a top-level trade.gaijin.net page.
  if (
    message?.action === 'market-token' &&
    sender.frameId === 0 &&
    typeof sender.url === 'string' &&
    new URL(sender.url).origin === 'https://trade.gaijin.net'
  ) {
    void client.syncMarket(message.token);
    return;
  }
  if (
    sender.url !== chrome.runtime.getURL('popup.html') ||
    !['status', 'sync', 'connect', 'disconnect', 'login-replay', 'login-market'].includes(message?.action)
  )
    return;
  const run =
    message.action === 'login-replay'
      ? client.openLogin('replay')
      : message.action === 'login-market'
        ? client.openLogin('market')
        : client[message.action]();
  run.then(sendResponse).catch(() => sendResponse({ message: '操作暂时不可用，请重试。' }));
  return true;
});
let timer;
chrome.cookies.onChanged.addListener((change) => {
  if (!['warthunder.com', '.warthunder.com'].includes(change.cookie.domain)) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    void client.sync();
  }, 3000);
});
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'replay-sync') void client.sync().then(() => client.maintain());
  if (alarm.name === 'market-renew-check') void client.renewalCheck();
});
chrome.notifications.onClicked.addListener((id) => {
  if (id === 'login-replay') void client.openLogin('replay');
  if (id === 'login-market') void client.openLogin('market');
});
chrome.runtime.onStartup.addListener(() => {
  void client.sync().then(() => client.maintain());
});
