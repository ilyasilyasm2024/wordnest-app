import { seededRandom } from '@/lib/random';

import {
  DEFAULT_WORD_NOTIFICATIONS,
  isValidWordNotificationSettings,
  MAX_WORD_NOTIFICATIONS_ANDROID,
  parseWordNotificationSettings,
  wordsPerDay,
  MAX_WORD_NOTIFICATIONS,
  planWordNotifications,
  advanceWordCursor,
  isValidWordCursor,
  wordSlotsAfter,
  type WordCursor,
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

describe('wordSlotsAfter', () => {
  it('every N hours inside the active hours, only after the given time, day after day', () => {
    const slots = wordSlotsAfter(local(16, 13, 30), settings, 8);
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

  it('as far ahead as the cap needs, even a week and more', () => {
    const slots = wordSlotsAfter(local(16, 0), settings, 40);
    expect(slots).toHaveLength(40);
    expect(slots[39]).toEqual(local(23, 21));
  });

  it('a one-hour window gives one notification a day', () => {
    expect(
      wordSlotsAfter(local(16, 0), { everyMinutes: 360, startHour: 20, endHour: 20 }, 2),
    ).toEqual([local(16, 20), local(17, 20)]);
  });
});

describe('the round of words (cursor)', () => {
  const every2 = { ...settings, everyMinutes: 2 as const };
  const thousand: NotificationWord[] = Array.from({ length: 1000 }, (_, i) => ({
    id: `w${i}`,
    term: `w${i}`,
    translation: `t${i}`,
    example: null,
  }));
  const ids = (plan: { word: NotificationWord }[]) => plan.map((item) => item.word.id);
  const start: WordCursor = { index: 0, after: local(16, 8).getTime() };

  it('a new cursor starts at the first word, now', () => {
    expect(advanceWordCursor(null, local(16, 8), every2, 400)).toEqual(start);
  });

  it('1000 words every 2 min: all of them once, in a row, before any comes back', () => {
    // Re-planned 400 at a time as the background refill would, over several days.
    let cursor = start;
    let now = local(16, 8);
    const shown: string[] = [];
    while (shown.length < 2000) {
      const plan = planWordNotifications(now, every2, thousand, seededRandom, cursor, 400);
      // The next refill comes after 150 notifications fired.
      now = plan[149].at;
      shown.push(...ids(plan.slice(0, 150)));
      cursor = advanceWordCursor(cursor, now, every2, 400);
    }
    expect(new Set(shown.slice(0, 1000)).size).toBe(1000);
    expect(new Set(shown.slice(1000, 2000)).size).toBe(1000);
    expect(shown.slice(0, 1000)).not.toEqual(shown.slice(1000, 2000));
  });

  it('10 words: the 10, then the 10 again', () => {
    const ten = thousand.slice(0, 10);
    const plan = planWordNotifications(local(16, 8), every2, ten, seededRandom, start, 30);
    expect(new Set(ids(plan.slice(0, 10))).size).toBe(10);
    expect(new Set(ids(plan.slice(10, 20))).size).toBe(10);
    expect(new Set(ids(plan.slice(20, 30))).size).toBe(10);
  });

  it('opening the app again continues with the next word, it never starts over', () => {
    const morning = planWordNotifications(local(16, 8), every2, thousand, seededRandom, start, 400);
    // Opened again at 9:11: six notifications fired (9:00, 9:02 … 9:10).
    const cursor = advanceWordCursor(start, local(16, 9, 11), every2, 400);
    expect(cursor).toEqual({ index: 6, after: local(16, 9, 10).getTime() });
    const later = planWordNotifications(
      local(16, 9, 11),
      every2,
      thousand,
      seededRandom,
      cursor,
      394,
    );
    expect(ids(later)).toEqual(ids(morning.slice(6)));
  });

  it('when the plan ran out (no refill for days), no word is skipped', () => {
    const plan = planWordNotifications(local(16, 8), every2, thousand, seededRandom, start, 400);
    // Opened again three days later: only the 400 planned ones were shown.
    const cursor = advanceWordCursor(start, local(19, 12), every2, 400);
    expect(cursor).toEqual({ index: 400, after: local(19, 12).getTime() });
    const next = planWordNotifications(local(19, 12), every2, thousand, seededRandom, cursor, 1);
    const round = planWordNotifications(local(16, 8), every2, thousand, seededRandom, start, 401);
    expect(next[0].word).toEqual(round[400].word);
    expect(plan).toHaveLength(400);
  });

  it('nothing fired yet: the cursor stays as it is (nothing to save)', () => {
    expect(advanceWordCursor(start, local(16, 8, 30), every2, 400)).toBe(start);
  });

  it('a paused cursor goes on from the same word, from now', () => {
    expect(advanceWordCursor({ index: 37, after: null }, local(20, 10), every2, 400)).toEqual({
      index: 37,
      after: local(20, 10).getTime(),
    });
  });

  it('validates stored cursors', () => {
    expect(isValidWordCursor({ index: 3, after: null })).toBe(true);
    expect(isValidWordCursor({ index: 3, after: 1 })).toBe(true);
    expect(isValidWordCursor({ index: -1, after: 1 })).toBe(false);
    expect(isValidWordCursor({ index: 1.5, after: 1 })).toBe(false);
    expect(isValidWordCursor(null)).toBe(false);
  });

  it('nothing when off or without words', () => {
    expect(
      planWordNotifications(
        local(16, 8),
        { ...settings, enabled: false },
        words,
        seededRandom,
        start,
      ),
    ).toEqual([]);
    expect(planWordNotifications(local(16, 8), settings, [], seededRandom, start)).toEqual([]);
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
    const slots = wordSlotsAfter(
      local(16, 9, 7),
      { everyMinutes: 5, startHour: 9, endHour: 10 },
      10,
    );
    expect(slots.slice(0, 3).map((d) => [d.getHours(), d.getMinutes()])).toEqual([
      [9, 10],
      [9, 15],
      [9, 20],
    ]);
  });

  it('per day count, and the phone caps', () => {
    expect(wordsPerDay({ everyMinutes: 2, startHour: 9, endHour: 21 })).toBe(361);
    expect(wordsPerDay({ everyMinutes: 180, startHour: 9, endHour: 21 })).toBe(5);
    const start = { index: 0, after: local(16, 8).getTime() };
    const every2 = { ...settings, everyMinutes: 2 as const };
    expect(
      planWordNotifications(
        local(16, 8),
        every2,
        words,
        seededRandom,
        start,
        MAX_WORD_NOTIFICATIONS_ANDROID,
      ),
    ).toHaveLength(MAX_WORD_NOTIFICATIONS_ANDROID);
    expect(planWordNotifications(local(16, 8), every2, words, seededRandom, start)).toHaveLength(
      MAX_WORD_NOTIFICATIONS,
    );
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
