import { uiText } from '../shared/site-language';
import { useEffect, useState } from 'react';
import { formatLocalDateTime } from '../shared/local-time';

// A Gaijin account token for reading players' public profiles (avatar, title, level) from the
// companion app backend (admin only). Kept apart from the market token; for now only tested here.
type Status = {
  configured: boolean;
  updatedAt: string | null;
  expiresAt: number | null;
  lastTest: { at: string; ok: boolean; how: string | null; error: string | null } | null;
};
type Test = {
  user?: { id: string; nick: string };
  users?: { id: string; nick: string }[];
  how?: string;
  profile: Record<string, unknown> | null;
};
const snippet = 'JSON.parse(localStorage.getItem("MarketApp,auth,tokenPair")).token';
const seconds = (ts: number | null) => (ts ? new Date(ts * 1000).toISOString() : null);

async function call(body?: unknown) {
  const response = await fetch('/api/player-profile/admin', {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '玩家档案服务暂时不可用。');
  return result as Status & { test?: Test };
}

export default function PlayerProfileTokenPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [token, setToken] = useState(''),
    [nick, setNick] = useState(''),
    [test, setTest] = useState<Test | null>(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  useEffect(() => {
    let alive = true;
    void call()
      .then((s) => alive && setStatus(s))
      .catch(() => alive && setError('暂时无法读取玩家档案 Token 状态，请刷新后重试。'))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, []);
  async function act(body: unknown, done: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await call(body);
      setStatus(result);
      if (result.test) setTest(result.test);
      setToken('');
      setMessage(done);
    } catch (error) {
      setError((error as Error).name === 'TimeoutError' ? '暂时无法确认操作结果，请刷新后重试。' : (error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="player-profile-token" className="uid-admin-panel replay-session-panel" aria-labelledby="player-profile-token-title">
      <h2 id="player-profile-token-title">{uiText("玩家档案 Token")}</h2>
      <p>{uiText("用来从官方手机伴侣 App 的接口读取玩家公开档案（头像编号、称号、等级、联队）。请用专门准备的 Gaijin 账号（建议小号），不要用市场行情的账号；Token 只保存在服务器，网页和接口都不会回显。目前只在这里测试，不会公开显示。")}</p>
      {status && (
        <div className="replay-session-status" role="status">
          <strong>{uiText(status.configured ? '已保存 Token' : '尚未设置 Token')}</strong>
          <span>{uiText("Token 过期：")}{uiText(formatLocalDateTime(seconds(status.expiresAt), status.configured ? '未知' : '尚未设置'))}</span>
          <span>{uiText("最近保存：")}{uiText(formatLocalDateTime(status.updatedAt, '尚未保存'))}</span>
          {status.lastTest && (
            <span>{uiText("最近测试：")}{uiText(formatLocalDateTime(status.lastTest.at, ''))} ·{' '}
              {uiText(status.lastTest.ok ? `成功（${status.lastTest.how}）` : `失败：${status.lastTest.error ?? '未知原因'}`)}
            </span>
          )}
        </div>
      )}
      <form
        className="account-form"
        onSubmit={(e) => {
          e.preventDefault();
          void act({ token }, 'Token 已保存，可以测试了。');
        }}
      >
        <label htmlFor="player-profile-token-input">{uiText("新的档案 Token")}<textarea
            id="player-profile-token-input"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            rows={3}
            maxLength={16000}
            required
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
          />
        </label>
        <small>{uiText("用这个账号登录 trade.gaijin.net，按 F12 打开控制台，执行 ")}<code>{uiText(snippet)}</code>{uiText("，把输出的内容（eyJ… 开头）粘贴在此处。不要发到聊天中。")}</small>
        <div className="account-actions">
          <button className="uid-primary" disabled={busy || !token.trim()}>
            {uiText(busy ? '正在处理…' : '保存 Token')}
          </button>
          <button type="button" className="uid-apply-jump" disabled={busy || !status?.configured} onClick={() => void act({ action: 'clear' }, '已删除服务器上的档案 Token。')}>{uiText("删除 Token")}</button>
        </div>
      </form>
      <form
        className="account-form"
        onSubmit={(e) => {
          e.preventDefault();
          void act({ action: 'test', nick }, '测试完成。');
        }}
      >
        <label htmlFor="player-profile-test-nick">{uiText("测试玩家昵称")}<input id="player-profile-test-nick" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={64} autoComplete="off" spellCheck={false} disabled={busy} />
        </label>
        <div className="account-actions">
          <button className="uid-primary" disabled={busy || !status?.configured || !nick.trim()}>{uiText("读取这个玩家的档案")}</button>
        </div>
      </form>
      {test && (
        <pre className="player-profile-test" aria-label={uiText("测试结果")}>
          {uiText(JSON.stringify(test, null, 2))}
        </pre>
      )}
      {uiText(error && (
        <p className="uid-form-error" role="alert">
          {uiText(error)}
        </p>
      ))}
      {uiText(message && (
        <p className="uid-admin-success" role="status">
          {uiText(message)}
        </p>
      ))}
    </section>
  );
}
