import { uiText } from '../shared/site-language';
import { useEffect, useState } from 'react';
import { formatLocalDateTime } from '../shared/local-time';

type Status = {
  configured: boolean;
  updatedAt: string | null;
  checkedAt: string | null;
  code: string;
  storageError: boolean;
  sync?: { connected: boolean; pairedAt: string | null; lastAt: string | null };
};
const states: Record<string, string> = {
  OK: '查询授权有效',
  UNCHECKED: '等待验证',
  AUTH_NOT_CONFIGURED: '尚未配置',
  AUTH_EXPIRED: '需要重新登录官网',
  UPSTREAM_FORBIDDEN: '官网拒绝访问，需要检查登录验证或服务器访问',
  UPSTREAM_INVALID: '官网数据无效，需要检查登录状态',
};
async function session(body?: unknown) {
  const response = await fetch('/api/replays/admin/session', {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '授权服务暂时不可用。');
  return result as Status;
}
export default function ReplaySessionPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [cookie, setCookie] = useState(''),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  useEffect(() => {
    let alive = true;
    void session()
      .then((s) => {
        if (alive) setStatus(s);
      })
      .catch(() => {
        if (alive) setError('暂时无法读取授权状态，请刷新后重试。');
      })
      .finally(() => {
        if (alive) setBusy(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  async function submit(check = false) {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const next = await session(check ? { action: 'check' } : { cookie });
      setStatus(next);
      if (!check) setCookie('');
      setMessage(check ? '已通过官网实际查询验证。' : '授权已验证并保存。');
    } catch (error) {
      setError(
        error instanceof TypeError ||
          error instanceof SyntaxError ||
          (error as Error).name === 'TimeoutError'
          ? '暂时无法确认操作结果，请刷新状态后重试。'
          : (error as Error).message,
      );
      // Invalid replacement keeps the old session; independently refresh its safe status.
      try {
        setStatus(await session());
      } catch {
        /* retain visible status */
      }
    } finally {
      setBusy(false);
    }
  }
  async function revokeSync() {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      setStatus(await session({ action: 'revoke-sync' }));
      setMessage('同步助手权限已撤销。');
    } catch {
      setError('暂时无法确认撤销结果，请刷新后重试。');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      id="replay-session"
      className="uid-admin-panel replay-session-panel"
      aria-labelledby="replay-session-title"
    >
      <h2 id="replay-session-title">{uiText("回放查询授权")}</h2>
      <p>{uiText("使用专用 Gaijin 小号登录官网。服务器保存官网更新的登录态，重新部署后继续保留；官网要求重新登录时仍需更新授权。")}</p>
      {status && (
        <div className="replay-session-status" role="status">
          <strong>
            {uiText(status.configured ? states[status.code] || '官网查询暂时不可用' : '尚未配置授权')}
          </strong>
          <span>{uiText("最近验证：")}{uiText(formatLocalDateTime(status.checkedAt, '尚未验证'))}
          </span>
          <span>{uiText("最近保存：")}{uiText(formatLocalDateTime(status.updatedAt, '尚未保存'))}
          </span>
          {status.storageError && <strong>{uiText("持久保存失败，请检查服务器存储。")}</strong>}
        </div>
      )}
      <div className="account-actions">
        <a
          className="uid-apply-jump"
          href="https://warthunder.com/en/play"
          target="_blank"
          rel="noopener noreferrer"
        >{uiText("注册专用小号")}</a>
        <a
          className="uid-apply-jump"
          href="https://warthunder.com/en/tournament/replay/"
          target="_blank"
          rel="noopener noreferrer"
        >{uiText("打开官网回放")}</a>
        <button
          className="uid-apply-jump"
          disabled={busy || !status?.configured}
          onClick={() => void submit(true)}
        >{uiText("验证当前授权")}</button>
      </div>
      <div className="replay-sync-help">
        <h3>{uiText("自动获取授权")}</h3>
        <p>{uiText("安装同步助手后，在同一浏览器登录专用小号、Gaijin 市场和本站 admin，点击助手的“连接网站并自动同步”。之后回放授权和市场 Token 都自动同步，并在快到期前自动更新，无需复制 Cookie 或 Token。")}</p>
        <p>{uiText("助手仅读取战雷官网 Cookie 和市场页面里的市场 Token，发送到当前服务器；不读取、不保存密码。浏览器需保持运行；需要重新登录（验证码、双重验证）时，助手图标会显示红色“!”并弹出通知，点击即可打开登录页，登录后自动同步。")}</p>
        <div className="account-actions">
          <a className="uid-primary" href="/downloads/replay-sync.zip" download>{uiText("下载同步助手（Edge / Chrome）")}</a>
          {status?.sync?.connected && (
            <button className="uid-apply-jump" disabled={busy} onClick={() => void revokeSync()}>{uiText("撤销同步助手")}</button>
          )}
        </div>
        <p>{uiText("助手状态：")}{uiText(status?.sync?.connected ? '已连接' : '尚未连接')}
          {uiText(status?.sync?.lastAt && ` · 最近同步 ${formatLocalDateTime(status.sync.lastAt)}`)}
        </p>
        <details>
          <summary>{uiText("安装方法")}</summary>
          <ol>
            <li>{uiText("下载并解压到固定文件夹。")}</li>
            <li>{uiText("Edge 打开 edge://extensions，Chrome 打开 chrome://extensions。")}</li>
            <li>{uiText("开启“开发人员模式”，选择“加载解压缩的扩展”，选中包含 manifest.json 的文件夹。")}</li>
            <li>{uiText("登录官网小号、Gaijin 市场和本站 admin 后，打开助手图标并连接。看到“授权已验证并同步”才表示成功。")}</li>
            <li>{uiText("从旧版升级：把新文件覆盖到原来的文件夹，在扩展页点击“重新加载”，无需重新连接。")}</li>
          </ol>
        </details>
      </div>
      <form
        className="account-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label htmlFor="replay-cookie">{uiText("新的官网登录态")}<textarea
            id="replay-cookie"
            value={cookie}
            onChange={(e) => setCookie(e.target.value)}
            rows={3}
            maxLength={32000}
            required
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
          />
        </label>
        <small>{uiText("官网登录后，按 F12 → 网络，查询一次回放，打开 /en/api/replay 请求，复制请求标头中的 Cookie 值并粘贴在此处。不要发到聊天中。仅 admin 可以更新，网页不会回显已保存的值。")}</small>
        <button className="uid-primary" disabled={busy || !cookie.trim()}>
          {uiText(busy ? '正在验证…' : '验证并保存授权')}
        </button>
      </form>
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
