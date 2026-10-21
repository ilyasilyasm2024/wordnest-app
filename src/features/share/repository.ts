import type { Deck } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { getDeck } from '@/features/decks/repository';
import { getExportCards, importIntoNewDeck } from '@/features/import-export/repository';

import { serializeDeckPackage, type DeckPackage } from './deckPackage';

/** The deck as package text, or null if it doesn't exist. */
export function buildDeckPackage(db: AppDatabase, deckId: string, now: Date): string | null {
  const deck = getDeck(db, deckId);
  if (!deck) return null;
  return serializeDeckPackage(
    {
      name: deck.name,
      description: deck.description,
      sourceLang: deck.sourceLang,
      targetLang: deck.targetLang,
      color: deck.color,
      studyDirection: deck.studyDirection,
    },
    getExportCards(db, deckId),
    now,
  );
}

/** Imports a package as a new deck (a copy: words start as new). */
export function importDeckPackage(db: AppDatabase, pkg: DeckPackage, now: Date): Deck {
  const { deck } = importIntoNewDeck(
    db,
    {
      name: pkg.deck.name,
      description: pkg.deck.description ?? undefined,
      sourceLang: pkg.deck.sourceLang,
      targetLang: pkg.deck.targetLang,
      color: pkg.deck.color ?? undefined,
      studyDirection: pkg.deck.studyDirection,
    },
    pkg.cards.map((card, index) => ({
      line: index + 1,
      input: {
        term: card.term,
        translation: card.translation,
        transcription: card.transcription ?? '',
        example: card.example ?? '',
        exampleTranslation: card.exampleTranslation ?? '',
        notes: card.notes ?? '',
      },
      tags: [...card.tags],
    })),
    'keep',
    now,
  );
  return deck;
}
