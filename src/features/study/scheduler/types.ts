// Type-only imports keep this module pure: no runtime dependency on the database layer.
import type { ProgressState, Rating } from '@/db/schema';

export type { ProgressState, Rating };

/** The scheduling fields of a `card_progress` row. */
export type SchedulingState = {
  state: ProgressState;
  easeFactor: number;
  /** Review interval in days (0 while in learning/relearning). */
  intervalDays: number;
  /**
   * In `review`: number of successful reviews in a row.
   * In `learning`/`relearning`: index of the current learning step.
   */
  repetitions: number;
  lapses: number;
  dueAt: Date;
  lastReviewedAt: Date | null;
};

export type ScheduleResult = {
  progress: SchedulingState;
  /** Delay until the next review, in milliseconds. */
  delayMs: number;
  /** What to store in `review_logs` (mode and duration are added by the session). */
  log: { rating: Rating; reviewedAt: Date; prevIntervalDays: number; newIntervalDays: number };
};

/** Random number generator in [0, 1). */
export type Rng = () => number;
