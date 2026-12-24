import { uiText } from '../shared/site-language';
import { SiteHeader } from '../shared/SiteHeader';
import { useEffect, useRef, useState } from 'react';
import { ShieldCheck, UserRound, LogOut } from 'lucide-react';
import { accountTimestamp, formatLocalDate } from '../shared/local-time';
import type { AccountUser } from './server';
import ReplaySessionPanel from './ReplaySessionPanel';
import MarketTokenPanel from './MarketTokenPanel';
import PlayerProfileTokenPanel from './PlayerProfileTokenPanel';
import GameBindingPanel from './GameBindingPanel';

const roles = { member: '普通用户', editor: '黑名单维护者', admin: '管理员' };
async function request(path: string, method = 'GET', body?: unknown) {
  const response = await fetch(`/api/accounts/${path}`, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '操作失败，请稍后重试。');
  return data;
}
function failureText(error: unknown) {
  return error instanceof TypeError ||
    error instanceof SyntaxError ||
    (error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name))
    ? '暂时无法确认操作结果，请刷新后重试。'
    : (error as Error).message;
}
function returnPath() {
  const value = new URLSearchParams(location.search).get('returnTo');
  return value?.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !/[\u0000-\u001f]/.test(value)
    ? value
    : '';
}
function Users({ changed, currentUserId }: { changed: () => void; currentUserId: string }) {
  const [users, setUsers] = useState<AccountUser[]>([]),
    [total, setTotal] = useState(0);
  const [search, setSearch] = useState(''),
    [query, setQuery] = useState(''),
    [page, setPage] = useState(1);
  const [drafts, setDrafts] = useState<Record<string, AccountUser['role']>>({});
  const [busy, setBusy] = useState(''),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [success, setSuccess] = useState(''),
    [revision, setRevision] = useState(0);
  const [deleting, setDeleting] = useState<AccountUser | null>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (deleting) deleteDialog.current?.showModal();
  }, [deleting]);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    void request(`users?q=${encodeURIComponent(query)}&page=${page}`)
      .then((data) => {
        if (alive) {
          setUsers(data.users);
          setTotal(data.total);
          setDrafts({});
        }
      })
      .catch((error) => {
        if (alive) setError(failureText(error));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [query, page, revision]);
  async function save(user: AccountUser) {
    setBusy(user.id);
    setError('');
    setSuccess('');
    try {
      const nextRole = drafts[user.id] || user.role;
      await request(`users/${user.id}/role`, 'PATCH', { role: nextRole });
      setSuccess(`${user.username} 的权限已设为${roles[nextRole]}。`);
      setRevision((n) => n + 1);
      changed();
    } catch (error) {
      setError(failureText(error));
    } finally {
      setBusy('');
    }
  }
  async function removeUser() {
    if (!deleting || busy) return;
    const target = deleting;
    setBusy(target.id);
    setError('');
    setSuccess('');
    try {
      await request(`users/${target.id}`, 'DELETE', {});
      setDeleting(null);
      setSuccess(`${target.username} 已删除，其登录会话已失效。`);
      if (page > 1 && users.length === 1) setPage((p) => p - 1);
      setRevision((n) => n + 1);
    } catch (error) {
      setError(failureText(error));
      setDeleting(null);
    } finally {
      setBusy('');
    }
  }
  return (
    <section className="uid-admin-panel account-users" aria-labelledby="users-title">
      <div className="uid-panel-heading">
        <div>
          <h2 id="users-title">
            <ShieldCheck size={20} />{uiText(" 用户权限")}</h2>
          <p>{uiText("管理员可以分配权限和删除其他用户；admin 为固定管理员。")}</p>
        </div>
        <span>{total}{uiText(" 个账号")}</span>
      </div>
      <form
        className="account-search"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(search);
        }}
      >
        <label htmlFor="user-search">{uiText("查找用户名")}</label>
        <input
          id="user-search"
          maxLength={32}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="uid-apply-jump" disabled={loading}>{uiText("查询")}</button>
      </form>
      {uiText(error && (
        <p className="uid-form-error" role="alert">
          {uiText(error)}
        </p>
      ))}
      {uiText(success && (
        <p className="uid-admin-success" role="status">
          {uiText(success)}
        </p>
      ))}
      {loading ? (
        <p role="status">{uiText("正在读取用户…")}</p>
      ) : users.length ? (
        <div className="account-user-list">
          {users.map((user) => {
            const protectedUser = user.protected || user.username.toLowerCase() === 'admin';
            return (
              <div className="account-user-row" key={user.id}>
                <div>
                  <strong>{user.username}</strong>
                  <small>{uiText("注册于 ")}{uiText(formatLocalDate(accountTimestamp(user.createdAt)))}</small>
                </div>
                {protectedUser ? (
                  <span className="account-protected">{uiText("固定管理员 · 受保护")}</span>
                ) : (
                  <label>
                    <span className="account-sr-only">{user.username}{uiText(" 的权限")}</span>
                    <select
                      aria-label={uiText(`${user.username} 的权限`)}
                      value={drafts[user.id] || user.role}
                      disabled={!!busy}
                      onChange={(e) =>
                        setDrafts({ ...drafts, [user.id]: e.target.value as AccountUser['role'] })
                      }
                    >
                      {Object.entries(roles).map(([value, label]) => (
                        <option key={value} value={value}>
                          {uiText(label)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {!protectedUser && (
                  <div className="account-row-actions">
                    <button
                      className="uid-apply-jump"
                      disabled={!!busy || !drafts[user.id] || drafts[user.id] === user.role}
                      onClick={() => void save(user)}
                    >
                      {uiText(busy === user.id ? '正在保存…' : '保存权限')}
                    </button>
                    {user.id !== currentUserId && (
                      <button
                        className="uid-apply-jump account-delete"
                        disabled={!!busy || loading}
                        onClick={() => setDeleting(user)}
                      >{uiText("删除用户")}</button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p>{uiText("没有找到匹配账号。")}</p>
      )}
      <div className="account-pagination">
        <button
          className="uid-apply-jump"
          disabled={page <= 1 || loading || !!busy}
          onClick={() => setPage((p) => p - 1)}
        >{uiText("上一页")}</button>
        <span>{uiText("第 ")}{page}{uiText(" 页")}</span>
        <button
          className="uid-apply-jump"
          disabled={page * 30 >= total || loading || !!busy}
          onClick={() => setPage((p) => p + 1)}
        >{uiText("下一页")}</button>
        <button
          className="uid-apply-jump"
          disabled={loading || !!busy}
          onClick={() => setRevision((n) => n + 1)}
        >{uiText("刷新")}</button>
      </div>
      {deleting && (
        <dialog
          className="account-delete-dialog"
          ref={deleteDialog}
          aria-labelledby="delete-user-title"
          aria-describedby="delete-user-description"
          onCancel={(event) => {
            event.preventDefault();
            if (!busy) setDeleting(null);
          }}
        >
          <h2 id="delete-user-title">{uiText("删除用户 ")}{deleting.username}？</h2>
          <p id="delete-user-description">{uiText("账号会永久删除，所有登录会话立即失效。已发布的黑名单记录会保留。")}</p>
          <div className="account-actions">
            <button
              className="uid-apply-jump"
              autoFocus
              disabled={!!busy}
              onClick={() => setDeleting(null)}
            >{uiText("取消")}</button>
            <button
              className="uid-apply-jump account-delete"
              disabled={!!busy}
              onClick={() => void removeUser()}
            >
              {uiText(busy ? '正在删除…' : '确认删除')}
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
export default function AccountPage() {
  const [user, setUser] = useState<AccountUser | null>(null),
    [loading, setLoading] = useState(true),
    [revision, setRevision] = useState(0);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState(''),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState('');
  const [oldPassword, setOldPassword] = useState(''),
    [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    void request('session')
      .then((data) => {
        if (alive) setUser(data.user);
      })
      .catch((error) => {
        if (alive) setError(failureText(error));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [revision]);
  async function authenticate(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setMessage('');
    if (mode === 'register' && password !== confirm) {
      setError('两次输入的密码不一致。');
      return;
    }
    setBusy(true);
    try {
      const data = await request(mode, 'POST', { username, password });
      setUser(data.user);
      setPassword('');
      setConfirm('');
      const target = returnPath();
      if (target) location.assign(target);
    } catch (error) {
      setError(failureText(error));
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await request('logout', 'POST', {});
      setUser(null);
      setPassword('');
      setOldPassword('');
      setNewPassword('');
    } catch (error) {
      setError(failureText(error));
    } finally {
      setBusy(false);
    }
  }
  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await request('password', 'POST', { currentPassword: oldPassword, password: newPassword });
      setUser(null);
      setOldPassword('');
      setNewPassword('');
      setMessage('密码已修改，请重新登录。');
    } catch (error) {
      setError(failureText(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="uid-page account-page">
      <SiteHeader current="/account/" />
      <main className="uid-main account-main">
        <div className="uid-heading">
          <div>
            <h1>{uiText(user ? '我的账户' : '登录 / 注册')}</h1>
          </div>
        </div>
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
        {loading ? (
          <p role="status">{uiText("正在确认登录状态…")}</p>
        ) : !user ? (
          <section className="uid-admin-panel account-login">
            {uiText(error && (
              <button
                className="uid-apply-jump"
                onClick={() => {
                  setError('');
                  setRevision((n) => n + 1);
                }}
              >{uiText("重新检查登录状态")}</button>
            ))}
            <div className="account-tabs">
              <button
                aria-pressed={mode === 'login'}
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
              >{uiText("登录")}</button>
              <button
                aria-pressed={mode === 'register'}
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
              >{document.documentElement.lang === "ru" ? "Регистрация" : uiText("注册账户")}</button>
            </div>
            <form className="account-form" onSubmit={authenticate} aria-busy={busy}>
              <label htmlFor="account-username">{uiText("用户名")}<input
                  id="account-username"
                  aria-label={uiText("用户名")}
                  autoComplete="username"
                  required
                  pattern="[A-Za-z0-9_]{3,32}"
                  minLength={3}
                  maxLength={32}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
                <small>{uiText("3–32 位字母、数字或下划线，不区分大小写。")}</small>
              </label>
              <label htmlFor="account-password">{uiText("密码")}<input
                  id="account-password"
                  aria-label={uiText("密码")}
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'register' ? 10 : 1}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {mode === 'register' && <small>{uiText("至少 10 个字符。")}</small>}
              </label>
              {mode === 'register' && (
                <label htmlFor="account-confirm">{uiText("确认密码")}<input
                    id="account-confirm"
                    aria-label={uiText("确认密码")}
                    type="password"
                    autoComplete="new-password"
                    required
                    maxLength={128}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </label>
              )}
              <button type="submit" className="uid-primary" disabled={busy}>
                {uiText(busy ? '正在提交…' : mode === 'register' ? '创建账户' : '登录账户')}
              </button>
              {mode === 'register' && <p>{uiText("新账号为普通用户。直接添加黑名单需由管理员授权。")}</p>}
            </form>
          </section>
        ) : (
          <>
            <section className="uid-admin-panel account-profile">
              <div>
                <h2>
                  <UserRound size={20} /> {user.username}
                </h2>
                <p>{uiText(roles[user.role])}</p>
              </div>
              <div className="account-actions">
                {user.role !== 'member' && (
                  <a className="uid-primary" href="/blacklist/?manage=1#manage">{uiText("添加黑名单")}</a>
                )}
                <button className="uid-apply-jump" disabled={busy} onClick={() => void logout()}>
                  <LogOut size={16} />{uiText(" 退出登录")}</button>
              </div>
            </section>
            <GameBindingPanel />
            {user.role === 'admin' && user.username.toLowerCase() === 'admin' && (
              <>
                <ReplaySessionPanel />
                <MarketTokenPanel />
                <PlayerProfileTokenPanel />
              </>
            )}
            {user.role === 'admin' && (
              <Users
                currentUserId={user.id}
                changed={() => {
                  void request('session')
                    .then((data) => setUser(data.user))
                    .catch((error) => setError(failureText(error)));
                }}
              />
            )}
            <section className="uid-admin-panel account-login">
              <h2>{uiText("修改密码")}</h2>
              <form className="account-form" onSubmit={changePassword}>
                <label htmlFor="old-password">{uiText("当前密码")}<input
                    id="old-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    maxLength={128}
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                  />
                </label>
                <label htmlFor="new-password">{uiText("新密码")}<input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={10}
                    maxLength={128}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <small>{uiText("至少 10 个字符。修改后需要重新登录。")}</small>
                </label>
                <button className="uid-primary" disabled={busy}>{uiText("保存新密码")}</button>
              </form>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
