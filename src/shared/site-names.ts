// The game's names of vehicles, weapons, rounds and maps on the pages in other languages than Chinese
// (Data/names-<language>.json, tools/build-language-names.mjs). The site's data has English and Chinese names; only what
// is shown changes: vehicles by their id while the page reads its data, everything else in uiText and localizedName.
export interface SiteNames {
  vehicles: Record<string, string>;
  names: Record<string, string>;
  /** Market items by English name in lower case, where the market itself lacks the language (Japanese). */
  market?: Record<string, string>;
}
const own = (table: Record<string, string>, key: string) => (Object.hasOwn(table, key) ? table[key] : undefined);
// Nation signs of the game's font in front of a name.
const SIGN = /^[^\p{L}\p{N}(（“"«'.【[]*/u;
const MILLIMETRES: Record<string, string> = { ru: 'мм' };
// The data has a few designations in Cyrillic letters that look like Latin ones (9М17М, 2А48).
const LOOKALIKE: Record<string, string> = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X' };
const latin = (text: string) => text.replace(/[АВЕКМНОРСТХ]/g, (letter) => LOOKALIKE[letter]);

/** One text: a known name, or several put together ("7 × …", "A + B", "20 mm …", "Ardennes (Winter)"). Unknown parts stay. */
export function nameText({ names }: SiteNames, text: string, language = ''): string {
  if (!/\p{L}{2}|\p{L}-?\d/u.test(text)) return text;
  const sign = SIGN.exec(text)![0], bare = text.slice(sign.length), known = own(names, bare);
  if (known !== undefined) return sign + known;
  const again = (part: string) => nameText({ names, vehicles: {} }, part, language);
  const parts = text.split(/( \+ | \/ | → | · )/u);
  if (parts.length > 1) return parts.map((part, index) => (index % 2 ? part : again(part))).join('');
  // "M2 Browning × 12", "Hispano #2".
  const number = /^(.+)( #\d+(?: \d+)?| × \d+)$/u.exec(text);
  if (number) return again(number[1]) + number[2];
  const other = /[A-Za-z]{3}/.test(text) ? latin(text) : text, meant = other === text ? undefined : own(names, other);
  if (meant !== undefined) return meant;
  const caliber = /^([\d.,/]+) mm (.+)$/u.exec(text);
  if (caliber) { const kind = again(caliber[2]); return kind === caliber[2] ? text : `${caliber[1]} ${MILLIMETRES[language] ?? 'mm'} ${kind}`; }
  const lead = /^(\d+ × |· )(.+)$/u.exec(text);
  if (lead) return lead[1] + again(lead[2]);
  const word = /^(Turret|Default)( — |: )(.+)$/u.exec(text);
  if (word) return again(word[1]) + word[2] + again(word[3]);
  const tail = /^(.+?) \(([^()]*)\)$/u.exec(text);
  if (tail) return `${again(tail[1])} (${again(tail[2])})`;
  return text;
}

type VehicleIndex = { vehicles?: Record<string, string>; english?: Record<string, string> };
/** The table of all vehicle names: `english`, which these pages show, becomes the page's language; searches keep the rest. */
export function indexInLanguage(table: SiteNames, index: VehicleIndex) {
  for (const [id, name] of Object.entries(table.vehicles)) {
    if (!index.english || !Object.hasOwn(index.english, id)) continue;
    if (index.vehicles) index.vehicles[id] = `${index.english[id]} ${index.vehicles[id] ?? ''}`.trim();
    index.english[id] = name;
  }
  return index;
}

/** Records of the trees: { unit_id, vehicle } gets the name of the page's language, the English one stays as vehicle_en. */
/** Premium vehicles of /api/stats/nation-winrates carry a Chinese and an English name: the language's own one, else the English one. */
export function winratesInLanguage<T>(table: SiteNames | null, data: T): T {
  type Row = { id: string; name: string; english?: string };
  const vehicles = (data as { premiums?: { vehicles?: Row[] } } | null)?.premiums?.vehicles;
  if (!Array.isArray(vehicles)) return data;
  for (const vehicle of vehicles) {
    if (typeof vehicle?.id !== 'string') continue;
    const id = vehicle.id.toLowerCase();
    vehicle.name = (table && Object.hasOwn(table.vehicles, id) ? table.vehicles[id] : vehicle.english) ?? vehicle.name;
  }
  return data;
}
export function vehiclesInLanguage(table: SiteNames, value: unknown): void {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) { value.forEach((entry) => vehiclesInLanguage(table, entry)); return; }
  const record = value as Record<string, unknown>;
  for (const [id, name] of [['unit_id', 'vehicle'], ['requirement_id', 'requirement_name']]) {
    const text = typeof record[id] === 'string' && typeof record[name] === 'string' ? own(table.vehicles, (record[id] as string).toLowerCase()) : undefined;
    if (text) { record[`${name}_en`] = record[name]; record[name] = text; }
  }
  for (const key in record) if (typeof record[key] === 'object') vehiclesInLanguage(table, record[key]);
}

type MarketItem = { id: number; name: string; type?: string | null; icon?: string | null; names?: Record<string, string> };
/**
 * Market items by the names Gaijin's market gives them in the page's language. Vehicles keep "（country）", which the page
 * translates, and take the name of the tree where it is in this language. `names` tells the page that a name is in its
 * language: Japanese ones have Chinese characters, which it otherwise takes for a missing translation.
 */
export function marketInLanguage(names: Record<string, string>, table: SiteNames | null, data: { items?: MarketItem[]; item?: MarketItem }, language = '', translate = (text: string) => text) {
  for (const item of [...(data.items ?? []), ...(data.item ? [data.item] : [])]) {
    const vehicle = /^(?:tank|aircraft|helicopter|ship)$/.test(item.type ?? ''), country = (vehicle && /（[^（）]+）$/u.exec(item.name)?.[0]) || '';
    const listed = own(names, String(item.id)), special = table?.market && own(table.market, (listed ?? item.name).toLowerCase());
    const icon = vehicle ? /\/units\/([\w-]+)\.png/i.exec(item.icon ?? '')?.[1].toLowerCase() : undefined;
    const known = icon && table ? own(table.vehicles, icon) ?? own(table.vehicles, icon.replace(/(?:_improved)+$/, '')) : undefined;
    const name = known ? known + country : special ?? (listed && country ? listed.replace(/\s*[（(][^（）()]*[）)]$/u, '') + country : listed);
    if (name) item.name = name;
    if (language && name) item.names = { [language]: country ? `${name.slice(0, -country.length).replace(/ ?（([^（）]+)）/gu, ' ($1)').trim()} (${translate(country.slice(1, -1))})` : name.replace(/ ?（([^（）]+)）/gu, ' ($1)').trim() };
  }
  return data;
}

/** What a page asks the server for by a vehicle's name: the server knows English and Chinese names. */
export function requestInEnglish(table: SiteNames, english: Record<string, string> | undefined, text: string) {
  const wanted = text.toLowerCase(), found = Object.entries(table.vehicles).filter(([, name]) => name.toLowerCase().includes(wanted)).sort((a, b) => a[1].length - b[1].length)[0];
  return (found && english?.[found[0]]) || text;
}

/**
 * Reads the names and, from now on, puts them into the vehicle and market data the page reads. Call before the page
 * asks for data. On pages with
 * players (`nicknames`) uiText also gets their names, so there it leaves English texts alone, but for "Battle #1".
 */
export function installSiteNames(language: string, traditional = false, translate?: (text: string) => string) {
  const request = window.fetch.bind(window), read = Response.prototype.json;
  const load = <T>(address: string) => request(address).then((response) => (response.ok ? (read.call(response) as Promise<T>) : null)).catch(() => null);
  const table = traditional ? Promise.resolve(null) : load<SiteNames>(`/names-${language}.json`);
  const originals: Record<string, string> = {};
  let market: Promise<{ names: Record<string, string> } | null> | undefined;
  window.fetch = async (input, init) => {
    if (traditional || typeof input !== 'string' || !/[?&]vehicle=/.test(input)) return request(input, init);
    const url = new URL(input, window.location.href), vehicle = url.searchParams.get('vehicle'), names = await table;
    if (names && vehicle && url.pathname.startsWith('/api/')) { url.searchParams.set('vehicle', requestInEnglish(names, originals, vehicle)); return request(url.href, init); }
    return request(input, init);
  };
  Response.prototype.json = async function json(this: Response) {
    const url = new URL(this.url || window.location.href, window.location.href), path = url.pathname, data = await read.call(this);
    if (url.origin !== window.location.origin) return data;
    if (/^\/api\/market\/items?$/.test(path)) {
      market ??= load<{ names: Record<string, string> }>(`/api/market/names?lang=${language}`);
      // Twice, and again with the next quotes: without these names the page would make some up from the item's key.
      let names = await market;
      if (!names) names = await (market = load(`/api/market/names?lang=${language}`));
      if (!names) market = undefined;
      return names ? marketInLanguage(names.names, await table, data, language, translate) : data;
    }
    if (traditional) return data;
    if (path.endsWith('/vehicle-names-zh.json')) { const names = await table; if (names) { Object.assign(originals, data.english); indexInLanguage(names, data); } }
    else if (/^\/[a-z]+-(?:ground|aviation|helicopter|ship|boat)\.json$/.test(path)) { const names = await table; if (names) vehiclesInLanguage(names, data); }
    else if (path === '/api/stats/nation-winrates') winratesInLanguage(await table, data);
    return data;
  };
  const nicknames = /\/(?:map|replays|player|blacklist|account|feedback)\//.test(`${window.location.pathname}/`);
  return { table, nicknames };
}
