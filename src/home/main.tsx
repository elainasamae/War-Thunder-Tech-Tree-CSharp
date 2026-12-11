import { localizedSiteHref, uiText } from '../shared/site-language';
import { StrictMode } from 'react';
import { renderSite } from '../shared/render-site';
import { ChartLine, Crosshair, Database, Film, GitBranch, Map, Radar, ShieldCheck, Trophy, UserRound } from 'lucide-react';
import { SiteHeader } from '../shared/SiteHeader';
import './styles.css';

const pages = [
  { href: '/tree/', title: '科技树', description: '战雷科技树、研发路线与研发点计算', icon: GitBranch },
  { href: '/replays/', title: '战斗回放', description: '战绩查询、战斗回放与载具击杀统计', icon: Film },
  { href: '/winrates/', title: '胜率统计', description: '各系胜率、主战坦克排行与玩家载具胜率', icon: Trophy },
  { href: '/market/', title: '市场行情', description: 'Gaijin 市场战雷商品价格走势与涨跌幅榜', icon: ChartLine },
  { href: '/missiles/', title: '导弹弹道', description: '导弹弹道计算、射程对比与三维模拟', icon: Radar },
  { href: '/models/', title: '载具模型', description: '预览地面车辆、飞机和直升机的三维模型', icon: Crosshair },
  { href: '/map/', title: '战场地图', description: '陆战地图、占领据点、出生点与网格', icon: Map },
  { href: '/gamedata/', title: '拆包数据', description: '弹药参数、载具数据、飞行模型与爆反', icon: Database },
  { href: '/blacklist/', title: 'UID 黑名单', description: '战雷玩家 UID 查询、名单与添加申请', icon: ShieldCheck },
  { href: '/account/', title: '账户', description: '登录、注册与权限管理', icon: UserRound },
];

function HomePage() {
  return (
    <div className="home-page">
      <SiteHeader current="/" />
      <main className="home-main">
        <span className="home-eyebrow">WTWIKI // FIELD TOOLS</span>
        <h1>{uiText("战雷中文工具站")}</h1>
        <p className="home-intro">{uiText("WTWIKI 战雷中文工具，为战争雷霆（War Thunder）玩家提供科技树研发计算器、玩家战绩查询、导弹弹道模拟、载具模型、陆战地图，以及弹药、载具和爆反拆包数据。")}</p>
        <a
          className="home-source"
          href="https://github.com/elainasamae/War-Thunder-Tech-Tree-CSharp"
          target="_blank"
          rel="noopener noreferrer"
        >{uiText("GitHub 开源代码")}</a>
        <nav className="home-grid" aria-label={uiText("功能入口")}>
          {pages.map(({ href, title, description, icon: Icon }, index) => (
            <a key={href} href={localizedSiteHref(href)} className="home-card" aria-label={uiText(title)}>
              <span className="home-card-index" aria-hidden="true">{uiText(String(index + 1).padStart(2, '0'))}</span>
              <span className="home-card-icon"><Icon size={28} aria-hidden="true" /></span>
              <h2>{uiText(title)}</h2>
              <p>{uiText(description)}</p>
            </a>
          ))}
        </nav>
      </main>
    </div>
  );
}

renderSite(<StrictMode><HomePage /></StrictMode>);
