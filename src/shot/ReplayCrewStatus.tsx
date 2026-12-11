import { uiText } from '../shared/site-language';
import { replayCrewCondition } from './hitInspectionStyle';

interface Props {
  members: { id: string; label: string }[];
  groups?: ReadonlyMap<string, number>;
  visible: number;
}

export function ReplayCrewStatus({ members, groups, visible }: Props) {
  const counts = new Map<string, number>();
  for (const member of members) counts.set(member.label, (counts.get(member.label) ?? 0) + 1);
  const seen = new Map<string, number>();
  return <>
    <h3>{uiText("乘员情况 ")}<small>{uiText("（回放示意）")}</small></h3>
    {members.length ? <ul className="shot-states" aria-label={uiText("乘员情况")}>{members.map(({ id, label }) => {
      const { crew, color } = replayCrewCondition(groups?.get(id), visible);
      const ordinal = (seen.get(label) ?? 0) + 1;
      seen.set(label, ordinal);
      return <li key={id}><span>{uiText(counts.get(label)! > 1 ? `${label} ${ordinal}` : label)}</span>
        <b>{color !== undefined && <i aria-hidden="true" style={{
          display: 'inline-block', width: 10, height: 10, borderRadius: 2, marginRight: 6,
          backgroundColor: '#' + color.toString(16).padStart(6, '0'), boxShadow: '0 0 0 1px var(--line)',
        }} />}{uiText(crew)}</b></li>;
    })}</ul> : <p className="shot-muted">{uiText("暂无乘员名单")}</p>}
  </>;
}
