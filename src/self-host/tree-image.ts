// GET /api/tree/image: the tech tree drawn on the server, laid out exactly as /tree/ lays it out
// (buildLayout) and styled with the page's measured colours, sizes and fonts, for bots. No browser:
// @napi-rs/canvas draws it in a few tens of megabytes. Tree data comes from the live release's
// files; vehicle pictures from the official encyclopedia, cached on disk.
import { createCanvas, GlobalFonts, loadImage, Path2D, type Image, type SKRSContext2D } from '@napi-rs/canvas';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildLayout, CARD_HEIGHT, CARD_WIDTH } from '../tree/layout';
import { unlockRequirement } from '../tree/planner';
import { activeSales, packSale, setSales, shortNumber, silverTotal, vehicleSale, type Sale, type Sales } from '../tree/sales';
import storePacks from '../tree/storePacks.json';
import rpIcon from '../tree/cost-rp.svg';
import slIcon from '../tree/cost-sl.svg';
import geIcon from '../tree/cost-ge.svg';
import type { Mode, NameIndex, TreeData, Vehicle, VehicleType } from '../tree/types';
import usaFlag from '../replays/flags/usa.svg';
import germanyFlag from '../replays/flags/germany.svg';
import ussrFlag from '../replays/flags/ussr.svg';
import britainFlag from '../replays/flags/britain.svg';
import japanFlag from '../replays/flags/japan.svg';
import chinaFlag from '../replays/flags/china.svg';
import italyFlag from '../replays/flags/italy.svg';
import franceFlag from '../replays/flags/france.svg';
import swedenFlag from '../replays/flags/sweden.svg';
import israelFlag from '../replays/flags/israel.svg';
import { SITE_TIME_ZONE } from '../shared/cet-day';

const FLAGS: Record<string, string> = {
  usa: usaFlag, germany: germanyFlag, ussr: ussrFlag, britain: britainFlag, japan: japanFlag,
  china: chinaFlag, italy: italyFlag, france: franceFlag, sweden: swedenFlag, israel: israelFlag,
};
export const TREE_TYPES: VehicleType[] = ['ground', 'aviation', 'helicopter', 'ship', 'boat'];
export const TREE_MODES: Mode[] = ['ab', 'rb', 'sb', 'trb', 'tsb'];
const MODE_LABELS: Record<Mode, string> = { ab: '街机', rb: '历史', sb: '全真', trb: '历史（陆战）', tsb: '全真（陆战）' };
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

// Colours measured from /tree/ (computed styles of the cards, bands and lines) in each theme.
type Theme = {
  bg: string; surface: string; surfaceSoft: string; line: string; lineStrong: string; text: string; secondary: string;
  edge: string; accent: string; accentContrast: string; floating: string; shadow: string; glow: string;
  premium: { from: string; to: string; border: string; tag: string; name: string; cost: string };
  special: { from: string; tag: string };
  /** The price of a sale, as on /tree/. */
  sale: string;
};
export const THEMES: Record<'dark' | 'light', Theme> = {
  dark: {
    bg: 'rgb(15,19,24)', surface: 'rgba(25,31,39,0.94)', surfaceSoft: 'rgba(20,25,32,0.94)', line: 'rgba(120,136,156,0.24)',
    lineStrong: 'rgba(120,136,156,0.42)', text: 'rgb(221,226,232)', secondary: 'rgb(163,173,185)', edge: 'rgb(127,138,151)',
    accent: 'rgb(224,165,38)', accentContrast: 'rgb(21,17,10)', floating: 'rgba(28,35,44,0.98)', shadow: 'rgba(0,0,0,0.19)',
    glow: 'rgba(112,157,255,0.28)',
    premium: { from: 'rgb(27,39,58)', to: 'rgb(68,56,29)', border: 'rgb(215,187,117)', tag: 'rgb(219,196,149)', name: 'rgb(222,199,145)', cost: 'rgb(209,193,159)' },
    special: { from: 'rgb(27,39,58)', tag: 'rgb(181,161,206)' }, sale: 'rgb(255,162,141)',
  },
  light: {
    bg: 'rgb(233,235,228)', surface: 'rgba(250,250,246,0.92)', surfaceSoft: 'rgba(237,239,232,0.92)', line: 'rgba(58,66,76,0.22)',
    lineStrong: 'rgba(58,66,76,0.38)', text: 'rgb(27,33,40)', secondary: 'rgb(75,85,97)', edge: 'rgb(105,114,125)',
    accent: 'rgb(168,111,0)', accentContrast: 'rgb(255,250,240)', floating: 'rgba(252,252,249,0.98)', shadow: 'rgba(45,65,108,0.12)',
    glow: 'rgba(85,123,234,0.32)',
    premium: { from: 'rgb(255,250,240)', to: 'rgb(249,238,213)', border: 'rgb(228,212,170)', tag: 'rgb(149,115,40)', name: 'rgb(114,87,25)', cost: 'rgb(141,115,58)' },
    special: { from: 'rgb(251,248,255)', tag: 'rgb(137,102,183)' }, sale: 'rgb(179,52,31)',
  },
};

const MAX_PIXELS = 20_000_000;
const UI = '"Noto Sans SC"',
  // Vehicle names: the marks before some of them are glyphs of the game's own font.
  NAME = `wt_symbol, ${UI}`,
  NUM = '"Barlow Condensed", "Noto Sans SC"';
let fontsReady = false;
/** Noto Sans SC (Regular/Bold, SIL OFL), Barlow Condensed and the game's marks (Data/fonts); the first folder that has them wins. */
function registerFonts(dirs: string[]) {
  if (fontsReady) return;
  for (const dir of dirs) {
    if (!existsSync(join(dir, 'NotoSansSC-Regular.otf'))) continue;
    GlobalFonts.registerFromPath(join(dir, 'NotoSansSC-Regular.otf'), 'Noto Sans SC');
    GlobalFonts.registerFromPath(join(dir, 'NotoSansSC-Bold.otf'), 'Noto Sans SC');
    for (const weight of [500, 600]) {
      const file = join(dir, `barlow-condensed-latin-${weight}-normal.woff2`);
      if (existsSync(file)) GlobalFonts.registerFromPath(file, 'Barlow Condensed');
    }
    const symbols = join(dir, 'wt-symbol.woff2');
    if (existsSync(symbols)) GlobalFonts.registerFromPath(symbols, 'wt_symbol');
    break;
  }
  fontsReady = true;
}

export type TreeImageRequest = {
  country: string;
  type: VehicleType;
  mode: Mode;
  selected: string[];
  theme: 'dark' | 'light';
  chinese: boolean;
  special: boolean;
  scale: number;
  width: number;
};
export type TreeSource = {
  tree: TreeData;
  names: NameIndex | null;
  country: string;
  /** Vehicle picture for a slot image URL, or null when unavailable. */
  picture: (url: string) => Promise<Image | null>;
};

const number = (value: number) => value.toLocaleString('zh-CN');
const packs = new Map(Object.entries(storePacks.units).flatMap(([pack, units]) => units.map((id) => [id, pack] as const)));
type Currency = 'rp' | 'sl' | 'ge';
type Price = { icon: Currency | null; value: string; was?: string; numbers?: { now: number; full: number } };
/** What a card asks for its vehicle, by the rules of /tree/ (PremiumCost, CardCosts): Golden Eagles, else the store's pack, else Silver Lions. */
export function cardPrice(v: Vehicle): Price | null {
  const price = (icon: Currency, full: number, sale: Sale | null): Price =>
    sale ? { icon, value: number(sale.now), was: number(sale.full), numbers: { now: sale.now, full: sale.full } } : { icon, value: number(full) };
  if (v.tree_section === 'premium' && v.premium_kind !== 'squadron') {
    const sale = vehicleSale(v, 'ge');
    if (sale || (v.purchase_ge ?? 0) > 0) return price('ge', v.purchase_ge ?? 0, sale);
    const pack = packs.get(v.unit_id);
    const usd = pack && (storePacks.prices as Record<string, number>)[pack];
    if (!pack || !usd) return null;
    const offer = packSale(pack, Math.round(usd * 100));
    return offer ? { icon: null, value: `$${(offer.now / 100).toFixed(2)}`, was: `$${usd.toFixed(2)}` } : { icon: null, value: `$${usd.toFixed(2)}` };
  }
  return v.purchase_sl == null ? null : price('sl', v.purchase_sl, vehicleSale(v, 'sl'));
}
/**
 * The flags colour their shapes through a <style> block of class rules, which the canvas's SVG
 * renderer ignores (everything turns black); the rules are copied onto each element's style.
 */
export function inlineSvgStyles(svg: string) {
  const rules = new Map<string, string>();
  for (const [, selectors, body] of svg.matchAll(/([^{}<>]+)\{([^}]*)\}/g))
    for (const selector of selectors.split(','))
      if (/^\s*\.[\w-]+\s*$/.test(selector)) {
        const name = selector.trim().slice(1);
        rules.set(name, (rules.get(name) ?? '') + body.trim().replace(/;?$/, ';'));
      }
  return svg
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/\sclass="([^"]+)"/g, (_, names: string) => ` style="${names.split(/\s+/).map((n) => rules.get(n) ?? '').join('')}"`);
}
/** A colour's fully transparent version, so a fade does not pass through grey. */
const clear = (colour: string) => colour.replace(/rgba?\(([^,]+),([^,]+),([^,)]+)(?:,[^)]+)?\)/, 'rgba($1,$2,$3,0)');
function fit(context: SKRSContext2D, text: string, width: number) {
  if (context.measureText(text).width <= width) return text;
  let end = text.length;
  while (end > 1 && context.measureText(text.slice(0, end) + '…').width > width) end--;
  return text.slice(0, end) + '…';
}
/** Points of a layout edge path ("M x y V y H x V y"), for its arrow head. */
function pathEnd(d: string) {
  const tokens = d.trim().split(/[\s,]+/);
  let x = 0, y = 0, px = 0, py = 0;
  for (let i = 0; i < tokens.length; ) {
    const command = tokens[i++];
    px = x; py = y;
    if (command === 'M' || command === 'L') { x = Number(tokens[i++]); y = Number(tokens[i++]); }
    else if (command === 'V') y = Number(tokens[i++]);
    else if (command === 'H') x = Number(tokens[i++]);
  }
  return { x, y, angle: Math.atan2(y - py, x - px) };
}

export async function drawTreeImage(request: TreeImageRequest, source: TreeSource, fontDirs: string[]) {
  registerFonts(fontDirs);
  const t = THEMES[request.theme];
  const visible = request.special ? source.tree.vehicles : source.tree.vehicles.filter((v) => v.tree_section !== 'premium');
  const tree: TreeData = { ...source.tree, vehicles: visible };
  const layout = buildLayout(tree, request.width);
  const chosen = new Set(request.selected.filter((id) => tree.vehicles.some((v) => v.unit_id === id)));
  const picked = tree.vehicles.filter((v) => chosen.has(v.unit_id));
  const maxRank = Math.max(...source.tree.vehicles.map((v) => v.rank_number));
  const HEADER = 96, FOOTER = 104, PAD = 32;
  const width = layout.width, height = HEADER + layout.height + FOOTER;
  // At most 20 M pixels (80 MB of canvas): the site service runs within 384 MB.
  const scale = Math.min(request.scale, Math.sqrt(MAX_PIXELS / (width * height)));
  const canvas = createCanvas(Math.round(width * scale), Math.round(height * scale));
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  c.fillStyle = t.bg;
  c.fillRect(0, 0, width, height);
  c.textBaseline = 'top';
  const name = (v: Vehicle) => (request.chinese ? source.names?.vehicles[v.unit_id] || v.vehicle : v.vehicle);

  const icons = Object.fromEntries(await Promise.all(Object.entries({ rp: rpIcon, sl: slIcon, ge: geIcon }).map(async ([kind, svg]) =>
    [kind, await loadImage(Buffer.from(inlineSvgStyles(svg))).catch(() => null)]))) as Record<Currency, Image | null>;

  // Title strip, as the browser export draws it.
  let x = PAD;
  const flagSvg = FLAGS[tree.country_code];
  if (flagSvg) {
    const flag = await loadImage(Buffer.from(inlineSvgStyles(flagSvg))).catch(() => null);
    if (flag) { c.drawImage(flag, x, 28, 54, 36); x += 70; }
  }
  c.fillStyle = t.text;
  c.font = `700 30px ${UI}`;
  c.fillText(`${source.country} ${tree.vehicle_type_name}科技树`, x, 24);
  c.fillStyle = t.secondary;
  c.font = `400 15px ${UI}`;
  c.fillText(`${MODE_LABELS[request.mode]} · ${new Date().toLocaleDateString('zh-CN', { timeZone: SITE_TIME_ZONE })}`, x, 62);

  c.save();
  c.translate(0, HEADER);
  // Rank bands: a top rule and a fading surface, the rank label and the unlock rule.
  for (const rank of layout.ranks) {
    const gradient = c.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, t.surface);
    gradient.addColorStop(0.85, clear(t.surface));
    c.fillStyle = gradient;
    c.fillRect(0, rank.y, width, rank.height);
    c.fillStyle = t.line;
    c.fillRect(0, rank.y, width, 1);
    c.fillStyle = t.secondary;
    c.font = `400 9px ${UI}`;
    c.fillText('等级', 15, rank.y + 39);
    c.font = `500 25px ${NUM}`;
    c.fillText(rank.rank || ROMAN[rank.number] || String(rank.number), 15, rank.y + 57);
    c.font = `400 10px ${UI}`;
    c.fillText(rank.number === maxRank ? '当前最高等级' : `解锁下一级需 ${unlockRequirement(tree.vehicle_type, rank.number, tree.unlock_requirements)} 辆`, 72, rank.y + 13);
  }
  if (layout.dividerX != null) {
    c.strokeStyle = t.line;
    c.lineWidth = 1;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(layout.dividerX + 0.5, 0);
    c.lineTo(layout.dividerX + 0.5, layout.height - 32);
    c.stroke();
    c.setLineDash([]);
  }
  // Research lines, the chosen ones in the accent colour, each ending in an arrow head.
  for (const edge of [...layout.edges].sort((a, b) => Number(chosen.has(a.id)) - Number(chosen.has(b.id)))) {
    const on = chosen.has(edge.id);
    c.strokeStyle = on ? t.accent : t.edge;
    c.lineWidth = on ? 1.7 : 1.3;
    c.stroke(new Path2D(edge.path));
    const end = pathEnd(edge.path);
    c.save();
    c.translate(end.x, end.y);
    c.rotate(end.angle);
    c.fillStyle = on ? t.accent : t.edge;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-5, -2.5);
    c.lineTo(-5, 2.5);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Cards, with their pictures loaded a few at a time.
  const pictures = new Map<string, Image | null>();
  const queue = layout.cards.map((card) => card.vehicle).filter((v) => v.image_url);
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let v = queue.shift(); v; v = queue.shift()) pictures.set(v.unit_id, await source.picture(v.image_url!));
  }));
  const selectedCards = new Set<string>();
  for (const card of layout.cards) {
    const v = card.vehicle;
    const kind = v.premium_kind || 'researchable';
    const on = chosen.has(v.unit_id);
    if (on) selectedCards.add(v.unit_id);
    const { x: cx, y: cy } = card;
    // Group toggle under the lead card.
    if (card.groupCount > 1 && card.groupLead) {
      c.fillStyle = t.surface;
      c.strokeStyle = t.line;
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(cx + 8.5, cy + CARD_HEIGHT - 1, CARD_WIDTH - 17, 22, [0, 0, 4, 4]);
      c.fill();
      c.stroke();
      const inGroup = tree.vehicles.filter((m) => m.group_id === card.groupId && chosen.has(m.unit_id)).length;
      c.fillStyle = t.secondary;
      c.font = `400 8px ${UI}`;
      c.strokeRect(cx + 16, cy + CARD_HEIGHT + 6.5, 9, 7);
      c.fillText(`${card.groupCount} 辆${inGroup ? ` · 已选 ${inGroup}` : ''}`, cx + 29, cy + CARD_HEIGHT + 5.5);
      c.font = `400 10px ${UI}`;
      c.fillText('›', cx + CARD_WIDTH - 20, cy + CARD_HEIGHT + 3);
    }
    // Card body: gradient by kind, border, shadow (and the accent ring and glow when chosen).
    c.save();
    c.shadowColor = on ? t.glow : t.shadow;
    c.shadowBlur = on ? 20 : 9;
    c.shadowOffsetY = on ? 0 : 3;
    const body = c.createLinearGradient(cx, cy, cx + CARD_WIDTH, cy + CARD_HEIGHT);
    const [from, to] = on ? [t.surfaceSoft, t.surfaceSoft]
      : kind === 'premium' ? [t.premium.from, t.premium.to]
      : kind === 'special' ? [t.special.from, t.surfaceSoft]
      : kind === 'squadron' ? [t.surface, t.surfaceSoft] : [t.surface, t.surface];
    body.addColorStop(0, from);
    body.addColorStop(1, to);
    c.fillStyle = body;
    c.beginPath();
    c.roundRect(cx, cy, CARD_WIDTH, CARD_HEIGHT, 5);
    c.fill();
    c.restore();
    c.lineWidth = on ? 2 : 1;
    c.strokeStyle = on ? t.accent : kind === 'premium' ? t.premium.border : kind === 'researchable' ? t.line : t.lineStrong;
    c.beginPath();
    if (on) c.roundRect(cx - 1, cy - 1, CARD_WIDTH + 2, CARD_HEIGHT + 2, 6);
    else c.roundRect(cx + 0.5, cy + 0.5, CARD_WIDTH - 1, CARD_HEIGHT - 1, 5);
    c.stroke();
    // Top row: kind tag and battle rating badge.
    c.fillStyle = kind === 'premium' ? t.premium.tag : kind === 'special' ? t.special.tag : t.secondary;
    c.font = `400 8px ${UI}`;
    c.fillText(kind === 'premium' ? '★ 金币' : kind === 'squadron' ? '联队' : kind === 'special' ? '活动' : v.research_rp === 0 ? '预备载具' : '研发载具', cx + 9, cy + 11);
    const rating = v[`battle_rating_${request.mode}`] ?? '—';
    c.font = `600 12px ${NUM}`;
    const bw = c.measureText(rating).width + 10;
    c.fillStyle = t.surface;
    c.strokeStyle = t.line;
    c.lineWidth = 1;
    c.beginPath();
    c.roundRect(cx + 135 - bw + 0.5, cy + 7.5, bw, 17, 3);
    c.fill();
    c.stroke();
    c.fillStyle = t.secondary;
    c.fillText(rating, cx + 135 - bw + 5.5, cy + 9);
    // Picture: at most 100 × 48, centred on the art row, with a soft drop shadow.
    const picture = pictures.get(v.unit_id);
    if (picture) {
      const s = Math.min(100 / picture.width, 48 / picture.height, 1);
      const w = picture.width * s, h = picture.height * s;
      c.save();
      c.shadowColor = t.line;
      c.shadowBlur = 2;
      c.shadowOffsetY = 3;
      c.drawImage(picture, cx + 72 - w / 2, cy + 41.5 - h / 2, w, h);
      c.restore();
    }
    // Name, info mark and costs.
    c.fillStyle = on ? t.accent : kind === 'premium' ? t.premium.name : kind === 'special' ? t.secondary : t.text;
    c.font = `${on ? 700 : 500} 11px ${NAME}`;
    // On the baseline: the two fonts have different tops. 10.835 is that of Noto Sans SC at 11px.
    c.textBaseline = 'alphabetic';
    c.fillText(fit(c, name(v), 110), cx + 9, cy + 70.835);
    c.textBaseline = 'top';
    c.strokeStyle = t.text;
    c.lineWidth = 1;
    c.beginPath();
    c.arc(cx + 130.5, cy + 65.5, 5, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = t.text;
    c.fillRect(cx + 130, cy + 64.5, 1, 3.5);
    c.fillRect(cx + 130, cy + 62.5, 1, 1);
    const costColour = kind === 'premium' ? t.premium.cost : t.secondary;
    const price = cardPrice(v);
    const free = v.research_rp === 0;
    let research = v.tree_section === 'premium' || v.research_rp == null || (free && !price) ? '' : free ? '免费' : number(v.research_rp);
    // The number (after the struck-out regular price of a sale) and the currency's icon.
    const pieces = (value: string, was: string | undefined, icon: Currency | null) => {
      c.font = `${was ? 700 : 400} 9px ${UI}`;
      const vw = c.measureText(value).width;
      c.font = `400 9px ${UI}`;
      const ww = was ? c.measureText(was).width + 3 : 0;
      return { vw, ww, width: ww + vw + (icon ? 12 : 0) };
    };
    let value = price?.value ?? '', was = price?.was;
    // Research cost, old and new price side by side: the short, exact form where they do not fit.
    if (research && price?.numbers && pieces(research, undefined, 'rp').width + pieces(value, was, price.icon).width > 122) {
      const locale = request.chinese ? 'zh-CN' : 'en';
      if (!free) research = shortNumber(v.research_rp!, locale);
      value = shortNumber(price.numbers.now, locale);
      was = shortNumber(price.numbers.full, locale);
    }
    const cost = (text: string, old: string | undefined, icon: Currency | null, right: boolean) => {
      const { vw, ww, width: all } = pieces(text, old, icon);
      const start = right ? cx + 135 - all : cx + 9;
      if (old) {
        c.fillStyle = t.secondary;
        c.globalAlpha = 0.8;
        c.fillText(old, start, cy + 80);
        c.fillRect(start, cy + 85.5, ww - 3, 0.8);
        c.globalAlpha = 1;
      }
      c.fillStyle = old ? t.sale : costColour;
      c.font = `${old ? 700 : 400} 9px ${UI}`;
      c.fillText(text, start + ww, cy + 80);
      const mark = icon && icons[icon];
      if (mark) c.drawImage(mark, start + ww + vw + 2, cy + 80.5, 10, 10);
    };
    if (research) cost(research, undefined, 'rp', false);
    if (price) cost(value, was, price.icon, true);
  }
  // Check badges last, above neighbouring cards.
  for (const card of layout.cards) {
    if (!selectedCards.has(card.vehicle.unit_id)) continue;
    const bx = card.x - 9 + 10.5, by = card.y - 9 + 10.5;
    c.save();
    c.shadowColor = t.shadow;
    c.shadowBlur = 6;
    c.shadowOffsetY = 2;
    c.fillStyle = t.floating;
    c.beginPath();
    c.arc(bx, by, 12.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.fillStyle = t.accent;
    c.beginPath();
    c.arc(bx, by, 10.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = t.accentContrast;
    c.font = `700 13px ${UI}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('✓', bx, by + 0.5);
    c.textAlign = 'left';
    c.textBaseline = 'top';
  }
  c.restore();

  // Research plan totals.
  const top = HEADER + layout.height;
  c.fillStyle = t.line;
  c.fillRect(PAD, top, width - PAD * 2, 1);
  const silver = silverTotal(picked);
  const fullSilver = picked.reduce((s, v) => s + (v.purchase_sl ?? 0), 0);
  const totals: { label: string; value: string; was?: string; icon?: Currency }[] = [
    { label: '已选择', value: `${picked.length} 辆` },
    { label: '研发点', value: number(picked.reduce((s, v) => s + (v.research_rp ?? 0), 0)), icon: 'rp' },
    { label: '购买银狮', value: number(silver), was: silver < fullSilver ? number(fullSilver) : undefined, icon: 'sl' },
  ];
  let tx = PAD;
  for (const { label, value, was, icon } of totals) {
    c.fillStyle = t.secondary;
    c.font = `400 14px ${UI}`;
    c.fillText(label, tx, top + 22);
    let end = tx;
    if (was) {
      c.font = `400 18px ${UI}`;
      const ww = c.measureText(was).width;
      c.fillText(was, end, top + 51);
      c.fillRect(end, top + 62, ww, 1.4);
      end += ww + 10;
    }
    c.fillStyle = was ? t.sale : icon === 'rp' ? t.accent : t.text;
    c.font = `700 26px ${UI}`;
    c.fillText(value, end, top + 44);
    end += c.measureText(value).width;
    const mark = icon && icons[icon];
    if (mark) c.drawImage(mark, end + 7, top + 49, 25, 25);
    tx = Math.max(end + (mark ? 32 : 0), tx + 90) + 56;
  }
  c.fillStyle = t.secondary;
  c.font = `400 13px ${UI}`;
  const site = 'WTWIKI 战争雷霆中文工具站 · wtwikiapp.com/tree/';
  c.fillText(site, width - PAD - c.measureText(site).width, top + 76);
  return { canvas, selected: picked.length, width: canvas.width, height: canvas.height };
}

// ---- HTTP handler -------------------------------------------------------------------------------

type HandlerOptions = {
  /** The live release folder (its tree JSON files). */
  dataDir: string;
  fontDirs: string[];
  /** Folder for downloaded vehicle pictures. */
  pictureDir: string;
  /** The current discounts (tools/update-sales.mjs); without the file the regular prices are drawn. */
  salesFile?: string;
  fetcher?: typeof fetch;
  now?: () => number;
};
const reply = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });

export function parseTreeImageQuery(params: URLSearchParams, countries: string[]): TreeImageRequest | string {
  const country = params.get('country') || 'usa';
  if (!countries.includes(country)) return '国家无效。';
  const type = (params.get('type') || 'ground') as VehicleType;
  if (!TREE_TYPES.includes(type)) return '兵种无效，可选 ground、aviation、helicopter、ship、boat。';
  let mode = (params.get('mode') || 'rb') as Mode;
  if (!TREE_MODES.includes(mode)) return '模式无效，可选 ab、rb、sb、trb、tsb。';
  if (type !== 'aviation' && (mode === 'trb' || mode === 'tsb')) mode = mode === 'trb' ? 'rb' : 'sb';
  // Naval battles have no simulator mode.
  if ((type === 'ship' || type === 'boat') && mode === 'sb') mode = 'rb';
  const selected = (params.get('selected') || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (selected.length > 300 || selected.some((id) => !/^[a-z0-9_+-]{1,96}$/i.test(id))) return '载具编号无效，最多 300 个，以逗号分隔。';
  const theme = params.get('theme') || 'dark';
  if (theme !== 'dark' && theme !== 'light') return '主题无效，可选 dark、light。';
  const scale = Number(params.get('scale') || 1.5);
  if (![1, 1.5, 2].includes(scale)) return '缩放无效，可选 1、1.5、2。';
  const width = Number(params.get('width') || 1390);
  if (!Number.isInteger(width) || width < 900 || width > 2400) return '宽度无效，可为 900–2400。';
  return { country, type, mode, selected: [...new Set(selected)], theme, chinese: params.get('lang') !== 'en', special: params.get('special') !== '0', scale, width };
}

export function createTreeImageHandler(options: HandlerOptions) {
  const fetcher = options.fetcher ?? fetch;
  const now = options.now ?? Date.now;
  const results = new Map<string, { at: number; body: Uint8Array<ArrayBuffer>; type: string }>();
  const visits = new Map<string, number[]>();
  let busy = false;
  const read = (release: string, file: string) => JSON.parse(readFileSync(join(release, file), 'utf8'));
  // Parsed files of the release being served; replaced when `current` points elsewhere.
  let loaded: { release: string; files: Map<string, unknown> } | undefined;
  const file = <T>(release: string, name: string): T => {
    if (loaded?.release !== release) loaded = { release, files: new Map() };
    if (!loaded.files.has(name)) loaded.files.set(name, read(release, name));
    return loaded.files.get(name) as T;
  };
  const picture = async (url: string) => {
    const match = /^https:\/\/static\.encyclopedia\.warthunder\.com\/slots\/([a-z0-9_+-]{1,96})\.png$/i.exec(url);
    if (!match) return null;
    const path = join(options.pictureDir, `${match[1]}.png`);
    try {
      if (!existsSync(path)) {
        const response = await fetcher(url, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) return null;
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.length > 2_000_000) return null;
        mkdirSync(options.pictureDir, { recursive: true });
        writeFileSync(path, bytes);
      }
      return await loadImage(readFileSync(path));
    } catch {
      return null;
    }
  };
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'GET') return reply({ code: 'METHOD_NOT_ALLOWED', error: '只支持 GET。' }, 405);
    let release: string;
    let countries: { code: string; name: string }[];
    try {
      release = realpathSync(options.dataDir);
      countries = file<{ countries: { code: string; name: string }[] }>(release, 'countries.json').countries;
    } catch {
      return reply({ code: 'DATA_UNAVAILABLE', error: '科技树数据暂时不可用。' }, 503);
    }
    const query = parseTreeImageQuery(new URL(request.url).searchParams, countries.map((c) => c.code));
    if (typeof query === 'string') return reply({ code: 'INVALID_QUERY', error: query }, 400);
    // Nations without a fleet have no naval tree files.
    if (!existsSync(join(release, `${query.country}-${query.type}.json`)))
      return reply({ code: 'NOT_FOUND', error: '这个国家没有该兵种的科技树。' }, 404);
    let sales: Sales | null = null;
    try {
      const found = options.salesFile ? (JSON.parse(readFileSync(options.salesFile, 'utf8')) as Sales) : null;
      if (found?.packs && found.units) sales = activeSales(found, now() / 1000);
    } catch {
      /* regular prices */
    }
    const format = new URL(request.url).searchParams.get('format') === 'png' ? 'png' : 'jpeg';
    const key = `${release}|${format}|${JSON.stringify(query)}|${new Date(now()).toDateString()}|${JSON.stringify([sales?.packs, sales?.units, sales?.all])}`;
    const headers = (type: string, extra: Record<string, string> = {}) => ({ 'Content-Type': type, 'Cache-Control': 'private, max-age=600', ...extra });
    const hit = results.get(key);
    if (hit) return new Response(hit.body, { headers: headers(hit.type, { 'X-Cache': 'HIT' }) });
    // At most 10 new images a minute per client, and one drawing at a time.
    const client = request.headers.get('CF-Connecting-IP') || 'unknown';
    const recent = (visits.get(client) ?? []).filter((at) => now() - at < 60000);
    if (recent.length >= 10) return reply({ code: 'RATE_LIMITED', error: '请求过于频繁，请稍后再试。' }, 429, { 'Retry-After': '30' });
    if (busy) return reply({ code: 'BUSY', error: '正在生成其他图片，请稍后再试。' }, 429, { 'Retry-After': '5' });
    visits.set(client, [...recent, now()]);
    if (visits.size > 1000) visits.delete(visits.keys().next().value!);
    busy = true;
    try {
      const tree = file<TreeData>(release, `${query.country}-${query.type}.json`);
      let vehicles = tree.vehicles;
      if (query.type === 'aviation') {
        const ratings = file<{ vehicles: Record<string, Partial<Vehicle>> }>(release, 'aircraft-ground-battle-ratings.json').vehicles;
        vehicles = vehicles.map((v) => ({ ...v, ...ratings[v.unit_id] }));
      }
      let names: NameIndex | null = null;
      try {
        names = file<NameIndex>(release, 'vehicle-names-zh.json');
      } catch {
        /* English names */
      }
      const country = countries.find((c) => c.code === query.country)!.name;
      setSales(sales);
      const { canvas, selected } = await drawTreeImage(query, { tree: { ...tree, vehicles }, names, country, picture }, options.fontDirs);
      // A copy on its own ArrayBuffer, as Response bodies need.
      const body = new Uint8Array(format === 'png' ? await canvas.encode('png') : await canvas.encode('jpeg', 90));
      const type = format === 'png' ? 'image/png' : 'image/jpeg';
      results.set(key, { at: now(), body, type });
      while (results.size > 24) results.delete(results.keys().next().value!);
      return new Response(body, { headers: headers(type, { 'X-Cache': 'MISS', 'X-Selected-Count': String(selected) }) });
    } catch {
      return reply({ code: 'RENDER_FAILED', error: '图片生成失败，请稍后重试。' }, 500);
    } finally {
      busy = false;
    }
  };
}
