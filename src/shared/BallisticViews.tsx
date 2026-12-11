import { localizedSiteHref, uiText } from './site-language';
import { Box, Radar } from 'lucide-react';
import './navigation.css';
import { modeQuery, type MissileMode } from '../missiles/catalog';

export function BallisticViews({
  current,
  type = 'aam',
}: {
  current: '2d' | '3d';
  type?: MissileMode;
}) {
  return (
    <nav className="ballistic-views" aria-label={uiText("弹道视图")}>
      <a href={localizedSiteHref(`/missiles/${modeQuery(type)}`)} aria-current={current === '2d' ? 'page' : undefined}>
        <Radar size={17} aria-hidden="true" />{uiText(" 二维弹道")}</a>
      <a href={localizedSiteHref(`/missiles/3d/${modeQuery(type)}`)} aria-current={current === '3d' ? 'page' : undefined}>
        <Box size={17} aria-hidden="true" />{uiText(" 三维弹道")}</a>
    </nav>
  );
}
