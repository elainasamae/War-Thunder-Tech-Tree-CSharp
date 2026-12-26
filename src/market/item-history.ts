import { revealMarketDetail } from '../shared/tablet';

// An open item is one step of the browser's history above the list: Back closes it, and the next item takes its
// place, so leaving the page never takes more than two steps. The step remembers where the list was scrolled to.
let listTop: number = history.state?.marketList ?? 0;
let show: (id: number | null) => void = () => {};

export const itemInAddress = () => Number(new URLSearchParams(location.search).get('item')) || null;
let linked = itemInAddress() !== null;

function address(id: number | null) {
  const url = new URL(location.href);
  if (id === null) url.searchParams.delete('item');
  else url.searchParams.set('item', String(id));
  return url;
}

function changed() {
  const id = itemInAddress();
  const detail = document.querySelector('.market-detail')?.getBoundingClientRect();
  const board = document.querySelector('.market-board')?.getBoundingClientRect();
  // On narrow screens the item lies below the list: from there the page returns to the row it was opened from.
  const back =
    id === null &&
    detail &&
    board &&
    detail.top >= board.bottom - 1 &&
    detail.top < innerHeight - 40;
  show(id);
  if (back) requestAnimationFrame(() => scrollTo(0, listTop));
  if (id !== null) requestAnimationFrame(revealMarketDetail);
}

/** Calls back with the item in the address whenever Back, Forward or closeItem() changed it. */
export function followItem(callback: typeof show) {
  show = callback;
  // Beside the item the list never went away: the browser must not scroll it when it comes back.
  history.scrollRestoration = 'manual';
  addEventListener('popstate', changed);
  return () => removeEventListener('popstate', changed);
}

export function openItem(id: number) {
  linked = false;
  listTop = scrollY;
  const step = { marketList: listTop };
  if (history.state?.marketList !== undefined) history.replaceState(step, '', address(id));
  else {
    // A link straight to an item has no list behind it yet.
    if (itemInAddress() !== null) history.replaceState(null, '', address(null));
    history.pushState(step, '', address(id));
  }
}

/** The same as Back; the item of a link has no list behind it and gives its own step to the list. */
export function closeItem() {
  if (history.state?.marketList !== undefined) return history.back();
  history.replaceState(null, '', address(null));
  changed();
}

/** Brings the item of a link into view once it is there, unless the reader has scrolled by then. */
export function revealLinked() {
  if (linked && !scrollY) requestAnimationFrame(revealMarketDetail);
  linked = false;
}
