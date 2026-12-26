// Current discounts. The server keeps /sales.json up to date from the Gaijin Store and the announcements of in-game sales
// (tools/update-sales.mjs); every offer carries its own end, so a page left open does not go on showing it.
import type { Vehicle } from './types';

export interface Sales {
  checked: number;
  /** Store pack → percent, end (0: not announced). */
  packs: Record<string, [number, number]>;
  /** Vehicle → percent, start, end, price now, regular price in Golden Eagles. */
  units: Record<string, [number, number, number, number, number]>;
  /** On everything: vehicles by `percent`, the purchase of their modifications by `mods`. */
  all: { percent: number; mods?: number; start: number; end: number; sl: boolean; ge: boolean; squadron: boolean; except: string[] } | null;
}
export interface Sale { percent: number; end: number; now: number; full: number }

/** The offers that run at `now` (seconds): two calls with the same answer show the same prices. */
export function activeSales(file: Sales, now: number): Sales {
  const some = <T>(table: Record<string, T>, test: (offer: T) => boolean) =>
    Object.fromEntries(Object.entries(table).filter(([, offer]) => test(offer)));
  return {
    ...file,
    packs: some(file.packs, ([, end]) => now < (end || file.checked + 86400)),
    units: some(file.units, ([, start, end]) => now >= start && now < end),
    all: file.all && now >= file.all.start && now < file.all.end ? file.all : null,
  };
}

let sales: Sales | null = null;
let request: Promise<void> | undefined;
export const setSales = (value: Sales | null) => { sales = value?.packs && value.units ? value : null; };
/** Never fails and never holds the page up for long: without the file the regular prices stand. */
export const loadSales = () => (request ??= fetch('/sales.json', { signal: AbortSignal.timeout(4000) })
  .then((response) => (response.ok ? response.json() : null)).catch(() => null).then(setSales));

const running = (start: number, end: number) => Date.now() / 1000 >= start && Date.now() / 1000 < end;
/** Prices are whole numbers (cents for the store). */
const reduced = (price: number, percent: number) => Math.round((price * (100 - percent)) / 100);

/** The store's prices in cents. */
export function packSale(id: string, cents: number): Sale | null {
  const offer = sales?.packs[id];
  if (!sales || !offer || !running(0, offer[1] || sales.checked + 86400)) return null;
  return { percent: offer[0], end: offer[1], now: reduced(cents, offer[0]), full: cents };
}

type Priced = Pick<Vehicle, 'unit_id'> & Partial<Pick<Vehicle, 'purchase_ge' | 'purchase_sl' | 'premium_kind'>>;
const included = (vehicle: Priced) => {
  const all = sales?.all;
  if (!all || !running(all.start, all.end)) return null;
  return (vehicle.premium_kind === 'squadron' && !all.squadron) || all.except.includes(vehicle.unit_id) ? null : all;
};
export function vehicleSale(vehicle: Priced, kind: 'ge' | 'sl'): Sale | null {
  const own = kind === 'ge' ? sales?.units[vehicle.unit_id] : undefined;
  if (own && running(own[1], own[2])) return { percent: own[0], end: own[2], now: own[3], full: own[4] };
  const all = included(vehicle);
  const full = kind === 'ge' ? vehicle.purchase_ge : vehicle.purchase_sl;
  if (!all?.percent || !full || !all[kind]) return null;
  return { percent: all.percent, end: all.end, now: reduced(full, all.percent), full };
}

/** Buying a modification of this vehicle. The Golden Eagles that unlock one without research are not part of the game's sales. */
export function modSale(vehicle: Priced, full: number): Sale | null {
  const all = included(vehicle);
  return all?.mods && full > 0 ? { percent: all.mods, end: all.end, now: reduced(full, all.mods), full } : null;
}

/** What the vehicles of a plan cost in Silver Lions today; vehicles that are not on sale count in full. */
export const silverTotal = (vehicles: Priced[]) =>
  vehicles.reduce((sum, vehicle) => sum + (vehicleSale(vehicle, 'sl')?.now ?? vehicle.purchase_sl ?? 0), 0);

const tenThousand: Record<string, string> = { 'zh-cn': '万', 'zh-tw': '萬', ja: '万', ko: '만' };
/** 1,020,000 → "102万", "1.02M": exact, for a card on which research cost, old and new price do not fit side by side. */
export function shortNumber(value: number, language: string) {
  const unit = tenThousand[language.toLowerCase()];
  const [size, mark] = unit ? (value >= 1e4 ? [1e4, unit] : [1, '']) : value >= 1e6 ? [1e6, 'M'] : value >= 1e4 ? [1e3, 'K'] : [1, ''];
  return (value / size).toLocaleString(language, { maximumFractionDigits: 3 }) + mark;
}
export const tooWide = (...values: (number | null | undefined)[]) => values.join('').length > 15;

const until: Record<string, string> = {
  'zh-cn': '折扣截止', 'zh-tw': '折扣截止', en: 'Sale ends', de: 'Angebot endet', fr: 'Fin de la promotion :', es: 'La oferta termina:',
  'pt-br': 'A promoção termina:', ru: 'Скидка до', pl: 'Promocja do', ko: '할인 종료:', ja: 'セール終了：',
};
/** "−50% · Sale ends Jan 1, 2027, 12:00 PM" in the visitor's own time zone. */
export function saleNote(sale: Sale, language: string) {
  const end = sale.end && new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(sale.end * 1000);
  return `−${sale.percent}%` + (end ? ` · ${until[language.toLowerCase()] ?? until.en} ${end}` : '');
}
