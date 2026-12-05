import { Image } from 'lucide-react';

export interface MapListRating { label: string; title: string; muted?: boolean }

export function MapListItem({ name, image, selected, onSelect, rating }: {
  name: { zh: string; en: string }; image?: string | null; selected: boolean;
  onSelect: () => void; rating?: MapListRating;
}) {
  return <button type="button" className="maps-item" aria-pressed={selected} onClick={onSelect}>
    <span><b title={name.zh}>{name.zh}</b><small>{name.en}</small></span>
    {rating && <em className={rating.muted ? 'maps-item-br is-pending' : 'maps-item-br'} title={rating.title}>{rating.label}</em>}
    {image && <Image size={14} aria-label="有游戏底图" />}
  </button>;
}
