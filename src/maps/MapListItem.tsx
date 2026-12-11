import { localizedName, siteLanguage, uiText } from '../shared/site-language';
import { Image } from 'lucide-react';

export interface MapListRating { label: string; title: string; muted?: boolean }

export function MapListItem({ name, image, selected, onSelect, rating }: {
  name: { zh: string; en: string }; image?: string | null; selected: boolean;
  onSelect: () => void; rating?: MapListRating;
}) {
  return <button type="button" className="maps-item" aria-pressed={selected} onClick={onSelect}>
    <span><b title={localizedName(name)}>{localizedName(name)}</b>{siteLanguage === 'zh' && name.en !== name.zh && <small>{name.en}</small>}</span>
    {rating && <em className={rating.muted ? 'maps-item-br is-pending' : 'maps-item-br'} title={uiText(rating.title)}>{uiText(rating.label)}</em>}
    {uiText(image && <Image size={14} aria-label={uiText("有游戏底图")} />)}
  </button>;
}
