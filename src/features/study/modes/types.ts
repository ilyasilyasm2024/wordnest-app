import type { Card, Direction, Rating } from '@/db/schema';

/** What every study mode receives. Modes report a scheduler rating (via `toRating` if needed). */
export type ModeProps = {
  card: Card;
  /** Which way this card is studied (see `cardSides`). */
  direction: Direction;
  /** Languages of the card's deck: source = term side, target = translation side. */
  sourceLang: string;
  targetLang: string;
  /** Every card in the study scope (e.g. distractors for multiple choice). */
  pool: readonly Card[];
  /** Delay each rating would schedule (for labels). */
  intervals: Partial<Record<Rating, number>>;
  /** Practice / friendly review: answers don't reschedule, so no "1m / 4d" labels. */
  hideIntervals?: boolean;
  onRate: (rating: Rating) => void;
};
