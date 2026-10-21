/** Scheduler parameters (SM-2 with Anki-style learning steps). Tune here, nowhere else. */
export const SCHEDULER_CONFIG = {
  /** Delays (minutes) of the learning steps for new cards. */
  learningStepsMinutes: [1, 10],
  /** Delays (minutes) of the relearning steps after a lapse. */
  relearningStepsMinutes: [10],
  /** Interval (days) when a card graduates from learning with "Good". */
  graduatingIntervalDays: 1,
  /** Interval (days) when a card graduates with "Easy" (also "Easy" on a new card). */
  easyIntervalDays: 4,
  /** Interval (days) after relearning a lapsed card. */
  lapseIntervalDays: 1,
  startingEase: 2.5,
  minimumEase: 1.3,
  easeDelta: { again: -0.2, hard: -0.15, good: 0, easy: 0.15 },
  hardIntervalMultiplier: 1.2,
  easyBonus: 1.3,
  maximumIntervalDays: 36500,
  /** Random spread applied to review intervals longer than `fuzzMinDays`, to avoid pile-ups. */
  fuzzFactor: 0.05,
  fuzzMinDays: 2,
  /** Interval (days) from which a card counts as "mastered". */
  masteredIntervalDays: 21,
} as const;
