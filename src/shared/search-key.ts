/** What a search compares: without case, spaces, dots and dashes, so that "波兰镜湖" finds "波兰 • 镜湖". */
export const searchKey = (value: unknown) => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[\s·•・.,\-‐-―'’"“”()（）_/]+/g, '');

const GAP = '[\\s·•・.,\\-‐-―\'’"“”()（）_/]*';
// Cyrillic letters that look like Latin ones: the game writes some names with them (T-80U-Е1), and Russians type Т-90.
const LOOKALIKE: Record<string, string> = { а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', х: 'x' };
const plainText = (value: unknown) => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[авекмнорстх]/g, (letter) => LOOKALIKE[letter]);

/**
 * Tells whether one of a vehicle's names has the typed text, however its parts are joined: "豹2a6", "t90" and "leopard-2a6"
 * find 豹 2A6, T-90 and Leopard 2A6. A gap left out counts only where the match starts with a word or a figure, so that
 * "m1" does not find BM-13.
 */
export function searchMatcher(query: string): (...names: unknown[]) => boolean {
  const typed = plainText(query).trim(), key = searchKey(typed);
  if (!typed) return () => true;
  if (!key) return (...names) => names.some((name) => plainText(name).includes(typed));
  const start = /^\p{N}/u.test(key) ? '(?:^|\\P{N})' : /^[\p{Script=Latin}\p{Script=Cyrillic}]/u.test(key) ? '(?:^|[^\\p{Script=Latin}\\p{Script=Cyrillic}\\p{N}])' : '';
  const joined = new RegExp(start + [...key].map((character) => character.replace(/[\\^$*+?{}[\]|]/, '\\$&')).join(GAP), 'u');
  return (...names) => names.some((name) => { const text = plainText(name); return text.includes(typed) || joined.test(text); });
}

/** Chinese and Japanese text runs on without a space after a full stop or before the next word. */
export const closeUp = <T,>(text: T) => typeof text === 'string' && /[\u3400-\u9fff]/.test(text) ? text.replace(/^ (?=[\u3400-\u9fff])/, '').replace(/。 +/g, '。') : text;

const order = new Intl.Collator(typeof document === 'undefined' ? 'zh-CN' : document.documentElement.lang || 'zh-CN', { numeric: true, sensitivity: 'base' });
/** By name as people read it: signs in front do not count, 100 comes before 1,000. */
export function sortByName<T>(items: readonly T[], name: (item: T) => unknown): T[] {
  const keys = new Map(items.map((item) => [item, String(name(item) ?? '').replace(/^[^\p{L}\p{N}]+/u, '').replace(/(\d),(?=\d{3})/g, '$1')]));
  return [...items].sort((a, b) => order.compare(keys.get(a)!, keys.get(b)!));
}
