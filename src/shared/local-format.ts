// How each page language writes numbers, units, dates and marks. The site's code and data write them the Chinese and
// English way ("1,478 m/s", "42.4 t", "57.9%", "$79.99", "2026-12-17", "（…）"); uiText passes every text through here,
// so that a German page shows "1.478 m/s", "42,4 t", "57,9 %", "79,99 $", "17.12.2026" and "(…)".
// Never changed: battle ratings (the game writes 12.3 in every language), names and designations (VK 30.02, A-12.7),
// versions (2.63.0.32) and raw values of game files.
import { siteLocale, type SiteLanguage } from './site-locales';

interface Habits {
  /** Decimal comma, with the grouping Intl has for the language ("1.478,5", "1 478,5"). */
  comma?: boolean;
  /** Written between a number and the percent sign. */
  percent?: string;
  /** Only after a number and a space: "RB24J", "Rh120 L/44" are names. */
  units?: Readonly<Record<string, string>>;
}
const NBSP = '\u00a0', NARROW = '\u202f';
const habits: Partial<Record<SiteLanguage, Habits>> = {
  de: { comma: true, percent: NBSP, units: { hp: 'PS', RP: 'FP' } },
  fr: { comma: true, percent: NARROW, units: { hp: 'ch' } },
  es: { comma: true, percent: NBSP, units: { hp: 'CV' } },
  pt: { comma: true },
  pl: { comma: true, units: { hp: 'KM', RP: 'PB' } },
  ru: {
    comma: true, percent: NBSP,
    units: {
      mm: 'мм', cm: 'см', m: 'м', km: 'км', kg: 'кг', g: 'г', t: 'т', s: 'с', ms: 'мс', min: 'мин', h: 'ч', hp: 'л. с.',
      kW: 'кВт', MW: 'МВт', Hz: 'Гц', kHz: 'кГц', MHz: 'МГц', GHz: 'ГГц', kN: 'кН', kgf: 'кгс', kJ: 'кДж', MJ: 'МДж',
      dB: 'дБ', SL: 'СЛ', RP: 'ОИ', GE: 'ЗО', 'm²': 'м²', 'm³': 'м³', 's²': 'с²',
    },
  },
  ja: { units: { hp: '馬力' } },
};

// Units after a number, in the English and in the Chinese texts. A decimal with one of them is a quantity.
const PLAIN = 'mm|cm|dm|km|kgf|kg|kHz|MHz|GHz|Hz|kW|MW|kN|kJ|MJ|dBm|dB|min|ms|hp|lbs|lb|inch|in|rpm|SL|RP|GE|GJN|USD|m|t|g|s|h|L|l|W|N|J|M|G';
const UNIT = new RegExp(`^[ ${NBSP}${NARROW}]?(?:%|‰|×|x(?![\\p{L}\\d])|°|(?:${PLAIN})[²³]?(?:/(?:${PLAIN})[²³]?)?(?![\\p{L}\\d])|毫米|厘米|公里|千米|米|公斤|千克|克|吨|秒|毫秒|分钟|小时|天|马力|倍|马赫|升|英寸|英尺|磅|发|度|次|节|兆赫|千兆赫|(?:мм|см|км/ч|км|м/с|м|кг|г|т|с|ч|л\\. с\\.)(?![\\p{L}\\d])|[-‑](?:mm|cm|kg|мм|см|кг)(?!\\p{L}))`, 'u');
// "10.88 – 11.22 t", "3.5 / 7.5 mm": the unit stands behind the last one.
const NEXT = new RegExp(`^(?:[ ${NBSP}${NARROW}]?[–—~～×][ ${NBSP}${NARROW}]?| / |/|-)[-+±−]?\\d[\\d.,]*`, 'u');
const NUMBER = /(?<!\p{L}[-‐‑/.]|[\p{L}\d_.,\\:#№])(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+)(?![\d_]|[.,]\d)/gu;
const BATTLE_RATING = /^(?:[1-9]|1[0-6])\.[037]$/;

export interface LocalFormat {
  /** Numbers written the way of the language. */
  numbers(text: string): string;
  /** The numbers of `numbers` back as the data has them, to look a text up. */
  source(text: string): string;
  /** Units, percent signs, dates and marks; for translations, whose numbers are written already. */
  finish(text: string): string;
  /** All of it. */
  text(text: string): string;
  /** From now on numbers and dates the page formats itself follow the page's language as well. */
  install(): void;
}

/** `rawValues`: the page lists values of game files, whose bare numbers stay as they are. */
export function localFormat(language: SiteLanguage, rawValues = false): LocalFormat {
  const { comma = false, percent = '', units = {} } = habits[language] ?? {};
  const tag = siteLocale(language).tag, dateTag = language === 'en' ? 'en-GB' : tag;
  const eastAsian = language === 'zh' || language === 'zh-TW' || language === 'ja';
  const formats = new Map<number, Intl.NumberFormat>();
  // Written numbers that could be read as source ones ("1.478" is 1,478 here): not to be changed a second time.
  const written = new Map<string, string>();

  const write = (token: string) => {
    const digits = token.split('.')[1]?.length ?? 0;
    const format = formats.get(digits) ?? formats.set(digits, new Intl.NumberFormat(tag, { minimumFractionDigits: digits, maximumFractionDigits: digits })).get(digits)!;
    const result = format.format(Number(token.replace(/,/g, '')));
    if (result !== token) written.set(result, token);
    return result;
  };
  const isQuantity = (before: string, after: string) => {
    if (/(?:€|[Mm]ach )$/.test(before)) return true;
    let rest = after;
    for (let step = 0; step < 6; step += 1) {
      if (UNIT.test(rest)) return true;
      const next = NEXT.exec(rest);
      if (!next) return false;
      rest = rest.slice(next[0].length);
    }
    return false;
  };

  const numbers = (text: string) => {
    if (!comma || !/\d[.,]\d/.test(text) || /^\s*[[{]/.test(text)) return text;
    return text.replace(NUMBER, (token, offset: number) => {
      // "25.000 m" stands in a translation: no source number ends in .000.
      if (written.has(token) || /^[1-9]\d{0,2}\.000$/.test(token) || /\$ ?$/.test(text.slice(0, offset))) return token;
      const before = text.slice(0, offset), after = text.slice(offset + token.length);
      if (token.includes(',') || isQuantity(before, after)) return write(token);
      // A bare decimal: not a battle rating and not part of a name (VK 30.02).
      if (rawValues || BATTLE_RATING.test(token) || /^[1-9]\d{0,2}\.\d{3}$/.test(token) || /[\p{L}\d][ \u00a0]?$/u.test(before.replace(/\p{Script=Han}[ \u00a0]?$/u, '')) || /^[-‐‑]?\p{Script=Latin}/u.test(after)) return token;
      return write(token);
    });
  };
  const source = (text: string) => {
    if (!written.size || !/\d[.,\s]\d/.test(text)) return text;
    return text.replace(/(?<![\p{L}\d.,])\d{1,3}(?:[.\u00a0\u202f]\d{3})*(?:,\d+)?(?![\d,.]\d)/gu, (token) => written.get(token) ?? token);
  };

  const unitNames = Object.keys(units);
  const unitPattern = unitNames.length ? new RegExp(`(\\d[ ${NBSP}${NARROW}]|°/|(?<=\\d[ ${NBSP}${NARROW}]\\p{L}{1,4}[²³]?)/)(${unitNames.sort((a, b) => b.length - a.length).join('|')})(?![\\p{L}\\d²³]|/\\d)`, 'gu') : null;
  const isoDate = /(?<![\w/.-])(20\d\d)-(\d\d)-(\d\d)(?![\w/-]|\.\w)/g;
  const date = new Intl.DateTimeFormat(dateTag, { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC' });
  const money = (amount: string) => new Intl.NumberFormat(tag, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', ...(amount.includes('.') ? {} : { maximumFractionDigits: 0 }) }).format(Number(amount.replace(/,/g, '')));

  const marks = (value: string) => {
    const text = value.replace(/(?<=\S) {2,}(?=\S)/g, ' ');
    if (!/[（）、，；：。～]/u.test(text) || /\p{Script=Han}/u.test(text)) return text;
    const space = language === 'fr' ? NBSP : '';
    return text.replace(/ ?（/gu, language === 'ko' ? '(' : ' (').replace(/）(?=[\p{L}\d])/gu, ') ').replace(/）/gu, ')').replace(/ ?～ ?/gu, ' – ')
      .replace(/([、，；：。]) ?/gu, (_, mark: string) => ({ '、': ', ', '，': ', ', '；': `${space}; `, '：': `${space}: `, '。': '. ' })[mark]!);
  };

  const finish = (value: string) => {
    let result = eastAsian ? value : marks(value);
    if (!/\d/.test(result)) return result;
    if (comma) result = result.replace(/\$ ?(\d{1,3}(?:,\d{3})*(?:\.\d\d)?)(?![\d.,]*\d)/g, (_, amount: string) => money(amount));
    if (unitPattern && !/^\s*[[{]/.test(result)) result = result.replace(unitPattern, (_, lead: string, unit: string) => lead + units[unit]);
    if (language === 'ru') result = result.replace(/\bMach (?=\d)/g, 'М ');
    if (percent) result = result.replace(/(\d)[ \u00a0\u202f]?%(?![\dA-Fa-f]{2})/g, `$1${percent}%`);
    return result.replace(/(\d) °(?![/CF])/g, '$1°')
      .replace(isoDate, (whole, year: string, month: string, day: string) => (Number(month) > 12 || Number(day) > 31 ? whole : date.format(Date.UTC(Number(year), Number(month) - 1, Number(day)))));
  };

  const text = (value: string) => finish(numbers(value));

  const install = () => {
    const own = (locales: unknown) => locales === undefined || locales === 'zh-CN' || locales === 'en-US' || locales === 'en';
    const number = Number.prototype.toLocaleString;
    // eslint-disable-next-line no-extend-native
    Number.prototype.toLocaleString = function toLocaleString(this: number, locales?: Intl.LocalesArgument, options?: Intl.NumberFormatOptions) {
      const result = number.call(this, own(locales) ? tag : locales, options);
      if (comma) for (const [token] of result.matchAll(NUMBER)) if (!written.has(token)) written.set(token, token);
      return result;
    };
    // The page's own calls name zh-CN; en-US stands in calculations with time zones and stays.
    for (const name of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'] as const) {
      const format = Date.prototype[name];
      // eslint-disable-next-line no-extend-native
      Date.prototype[name] = function local(this: Date, locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
        return format.call(this, locales === undefined || locales === 'zh-CN' || locales === tag ? dateTag : locales, options);
      };
    }
  };
  return { numbers, source, finish, text, install };
}
