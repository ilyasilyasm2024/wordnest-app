import { shuffle, type Rng } from '@/lib/random';
import { normalizeForCompare } from '@/lib/text';

export const CHOICE_OPTION_COUNT = 4;

/** A card reduced to the text that would be its answer in the current direction. */
export type Answerable = { id: string; text: string };

/** Rough length bucket, so distractors look like plausible answers (short vs. long phrases). */
function lengthClass(text: string): number {
  const length = text.trim().length;
  if (length <= 4) return 0;
  if (length <= 8) return 1;
  if (length <= 16) return 2;
  return 3;
}

/**
 * Picks up to `count` wrong answers for `card` from `pool`: never the right answer (or one
 * equal to it once normalized), no duplicates, preferring the same length class. Deterministic
 * for a given rng.
 */
export function pickDistractors<T extends Answerable>(
  card: Answerable,
  pool: readonly T[],
  rng: Rng,
  count = CHOICE_OPTION_COUNT - 1,
): T[] {
  const correct = normalizeForCompare(card.text);
  const targetClass = lengthClass(card.text);
  const seen = new Set<string>([correct]);
  const candidates = shuffle(pool, rng)
    .filter((other) => other.id !== card.id)
    .filter((other) => {
      const key = normalizeForCompare(other.text);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  // Stable sort keeps the shuffled order within each distance.
  return candidates
    .map((other, index) => ({
      other,
      index,
      distance: Math.abs(lengthClass(other.text) - targetClass),
    }))
    .sort((a, b) => a.distance - b.distance || a.index - b.index)
    .slice(0, count)
    .map(({ other }) => other);
}

export type ChoiceOption = { id: string; text: string; correct: boolean };

/** The correct answer plus distractors, in random order. */
export function buildChoiceOptions(
  card: Answerable,
  pool: readonly Answerable[],
  rng: Rng,
): ChoiceOption[] {
  const options: ChoiceOption[] = [
    { id: card.id, text: card.text, correct: true },
    ...pickDistractors(card, pool, rng).map((other) => ({
      id: other.id,
      text: other.text,
      correct: false,
    })),
  ];
  return shuffle(options, rng);
}
