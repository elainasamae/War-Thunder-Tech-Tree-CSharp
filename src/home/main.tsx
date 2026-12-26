import { localizedSiteHref, siteLanguage, uiText } from '../shared/site-language';
import { StrictMode, useSyncExternalStore } from 'react';
import { renderSite } from '../shared/render-site';
import { ArrowUpRight, Crosshair, Database, Film, Map as MapIcon, Paintbrush, Radar, ShieldCheck, UserRound } from 'lucide-react';
import { SiteHeader } from '../shared/SiteHeader';
import { GainersTile, MarketTile, TreeTile, VehiclesTile, WinratesTile } from './overview';
import './styles.css';

// The tools without live figures; the others have a tile of their own above.
const tools = [
  { href: '/replays/', title: '战斗回放', description: '战绩查询、战斗回放与载具击杀统计', icon: Film },
  { href: '/map/', title: '战场地图', description: '陆战地图、占领据点、出生点与网格', icon: MapIcon },
  { href: '/missiles/', title: '导弹弹道', description: '导弹弹道计算、射程对比与三维模拟', icon: Radar },
  { href: '/models/', title: '载具模型', description: '预览地面车辆、飞机和直升机的三维模型', icon: Crosshair },
  // The workshop has Chinese texts only and one address, so only the Simplified Chinese page links to it.
  ...(siteLanguage === 'zh'
    ? [{ href: '/paint/', title: '3D 涂装绘画', description: '在载具三维模型上绘画、贴花，导出涂装包', icon: Paintbrush }]
    : []),
  { href: '/gamedata/', title: '拆包数据', description: '弹药参数、载具数据、飞行模型与爆反', icon: Database },
  { href: '/blacklist/', title: 'UID 黑名单', description: '战雷玩家 UID 查询、名单与添加申请', icon: ShieldCheck },
  { href: '/account/', title: '账户', description: '登录、注册与权限管理', icon: UserRound },
];

/** The market page's own choice of colours for rising and falling prices holds here as well. */
const greenUp = () => {
  try {
    return localStorage.getItem('wt-market-green-up') === 'true';
  } catch {
    return false;
  }
};

/** In other languages the page starts with its own few texts (messages.json); the names and all other texts follow, and
 *  each time it draws itself again (prepareSiteLanguage in site-language.ts). */
const onSiteTexts = (again: () => void) => {
  window.addEventListener('wt-site-texts', again);
  return () => window.removeEventListener('wt-site-texts', again);
};
const siteTexts = () => document.documentElement.dataset.siteTexts;

function HomePage() {
  useSyncExternalStore(onSiteTexts, siteTexts);
  return (
    <div className={`home-page${greenUp() ? ' green-up' : ''}`}>
      <SiteHeader current="/" />
      <main className="home-main">
        <header className="home-heading">
          <h1>{uiText("战雷中文工具站")}</h1>
          <a
            className="home-source"
            href="https://github.com/elainasamae/War-Thunder-Tech-Tree-CSharp"
            target="_blank"
            rel="noopener noreferrer"
          >{uiText("GitHub 开源代码")}<ArrowUpRight size={15} aria-hidden="true" /></a>
        </header>
        <div className="home-board">
          <MarketTile />
          <GainersTile />
          <TreeTile />
          <WinratesTile />
          <VehiclesTile />
        </div>
        <nav className="home-tools" aria-label={uiText("功能入口")}>
          {tools.map(({ href, title, description, icon: Icon }) => (
            <a key={href} href={localizedSiteHref(href)} aria-label={uiText(title)}>
              <Icon size={20} aria-hidden="true" />
              <b>{uiText(title)}</b>
              <span>{uiText(description)}</span>
            </a>
          ))}
        </nav>
      </main>
    </div>
  );
}

renderSite(<StrictMode><HomePage /></StrictMode>);
