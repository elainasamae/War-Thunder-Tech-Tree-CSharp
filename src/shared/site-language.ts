import publicPages from './public-pages.json';
import siteTitles from './site-titles.json';
import {
  crawlerPattern,
  isChineseLanguage,
  languageStorageKey,
  isSiteLanguage,
  matchSiteLanguage,
  siteLocale,
  splitLanguagePath,
  type SiteLanguage,
} from './site-locales';

export { siteLocales, type SiteLanguage } from './site-locales';
export const vehicleNameLanguageKey = 'wt-vehicle-name-language';

export function resolveSiteLanguage(languages: readonly string[]): SiteLanguage {
  for (const language of languages) {
    const match = matchSiteLanguage(language);
    if (match) return match;
  }
  return 'en';
}

function pagePath(url: URL) {
  return url.pathname.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');
}

function chinesePath(path: string) {
  return splitLanguagePath(path).path;
}

function localizedPath(path: string, language: SiteLanguage) {
  const canonical = chinesePath(path);
  if (!Object.hasOwn(publicPages, canonical)) return path;
  return siteLocale(language).prefix + canonical;
}

function preferredLanguage(url: URL): SiteLanguage | undefined {
  const requested = url.searchParams.get('lang');
  if (isSiteLanguage(requested)) return requested;
  if (requested === 'auto') return undefined; // Old bookmarks follow the browser.
  try {
    const saved = window.localStorage.getItem(languageStorageKey);
    if (isSiteLanguage(saved)) return saved;
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

function browserLanguage(): SiteLanguage {
  return resolveSiteLanguage(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

function currentLanguage(): SiteLanguage {
  if (typeof window === 'undefined') return 'zh';
  const url = new URL(window.location.href);
  const addressed = splitLanguagePath(pagePath(url));
  if (addressed.language !== 'zh' && Object.hasOwn(publicPages, addressed.path)) return addressed.language;
  if (crawlerPattern.test(navigator.userAgent)) return 'zh';
  return preferredLanguage(url) ?? browserLanguage();
}

export const siteLanguage = currentLanguage();
/** True for Simplified and Traditional Chinese, which show the Chinese data names. */
export const chineseSite = isChineseLanguage(siteLanguage);
/** Which of the data's two name languages (zh, en) this page shows. */
export const dataLanguage: 'zh' | 'en' = chineseSite ? 'zh' : 'en';
/** BCP 47 tag of the page language, for Intl formatting and sorting. */
export const siteLanguageTag = siteLocale(siteLanguage).tag;

export function localizedSiteHref(href: string) {
  const separator = href.search(/[?#]/);
  const path = separator === -1 ? href : href.slice(0, separator);
  const destination = localizedPath(path, siteLanguage);
  // The account page has no language prefix. A bare Chinese link also needs an
  // explicit language when storage is blocked or the visitor arrived via ?lang.
  if (typeof window !== 'undefined' && (path === '/account/' || (siteLanguage === 'zh' && Object.hasOwn(publicPages, path)))) {
    const url = new URL(href, window.location.origin);
    if ((preferredLanguage(url) ?? browserLanguage()) !== siteLanguage) {
      url.searchParams.set('lang', siteLanguage);
      return destination + url.search + url.hash;
    }
  }
  return destination + (separator === -1 ? '' : href.slice(separator));
}

export function localizedName(name: { zh: string; en: string }) {
  return chineseSite ? name.zh || name.en : name.en || name.zh;
}

export function chineseVehicleNames() {
  try {
    const preference = window.localStorage.getItem(vehicleNameLanguageKey);
    if (preference === 'en' || preference === 'zh') return preference === 'zh';
    if (JSON.parse(window.localStorage.getItem('wt-settings') ?? '{}')?.chinese === false) {
      window.localStorage.setItem(vehicleNameLanguageKey, 'en');
      return false;
    }
  } catch {
    // Without a separate preference, vehicle names follow the site language.
  }
  return chineseSite;
}

export function saveVehicleNameLanguage(chinese: boolean) {
  try {
    window.localStorage.setItem(vehicleNameLanguageKey, chinese ? 'zh' : 'en');
  } catch {
    // Other views on this page still receive the explicit name change.
  }
  window.dispatchEvent(new CustomEvent('wt-name-language', { detail: chinese }));
}

export function saveLanguagePreference(language: SiteLanguage) {
  const url = new URL(window.location.href);
  const path = pagePath(url);
  try {
    // Selecting the browser language restores browser matching without a separate menu item.
    if (language === browserLanguage()) window.localStorage.removeItem(languageStorageKey);
    else window.localStorage.setItem(languageStorageKey, language);
    url.searchParams.delete('lang');
  } catch {
    url.searchParams.set('lang', language);
  }
  const destination = localizedPath(path, language);
  if (destination !== path) {
    url.pathname = destination;
    window.location.assign(url);
    return;
  }
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
  if (language !== siteLanguage) window.location.reload();
}

const pageTitles: Readonly<Record<string, Readonly<Record<string, string>>>> = siteTitles;

type MessagePattern = { expression: RegExp; slots: string[]; english: string; literalLength: number };
let messages: Readonly<Record<string, string>> = {};
const patternsByFirstCharacter = new Map<string, MessagePattern[]>();

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function preparePatterns() {
  for (const [chinese, english] of Object.entries(messages)) {
    const slots = [...chinese.matchAll(/\{(\d+)\}/g)].map((match) => match[1]);
    if (!slots.length) continue;
    const chunks = chinese.split(/\{\d+\}/g);
    const first = chunks[0][0] ?? '';
    const expression = new RegExp(`^${chunks.map(escapeRegExp).join('([\\s\\S]*?)')}$`, 'u');
    const patterns = patternsByFirstCharacter.get(first) ?? [];
    const literalLength = chunks.join('').length;
    patterns.push({ expression, slots, english, literalLength });
    patternsByFirstCharacter.set(first, patterns);
  }
  for (const patterns of patternsByFirstCharacter.values()) patterns.sort((a, b) => b.literalLength - a.literalLength);
}

export function uiText<T>(value: T): T {
  if (siteLanguage === 'zh' || typeof value !== 'string' || value.length > 1500 || !/\p{Script=Han}/u.test(value)) return value;
  const source = value.trim();
  const offset = value.indexOf(source);
  const keepWhitespace = (translated: string) =>
    (value.slice(0, offset) + translated + value.slice(offset + source.length)) as T;
  if (Object.hasOwn(messages, source)) return keepWhitespace(messages[source]);
  for (const group of [patternsByFirstCharacter.get(source[0]), patternsByFirstCharacter.get('')]) {
    for (const pattern of group ?? []) {
      const match = pattern.expression.exec(source);
      if (!match) continue;
      return keepWhitespace(pattern.english.replace(/\{(\d+)\}/g, (token, slot: string) => {
        const position = pattern.slots.indexOf(slot);
        if (position < 0) return token;
        // A slot holding a Chinese word (弹药 in 弹药分类) is translated too; numbers pass through.
        const captured = match[position + 1];
        return captured === source ? captured : String(uiText(captured));
      }));
    }
  }
  return value;
}

export async function prepareSiteLanguage() {
  document.documentElement.lang = siteLanguageTag;
  if (siteLanguage !== 'zh') {
    const address = pagePath(new URL(window.location.href));
    const path = chinesePath(address);
    // A language address (/en/map/) already carries its full title from the build; keep it.
    const title = address === path ? pageTitles[siteLanguage]?.[path] ?? pageTitles.en[path] : undefined;
    // Each language's strings load only on its own pages. Inside the function so Node tests can import this file.
    const messageFiles = import.meta.glob<{ default: Record<string, string> }>('./site-messages.*.json');
    const load = (code: string) => messageFiles[`./site-messages.${code}.json`]?.().then((file) => file.default) ?? {};
    // A string missing from a newer language falls back to English rather than Chinese.
    const [english, own] = await Promise.all([chineseSite ? {} : load('en'), load(siteLanguage)]);
    messages = { ...english, ...own };
    preparePatterns();
    if (title) document.title = path === '/' ? title : `${title} | WTWIKI`;
  }
  const url = new URL(window.location.href);
  if (!preferredLanguage(url) && browserLanguage() === siteLanguage && !crawlerPattern.test(navigator.userAgent)) {
    window.addEventListener('languagechange', () => {
      const next = browserLanguage();
      const current = new URL(window.location.href);
      if (next === siteLanguage || preferredLanguage(current)) return;
      const path = pagePath(current);
      const destination = localizedPath(path, next);
      if (destination === path) window.location.reload();
      else {
        current.pathname = destination;
        window.location.replace(current);
      }
    });
  }
}
