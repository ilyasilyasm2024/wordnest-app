import type { ImportItem } from '@/features/import-export/csv';

import englishA1 from './data/en-a1.json';

type Localized = { en: string; fr: string; ar: string };

export type StarterCard = {
  term: string;
  ar: string;
  fr: string;
  de: string;
  tags: string[];
  /** Tells homonyms apart, e.g. "time" for "second". */
  notes?: string;
  /** Picture id: a key of STARTER_IMAGES (bundled WebP). */
  image?: string;
};

/** A ready-made deck shipped with the app (our own content). Terms are English. */
export type StarterDeck = {
  id: string;
  version: number;
  sourceLang: 'en';
  translations: StarterTarget[];
  /** CEFR level of the words. */
  level: 'A1';
  title: Localized;
  description: Localized;
  cards: StarterCard[];
};

/**
 * The official English A1 words, one deck per topic, with pictures. Generated from the WordNest
 * Studio dictionary by scripts/build-starter-decks.js.
 */
export const STARTER_DECKS: readonly StarterDeck[] = englishA1 as StarterDeck[];

export type StarterTarget = 'ar' | 'fr' | 'de';

export function localized(text: Localized, language: string): string {
  return language === 'fr' || language === 'ar' ? text[language] : text.en;
}

/** The starter deck's words as import items, translated into `target`. */
export function starterItems(deck: StarterDeck, target: StarterTarget): ImportItem[] {
  return deck.cards.map((card, index) => ({
    line: index + 1,
    input: {
      term: card.term,
      translation: card[target],
      ...(card.notes ? { notes: card.notes } : {}),
    },
    tags: card.tags,
  }));
}

/** "Name", or "Name (2)", "Name (3)"… when taken. */
export function uniqueDeckName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((n) => n.trim().toLocaleLowerCase()));
  if (!used.has(name.toLocaleLowerCase())) return name;
  let n = 2;
  while (used.has(`${name} (${n})`.toLocaleLowerCase())) n += 1;
  return `${name} (${n})`;
}
