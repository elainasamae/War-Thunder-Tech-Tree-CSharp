// Vehicle and weapon names on the Traditional Chinese pages. The site's data and its server carry the game's Simplified
// names; here they are replaced by the game's Traditional ones (Data/names-zh-TW.json, tools/build-traditional-names.mjs)
// while a page reads its data. Lists, searches and dialogs then all work with the same names.
export interface TraditionalNames {
  /** By unit id, where the name is not simply the translation of its Simplified text (B-17E → B-17E 空中堡壘). */
  vehicles: Record<string, string>;
  names: Record<string, string>;
  countries: Record<string, string>;
  /** Traditional → Simplified characters, for searches the server answers. */
  characters: Record<string, string>;
  /** The Simplified characters with a single Traditional form, and these forms in the same order. */
  simplified?: [string, string];
}
const han = /\p{Script=Han}/u;
const own = (table: Record<string, string>, key: string) => (Object.hasOwn(table, key) ? table[key] : undefined);

/** One text: a known name, or several put together ("7 × …", "A + B", "20 毫米 …", "…（瑞典）"). Unknown parts stay. */
export function traditionalName(table: TraditionalNames, text: string): string {
  if (!han.test(text)) return text;
  const known = own(table.names, text);
  if (known !== undefined) return known;
  const parts = text.split(/( \+ | \/ | → | · |、)/u);
  if (parts.length > 1) return parts.map((part, index) => (index % 2 ? part : traditionalName(table, part))).join('');
  const lead = /^(\d+ × |炮塔 — |默认：|[\d.,/]+ 毫米 )(.+)$/u.exec(text);
  if (lead) return lead[1] + traditionalName(table, lead[2]);
  const tail = /^(.+?)（([^（）]*)）$/u.exec(text);
  if (tail) return `${traditionalName(table, tail[1])}（${own(table.countries, tail[2]) ?? traditionalName(table, tail[2])}）`;
  return text;
}

/**
 * Every Simplified character of the data's texts in its Traditional form: Gaijin's own Traditional names of market items
 * have some left ("“夜视”作戰物資"). Not for data with players, whose names stay as they are.
 */
export function traditionalText<T>(table: TraditionalNames, value: T): T {
  const [simplified = '', traditional = ''] = table.simplified ?? [], forms = new Map([...simplified].map((character, index) => [character, [...traditional][index]]));
  const convert = (entry: unknown): unknown => {
    if (typeof entry === 'string') return han.test(entry) ? [...entry].map((character) => forms.get(character) ?? character).join('').replace(/(?<=[戰角搏決])斗/gu, '鬥') : entry;
    if (entry && typeof entry === 'object') for (const key in entry) (entry as Record<string, unknown>)[key] = convert((entry as Record<string, unknown>)[key]);
    return entry;
  };
  return convert(value) as T;
}

const ID_FIELDS = ['unit_id', 'unitId', 'vehicleId', 'id'];
/** Replaces the names in data just read; `index` is the table of all vehicle names by id. */
export function traditionalData<T>(table: TraditionalNames, value: T, index = false): T {
  if (typeof value === 'string') return traditionalName(table, value) as T;
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    value.forEach((entry, i) => { if (entry !== null && typeof entry !== 'number') value[i] = traditionalData(table, entry); });
    return value;
  }
  const record = value as Record<string, unknown>;
  for (const key in record) {
    const entry = record[key];
    if (typeof entry === 'string' ? han.test(entry) : entry !== null && typeof entry === 'object') record[key] = traditionalData(table, entry);
  }
  if (index) {
    const vehicles = record.vehicles as Record<string, string> | undefined;
    for (const [id, name] of Object.entries(table.vehicles)) if (vehicles && Object.hasOwn(vehicles, id)) vehicles[id] = name;
    return value;
  }
  const field = ID_FIELDS.find((key) => typeof record[key] === 'string'), name = field && own(table.vehicles, (record[field] as string).toLowerCase());
  if (name) {
    // `name` is the Chinese name unless the record has a field of its own for it.
    const fields = ['name_zh', 'nameZh'].filter((key) => typeof record[key] === 'string');
    for (const key of fields.length ? fields : typeof record.name === 'string' ? ['name'] : []) record[key] = name;
  }
  return value;
}

/** Whether there is Chinese text, and so a name that may have to be replaced. */
function hasNames(value: unknown): boolean {
  if (typeof value === 'string') return han.test(value);
  if (!value || typeof value !== 'object') return false;
  for (const key in value) if (hasNames((value as Record<string, unknown>)[key])) return true;
  return false;
}

/** The server knows the Simplified names only: a vehicle typed in Traditional characters is asked for in Simplified. */
export function simplifiedRequest(table: TraditionalNames, address: string): string {
  const url = new URL(address, window.location.href), vehicle = url.searchParams.get('vehicle');
  if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/') || !vehicle || !han.test(vehicle)) return address;
  url.searchParams.set('vehicle', [...vehicle].map((character) => own(table.characters, character) ?? character).join(''));
  return url.href;
}

/** From now on every JSON answer of this site arrives with Traditional names. Call before the page reads its data. */
export function installTraditionalNames() {
  const request = window.fetch.bind(window), read = Response.prototype.json;
  const table: Promise<TraditionalNames | null> = request('/names-zh-TW.json')
    .then((response) => (response.ok ? read.call(response) : null)).catch(() => null);
  window.fetch = async (input, init) => {
    if (typeof input !== 'string' || !/[?&]vehicle=/.test(input)) return request(input, init);
    const names = await table;
    return request(names ? simplifiedRequest(names, input) : input, init);
  };
  Response.prototype.json = async function json(this: Response) {
    const path = new URL(this.url || window.location.href, window.location.href);
    const data = await read.call(this);
    // Data without names does not wait: /models/ needs its damage model before the vehicles.
    if (path.origin !== window.location.origin || /\/(?:mod-)?names-zh-TW\.json$/.test(path.pathname) || !hasNames(data)) return data;
    const names = await table;
    if (!names) return data;
    const result = traditionalData(names, data, path.pathname.endsWith('/vehicle-names-zh.json'));
    return path.pathname.startsWith('/api/market/') ? traditionalText(names, result) : result;
  };
}
