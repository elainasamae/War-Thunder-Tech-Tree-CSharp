/** The highest price the chart keeps in view, or null for all: a short offer many times above the others would
 *  flatten the rest of the line. The first and the last price always stay inside. */
export function chartCeiling(prices: number[]) {
  if (prices.length < 8) return null;
  const sorted = [...prices].sort((a, b) => a - b);
  const usual = Math.max(sorted[Math.floor((sorted.length - 1) * 0.95)], prices[0], prices[prices.length - 1]) * 1.2;
  return sorted[sorted.length - 1] > usual * 1.5 ? usual : null;
}
