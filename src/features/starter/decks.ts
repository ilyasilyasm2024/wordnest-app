import type { ImportItem } from '@/features/import-export/csv';
import { normalizeForCompare } from '@/lib/text';

import englishA1 from './data/en-a1.json';

type Localized = { en: string; fr: string; de: string; ar: string };

/** Languages a starter deck can be learnt in or translated into (every card has all four). */
export const STARTER_LANGUAGES = ['en', 'fr', 'de', 'ar'] as const;
export type StarterLanguage = (typeof STARTER_LANGUAGES)[number];

export type StarterCard = {
  /** The English word. */
  term: string;
  ar: string;
  fr: string;
  de: string;
  tags: string[];
  /** Tells English homonyms apart, e.g. "time" for "second". */
  notes?: string;
  /** Picture id: a key of STARTER_IMAGES (bundled WebP). */
  image?: string;
};

/** A ready-made deck shipped with the app (our own content): the words of one topic. */
export type StarterDeck = {
  id: string;
  version: number;
  /** CEFR level of the English word list the deck comes from. */
  level: 'A1';
  /** Topic name in each app language. */
  topic: Localized;
  cards: StarterCard[];
};

/**
 * The official English A1 words, one deck per topic, with pictures, in English, French, German and
 * Arabic. Generated from the WordNest Studio dictionary by scripts/build-starter-decks.js.
 */
export const STARTER_DECKS: readonly StarterDeck[] = englishA1 as StarterDeck[];

export function localized(text: Localized, language: string): string {
  return language === 'fr' || language === 'de' || language === 'ar' ? text[language] : text.en;
}

/** Language names in each app language (deck names are stored, so they don't go through i18n). */
const LANGUAGE_NAMES: Record<StarterLanguage, Localized> = {
  en: { en: 'English', fr: 'Anglais', de: 'Englisch', ar: 'الإنجليزية' },
  fr: { en: 'French', fr: 'Français', de: 'Französisch', ar: 'الفرنسية' },
  de: { en: 'German', fr: 'Allemand', de: 'Deutsch', ar: 'الألمانية' },
  ar: { en: 'Arabic', fr: 'Arabe', de: 'Arabisch', ar: 'العربية' },
};

/**
 * Deck name in the app language: "English A1 · Food & drink". Only English says A1: the words come
 * from the official English A1 list, which is not the official list of the other languages.
 */
export function starterTitle(deck: StarterDeck, source: StarterLanguage, uiLanguage: string) {
  const language = localized(LANGUAGE_NAMES[source], uiLanguage);
  const level = source === 'en' ? ` ${deck.level}` : '';
  return `${language}${level} · ${localized(deck.topic, uiLanguage)}`;
}

/** Every name the deck may have been added under (any learnt language, any app language). */
export function allStarterTitles(deck: StarterDeck, source: StarterLanguage): string[] {
  return (['en', 'fr', 'de', 'ar'] as const).map((ui) => starterTitle(deck, source, ui));
}

/** The other starter languages: what a deck learnt in `source` can be translated into. */
export function translationLanguages(source: StarterLanguage): StarterLanguage[] {
  return STARTER_LANGUAGES.filter((language) => language !== source);
}

export const wordIn = (card: StarterCard, language: StarterLanguage) =>
  language === 'en' ? card.term : card[language];

/**
 * The starter deck's words as import items: the `source` word, translated into `target`. When two
 * words of the deck become the same word in `source` (film / movie → Film), the English word is
 * added as a note so both cards can be told apart.
 */
export function starterItems(
  deck: StarterDeck,
  source: StarterLanguage,
  target: StarterLanguage,
): ImportItem[] {
  const seen = new Map<string, number>();
  for (const card of deck.cards) {
    const key = normalizeForCompare(wordIn(card, source));
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return deck.cards.map((card, index) => {
    const shared = (seen.get(normalizeForCompare(wordIn(card, source))) ?? 0) > 1;
    const notes = source === 'en' ? card.notes : shared ? card.term : undefined;
    return {
      line: index + 1,
      input: {
        term: wordIn(card, source),
        translation: wordIn(card, target),
        ...(notes ? { notes } : {}),
      },
      tags: card.tags,
    };
  });
}

/** "Name", or "Name (2)", "Name (3)"… when taken. */
export function uniqueDeckName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((n) => n.trim().toLocaleLowerCase()));
  if (!used.has(name.toLocaleLowerCase())) return name;
  let n = 2;
  while (used.has(`${name} (${n})`.toLocaleLowerCase())) n += 1;
  return `${name} (${n})`;
}

/** Translation language picked by default: the app language when it differs from the one learnt. */
export function defaultTarget(source: StarterLanguage, uiLanguage: string): StarterLanguage {
  const others = translationLanguages(source);
  return others.find((language) => language === uiLanguage) ?? (source === 'ar' ? 'en' : 'ar');
}

/** A short preview of the deck: "hello → Bonjour · hi → Salut · …". */
export function starterPreview(
  deck: StarterDeck,
  source: StarterLanguage,
  target: StarterLanguage,
  count = 6,
): string {
  return deck.cards
    .slice(0, count)
    .map((card) => `${wordIn(card, source)} → ${wordIn(card, target)}`)
    .join(' · ');
}
