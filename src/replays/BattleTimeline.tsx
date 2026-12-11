import { uiText } from '../shared/site-language';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ListOrdered, RotateCcw } from 'lucide-react';
import type { BattleTimeline as Timeline } from './core';
import { readReplayResponse } from './client-response';
import { parseVehicleStats } from './vehicle-statistics';
import { useVehicleNames } from '../shared/vehicle-display-names';
import type { BattlePrResult, VehicleBattleStats } from './core';

function elapsed(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)} 分 ${String(seconds % 60).padStart(2, '0')} 秒`;
}
export function BattleTimeline({
  replayId,
  nickname,
  onVehiclesConfirmed,
  onStatisticsConfirmed,
}: {
  replayId: string;
  nickname: string;
  onVehiclesConfirmed?: (vehicles: { id: string; name: string }[]) => void;
  onStatisticsConfirmed?: (id: string, value: VehicleBattleStats, pr?: BattlePrResult | null) => void;
}) {
  const names = useVehicleNames();
  const [open, setOpen] = useState(false),
    [loading, setLoading] = useState(false);
  const [data, setData] = useState<Timeline | null>(null),
    [error, setError] = useState('');
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function load() {
    if (loading) return;
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ nickname, timeline: replayId, limit: '1' });
      const response = await fetch(`/api/replays?${params}`, {
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(75000)]),
      });
      const result = await readReplayResponse<Timeline>(response);
      if (
        result.replayId !== replayId ||
        !['available', 'partial', 'unavailable'].includes(result.status) ||
        !Array.isArray(result.events) ||
        result.events.some(
          (e: Timeline['events'][number]) =>
            !Number.isFinite(e.timeMs) ||
            e.timeMs < 0 ||
            typeof e.label !== 'string' ||
            [
              e.vehicle,
              e.weapon,
              e.targetVehicle,
              e.targetWeapon,
              e.attackerVehicle,
              e.attackerWeapon,
            ].some(
              (item) =>
                item !== undefined &&
                (!item ||
                  typeof item.id !== 'string' ||
                  typeof item.name !== 'string' ||
                  item.id.length > 256 ||
                  item.name.length > 256),
            ) ||
            [e.targetPlayer, e.attackerPlayer].some(
              (name) => name !== undefined && typeof name !== 'string',
            ),
        )
      )
        throw Error('详细战绩数据无效，请稍后重试。');
      if (controller.signal.aborted) return;
      setData(result);
      const statistics = parseVehicleStats(result.vehicleStats);
      if (statistics) onStatisticsConfirmed?.(replayId, statistics, result.pr);
      // These events already belong to the queried player's verified UID/slot.
      // Victim/attacker equipment on the other side must never become their sortie.
      const vehicles = [
        ...new Map(
          result.events.flatMap((event) =>
            ['kill', 'critical', 'severe', 'death'].includes(event.kind) && event.vehicle
              ? [[event.vehicle.id, event.vehicle] as const]
              : [],
          ),
        ).values(),
      ];
      if (vehicles.length) onVehiclesConfirmed?.(vehicles);
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(
        e instanceof Error && ['TimeoutError', 'AbortError'].includes(e.name)
          ? '读取事件超时，请稍后重试。'
          : e instanceof TypeError || e instanceof SyntaxError
            ? '无法连接详细战绩服务，请稍后重试。'
            : (e as Error).message,
      );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !data && !loading) void load();
  }
  const panelId = `timeline-${replayId}`;
  return (
    <div className="replay-timeline">
      <button
        type="button"
        className="uid-secondary replay-timeline-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <ListOrdered size={16} />
        {uiText(open ? '收起详细战绩' : '详细战绩')}
        <ChevronDown size={16} className={open ? 'is-open' : ''} />
      </button>
      {open && (
        <section
          id={panelId}
          className="replay-timeline-panel"
          aria-label={uiText("战绩时间线")}
          aria-busy={loading}
        >
          <h5>{uiText("战绩时间线")}</h5>
          {loading && <p role="status">{uiText("正在读取回放事件，首次查询可能需要一些时间…")}</p>}
          {uiText(error && <p role="alert">{uiText(error)}</p>)}
          {data && (
            <>
              {uiText(data.reason && <p role="status">{uiText(data.reason)}</p>)}
              {!!data.events.length && (
                <ol>
                  {data.events.map((event, index) => (
                    <li
                      key={`${event.timeMs}-${event.kind}-${index}`}
                      className={`event-${event.kind}`}
                    >
                      <time>{uiText(elapsed(event.timeMs))}</time>
                      <div className="replay-event-body">
                        <span>{uiText(event.label)}</span>
                        {event.kind === 'kill' && (
                          <dl className="replay-event-equipment">
                            <div>
                              <dt>{uiText("使用载具")}</dt>
                              <dd className="wt-vehicle-name" title={uiText(event.vehicle?.id)}>
                                {uiText(names.label(event.vehicle?.id, event.vehicle?.name || '载具未确认'))}
                              </dd>
                            </div>
                            <div>
                              <dt>{uiText("武器／弹药")}</dt>
                              <dd title={uiText(event.weapon?.id)}>{uiText(event.weapon?.name || '回放未提供')}</dd>
                            </div>
                            <div>
                              <dt>{uiText("击毁目标")}</dt>
                              <dd title={uiText(event.targetWeapon?.id || event.targetVehicle?.id)}>
                                {uiText(event.targetWeapon
                                  ? `${event.targetWeapon.name}（武器）`
                                  : <span className="wt-vehicle-name">{uiText(names.label(event.targetVehicle?.id, event.targetVehicle?.name || '目标载具未确认'))}</span>)}
                                {uiText(event.targetPlayer && <small>{uiText(event.targetPlayer)}</small>)}
                              </dd>
                            </div>
                          </dl>
                        )}
                        {event.kind === 'death' && (
                          <dl className="replay-event-equipment">
                            <div>
                              <dt>{uiText("损失载具")}</dt>
                              <dd className="wt-vehicle-name" title={uiText(event.vehicle?.id)}>
                                {uiText(names.label(event.vehicle?.id, event.vehicle?.name || '载具未确认'))}
                              </dd>
                            </div>
                            {uiText((event.attackerPlayer || event.attackerVehicle) && (
                              <div>
                                <dt>{uiText("攻击方")}</dt>
                                <dd title={uiText(event.attackerVehicle?.id)}>
                                  <span className="wt-vehicle-name">{uiText(names.label(event.attackerVehicle?.id, event.attackerVehicle?.name || '载具未确认'))}</span>
                                  {uiText(event.attackerPlayer && <small>{uiText(event.attackerPlayer)}</small>)}
                                </dd>
                              </div>
                            ))}
                            {event.attackerWeapon && (
                              <div>
                                <dt>{uiText("武器／弹药")}</dt>
                                <dd title={uiText(event.attackerWeapon.id)}>{uiText(event.attackerWeapon.name)}</dd>
                              </div>
                            )}
                          </dl>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              {!data.events.length && data.status !== 'unavailable' && (
                <p>{uiText("此局未读取到该玩家可确认的击杀、占点、损伤或载具损失事件。")}</p>
              )}
              {data.status !== 'unavailable' && (
                <small>{uiText("时间从本局回放开始计算。载具只显示已关联确认的记录；缺失信息不推测。助攻及得分变化的发生时间暂未解析。")}{uiText(data.events.some((event) => event.kind === 'death') &&
                    '载具损失通知可能包含退出或结束清理，死亡总数以结算为准。')}
                </small>
              )}
            </>
          )}
          {uiText(!loading && (error || (data && data.status !== 'available')) && (
            <button type="button" className="uid-secondary" onClick={() => void load()}>
              <RotateCcw size={14} />{uiText("重新读取")}</button>
          ))}
        </section>
      )}
    </div>
  );
}
