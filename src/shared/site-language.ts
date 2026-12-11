import publicPages from './public-pages.json';

export type SiteLanguage = 'zh' | 'en';
export type LanguagePreference = SiteLanguage | 'auto';

const languageKey = 'wt-site-language';
export const vehicleNameLanguageKey = 'wt-vehicle-name-language';

function isPreference(value: string | null): value is LanguagePreference {
  return value === 'auto' || value === 'en' || value === 'zh';
}

export function resolveSiteLanguage(preference: LanguagePreference, languages: readonly string[]): SiteLanguage {
  if (preference !== 'auto') return preference;
  for (const language of languages) {
    const base = language.toLowerCase().split(/[-_]/, 1)[0];
    if (base === 'zh' || base === 'en') return base;
  }
  return 'en';
}

function pagePath(url: URL) {
  return url.pathname.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');
}

function chinesePath(path: string) {
  return path.startsWith('/en/') ? path.slice(3) : path;
}

function localizedPath(path: string, language: SiteLanguage) {
  const canonical = chinesePath(path);
  if (!Object.hasOwn(publicPages, canonical)) return path;
  return language === 'en' ? '/en' + canonical : canonical;
}

export function readLanguagePreference(): LanguagePreference {
  if (typeof window === 'undefined') return 'auto';
  const url = new URL(window.location.href);
  const path = pagePath(url);
  if (path.startsWith('/en/') && Object.hasOwn(publicPages, chinesePath(path))) return 'en';
  const requested = url.searchParams.get('lang');
  if (isPreference(requested)) return requested;
  try {
    const saved = window.localStorage.getItem(languageKey);
    if (isPreference(saved)) return saved;
  } catch {
    // Browsers that block storage can keep the preference in the page URL.
  }
  return 'auto';
}

function browserLanguages(): readonly string[] {
  return navigator.languages?.length ? navigator.languages : [navigator.language];
}

export const siteLanguage = typeof window === 'undefined' ? 'zh' : resolveSiteLanguage(readLanguagePreference(), browserLanguages());

export function localizedSiteHref(href: string) {
  const separator = href.search(/[?#]/);
  const path = separator === -1 ? href : href.slice(0, separator);
  return localizedPath(path, siteLanguage) + (separator === -1 ? '' : href.slice(separator));
}

export function localizedName(name: { zh: string; en: string }) {
  return siteLanguage === 'en' ? name.en || name.zh : name.zh || name.en;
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
  return siteLanguage === 'zh';
}

export function saveVehicleNameLanguage(chinese: boolean) {
  try {
    window.localStorage.setItem(vehicleNameLanguageKey, chinese ? 'zh' : 'en');
  } catch {
    // Other views on this page still receive the explicit name change.
  }
  window.dispatchEvent(new CustomEvent('wt-name-language', { detail: chinese }));
}

export function saveLanguagePreference(preference: LanguagePreference) {
  const url = new URL(window.location.href);
  const path = pagePath(url);
  const language = resolveSiteLanguage(preference, browserLanguages());
  try {
    window.localStorage.setItem(languageKey, preference);
    url.searchParams.delete('lang');
  } catch {
    url.searchParams.set('lang', preference);
  }
  const destination = localizedPath(path, preference === 'en' ? 'en' : 'zh');
  if (destination !== path) {
    url.pathname = destination;
    window.location.assign(url);
    return;
  }
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
  if (language !== siteLanguage) window.location.reload();
}

const englishTitles: Readonly<Record<string, string>> = {
  '/': 'WTWIKI · War Thunder Tools',
  '/tree/': 'Tech Tree & Research Planner',
  '/replays/': 'Battle Replays',
  '/player/': 'Player Statistics',
  '/winrates/': 'Win Rates',
  '/market/': 'Market Tracker',
  '/missiles/': 'Missile Ballistics',
  '/missiles/3d/': '3D Missile Ballistics',
  '/models/': 'Vehicle Models',
  '/map/': 'Battle Maps',
  '/gamedata/': 'Game Data',
  '/blacklist/': 'UID Blacklist',
  '/account/': 'Account',
  '/feedback/': 'Feedback',
};

type MessagePattern = { expression: RegExp; slots: string[]; english: string; literalLength: number };
let englishMessages: Readonly<Record<string, string>> = {};
const patternsByFirstCharacter = new Map<string, MessagePattern[]>();

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function preparePatterns() {
  for (const [chinese, english] of Object.entries(englishMessages)) {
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
  if (siteLanguage !== 'en' || typeof value !== 'string' || value.length > 1500 || !/\p{Script=Han}/u.test(value)) return value;
  const source = value.trim();
  const offset = value.indexOf(source);
  const keepWhitespace = (translated: string) =>
    (value.slice(0, offset) + translated + value.slice(offset + source.length)) as T;
  if (Object.hasOwn(englishMessages, source)) return keepWhitespace(englishMessages[source]);
  for (const group of [patternsByFirstCharacter.get(source[0]), patternsByFirstCharacter.get('')]) {
    for (const pattern of group ?? []) {
      const match = pattern.expression.exec(source);
      if (!match) continue;
      return keepWhitespace(pattern.english.replace(/\{(\d+)\}/g, (token, slot: string) => {
        const position = pattern.slots.indexOf(slot);
        return position < 0 ? token : match[position + 1];
      }));
    }
  }
  return value;
}

export async function prepareSiteLanguage() {
  document.documentElement.lang = siteLanguage === 'en' ? 'en' : 'zh-CN';
  if (siteLanguage === 'en') {
    const path = pagePath(new URL(window.location.href));
    const title = englishTitles[path];
    const { default: messages } = await import('./site-messages.en.json');
    englishMessages = messages;
    preparePatterns();
    if (title) document.title = path === '/' ? title : `${title} | WTWIKI`;
  }
  window.addEventListener('languagechange', () => {
    if (readLanguagePreference() === 'auto' && resolveSiteLanguage('auto', browserLanguages()) !== siteLanguage) {
      window.location.reload();
    }
  });
}

