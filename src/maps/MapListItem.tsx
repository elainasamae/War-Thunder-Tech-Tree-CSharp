import { Fragment } from 'react';
import { localizedName, uiText } from '../shared/site-language';

/** Width in letters; Chinese characters count two. */
const width = (text: string) => [...text].reduce((sum, c) => sum + (c > '\u2e80' ? 2 : 1), 0);

/**
 * Text whose parts stand between " · ": a line ends at the dot, never inside a part such as "近 60 天"
 * or "暂无样本". Only a part longer than a line of the side panel (26 letters) may break itself.
 */
export function TextGroups({ text }: { text: string }) {
  const parts = text.split(' · ');
  return <>{parts.map((part, i) => <Fragment key={i}>
    {i > 0 && ' '}<bdi className={width(part) > 26 ? 'wt-group is-long' : 'wt-group'}>{part}{i < parts.length - 1 && ' ·'}</bdi>
  </Fragment>)}</>;
}

export interface MapListRating { label: string; title: string; muted?: boolean }

export function MapListItem({ name, selected, onSelect, rating }: {
  name: { zh: string; en: string }; selected: boolean;
  onSelect: () => void; rating?: MapListRating;
}) {
  return <button type="button" className="maps-item" aria-pressed={selected} onClick={onSelect}>
    <span><b title={localizedName(name)}>{localizedName(name)}</b></span>
    {rating && <em className={rating.muted ? 'maps-item-br is-pending' : 'maps-item-br'} title={uiText(rating.title)}><TextGroups text={uiText(rating.label)} /></em>}
  </button>;
}
