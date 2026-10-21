import type { StudyDirection } from '@/db/schema';

export const DECK_NAME_MAX_LENGTH = 60;

export type DeckInput = {
  name: string;
  sourceLang: string;
  targetLang: string;
  /** Index into the theme's `deckColors`, stored as text. */
  color?: string | null;
  description?: string | null;
  /** Defaults to 'forward' when omitted. */
  studyDirection?: StudyDirection;
};

export type DeckInputErrors = {
  name?: 'required' | 'tooLong';
  targetLang?: 'sameAsSource';
};

/** Pure validation for the deck form. Returns an empty object when valid. */
export function validateDeckInput(input: DeckInput): DeckInputErrors {
  const errors: DeckInputErrors = {};
  const name = input.name.trim();
  if (name.length === 0) errors.name = 'required';
  else if (name.length > DECK_NAME_MAX_LENGTH) errors.name = 'tooLong';
  if (input.sourceLang === input.targetLang) errors.targetLang = 'sameAsSource';
  return errors;
}

export function isValid(errors: DeckInputErrors): boolean {
  return Object.keys(errors).length === 0;
}

/** Trims text fields and turns empty optional text into null. */
export function normalizeDeckInput(input: DeckInput): DeckInput {
  const description = input.description?.trim();
  return {
    ...input,
    name: input.name.trim(),
    description: description ? description : null,
  };
}
