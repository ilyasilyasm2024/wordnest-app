import {
  computeDailyProgress,
  countByLocalDay,
  localDayKey,
  previousDay,
  type DayKey,
  type TimeZoneOffset,
} from '../streak';

/** Answers per day, e.g. { '2026-05-10': 20 }. */
const days = (entries: Record<DayKey, number>) => new Map(Object.entries(entries));
const noon = (key: DayKey) => new Date(`${key}T12:00:00Z`); // noon is the same day in any TZ ±11 h

it('defaults to the device time zone', () => {
  const date = new Date('2026-05-10T23:30:00Z');
  expect(localDayKey(date)).toBe(localDayKey(date, (d) => d.getTimezoneOffset()));
});

/** Time zones as offset functions (minutes to add to local time to get UTC). */
const UTC: TimeZoneOffset = () => 0;
const TOKYO: TimeZoneOffset = () => -9 * 60;
/** Europe/Paris in 2026: summer time (UTC+2) from 29 March 01:00Z to 25 October 01:00Z. */
const PARIS: TimeZoneOffset = (date) =>
  date >= new Date('2026-03-29T01:00:00Z') && date < new Date('2026-10-25T01:00:00Z') ? -120 : -60;

/** The instant of `time` (HH:MM) on `day`, Paris local time. */
function parisTime(day: DayKey, time: string): Date {
  const guess = new Date(`${day}T${time}:00Z`);
  return new Date(guess.getTime() + PARIS(guess) * 60_000);
}

describe('day keys', () => {
  it('uses the local calendar day', () => {
    expect(localDayKey(new Date('2026-05-10T22:30:00Z'), PARIS)).toBe('2026-05-11'); // 00:30
    expect(localDayKey(new Date('2026-05-10T21:59:00Z'), PARIS)).toBe('2026-05-10');
    expect(localDayKey(new Date('2026-05-10T23:59:00Z'), UTC)).toBe('2026-05-10');
  });

  it.each([
    ['2026-05-10', '2026-05-09'],
    ['2026-03-01', '2026-02-28'],
    ['2024-03-01', '2024-02-29'],
    ['2026-01-01', '2025-12-31'],
    ['2026-03-30', '2026-03-29'],
  ])('the day before %s is %s', (day, before) => {
    expect(previousDay(day)).toBe(before);
  });

  it('counts answers per local day', () => {
    const counts = countByLocalDay(
      [
        new Date('2026-05-10T08:00:00Z'),
        new Date('2026-05-10T23:59:59Z'),
        new Date('2026-05-11T00:00:00Z'),
      ],
      UTC,
    );
    expect(Object.fromEntries(counts)).toEqual({ '2026-05-10': 2, '2026-05-11': 1 });
  });
});

describe('computeDailyProgress', () => {
  const now = noon('2026-05-10');

  it('reports today against the goal', () => {
    expect(computeDailyProgress(days({ '2026-05-10': 12 }), 20, now)).toMatchObject({
      today: 12,
      goal: 20,
      goalMet: false,
      remaining: 8,
    });
    expect(computeDailyProgress(days({ '2026-05-10': 25 }), 20, now)).toMatchObject({
      goalMet: true,
      remaining: 0,
    });
  });

  it('a new user has nothing', () => {
    expect(computeDailyProgress(new Map(), 20, now)).toEqual({
      today: 0,
      goal: 20,
      goalMet: false,
      remaining: 20,
      currentStreak: 0,
      longestStreak: 0,
    });
  });

  it('counts consecutive goal days ending today', () => {
    const counts = days({ '2026-05-08': 20, '2026-05-09': 30, '2026-05-10': 20 });
    expect(computeDailyProgress(counts, 20, now).currentStreak).toBe(3);
  });

  it("today not done yet doesn't break yesterday's streak", () => {
    const counts = days({ '2026-05-08': 20, '2026-05-09': 20, '2026-05-10': 3 });
    expect(computeDailyProgress(counts, 20, now).currentStreak).toBe(2);
  });

  it('a missed day breaks the streak', () => {
    const counts = days({ '2026-05-07': 20, '2026-05-08': 20, '2026-05-10': 20 });
    expect(computeDailyProgress(counts, 20, now).currentStreak).toBe(1);
    expect(computeDailyProgress(days({ '2026-05-08': 20 }), 20, now).currentStreak).toBe(0);
  });

  it('a day below the goal does not count', () => {
    const counts = days({ '2026-05-08': 20, '2026-05-09': 19, '2026-05-10': 20 });
    expect(computeDailyProgress(counts, 20, now).currentStreak).toBe(1);
  });

  it('keeps the longest streak ever, across months', () => {
    const counts = days({
      '2026-03-30': 20,
      '2026-03-31': 20,
      '2026-04-01': 20,
      '2026-04-02': 20,
      '2026-04-05': 20,
      '2026-05-09': 20,
      '2026-05-10': 20,
    });
    expect(computeDailyProgress(counts, 20, now)).toMatchObject({
      currentStreak: 2,
      longestStreak: 4,
    });
  });

  it.each([
    ['spring forward (23 h day)', ['2026-03-28', '2026-03-29', '2026-03-30']],
    ['fall back (25 h day)', ['2026-10-24', '2026-10-25', '2026-10-26']],
  ])('is not fooled by DST: %s', (_label, streakDays) => {
    // Answers at 00:30 and 23:30 Paris time on each day, around the clock change.
    const times = streakDays.flatMap((day) => [parisTime(day, '00:30'), parisTime(day, '23:30')]);
    const counts = countByLocalDay(times, PARIS);
    expect(Object.fromEntries(counts)).toEqual(
      Object.fromEntries(streakDays.map((day) => [day, 2])),
    );
    const today = parisTime(streakDays[2], '12:00');
    expect(computeDailyProgress(counts, 2, today, PARIS).currentStreak).toBe(3);
  });

  it('follows the current time zone after the user travels', () => {
    const answers = [new Date('2026-05-09T12:00:00Z'), new Date('2026-05-10T23:30:00Z')];
    const at = new Date('2026-05-11T03:00:00Z');
    expect([...countByLocalDay(answers, UTC).keys()]).toEqual(['2026-05-09', '2026-05-10']);
    // 23:30 UTC is already the next morning in Tokyo: the days are the ones the user lives now.
    const tokyo = countByLocalDay(answers, TOKYO);
    expect([...tokyo.keys()]).toEqual(['2026-05-09', '2026-05-11']);
    expect(computeDailyProgress(tokyo, 1, at, TOKYO)).toMatchObject({
      today: 1,
      currentStreak: 1,
    });
    expect(computeDailyProgress(countByLocalDay(answers, UTC), 1, at, UTC)).toMatchObject({
      today: 0,
      currentStreak: 2,
    });
  });
});
