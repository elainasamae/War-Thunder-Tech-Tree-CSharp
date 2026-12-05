const time = (value) => new Date(value).toLocaleString('zh-CN');
function show(value) {
  document.querySelector('#state').textContent = value.message || '尚未连接网站';
  document.querySelector('#time').textContent = value.syncedAt ? `最近同步：${time(value.syncedAt)}` : '';
  document.querySelector('#market-state').textContent = value.marketMessage || '';
  document.querySelector('#market-time').textContent = [
    value.marketSyncedAt ? `最近同步：${time(value.marketSyncedAt)}` : '',
    value.marketExpiresAt ? `到期：${time(value.marketExpiresAt)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  document.querySelector('#replay-flag').hidden = !value.replayLogin;
  document.querySelector('#market-flag').hidden = !value.marketLogin;
  document.querySelector('#sync').disabled = !value.enabled;
  document.querySelector('#disconnect').disabled = !value.connected;
}
async function act(action) {
  const buttons = [...document.querySelectorAll('button')];
  buttons.forEach((b) => (b.disabled = true));
  try {
    show(await chrome.runtime.sendMessage({ action }));
  } catch {
    show({ message: '操作暂时不可用，请重试。' });
  } finally {
    for (const id of ['connect', 'official', 'market']) document.querySelector(`#${id}`).disabled = false;
  }
}
for (const action of ['connect', 'sync', 'disconnect'])
  document.querySelector(`#${action}`).addEventListener('click', () => void act(action));
document.querySelector('#official').addEventListener('click', () => void act('login-replay'));
document.querySelector('#market').addEventListener('click', () => void act('login-market'));
void act('status');
