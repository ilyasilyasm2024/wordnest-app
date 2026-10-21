import type { Card, Direction } from '@/db/schema';

export type Sides = {
  prompt: string;
  answer: string;
  /** Language codes of each side (deck source = term side, deck target = translation side). */
  promptLang: string;
  answerLang: string;
  /** Whether the answer is the term (the word being learned). */
  answerIsTerm: boolean;
};

/**
 * What to show and what to recall. Recognition modes (flashcards, multiple choice) go
 * term → translation in the forward direction; production modes (writing) go translation → term,
 * since typing the word being learned is the point. `reverse` flips either.
 */
export function cardSides(
  card: Pick<Card, 'term' | 'translation'>,
  direction: Direction,
  langs: { sourceLang: string; targetLang: string },
  kind: 'recognition' | 'production' = 'recognition',
): Sides {
  const termFirst = (direction === 'forward') === (kind === 'recognition');
  return termFirst
    ? {
        prompt: card.term,
        answer: card.translation,
        promptLang: langs.sourceLang,
        answerLang: langs.targetLang,
        answerIsTerm: false,
      }
    : {
        prompt: card.translation,
        answer: card.term,
        promptLang: langs.targetLang,
        answerLang: langs.sourceLang,
        answerIsTerm: true,
      };
}
