import { uiText } from '../shared/site-language';
import { useState } from 'react';
import { ChevronDown, ScanSearch } from 'lucide-react';
import type { PublicSuspicion } from './replay-tracks';
import { fetchReplayTracks } from './tracks-client';

// Everyone sees only the score. Administrators also get the indicators, named and explained by
// the server, so nothing about how the score is worked out ships in the public page code.
const level = (score: number) => (score >= 60 ? 'high' : score >= 30 ? 'medium' : 'low');
const LEVEL_LABEL = { high: '高', medium: '中', low: '低' } as const;

function Score({ player }: { player: PublicSuspicion }) {
  if (player.score === undefined) return <span className="suspicion-score is-none">{uiText("数据不足")}</span>;
  return (
    <span className={`suspicion-score is-${level(player.score)}`}>
      {player.score}
      <small>{uiText(LEVEL_LABEL[level(player.score)])}</small>
    </span>
  );
}

/** Experimental suspicion score of one replay for the searched player, beside the whole lobby. */
export function SuspicionCheck({ replayId, nickname }: { replayId: string; nickname: string }) {
  const [state, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'loading'; parts: number }
    | { kind: 'error'; message: string }
    | { kind: 'done'; players: PublicSuspicion[] }
  >({ kind: 'idle' });
  const [lobby, setLobby] = useState(false);
  async function run() {
    setState({ kind: 'loading', parts: 0 });
    try {
      const result = await fetchReplayTracks(replayId, (parts) => setState({ kind: 'loading', parts }));
      setState({ kind: 'done', players: result.suspicion ?? [] });
    } catch (error) {
      setState({ kind: 'error', message: (error as Error).message });
    }
  }
  if (state.kind === 'idle' || state.kind === 'error')
    return (
      <div className="suspicion">
        <button type="button" className="suspicion-run" onClick={run}>
          <ScanSearch size={15} aria-hidden="true" />{uiText("外挂可疑度分析（测试）")}</button>
        {state.kind === 'error' && <p className="suspicion-note" role="alert">{uiText(state.message)}</p>}
      </div>
    );
  if (state.kind === 'loading')
    return (
      <div className="suspicion" role="status">
        <p className="suspicion-note">{uiText("正在分析整场回放")}{uiText(state.parts ? `（已读 ${state.parts} 段）` : '')}…</p>
      </div>
    );
  const me = state.players.find((p) => p.name.toLowerCase() === nickname.toLowerCase());
  const columns = state.players.find((p) => p.details)?.details!.indicators ?? [];
  return (
    <section className="suspicion" aria-label={uiText("外挂可疑度分析")}>
      <div className="suspicion-head">
        <h4>{uiText("外挂可疑度（测试）")}</h4>
        {me && <Score player={me} />}
      </div>
      {!me ? (
        <p className="suspicion-note">{uiText("回放中没有找到 ")}{nickname}{uiText(" 的地面载具数据（可能只驾驶了飞机或直升机）。")}</p>
      ) : me.score === undefined ? (
        <p className="suspicion-note">{nickname}{uiText(" 在这局中的有效数据太少，无法评估。")}</p>
      ) : null}
      {me?.details && (
        <ul className="suspicion-indicators" aria-label={uiText("指标明细（管理员可见）")}>
          {me.details.indicators.map((i) => (
            <li key={i.key} title={uiText(i.help)}>
              <span>{uiText(i.name)}</span>
              <b>
                {i.value}
                {uiText(i.unit)}
              </b>
              <small>{uiText("同局中位 ")}{i.median}
                {uiText(i.unit)} · {uiText(i.z === undefined ? '样本不足' : `偏离 ${i.z > 0 ? '+' : ''}${i.z}`)}{uiText(" · 样本 ")}{i.samples}
              </small>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="suspicion-lobby-toggle" aria-expanded={lobby} onClick={() => setLobby((v) => !v)}>
        <ChevronDown size={14} aria-hidden="true" />
        {uiText(lobby ? '收起同局玩家' : `查看同局全部玩家（${state.players.length} 人）`)}
      </button>
      {lobby && (
        <div className="suspicion-table-wrap">
          <table className="suspicion-table">
            <thead>
              <tr>
                <th>{uiText("玩家")}</th>
                <th>{uiText("可疑度")}</th>
                {columns.map((c) => (
                  <th key={c.key} title={uiText(c.help)}>
                    {uiText(c.name)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state.players.map((p) => (
                <tr key={p.slot} className={p === me ? 'is-me' : ''}>
                  <td>
                    {uiText(p.name)}
                    {me && <small>{uiText(p === me ? '本人' : p.team === me.team ? '队友' : '敌方')}</small>}
                  </td>
                  <td>
                    <Score player={p} />
                  </td>
                  {columns.map((c) => {
                    const i = p.details?.indicators.find((x) => x.key === c.key);
                    return (
                      <td key={c.key}>
                        {uiText(i?.value ?? '—')}
                        {i?.z !== undefined && i.z >= 2 && <small className="suspicion-high">+{i.z}</small>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="suspicion-note">{uiText("测试功能：分数由回放数据统计得出，并与同局其他玩家比较。分数高只说明这局表现与同局明显不同，结果仅供参考，不能作为作弊证据。")}</p>
    </section>
  );
}
