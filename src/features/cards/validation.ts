import { emptyToNull } from '@/lib/text';

export const CARD_TEXT_MAX_LENGTH = 200;
export const CARD_LONG_TEXT_MAX_LENGTH = 1000;

export type CardInput = {
  term: string;
  translation: string;
  /** Pronunciation guide, e.g. /ˈæp.əl/. */
  transcription?: string | null;
  example?: string | null;
  exampleTranslation?: string | null;
  notes?: string | null;
  /** File URI of the card picture in the app's document directory. */
  imageUri?: string | null;
};

type FieldError = 'required' | 'tooLong';

export type CardInputErrors = {
  term?: FieldError;
  translation?: FieldError;
  transcription?: 'tooLong';
  example?: 'tooLong';
  exampleTranslation?: 'tooLong';
  notes?: 'tooLong';
};

function requiredText(value: string): FieldError | undefined {
  const text = value.trim();
  if (text.length === 0) return 'required';
  if (text.length > CARD_TEXT_MAX_LENGTH) return 'tooLong';
  return undefined;
}

function optionalText(value: string | null | undefined, max: number): 'tooLong' | undefined {
  return (value?.trim().length ?? 0) > max ? 'tooLong' : undefined;
}

/** Pure validation for the card form. Returns an empty object when valid. */
export function validateCardInput(input: CardInput): CardInputErrors {
  const errors: CardInputErrors = {
    term: requiredText(input.term),
    translation: requiredText(input.translation),
    transcription: optionalText(input.transcription, CARD_TEXT_MAX_LENGTH),
    example: optionalText(input.example, CARD_LONG_TEXT_MAX_LENGTH),
    exampleTranslation: optionalText(input.exampleTranslation, CARD_LONG_TEXT_MAX_LENGTH),
    notes: optionalText(input.notes, CARD_LONG_TEXT_MAX_LENGTH),
  };
  return Object.fromEntries(
    Object.entries(errors).filter(([, value]) => value !== undefined),
  ) as CardInputErrors;
}

export function isValidCard(errors: CardInputErrors): boolean {
  return Object.keys(errors).length === 0;
}

export function normalizeCardInput(input: CardInput): Required<CardInput> {
  return {
    term: input.term.trim(),
    translation: input.translation.trim(),
    transcription: emptyToNull(input.transcription),
    example: emptyToNull(input.example),
    exampleTranslation: emptyToNull(input.exampleTranslation),
    notes: emptyToNull(input.notes),
    imageUri: emptyToNull(input.imageUri),
  };
}
