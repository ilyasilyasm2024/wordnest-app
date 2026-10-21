/**
 * Leitner boxes (pure): a word climbs 7 boxes. Each box has its own review interval in days
 * (set by the user). A right answer moves the word to the next box, a wrong one back to the
 * previous box. A word that passes box 7 is memorized (it stays in box 7 for occasional reviews).
 *
 * The box is kept in `repetitions` (1–7; 0 while new), so switching methods keeps the progress:
 * SM-2 → Leitner uses the success streak as the box, Leitner → SM-2 keeps the interval.
 */
import type { Rating, ScheduleResult, SchedulingState } from './types';

export const LEITNER_BOXES = 7;
export const DEFAULT_LEITNER_DAYS = [1, 2, 4, 7, 14, 30, 60] as const;
export const LEITNER_MAX_DAYS = 365;

/** Unit of the box intervals: days normally; minutes / hours to try the method quickly. */
export const LEITNER_UNITS = ['minutes', 'hours', 'days'] as const;
export type LeitnerUnit = (typeof LEITNER_UNITS)[number];
/** The unit really used: the saved one when test units are allowed, else always days. */
export function effectiveLeitnerUnit(
  unit: LeitnerUnit | undefined,
  testUnitsAllowed: boolean,
): LeitnerUnit {
  return testUnitsAllowed ? (unit ?? 'days') : 'days';
}
const UNIT_IN_DAYS: Record<LeitnerUnit, number> = { minutes: 1 / 1440, hours: 1 / 24, days: 1 };

/** The box intervals in days (fractions for minutes / hours), as the scheduler uses them. */
export function leitnerIntervalsInDays(
  values: readonly number[],
  unit: LeitnerUnit = 'days',
): number[] {
  return values.map((value) => value * UNIT_IN_DAYS[unit]);
}

const DAY_MS = 86_400_000;

/** Current box: 0 for a new word, else 1–7. */
export function leitnerBox(state: Pick<SchedulingState, 'state' | 'repetitions'>): number {
  if (state.state === 'new') return 0;
  return Math.min(LEITNER_BOXES, Math.max(1, state.repetitions));
}

/** 7 whole numbers of days, each larger than the one before, between 1 and 365. */
export function isValidLeitnerDays(days: unknown): days is number[] {
  return (
    Array.isArray(days) &&
    days.length === LEITNER_BOXES &&
    days.every(
      (d, i) =>
        Number.isInteger(d) && d >= 1 && d <= LEITNER_MAX_DAYS && (i === 0 || d > days[i - 1]),
    )
  );
}

/**
 * Again = wrong (previous box); Hard / Good / Easy = right (next box).
 * An answer given **before the word is due** doesn't move it, right or wrong: it stays in its box
 * with the same review time. A box is earned by remembering the word after the wait, and a word
 * already sent back a box isn't sent back again until that box's review time comes (e.g. when the
 * forgotten words are reviewed again at the end of a round).
 */
export function scheduleLeitner(
  current: SchedulingState,
  rating: Rating,
  now: Date,
  days: readonly number[],
): ScheduleResult {
  const box = leitnerBox(current);
  const right = rating !== 'again';
  const early = current.state !== 'new' && now.getTime() < current.dueAt.getTime();
  if (early) {
    return {
      progress: { ...current, lastReviewedAt: now },
      delayMs: current.dueAt.getTime() - now.getTime(),
      log: {
        rating,
        reviewedAt: now,
        prevIntervalDays: current.intervalDays,
        newIntervalDays: current.intervalDays,
      },
    };
  }
  const nextBox = right ? Math.min(LEITNER_BOXES, box + 1) : Math.max(1, box - 1);
  const intervalDays = days[nextBox - 1];
  const next: SchedulingState = {
    ...current,
    state: 'review',
    intervalDays,
    repetitions: nextBox,
    lapses: right ? current.lapses : current.lapses + 1,
    dueAt: new Date(now.getTime() + intervalDays * DAY_MS),
    lastReviewedAt: now,
  };
  return {
    progress: next,
    delayMs: intervalDays * DAY_MS,
    log: {
      rating,
      reviewedAt: now,
      prevIntervalDays: current.intervalDays,
      newIntervalDays: intervalDays,
    },
  };
}

/** Delays for the two Leitner answers (wrong / right), for the answer buttons. */
export function previewLeitner(
  current: SchedulingState,
  now: Date,
  days: readonly number[],
): Partial<Record<Rating, number>> {
  return {
    again: scheduleLeitner(current, 'again', now, days).delayMs,
    good: scheduleLeitner(current, 'good', now, days).delayMs,
  };
}
