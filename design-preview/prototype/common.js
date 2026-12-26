// 三个方向共用的图标、曲线和科技树排布。数据来自 data.js（2026-12-23 从 wtwiki.pw 读取）。
const I = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', star: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.3 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  minus: '<path d="M5 12h14"/>', plus: '<path d="M5 12h14M12 5v14"/>', reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>', full: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>', export: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>', trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', lang: '<path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  open: '<path d="M7 7h10v10M7 17 17 7"/>', home: '<path d="M3 10.2 12 3l9 7.2V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', trend: '<path d="M22 7l-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>', note: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>', more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', filter: '<path d="M3 6h18M7 12h10M10 18h4"/>',
};
const svg = (inner, s = 18, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ic = (n, s, w) => svg(I[n], s, w);
const tool = (t) => D.tools.find((x) => x.title === t);
const tic = (t, s, w) => (t === '首页' ? ic('home', s, w) : svg(tool(t).svg, s, w));
const NAV = ['首页', ...D.tools.map((x) => x.title)];
const cls = (n, s = 13) => `<span class="ci ci-${n}" style="width:${s}px;height:${s}px">${D.classIcons[n].replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>/g, '').replace('id="icon"', '')}</span>`;
const cost = (k, v) => `<span class="cost">${v}<img src="img/${k}.svg" alt=""></span>`;
const costs = (c) => (c.cost.rp ? cost('rp', c.cost.rp) + cost('sl', c.cost.sl) : c.cost.ge ? cost('ge', c.cost.ge) : c.cost.pack ? `<span class="cost">${c.cost.pack}</span>` : '');
const SEL = ['us_m2a4', 'us_m3_stuart', 'us_m3a1_stuart'];
const card = (id) => D.cards.find((c) => c.id === id);
const ROMAN = ['', 'I', 'II', 'III'];
const rows = (r) => Math.max(...D.cards.filter((c) => c.rank === r).map((c) => c.row)) + 1;
// 面积图：pts 为 [时间, 数值]，按 w×h 输出 svg；axis 控制坐标轴
const area = (pts, { w, h, l = 0, r = 0, t = 6, b = 0, ticks = 0, days = 0, fmt = (v) => v.toFixed(2), sw = 2, fill = true, end = true, lo, hi } = {}) => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs); let y0 = lo ?? Math.min(...ys), y1 = hi ?? Math.max(...ys); const pad = (y1 - y0) * 0.08; if (lo === undefined) y0 -= pad; if (hi === undefined) y1 += pad;
  const X = (v) => l + ((v - x0) / (x1 - x0)) * (w - l - r), Y = (v) => t + (1 - (v - y0) / (y1 - y0)) * (h - t - b);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
  const id = 'g' + Math.random().toString(36).slice(2, 7); let g = '';
  if (ticks) { const raw = (y1 - y0) / ticks, m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map((k) => k * m).find((k) => k >= raw); for (let v = Math.ceil(y0 / st) * st; v <= y1; v += st) g += `<line class="gl" x1="${l}" x2="${w - r}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tx" x="${w - r + 8}" y="${Y(v) + 4}">${fmt(v)}</text>`; }
  if (days) for (let v = Math.ceil((x0 + 3600) / 86400) * 86400 - 3600, k = 0; v < x1; v += 86400, k++) if (k % days === 0 && X(v) > l + 12 && X(v) < w - r - 12) g += `<text class="tx" text-anchor="middle" x="${X(v)}" y="${h - 3}">${new Date((v + 7200) * 1000).getUTCDate()}日</text>`;
  const L = pts[pts.length - 1];
  return `<svg class="area" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".2"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>${g}${fill ? `<path d="${d}L${X(L[0])} ${h - b}L${X(xs[0])} ${h - b}Z" fill="url(#${id})"/>` : ''}<path d="${d}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linejoin="round"/>${end ? `<circle cx="${X(L[0])}" cy="${Y(L[1])}" r="${sw + 1.8}" fill="currentColor"/>` : ''}</svg>`;
};
const spark = (d, w = 96, h = 28) => `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 96 28" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
// 科技树：返回卡片坐标与连线。cw/ch 卡片尺寸，gx/gy 间距，gut 左侧等级栏，head 每级表头高度
const layout = ({ cw, ch, gx, gy, gut, head, foot = 14, split = 18, ranks = [1, 2, 3], cols = 7, curve = false }) => {
  let y = 0; const top = {}; ranks.forEach((r) => { top[r] = y; y += head + rows(r) * (ch + gy) - gy + foot; });
  const at = (c) => ({ x: gut + c.col * (cw + gx) + (c.col > 4 ? split : 0), y: top[c.rank] + head + c.row * (ch + gy) });
  const list = D.cards.filter((c) => ranks.includes(c.rank) && c.col < cols); const W = gut + cols * (cw + gx) - gx + (cols > 5 ? split : 0);
  let p = ''; D.edges.forEach(([a, b]) => { const A = list.find((c) => c.id === a), B = list.find((c) => c.id === b); if (!A || !B) return; const s = at(A), e = at(B), on = SEL.includes(a) && SEL.includes(b) ? ' on' : '';
    const x1 = s.x + cw / 2, y1 = s.y + ch + 1, x2 = e.x + cw / 2, y2 = e.y - (curve ? 5 : 6), my = (y1 + y2) / 2;
    p += `<path class="edge${on}" d="M${x1} ${y1}${curve && x1 !== x2 ? `C${x1} ${my} ${x2} ${my} ${x2} ${y2}` : `V${my}H${x2}V${y2}`}" marker-end="url(#ar${on ? 'on' : ''})"/>`; });
  return { list, at, top, W, H: y, svg: `<svg class="edges" width="${W}" height="${y}"><defs><marker id="ar" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path class="arh" d="M1 1l5 3-5 3"/></marker><marker id="aron" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path class="arh on" d="M1 1l5 3-5 3"/></marker></defs>${p}</svg>` };
};
const WIN = [['苏联', 'ussr', 67.4], ['法国', 'france', 46.0], ['以色列', 'israel', 44.2], ['德国', 'germany', 43.6], ['美国', 'usa', 43.6], ['意大利', 'italy', 41.8], ['日本', 'japan', 39.9], ['瑞典', 'sweden', 39.0], ['英国', 'britain', 37.7], ['中国', 'china', 31.4]];
const MAPS = [['2271 号测试基地', '3.3–13.3'], ['阿登', '4.0–13.3'], ['阿尔卑斯 • 冰风谷', '1.7–7.7'], ['柏林 • 国会大厦', '4.7–6.7'], ['波兰 • 原野', '10.7–13.3'], ['达尔文丘', '6.3–13.3']];
const CATS = [['全部', 2932], ['载具', 236], ['涂装', 2189], ['贴花', 232], ['挂件', 118], ['箱子', 60], ['钥匙', 53], ['头像', 42], ['其他', 2]];
const IX = D.index, NOW = D.day[1].toFixed(2), DIFF = D.day[1] - D.day[0], DP = (DIFF / D.day[0]) * 100, sgn = (v) => (v > 0 ? '+' : '') + v.toFixed(2), dir = (v) => (v >= 0 ? 'up' : 'down'), tri = (v) => (v >= 0 ? '▲' : '▼');
const IT = D.rows.find((r) => r.id === D.item.id), ITC = D.item.candles, IT7 = (ITC[ITC.length - 1][1] / ITC[0][1] - 1) * 100;
// 导弹弹道曲线（/missiles/ 默认对比 AIM-120A 与 R-27ER 的侧视图）
const missile = (h) => `<svg class="mis" height="${h}" viewBox="40 10 930 330" preserveAspectRatio="none">${[80, 160, 240, 320].map((y) => `<line class="gl" x1="40" x2="970" y1="${y}" y2="${y}"/>`).join('')}${D.missile.paths.map((p, i) => `<path class="m${i}" d="${p[0][0] === 'M' ? p[0] : 'M' + p[0]}" fill="none" vector-effect="non-scaling-stroke"/>`).join('')}</svg>`;
const q = new URLSearchParams(location.hash.slice(1)); const PAGE = q.get('p') || 'home'; const DARK = q.get('t') === 'dark';
document.documentElement.dataset.theme = DARK ? 'dark' : 'light'; document.documentElement.dataset.page = PAGE;
const MOB = innerWidth < 760;
