/**
 * Radar bands as the game numbers them (0–12) in sensor and seeker files. They follow the NATO bands
 * A–M in order (our reading, checked on radars of known frequency: AN/APG-63, X band → 8 = I; 5N64S,
 * S band → 5 = F; AN/MPQ-50, C band → 7 = H). Used for warning receivers (update-auxiliary-equipment)
 * and radar seekers (update-loadout-seeker-bands).
 */
export const NATO_BANDS = [
  ['A', 0, 0.25], ['B', 0.25, 0.5], ['C', 0.5, 1], ['D', 1, 2], ['E', 2, 3], ['F', 3, 4], ['G', 4, 6],
  ['H', 6, 8], ['I', 8, 10], ['J', 10, 20], ['K', 20, 40], ['L', 40, 60], ['M', 60, 100],
];
const decimal = (n) => String(Number(n.toFixed(2)));
/** "E–J（2–20 GHz）", "C–E、K（0.5–3、20–40 GHz）"; null without a known band. */
export function bandText(numbers) {
  const sorted = [...new Set(numbers)].filter((n) => Number.isInteger(n) && n >= 0 && n < NATO_BANDS.length).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const runs = [];
  for (const n of sorted) {
    const last = runs.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else runs.push([n, n]);
  }
  const letters = runs.map(([a, b]) => (a === b ? NATO_BANDS[a][0] : `${NATO_BANDS[a][0]}–${NATO_BANDS[b][0]}`)).join('、');
  const ghz = runs.map(([a, b]) => `${decimal(NATO_BANDS[a][1])}–${decimal(NATO_BANDS[b][2])}`).join('、');
  return `${letters}（${ghz} GHz）`;
}
