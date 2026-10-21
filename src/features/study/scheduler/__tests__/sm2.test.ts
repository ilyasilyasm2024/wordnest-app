import { fixedNow, seededRng } from '@/test-utils';

import { SCHEDULER_CONFIG as C } from '../config';
import { newSchedulingState, previewIntervals, RATINGS, reviewIntervals, schedule } from '../sm2';
import type { Rating, SchedulingState } from '../types';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const now = fixedNow();

const reviewCard = (
  intervalDays: number,
  easeFactor = 2.5,
  extra: Partial<SchedulingState> = {},
) => ({
  ...newSchedulingState(now),
  state: 'review' as const,
  intervalDays,
  easeFactor,
  repetitions: 3,
  ...extra,
});

describe('new cards', () => {
  const card = newSchedulingState(now);

  it.each<[Rating, string, number, number]>([
    ['again', 'learning', 0, 1 * MIN],
    ['hard', 'learning', 0, 5.5 * MIN],
    ['good', 'learning', 1, 10 * MIN],
  ])('%s → %s step %i, due in %i ms', (rating, state, step, delay) => {
    const { progress, delayMs } = schedule(card, rating, now);
    expect(progress).toMatchObject({ state, repetitions: step, intervalDays: 0 });
    expect(delayMs).toBe(delay);
    expect(progress.dueAt.getTime()).toBe(now.getTime() + delay);
  });

  it('easy graduates directly to review with the easy interval', () => {
    const { progress, delayMs } = schedule(card, 'easy', now);
    expect(progress).toMatchObject({ state: 'review', intervalDays: 4, repetitions: 1 });
    expect(delayMs).toBe(4 * DAY);
  });

  it('never changes ease while learning', () => {
    for (const rating of RATINGS) {
      expect(schedule(card, rating, now).progress.easeFactor).toBe(C.startingEase);
    }
  });

  it('records the review time and a log entry', () => {
    const { progress, log } = schedule(card, 'good', now);
    expect(progress.lastReviewedAt).toEqual(now);
    expect(log).toEqual({
      rating: 'good',
      reviewedAt: now,
      prevIntervalDays: 0,
      newIntervalDays: 0,
    });
  });
});

describe('learning cards', () => {
  const lastStep = { ...newSchedulingState(now), state: 'learning' as const, repetitions: 1 };

  it('good on the last step graduates with the graduating interval (1 day)', () => {
    const { progress, delayMs } = schedule(lastStep, 'good', now);
    expect(progress).toMatchObject({ state: 'review', intervalDays: 1, repetitions: 1 });
    expect(delayMs).toBe(DAY);
  });

  it('again restarts at the first step', () => {
    const { progress, delayMs } = schedule(lastStep, 'again', now);
    expect(progress).toMatchObject({ state: 'learning', repetitions: 0 });
    expect(delayMs).toBe(MIN);
  });

  it('hard repeats the current step delay', () => {
    const { progress, delayMs } = schedule(lastStep, 'hard', now);
    expect(progress).toMatchObject({ state: 'learning', repetitions: 1 });
    expect(delayMs).toBe(10 * MIN);
  });

  it('easy graduates with the easy interval', () => {
    expect(schedule(lastStep, 'easy', now).progress).toMatchObject({
      state: 'review',
      intervalDays: 4,
    });
  });
});

describe('review cards', () => {
  it('computes hard / good / easy from interval and ease', () => {
    // I=10, E=2.5 → hard max(11, 12)=12, good max(13, 25)=25, easy max(26, 32.5→33)=33
    expect(reviewIntervals(10, 2.5)).toEqual({ hard: 12, good: 25, easy: 33 });
  });

  it('keeps hard < good < easy even for tiny intervals and low ease', () => {
    for (const interval of [1, 2, 3, 5]) {
      for (const ease of [1.3, 1.5, 2.5]) {
        const { hard, good, easy } = reviewIntervals(interval, ease);
        expect(hard).toBeGreaterThan(interval);
        expect(good).toBeGreaterThan(hard);
        expect(easy).toBeGreaterThan(good);
      }
    }
  });

  it.each<[Rating, number]>([
    ['hard', 2.35],
    ['good', 2.5],
    ['easy', 2.65],
  ])('%s adjusts ease to %f and increments repetitions', (rating, ease) => {
    const { progress } = schedule(reviewCard(10), rating, now);
    expect(progress.easeFactor).toBeCloseTo(ease, 5);
    expect(progress.repetitions).toBe(4);
    expect(progress.state).toBe('review');
  });

  it('schedules the due date interval days ahead', () => {
    const { progress, delayMs, log } = schedule(reviewCard(10), 'good', now);
    expect(progress.intervalDays).toBe(25);
    expect(delayMs).toBe(25 * DAY);
    expect(log).toMatchObject({ prevIntervalDays: 10, newIntervalDays: 25 });
  });

  it('again is a lapse: relearning, ease −0.2, lapses +1, due in 10 minutes', () => {
    const { progress, delayMs, log } = schedule(reviewCard(30, 2.5, { lapses: 2 }), 'again', now);
    expect(progress).toMatchObject({
      state: 'relearning',
      intervalDays: 0,
      repetitions: 0,
      lapses: 3,
    });
    expect(progress.easeFactor).toBeCloseTo(2.3, 5);
    expect(delayMs).toBe(10 * MIN);
    expect(log).toMatchObject({ prevIntervalDays: 30, newIntervalDays: 0 });
  });

  it('never lets ease drop below the minimum', () => {
    let card: SchedulingState = reviewCard(5, 1.35);
    for (let i = 0; i < 5; i++) {
      card = schedule(card, 'again', now).progress;
      expect(card.easeFactor).toBeGreaterThanOrEqual(C.minimumEase);
      card = schedule(card, 'good', now).progress; // relearn
    }
    expect(card.easeFactor).toBe(C.minimumEase);
  });

  it('caps intervals at the maximum', () => {
    expect(schedule(reviewCard(30000, 2.5), 'easy', now).progress.intervalDays).toBe(
      C.maximumIntervalDays,
    );
  });

  it('grows intervals monotonically with repeated "good"', () => {
    let card: SchedulingState = reviewCard(1);
    let previous = 1;
    for (let i = 0; i < 12; i++) {
      card = schedule(card, 'good', now).progress;
      expect(card.intervalDays).toBeGreaterThan(previous);
      previous = card.intervalDays;
    }
  });
});

describe('relearning cards', () => {
  const lapsed = schedule(reviewCard(30), 'again', now).progress;

  it('good returns to review with the lapse interval', () => {
    const { progress, delayMs } = schedule(lapsed, 'good', now);
    expect(progress).toMatchObject({ state: 'review', intervalDays: 1, repetitions: 1, lapses: 1 });
    expect(delayMs).toBe(DAY);
  });

  it('easy returns to review one day later than good', () => {
    expect(schedule(lapsed, 'easy', now).progress.intervalDays).toBe(2);
  });

  it('again and hard stay in relearning', () => {
    expect(schedule(lapsed, 'again', now).progress.state).toBe('relearning');
    expect(schedule(lapsed, 'hard', now).progress.state).toBe('relearning');
    expect(schedule(lapsed, 'again', now).progress.lapses).toBe(1); // no double-counting
  });
});

describe('fuzz', () => {
  it('is off without an rng (deterministic)', () => {
    expect(schedule(reviewCard(10), 'good', now).progress.intervalDays).toBe(25);
  });

  it('stays within ±5% (at least ±1 day) and is reproducible with a seed', () => {
    const rngA = seededRng(42);
    const rngB = seededRng(42);
    for (let i = 0; i < 200; i++) {
      const a = schedule(reviewCard(100), 'good', now, rngA).progress.intervalDays;
      const b = schedule(reviewCard(100), 'good', now, rngB).progress.intervalDays;
      expect(a).toBe(b);
      expect(a).toBeGreaterThanOrEqual(250 - 13);
      expect(a).toBeLessThanOrEqual(250 + 13);
    }
  });

  it('actually spreads intervals', () => {
    const rng = seededRng(7);
    const values = new Set(
      Array.from(
        { length: 50 },
        () => schedule(reviewCard(100), 'good', now, rng).progress.intervalDays,
      ),
    );
    expect(values.size).toBeGreaterThan(5);
  });

  it('never applies to short intervals or learning steps', () => {
    const rng = seededRng(1);
    for (let i = 0; i < 20; i++) {
      expect(schedule(reviewCard(1), 'hard', now, rng).progress.intervalDays).toBe(2);
      expect(schedule(newSchedulingState(now), 'good', now, rng).delayMs).toBe(10 * MIN);
    }
  });
});

describe('previewIntervals', () => {
  it('matches what schedule() would do for each rating', () => {
    for (const card of [newSchedulingState(now), reviewCard(10), reviewCard(1, 1.3)]) {
      const preview = previewIntervals(card, now);
      for (const rating of RATINGS) {
        expect(preview[rating]).toBe(schedule(card, rating, now).delayMs);
      }
    }
  });

  it('gives the classic labels for a new card: 1m · 5.5m · 10m · 4d', () => {
    expect(previewIntervals(newSchedulingState(now), now)).toEqual({
      again: MIN,
      hard: 5.5 * MIN,
      good: 10 * MIN,
      easy: 4 * DAY,
    });
  });

  it('does not mutate the card', () => {
    const card = reviewCard(10);
    const copy = structuredClone(card);
    previewIntervals(card, now);
    schedule(card, 'again', now);
    expect(card).toEqual(copy);
  });
});

// Golden test: locks the algorithm. If this fails, the scheduling behaviour changed — make sure
// that was intended, then update the table and log it in docs/PROGRESS.md.
describe('golden review history', () => {
  it('produces the known sequence of states and intervals', () => {
    const history: Rating[] = [
      'good',
      'good',
      'good',
      'good',
      'good',
      'good',
      'again',
      'good',
      'hard',
      'easy',
    ];
    let card = newSchedulingState(now);
    const trace = history.map((rating) => {
      card = schedule(card, rating, now).progress;
      return [rating, card.state, card.intervalDays, card.easeFactor, card.lapses];
    });
    expect(trace).toEqual([
      ['good', 'learning', 0, 2.5, 0],
      ['good', 'review', 1, 2.5, 0],
      ['good', 'review', 3, 2.5, 0],
      ['good', 'review', 8, 2.5, 0],
      ['good', 'review', 20, 2.5, 0],
      ['good', 'review', 50, 2.5, 0],
      ['again', 'relearning', 0, 2.3, 1],
      ['good', 'review', 1, 2.3, 1],
      ['hard', 'review', 2, 2.15, 1],
      ['easy', 'review', 6, 2.3, 1], // I=2, E=2.15: max(good 4 + 1, round(2 × 2.15 × 1.3 = 5.59)) = 6
    ]);
  });
});
