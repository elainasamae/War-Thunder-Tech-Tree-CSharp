/**
 * The site's day: every day and month starts at 00:00 Central European Time (user, 2026-11-07:
 * "所有时间都以cet0:00为准"), with European summer time (CEST, UTC+2) like Berlin or Paris.
 * Budgets, daily counts, monthly statistics, date filters and timers all follow it.
 */
export const SITE_TIME_ZONE = 'Europe/Berlin';
const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: SITE_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
function fields(ms: number) {
  const value = (type: string) => Number(parts.formatToParts(ms).find((p) => p.type === type)!.value);
  return { year: value('year'), month: value('month'), day: value('day'), hour: value('hour'), minute: value('minute') };
}
const pad = (n: number) => String(n).padStart(2, '0');
/** The CET date of a moment, 'YYYY-MM-DD'. */
export function cetDay(ms: number | Date = Date.now()) {
  const f = fields(typeof ms === 'number' ? ms : ms.getTime());
  return `${f.year}-${pad(f.month)}-${pad(f.day)}`;
}
/** The moment (ms) a CET day 'YYYY-MM-DD' starts: 00:00 there. */
export function cetDayStart(day: string) {
  const [year, month, date] = day.split('-').map(Number);
  const wanted = Date.UTC(year, month - 1, date);
  let at = wanted - 3600000;
  // Correct the guess by the offset the zone really has then (twice covers a summer-time change).
  for (let i = 0; i < 2; i++) {
    const f = fields(at);
    at -= Date.UTC(f.year, f.month - 1, f.day, f.hour, f.minute) - wanted;
  }
  return at;
}
/** The CET date `days` days before the given one. */
export function cetDaysBefore(day: string, days: number) {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date - days)).toISOString().slice(0, 10);
}
