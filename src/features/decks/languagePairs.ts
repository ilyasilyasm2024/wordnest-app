/** Language pairs of the user's decks, for the "filter by language" chips on the Decks tab. */

type WithLangs = { sourceLang: string; targetLang: string };

export type LanguagePair = { key: string; sourceLang: string; targetLang: string; count: number };

export const pairKey = (deck: WithLangs) => `${deck.sourceLang}>${deck.targetLang}`;

/** Distinct pairs (source → target), the pair with the most decks first, then in deck order. */
export function languagePairs(decks: readonly WithLangs[]): LanguagePair[] {
  const pairs = new Map<string, LanguagePair>();
  for (const deck of decks) {
    const key = pairKey(deck);
    const pair = pairs.get(key);
    if (pair) pair.count += 1;
    else
      pairs.set(key, { key, sourceLang: deck.sourceLang, targetLang: deck.targetLang, count: 1 });
  }
  return [...pairs.values()].sort((a, b) => b.count - a.count);
}

/** The decks of one pair; `null` (All) or a pair no deck has any more keeps every deck. */
export function filterByPair<T extends WithLangs>(decks: readonly T[], key: string | null): T[] {
  if (key === null || !decks.some((deck) => pairKey(deck) === key)) return [...decks];
  return decks.filter((deck) => pairKey(deck) === key);
}
