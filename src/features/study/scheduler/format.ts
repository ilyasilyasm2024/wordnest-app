export type IntervalUnit = 'minute' | 'hour' | 'day' | 'month' | 'year';
export type FormattedInterval = { value: number; unit: IntervalUnit };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

/** One decimal for values under 10 (1.5 months), whole numbers above. */
const round = (value: number) => (value < 10 ? Math.round(value * 10) / 10 : Math.round(value));

/** Splits a delay into a short value + unit for labels like "10m", "4d", "1.5mo" (i18n renders it). */
export function formatInterval(delayMs: number): FormattedInterval {
  const ms = Math.max(0, delayMs);
  if (ms < HOUR) return { value: Math.max(1, Math.round(ms / MINUTE)), unit: 'minute' };
  if (ms < DAY) return { value: round(ms / HOUR), unit: 'hour' };
  if (ms < MONTH) return { value: Math.round(ms / DAY), unit: 'day' };
  if (ms < YEAR) return { value: round(ms / MONTH), unit: 'month' };
  return { value: round(ms / YEAR), unit: 'year' };
}
