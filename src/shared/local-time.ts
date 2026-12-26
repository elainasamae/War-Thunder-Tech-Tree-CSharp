import { siteLanguage, siteLanguageTag } from './site-language';

type Timestamp = string | number | Date | null | undefined;

// Absolute timestamps stay unchanged; only the visitor's display timezone is applied.
export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function format(value: Timestamp, options: Intl.DateTimeFormatOptions, fallback: string): string {
  if (value === null || value === undefined || value === '') return fallback;
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(siteLanguage === 'en' ? 'en-GB' : siteLanguageTag, { ...options, timeZone: deviceTimeZone() }).format(date);
}

const dateOptions: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
};
const timeOptions: Intl.DateTimeFormatOptions = {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
};
export const formatLocalDate = (value: Timestamp, fallback = '未提供日期') =>
  format(value, dateOptions, fallback);
export const formatLocalTime = (value: Timestamp, fallback = '时间未提供') =>
  format(value, timeOptions, fallback);
export const formatLocalDateTime = (value: Timestamp, fallback = '时间未提供') =>
  format(value, { ...dateOptions, ...timeOptions }, fallback);

/** HTML date values must survive a calendar round trip (February 30 otherwise rolls into March). */
export function validDay(day: string | null): string {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith('0000')) return '';
  const date = new Date(day + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? day : '';
}

// MySQL account dates are stored in UTC but can arrive without their suffix.
export function accountTimestamp(value: string): string {
  return /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value)
    ? value.replace(' ', 'T') + 'Z'
    : value;
}
