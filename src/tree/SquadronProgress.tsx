import { uiText } from '../shared/site-language';
import { useState, type CSSProperties } from 'react';
import { formatNumber } from './data';

export default function SquadronProgress({
  unitId,
  name,
  total,
}: {
  unitId: string;
  name: string;
  total: number;
}) {
  const key = `wt-squadron-progress:${unitId}`;
  const [saved] = useState(() => {
    try {
      const value = Number(localStorage.getItem(key));
      return Number.isFinite(value) ? Math.max(0, Math.min(total, value)) : 0;
    } catch {
      return 0;
    }
  });
  const value = Math.max(0, Math.min(saved, total));
  const description = `${formatNumber(value)} / ${formatNumber(total)} 研发点`;
  return (
    <div
      className="squadron-progress"
      role="progressbar"
      aria-label={uiText(`${name} 联队研发进度`)}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
      aria-valuetext={uiText(description)}
      title={uiText(description)}
      style={{ '--progress': `${total > 0 ? (value / total) * 100 : 0}%` } as CSSProperties}
    >
      <div className="squadron-progress-labels" aria-hidden="true">
        <span>{uiText(formatNumber(value))}</span>
        <span>{uiText(formatNumber(total))}</span>
      </div>
      <div className="squadron-progress-track" aria-hidden="true" />
    </div>
  );
}
