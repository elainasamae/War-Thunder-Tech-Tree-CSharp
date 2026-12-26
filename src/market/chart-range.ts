// The server returns its price buckets as candles; the page draws the price at the end of each.
export type Candle = { time: number; open: number | null; close: number | null };
export type Point = { time: number; price: number | null };
/** The price of the list and its change since the beginning of the range, where the list has one. */
export type Quote = { price: number | null; change?: number | null };

/** What the chart shows of an item's history, and the price its changes count from: the one that was asked when the
 *  range began, or the first one after it. The list counts its 24 hours and 7 days from that price too, to the
 *  minute, so the chart takes it from there and both show the same change. */
export function chartRange(candles: Candle[], from: number, quote: Quote) {
  const later = candles.findIndex((c) => c.time > from);
  const shown = candles.slice(Math.max(0, (later < 0 ? candles.length : later) - 1));
  const points: Point[] = shown.map((c) => ({ time: c.time, price: c.close }));
  const first =
    quote.price && quote.change != null
      ? quote.price / (1 + quote.change / 100)
      : (shown.find((c) => c.open !== null)?.open ?? null);
  if (first !== null && points[0]?.price != null) points[0].price = first;
  const last = points[points.length - 1];
  if (quote.price && last?.price != null && points.length > 1) last.price = quote.price;
  return { points, first };
}
