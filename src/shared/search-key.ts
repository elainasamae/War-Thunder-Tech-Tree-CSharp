/** What a search compares: without case, spaces, dots and dashes, so that "波兰镜湖" finds "波兰 • 镜湖". */
export const searchKey = (value: unknown) => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[\s·•・.,\-‐-―'’"“”()（）_/]+/g, '');

/** Chinese and Japanese text runs on without a space after a full stop or before the next word. */
export const closeUp = <T,>(text: T) => typeof text === 'string' && /[\u3400-\u9fff]/.test(text) ? text.replace(/^ (?=[\u3400-\u9fff])/, '').replace(/。 +/g, '。') : text;

const order = new Intl.Collator(typeof document === 'undefined' ? 'zh-CN' : document.documentElement.lang || 'zh-CN', { numeric: true, sensitivity: 'base' });
/** By name as people read it: signs in front do not count, 100 comes before 1,000. */
export function sortByName<T>(items: readonly T[], name: (item: T) => unknown): T[] {
  const keys = new Map(items.map((item) => [item, String(name(item) ?? '').replace(/^[^\p{L}\p{N}]+/u, '').replace(/(\d),(?=\d{3})/g, '$1')]));
  return [...items].sort((a, b) => order.compare(keys.get(a)!, keys.get(b)!));
}
