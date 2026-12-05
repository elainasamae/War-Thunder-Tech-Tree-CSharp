// Every page of the site, side by side in the header (and in the narrow screens' menu).
const links = [
  ['/', '首页'],
  ['/tree/', '科技树'],
  ['/replays/', '战斗回放'],
  ['/winrates/', '胜率统计'],
  ['/market/', '市场行情'],
  ['/missiles/', '导弹弹道'],
  ['/models/', '载具模型'],
  ['/map/', '战场地图'],
  ['/gamedata/', '拆包数据'],
  ['/blacklist/', 'UID 黑名单'],
  ['/account/', '账户'],
] as const;

// Pages that live under another entry: the player statistics are a tab of the win rates.
const parents: Record<string, string> = { '/player/': '/winrates/' };

export function SiteNavigation({ current, className = '' }: { current: string; className?: string }) {
  const active = parents[current] ?? current;
  return (
    <nav aria-label="页面导航" className={`site-nav ${className}`}>
      {links.map(([href, label]) => (
        <a key={href} href={href} aria-current={active === href ? 'page' : undefined}>
          {label}
        </a>
      ))}
    </nav>
  );
}
