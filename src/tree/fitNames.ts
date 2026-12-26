// Vehicle names on the tree cards have two lines, and the details button takes the corner of the second one. The few
// names that do not fit get data-fit (workbench-theme.css): 1 a little smaller, 2 smaller and broken inside words, 3 smaller still,
// 4 cut with an ellipsis, whole the smallest, for a designation in one piece. A name whose second line would be one character or a piece of a word (嘎斯-AAA/德什 | 卡) is broken
// earlier, at a better place: --first is the width of its first line then (the float before the name takes the rest), so
// the text itself stays as React wrote it. A designation with hyphens (米-8AMTSh, P-51D-20-NA) is not broken at all: the
// name gets smaller until the designation fits on a line. No framework: the live tree page loads this file as a script of its own.
const NAME = '.vehicle-card .vehicle-name';
const tooLong = (name: HTMLElement) => name.scrollHeight > name.clientHeight + 2;

const han = /\p{Script=Han}/u, letter = /[\p{L}\p{N}]/u;
let segmenter: Intl.Segmenter | null | undefined;
/** Where Chinese words start; without the browser's help every character does. */
function wordStarts(text: string): Set<number> | null {
  segmenter ??= typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
  return segmenter && new Set([...segmenter.segment(text)].map((part) => part.index));
}

const kana = /[\u3041-\u30ff]/, scriptOf = (character: string) => (han.test(character) ? 'han' : kana.test(character) ? 'kana' : letter.test(character) ? 'letter' : '');
const NUMERAL = /[〇一二三四五六七八九十百]/, MARK = /^[〇一二三四五六七八九十百]+[型式号號]/, // 一式战|二型
  TOGETHER = /^(?:歼击|殲擊|坦歼|坦殲)/; // words the browsers do not know: 四号|歼击坦克
/** A hyphen between two words (普梯洛夫-加福德, Putilov-Garford), not inside a designation (米-8, Ho-Ri, ZSU-23-4). */
const twoWords = (text: string, at: number) =>
  (han.test(text[at - 2] ?? '') && han.test(text[at] ?? '')) || (/(?:^|[^\p{L}\p{N}])\p{L}{4,}-$/u.test(text.slice(0, at)) && /^\p{L}{4,}(?![\p{L}\p{N}-])/u.test(text.slice(at)));
/** Whether a line that ends before `at` tears a designation with hyphens apart: 米-|8AMTSh, P-51D-|20-NA, 米-8AMTS|h, M-6|2. */
export function cutsModel(text: string, at: number): boolean {
  const kind = (character = '') => (character === '-' ? '-' : han.test(character) || kana.test(character) ? 'han' : /[\p{L}\p{N}.]/u.test(character) ? 'letter' : '');
  const prefix = /^[^\P{L}\p{Script=Latin}\p{Script=Cyrillic}]{1,3}-/u; // 米|格-15
  const joined = (i: number) => {
    const before = kind(text[i - 1]), after = kind(text[i]);
    if (!before || !after) return false;
    if (before === '-') return !twoWords(text, i);
    if (after === '-') return !twoWords(text, i + 1);
    return before === 'letter' ? after === 'letter' : after === 'han' && prefix.test(text.slice(i)) && !twoWords(text, i + prefix.exec(text.slice(i))![0].length);
  };
  if (!joined(at)) return false;
  let from = at - 1, to = at + 1;
  while (joined(from)) from--;
  while (joined(to)) to++;
  return text.slice(from, to).includes('-');
}

/** Places where a second line can start, with how bad they are: 0 between two parts of a name … 5 inside a word or a number. */
export function nameBreaks(text: string): Map<number, number> {
  const breaks = new Map<number, number>(), words = wordStarts(text);
  for (let i = 1; i < text.length; i++) {
    const before = text[i - 1], after = text[i];
    if (after === ' ') continue;
    if (before === ' ' || /[（(“]/.test(after)) breaks.set(i, 0);
    else if (before === '/') breaks.set(i, /\d/.test(after) && /\d/.test(text[i - 2] ?? '') ? 4 : 0);
    else if (/[·、）)”]/.test(before)) { if (letter.test(after)) breaks.set(i, 0); }
    else if (before === '-') breaks.set(i, twoWords(text, i) ? 1 : 5);
    else if (han.test(before) && han.test(after)) breaks.set(i, MARK.test(text.slice(i)) && !NUMERAL.test(before) ? 0 : TOGETHER.test(before + after) ? 5 : !words ? 3 : words.has(i) ? 2.5 : 5); // names from other languages have no sure words
    else if (before === '.' && /\d/.test(after) && !/\d/.test(text[i - 2] ?? '')) breaks.set(i, 1); // Sd.Kfz.|251/10
    else if (scriptOf(before) && scriptOf(after) && scriptOf(before) !== scriptOf(after)) breaks.set(i, 1);
    if ((breaks.get(i) ?? 5) < 5 && cutsModel(text, i)) breaks.set(i, 5); // 米|格-15
  }
  return breaks;
}

/** One Chinese character or two letters on a line of their own look lost, most of all at the end. */
const weight = (line: string) => [...line].reduce((sum, character) => sum + (han.test(character) ? 2 : letter.test(character) ? 1 : 0), 0);
export function breakCost(text: string, start: number, breaks = nameBreaks(text)): number {
  const first = weight(text.slice(0, start)), last = weight(text.slice(start));
  return (breaks.get(start) ?? 12) + (last <= 2 ? 6 : last === 3 ? 1 : 0) + (first <= 1 ? 4 : 0);
}

/**
 * Better starts for the second line than `start`, the best first; none where the present one is good enough. `widthOf` measures
 * a text, `width` is the first line's room, `second` the second one's.
 */
export function betterBreaks(text: string, start: number, widthOf: (text: string) => number, width: number, second: number): number[] {
  const breaks = nameBreaks(text), present = breakCost(text, start, breaks);
  if (present < 3) return [];
  const found: [number, number][] = [];
  for (const at of breaks.keys()) {
    const cost = at === start ? Infinity : breakCost(text, at, breaks);
    if (cost + 1 >= present) continue;
    const a = widthOf(text.slice(0, at).trim()), b = widthOf(text.slice(at).trim());
    if (a <= width && b <= second) found.push([at, cost + 2 * Math.abs(a - b) / width]);
  }
  return found.sort((x, y) => x[1] - y[1]).slice(0, 3).map(([at]) => at);
}

const BUTTON = 14; // the room of the details button on the second line, as in workbench-theme.css
let context: CanvasRenderingContext2D | null | undefined;
function measureOf(name: HTMLElement) {
  context ??= document.createElement('canvas').getContext('2d');
  const style = getComputedStyle(name), font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`, spacing = parseFloat(style.letterSpacing) || 0;
  return (text: string) => { if (!context) return Infinity; context.font = font; return context.measureText(text).width + spacing * text.length; };
}

/** The index of the character the second line starts with; the length of a name on one line. */
function secondLine(name: HTMLElement): number {
  const node = name.firstChild as Text, text = node.data, range = document.createRange();
  const top = (index: number) => { range.setStart(node, index); range.setEnd(node, index + 1); return range.getBoundingClientRect().top; };
  const lines = name.getBoundingClientRect(), half = lines.top + lines.height * 0.4;
  let low = 0, high = text.length;
  while (high - low > 1) {
    let middle = (low + high) >> 1;
    while (middle < high && text[middle] === ' ') middle++;
    if (middle === high) { high = (low + high) >> 1; continue; }
    if (top(middle) > half) high = middle; else low = middle;
  }
  while (text[high] === ' ') high++;
  return high;
}

/** Breaks the name where the first line is `width` wide, inside a word as well (10/|29-K); without one as the browser does. */
function setFirst(name: HTMLElement, width?: number) {
  if (width === undefined) { name.style.removeProperty('--first'); name.style.removeProperty('word-break'); return; }
  name.style.setProperty('--first', `${width.toFixed(1)}px`);
  name.style.setProperty('word-break', 'break-all');
}

/** Second lines that look lost: all names are read first and written then, so the browser lays the page out once or twice. */
function balance(names: HTMLElement[]) {
  let open: { name: HTMLElement; starts: number[]; widthOf: (text: string) => number }[] = [];
  for (const name of names) {
    if (name.childNodes.length !== 1 || name.firstChild!.nodeType !== Node.TEXT_NODE || name.dataset.fit === '4') continue;
    const text = (name.firstChild as Text).data, start = secondLine(name);
    if (start >= text.length) continue;
    const widthOf = measureOf(name), starts = betterBreaks(text, start, widthOf, name.clientWidth, name.clientWidth - BUTTON);
    if (starts.length) open.push({ name, starts, widthOf });
  }
  while (open.length) {
    for (const { name, starts: [start], widthOf } of open) {
      const text = (name.firstChild as Text).data;
      // Most of the next character more, for rounding; that character does not fit.
      setFirst(name, widthOf(text.slice(0, start).trim()) + Math.min(5, widthOf(text[start]) * 0.7));
    }
    open = open.filter(({ name, starts }) => tooLong(name) || secondLine(name) !== starts[0]);
    for (const entry of open) { entry.starts.shift(); setFirst(entry.name); }
    open = open.filter(({ starts }) => starts.length);
  }
}

const tornModel = (name: HTMLElement) => {
  if (name.childNodes.length !== 1 || name.firstChild!.nodeType !== Node.TEXT_NODE || name.dataset.fit === '4') return false;
  const text = (name.firstChild as Text).data, start = secondLine(name);
  return start < text.length && cutsModel(text, start);
};
/** Names whose designation is torn apart: smaller, step by step, until it is whole. One too long even then breaks after a hyphen. */
function keepModels(names: HTMLElement[]) {
  let open = names.filter(tornModel);
  const former = new Map(open.map((name) => [name, name.dataset.fit])), atHyphen = new Map<HTMLElement, string | undefined>();
  const remember = (name: HTMLElement) => {
    if (!atHyphen.has(name) && !tooLong(name) && (name.firstChild as Text).data[secondLine(name) - 1] === '-') atHyphen.set(name, name.dataset.fit);
  };
  open.forEach(remember);
  for (const step of ['1', '2', '3', 'whole']) {
    const tried = open.filter((name) => (name.dataset.fit ?? '') < step); // digits come before letters
    for (const name of tried) { setFirst(name); name.dataset.fit = step; }
    balance(tried);
    const whole = new Set(tried.filter((name) => !tooLong(name) && !tornModel(name)));
    open = open.filter((name) => !whole.has(name));
    open.forEach(remember);
  }
  for (const name of open) {
    const step = atHyphen.has(name) ? atHyphen.get(name) : former.get(name);
    setFirst(name);
    if (step) name.dataset.fit = step; else delete name.dataset.fit;
  }
  balance(open);
}

export function fitNames(names: Iterable<HTMLElement>) {
  const all = [...names].filter((name) => name.isConnected);
  for (const name of all) { delete name.dataset.fit; if (name.style.length) setFirst(name); }
  let left = all;
  for (const step of ['1', '2', '3', '4']) {
    left = left.filter(tooLong);
    for (const name of left) name.dataset.fit = step;
  }
  balance(all);
  keepModels(all);
}

export function installNameFit() {
  const page = document.documentElement;
  if (page.dataset.nameFit !== undefined) return;
  page.dataset.nameFit = '';
  const waiting = new Set<HTMLElement>();
  let planned = false;
  const add = (node: Node | null) => {
    const element = node instanceof HTMLElement ? node : node?.parentElement;
    if (!element) return;
    const own = element.closest<HTMLElement>('.vehicle-card')?.querySelector<HTMLElement>('.vehicle-name');
    if (own) waiting.add(own);
    else for (const name of element.querySelectorAll<HTMLElement>(NAME)) waiting.add(name);
  };
  const plan = () => {
    if (planned || !waiting.size) return;
    planned = true;
    requestAnimationFrame(() => { planned = false; const names = [...waiting]; waiting.clear(); fitNames(names); });
  };
  // New cards, other names (the button 中文名称) and other card widths (a style of the card).
  new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === 'childList') change.addedNodes.forEach(add);
      else if (change.type === 'characterData') add(change.target);
      else if (change.target instanceof Element && change.target.matches('.vehicle-card')) add(change.target);
    }
    plan();
  }).observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  add(document.body);
  plan();
  // The names' font arrives when the first name with an insignia is drawn.
  const again = () => { add(document.body); plan(); };
  void document.fonts?.ready.then(again);
  document.fonts?.addEventListener?.('loadingdone', again);
}
