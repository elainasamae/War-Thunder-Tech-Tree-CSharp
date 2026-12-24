// Languages the website is offered in. Simplified Chinese is the source language and lives at the
// bare address (/tree/); every other language is the same page under its prefix (/en/tree/).
// Kept free of browser code so the build tools can import it too.

/** Only an explicit override is stored. Otherwise follow the browser's ordered preferences. */
export const languageStorageKey = 'wt-site-language';
/** Search engine and link-preview crawlers keep the address they asked for. */
export const crawlerPattern = /bot|crawl|spider|slurp|preview|facebookexternalhit/i;

export const siteLanguageCodes = ['zh', 'zh-TW', 'en', 'ru', 'de', 'fr', 'es', 'pt', 'pl', 'ja', 'ko'] as const;
export type SiteLanguage = (typeof siteLanguageCodes)[number];

export interface SiteLocale {
  code: SiteLanguage;
  /** Name of the language in that language, for the language menu. */
  name: string;
  /** Short label shown in the header's language menu. */
  short: string;
  /** Address prefix; '' for the Chinese source pages. */
  prefix: string;
  /** BCP 47 tag for <html lang>, hreflang and date formatting. */
  tag: string;
  /** Open Graph locale. */
  og: string;
  /** Flag shown beside the language in the header's language picker: src/shared/flags/<flag>.svg. */
  flag: string;
}

export const siteLocales: readonly SiteLocale[] = [
  { code: 'zh', name: '简体中文', short: '简中', prefix: '', tag: 'zh-CN', og: 'zh_CN', flag: 'cn' },
  { code: 'zh-TW', name: '繁體中文', short: '繁中', prefix: '/zh-tw', tag: 'zh-TW', og: 'zh_TW', flag: 'hk' },
  { code: 'en', name: 'English', short: 'EN', prefix: '/en', tag: 'en', og: 'en_US', flag: 'gb' },
  { code: 'ru', name: 'Русский', short: 'RU', prefix: '/ru', tag: 'ru', og: 'ru_RU', flag: 'ru' },
  { code: 'de', name: 'Deutsch', short: 'DE', prefix: '/de', tag: 'de', og: 'de_DE', flag: 'de' },
  { code: 'fr', name: 'Français', short: 'FR', prefix: '/fr', tag: 'fr', og: 'fr_FR', flag: 'fr' },
  { code: 'es', name: 'Español', short: 'ES', prefix: '/es', tag: 'es', og: 'es_ES', flag: 'es' },
  { code: 'pt', name: 'Português', short: 'PT', prefix: '/pt', tag: 'pt-BR', og: 'pt_BR', flag: 'br' },
  { code: 'pl', name: 'Polski', short: 'PL', prefix: '/pl', tag: 'pl', og: 'pl_PL', flag: 'pl' },
  { code: 'ja', name: '日本語', short: 'JA', prefix: '/ja', tag: 'ja', og: 'ja_JP', flag: 'jp' },
  { code: 'ko', name: '한국어', short: 'KO', prefix: '/ko', tag: 'ko', og: 'ko_KR', flag: 'kr' },
];

/** Languages served under an address prefix. */
export const prefixedLocales = siteLocales.filter((locale) => locale.prefix);

export function siteLocale(code: SiteLanguage): SiteLocale {
  return siteLocales.find((locale) => locale.code === code)!;
}

export function isSiteLanguage(value: string | null | undefined): value is SiteLanguage {
  return (siteLanguageCodes as readonly string[]).includes(value ?? '');
}

/** Chinese-script languages read the Chinese data (vehicle and map names); the others read English. */
export function isChineseLanguage(code: SiteLanguage) {
  return code === 'zh' || code === 'zh-TW';
}

export const traditionalChineseTag = /^zh[-_](?:hant|tw|hk|mo)(?:[-_]|$)/i;

/** Best supported language for a browser language tag such as "pt-BR" or "zh-Hant-HK". */
export function matchSiteLanguage(tag: string): SiteLanguage | undefined {
  const parts = tag.toLowerCase().split(/[-_]/);
  if (parts[0] === 'zh') return traditionalChineseTag.test(tag) ? 'zh-TW' : 'zh';
  return siteLanguageCodes.find((code) => code === parts[0]);
}

/** Split an address path into its language and the Chinese source path: /ru/tree/ → ru, /tree/. */
export function splitLanguagePath(path: string): { language: SiteLanguage; path: string } {
  for (const locale of prefixedLocales) {
    if (path === locale.prefix || path.startsWith(locale.prefix + '/')) {
      return { language: locale.code, path: path.slice(locale.prefix.length) || '/' };
    }
  }
  return { language: 'zh', path };
}
