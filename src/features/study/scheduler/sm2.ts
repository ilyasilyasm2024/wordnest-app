import { SCHEDULER_CONFIG as C } from './config';
import type { Rating, Rng, ScheduleResult, SchedulingState } from './types';

export const RATINGS: readonly Rating[] = ['again', 'hard', 'good', 'easy'];

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** A fresh, never-reviewed scheduling state, due at `now`. */
export function newSchedulingState(now: Date): SchedulingState {
  return {
    state: 'new',
    easeFactor: C.startingEase,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: now,
    lastReviewedAt: null,
  };
}

const clampEase = (ease: number) => Math.max(C.minimumEase, Math.round(ease * 100) / 100);
const clampInterval = (days: number) => Math.min(C.maximumIntervalDays, Math.max(1, days));

/** Delay of the "hard" answer on a learning step: average of steps 1–2 on the first step, else repeat. */
function hardStepMinutes(steps: readonly number[], step: number): number {
  if (step === 0 && steps.length > 1) return (steps[0] + steps[1]) / 2;
  return steps[Math.min(step, steps.length - 1)];
}

type Outcome =
  | { kind: 'step'; state: 'learning' | 'relearning'; step: number; minutes: number }
  | { kind: 'review'; intervalDays: number };

/** Answer on a card in (re)learning (or new, treated as learning step 0). */
function learningOutcome(state: 'learning' | 'relearning', step: number, rating: Rating): Outcome {
  const steps = state === 'learning' ? C.learningStepsMinutes : C.relearningStepsMinutes;
  const graduate = state === 'learning' ? C.graduatingIntervalDays : C.lapseIntervalDays;
  const easy = state === 'learning' ? C.easyIntervalDays : C.lapseIntervalDays + 1;
  switch (rating) {
    case 'again':
      return { kind: 'step', state, step: 0, minutes: steps[0] };
    case 'hard':
      return { kind: 'step', state, step, minutes: hardStepMinutes(steps, step) };
    case 'good':
      return step + 1 < steps.length
        ? { kind: 'step', state, step: step + 1, minutes: steps[step + 1] }
        : { kind: 'review', intervalDays: graduate };
    case 'easy':
      return { kind: 'review', intervalDays: easy };
  }
}

/** Next review intervals (days, unfuzzed) for a card in review, keeping hard < good < easy. */
export function reviewIntervals(intervalDays: number, easeFactor: number) {
  const hard = clampInterval(
    Math.max(intervalDays + 1, Math.round(intervalDays * C.hardIntervalMultiplier)),
  );
  const good = clampInterval(Math.max(hard + 1, Math.round(intervalDays * easeFactor)));
  const easy = clampInterval(
    Math.max(good + 1, Math.round(intervalDays * easeFactor * C.easyBonus)),
  );
  return { hard, good, easy };
}

function fuzz(days: number, rng: Rng | undefined): number {
  if (!rng || days <= C.fuzzMinDays) return days;
  const spread = Math.max(1, Math.round(days * C.fuzzFactor));
  const offset = Math.round((rng() * 2 - 1) * spread);
  return clampInterval(days + offset);
}

/**
 * Applies an answer to a card's scheduling state. Pure and deterministic: `now` is injected and
 * fuzz only happens when an `rng` is passed (the app passes Math.random; previews pass none).
 */
export function schedule(
  current: SchedulingState,
  rating: Rating,
  now: Date,
  rng?: Rng,
): ScheduleResult {
  const prevIntervalDays = current.intervalDays;
  let next: SchedulingState;

  if (current.state === 'review') {
    if (rating === 'again') {
      const minutes = C.relearningStepsMinutes[0];
      next = {
        ...current,
        state: 'relearning',
        easeFactor: clampEase(current.easeFactor + C.easeDelta.again),
        intervalDays: 0,
        repetitions: 0,
        lapses: current.lapses + 1,
        dueAt: new Date(now.getTime() + minutes * MINUTE_MS),
      };
    } else {
      const intervals = reviewIntervals(current.intervalDays, current.easeFactor);
      const days = fuzz(intervals[rating], rng);
      next = {
        ...current,
        easeFactor: clampEase(current.easeFactor + C.easeDelta[rating]),
        intervalDays: days,
        repetitions: current.repetitions + 1,
        dueAt: new Date(now.getTime() + days * DAY_MS),
      };
    }
  } else {
    const state = current.state === 'relearning' ? 'relearning' : 'learning';
    const step = current.state === 'new' ? 0 : current.repetitions;
    const outcome = learningOutcome(state, step, rating);
    if (outcome.kind === 'step') {
      next = {
        ...current,
        state: outcome.state,
        intervalDays: 0,
        repetitions: outcome.step,
        dueAt: new Date(now.getTime() + outcome.minutes * MINUTE_MS),
      };
    } else {
      const days = clampInterval(outcome.intervalDays);
      next = {
        ...current,
        state: 'review',
        intervalDays: days,
        repetitions: 1,
        dueAt: new Date(now.getTime() + days * DAY_MS),
      };
    }
  }

  next.lastReviewedAt = now;
  return {
    progress: next,
    delayMs: next.dueAt.getTime() - now.getTime(),
    log: { rating, reviewedAt: now, prevIntervalDays, newIntervalDays: next.intervalDays },
  };
}

/** Delay (ms) each answer would schedule — for the rating button labels. Never fuzzed. */
export function previewIntervals(current: SchedulingState, now: Date): Record<Rating, number> {
  return Object.fromEntries(
    RATINGS.map((rating) => [rating, schedule(current, rating, now).delayMs]),
  ) as Record<Rating, number>;
}
