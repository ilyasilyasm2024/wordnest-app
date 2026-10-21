import type { Rating } from '@/db/schema';

import type { SchedulingState } from './scheduler';

/** 0 = no badge, 1 = Medium, 2 = Difficult, 3 = Very difficult. */
export type DifficultyLevel = 0 | 1 | 2 | 3;
export const DIFFICULTY_LEVELS = [1, 2, 3] as const;

export type DifficultyBadge = {
  /** Mistakes ("again" answers) needed to reach this badge. */
  mistakes: number;
  /** The card is never scheduled later than this many days while it has this badge. */
  maxDays: number;
};

export type DifficultySettings = {
  /** Medium, Difficult, Very difficult. */
  badges: readonly [DifficultyBadge, DifficultyBadge, DifficultyBadge];
  /** Correct answers in a row that drop a card one level. */
  exitStreak: number;
};

export const DEFAULT_DIFFICULTY_SETTINGS: DifficultySettings = {
  badges: [
    { mistakes: 2, maxDays: 7 },
    { mistakes: 4, maxDays: 3 },
    { mistakes: 7, maxDays: 1 },
  ],
  exitStreak: 3,
};

export const DIFFICULTY_LIMITS = { maxMistakes: 99, maxDays: 365, maxStreak: 20 } as const;

const isWhole = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

/** Settings are valid when every number is a whole number in range and thresholds increase. */
export function isValidDifficultySettings(value: unknown): value is DifficultySettings {
  if (!value || typeof value !== 'object') return false;
  const { badges, exitStreak } = value as Partial<DifficultySettings>;
  if (!Array.isArray(badges) || badges.length !== 3) return false;
  if (!isWhole(exitStreak, 1, DIFFICULTY_LIMITS.maxStreak)) return false;
  return badges.every(
    (badge, index) =>
      isWhole(badge?.mistakes, 1, DIFFICULTY_LIMITS.maxMistakes) &&
      isWhole(badge?.maxDays, 1, DIFFICULTY_LIMITS.maxDays) &&
      (index === 0 || badge.mistakes > badges[index - 1].mistakes),
  );
}

function levelForMistakes(mistakes: number, settings: DifficultySettings): DifficultyLevel {
  let level: DifficultyLevel = 0;
  settings.badges.forEach((badge, index) => {
    if (mistakes >= badge.mistakes) level = (index + 1) as DifficultyLevel;
  });
  return level;
}

/**
 * Difficulty of a card from its ratings, oldest first. Mistakes accumulate; reaching a badge's
 * threshold raises the level. `exitStreak` correct answers in a row drop one level, and the
 * mistake count restarts at that lower level's threshold (so climbing back needs new mistakes).
 */
export function difficultyLevel(
  ratings: readonly Rating[],
  settings: DifficultySettings,
): DifficultyLevel {
  let mistakes = 0;
  let streak = 0;
  let level: DifficultyLevel = 0;
  for (const rating of ratings) {
    if (rating === 'again') {
      mistakes += 1;
      streak = 0;
      level = Math.max(level, levelForMistakes(mistakes, settings)) as DifficultyLevel;
    } else {
      streak += 1;
      if (level > 0 && streak >= settings.exitStreak) {
        level = (level - 1) as DifficultyLevel;
        mistakes = level > 0 ? settings.badges[level - 1].mistakes : 0;
        streak = 0;
      }
    }
  }
  return level;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Applies the badge's review limit to a freshly scheduled state: a card with a badge is never due
 * later than `maxDays` after `reviewedAt`. Learning steps (due sooner) are left alone.
 */
export function capForDifficulty(
  next: SchedulingState,
  level: DifficultyLevel,
  settings: DifficultySettings,
  reviewedAt: Date,
): SchedulingState {
  if (level === 0) return next;
  const { maxDays } = settings.badges[level - 1];
  const latest = reviewedAt.getTime() + maxDays * DAY_MS;
  if (next.dueAt.getTime() <= latest) return next;
  return {
    ...next,
    dueAt: new Date(latest),
    intervalDays:
      next.state === 'review' ? Math.min(next.intervalDays, maxDays) : next.intervalDays,
  };
}
