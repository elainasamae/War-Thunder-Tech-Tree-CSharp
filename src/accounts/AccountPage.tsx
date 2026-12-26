import { localizedSiteHref, uiText } from '../shared/site-language';
import { SiteHeader } from '../shared/SiteHeader';
import { useEffect, useRef, useState } from 'react';
import { ShieldCheck, UserRound, LogOut } from 'lucide-react';
import { accountTimestamp, formatLocalDate } from '../shared/local-time';
import type { AccountUser } from './server';
import ReplaySessionPanel from './ReplaySessionPanel';
import MarketTokenPanel from './MarketTokenPanel';
import PlayerProfileTokenPanel from './PlayerProfileTokenPanel';
import GameBindingPanel from './GameBindingPanel';

const newPasswordPattern = '(?=.*[0-9])(?=.*[\\p{Lu}\\p{Ll}\\p{P}\\p{S}]).{7,128}';
const roles = { member: '普通用户', editor: '黑名单维护者', admin: '管理员' };
function validIdentity(user: AccountUser | null | undefined) {
  return typeof user?.id === 'string' && !!user.id.trim() &&
    typeof user.username === 'string' && !!user.username.trim() &&
    typeof user.role === 'string' && Object.hasOwn(roles, user.role);
}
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
/** Whether this browser was signed in last time, so that the page can stand in its final layout while it asks again. */
const SIGNED_IN = 'wt-signed-in';
function signedInBefore() {
  try {
    return localStorage.getItem(SIGNED_IN) === '1';
  } catch {
    return false;
  }
}
function rememberSignedIn(signedIn: boolean) {
  try {
    if (signedIn) localStorage.setItem(SIGNED_IN, '1');
    else localStorage.removeItem(SIGNED_IN);
  } catch {
    // Private browsing can disable storage.
  }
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
          if (!Array.isArray(data?.users) || !Number.isSafeInteger(data.total) ||
              data.total < data.users.length || !data.users.every((row: AccountUser) =>
                validIdentity(row) && typeof row.createdAt === 'string')) throw new TypeError();
          setUsers(data.users);
          setTotal(data.total);
          setDrafts({});
        }
      })
      .catch((error) => {
        if (!alive) return;
        // Never leave the previous search's accounts available for actions.
        setUsers([]);
        setTotal(0);
        setDrafts({});
        setError(failureText(error));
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
          if (busy || loading) return;
          if (page === 1 && search === query) setRevision((n) => n + 1);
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
        <button className="uid-apply-jump" disabled={loading || !!busy}>{uiText("查询")}</button>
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
      ) : !error && (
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
    [expected, setExpected] = useState(signedInBefore),
    [revision, setRevision] = useState(0);
  function showUser(next: AccountUser | null) {
    setUser(next);
    rememberSignedIn(!!next);
  }
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState(''),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState('');
  const [oldPassword, setOldPassword] = useState(''),
    [newPassword, setNewPassword] = useState('');
  // Fields left with something against their rule: checked on leaving, taken back as soon as the text is right or empty.
  const [wrong, setWrong] = useState<Record<string, boolean>>({});
  const mark = (name: string, bad: boolean) => setWrong((marks) => (!!marks[name] === bad ? marks : { ...marks, [name]: bad }));
  const ruled = (name: string, set: (value: string) => void, follow?: (value: string, left?: boolean) => void) => ({
    'aria-invalid': wrong[name] || undefined,
    onChange: ({ target }: React.ChangeEvent<HTMLInputElement>) => {
      set(target.value);
      if (!target.value || target.validity.valid) mark(name, false);
      follow?.(target.value);
    },
    onBlur: ({ target }: React.FocusEvent<HTMLInputElement>) => {
      mark(name, !!target.value && !target.validity.valid);
      follow?.(target.value, true);
    },
    onInvalid: ({ currentTarget }: React.FormEvent<HTMLInputElement>) => mark(name, !!currentTarget.value),
  });
  const compare = (first: string, second: string, left?: boolean) => {
    const differ = !!second && first !== second;
    if (left || !differ) mark('confirm', differ);
  };
  const [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    void request('session')
      .then((data) => {
        if (data?.user !== null && !validIdentity(data?.user)) throw new TypeError();
        if (alive) showUser(data.user);
      })
      .catch((error) => {
        if (alive) setError(failureText(error));
      })
      .finally(() => {
        if (!alive) return;
        setLoading(false);
        setExpected(false);
      });
    return () => {
      alive = false;
    };
  }, [revision]);
  async function authenticate(e: React.FormEvent) {
    e.preventDefault();
    if (busy || loading) return;
    setError('');
    setMessage('');
    if (mode === 'register' && password !== confirm) {
      mark('confirm', true);
      document.getElementById('account-confirm')?.focus();
      return;
    }
    setBusy(true);
    try {
      const data = await request(mode, 'POST', { username, password });
      if (!validIdentity(data?.user)) throw new TypeError();
      showUser(data.user);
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
      showUser(null);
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
      showUser(null);
      setOldPassword('');
      setNewPassword('');
      setMessage('密码已修改，请重新登录。');
    } catch (error) {
      setError(failureText(error));
    } finally {
      setBusy(false);
    }
  }
  const signedIn = !!user || (loading && expected);
  return (
    <div className="uid-page account-page">
      <SiteHeader current="/account/" />
      <main
        className="uid-main account-main"
        data-account={signedIn ? 'user' : 'guest'}
        data-checking={loading || undefined}
      >
        <div className="uid-heading">
          <div>
            <h1>{uiText(signedIn ? '我的账户' : '登录 / 注册')}</h1>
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
        {signedIn && !user ? (
          <section className="uid-admin-panel account-profile">
            <p role="status">{uiText("正在确认登录状态…")}</p>
          </section>
        ) : !user ? (
          <section className="uid-admin-panel account-login" data-checking={loading || undefined}>
            {loading && <p className="account-checking" role="status">{uiText("正在确认登录状态…")}</p>}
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
                disabled={busy}
                aria-pressed={mode === 'login'}
                onClick={() => {
                  setMode('login');
                  setError('');
                  setWrong({});
                }}
              >{uiText("登录")}</button>
              <button
                disabled={busy}
                aria-pressed={mode === 'register'}
                onClick={() => {
                  setMode('register');
                  setError('');
                  setWrong({});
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
                  aria-describedby="account-username-rule"
                  {...ruled('username', setUsername)}
                />
                <small id="account-username-rule">{uiText("3–32 位字母、数字或下划线，不区分大小写。")}</small>
              </label>
              <label htmlFor="account-password">{uiText("密码")}<input
                  id="account-password"
                  aria-label={uiText("密码")}
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'register' ? 7 : 1}
                  pattern={mode === 'register' ? newPasswordPattern : undefined}
                  title={mode === 'register' ? uiText("7–128 位，须含数字，并含大写字母、小写字母或特殊符号中的至少一种。") : undefined}
                  maxLength={128}
                  value={password}
                  aria-describedby={mode === 'register' ? 'account-password-rule' : undefined}
                  {...ruled('password', setPassword, (value, left) => compare(value, confirm, left))}
                />
                {mode === 'register' && <small id="account-password-rule">{uiText("7–128 位，须含数字，并含大写字母、小写字母或特殊符号中的至少一种。")}</small>}
              </label>
              {mode === 'register' && (
                <label htmlFor="account-confirm">
                  <span className="account-field-name">
                    {uiText("确认密码")}
                    {wrong.confirm && <em id="account-confirm-rule" role="alert">{uiText("两次输入的密码不一致。")}</em>}
                  </span>
                  <input
                    id="account-confirm"
                    aria-label={uiText("确认密码")}
                    type="password"
                    autoComplete="new-password"
                    required
                    maxLength={128}
                    value={confirm}
                    aria-describedby={wrong.confirm ? 'account-confirm-rule' : undefined}
                    aria-invalid={wrong.confirm || undefined}
                    onChange={(e) => {
                      setConfirm(e.target.value);
                      compare(password, e.target.value);
                    }}
                    onBlur={() => compare(password, confirm, true)}
                  />
                </label>
              )}
              <button type="submit" className="uid-primary" disabled={busy || loading}>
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
                  <a className="uid-primary" href={localizedSiteHref('/blacklist/?manage=1#manage')}>{uiText("添加黑名单")}</a>
                )}
                <button className="uid-apply-jump" disabled={busy || loading} onClick={() => void logout()}>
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
                  setRevision((n) => n + 1);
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
                    minLength={7}
                    pattern={newPasswordPattern}
                    title={uiText("7–128 位，须含数字，并含大写字母、小写字母或特殊符号中的至少一种。")}
                    maxLength={128}
                    value={newPassword}
                    aria-describedby="new-password-rule"
                    {...ruled('newPassword', setNewPassword)}
                  />
                  <small id="new-password-rule">{uiText("7–128 位，须含数字，并含大写字母、小写字母或特殊符号中的至少一种。修改后需要重新登录。")}</small>
                </label>
                <button className="uid-primary" disabled={busy || loading}>{uiText("保存新密码")}</button>
              </form>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
