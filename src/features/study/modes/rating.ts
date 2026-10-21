import type { Rating, StudyMode } from '@/db/schema';

/** Response-time thresholds (ms) per mode: faster than `fast` → easy, slower than `slow` → hard. */
export const RATING_THRESHOLDS: Record<
  Exclude<StudyMode, 'flashcard'>,
  { fast: number; slow: number }
> = {
  choice: { fast: 3_000, slow: 15_000 },
  write: { fast: 6_000, slow: 25_000 },
  listen: { fast: 6_000, slow: 25_000 },
  match: { fast: 4_000, slow: 20_000 },
};

/**
 * Highest rating a mode can give. Recognizing the answer among options is easier than recalling
 * it, so multiple choice never rates Easy (a new word would otherwise jump 4 days ahead).
 */
export const RATING_CEILING: Partial<Record<StudyMode, Rating>> = { choice: 'good' };

export type AnswerResult = {
  mode: Exclude<StudyMode, 'flashcard'>;
  correct: boolean;
  /** Accepted with a small typo (write/listen). */
  almost?: boolean;
  /** A hint was used (revealed letters, replay at slow speed…). */
  usedHint?: boolean;
  timeMs: number;
};

/**
 * Turns an objective answer into a scheduler rating, so every mode shares the same scheduler:
 * wrong → again; correct but with a hint, a typo or slowly → hard; correct and fast → easy;
 * otherwise good.
 */
export function toRating({ mode, correct, almost, usedHint, timeMs }: AnswerResult): Rating {
  if (!correct) return 'again';
  if (almost || usedHint) return 'hard';
  const { fast, slow } = RATING_THRESHOLDS[mode];
  if (timeMs > slow) return 'hard';
  if (timeMs < fast) return RATING_CEILING[mode] === 'good' ? 'good' : 'easy';
  return 'good';
}
