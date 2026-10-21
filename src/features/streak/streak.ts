/**
 * Daily goal & streak (pure). Days are **local calendar days** of the device ("YYYY-MM-DD"),
 * stepped with calendar arithmetic so 23 h / 25 h DST days don't matter.
 *
 * Rule: a day counts for the streak when the daily goal (number of answers) was reached that
 * day, using the current goal. Today not being done yet doesn't break the streak until it ends.
 */

export type DayKey = string;

/** Minutes to add to local time to get UTC at `date` (like `Date#getTimezoneOffset`). */
export type TimeZoneOffset = (date: Date) => number;

const deviceOffset: TimeZoneOffset = (date) => date.getTimezoneOffset();

const pad = (n: number) => String(n).padStart(2, '0');

const utcKey = (date: Date): DayKey =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

/** The local calendar day of `date` (device time zone unless `offsetOf` says otherwise). */
export function localDayKey(date: Date, offsetOf: TimeZoneOffset = deviceOffset): DayKey {
  return utcKey(new Date(date.getTime() - offsetOf(date) * 60_000));
}

/** The calendar day `days` after `key` (negative: before). */
export function addDays(key: DayKey, days: number): DayKey {
  const [year, month, day] = key.split('-').map(Number);
  return utcKey(new Date(Date.UTC(year, month - 1, day + days)));
}

/** The calendar day before `key`. */
export function previousDay(key: DayKey): DayKey {
  return addDays(key, -1);
}

/** Number of answers per local day. */
export function countByLocalDay(
  times: readonly Date[],
  offsetOf: TimeZoneOffset = deviceOffset,
): Map<DayKey, number> {
  const counts = new Map<DayKey, number>();
  for (const time of times) {
    const key = localDayKey(time, offsetOf);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export type DailyProgress = {
  /** Answers given today. */
  today: number;
  goal: number;
  goalMet: boolean;
  /** Answers still needed today (0 once met). */
  remaining: number;
  /** Consecutive goal days ending today, or yesterday while today is not done yet. */
  currentStreak: number;
  longestStreak: number;
};

export function computeDailyProgress(
  counts: ReadonlyMap<DayKey, number>,
  goal: number,
  now: Date,
  offsetOf: TimeZoneOffset = deviceOffset,
): DailyProgress {
  const met = (key: DayKey) => (counts.get(key) ?? 0) >= goal;
  const todayKey = localDayKey(now, offsetOf);
  const today = counts.get(todayKey) ?? 0;

  let currentStreak = 0;
  for (
    let day = met(todayKey) ? todayKey : previousDay(todayKey);
    met(day);
    day = previousDay(day)
  ) {
    currentStreak += 1;
  }

  let longestStreak = 0;
  let run = 0;
  let last: DayKey | undefined;
  for (const day of [...counts.keys()].filter(met).sort()) {
    run = last !== undefined && previousDay(day) === last ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    last = day;
  }

  return {
    today,
    goal,
    goalMet: today >= goal,
    remaining: Math.max(0, goal - today),
    currentStreak,
    longestStreak,
  };
}
