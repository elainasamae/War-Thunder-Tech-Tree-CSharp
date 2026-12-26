/** Round marks for an axis that holds everything from `low` to `high`; it starts at 0 unless there are values below. */
export function axis(low: number, high: number) {
  const top = high + (high - low) * 0.03, bottom = low < 0 ? low - (high - low) * 0.03 : low;
  const raw = (top - bottom) / 5, unit = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n >= raw * 0.999)!;
  const min = Math.floor(bottom / step + 1e-9) * step, max = Math.ceil(top / step - 1e-9) * step, whole = (n: number) => Math.abs(n - Math.round(n)) < 1e-9;
  return {
    min, max, digits: whole(step) ? 0 : whole(step * 10) ? 1 : 2,
    ticks: Array.from({ length: Math.round((max - min) / step) + 1 }, (_, n) => { const value = min + n * step; return Math.abs(value) < step / 1e6 ? 0 : value; }),
  };
}
