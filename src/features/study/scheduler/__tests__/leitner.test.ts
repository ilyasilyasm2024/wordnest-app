import { fixedNow } from '@/test-utils';

import {
  DEFAULT_LEITNER_DAYS,
  effectiveLeitnerUnit,
  isValidLeitnerDays,
  leitnerIntervalsInDays,
  leitnerBox,
  previewLeitner,
  scheduleLeitner,
} from '../leitner';
import { newSchedulingState } from '../sm2';
import type { SchedulingState } from '../types';

const now = fixedNow();
const DAY = 86_400_000;
const days = [...DEFAULT_LEITNER_DAYS];
/** A word in `box` that is due now (or `dueInMs` from now). */
const inBox = (box: number, dueInMs = 0): SchedulingState => ({
  ...newSchedulingState(now),
  state: 'review',
  repetitions: box,
  intervalDays: days[box - 1],
  dueAt: new Date(now.getTime() + dueInMs),
});

describe('Leitner boxes', () => {
  it('a new word starts in box 0; reviewed words are in boxes 1–7', () => {
    expect(leitnerBox(newSchedulingState(now))).toBe(0);
    expect(leitnerBox(inBox(3))).toBe(3);
    expect(leitnerBox({ state: 'review', repetitions: 12 })).toBe(7); // long SM-2 streak
    expect(leitnerBox({ state: 'learning', repetitions: 0 })).toBe(1);
  });

  it('right answer: next box, waiting that box’s days', () => {
    const result = scheduleLeitner(inBox(2), 'good', now, days);
    expect(result.progress).toMatchObject({ state: 'review', repetitions: 3, intervalDays: 4 });
    expect(result.progress.dueAt).toEqual(new Date(now.getTime() + 4 * DAY));
    expect(scheduleLeitner(newSchedulingState(now), 'easy', now, days).progress.repetitions).toBe(
      1,
    );
  });

  it('wrong answer: previous box (never below box 1), counted as a lapse', () => {
    const result = scheduleLeitner(inBox(4), 'again', now, days);
    expect(result.progress).toMatchObject({ repetitions: 3, intervalDays: 4, lapses: 1 });
    expect(scheduleLeitner(inBox(1), 'again', now, days).progress.repetitions).toBe(1);
    expect(scheduleLeitner(newSchedulingState(now), 'again', now, days).progress.repetitions).toBe(
      1,
    );
  });

  it('box 7 is the top: a right answer keeps the word memorized there', () => {
    const result = scheduleLeitner(inBox(7), 'good', now, days);
    expect(result.progress).toMatchObject({ repetitions: 7, intervalDays: 60 });
  });

  it('uses the user’s own intervals', () => {
    const custom = [1, 3, 5, 10, 20, 40, 90];
    expect(scheduleLeitner(inBox(1), 'good', now, custom).progress.intervalDays).toBe(3);
  });

  it('previews only the two answers (wrong / right)', () => {
    expect(previewLeitner(inBox(2), now, days)).toEqual({ again: 1 * DAY, good: 4 * DAY });
  });

  it('validates the 7 intervals', () => {
    expect(isValidLeitnerDays(days)).toBe(true);
    expect(isValidLeitnerDays([1, 2, 3])).toBe(false);
    expect(isValidLeitnerDays([1, 2, 2, 4, 5, 6, 7])).toBe(false);
    expect(isValidLeitnerDays([0, 2, 3, 4, 5, 6, 7])).toBe(false);
    expect(isValidLeitnerDays([1, 2, 3, 4, 5, 6, 400])).toBe(false);
  });

  it('converts minutes / hours into fractions of a day', () => {
    expect(leitnerIntervalsInDays([1, 2], 'days')).toEqual([1, 2]);
    expect(leitnerIntervalsInDays([24, 48], 'hours')).toEqual([1, 2]);
    expect(leitnerIntervalsInDays([1440], 'minutes')).toEqual([1]);
    expect(leitnerIntervalsInDays([3])).toEqual([3]);
  });

  it('a right answer before the word is due keeps it in its box with the same review time', () => {
    const early = inBox(1, 30_000); // due in 30 s
    const result = scheduleLeitner(early, 'good', now, days);
    expect(result.progress.repetitions).toBe(1);
    expect(result.progress.dueAt).toEqual(early.dueAt);
    expect(result.delayMs).toBe(30_000);
    expect(result.progress.lastReviewedAt).toEqual(now);
  });

  it('a wrong answer before the word is due does not send it back again', () => {
    const early = inBox(2, DAY); // just sent back to box 2, due tomorrow
    const result = scheduleLeitner(early, 'again', now, days);
    expect(result.progress.repetitions).toBe(2);
    expect(result.progress.dueAt).toEqual(early.dueAt);
    expect(result.progress.lapses).toBe(0);
  });

  it('once due (or late), a right answer moves it up', () => {
    expect(scheduleLeitner(inBox(1, 0), 'good', now, days).progress.repetitions).toBe(2);
    expect(scheduleLeitner(inBox(1, -DAY), 'good', now, days).progress.repetitions).toBe(2);
  });
});

describe('effectiveLeitnerUnit', () => {
  it('keeps the saved unit only when test units are allowed', () => {
    expect(effectiveLeitnerUnit('hours', true)).toBe('hours');
    expect(effectiveLeitnerUnit(undefined, true)).toBe('days');
    expect(effectiveLeitnerUnit('minutes', false)).toBe('days');
    expect(effectiveLeitnerUnit('hours', false)).toBe('days');
  });
});
