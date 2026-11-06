import { seededRandom } from '@/lib/random';

import {
  DEFAULT_WORD_NOTIFICATIONS,
  isValidWordNotificationSettings,
  MAX_WORD_NOTIFICATIONS_ANDROID,
  parseWordNotificationSettings,
  wordsPerDay,
  MAX_WORD_NOTIFICATIONS,
  planWordNotifications,
  slotNumber,
  dailyWordTimes,
  effectiveEveryMinutes,
  wordNotificationContent,
  type NotificationWord,
} from '../wordPlan';

const local = (d: number, h: number, m = 0) => new Date(2026, 9, d, h, m);
const settings = {
  ...DEFAULT_WORD_NOTIFICATIONS,
  enabled: true,
  everyMinutes: 180 as const,
  startHour: 9,
  endHour: 21,
};
const words: NotificationWord[] = ['a', 'b', 'c'].map((id) => ({
  id,
  term: id,
  translation: `${id}-t`,
  example: null,
}));

describe('dailyWordTimes', () => {
  it('every N hours inside the active hours', () => {
    expect(dailyWordTimes(settings)).toEqual([
      { hour: 9, minute: 0 },
      { hour: 12, minute: 0 },
      { hour: 15, minute: 0 },
      { hour: 18, minute: 0 },
      { hour: 21, minute: 0 },
    ]);
  });

  it('a one-hour window gives one notification a day', () => {
    expect(dailyWordTimes({ everyMinutes: 360, startHour: 20, endHour: 20 })).toEqual([
      { hour: 20, minute: 0 },
    ]);
  });
});

describe('planWordNotifications', () => {
  const ids = (plan: { word: NotificationWord }[]) => plan.map((item) => item.word.id);
  const every2 = { ...settings, everyMinutes: 2 as const };
  const ANDROID = MAX_WORD_NOTIFICATIONS_ANDROID;
  const many: NotificationWord[] = 'abcdefghij'.split('').map((id) => ({
    id,
    term: id,
    translation: id,
    example: null,
  }));

  it('one daily notification per time of the day, so they keep coming without opening the app', () => {
    const plan = planWordNotifications(local(16, 13, 30), settings, words, seededRandom);
    expect(plan.map(({ hour, minute }) => ({ hour, minute }))).toEqual(dailyWordTimes(settings));
  });

  it('shows every word once before repeating any (each round of slot numbers)', () => {
    const now = local(16, 9, 1);
    const plan = planWordNotifications(now, every2, many, seededRandom, ANDROID);
    const byRound = new Map<number, string[]>();
    // From 9:02 on, every time is still ahead today.
    for (const item of plan.slice(1)) {
      const at = local(16, item.hour, item.minute);
      const round = Math.floor(slotNumber(at, every2) / many.length);
      byRound.set(round, [...(byRound.get(round) ?? []), item.word.id]);
    }
    const full = [...byRound.values()].filter((round) => round.length === many.length);
    expect(full.length).toBeGreaterThan(30);
    for (const round of full) expect(new Set(round).size).toBe(many.length);
  });

  it('is repeatable (no reshuffle when re-planned)', () => {
    const one = planWordNotifications(local(16, 8), settings, words, seededRandom);
    const two = planWordNotifications(local(16, 8), settings, words, seededRandom);
    expect(one).toEqual(two);
  });

  it('keeps going when re-planned later: words already shown are not sent again first', () => {
    const morning = planWordNotifications(local(16, 9), every2, many, seededRandom, ANDROID);
    // The app is opened again at 9:11, after five notifications (9:02 … 9:10).
    const later = planWordNotifications(local(16, 9, 11), every2, many, seededRandom, ANDROID);
    expect(ids(later.slice(6))).toEqual(ids(morning.slice(6)));
    // 9:02 … 9:10 were shown today: they now carry tomorrow's words (after today's last one).
    expect(ids(later.slice(1, 6))).not.toEqual(ids(morning.slice(1, 6)));
  });

  it('numbers slots in one count across days', () => {
    expect(slotNumber(local(16, 9), settings)).toBe(slotNumber(local(15, 21), settings) + 1);
    expect(slotNumber(local(16, 12), settings)).toBe(slotNumber(local(16, 9), settings) + 1);
  });

  it('nothing when off or without words', () => {
    expect(
      planWordNotifications(local(16, 8), { ...settings, enabled: false }, words, seededRandom),
    ).toEqual([]);
    expect(planWordNotifications(local(16, 8), settings, [], seededRandom)).toEqual([]);
  });
});

describe('content and settings', () => {
  it('word as title, translation and example as body', () => {
    expect(
      wordNotificationContent({
        id: '1',
        term: 'apple',
        translation: 'pomme',
        example: 'An apple.',
      }),
    ).toEqual({
      title: '💡 apple',
      body: 'pomme — An apple.',
    });
    expect(wordNotificationContent(words[0]).body).toBe('a-t');
  });

  it('validates stored settings', () => {
    expect(isValidWordNotificationSettings(DEFAULT_WORD_NOTIFICATIONS)).toBe(true);
    expect(isValidWordNotificationSettings({ ...settings, everyMinutes: 3 })).toBe(false);
    expect(isValidWordNotificationSettings({ ...settings, startHour: 22, endHour: 8 })).toBe(false);
    expect(isValidWordNotificationSettings({ ...settings, deckIds: [1] })).toBe(false);
  });
});

describe('short intervals (minutes)', () => {
  it('every 5 minutes inside the window', () => {
    const times = dailyWordTimes({ everyMinutes: 5, startHour: 9, endHour: 10 });
    expect(times.slice(0, 3)).toEqual([
      { hour: 9, minute: 0 },
      { hour: 9, minute: 5 },
      { hour: 9, minute: 10 },
    ]);
    expect(times[times.length - 1]).toEqual({ hour: 10, minute: 0 });
  });

  it('per day count, and the phone caps for very short intervals', () => {
    expect(wordsPerDay({ everyMinutes: 2, startHour: 9, endHour: 21 })).toBe(361);
    expect(wordsPerDay({ everyMinutes: 180, startHour: 9, endHour: 21 })).toBe(5);
    const every2 = { ...settings, everyMinutes: 2 as const };
    // Android: the whole day of "every 2 min" fits.
    expect(
      planWordNotifications(
        local(16, 8),
        every2,
        words,
        seededRandom,
        MAX_WORD_NOTIFICATIONS_ANDROID,
      ),
    ).toHaveLength(361);
    // All day long it does not: the interval is stretched to 4 min (346 a day).
    const allDay = { ...every2, startHour: 0, endHour: 23 };
    expect(effectiveEveryMinutes(allDay, MAX_WORD_NOTIFICATIONS_ANDROID)).toBe(4);
    expect(
      planWordNotifications(
        local(16, 8),
        allDay,
        words,
        seededRandom,
        MAX_WORD_NOTIFICATIONS_ANDROID,
      ),
    ).toHaveLength(346);
    // iOS keeps fewer: every 20 min.
    expect(effectiveEveryMinutes(every2, MAX_WORD_NOTIFICATIONS)).toBe(20);
    expect(effectiveEveryMinutes(settings, MAX_WORD_NOTIFICATIONS)).toBe(180);
  });

  it('reads settings saved by the previous version (hours)', () => {
    expect(
      parseWordNotificationSettings({
        ...DEFAULT_WORD_NOTIFICATIONS,
        everyMinutes: undefined,
        everyHours: 2,
      }),
    ).toMatchObject({ everyMinutes: 120 });
    expect(
      parseWordNotificationSettings({ ...DEFAULT_WORD_NOTIFICATIONS, everyMinutes: 7 }),
    ).toMatchObject({
      everyMinutes: 7,
    });
  });
});
