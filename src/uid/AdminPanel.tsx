import { uiText } from '../shared/site-language';
import { useEffect, useState } from 'react';
import { Plus, RefreshCw, ShieldCheck, X, Pencil, Trash2, Search } from 'lucide-react';
import { parsePublicList, validateApplication, type Application, type PublicPlayer } from './core';

const empty: Application = { uid: '', nickname: '', reason: '', evidence: '' };
export default function AdminPanel({
  onAdded,
  onDeleted,
  onClose,
  players,
}: {
  onAdded: (player: PublicPlayer) => void;
  onDeleted: (uid: string) => void;
  onClose: () => void;
  players: PublicPlayer[];
}) {
  const [identity, setIdentity] = useState<{
    signedIn: boolean;
    canManage: boolean;
    canEdit: boolean;
  } | null>(null);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [retry, setRetry] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [aliases, setAliases] = useState('');
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<PublicPlayer | null>(null);
  const matches = players.filter((player) =>
    `${player.uid} ${player.aliases.join(' ')} ${player.reason}`
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase()),
  );
  function reset() {
    setEditing(null);
    setForm(empty);
    setAliases('');
  }
  function edit(player: PublicPlayer) {
    setEditing(player.uid);
    setForm({
      uid: player.uid,
      nickname: player.aliases[0],
      reason: player.reason,
      evidence: player.evidence?.join('\n') ?? '',
    });
    setAliases(player.aliases.slice(1).join('\n'));
    setError('');
    setSuccess('');
    setDeleting(null);
    document.getElementById('admin-nickname')?.focus();
  }
  async function remove() {
    if (!deleting || saving) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const response = await fetch('/api/uid/blacklist', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: deleting.uid }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '删除失败，请稍后重试。');
      if (data.deletedUid !== deleting.uid) throw new Error('删除结果尚未确认，请刷新名单核对。');
      onDeleted(deleting.uid);
      if (editing === deleting.uid) reset();
      setSuccess(`UID ${deleting.uid} 已删除。`);
      setDeleting(null);
    } catch (failure) {
      setError(
        failure instanceof Error &&
          !['TimeoutError', 'AbortError', 'TypeError', 'SyntaxError'].includes(failure.name)
          ? failure.message
          : '删除结果尚未确认，请刷新名单核对后再试。',
      );
    } finally {
      setSaving(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    setIdentity(null);
    setError('');
    void fetch('/api/uid/admin', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        if (typeof data.signedIn !== 'boolean' || typeof data.canManage !== 'boolean')
          throw new Error();
        // The session can change between opening the page and checking the panel.
        const canManage = data.signedIn && data.canManage;
        if (!controller.signal.aborted)
          setIdentity({ signedIn: data.signedIn, canManage, canEdit: canManage && data.canEdit === true });
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('无法确认管理员权限，请重试。');
      });
    return () => controller.abort();
  }, [retry]);
  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const invalid = validateApplication(form, 1);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const response = await fetch('/api/uid/blacklist', {
        method: editing ? 'PUT' : 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          ...(editing
            ? {
                aliases: aliases
                  .split('\n')
                  .map((alias) => alias.trim())
                  .filter(Boolean),
              }
            : {}),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '保存失败，请稍后重试。');
      const [player] = parsePublicList({ Players: [data.player] });
      if (player.uid !== form.uid.trim()) throw new Error('保存结果尚未确认，内容已保留。可刷新名单确认后再试。');
      onAdded(player);
      reset();
      setSuccess(`UID ${player.uid} 已保存，公开名单已更新。`);
    } catch (failure) {
      setError(
        failure instanceof Error && ['TimeoutError', 'AbortError'].includes(failure.name)
          ? '保存结果尚未确认，内容已保留。可刷新名单确认后再试。'
          : failure instanceof TypeError || failure instanceof SyntaxError
            ? '暂时无法连接保存服务，内容已保留。'
            : (failure as Error).message,
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="uid-admin-panel" id="manage" aria-labelledby="manage-title">
      <div className="uid-panel-heading">
        <div>
          <h2 id="manage-title">
            <ShieldCheck size={20} />{uiText(" 管理黑名单")}</h2>
          <p>{uiText("保存后立即更新公开名单。管理员可修改或删除已有记录。")}</p>
        </div>
        <button
          className="uid-icon-button"
          aria-label={uiText("关闭黑名单管理")}
          onClick={onClose}
          disabled={saving}
        >
          <X size={18} />
        </button>
      </div>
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
      {!identity && !error && <p role="status">{uiText("正在确认管理员权限…")}</p>}
      {uiText(!identity && error && (
        <button className="uid-apply-jump" onClick={() => setRetry((value) => value + 1)}>{uiText("重试")}</button>
      ))}
      {identity && !identity.signedIn && (
        <div className="uid-admin-login">
          <p>{uiText("请先登录网站账号，由管理员授予添加权限。")}</p>
          <a className="uid-primary" href="/account/?returnTo=%2Fblacklist%2F%3Fmanage%3D1%23manage">{uiText("登录 / 注册")}</a>
        </div>
      )}
      {identity?.signedIn && !identity.canManage && (
        <p role="alert">{uiText("当前账号没有直接添加权限，请联系管理员授权。")}<a href="/account/">{uiText("查看账户")}</a>
        </p>
      )}
      {identity?.canManage && (
        <form className="uid-admin-form" onSubmit={add} aria-busy={saving}>
          <label htmlFor="admin-uid">{uiText("玩家 UID")}<input
              id="admin-uid"
              required
              inputMode="numeric"
              maxLength={20}
              autoComplete="off"
              value={form.uid}
              readOnly={!!editing}
              disabled={saving}
              onChange={(e) => setForm({ ...form, uid: e.target.value })}
            />
          </label>
          <label htmlFor="admin-nickname">{uiText("玩家昵称")}<input
              id="admin-nickname"
              required
              maxLength={128}
              autoComplete="off"
              value={form.nickname}
              disabled={saving}
              onChange={(e) => setForm({ ...form, nickname: e.target.value })}
            />
          </label>
          <label htmlFor="admin-reason" className="uid-admin-wide">{uiText("添加原因")}<textarea
              id="admin-reason"
              required
              maxLength={1000}
              rows={3}
              value={form.reason}
              disabled={saving}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
          </label>
          <label htmlFor="admin-evidence" className="uid-admin-wide">{uiText("证据链接（选填，每行一个）")}<textarea
              id="admin-evidence"
              maxLength={1000}
              rows={2}
              value={form.evidence}
              disabled={saving}
              onChange={(e) => setForm({ ...form, evidence: e.target.value })}
            />
          </label>
          {uiText(editing && (
            <label className="uid-admin-wide" htmlFor="admin-aliases">{uiText("其他已知昵称（每行一个，可删除旧昵称）")}<textarea
                id="admin-aliases"
                value={aliases}
                rows={2}
                disabled={saving}
                onChange={(event) => setAliases(event.target.value)}
              />
            </label>
          ))}
          <div className="uid-admin-form-actions uid-admin-wide">
            <button className="uid-primary" type="submit" disabled={saving}>
              {saving ? (
                <RefreshCw size={17} className="uid-spin" />
              ) : editing ? (
                <Pencil size={17} />
              ) : (
                <Plus size={17} />
              )}
              {uiText(saving ? '正在保存…' : editing ? '保存修改' : '保存到黑名单')}
            </button>
            {uiText(editing && (
              <button
                className="uid-apply-jump"
                type="button"
                disabled={saving}
                onClick={() => {
                  reset();
                  setError('');
                }}
              >{uiText("取消修改")}</button>
            ))}
          </div>
        </form>
      )}
      {identity?.canEdit && (
        <div className="uid-admin-records">
          <h3>{uiText("已有记录 ")}<small>{players.length}</small>
          </h3>
          <div className="uid-search">
            <Search size={18} />
            <input
              aria-label={uiText("搜索管理记录")}
              placeholder={uiText("搜索 UID、昵称或原因…")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          {deleting && (
            <div className="uid-delete-confirm" role="alert">
              <p>{uiText("确认删除 ")}{uiText(deleting.aliases[0])}（UID {deleting.uid}{uiText("）？删除后将不再显示在本站公开名单中。")}</p>
              <div className="uid-admin-form-actions">
                <button className="uid-danger" disabled={saving} onClick={() => void remove()}>
                  {uiText(saving ? '正在删除…' : '确认删除')}
                </button>
                <button
                  className="uid-apply-jump"
                  disabled={saving}
                  onClick={() => setDeleting(null)}
                >{uiText("取消删除")}</button>
              </div>
            </div>
          )}
          <div className="uid-admin-list">
            {matches.slice(0, 50).map((player) => (
              <article key={player.uid} className="uid-admin-row" data-manage-uid={player.uid}>
                <div>
                  <strong>{uiText(player.aliases[0])}</strong>
                  <code>UID {player.uid}</code>
                  <p>{uiText(player.reason || '公开记录未填写原因')}</p>
                </div>
                <div className="uid-admin-form-actions">
                  <button
                    className="uid-apply-jump"
                    disabled={saving}
                    aria-label={uiText(`修改 UID ${player.uid}`)}
                    onClick={() => edit(player)}
                  >
                    <Pencil size={16} />{uiText("修改")}</button>
                  <button
                    className="uid-danger"
                    disabled={saving}
                    aria-label={uiText(`删除 UID ${player.uid}`)}
                    onClick={() => {
                      setDeleting(player);
                      setError('');
                      setSuccess('');
                    }}
                  >
                    <Trash2 size={16} />{uiText("删除")}</button>
                </div>
              </article>
            ))}
          </div>
          {!matches.length && <p className="uid-muted">{uiText("没有匹配的记录。")}</p>}
          {matches.length > 50 && (
            <p className="uid-muted">{uiText("匹配 ")}{matches.length}{uiText(" 条，当前显示前 50 条。请搜索 UID 或昵称定位记录。")}</p>
          )}
        </div>
      )}
    </section>
  );
}
