import catalog from './storePacks.json';
import { uiText } from '../shared/site-language';
import { packSale, saleNote, vehicleSale, type Sale } from './sales';
import type { Vehicle } from './types';

const languages = {
  'zh-cn': ['zh', '金鹰', '礼包'],
  'zh-tw': ['zh', '金鷹', '禮包'],
  en: ['en', 'Golden Eagles', 'Pack'],
  fr: ['fr', 'Golden Eagles', 'Pack'],
  de: ['de', 'Golden Eagles', 'Paket'],
  es: ['es', 'Águilas de Oro', 'Paquete'],
  'pt-br': ['pt', 'Águias de Ouro', 'Pacote'],
  ru: ['ru', 'Золотые орлы', 'Набор'],
  pl: ['pl', 'Złote Orły', 'Zestaw'],
  ko: ['ko', '골든 이글', '팩'],
  ja: ['ja', 'ゴールデンイーグル', 'パック'],
} as const;
const packs = new Map<string, string>();
for (const [pack, units] of Object.entries(catalog.units)) {
  for (const id of units) packs.set(id, pack);
}

function eaglePrice(ge: number, language: string) {
  const unit = (languages[language.toLowerCase() as keyof typeof languages] ?? languages.en)[1];
  const amount = ge.toLocaleString(language);
  return { kind: 'ge', amount, unit, title: amount + ' ' + unit } as const;
}

/** The regular price, struck out, before the price of a sale. */
export const Was = ({ children }: { children: string }) => <s className="wt-was">{children}</s>;

export function GoldenEagles({ value, sale }: { value: number; sale?: Sale | null }) {
  const lang = document.documentElement.lang || 'zh-CN';
  const price = eaglePrice(sale ? sale.now : value, lang);
  const was = sale && sale.full.toLocaleString(lang);
  return (
    <span className={'wt-card-ge' + (sale ? ' wt-sale' : '')} title={was ? `${was} → ${price.title} · ${saleNote(sale, lang)}` : price.title}>
      {was && <Was>{was}</Was>}{price.amount}<i role="img" aria-label={price.unit} />
    </span>
  );
}

export function vehiclePrice(vehicle: Pick<Vehicle, 'unit_id' | 'purchase_ge'>, language: string) {
  const locale = language.toLowerCase();
  const [lang, , label] = languages[locale as keyof typeof languages] ?? languages.en;
  const ge = vehicle.purchase_ge;
  if (ge && ge > 0) return eaglePrice(ge, language);
  const id = packs.get(vehicle.unit_id);
  if (!id) return null;
  const price = (catalog.prices as Record<string, number>)[id];
  if (!price || catalog.base !== 'USD') return null;
  const sale = packSale(id, Math.round(price * 100));
  const amount = '$' + (sale ? sale.now / 100 : price).toFixed(2);
  const was = sale && '$' + price.toFixed(2);
  const title = [label, amount, 'Gaijin Store', catalog.base, catalog.date].join(' · ');
  // The store's numeric-ID redirect discards skin_lang. Link to the localized page directly.
  const slug = (catalog.titles as Record<string, string>)[id];
  const url = 'https://store.gaijin.net/story.php?title=' + encodeURIComponent(slug) + '&skin_lang=' + lang;
  return { kind: 'pack', amount, was, sale, title, url, label } as const;
}

const silverLions: Record<string, string> = { 'zh-cn': '银狮', 'zh-tw': '銀獅', en: 'Silver Lions', fr: "Lions d'argent", de: 'Silberlöwen', es: 'Leones de plata', 'pt-br': 'Leões de Prata', ru: 'Серебряные львы', pl: 'Srebrne Lwy', ko: '실버 라이온', ja: 'シルバーライオン' };
/** Research points or Silver Lions with the game's icon, for the rows of a card. */
export function Cost({ kind, value, sale }: { kind: 'rp' | 'sl'; value: number; sale?: Sale | null }) {
  const lang = (document.documentElement.lang || 'zh-CN').toLowerCase();
  const name = kind === 'rp' ? uiText('研发点') : silverLions[lang] ?? silverLions.en;
  return (
    <span className={'wt-cost' + (sale ? ' wt-sale' : '')}>
      {sale && <Was>{uiText(sale.full.toLocaleString('zh-CN'))}</Was>}{uiText((sale ? sale.now : value).toLocaleString('zh-CN'))}
      <i role="img" data-currency={kind} aria-label={name} title={name} />
    </span>
  );
}

/** "23,000 11,500" with the end of the sale below, for the rows of a card. */
export const SilverSale = ({ sale }: { sale: Sale }) => (
  <span className="wt-sale-price">
    <Cost kind="sl" value={sale.full} sale={sale} />
    <small className="wt-sale-note">{saleNote(sale, document.documentElement.lang || 'zh-CN')}</small>
  </span>
);

type Props = { vehicle: Vehicle };
export function PremiumCost({ vehicle }: Props) {
  const lang = document.documentElement.lang || 'zh-CN';
  const eagles = vehicleSale(vehicle, 'ge');
  if (eagles || (vehicle.purchase_ge && vehicle.purchase_ge > 0)) {
    return <div className="card-cost"><GoldenEagles value={vehicle.purchase_ge ?? 0} sale={eagles} /></div>;
  }
  const price = vehiclePrice(vehicle, lang);
  if (price?.kind !== 'pack') return null;
  const title = uiText(price.title) + (price.sale ? ' · ' + saleNote(price.sale, lang) : '');
  return (
    <div className="card-cost" style={{ justifyContent: 'flex-end' }}>
      <span className={'wt-card-pack' + (price.sale ? ' wt-sale' : '')} title={title} aria-label={title}
        style={{ color: 'inherit', fontWeight: 600, fontSize: '10px' }}>
        {price.was && <Was>{uiText(price.was)}</Was>}{uiText(price.amount)}
      </span>
    </div>
  );
}

export function PurchasePrice({ vehicle }: Props) {
  const lang = document.documentElement.lang || 'zh-CN';
  const price = vehiclePrice({ unit_id: vehicle.unit_id }, lang);
  const eagles = vehicleSale(vehicle, 'ge');
  const gold = eagles || (vehicle.purchase_ge && vehicle.purchase_ge > 0) ? (
    <GoldenEagles value={vehicle.purchase_ge ?? 0} sale={eagles} />
  ) : null;
  const note = (sale: Sale | null) => sale && <small className="wt-sale-note">{saleNote(sale, lang)}</small>;
  if (price?.kind === 'pack') return (
    <span style={{ display: 'inline-grid', gap: '4px', overflowWrap: 'anywhere' }}>
      {gold}{note(eagles)}
      <a href={price.url} className={price.sale ? 'wt-sale' : undefined} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>
        {price.label} · {price.was && <Was>{uiText(price.was)}</Was>}{uiText(price.amount)}
      </a>
      {note(price.sale)}
      <small>Gaijin Store · {catalog.base} · {uiText(catalog.date)}</small>
    </span>
  );
  if (gold) return eagles ? <span className="wt-sale-price">{gold}{note(eagles)}</span> : gold;
  if (vehicle.tree_section === 'premium' && vehicle.premium_kind !== 'squadron') return <>—</>;
  const silver = vehicleSale(vehicle, 'sl');
  if (silver) return <SilverSale sale={silver} />;
  return vehicle.purchase_sl == null ? <>{vehicle.purchase_display || '—'}</> : <Cost kind="sl" value={vehicle.purchase_sl} />;
}
