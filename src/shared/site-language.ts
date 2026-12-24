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

import { localFormat } from './local-format';
import { installSiteNames, nameText, type SiteNames } from './site-names';
import { installTraditionalNames } from './traditional-names';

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
  const { language: addressed, path: canonical } = splitLanguagePath(path);
  // Under a prefix also addresses that do not exist: the language menu of the 404 page.
  if (addressed === 'zh' && !Object.hasOwn(publicPages, canonical)) return path;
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
  // Also for an address that does not exist (/en/abc/): the 404 page and its header are in the language of the address.
  if (addressed.language !== 'zh') return addressed.language;
  if (crawlerPattern.test(navigator.userAgent)) return 'zh';
  return preferredLanguage(url) ?? browserLanguage();
}

export const siteLanguage = currentLanguage();
// Before any page module asks for data. The market has its names in every language, also English and Traditional.
const pageNames = siteLanguage === 'zh' ? null : installSiteNames(siteLanguage, siteLanguage === 'zh-TW', (text) => uiText(text));
if (siteLanguage === 'zh-TW') installTraditionalNames();
let names: SiteNames | null = null;
// Numbers, units, dates and marks the way the language writes them; /gamedata/ lists raw values of game files.
const local = siteLanguage === 'zh' ? null : localFormat(siteLanguage, /\/gamedata\//.test(`${window.location.pathname}/`));
local?.install();
const shownName = (text: string) => (names ? nameText(names, text, siteLanguage) : text);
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
  const text = chineseSite ? name.zh || name.en : shownName(name.en || name.zh);
  return local ? local.text(text) : text;
}

export function chineseVehicleNames() {
  // Pages in other languages show their own names, whatever was chosen on the Chinese ones.
  if (!chineseSite) return false;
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

function preparePatterns(added: Readonly<Record<string, string>>) {
  for (const [chinese, english] of Object.entries(added)) {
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

/** Adds names a page loads later (weapons, rounds). The site's own strings win, except those in `replace`. */
export function addSiteMessages(names: Readonly<Record<string, string>> | undefined, replace: readonly string[] = []) {
  if (siteLanguage === 'zh' || !names) return;
  preparePatterns(Object.fromEntries(Object.entries(names).filter(([chinese]) => !Object.hasOwn(messages, chinese))));
  messages = { ...names, ...messages, ...Object.fromEntries(replace.filter((text) => names[text]).map((text) => [text, names[text]])) };
}

// Lists joined by the code or the data ("复合装甲、激光告警系统", "A + B", "鱼雷（弹体质量 …，装药量 …）"): every part is
// translated on its own.
const listSeparator = /( · | \/ | \+ | → |、|，|；|（|）)/u;
const separators: Readonly<Record<string, string>> = siteLanguage === 'ja' ? { '，': '、' }
  : chineseSite ? {} : { '、': ', ', '，': ', ', '；': '; ', '（': ' (', '）': ')' };
function translateList(source: string, separator = listSeparator) {
  const parts = source.split(separator);
  if (parts.length < 2) return source;
  let known = false;
  const translated = parts.map((part, index) => {
    if (index % 2) return separators[part] ?? part;
    const text = uiText(part);
    if (text !== part || Object.hasOwn(messages, part.trim())) known = true;
    return text;
  });
  return known ? translated.join('') : source;
}

export function uiText<T>(value: T): T {
  if (!local || typeof value !== 'string' || value.length > 1500) return value;
  // Names are looked up as the data writes them; a translation has its own numbers.
  if (!/\p{Script=Han}/u.test(value)) return local.text(pageNames?.nicknames && !/ #\d/.test(value) ? value : shownName(local.source(value))) as T;
  return local.finish(translate(local.numbers(value))) as T;
}

// "{0} {0:battle|battles}", in Polish and Russian "{0:бой|боя|боёв}": the form for the number in the slot.
let plural: Intl.PluralRules | undefined;
function pluralForms({ english, slots }: MessagePattern, match: RegExpExecArray) {
  if (!english.includes('|')) return english;
  return english.replace(/\{(\d+):((?:[^{}]|\{\d+\})+)\}/g, (_, slot: string, list: string) => {
    const forms = list.split('|'), count = Number(match[slots.indexOf(slot) + 1]?.replace(/[^\d]/g, ''));
    const rule = (plural ??= new Intl.PluralRules(siteLanguageTag)).select(count);
    return rule === 'one' ? forms[0] : forms.length > 2 && rule === 'few' ? forms[1] : forms.at(-1)!;
  });
}

/** A Chinese text in the page's language. Its numbers are already written the way of the language. */
function translate(value: string): string {
  const source = value.trim(), plain = local!.source(source);
  const offset = value.indexOf(source);
  const keepWhitespace = (translated: string) => value.slice(0, offset) + translated + value.slice(offset + source.length);
  // A string this language lacks is the English one here, which may be a name with a translation.
  if (Object.hasOwn(messages, plain)) return keepWhitespace(shownName(messages[plain]));
  if (names && Object.hasOwn(names.names, plain)) return keepWhitespace(names.names[plain]);
  // Before the patterns: "{0} 导弹" would take "机炮 + 导弹" as one missile. "A + B 挂点 5 参数" has one ending for all.
  const tail = /^.+ [+→] .+ (?:挂点|发射位置) \S+ 参数$/u.test(source);
  if (!tail && / [+→] /u.test(source)) return keepWhitespace(translateList(source, /( [+→] )/u));
  // "备弹 200 发 · 射速 900 发/分" goes part by part, before a pattern that starts with a slot takes it as one text;
  // only the patterns with a dot of their own come first.
  const dotted = source.includes(' · ');
  const anyStart = patternsByFirstCharacter.get('') ?? [];
  const groups = [patternsByFirstCharacter.get(source[0]) ?? [],
    dotted ? anyStart.filter((pattern) => pattern.expression.source.includes(' · ')) : anyStart, ...(dotted ? [anyStart] : [])];
  for (const [index, group] of groups.entries()) {
    if (index === 2) {
      const list = translateList(source, /( · )/u);
      if (list !== source) return keepWhitespace(list);
    }
    for (const pattern of group) {
      const match = pattern.expression.exec(source) ?? (plain === source ? null : pattern.expression.exec(plain));
      if (!match) continue;
      return keepWhitespace(pluralForms(pattern, match).replace(/\{(\d+)\}/g, (token, slot: string) => {
        const position = pattern.slots.indexOf(slot);
        if (position < 0) return token;
        // A slot holding a Chinese word (弹药 in 弹药分类) is translated too; numbers pass through.
        const captured = match[position + 1];
        return captured === source ? captured : String(uiText(captured));
      }));
    }
  }
  return keepWhitespace(translateList(source));
}

/** Shows the page again with more texts than before (home page, src/home/main.tsx). */
function announceTexts(stage: 'names' | 'all') {
  document.documentElement.dataset.siteTexts = stage;
  window.dispatchEvent(new Event('wt-site-texts'));
}

/** The home page's few texts are a file of their own (src/home/build-messages.mjs), so that it shows at once. */
async function prepareHome(loadAll: () => Promise<Record<string, string>>) {
  const own = await import('../home/messages.json')
    .then((file) => (file.default as Record<string, Record<string, string>>)[siteLanguage]).catch(() => undefined);
  if (!own) return false;
  document.documentElement.dataset.siteTexts = 'own';
  useMessages(own);
  void pageNames?.table.then((table) => {
    names = table ?? null;
    announceTexts('names');
  });
  const rest = () => setTimeout(() => void loadAll().then((all) => {
    useMessages(all);
    announceTexts('all');
  }).catch(() => {}), 1500);
  if (document.readyState === 'complete') rest();
  else window.addEventListener('load', rest, { once: true });
  return true;
}

function useMessages(all: Readonly<Record<string, string>>) {
  messages = all;
  patternsByFirstCharacter.clear();
  preparePatterns(messages);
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
    // Every language has every string (tests/site-languages.test.ts), so the English file is not needed beside the own one.
    const load = async () => (await messageFiles[`./site-messages.${siteLanguage}.json`]!()).default;
    if (path !== '/' || !(await prepareHome(load))) {
      const [own, table] = await Promise.all([load(), pageNames?.table]);
      names = table ?? null;
      useMessages(own);
    }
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
