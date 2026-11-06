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
  wordNotificationContent,
  wordSlots,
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

describe('wordSlots', () => {
  it('every N hours inside the active hours, only after now', () => {
    const slots = wordSlots(local(16, 13, 30), settings, 2);
    expect(slots.map((d) => [d.getDate(), d.getHours()])).toEqual([
      [16, 15],
      [16, 18],
      [16, 21],
      [17, 9],
      [17, 12],
      [17, 15],
      [17, 18],
      [17, 21],
    ]);
  });

  it('respects the cap (phones limit pending notifications)', () => {
    const slots = wordSlots(local(16, 0), { everyMinutes: 60, startHour: 0, endHour: 23 }, 7);
    expect(slots).toHaveLength(MAX_WORD_NOTIFICATIONS);
  });

  it('a one-hour window gives one notification a day', () => {
    expect(wordSlots(local(16, 0), { everyMinutes: 360, startHour: 20, endHour: 20 }, 1)).toEqual([
      local(16, 20),
    ]);
  });
});

describe('planWordNotifications', () => {
  const ids = (plan: { word: NotificationWord }[]) => plan.map((item) => item.word.id);

  it('shows every word once before repeating any (each round of slot numbers)', () => {
    const plan = planWordNotifications(local(16, 8), settings, words, seededRandom);
    const byRound = new Map<number, string[]>();
    for (const item of plan) {
      const round = Math.floor(slotNumber(item.at, settings) / words.length);
      byRound.set(round, [...(byRound.get(round) ?? []), item.word.id]);
    }
    for (const round of [...byRound.values()].slice(1, -1)) {
      expect([...round].sort()).toEqual(['a', 'b', 'c']);
    }
  });

  it('is repeatable (no reshuffle when re-planned)', () => {
    const one = planWordNotifications(local(16, 8), settings, words, seededRandom);
    const two = planWordNotifications(local(16, 8), settings, words, seededRandom);
    expect(one).toEqual(two);
  });

  it('keeps going when re-planned later: words already shown are not sent again first', () => {
    const every2 = { ...settings, everyMinutes: 2 as const };
    const many: NotificationWord[] = 'abcdefghij'.split('').map((id) => ({
      id,
      term: id,
      translation: id,
      example: null,
    }));
    const morning = planWordNotifications(local(16, 9), every2, many, seededRandom, 30);
    // The app is opened again at 9:11, after five notifications (9:02 … 9:10).
    const later = planWordNotifications(local(16, 9, 11), every2, many, seededRandom, 20);
    expect(later.map((item) => item.at)).toEqual(morning.slice(5, 25).map((item) => item.at));
    expect(ids(later)).toEqual(ids(morning.slice(5, 25)));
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
    const slots = wordSlots(local(16, 9, 7), { everyMinutes: 5, startHour: 9, endHour: 10 }, 1);
    expect(slots.slice(0, 3).map((d) => [d.getHours(), d.getMinutes()])).toEqual([
      [9, 10],
      [9, 15],
      [9, 20],
    ]);
    expect(slots[slots.length - 1]).toEqual(local(16, 10, 0));
  });

  it('per day count, and the Android cap for very short intervals', () => {
    expect(wordsPerDay({ everyMinutes: 2, startHour: 9, endHour: 21 })).toBe(361);
    expect(wordsPerDay({ everyMinutes: 180, startHour: 9, endHour: 21 })).toBe(5);
    const plan = planWordNotifications(
      local(16, 8),
      { ...settings, everyMinutes: 2 },
      words,
      seededRandom,
      MAX_WORD_NOTIFICATIONS_ANDROID,
    );
    expect(plan).toHaveLength(MAX_WORD_NOTIFICATIONS_ANDROID);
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
