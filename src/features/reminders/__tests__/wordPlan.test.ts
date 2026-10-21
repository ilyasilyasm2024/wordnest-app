import { seededRandom } from '@/lib/random';

import {
  DEFAULT_WORD_NOTIFICATIONS,
  isValidWordNotificationSettings,
  MAX_WORD_NOTIFICATIONS_ANDROID,
  parseWordNotificationSettings,
  wordsPerDay,
  MAX_WORD_NOTIFICATIONS,
  planWordNotifications,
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
  it('shows every word once before repeating any', () => {
    const plan = planWordNotifications(local(16, 8), settings, words, seededRandom(1));
    const firstRound = plan
      .slice(0, 3)
      .map((item) => item.word.id)
      .sort();
    const secondRound = plan
      .slice(3, 6)
      .map((item) => item.word.id)
      .sort();
    expect(firstRound).toEqual(['a', 'b', 'c']);
    expect(secondRound).toEqual(['a', 'b', 'c']);
  });

  it('is repeatable for the same seed (no reshuffle when re-planned the same day)', () => {
    const one = planWordNotifications(local(16, 8), settings, words, seededRandom(42));
    const two = planWordNotifications(local(16, 8), settings, words, seededRandom(42));
    expect(one).toEqual(two);
  });

  it('nothing when off or without words', () => {
    expect(
      planWordNotifications(local(16, 8), { ...settings, enabled: false }, words, Math.random),
    ).toEqual([]);
    expect(planWordNotifications(local(16, 8), settings, [], Math.random)).toEqual([]);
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
      seededRandom(1),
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
